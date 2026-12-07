// Turns still frames and a narration track into an MP4 (H.264 + AAC), with
// crossfades between frames. macOS only: AVFoundation stands in for ffmpeg.
//
//   swiftc -O -swift-version 5 compose.swift -o compose && ./compose manifest.json
//
// manifest.json: { width, height, fps, audio, output, quality?,
//                  clips: [{ image, duration, fade }] }
// Each clip shows its image for `duration` seconds; the first `fade` seconds
// blend in from the previous clip's image.

import AVFoundation
import CoreGraphics
import CoreVideo
import Foundation
import ImageIO

struct Clip: Decodable {
  let image: String
  let duration: Double
  let fade: Double
}

struct Manifest: Decodable {
  let width: Int
  let height: Int
  let fps: Int
  let audio: String
  let output: String
  /// Encoder quality, 0 to 1.
  let quality: Double?
  let clips: [Clip]
}

func fail(_ message: String) -> Never {
  FileHandle.standardError.write(Data((message + "\n").utf8))
  exit(1)
}

guard CommandLine.arguments.count == 2 else { fail("usage: compose <manifest.json>") }
let manifest: Manifest
do {
  let data = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
  manifest = try JSONDecoder().decode(Manifest.self, from: data)
} catch {
  fail("cannot read the manifest: \(error)")
}

let width = manifest.width
let height = manifest.height
let fps = Double(manifest.fps)
let output = URL(fileURLWithPath: manifest.output)
let silent = output.deletingPathExtension().appendingPathExtension("video.mp4")

func image(at path: String) -> CGImage {
  guard let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
    let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
  else { fail("cannot read \(path)") }
  return image
}

// MARK: - Video: the frames, each shown until the next one

try? FileManager.default.removeItem(at: silent)
let writer: AVAssetWriter
do { writer = try AVAssetWriter(outputURL: silent, fileType: .mp4) } catch {
  fail("cannot write \(silent.path): \(error)")
}
let input = AVAssetWriterInput(
  mediaType: .video,
  outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: width,
    AVVideoHeightKey: height,
    AVVideoColorPropertiesKey: [
      AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
      AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
      AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
    ],
    AVVideoCompressionPropertiesKey: [
      // Constant quality, not a bit rate: a bit rate is spent per second, even
      // on a frame that stays up for seconds. 0.65 keeps small text crisp.
      AVVideoQualityKey: manifest.quality ?? 0.65,
      // A full frame every 10 s at most keeps seeking usable and the file small.
      AVVideoMaxKeyFrameIntervalKey: manifest.fps * 10,
      AVVideoMaxKeyFrameIntervalDurationKey: 10,
      AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
    ],
  ])
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(
  assetWriterInput: input,
  sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferWidthKey as String: width,
    kCVPixelBufferHeightKey as String: height,
  ])
writer.add(input)
guard writer.startWriting() else { fail("cannot start writing: \(String(describing: writer.error))") }
writer.startSession(atSourceTime: .zero)

let sRGB = CGColorSpace(name: CGColorSpace.sRGB)!

/// Draws the layers, bottom first, each at its opacity.
func frame(_ layers: [(CGImage, CGFloat)]) -> CVPixelBuffer {
  var created: CVPixelBuffer?
  guard let pool = adaptor.pixelBufferPool,
    CVPixelBufferPoolCreatePixelBuffer(nil, pool, &created) == kCVReturnSuccess,
    let buffer = created
  else { fail("cannot allocate a frame") }
  CVPixelBufferLockBaseAddress(buffer, [])
  defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
  guard
    let context = CGContext(
      data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height,
      bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: sRGB,
      bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue
        | CGBitmapInfo.byteOrder32Little.rawValue)
  else { fail("cannot draw a frame") }
  context.interpolationQuality = .high
  for (image, alpha) in layers {
    context.setAlpha(alpha)
    context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
  }
  return buffer
}

func append(_ buffer: CVPixelBuffer, at index: Int) {
  while !input.isReadyForMoreMediaData { Thread.sleep(forTimeInterval: 0.002) }
  let time = CMTime(value: CMTimeValue(index), timescale: CMTimeScale(manifest.fps))
  guard adaptor.append(buffer, withPresentationTime: time) else {
    fail("cannot append frame \(index): \(String(describing: writer.error))")
  }
}

// Clip boundaries in frames, so rounding never accumulates.
var starts: [Int] = []
var elapsed = 0.0
for clip in manifest.clips {
  starts.append(Int((elapsed * fps).rounded()))
  elapsed += clip.duration
}
let total = Int((elapsed * fps).rounded())

var previous: CGImage?
for (index, clip) in manifest.clips.enumerated() {
  let current = image(at: clip.image)
  let start = starts[index]
  let end = index + 1 < starts.count ? starts[index + 1] : total
  let fade = previous == nil ? 0 : min(Int((clip.fade * fps).rounded()), end - start)
  var still: CVPixelBuffer?
  for number in start..<end {
    let step = number - start
    if step < fade, let previous {
      let x = Double(step + 1) / Double(fade + 1)
      append(frame([(previous, 1), (current, CGFloat(x * x * (3 - 2 * x)))]), at: number)
    } else if still == nil || (number - start - fade) % (manifest.fps * 2) == 0 {
      // A still frame is drawn once, and repeated only every 2 s: each frame
      // lasts until the next one (variable frame rate), which keeps the file small.
      if still == nil { still = frame([(current, 1)]) }
      append(still!, at: number)
    }
  }
  previous = current
}
writer.endSession(atSourceTime: CMTime(value: CMTimeValue(total), timescale: CMTimeScale(manifest.fps)))
input.markAsFinished()
await writer.finishWriting()
guard writer.status == .completed else {
  fail("cannot finish the video: \(String(describing: writer.error))")
}

// MARK: - Narration: muxed in without re-encoding either track

do {
  let video = AVURLAsset(url: silent)
  let audio = AVURLAsset(url: URL(fileURLWithPath: manifest.audio))
  guard let videoTrack = try await video.loadTracks(withMediaType: .video).first,
    let audioTrack = try await audio.loadTracks(withMediaType: .audio).first
  else { fail("missing a video or an audio track") }
  let videoLength = try await video.load(.duration)
  let audioLength = try await audio.load(.duration)

  let composition = AVMutableComposition()
  try composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid)!
    .insertTimeRange(CMTimeRange(start: .zero, duration: videoLength), of: videoTrack, at: .zero)
  try composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid)!
    .insertTimeRange(
      CMTimeRange(start: .zero, duration: CMTimeMinimum(videoLength, audioLength)), of: audioTrack,
      at: .zero)

  guard
    let export = AVAssetExportSession(asset: composition, presetName: AVAssetExportPresetPassthrough)
  else { fail("cannot export") }
  export.shouldOptimizeForNetworkUse = true
  try? FileManager.default.removeItem(at: output)
  try await export.export(to: output, as: .mp4)
  try? FileManager.default.removeItem(at: silent)
} catch {
  fail("cannot add the narration: \(error)")
}

print("\(output.path): \(String(format: "%.1f", elapsed)) s, \(total) frames")
