/** Everything the CLI touches outside itself, so tests can run it in-process. */
export interface Io {
  env: NodeJS.ProcessEnv;
  cwd: string;
  /** Terminal width, for wrapping the help. */
  columns: number;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  /** All of stdin, for `--content -`. */
  readStdin: () => Promise<string>;
  /** Asks a yes/no question; null when there is no terminal to ask on. */
  confirm: (question: string) => Promise<boolean | null>;
  /** For tests. Defaults to the global fetch. */
  fetch?: (request: Request) => Promise<Response>;
}

export const EXIT = {
  ok: 0,
  /** The operation failed: API error, unreachable API, no such memory, cancelled. */
  failure: 1,
  /** The command line or the configuration is wrong. */
  usage: 2,
} as const;

/** A failure the CLI explains itself, and the exit code to end with. */
export class CliError extends Error {
  override name = 'CliError';

  constructor(
    message: string,
    readonly exitCode: number = EXIT.failure,
  ) {
    super(message);
  }
}
