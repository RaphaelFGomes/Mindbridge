import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApiClient, MindbridgeApiError } from '@mindbridge/api-client';
import { MatchersV3, PactV3 } from '@pact-foundation/pact';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseFilters, toListQuery } from './filters';
import { toFormState, toMemoryPatch, toNewMemory, type FormValues } from './memory-form';

/**
 * The web app's contract with the API. Pages call the API through `withApi`
 * (server-only, so not importable here) with requests shaped by these pure
 * functions, used as is: the sign-in key check, the filtered list, view,
 * create, edit, delete, and the problems the forms map onto fields.
 * Matcher notes (Content-Type as a value, regex patterns as strings): AGENTS.md.
 */
const { eachLike, integer, like, regex, uuid, fromProviderState } = MatchersV3;

const PACT_DIR = fileURLToPath(new URL('../../../../pacts', import.meta.url));
const PROJECT = 'github.com/acme/widgets';
const ID = '6f1c1f0e-2b8e-4d55-9a5e-0f4f3c2b1a00';
const KEY = `mb_${'c'.repeat(43)}`;
const REJECTED_KEY = `mb_${'x'.repeat(43)}`;

const NO_MEMORIES = { description: 'no memories' };
const ONE_MEMORY = { description: 'a memory "prefers-pnpm" in github.com/acme/widgets' };

const authorized = { authorization: regex('^Bearer mb_[A-Za-z0-9_-]{43}$', `Bearer ${KEY}`) };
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

const prefersPnpm = memory({ name: 'prefers-pnpm', description: 'Use pnpm, never npm' });
const page = (items: unknown, limit: number) => ({
  items,
  total: integer(1),
  limit: integer(limit),
  offset: integer(0),
});

/** What the new-memory form posts. */
const runbookForm: FormValues = {
  type: 'reference',
  name: 'runbook',
  description: 'Where the runbook is',
  content: 'In the wiki.',
  project: ' GitHub.com/Acme/Widgets ',
  scope: 'project',
};

const pact = new PactV3({
  consumer: 'mindbridge-web',
  provider: 'mindbridge-api',
  dir: PACT_DIR,
  logLevel: 'warn',
});

const api = (url: string, apiKey = KEY) => createApiClient({ baseUrl: url, apiKey });

beforeAll(() => {
  rmSync(`${PACT_DIR}/mindbridge-web-mindbridge-api.json`, { force: true });
});

describe('mindbridge-web → mindbridge-api', { tags: ['CT-03'] }, () => {
  it('sign-in: checks the key with a one-item list', async () => {
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a one-item list, to check a key',
      withRequest: {
        method: 'GET',
        path: '/v1/memories',
        query: { limit: '1' },
        headers: authorized,
      },
      willRespondWith: { status: 200, headers: json, body: page(eachLike(prefersPnpm), 1) },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await api(url).list({ limit: 1 });
      expect(result.items).toHaveLength(1);
    });
  });

  it('sign-in: a key the API does not know is refused', async () => {
    pact.addInteraction({
      states: [NO_MEMORIES],
      uponReceiving: 'a one-item list with a key the API does not know',
      withRequest: {
        method: 'GET',
        path: '/v1/memories',
        query: { limit: '1' },
        headers: { authorization: `Bearer ${REJECTED_KEY}` },
      },
      willRespondWith: {
        status: 401,
        headers: problemJson,
        body: { status: 401, code: 'UNAUTHORIZED', detail: like('A valid API key is required.') },
      },
    });
    await pact.executeTest(async ({ url }) => {
      const failure = await api(url, REJECTED_KEY)
        .list({ limit: 1 })
        .catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(MindbridgeApiError);
      expect((failure as MindbridgeApiError).status).toBe(401);
    });
  });

  it('the list page, filtered by project and type, global memories excluded', async () => {
    const query = toListQuery(
      parseFilters({ project: 'GitHub.com/Acme/Widgets', type: 'feedback', global: 'exclude' }),
    );
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: "a page of a project's memories of one type, without the global ones",
      withRequest: {
        method: 'GET',
        path: '/v1/memories',
        query: {
          project: PROJECT,
          includeGlobal: 'false',
          type: 'feedback',
          limit: '20',
          offset: '0',
        },
        headers: authorized,
      },
      willRespondWith: { status: 200, headers: json, body: page(eachLike(prefersPnpm), 20) },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await api(url).list(query);
      expect(result.items[0]).toMatchObject({ name: 'prefers-pnpm', type: 'feedback' });
    });
  });

  it('the memory page', async () => {
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request for a memory by id',
      withRequest: { method: 'GET', path: memoryPath, headers: authorized },
      willRespondWith: { status: 200, headers: json, body: prefersPnpm },
    });
    await pact.executeTest(async ({ url }) => {
      expect(await api(url).get(ID)).toMatchObject({ id: ID, name: 'prefers-pnpm' });
    });
  });

  it('the new-memory form', async () => {
    pact.addInteraction({
      states: [NO_MEMORIES],
      uponReceiving: 'a request to create a memory in a project',
      withRequest: {
        method: 'POST',
        path: '/v1/memories',
        headers: { ...authorized, ...sendsJson },
        body: {
          type: 'reference',
          name: 'runbook',
          description: 'Where the runbook is',
          content: 'In the wiki.',
          project: PROJECT,
        },
      },
      willRespondWith: {
        status: 201,
        headers: json,
        body: memory({ name: 'runbook', description: 'Where the runbook is', type: 'reference' }),
      },
    });
    await pact.executeTest(async ({ url }) => {
      expect(await api(url).create(toNewMemory(runbookForm))).toMatchObject({ id: ID });
    });
  });

  it('the edit form sends every field', async () => {
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request to change every field of a memory',
      withRequest: {
        method: 'PATCH',
        path: memoryPath,
        headers: { ...authorized, ...sendsJson },
        body: {
          type: 'feedback',
          name: 'prefers-pnpm',
          description: 'Always pnpm',
          content: 'pnpm 12 or newer.',
        },
      },
      willRespondWith: {
        status: 200,
        headers: json,
        body: memory({ name: 'prefers-pnpm', description: 'Always pnpm' }),
      },
    });
    await pact.executeTest(async ({ url }) => {
      const patch = toMemoryPatch({
        ...runbookForm,
        type: 'feedback',
        name: 'prefers-pnpm',
        description: 'Always pnpm',
        content: 'pnpm 12 or newer.',
      });
      expect(await api(url).update(ID, patch)).toMatchObject({ description: 'Always pnpm' });
    });
  });

  it('the delete dialog', async () => {
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request to delete a memory',
      withRequest: { method: 'DELETE', path: memoryPath, headers: authorized },
      willRespondWith: { status: 204 },
    });
    await pact.executeTest(async ({ url }) => {
      await expect(api(url).remove(ID)).resolves.toBeUndefined();
    });
  });

  it('the form shows the field the API names', async () => {
    pact.addInteraction({
      states: [NO_MEMORIES],
      uponReceiving: 'a request to create a memory whose name is not kebab-case',
      withRequest: {
        method: 'POST',
        path: '/v1/memories',
        headers: { ...authorized, ...sendsJson },
        body: {
          type: 'reference',
          name: 'Runbook',
          description: 'Where the runbook is',
          content: 'In the wiki.',
          project: PROJECT,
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
      const values = { ...runbookForm, name: 'Runbook' };
      const failure = await api(url)
        .create(toNewMemory(values))
        .catch((error: unknown) => error);
      expect(toFormState(failure, values).fieldErrors).toEqual({
        name: 'must be kebab-case (e.g. "prefers-pnpm")',
      });
    });
  });

  it('the form flags a name taken in its scope', async () => {
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request to create a memory whose name is taken in its scope',
      withRequest: {
        method: 'POST',
        path: '/v1/memories',
        headers: { ...authorized, ...sendsJson },
        body: {
          type: 'feedback',
          name: 'prefers-pnpm',
          description: 'Use pnpm',
          content: 'Again.',
          project: PROJECT,
        },
      },
      willRespondWith: {
        status: 409,
        headers: problemJson,
        body: {
          status: 409,
          code: 'CONFLICT',
          detail: like('A memory named "prefers-pnpm" already exists.'),
        },
      },
    });
    await pact.executeTest(async ({ url }) => {
      const values = {
        ...runbookForm,
        type: 'feedback',
        name: 'prefers-pnpm',
        description: 'Use pnpm',
        content: 'Again.',
      };
      const failure = await api(url)
        .create(toNewMemory(values))
        .catch((error: unknown) => error);
      expect(toFormState(failure, values).fieldErrors).toEqual({
        name: 'A memory with this name already exists in this scope.',
      });
    });
  });
});
