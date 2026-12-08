import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { MatchersV3, PactV3 } from '@pact-foundation/pact';
import { beforeAll, describe, expect, it } from 'vitest';
import { main } from './main.js';

/**
 * The CLI's contract with the API, written by its real code (`main`) against
 * Pact's mock server. The API verifies it (apps/api/test/contract). Run with
 * `pnpm test:contract` from the repository root.
 */
const { eachLike, integer, like, regex, uuid, fromProviderState } = MatchersV3;

const PACT_DIR = fileURLToPath(new URL('../../../pacts', import.meta.url));
const PACT_FILE = `${PACT_DIR}/mindbridge-cli-mindbridge-api.json`;
const PROJECT = 'github.com/acme/widgets';
const ID = '6f1c1f0e-2b8e-4d55-9a5e-0f4f3c2b1a00';
/** The placeholder key in the contract; the provider swaps in a real one. */
const KEY = `mb_${'c'.repeat(43)}`;
const REJECTED_KEY = `mb_${'x'.repeat(43)}`;

/** Provider states: the vocabulary every consumer shares with the API. */
const NO_MEMORIES = { description: 'no memories' };
const ONE_MEMORY = { description: 'a memory "prefers-pnpm" in github.com/acme/widgets' };

// Patterns are strings: Pact's Rust core rejects JavaScript-only escapes such as \/.
const authorized = { authorization: regex('^Bearer mb_[A-Za-z0-9_-]{43}$', `Bearer ${KEY}`) };
// Content-Type is compared as a value: Pact parses the media type and its parameters,
// so a regex on the whole header never matches. Header names use Pact's casing, or it
// adds a second Content-Type of its own.
const json = { 'Content-Type': 'application/json; charset=utf-8' };
const problemJson = { 'Content-Type': 'application/problem+json; charset=utf-8' };
const sendsJson = { 'Content-Type': 'application/json' };
const timestamp = regex(
  '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$',
  '2026-11-25T10:00:00.000Z',
);
const memoryPath = fromProviderState('/v1/memories/${id}', `/v1/memories/${ID}`);

function memory(fields: { name: string; description: string; type?: string }) {
  return {
    id: uuid(ID),
    project: like(PROJECT),
    type: regex('^(user|feedback|project|reference)$', fields.type ?? 'feedback'),
    name: like(fields.name),
    description: like(fields.description),
    content: like('The widgets team standardized on pnpm workspaces.'),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

async function cli(argv: string[], url: string, key = KEY) {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const code = await main(argv, {
    env: { MINDBRIDGE_API_URL: url, MINDBRIDGE_API_KEY: key, MINDBRIDGE_PROJECT: PROJECT },
    cwd: tmpdir(),
    columns: 80,
    stdout: (text) => stdout.push(text),
    stderr: (text) => stderr.push(text),
    readStdin: () => Promise.resolve(''),
    confirm: () => Promise.resolve(null),
  });
  return { code, stdout: stdout.join(''), stderr: stderr.join('') };
}

const pact = new PactV3({
  consumer: 'mindbridge-cli',
  provider: 'mindbridge-api',
  dir: PACT_DIR,
  logLevel: 'warn',
});

/** What `mindbridge index` asks for: the index, a page of up to 1,000 summaries. */
const indexRequest = (key = KEY) => ({
  method: 'GET',
  path: '/v1/memories/index',
  query: { project: PROJECT, includeGlobal: 'true', limit: '1000', offset: '0' },
  headers: key === KEY ? authorized : { authorization: `Bearer ${key}` },
});

const readById = {
  states: [ONE_MEMORY],
  uponReceiving: 'a request for a memory by id',
  withRequest: { method: 'GET', path: memoryPath, headers: authorized },
  willRespondWith: {
    status: 200,
    headers: json,
    body: memory({ name: 'prefers-pnpm', description: 'Use pnpm, never npm' }),
  },
};

beforeAll(() => {
  // Each run writes the contract from scratch: nothing stale survives.
  rmSync(PACT_FILE, { force: true });
});

describe('mindbridge-cli → mindbridge-api', { tags: ['CT-01'] }, () => {
  it("index: lists the project's memories and the global ones, without content", async () => {
    // No content (nor creation date) is asked for: the index shows summaries.
    const {
      content: _content,
      createdAt: _createdAt,
      ...summary
    } = memory({ name: 'prefers-pnpm', description: 'Use pnpm, never npm' });
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request for the index of a project and the global memories',
      withRequest: indexRequest(),
      willRespondWith: {
        status: 200,
        headers: json,
        body: {
          items: eachLike(summary),
          total: integer(1),
          limit: integer(1000),
          offset: integer(0),
        },
      },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await cli(['index'], url);
      expect(result.code, result.stderr).toBe(0);
      expect(result.stdout).toContain('[feedback] prefers-pnpm: Use pnpm, never npm');
    });
  });

  it('get: prints a memory by id', async () => {
    pact.addInteraction(readById);
    await pact.executeTest(async ({ url }) => {
      const result = await cli(['get', ID, '--json'], url);
      expect(result.code, result.stderr).toBe(0);
      expect(JSON.parse(result.stdout)).toMatchObject({ id: ID, name: 'prefers-pnpm' });
    });
  });

  it('save: creates a memory in the project', async () => {
    pact.addInteraction({
      states: [NO_MEMORIES],
      uponReceiving: 'a request to create a memory in a project',
      withRequest: {
        method: 'POST',
        path: '/v1/memories',
        headers: { ...authorized, ...sendsJson },
        body: {
          project: PROJECT,
          type: 'reference',
          name: 'runbook',
          description: 'Where the runbook is',
          content: 'In the wiki.',
        },
      },
      willRespondWith: {
        status: 201,
        headers: json,
        body: memory({ name: 'runbook', description: 'Where the runbook is', type: 'reference' }),
      },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await cli(
        ['save', 'runbook', '-t', 'reference', '-d', 'Where the runbook is', '-c', 'In the wiki.'],
        url,
      );
      expect(result.code, result.stderr).toBe(0);
      expect(result.stdout).toBe(`Saved runbook (reference, ${PROJECT}) · id ${ID}\n`);
    });
  });

  it('update: reads the memory, then changes only the field given', async () => {
    pact.addInteraction(readById);
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request to change the description of a memory',
      withRequest: {
        method: 'PATCH',
        path: memoryPath,
        headers: { ...authorized, ...sendsJson },
        body: { description: 'Always pnpm' },
      },
      willRespondWith: {
        status: 200,
        headers: json,
        body: memory({ name: 'prefers-pnpm', description: 'Always pnpm' }),
      },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await cli(['update', ID, '--description', 'Always pnpm'], url);
      expect(result.code, result.stderr).toBe(0);
      expect(result.stdout).toBe(`Updated prefers-pnpm · id ${ID}\n`);
    });
  });

  it('delete: reads the memory, then deletes it', async () => {
    pact.addInteraction(readById);
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request to delete a memory',
      withRequest: { method: 'DELETE', path: memoryPath, headers: authorized },
      willRespondWith: { status: 204 },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await cli(['delete', ID, '--yes'], url);
      expect(result.code, result.stderr).toBe(0);
      expect(result.stdout).toBe(`Deleted prefers-pnpm · id ${ID}\n`);
    });
  });

  it('a rejected key: the API explains, the CLI relays it', async () => {
    pact.addInteraction({
      states: [NO_MEMORIES],
      uponReceiving: 'a request with a key the API does not know',
      withRequest: indexRequest(REJECTED_KEY),
      willRespondWith: {
        status: 401,
        headers: { ...problemJson, 'www-authenticate': like('Bearer realm="mindbridge"') },
        body: {
          type: like('about:blank'),
          title: like('Unauthorized'),
          status: 401,
          code: 'UNAUTHORIZED',
          detail: like('A valid API key is required: Authorization: Bearer <key>.'),
        },
      },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await cli(['index'], url, REJECTED_KEY);
      expect(result.code).toBe(1);
      expect(result.stderr).toBe(
        'mindbridge: A valid API key is required: Authorization: Bearer <key>.\n',
      );
    });
  });

  it('an invalid memory: the API names the field, the CLI prints it', async () => {
    pact.addInteraction({
      states: [NO_MEMORIES],
      uponReceiving: 'a request to create a memory whose name is not kebab-case',
      withRequest: {
        method: 'POST',
        path: '/v1/memories',
        headers: { ...authorized, ...sendsJson },
        body: {
          project: PROJECT,
          type: 'reference',
          name: 'Runbook',
          description: 'Where the runbook is',
          content: 'In the wiki.',
        },
      },
      willRespondWith: {
        status: 400,
        headers: problemJson,
        body: {
          status: 400,
          code: 'VALIDATION_ERROR',
          detail: like('The request is invalid.'),
          errors: eachLike({
            path: 'body.name',
            message: like('must be kebab-case (e.g. "prefers-pnpm")'),
          }),
        },
      },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await cli(
        ['save', 'Runbook', '-t', 'reference', '-d', 'Where the runbook is', '-c', 'In the wiki.'],
        url,
      );
      expect(result.code).toBe(1);
      expect(result.stderr).toBe(
        'mindbridge: The request is invalid.\n  body.name: must be kebab-case (e.g. "prefers-pnpm")\n',
      );
    });
  });
});
