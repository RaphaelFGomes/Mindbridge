import createClient from 'openapi-fetch';
import type { paths } from './generated/api.js';

// Types come from the API's OpenAPI document (see `pnpm generate:api`).
type MemoriesPath = paths['/v1/memories'];
type MemoryPath = paths['/v1/memories/{id}'];
type IndexPath = paths['/v1/memories/index'];

export type Memory = MemoryPath['get']['responses'][200]['content']['application/json'];
export type MemoryType = Memory['type'];
export type NewMemory = NonNullable<
  MemoriesPath['post']['requestBody']
>['content']['application/json'];
export type MemoryPatch = NonNullable<
  MemoryPath['patch']['requestBody']
>['content']['application/json'];
export type ListQuery = NonNullable<MemoriesPath['get']['parameters']['query']>;
export type MemoryList = MemoriesPath['get']['responses'][200]['content']['application/json'];
export type IndexQuery = NonNullable<IndexPath['get']['parameters']['query']>;
export type MemoryIndex = IndexPath['get']['responses'][200]['content']['application/json'];
/** A memory without its content, as the index lists it. */
export type MemorySummary = MemoryIndex['items'][number];

interface Problem {
  status?: number;
  code?: string;
  detail?: string;
  errors?: { path: string; message: string }[];
}

/** Any failure talking to the API, with what the assistant needs to recover. */
export class MindbridgeApiError extends Error {
  override name = 'MindbridgeApiError';

  constructor(
    readonly status: number | null,
    readonly code: string,
    message: string,
    readonly fieldErrors: { path: string; message: string }[] = [],
  ) {
    super(message);
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  apiKey: string;
  /** For tests. Defaults to the global fetch. */
  fetch?: (request: Request) => Promise<Response>;
}

const PAGE_SIZE = 100;
/** The index's pages are bigger: its items carry no content. */
const INDEX_PAGE_SIZE = 1000;

/** Every item, page after page, until a page comes back short. */
async function collect<T>(
  page: (offset: number) => Promise<{ items: T[] }>,
  size: number,
): Promise<T[]> {
  const items: T[] = [];
  for (let offset = 0; ; offset += size) {
    const next = await page(offset);
    items.push(...next.items);
    if (next.items.length < size) return items;
  }
}

export function createApiClient({ baseUrl, apiKey, fetch }: ApiClientOptions) {
  const client = createClient<paths>({
    baseUrl,
    headers: { authorization: `Bearer ${apiKey}`, accept: 'application/json' },
    ...(fetch && { fetch }),
  });

  /** Runs a request, turning network failures and problem responses into MindbridgeApiError. */
  async function call<T>(
    request: () => Promise<{ data?: T; error?: unknown; response: Response }>,
  ): Promise<T> {
    let result: Awaited<ReturnType<typeof request>>;
    try {
      result = await request();
    } catch (error) {
      throw new MindbridgeApiError(
        null,
        'API_UNREACHABLE',
        `Cannot reach the Mindbridge API at ${baseUrl}: ${(error as Error).message}`,
      );
    }
    const { data, error, response } = result;
    if (!response.ok) {
      const problem = (error ?? {}) as Problem;
      throw new MindbridgeApiError(
        response.status,
        problem.code ?? `HTTP_${response.status}`,
        problem.detail ?? response.statusText,
        problem.errors,
      );
    }
    return data as T;
  }

  /** One page, with the total across all pages. */
  const list = (query: ListQuery): Promise<MemoryList> =>
    call(() => client.GET('/v1/memories', { params: { query } }));

  /** One page of the index, with the total across all pages. */
  const index = (query: IndexQuery): Promise<MemoryIndex> =>
    call(() => client.GET('/v1/memories/index', { params: { query } }));

  return {
    baseUrl,

    list,

    /** Every memory in full, page after page (the handoff card, exports): an index needs `indexAll`. */
    listAll: (query: Omit<ListQuery, 'limit' | 'offset'>): Promise<Memory[]> =>
      collect((offset) => list({ ...query, limit: PAGE_SIZE, offset }), PAGE_SIZE),

    index,

    /** Every memory's summary, for an index: what memory_index and `mindbridge index` show. */
    indexAll: (query: Omit<IndexQuery, 'limit' | 'offset'>): Promise<MemorySummary[]> =>
      collect((offset) => index({ ...query, limit: INDEX_PAGE_SIZE, offset }), INDEX_PAGE_SIZE),

    get: (id: string) => call(() => client.GET('/v1/memories/{id}', { params: { path: { id } } })),

    create: (body: NewMemory) => call(() => client.POST('/v1/memories', { body })),

    update: (id: string, body: MemoryPatch) =>
      call(() => client.PATCH('/v1/memories/{id}', { params: { path: { id } }, body })),

    remove: async (id: string): Promise<void> => {
      await call(() => client.DELETE('/v1/memories/{id}', { params: { path: { id } } }));
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
