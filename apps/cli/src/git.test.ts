import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { gitSnapshot, repositoryRoot } from './git.js';

const dirs: string[] = [];

/** A throwaway repository; commits don't depend on the user's git config (identity, signing). */
function repo(): { dir: string; git: (...args: string[]) => string } {
  const dir = mkdtempSync(join(tmpdir(), 'mindbridge-git-'));
  dirs.push(dir);
  const git = (...args: string[]) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.com',
        '-c',
        'commit.gpgsign=false',
        ...args,
      ],
      { cwd: dir, encoding: 'utf8' },
    );
  git('init', '--quiet', '--initial-branch', 'main');
  return { dir, git };
}

afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

describe('gitSnapshot', { tags: ['U-CLI-08'] }, () => {
  it('returns null outside a repository', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mindbridge-not-git-'));
    dirs.push(dir);
    expect(await gitSnapshot(dir)).toBeNull();
  });

  it('works before the first commit', async () => {
    const { dir } = repo();
    expect(await gitSnapshot(dir)).toEqual({ branch: 'main', changes: [], commits: [] });
  });

  it('shows the branch, changes from the root and the last five commits', async () => {
    const { dir, git } = repo();
    for (let index = 1; index <= 6; index++)
      git('commit', '--quiet', '--allow-empty', '-m', `step ${index}`);
    git('switch', '--quiet', '-c', 'feature/handoff');
    mkdirSync(join(dir, 'src'));
    writeFileSync(join(dir, 'src', 'new.ts'), 'export {};\n');

    const snapshot = await gitSnapshot(join(dir, 'src'));

    expect(snapshot?.branch).toBe('feature/handoff');
    expect(snapshot?.changes).toEqual(['?? src/']);
    expect(snapshot?.commits.map((line) => line.replace(/^[0-9a-f]+ /, ''))).toEqual([
      'step 6',
      'step 5',
      'step 4',
      'step 3',
      'step 2',
    ]);
    expect(snapshot?.commits[0]).toMatch(/^[0-9a-f]{7,} step 6$/);
  });

  it('has no branch on a detached HEAD', async () => {
    const { dir, git } = repo();
    git('commit', '--quiet', '--allow-empty', '-m', 'only');
    git('switch', '--quiet', '--detach');
    expect((await gitSnapshot(dir))?.branch).toBe('');
  });
});

describe('repositoryRoot', { tags: ['U-CLI-09'] }, () => {
  it('is the top of the repository, from any folder in it', async () => {
    const { dir } = repo();
    mkdirSync(join(dir, 'deep', 'er'), { recursive: true });
    // macOS tmpdir is a symlink: git answers with the real path.
    expect(await repositoryRoot(join(dir, 'deep', 'er'))).toBe(realpathSync(dir));
  });

  it('is null outside a repository', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mindbridge-not-git-'));
    dirs.push(dir);
    expect(await repositoryRoot(dir)).toBeNull();
  });
});
