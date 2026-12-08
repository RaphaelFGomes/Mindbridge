import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { createApiClient } from '@mindbridge/api-client';
import { MatchersV3, PactV3 } from '@pact-foundation/pact';
import { beforeAll, describe, expect, it } from 'vitest';
import { createServer } from './server.js';

/**
 * The MCP server's contract with the API: its real tools, called by a real MCP
 * client, against Pact's mock server. The API verifies it (apps/api/test/contract).
 * Matcher notes (Content-Type as a value, regex patterns as strings): AGENTS.md.
 */
const { eachLike, integer, like, regex, uuid, fromProviderState } = MatchersV3;

const PACT_DIR = fileURLToPath(new URL('../../../pacts', import.meta.url));
const PROJECT = 'github.com/acme/widgets';
const ID = '6f1c1f0e-2b8e-4d55-9a5e-0f4f3c2b1a00';
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';
const KEY = `mb_${'c'.repeat(43)}`;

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

function memory(fields: { name: string; description: string; type?: string; content?: string }) {
  return {
    id: uuid(ID),
    project: like(PROJECT),
    type: regex('^(user|feedback|project|reference)$', fields.type ?? 'feedback'),
    name: like(fields.name),
    description: like(fields.description),
    content: like(fields.content ?? 'The widgets team standardized on pnpm workspaces.'),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

const prefersPnpm = memory({ name: 'prefers-pnpm', description: 'Use pnpm, never npm' });

/** How the index lists a memory: no content (nor creation date) is asked for. */
const { content: _content, createdAt: _createdAt, ...prefersPnpmSummary } = prefersPnpm;

const pact = new PactV3({
  consumer: 'mindbridge-mcp',
  provider: 'mindbridge-api',
  dir: PACT_DIR,
  logLevel: 'warn',
});

/** The real MCP server, its API client pointed at Pact's mock server. */
async function call(url: string, name: string, args: Record<string, unknown> = {}) {
  const server = createServer({
    api: createApiClient({ baseUrl: url, apiKey: KEY }),
    project: PROJECT,
  });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'contract-tests', version: '0.0.0' });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  try {
    return (await client.callTool({ name, arguments: args })) as CallToolResult;
  } finally {
    await client.close();
  }
}

const text = (result: CallToolResult) =>
  result.content.map((part) => (part.type === 'text' ? part.text : '')).join('\n');

beforeAll(() => {
  rmSync(`${PACT_DIR}/mindbridge-mcp-mindbridge-api.json`, { force: true });
});

describe('mindbridge-mcp → mindbridge-api', { tags: ['CT-02'] }, () => {
  it("memory_index: the project's memories and the global ones, without content", async () => {
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request for the index of a project and the global memories',
      withRequest: {
        method: 'GET',
        path: '/v1/memories/index',
        query: { project: PROJECT, includeGlobal: 'true', limit: '1000', offset: '0' },
        headers: authorized,
      },
      willRespondWith: {
        status: 200,
        headers: json,
        body: {
          items: eachLike(prefersPnpmSummary),
          total: integer(1),
          limit: integer(1000),
          offset: integer(0),
        },
      },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await call(url, 'memory_index');
      expect(result.isError, text(result)).toBeFalsy();
      expect(text(result)).toContain('- [feedback] prefers-pnpm: Use pnpm, never npm');
    });
  });

  it('get_memory: one memory in full', async () => {
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request for a memory by id',
      withRequest: { method: 'GET', path: memoryPath, headers: authorized },
      willRespondWith: { status: 200, headers: json, body: prefersPnpm },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await call(url, 'get_memory', { id: ID });
      expect(result.isError, text(result)).toBeFalsy();
      expect(result.structuredContent).toMatchObject({ memory: { id: ID, name: 'prefers-pnpm' } });
    });
  });

  it('get_memory: an unknown id gets a hint to look at the index', async () => {
    pact.addInteraction({
      states: [NO_MEMORIES],
      uponReceiving: 'a request for a memory that does not exist',
      withRequest: { method: 'GET', path: `/v1/memories/${UNKNOWN_ID}`, headers: authorized },
      willRespondWith: {
        status: 404,
        headers: problemJson,
        body: { status: 404, code: 'NOT_FOUND', detail: like(`Memory ${UNKNOWN_ID} not found.`) },
      },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await call(url, 'get_memory', { id: UNKNOWN_ID });
      expect(result.isError).toBe(true);
      expect(text(result)).toBe(
        'No memory with this id. Call memory_index to see the current ids.',
      );
    });
  });

  it('save_memory: one fact, in the current project', async () => {
    pact.addInteraction({
      states: [NO_MEMORIES],
      uponReceiving: 'a request to create a memory in a project',
      withRequest: {
        method: 'POST',
        path: '/v1/memories',
        headers: { ...authorized, ...sendsJson },
        body: {
          project: PROJECT,
          type: 'project',
          name: 'deploy-freeze',
          description: 'No deploys until the 2nd',
          content: 'Release freeze agreed with the platform team.',
        },
      },
      willRespondWith: {
        status: 201,
        headers: json,
        body: memory({
          name: 'deploy-freeze',
          description: 'No deploys until the 2nd',
          type: 'project',
        }),
      },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await call(url, 'save_memory', {
        type: 'project',
        name: 'deploy-freeze',
        description: 'No deploys until the 2nd',
        content: 'Release freeze agreed with the platform team.',
      });
      expect(result.isError, text(result)).toBeFalsy();
      expect(text(result)).toMatch(/^Saved\./);
    });
  });

  it('save_memory: a name taken in the scope gets a hint to update instead', async () => {
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request to create a memory whose name is taken in its scope',
      withRequest: {
        method: 'POST',
        path: '/v1/memories',
        headers: { ...authorized, ...sendsJson },
        body: {
          project: PROJECT,
          type: 'feedback',
          name: 'prefers-pnpm',
          description: 'Use pnpm',
          content: 'Again.',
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
      const result = await call(url, 'save_memory', {
        type: 'feedback',
        name: 'prefers-pnpm',
        description: 'Use pnpm',
        content: 'Again.',
      });
      expect(result.isError).toBe(true);
      expect(text(result)).toMatch(/memory_index.*update_memory/s);
    });
  });

  it('update_memory: only the fields given', async () => {
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request to change the content of a memory',
      withRequest: {
        method: 'PATCH',
        path: memoryPath,
        headers: { ...authorized, ...sendsJson },
        body: { content: 'pnpm 12 or newer.' },
      },
      willRespondWith: {
        status: 200,
        headers: json,
        body: memory({
          name: 'prefers-pnpm',
          description: 'Use pnpm, never npm',
          content: 'pnpm 12 or newer.',
        }),
      },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await call(url, 'update_memory', { id: ID, content: 'pnpm 12 or newer.' });
      expect(result.isError, text(result)).toBeFalsy();
      expect(text(result)).toMatch(/^Updated\./);
    });
  });

  it('delete_memory', async () => {
    pact.addInteraction({
      states: [ONE_MEMORY],
      uponReceiving: 'a request to delete a memory',
      withRequest: { method: 'DELETE', path: memoryPath, headers: authorized },
      willRespondWith: { status: 204 },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await call(url, 'delete_memory', { id: ID });
      expect(result.isError, text(result)).toBeFalsy();
      expect(text(result)).toBe(`Deleted memory ${ID}.`);
    });
  });

  it("save_handoff: looks for the project's handoff, then saves the first one", async () => {
    pact.addInteraction({
      states: [NO_MEMORIES],
      uponReceiving: "a request for a project's own memories, without the global ones",
      withRequest: {
        method: 'GET',
        path: '/v1/memories',
        query: { project: PROJECT, includeGlobal: 'false', limit: '100', offset: '0' },
        headers: authorized,
      },
      willRespondWith: {
        status: 200,
        headers: json,
        body: { items: [], total: 0, limit: 100, offset: 0 },
      },
    });
    pact.addInteraction({
      states: [NO_MEMORIES],
      uponReceiving: "a request to create a project's handoff",
      withRequest: {
        method: 'POST',
        path: '/v1/memories',
        headers: { ...authorized, ...sendsJson },
        body: {
          project: PROJECT,
          name: 'handoff',
          type: 'project',
          description: 'Session handoff: Ship the CLI',
          content:
            '## Goal\n\nShip the CLI\n\n## Current state\n\nDocs pending.\n\n## Next steps\n\n1. Write the docs',
        },
      },
      willRespondWith: {
        status: 201,
        headers: json,
        body: memory({
          name: 'handoff',
          description: 'Session handoff: Ship the CLI',
          type: 'project',
        }),
      },
    });
    await pact.executeTest(async ({ url }) => {
      const result = await call(url, 'save_handoff', {
        goal: 'Ship the CLI',
        state: 'Docs pending.',
        nextSteps: ['Write the docs'],
      });
      expect(result.isError, text(result)).toBeFalsy();
      expect(text(result)).toMatch(/^Handoff saved\./);
    });
  });
});
