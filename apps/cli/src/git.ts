import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

export interface GitSnapshot {
  /** Empty when HEAD is detached. */
  branch: string;
  /** Uncommitted changes, `git status --porcelain` (paths relative to the repository root). */
  changes: string[];
  /** The last five commits, newest first; empty before the first commit. */
  commits: string[];
}

async function git(cwd: string, args: string[]): Promise<string> {
  const { stdout } = await run('git', args, { cwd, timeout: 3000 });
  return stdout;
}

const lines = (stdout: string) => stdout.split('\n').filter((line) => line !== '');

/**
 * Where the repository at `cwd` stands, or null outside one. Output formats
 * are explicit, so the user's git configuration (decorations, colors) can't
 * change them.
 */
export async function gitSnapshot(cwd: string): Promise<GitSnapshot | null> {
  let changes: string;
  try {
    changes = await git(cwd, ['status', '--porcelain']);
  } catch {
    return null;
  }
  const [branch, commits] = await Promise.all([
    git(cwd, ['branch', '--show-current']),
    // `git log` fails before the first commit.
    git(cwd, ['log', '-5', '--format=%h %s']).catch(() => ''),
  ]);
  return { branch: branch.trim(), changes: lines(changes), commits: lines(commits) };
}

/** The top directory of the repository at `cwd`, or null outside one. */
export async function repositoryRoot(cwd: string): Promise<string | null> {
  try {
    return (await git(cwd, ['rev-parse', '--show-toplevel'])).trim();
  } catch {
    return null;
  }
}
