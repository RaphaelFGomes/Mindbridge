import type { Memory } from '@mindbridge/api-client';

export const API_URL = 'http://api.test';
export const KEY = `mb_${'k'.repeat(43)}`;

const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

let sequence = 0;

export function memory(fields: Partial<Memory> & Pick<Memory, 'name'>): Memory {
  sequence += 1;
  return {
    id: `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`,
    project: null,
    type: 'feedback',
    description: `About ${fields.name}`,
    content: `Content of ${fields.name}`,
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-02T10:00:00.000Z',
    ...fields,
  };
}

/**
 * The memories API in memory, with the real one's paging, scoping and errors,
 * enough to drive the CLI without a server. The API tests run the CLI against
 * the real API.
 */
export function fakeApi(initial: Memory[] = []) {
  const memories = [...initial];
  const requests: string[] = [];

  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        'content-type': status >= 400 ? 'application/problem+json' : 'application/json',
      },
    });
  const problem = (
    status: number,
    code: string,
    detail: string,
    errors?: { path: string; message: string }[],
  ) => json(status, { type: 'about:blank', title: 'Error', status, code, detail, errors });

  /** One page of what a listing or the index covers: scoping, type filter, paging. */
  function page(query: URLSearchParams, defaultLimit: number) {
    const project = query.get('project');
    const includeGlobal = query.get('includeGlobal') !== 'false';
    const type = query.get('type');
    const limit = Number(query.get('limit') ?? defaultLimit);
    const offset = Number(query.get('offset') ?? 0);
    const visible = memories.filter(
      (m) =>
        (project === null || m.project === project || (includeGlobal && m.project === null)) &&
        (type === null || m.type === type),
    );
    return { items: visible.slice(offset, offset + limit), total: visible.length, limit, offset };
  }

  async function fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    requests.push(`${request.method} ${url.pathname}${url.search}`);
    if (request.headers.get('authorization') !== `Bearer ${KEY}`) {
      return problem(
        401,
        'UNAUTHORIZED',
        'A valid API key is required: Authorization: Bearer <key>.',
      );
    }

    if (url.pathname === '/v1/memories') {
      if (request.method === 'POST') {
        const body = (await request.json()) as Omit<Memory, 'id' | 'createdAt' | 'updatedAt'>;
        const errors = [
          ...(KEBAB_CASE.test(body.name)
            ? []
            : [{ path: 'body.name', message: 'must be kebab-case (e.g. "prefers-pnpm")' }]),
          ...(/\S/.test(body.description)
            ? []
            : [{ path: 'body.description', message: 'must not be blank' }]),
        ];
        if (errors.length > 0) {
          return problem(400, 'VALIDATION_ERROR', 'The request is invalid.', errors);
        }
        const project = body.project ?? null;
        if (memories.some((m) => m.name === body.name && m.project === project)) {
          return problem(409, 'CONFLICT', `A memory named "${body.name}" already exists here.`);
        }
        const created = memory({ ...body, project });
        memories.push(created);
        return json(201, created);
      }
      return json(200, page(url.searchParams, 20));
    }

    // The index: the same memories as a listing, without their content.
    if (url.pathname === '/v1/memories/index' && request.method === 'GET') {
      const { items, ...rest } = page(url.searchParams, 1000);
      return json(200, {
        items: items.map(({ content: _content, createdAt: _createdAt, ...summary }) => summary),
        ...rest,
      });
    }

    const id = url.pathname.replace('/v1/memories/', '');
    const index = memories.findIndex((m) => m.id === id);
    const found = memories[index];
    if (found === undefined) return problem(404, 'NOT_FOUND', `Memory ${id} not found.`);
    if (request.method === 'GET') return json(200, found);
    if (request.method === 'PATCH') {
      const updated = { ...found, ...((await request.json()) as Partial<Memory>) };
      memories[index] = updated;
      return json(200, updated);
    }
    memories.splice(index, 1);
    return new Response(null, { status: 204 });
  }

  return { memories, requests, fetch };
}
