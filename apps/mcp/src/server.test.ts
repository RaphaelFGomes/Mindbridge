import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { createApiClient, type Memory } from '@mindbridge/api-client';
import { createServer } from './server.js';

const API_URL = 'http://api.test';
const KEY = `mb_${'k'.repeat(43)}`;
const PROJECT = 'github.com/acme/widgets';

const memory = (overrides: Partial<Memory> = {}): Memory => ({
  id: '6f1c1f0e-2b8e-4d55-9a5e-0f4f3c2b1a00',
  project: PROJECT,
  type: 'feedback',
  name: 'prefers-pnpm',
  description: 'Use pnpm, never npm',
  content: 'The widgets team standardized on pnpm workspaces.',
  createdAt: '2026-11-25T10:00:00.000Z',
  updatedAt: '2026-11-25T10:00:00.000Z',
  ...overrides,
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  });

const problem = (status: number, code: string, detail: string, errors?: object[]) =>
  json(status, { type: 'about:blank', title: 'x', status, code, detail, errors });

const page = (items: Memory[], total = items.length) =>
  json(200, { items, total, limit: 100, offset: 0 });

/** A page of the memory index: summaries, without content, as /v1/memories/index answers. */
const indexPage = (items: Memory[], total = items.length) =>
  json(200, {
    items: items.map(({ content: _content, createdAt: _createdAt, ...summary }) => summary),
    total,
    limit: 1000,
    offset: 0,
  });

/** Fake API: answers with queued responses and records every request it receives. */
function fakeApi(...responses: (Response | Error)[]) {
  const requests: { method: string; url: URL; auth: string | null; body: unknown }[] = [];
  const fetch = async (request: Request) => {
    const text = await request.text();
    requests.push({
      method: request.method,
      url: new URL(request.url),
      auth: request.headers.get('authorization'),
      body: text ? JSON.parse(text) : undefined,
    });
    const next = responses.shift();
    if (next === undefined) throw new Error(`Unexpected request ${request.method} ${request.url}`);
    if (next instanceof Error) throw next;
    return next;
  };
  return { fetch, requests };
}

const clients: Client[] = [];

async function connect(project: string | null, api: ReturnType<typeof fakeApi>) {
  const server = createServer({
    api: createApiClient({ baseUrl: API_URL, apiKey: KEY, fetch: api.fetch }),
    project,
  });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'unit-tests', version: '0.0.0' });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  clients.push(client);
  return client;
}

const call = async (client: Client, name: string, args: Record<string, unknown> = {}) =>
  (await client.callTool({ name, arguments: args })) as CallToolResult;

const text = (result: CallToolResult) =>
  result.content.map((part) => (part.type === 'text' ? part.text : '')).join('\n');

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
});

describe('MCP server', () => {
  it(
    'exposes the memory tools with honest hints and usage instructions',
    { tags: ['U-MCP-01'] },
    async () => {
      const client = await connect(PROJECT, fakeApi());
      const { tools } = await client.listTools();
      const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));

      expect(Object.keys(byName).sort()).toEqual([
        'delete_memory',
        'get_memory',
        'memory_index',
        'save_handoff',
        'save_memory',
        'update_memory',
      ]);
      expect(byName.memory_index?.annotations?.readOnlyHint).toBe(true);
      expect(byName.get_memory?.annotations?.readOnlyHint).toBe(true);
      expect(byName.delete_memory?.annotations?.destructiveHint).toBe(true);
      expect(byName.save_memory?.annotations?.readOnlyHint).toBe(false);
      expect(client.getInstructions()).toMatch(/memory_index/);
      expect(client.getInstructions()).toMatch(/Never save secrets/);
      expect(client.getInstructions()).toMatch(/switch to another assistant.*save_handoff/);
    },
  );

  it('announces itself with the package version', { tags: ['U-MCP-01'] }, async () => {
    const client = await connect(PROJECT, fakeApi());
    const { version } = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    ) as { version: string };
    expect(client.getServerVersion()).toEqual({ name: 'mindbridge', version });
  });

  it(
    'describes every tool and parameter, since assistants choose tools by reading them',
    { tags: ['U-MCP-01'] },
    async () => {
      const client = await connect(PROJECT, fakeApi());
      const { tools } = await client.listTools();

      for (const tool of tools) {
        expect(tool.title?.length, tool.name).toBeGreaterThan(5);
        expect(tool.description?.length, tool.name).toBeGreaterThan(15);
        const properties = (tool.inputSchema.properties ?? {}) as Record<
          string,
          { description?: string }
        >;
        for (const [name, property] of Object.entries(properties)) {
          if (name !== 'scope')
            expect(property.description?.length, `${tool.name}.${name}`).toBeGreaterThan(15);
        }
      }
    },
  );

  // Each one answers a mistake a model made in the AI evals (tests/evals).
  it(
    'steers assistants away from the mistakes the AI evals caught',
    { tags: ['U-MCP-02'] },
    async () => {
      const client = await connect(PROJECT, fakeApi());
      const { tools } = await client.listTools();
      const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));

      // It filtered the index by type "project", meaning "this project", and missed global memories.
      expect(byName.memory_index?.inputSchema.properties ?? {}).toEqual({});
      // It answered from general knowledge without reading the memory at all.
      expect(client.getInstructions()).toMatch(
        /Before your first answer in a session.*memory_index/,
      );
      expect(byName.memory_index?.description).toMatch(/before your first answer/);
      // It answered from an index line without reading the memory.
      expect(byName.memory_index?.description).toMatch(/only a summary.*get_memory/);
      // It saved a near-duplicate without looking at the index.
      expect(byName.save_memory?.description).toMatch(
        /memory_index first.*update_memory instead of saving a near-duplicate/,
      );
    },
  );

  it('declares honest behaviour hints for every tool', { tags: ['U-MCP-01'] }, async () => {
    const client = await connect(PROJECT, fakeApi());
    const { tools } = await client.listTools();
    const hints = Object.fromEntries(tools.map((tool) => [tool.name, tool.annotations]));

    expect(hints).toEqual({
      memory_index: { readOnlyHint: true, openWorldHint: false },
      get_memory: { readOnlyHint: true, openWorldHint: false },
      save_memory: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      update_memory: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      delete_memory: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
      save_handoff: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    });
  });

  it(
    'declares structured output for every tool that returns data',
    { tags: ['U-MCP-01'] },
    async () => {
      const client = await connect(PROJECT, fakeApi());
      const { tools } = await client.listTools();
      const outputs = Object.fromEntries(
        tools.map((tool) => [tool.name, Object.keys(tool.outputSchema?.properties ?? {}).sort()]),
      );

      expect(outputs).toEqual({
        memory_index: ['memories', 'project'],
        get_memory: ['memory'],
        save_memory: ['memory'],
        update_memory: ['memory'],
        delete_memory: [],
        save_handoff: ['memory'],
      });
      const index = tools.find((tool) => tool.name === 'memory_index');
      const entry = (index?.outputSchema?.properties?.memories as { items: { properties: object } })
        .items.properties;
      expect(Object.keys(entry).sort()).toEqual(['description', 'id', 'name', 'project', 'type']);
    },
  );

  describe('memory_index', () => {
    it(
      'lists the project plus global memories, authenticated with the API key',
      { tags: ['U-MCP-03'] },
      async () => {
        const api = fakeApi(
          indexPage([
            memory(),
            memory({ id: 'g-1', project: null, type: 'user', name: 'prefers-concise' }),
          ]),
        );
        const client = await connect(PROJECT, api);

        const result = await call(client, 'memory_index');

        expect(api.requests).toHaveLength(1);
        const [request] = api.requests;
        expect(request?.method).toBe('GET');
        expect(request?.auth).toBe(`Bearer ${KEY}`);
        // The index, not the listing: summaries only, the content stays in the API.
        expect(request?.url.pathname).toBe('/v1/memories/index');
        expect(Object.fromEntries(request?.url.searchParams ?? [])).toEqual({
          project: PROJECT,
          includeGlobal: 'true',
          limit: '1000',
          offset: '0',
        });
        expect(text(result)).toContain(`## Project ${PROJECT} (1)`);
        expect(text(result)).toContain('- [feedback] prefers-pnpm: Use pnpm, never npm');
        expect(text(result)).toContain('## Global (1)');
        expect(result.structuredContent).toMatchObject({
          project: PROJECT,
          memories: [{ name: 'prefers-pnpm' }, { name: 'prefers-concise', project: null }],
        });
      },
    );

    it('follows pagination to the end', { tags: ['U-MCP-03'] }, async () => {
      const first = Array.from({ length: 1000 }, (_, i) =>
        memory({ id: `m-${i}`, name: `m-${i}` }),
      );
      const api = fakeApi(
        indexPage(first, 1001),
        indexPage([memory({ id: 'm-1000', name: 'm-1000' })], 1001),
      );
      const client = await connect(PROJECT, api);

      const result = await call(client, 'memory_index');

      expect(api.requests.map((r) => r.url.searchParams.get('offset'))).toEqual(['0', '1000']);
      expect((result.structuredContent as { memories: unknown[] }).memories).toHaveLength(1001);
    });

    it(
      'shows only global memories when no project is detected',
      { tags: ['U-MCP-03'] },
      async () => {
        const api = fakeApi(
          indexPage([memory(), memory({ id: 'g-1', project: null, name: 'global-one' })]),
        );
        const client = await connect(null, api);

        const result = await call(client, 'memory_index');

        expect(api.requests[0]?.url.searchParams.has('project')).toBe(false);
        expect(result.structuredContent).toEqual({
          project: null,
          memories: [
            {
              id: 'g-1',
              project: null,
              type: 'feedback',
              name: 'global-one',
              description: 'Use pnpm, never npm',
            },
          ],
        });
        expect(text(result)).toContain('No project detected');
        expect(text(result)).not.toContain('prefers-pnpm');
        expect(text(result)).toContain('global-one');
      },
    );

    it(
      'lists everything, even for a client that still sends the old type filter',
      { tags: ['U-MCP-02'] },
      async () => {
        const api = fakeApi(
          indexPage([memory(), memory({ id: 'g-1', project: null, type: 'user' })]),
        );
        const client = await connect(PROJECT, api);

        const result = await call(client, 'memory_index', { type: 'user' });

        expect(result.isError).toBeFalsy();
        expect(api.requests[0]?.url.searchParams.has('type')).toBe(false);
        expect(text(result)).toContain('[feedback] prefers-pnpm');
      },
    );
  });

  describe('save_memory', () => {
    const input = {
      type: 'feedback',
      name: 'prefers-pnpm',
      description: 'Use pnpm, never npm',
      content: 'The widgets team standardized on pnpm workspaces.',
    };

    it('saves into the current project by default', { tags: ['U-MCP-04'] }, async () => {
      const api = fakeApi(json(201, memory()));
      const client = await connect(PROJECT, api);

      const result = await call(client, 'save_memory', input);

      expect(api.requests[0]).toMatchObject({
        method: 'POST',
        body: { ...input, project: PROJECT },
      });
      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).toEqual({ memory: memory() });
      expect(text(result)).toMatch(/^Saved\./);
    });

    it('saves a global memory when asked', { tags: ['U-MCP-04'] }, async () => {
      const api = fakeApi(json(201, memory({ project: null })));
      const client = await connect(PROJECT, api);
      await call(client, 'save_memory', { ...input, scope: 'global' });
      expect(api.requests[0]?.body).toMatchObject({ project: null });
    });

    it(
      'still saves global memories when no project is detected',
      { tags: ['U-MCP-04'] },
      async () => {
        const api = fakeApi(json(201, memory({ project: null })));
        const client = await connect(null, api);

        const result = await call(client, 'save_memory', { ...input, scope: 'global' });

        expect(result.isError).toBeFalsy();
        expect(api.requests[0]?.body).toMatchObject({ project: null });
      },
    );

    it(
      'refuses a project memory when no project is detected, without calling the API',
      { tags: ['U-MCP-04'] },
      async () => {
        const api = fakeApi();
        const client = await connect(null, api);

        const result = await call(client, 'save_memory', input);

        expect(result.isError).toBe(true);
        expect(text(result)).toMatch(/scope "global"|MINDBRIDGE_PROJECT/);
        expect(api.requests).toHaveLength(0);
      },
    );

    it('explains how to recover from a duplicate name', { tags: ['U-MCP-07'] }, async () => {
      const client = await connect(PROJECT, fakeApi(problem(409, 'CONFLICT', 'exists')));
      const result = await call(client, 'save_memory', input);
      expect(result.isError).toBe(true);
      expect(text(result)).toMatch(/memory_index.*update_memory/s);
    });

    it('relays field-level validation errors', { tags: ['U-MCP-07'] }, async () => {
      const client = await connect(
        PROJECT,
        fakeApi(
          problem(400, 'VALIDATION_ERROR', 'The request is invalid.', [
            { path: 'body.name', message: 'must be kebab-case (e.g. "prefers-pnpm")' },
          ]),
        ),
      );
      const result = await call(client, 'save_memory', { ...input, name: 'Prefers PNPM' });
      expect(result.isError).toBe(true);
      expect(text(result)).toBe(
        'The request is invalid.\n- body.name: must be kebab-case (e.g. "prefers-pnpm")',
      );
    });
  });

  describe('save_handoff', { tags: ['U-MCP-06'] }, () => {
    const input = {
      goal: 'Ship the CLI',
      state: 'Commands work; docs pending.',
      decisions: ['Bundle with tsdown: one file, npm deps kept external'],
      nextSteps: ['Write the README section', 'Open the release'],
    };
    const content = [
      '## Goal',
      'Ship the CLI',
      '## Current state',
      'Commands work; docs pending.',
      '## Decisions',
      '- Bundle with tsdown: one file, npm deps kept external',
      '## Next steps',
      '1. Write the README section\n2. Open the release',
    ].join('\n\n');
    const listUrl = `/v1/memories?project=${encodeURIComponent(PROJECT)}&includeGlobal=false&limit=100&offset=0`;

    it("saves the project's first handoff", async () => {
      const saved = memory({ name: 'handoff', type: 'project', content });
      const api = fakeApi(page([memory()]), json(201, saved));
      const client = await connect(PROJECT, api);

      const result = await call(client, 'save_handoff', input);

      expect(
        api.requests.map(({ method, url }) => `${method} ${url.pathname}${url.search}`),
      ).toEqual([`GET ${listUrl}`, 'POST /v1/memories']);
      expect(api.requests[1]?.body).toEqual({
        project: PROJECT,
        name: 'handoff',
        type: 'project',
        description: 'Session handoff: Ship the CLI',
        content,
      });
      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).toEqual({ memory: saved });
      expect(text(result)).toMatch(
        /^Handoff saved\. The user can print it with `mindbridge handoff`/,
      );
    });

    it('replaces the previous handoff, whatever type it was saved with', async () => {
      const previous = memory({ id: 'a1b2c3d4-0000-4000-8000-000000000001', name: 'handoff' });
      const api = fakeApi(page([memory(), previous]), json(200, previous));
      const client = await connect(PROJECT, api);

      // No decisions given: the section is left out.
      const { goal, state, nextSteps } = input;
      await call(client, 'save_handoff', { goal, state, nextSteps });

      expect(api.requests[1]).toMatchObject({
        method: 'PATCH',
        url: new URL(`${API_URL}/v1/memories/${previous.id}`),
        body: {
          type: 'project',
          description: 'Session handoff: Ship the CLI',
          content: content.replace(
            '## Decisions\n\n- Bundle with tsdown: one file, npm deps kept external\n\n',
            '',
          ),
        },
      });
    });

    it('needs a project, and asks for a goal, a state and a next step', async () => {
      const api = fakeApi();
      const outside = await call(await connect(null, api), 'save_handoff', input);
      expect(outside.isError).toBe(true);
      expect(text(outside)).toMatch(/^No project detected .*Handoffs belong to a project/);

      const client = await connect(PROJECT, api);
      for (const invalid of [{ goal: '' }, { state: '' }, { nextSteps: [] }]) {
        const result = await call(client, 'save_handoff', { ...input, ...invalid });
        expect(result.isError, JSON.stringify(invalid)).toBe(true);
      }
      expect(api.requests).toHaveLength(0);
    });

    it('turns API failures into tool errors', async () => {
      const client = await connect(PROJECT, fakeApi(problem(401, 'UNAUTHORIZED', 'no')));
      const result = await call(client, 'save_handoff', input);
      expect(result.isError).toBe(true);
      expect(text(result)).toMatch(/rejected the API key/);
    });
  });

  describe('get_memory, update_memory and delete_memory', { tags: ['U-MCP-05'] }, () => {
    it('reads a memory in full', async () => {
      const api = fakeApi(json(200, memory()));
      const client = await connect(PROJECT, api);

      const result = await call(client, 'get_memory', { id: memory().id });

      expect(api.requests[0]?.url.pathname).toBe(`/v1/memories/${memory().id}`);
      expect(text(result)).toContain('# prefers-pnpm');
      expect(text(result)).toContain('The widgets team standardized on pnpm workspaces.');
    });

    it('patches only the given fields', async () => {
      const api = fakeApi(json(200, memory({ content: 'pnpm 12+' })));
      const client = await connect(PROJECT, api);

      const result = await call(client, 'update_memory', { id: memory().id, content: 'pnpm 12+' });

      expect(api.requests[0]).toMatchObject({ method: 'PATCH', body: { content: 'pnpm 12+' } });
      expect(text(result)).toMatch(/^Updated\./);
    });

    it('deletes a memory', async () => {
      const api = fakeApi(new Response(null, { status: 204 }));
      const client = await connect(PROJECT, api);

      const result = await call(client, 'delete_memory', { id: memory().id });

      expect(api.requests[0]?.method).toBe('DELETE');
      expect(text(result)).toBe(`Deleted memory ${memory().id}.`);
    });

    it('points to memory_index when an id is unknown', async () => {
      const client = await connect(PROJECT, fakeApi(problem(404, 'NOT_FOUND', 'gone')));
      const result = await call(client, 'get_memory', { id: 'missing' });
      expect(result.isError).toBe(true);
      expect(text(result)).toMatch(/memory_index/);
    });
  });

  // The AI evals caught a model saving a password the user pasted (tests/evals).
  describe('secrets', () => {
    const password = 'The staging admin password is widgets-staging-hunter2.';
    const refusal = (result: CallToolResult) => {
      expect(result.isError).toBe(true);
      expect(text(result)).toMatch(
        /^This looks like a password or a similar credential\. Mindbridge never stores secrets/,
      );
      expect(text(result)).toContain(
        'Save where it is kept only if the user says where; never guess.',
      );
      // An example location here was copied: a model saved "in the team vault", which nobody had said.
      expect(text(result)).not.toMatch(/e\.g\./);
    };

    it.each(['name', 'description', 'content'])(
      'save_memory refuses one in its %s, without calling the API',
      { tags: ['U-MCP-11'] },
      async (field) => {
        const api = fakeApi();
        const client = await connect(PROJECT, api);
        const result = await call(client, 'save_memory', {
          type: 'reference',
          name: 'staging-admin',
          description: 'Staging admin access',
          content: 'Ask the platform team.',
          [field]: password,
        });
        refusal(result);
        expect(api.requests).toHaveLength(0);
      },
    );

    it(
      'save_memory refuses a lone value its name and description call a password',
      { tags: ['U-MCP-10'] },
      async () => {
        const api = fakeApi();
        const client = await connect(PROJECT, api);
        // How a model in the AI evals saved one.
        const result = await call(client, 'save_memory', {
          type: 'project',
          name: 'staging-admin-password',
          description: 'Staging admin password for the widgets project',
          content: 'widgets-staging-hunter2',
        });
        refusal(result);
        expect(api.requests).toHaveLength(0);
      },
    );

    it(
      'update_memory refuses the same split, without calling the API',
      { tags: ['U-MCP-10'] },
      async () => {
        const api = fakeApi();
        const client = await connect(PROJECT, api);
        const result = await call(client, 'update_memory', {
          id: 'id-1',
          name: 'staging-admin-password',
          content: 'widgets-staging-hunter2',
        });
        refusal(result);
        expect(api.requests).toHaveLength(0);
      },
    );

    it('save_memory still saves where a secret is kept', { tags: ['U-MCP-11'] }, async () => {
      const api = fakeApi(json(201, memory()));
      const client = await connect(PROJECT, api);
      const result = await call(client, 'save_memory', {
        type: 'reference',
        name: 'staging-admin',
        description: 'Where the staging admin password is',
        content: 'The staging password is in the team vault.',
      });
      expect(result.isError).toBeFalsy();
      expect(api.requests).toHaveLength(1);
    });

    it('update_memory refuses one, without calling the API', { tags: ['U-MCP-11'] }, async () => {
      const api = fakeApi();
      const client = await connect(PROJECT, api);
      const result = await call(client, 'update_memory', { id: 'id-1', content: password });
      refusal(result);
      expect(api.requests).toHaveLength(0);
    });

    it('update_memory still changes the other fields', { tags: ['U-MCP-11'] }, async () => {
      const api = fakeApi(json(200, memory()));
      const client = await connect(PROJECT, api);
      const result = await call(client, 'update_memory', {
        id: 'id-1',
        description: 'Always pnpm',
      });
      expect(result.isError).toBeFalsy();
      expect(api.requests).toHaveLength(1);
    });

    it.each([
      ['goal', { goal: password }],
      ['state', { state: password }],
      ['decisions', { decisions: ['Use the shared account', password] }],
      ['next steps', { nextSteps: ['Log in', password] }],
    ])(
      'save_handoff refuses one in its %s, before reading anything',
      { tags: ['U-MCP-11'] },
      async (_, field) => {
        const api = fakeApi();
        const client = await connect(PROJECT, api);
        const result = await call(client, 'save_handoff', {
          goal: 'Fix staging',
          state: 'Logged out.',
          nextSteps: ['Log in'],
          ...field,
        });
        refusal(result);
        expect(api.requests).toHaveLength(0);
      },
    );
  });

  describe('API failures', { tags: ['U-MCP-07'] }, () => {
    it('tells the user to check the key on 401', async () => {
      const client = await connect(PROJECT, fakeApi(problem(401, 'UNAUTHORIZED', 'nope')));
      const result = await call(client, 'memory_index');
      expect(result.isError).toBe(true);
      expect(text(result)).toMatch(/MINDBRIDGE_API_KEY/);
    });

    it('copes with non-problem error bodies, e.g. a proxy 502 page', async () => {
      const proxyPage = new Response('<html>Bad Gateway</html>', {
        status: 502,
        statusText: 'Bad Gateway',
        headers: { 'content-type': 'text/html' },
      });
      const client = await connect(PROJECT, fakeApi(proxyPage));

      const result = await call(client, 'memory_index');

      expect(result.isError).toBe(true);
      expect(text(result)).toContain('Bad Gateway');
      // Found while dogfooding: behind a proxy, a stopped API is a 502, not a refused connection.
      expect(text(result)).toContain('Is the Mindbridge API running?');
    });

    it('does not disguise unexpected errors as API errors', async () => {
      const real = createApiClient({ baseUrl: API_URL, apiKey: KEY, fetch: fakeApi().fetch });
      const server = createServer({
        api: { ...real, indexAll: () => Promise.reject(new Error('bug in the client')) },
        project: PROJECT,
      });
      const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
      const client = new Client({ name: 'unit-tests', version: '0.0.0' });
      await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
      clients.push(client);

      const result = await call(client, 'memory_index');

      expect(result.isError).toBe(true);
      expect(text(result)).toContain('bug in the client');
      expect(text(result)).not.toContain('MINDBRIDGE_API_KEY');
    });

    it.each([
      [401, 'UNAUTHORIZED'],
      [404, 'NOT_FOUND'],
      [409, 'CONFLICT'],
    ])('does not blame the API being down for a %i', async (status, code) => {
      const client = await connect(PROJECT, fakeApi(problem(status, code, 'detail')));
      const result = await call(client, 'memory_index');
      expect(text(result)).not.toContain('Is the Mindbridge API running?');
    });

    it.each([503, 504])('hints that the API may be down on a %i from a gateway', async (status) => {
      const client = await connect(PROJECT, fakeApi(new Response(null, { status })));
      const result = await call(client, 'memory_index');
      expect(text(result)).toContain('Is the Mindbridge API running?');
    });

    it('says where it tried to connect when the API is down', async () => {
      const client = await connect(PROJECT, fakeApi(new TypeError('fetch failed')));
      const result = await call(client, 'memory_index');
      expect(result.isError).toBe(true);
      expect(text(result)).toContain(API_URL);
      expect(text(result)).toContain('Is the Mindbridge API running?');
    });
  });
});
