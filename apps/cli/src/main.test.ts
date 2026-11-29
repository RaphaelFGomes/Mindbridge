import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Memory } from '@mindbridge/api-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API_URL, fakeApi, KEY, memory } from '../test/fake-api.js';
import pkg from '../package.json' with { type: 'json' };
import { main } from './main.js';

const PROJECT = 'github.com/acme/widgets';

let notARepo: string;
let repo: string;

beforeAll(() => {
  notARepo = mkdtempSync(join(tmpdir(), 'mindbridge-cli-'));
  repo = mkdtempSync(join(tmpdir(), 'mindbridge-cli-repo-'));
  execFileSync('git', ['init', '--quiet'], { cwd: repo });
  execFileSync('git', ['remote', 'add', 'origin', 'git@github.com:Acme/Gadgets.git'], {
    cwd: repo,
  });
});

afterAll(() => {
  rmSync(notARepo, { recursive: true, force: true });
  rmSync(repo, { recursive: true, force: true });
});

interface RunOptions {
  env?: NodeJS.ProcessEnv;
  cwd?: string;
  stdin?: string;
  confirm?: boolean | null;
  memories?: Memory[];
  columns?: number;
}

async function run(argv: string[], options: RunOptions = {}) {
  const api = fakeApi(options.memories);
  const stdout: string[] = [];
  const stderr: string[] = [];
  const questions: string[] = [];
  const code = await main(argv, {
    env: {
      MINDBRIDGE_API_URL: API_URL,
      MINDBRIDGE_API_KEY: KEY,
      MINDBRIDGE_PROJECT: PROJECT,
      ...options.env,
    },
    cwd: options.cwd ?? notARepo,
    columns: options.columns ?? 80,
    stdout: (text) => stdout.push(text),
    stderr: (text) => stderr.push(text),
    readStdin: () => Promise.resolve(options.stdin ?? ''),
    confirm: (question) => {
      questions.push(question);
      return Promise.resolve(options.confirm ?? null);
    },
    fetch: api.fetch,
  });
  return { code, stdout: stdout.join(''), stderr: stderr.join(''), questions, api };
}

const noProject = { MINDBRIDGE_PROJECT: undefined };

const pnpm = memory({ name: 'prefers-pnpm', project: PROJECT, description: 'Use pnpm' });
const freeze = memory({ name: 'deploy-freeze', project: PROJECT, type: 'project' });
const concise = memory({ name: 'concise', type: 'user', description: 'Short answers' });
const elsewhere = memory({ name: 'other-repo', project: 'github.com/acme/other' });
const all = [pnpm, freeze, concise, elsewhere];

describe('command line', () => {
  it('prints the version', async () => {
    const result = await run(['--version']);
    expect(result).toMatchObject({ code: 0, stdout: `${pkg.version}\n`, stderr: '' });
  });

  it('prints help with the environment and exit codes, without needing a key', async () => {
    const result = await run(['--help'], { env: { MINDBRIDGE_API_KEY: undefined } });
    expect(result.code).toBe(0);
    expect(result.stdout).toMatchSnapshot();
    expect(result.api.requests).toEqual([]);
  });

  // The help is the CLI's interface: any change to it should show up in review.
  it.each(['index', 'get', 'save', 'update', 'delete', 'handoff'])(
    'documents %s',
    async (command) => {
      const result = await run([command, '--help']);
      expect(result.code).toBe(0);
      expect(result.stdout).toMatchSnapshot();
    },
  );

  it('wraps the help to the terminal width', async () => {
    const line = '  -p, --project <key>        project key (default: MINDBRIDGE_PROJECT or';
    const narrow = await run(['--help'], { columns: 72 });
    const wide = await run(['--help'], { columns: 120 });
    expect(narrow.stdout).toContain(`${line}\n`);
    expect(wide.stdout).toContain(`${line} the git remote)\n`);
  });

  it('shows the help and fails as a usage error without a command', async () => {
    const result = await run([], { columns: 120 });
    expect(result.code).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('Usage: mindbridge');
    // Wrapped to the terminal too, on stderr.
    expect(result.stderr).toContain('MINDBRIDGE_PROJECT or the git remote)\n');
  });

  it.each([
    [['remember'], "unknown command 'remember'"],
    [['index', '--type', 'note'], 'Allowed choices are user, feedback, project, reference.'],
    [
      ['save', 'x', '--type', 'user', '--content', 'c'],
      "required option '-d, --description <text>'",
    ],
  ])('rejects %j as a usage error', async (argv, message) => {
    const result = await run(argv);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain(message);
    expect(result.api.requests).toEqual([]);
  });

  it('explains a missing key as a configuration error', async () => {
    const result = await run(['index'], { env: { MINDBRIDGE_API_KEY: undefined } });
    expect(result.code).toBe(2);
    expect(result.stderr).toMatch(/^Invalid Mindbridge configuration:\n.*MINDBRIDGE_API_KEY/s);
    expect(result.api.requests).toEqual([]);
  });

  it('reports a rejected key, an unreachable API and lets bugs surface', async () => {
    const rejected = await run(['index'], { env: { MINDBRIDGE_API_KEY: `mb_${'x'.repeat(43)}` } });
    expect(rejected).toMatchObject({
      code: 1,
      stdout: '',
      stderr: 'mindbridge: A valid API key is required: Authorization: Bearer <key>.\n',
    });

    const unreachable = await main(['index'], {
      env: { MINDBRIDGE_API_KEY: KEY, MINDBRIDGE_PROJECT: PROJECT },
      cwd: notARepo,
      columns: 80,
      stdout: () => undefined,
      stderr: (text) => {
        expect(text).toMatch(
          /^mindbridge: Cannot reach the Mindbridge API at http:\/\/127\.0\.0\.1:4000: boom\n$/,
        );
      },
      readStdin: () => Promise.resolve(''),
      confirm: () => Promise.resolve(null),
      fetch: () => Promise.reject(new Error('boom')),
    });
    expect(unreachable).toBe(1);

    const api = fakeApi();
    await expect(
      main(['index'], {
        env: { MINDBRIDGE_API_URL: API_URL, MINDBRIDGE_API_KEY: KEY, MINDBRIDGE_PROJECT: PROJECT },
        cwd: notARepo,
        columns: 80,
        stdout: () => {
          throw new TypeError('stdout is gone');
        },
        stderr: () => undefined,
        readStdin: () => Promise.resolve(''),
        confirm: () => Promise.resolve(null),
        fetch: api.fetch,
      }),
    ).rejects.toThrow('stdout is gone');
  });
});

describe('index', () => {
  it("lists this project's memories, then the global ones", async () => {
    const result = await run(['index'], { memories: all });
    expect(result).toMatchObject({
      code: 0,
      stderr: '',
      stdout: [
        `Project ${PROJECT} (2)`,
        '  [feedback] prefers-pnpm: Use pnpm',
        '  [project] deploy-freeze: About deploy-freeze',
        '',
        'Global (1)',
        '  [user] concise: Short answers',
        '',
      ].join('\n'),
    });
    expect(result.api.requests).toEqual([
      `GET /v1/memories?project=${encodeURIComponent(PROJECT)}&includeGlobal=true&limit=100&offset=0`,
    ]);
  });

  it('filters by type and prints JSON', async () => {
    const result = await run(['index', '--type', 'user', '--json'], { memories: all });
    expect(JSON.parse(result.stdout)).toEqual([concise]);
    expect(result.api.requests[0]).toContain('&type=user');
  });

  it('says so when a section is empty', async () => {
    const result = await run(['index']);
    expect(result.stdout).toBe(
      `Project ${PROJECT} (0)\n  (none yet)\n\nGlobal (0)\n  (none yet)\n`,
    );
  });

  it('shows only global memories outside a project, with a hint on stderr', async () => {
    const result = await run(['index'], { env: noProject, memories: all });
    expect(result.stdout).toBe('Global (1)\n  [user] concise: Short answers\n');
    expect(result.stderr).toBe(
      'No project detected (no git "origin" remote here, MINDBRIDGE_PROJECT is unset and --project was not given): global memories only.\n',
    );
    expect(result.api.requests).toEqual(['GET /v1/memories?limit=100&offset=0']);

    const json = await run(['index', '--json'], { env: noProject, memories: all });
    expect(json.stderr).toBe('');
    expect(JSON.parse(json.stdout)).toEqual([concise]);
  });

  it('filters global memories by type outside a project', async () => {
    const result = await run(['index', '--type', 'feedback', '--json'], {
      env: noProject,
      memories: [...all, memory({ name: 'global-feedback' })],
    });
    expect(result.api.requests).toEqual(['GET /v1/memories?type=feedback&limit=100&offset=0']);
    expect((JSON.parse(result.stdout) as Memory[]).map(({ name }) => name)).toEqual([
      'global-feedback',
    ]);
  });

  it('takes the project from --project, then MINDBRIDGE_PROJECT, then the git remote', async () => {
    const flag = await run(['index', '--project', ' GitHub.com/Acme/Other '], { memories: all });
    expect(flag.stdout).toContain('Project github.com/acme/other (1)\n  [feedback] other-repo');

    const remote = await run(['index'], { env: noProject, cwd: repo });
    expect(remote.stdout).toContain('Project github.com/acme/gadgets (0)');
  });
});

describe('get', () => {
  const shadow = memory({ name: 'prefers-pnpm', description: 'The global one' });

  it('prints a memory in full', async () => {
    const result = await run(['get', 'prefers-pnpm'], { memories: [shadow, ...all] });
    expect(result).toMatchObject({
      code: 0,
      stderr: '',
      stdout: [
        'prefers-pnpm',
        `feedback · ${PROJECT} · updated 2026-11-02T10:00:00.000Z · id ${pnpm.id}`,
        '',
        'Use pnpm',
        '',
        'Content of prefers-pnpm',
        '',
      ].join('\n'),
    });
  });

  it('falls back to a global memory, and --global looks only there', async () => {
    const fallback = await run(['get', 'concise', '--json'], { memories: all });
    expect(JSON.parse(fallback.stdout)).toEqual(concise);

    const global = await run(['get', 'prefers-pnpm', '--global', '--json'], {
      memories: [...all, shadow],
    });
    expect(JSON.parse(global.stdout)).toEqual(shadow);
    expect(global.api.requests).toEqual(['GET /v1/memories?limit=100&offset=0']);
  });

  it('takes an id (in any case) instead of a name', async () => {
    const found = await run(['get', elsewhere.id, '--json'], { memories: all });
    expect(found.api.requests).toEqual([`GET /v1/memories/${elsewhere.id}`]);
    expect(JSON.parse(found.stdout)).toEqual(elsewhere);

    const missing = 'ABCDEF00-0000-4000-8000-00000000000F';
    const result = await run(['get', missing]);
    expect(result.api.requests).toEqual([`GET /v1/memories/${missing}`]);
    expect(result).toMatchObject({ code: 1, stderr: `mindbridge: Memory ${missing} not found.\n` });
  });

  it.each([`note-${'a'.repeat(8)}-0000-4000-8000-${'0'.repeat(12)}`, `${elsewhere.id}-note`])(
    'treats %s, which only contains an id, as a name',
    async (name) => {
      const result = await run(['get', name], { memories: all });
      expect(result.api.requests).toEqual([
        `GET /v1/memories?project=${encodeURIComponent(PROJECT)}&includeGlobal=true&limit=100&offset=0`,
      ]);
      expect(result.code).toBe(1);
    },
  );

  it('fails when no memory has that name', async () => {
    const inProject = await run(['get', 'other-repo'], { memories: all });
    expect(inProject).toMatchObject({
      code: 1,
      stdout: '',
      stderr: `mindbridge: No memory named "other-repo" in ${PROJECT} or among the global memories.\n`,
    });

    const global = await run(['get', 'prefers-pnpm', '--global'], { memories: all });
    expect(global.stderr).toBe(
      'mindbridge: No memory named "prefers-pnpm" among the global memories.\n',
    );
  });
});

describe('save', () => {
  const args = ['--type', 'reference', '--description', 'Where the runbook is'];

  it('saves in this project', async () => {
    const result = await run(['save', 'runbook', ...args, '--content', 'In the wiki']);
    const [saved] = result.api.memories;
    expect(saved).toMatchObject({
      project: PROJECT,
      type: 'reference',
      name: 'runbook',
      description: 'Where the runbook is',
      content: 'In the wiki',
    });
    expect(result).toMatchObject({
      code: 0,
      stderr: '',
      stdout: `Saved runbook (reference, ${PROJECT}) · id ${saved?.id}\n`,
    });
  });

  it('saves a global memory, with the content from stdin, and prints JSON', async () => {
    const result = await run(['save', 'runbook', ...args, '--content', '-', '--global', '--json'], {
      env: noProject,
      stdin: 'From stdin\n',
    });
    expect(result.api.memories[0]).toMatchObject({ project: null, content: 'From stdin\n' });
    expect(JSON.parse(result.stdout)).toEqual(result.api.memories[0]);
  });

  it('says the scope is global in the confirmation', async () => {
    const result = await run(['save', 'runbook', ...args, '-c', 'x', '-g']);
    expect(result.stdout).toMatch(/^Saved runbook \(reference, global\) · id /);
  });

  it('refuses to guess a scope outside a project', async () => {
    const result = await run(['save', 'runbook', ...args, '--content', 'x'], { env: noProject });
    expect(result).toMatchObject({
      code: 2,
      stderr:
        'mindbridge: No project detected (no git "origin" remote here, MINDBRIDGE_PROJECT is unset and --project was not given): pass --global to save a global memory.\n',
    });
    expect(result.api.requests).toEqual([]);
  });

  it('prints the field errors of an invalid memory, one per line', async () => {
    const result = await run(['save', 'Runbook', '-t', 'user', '-d', ' ', '-c', 'x']);
    expect(result).toMatchObject({
      code: 1,
      stdout: '',
      stderr: [
        'mindbridge: The request is invalid.',
        '  body.name: must be kebab-case (e.g. "prefers-pnpm")',
        '  body.description: must not be blank',
        '',
      ].join('\n'),
    });
  });

  it('reports a name taken in the same scope', async () => {
    const result = await run(['save', 'prefers-pnpm', ...args, '--content', 'x'], {
      memories: all,
    });
    expect(result.code).toBe(1);
    expect(result.stderr).toBe('mindbridge: A memory named "prefers-pnpm" already exists here.\n');
  });
});

describe('update', () => {
  it('changes only the fields given', async () => {
    const result = await run(['update', 'prefers-pnpm', '--description', 'Always pnpm'], {
      memories: all,
    });
    expect(result.api.memories[0]).toEqual({ ...pnpm, description: 'Always pnpm' });
    expect(result).toMatchObject({
      code: 0,
      stdout: `Updated prefers-pnpm · id ${pnpm.id}\n`,
    });
    expect(result.api.requests.at(-1)).toBe(`PATCH /v1/memories/${pnpm.id}`);
  });

  it('renames, retypes and takes the content from stdin', async () => {
    const result = await run(
      ['update', 'concise', '-g', '-n', 'brief', '-t', 'feedback', '-c', '-', '--json'],
      { memories: all, stdin: 'Keep it brief' },
    );
    const updated = { ...concise, name: 'brief', type: 'feedback', content: 'Keep it brief' };
    expect(result.api.memories[2]).toEqual(updated);
    expect(JSON.parse(result.stdout)).toEqual(updated);
  });

  it('fails as a usage error when nothing would change', async () => {
    const result = await run(['update', 'prefers-pnpm'], { memories: all });
    expect(result).toMatchObject({
      code: 2,
      stderr: 'mindbridge: Nothing to update: pass --type, --name, --description or --content.\n',
    });
    expect(result.api.requests).toEqual([]);
  });
});

describe('delete', () => {
  it('asks first, on the terminal', async () => {
    const result = await run(['delete', 'prefers-pnpm'], { memories: all, confirm: true });
    expect(result.questions).toEqual([`Delete prefers-pnpm (feedback, ${PROJECT})? [y/N] `]);
    expect(result.api.memories).not.toContainEqual(pnpm);
    expect(result).toMatchObject({ code: 0, stdout: `Deleted prefers-pnpm · id ${pnpm.id}\n` });
  });

  it('keeps the memory when the answer is no', async () => {
    const result = await run(['delete', 'concise'], { memories: all, confirm: false });
    expect(result.questions).toEqual(['Delete concise (user, global)? [y/N] ']);
    expect(result.api.memories).toContainEqual(concise);
    expect(result).toMatchObject({ code: 1, stdout: '', stderr: 'mindbridge: Not deleted.\n' });
  });

  it('needs --yes without a terminal, and then does not ask', async () => {
    const refused = await run(['delete', 'prefers-pnpm'], { memories: all, confirm: null });
    expect(refused).toMatchObject({
      code: 2,
      stderr: 'mindbridge: Not deleted: pass --yes when there is no terminal to ask on.\n',
    });
    expect(refused.api.memories).toContainEqual(pnpm);

    const forced = await run(['delete', 'prefers-pnpm', '--yes'], { memories: all });
    expect(forced.questions).toEqual([]);
    expect(forced.api.memories).not.toContainEqual(pnpm);
  });

  it('looks only among global memories with --global', async () => {
    const result = await run(['delete', 'prefers-pnpm', '--global', '-y'], { memories: all });
    expect(result.code).toBe(1);
    expect(result.api.memories).toContainEqual(pnpm);
  });
});

describe('handoff', () => {
  const handoff = memory({
    name: 'handoff',
    project: PROJECT,
    type: 'project',
    content: '## Goal',
  });
  // A global memory may carry the reserved name too: it isn't this project's handoff.
  const globalNamesake = memory({ name: 'handoff', type: 'user' });
  let clean: string;

  beforeAll(() => {
    clean = mkdtempSync(join(tmpdir(), 'mindbridge-cli-handoff-'));
    execFileSync('git', ['init', '--quiet', '--initial-branch', 'main'], { cwd: clean });
  });

  afterAll(() => {
    rmSync(clean, { recursive: true, force: true });
  });

  it("prints the project's handoff, the repository and the other memories", async () => {
    const result = await run(['handoff'], {
      cwd: clean,
      // The global namesake comes first: only the project's own handoff may be picked.
      memories: [globalNamesake, ...all, handoff],
    });
    expect(result.code).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toMatch(
      new RegExp(`^# Handoff: ${PROJECT}\\n\\n.*\\n\\n## Goal\\n\\n_Saved `),
    );
    expect(result.stdout).toContain('## Repository\n\nBranch: main\n\nUncommitted changes: none');
    const listed = [...result.stdout.matchAll(/^### (\S+) \((\w+), (\S+)\)$/gm)].map(
      ([, name, type, scope]) => `${name} ${type} ${scope}`,
    );
    expect(listed).toEqual([
      'handoff user global',
      `prefers-pnpm feedback ${PROJECT}`,
      `deploy-freeze project ${PROJECT}`,
      'concise user global',
    ]);
  });

  it('prints the card as JSON', async () => {
    const result = await run(['handoff', '--json'], { cwd: notARepo, memories: [pnpm, handoff] });
    expect(JSON.parse(result.stdout)).toEqual({
      project: PROJECT,
      handoff,
      git: null,
      memories: [pnpm],
    });
  });

  it('still helps when no handoff was saved', async () => {
    const result = await run(['handoff'], { memories: all });
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('_No handoff saved for this project yet');
  });

  it('needs a project', async () => {
    const result = await run(['handoff'], { env: noProject });
    expect(result).toMatchObject({
      code: 2,
      stdout: '',
      stderr:
        'mindbridge: No project detected (no git "origin" remote here, MINDBRIDGE_PROJECT is unset and --project was not given): handoffs belong to a project.\n',
    });
    expect(result.api.requests).toEqual([]);
  });
});
