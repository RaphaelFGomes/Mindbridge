import { describe, expect, it } from 'vitest';
import { createApiClient, MindbridgeApiError, type Memory, type MemorySummary } from './index.js';

const KEY = `mb_${'k'.repeat(43)}`;

const memory = (id: string): Memory => ({
  id,
  project: 'github.com/acme/widgets',
  type: 'feedback',
  name: `memory-${id}`,
  description: 'Use pnpm, never npm',
  content: 'The widgets team standardized on pnpm workspaces.',
  createdAt: '2026-11-26T10:00:00.000Z',
  updatedAt: '2026-11-26T10:00:00.000Z',
});

const json = (status: number, body: unknown, type = 'application/json') =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': type } });

/** Answers with queued responses and records the requests. */
function fakeFetch(...responses: (Response | Error)[]) {
  const requests: Request[] = [];
  const fetch = (request: Request) => {
    requests.push(request);
    const next = responses.shift();
    if (next === undefined) return Promise.reject(new Error('unexpected request'));
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  };
  return { fetch, requests };
}

const client = (fake: ReturnType<typeof fakeFetch>) =>
  createApiClient({ baseUrl: 'http://api.test', apiKey: KEY, fetch: fake.fetch });

describe('createApiClient', { tags: ['U-PKG-01'] }, () => {
  it('sends the API key as a bearer token and asks for JSON', async () => {
    const fake = fakeFetch(json(200, memory('a')));
    await client(fake).get('a');
    expect(fake.requests[0]?.headers.get('authorization')).toBe(`Bearer ${KEY}`);
    expect(fake.requests[0]?.headers.get('accept')).toBe('application/json');
    expect(new URL(fake.requests[0]?.url ?? '').pathname).toBe('/v1/memories/a');
  });

  it('returns one page with its total', async () => {
    const fake = fakeFetch(json(200, { items: [memory('a')], total: 42, limit: 10, offset: 20 }));

    const page = await client(fake).list({
      project: 'github.com/acme/widgets',
      limit: 10,
      offset: 20,
    });

    expect(page.total).toBe(42);
    expect(Object.fromEntries(new URL(fake.requests[0]?.url ?? '').searchParams)).toEqual({
      project: 'github.com/acme/widgets',
      limit: '10',
      offset: '20',
    });
  });

  it('follows pagination to the end with listAll', async () => {
    const first = Array.from({ length: 100 }, (_, i) => memory(`m${i}`));
    const fake = fakeFetch(
      json(200, { items: first, total: 101, limit: 100, offset: 0 }),
      json(200, { items: [memory('m100')], total: 101, limit: 100, offset: 100 }),
    );

    const all = await client(fake).listAll({});

    expect(all).toHaveLength(101);
    expect(fake.requests.map((r) => new URL(r.url).searchParams.get('offset'))).toEqual([
      '0',
      '100',
    ]);
  });

  it('creates, updates and deletes', async () => {
    const fake = fakeFetch(
      json(201, memory('a')),
      json(200, memory('a')),
      new Response(null, { status: 204 }),
    );
    const api = client(fake);

    await api.create({ type: 'user', name: 'x', description: 'd', content: 'c' });
    await api.update('a', { content: 'new' });
    await api.remove('a');

    expect(fake.requests.map((r) => r.method)).toEqual(['POST', 'PATCH', 'DELETE']);
    expect(await fake.requests[1]?.json()).toEqual({ content: 'new' });
  });
});

describe('the memory index', { tags: ['U-PKG-01'] }, () => {
  const summary = (id: string): MemorySummary => {
    const { content: _content, createdAt: _createdAt, ...rest } = memory(id);
    return rest;
  };

  it('reads one page of summaries from /v1/memories/index', async () => {
    const fake = fakeFetch(json(200, { items: [summary('a')], total: 7, limit: 5, offset: 5 }));

    const page = await client(fake).index({
      project: 'github.com/acme/widgets',
      limit: 5,
      offset: 5,
    });

    expect(page).toEqual({ items: [summary('a')], total: 7, limit: 5, offset: 5 });
    const url = new URL(fake.requests[0]?.url ?? '');
    expect(url.pathname).toBe('/v1/memories/index');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      project: 'github.com/acme/widgets',
      limit: '5',
      offset: '5',
    });
  });

  it('follows the pages, 1,000 at a time, with indexAll', async () => {
    const first = Array.from({ length: 1000 }, (_, i) => summary(`s${i}`));
    const fake = fakeFetch(
      json(200, { items: first, total: 1001, limit: 1000, offset: 0 }),
      json(200, { items: [summary('s1000')], total: 1001, limit: 1000, offset: 1000 }),
    );

    const all = await client(fake).indexAll({ project: 'github.com/acme/widgets' });

    expect(all).toHaveLength(1001);
    expect(all.at(-1)).toEqual(summary('s1000'));
    expect(fake.requests.map((r) => Object.fromEntries(new URL(r.url).searchParams))).toEqual([
      { project: 'github.com/acme/widgets', limit: '1000', offset: '0' },
      { project: 'github.com/acme/widgets', limit: '1000', offset: '1000' },
    ]);
  });

  it('stops after a short first page', async () => {
    const fake = fakeFetch(json(200, { items: [summary('a')], total: 1, limit: 1000, offset: 0 }));

    expect(await client(fake).indexAll({})).toEqual([summary('a')]);
    expect(fake.requests).toHaveLength(1);
  });
});

describe('errors', { tags: ['U-PKG-02'] }, () => {
  const failing = async (response: Response | Error) => {
    try {
      await client(fakeFetch(response)).get('a');
    } catch (error) {
      return error as MindbridgeApiError;
    }
    throw new Error('expected the call to fail');
  };

  it('carries status, code, detail and field errors from problem details', async () => {
    const error = await failing(
      json(
        400,
        {
          status: 400,
          code: 'VALIDATION_ERROR',
          detail: 'The request is invalid.',
          errors: [{ path: 'params.id', message: 'Invalid UUID' }],
        },
        'application/problem+json',
      ),
    );

    expect(error).toBeInstanceOf(MindbridgeApiError);
    expect(error.name).toBe('MindbridgeApiError');
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'The request is invalid.',
      fieldErrors: [{ path: 'params.id', message: 'Invalid UUID' }],
    });
  });

  it('falls back to the HTTP status for non-problem bodies, e.g. a proxy page', async () => {
    const error = await failing(
      new Response('<html>Bad Gateway</html>', {
        status: 502,
        statusText: 'Bad Gateway',
        headers: { 'content-type': 'text/html' },
      }),
    );
    expect(error).toMatchObject({ status: 502, code: 'HTTP_502', message: 'Bad Gateway' });
  });

  it('treats an empty error response as a failure, not a success', async () => {
    // openapi-fetch returns no `error` for bodiless responses: the status alone must count.
    const error = await failing(
      new Response(null, {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'content-length': '0' },
      }),
    );
    expect(error).toMatchObject({ status: 503, code: 'HTTP_503', message: 'Service Unavailable' });
  });

  it('reports an unreachable API with its URL', async () => {
    const error = await failing(new TypeError('fetch failed'));
    expect(error).toMatchObject({ status: null, code: 'API_UNREACHABLE' });
    expect(error.message).toContain('http://api.test');
  });
});
