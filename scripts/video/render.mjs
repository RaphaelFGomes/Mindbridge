// Renders an explainer video from a scene module (docs/videos/*.mjs):
// a frame per caption (Playwright), a narration track (macOS `say`) and an MP4
// with crossfades (AVFoundation, scripts/video/compose.swift). macOS only.
//
//   pnpm video [docs/videos/<video>.mjs...] [--frames | --script]
//
// Without a module, renders every video in docs/videos. The web UI screenshots
// some scenes show come from scripts/video/capture-ui.mjs (pnpm video:ui).
// --frames stops after the frames, to check the scenes quickly; --script prints
// the narration as the voice reads it, to check the pronunciations.
// Writes docs/videos/dist/<name>.mp4 (git-ignored).
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { chromium } = createRequire(join(root, 'tests', 'e2e', 'package.json'))('@playwright/test');
const dist = join(root, 'docs', 'videos', 'dist');

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const RATE = 22050; // samples per second of the narration, as `say` writes it

/** How long the picture takes to blend into the next one, in seconds. */
const FADE = { first: 0.8, scene: 0.7, beat: 0.45, caption: 0.15, last: 1 };
/** Silence after a caption, a beat and a scene. */
const PAUSE = { caption: 0.35, beat: 0.3, scene: 0.6 };

/** What the voice should say where the caption's spelling misleads it. */
const PRONOUNCE = [
  [/\bAPIs\b/g, 'A P Eyes'],
  [/\bAPI\b/g, 'A P I'],
  [/\bCLI\b/g, 'C L I'],
  [/\bMCP\b/g, 'M C P'],
  [/\bUI\b/g, 'U I'],
  [/\bCI\b/g, 'C I'],
  [/\bnpm\b/g, 'N P M'],
  [/\bpnpm\b/g, 'P N P M'],
  [/\bJSON\b/g, 'Jason'],
  [/\bHTTP\b/g, 'H T T P'],
  [/\bWCAG\b/g, 'W C A G'],
  [/\bAA\b/g, 'double A'],
  [/\bOWASP\b/g, 'Oh wasp'],
  [/\bZAP\b/g, 'Zap'],
  [/\bCodeQL\b/g, 'Code Q L'],
  [/\bOpenAPI\b/g, 'Open A P I'],
  [/\bPostgreSQL\b/g, 'Postgres Q L'],
  [/\bpgvector\b/g, 'P G vector'],
  [/\bVitest\b/g, 'Vee test'],
  [/\bStryker\b/g, 'Striker'],
  [/\bSemgrep\b/g, 'Sem grep'],
  [/\bgitleaks\b/g, 'git leaks'],
  [/\bTrivy\b/g, 'Trivvy'],
  [/\baxe-core\b/g, 'axe core'],
  [/\bk6\b/g, 'K six'],
  [/\bp95\b/g, 'P ninety-five'],
  [/\bpromptfoo\b/g, 'prompt foo'],
  [/\bQwen\b/g, 'Kwen'],
  [/\bOllama\b/g, 'Oh llama'],
  [/\bTestcontainers\b/g, 'Test containers'],
  [/\bSchemathesis\b/g, 'Schema thesis'],
  [/\bFastify's\b/g, "Fast-ify's"],
  [/\bGitHub\b/g, 'Git Hub'],
  [/\bE2E\b/g, 'end to end'],
  [/\bID\b/g, 'I D'],
  [/\bIDs\b/g, 'I Ds'],
  [/\bREADME\b/g, 'read me'],
  [/\bmindbridge\b/g, 'Mindbridge'],
  [/ · /g, ', '],
];

const spoken = (text) =>
  PRONOUNCE.reduce((said, [pattern, sound]) => said.replace(pattern, sound), text);

/** The 16-bit mono samples of a WAV file `say` wrote. */
function samples(file) {
  const wav = readFileSync(file);
  let format;
  for (let at = 12; at + 8 <= wav.length;) {
    const id = wav.toString('ascii', at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    if (id === 'fmt ') format = wav.subarray(at + 8, at + 8 + size);
    if (id === 'data') {
      if (
        format?.readUInt16LE(2) !== 1 ||
        format.readUInt32LE(4) !== RATE ||
        format.readUInt16LE(14) !== 16
      )
        throw new Error(`${file}: expected 16-bit mono at ${RATE} Hz`);
      return wav.subarray(at + 8, Math.min(wav.length, at + 8 + size));
    }
    at += 8 + size + (size % 2);
  }
  throw new Error(`${file}: no audio`);
}

function wavFile(data) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/** The frame around every scene; the chapter and caption are filled in per frame. */
const page = (scene) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <base href="${pathToFileURL(dist).href}/" />
    <style>${readFileSync(join(root, 'docs', 'videos', 'theme.css'), 'utf8')}</style>
  </head>
  <body>
    <main class="stage">
      <header class="top"><span class="chapter"></span><span class="brand"><span class="logo"></span>Mindbridge</span></header>
      <section class="scene">${scene.html}</section>
      <footer class="caption"></footer>
    </main>
  </body>
</html>`;

/* global document -- showBeat and the fonts check run in the page, not in Node. */

/** Shows what beat `beat` reveals and highlights, with its chapter and caption. */
function showBeat({ beat, chapter, caption }) {
  const inBeat = (list) => list.split(' ').map(Number).includes(beat);
  for (const element of document.querySelectorAll('[data-step], [data-until]')) {
    const from = Number(element.dataset.step ?? 0);
    const until = Number(element.dataset.until ?? Infinity);
    element.classList.toggle('on', beat >= from && beat <= until);
  }
  for (const element of document.querySelectorAll('[data-hl]'))
    element.classList.toggle('hl', inBeat(element.dataset.hl));
  for (const element of document.querySelectorAll('[data-dim]'))
    element.classList.toggle('dim', inBeat(element.dataset.dim));
  document.querySelector('.chapter').textContent = chapter;
  document.querySelector('.caption').textContent = caption;
}

/** Builds the composer when its source changed; run it as docs/videos/dist/compose. */
function buildComposer() {
  const source = join(root, 'scripts', 'video', 'compose.swift');
  const binary = join(dist, 'compose');
  if (!existsSync(binary) || statSync(binary).mtimeMs < statSync(source).mtimeMs) {
    console.log('Building the composer (swiftc)...');
    execFileSync(
      'swiftc',
      ['-O', '-swift-version', '5', '-suppress-warnings', source, '-o', binary],
      { stdio: 'inherit' },
    );
  }
}

function printScript(video) {
  for (const scene of video.scenes)
    for (const line of scene.beats.flat()) {
      const { text, say = text } = typeof line === 'string' ? { text: line } : line;
      console.log(spoken(say) === text ? text : `${text}\n  voice: ${spoken(say)}`);
    }
}

async function render(modulePath, { framesOnly, scriptOnly }) {
  const video = (await import(pathToFileURL(resolve(modulePath)).href)).default;
  if (scriptOnly) return printScript(video);
  const work = join(dist, `${video.name}.work`);
  rmSync(work, { recursive: true, force: true });
  mkdirSync(join(work, 'frames'), { recursive: true });
  mkdirSync(join(work, 'voice'), { recursive: true });

  const browser = await chromium.launch();
  const clips = [];
  try {
    await video.prepare?.({ browser, root, dist });
    for (const file of video.requires ?? [])
      if (!existsSync(join(dist, file)))
        throw new Error(`Missing ${join(dist, file)}: ${video.requiresHint}`);

    const tab = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
    const black = join(work, 'frames', 'black.png');
    await tab.setContent('<body style="margin:0;background:#000"></body>');
    await tab.screenshot({ path: black });
    clips.push({ image: black, duration: 0.4, fade: 0 });

    for (const [s, scene] of video.scenes.entries()) {
      const html = join(work, `scene-${s + 1}.html`);
      writeFileSync(html, page(scene));
      await tab.goto(pathToFileURL(html).href);
      await tab.evaluate(() => document.fonts.ready);
      for (const [b, lines] of scene.beats.entries()) {
        for (const [l, line] of lines.entries()) {
          const { text, say = text } = typeof line === 'string' ? { text: line } : line;
          const id = String(clips.length).padStart(3, '0');
          const image = join(work, 'frames', `${id}.png`);
          await tab.evaluate(showBeat, { beat: b, chapter: scene.chapter ?? '', caption: text });
          await tab.screenshot({ path: image });

          const fade = l > 0 ? FADE.caption : b > 0 ? FADE.beat : s > 0 ? FADE.scene : FADE.first;
          const lastInBeat = l === lines.length - 1;
          const lastInScene = lastInBeat && b === scene.beats.length - 1;
          clips.push({
            image,
            fade,
            say: spoken(say),
            voiceFile: join(work, 'voice', `${id}.wav`),
            // The voice starts once the picture has mostly settled.
            lead: l > 0 ? 0.1 : fade * 0.6,
            tail: PAUSE.caption + (lastInBeat ? PAUSE.beat : 0) + (lastInScene ? PAUSE.scene : 0),
          });
        }
      }
    }
  } finally {
    await browser.close();
  }
  console.log(`${video.name}: ${clips.length - 1} frames in ${join(work, 'frames')}`);
  if (framesOnly) return;

  for (const clip of clips.filter((c) => c.say)) {
    execFileSync('say', [
      '-v',
      video.voice ?? 'Samantha',
      '-r',
      String(video.rate ?? 170),
      '--file-format=WAVE',
      `--data-format=LEI16@${RATE}`,
      '-o',
      clip.voiceFile,
      clip.say,
    ]);
    clip.voice = samples(clip.voiceFile);
    clip.duration = clip.lead + clip.voice.length / 2 / RATE + clip.tail;
  }
  clips.push({ image: clips[0].image, duration: 1.4, fade: FADE.last });

  const seconds = clips.reduce((total, clip) => total + clip.duration, 0);
  const narration = Buffer.alloc(Math.ceil(seconds * RATE) * 2);
  let start = 0;
  for (const clip of clips) {
    clip.voice?.copy(narration, Math.round((start + clip.lead) * RATE) * 2);
    start += clip.duration;
  }
  writeFileSync(join(work, 'narration.wav'), wavFile(narration));
  // Speech, in mono: 48 kbps sounds the same as 96 and halves the audio track.
  execFileSync('afconvert', [
    ...['-f', 'm4af', '-d', `aac@${RATE}`, '-b', '48000'],
    join(work, 'narration.wav'),
    join(work, 'narration.m4a'),
  ]);

  const manifest = join(work, 'manifest.json');
  writeFileSync(
    manifest,
    JSON.stringify({
      width: WIDTH,
      height: HEIGHT,
      fps: FPS,
      audio: join(work, 'narration.m4a'),
      output: join(dist, `${video.name}.mp4`),
      ...(video.quality && { quality: video.quality }),
      clips: clips.map(({ image, duration, fade }) => ({ image, duration, fade })),
    }),
  );
  buildComposer();
  execFileSync('docs/videos/dist/compose', [manifest], { cwd: root, stdio: 'inherit' });
}

const args = process.argv.slice(2);
const videos = join(root, 'docs', 'videos');
const named = args.filter((arg) => !arg.startsWith('--'));
const modules =
  named.length > 0
    ? named
    : readdirSync(videos)
        .filter((file) => file.endsWith('.mjs'))
        .map((file) => join(videos, file));
mkdirSync(dist, { recursive: true });
for (const modulePath of modules) {
  console.log(`Rendering ${basename(modulePath)}`);
  await render(modulePath, {
    framesOnly: args.includes('--frames'),
    scriptOnly: args.includes('--script'),
  });
}
