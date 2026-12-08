import type {
  ApiClient,
  ListQuery,
  Memory,
  MemorySummary,
  MemoryType,
} from '@mindbridge/api-client';
import { CliError } from './io.js';

type Query = Omit<ListQuery, 'limit' | 'offset'>;

/** This project's memories plus the global ones; only the global ones without a project. */
async function visible<T extends { project: string | null }>(
  all: (query: Query) => Promise<T[]>,
  project: string | null,
  type?: MemoryType,
): Promise<T[]> {
  // An undefined `type` is left out of the query string.
  return project === null
    ? (await all({ type })).filter((memory) => memory.project === null)
    : all({ project, includeGlobal: 'true', type });
}

/** What this project sees, in full: for commands that print or export content. */
export const listVisible = (
  api: ApiClient,
  project: string | null,
  type?: MemoryType,
): Promise<Memory[]> => visible((query) => api.listAll(query), project, type);

/** What this project sees, as summaries (no content): for the index. */
export const indexVisible = (
  api: ApiClient,
  project: string | null,
  type?: MemoryType,
): Promise<MemorySummary[]> => visible((query) => api.indexAll(query), project, type);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A memory by id, or by name. Names are unique within a scope, so a name is
 * looked up in the project first, then among the global memories.
 */
export async function findMemory(
  api: ApiClient,
  ref: string,
  project: string | null,
): Promise<Memory> {
  if (UUID.test(ref)) return api.get(ref);
  // Only this project's memories and the global ones: at most one of each has this name.
  const named = (await listVisible(api, project)).filter((candidate) => candidate.name === ref);
  const memory = named.find((candidate) => candidate.project === project) ?? named[0];
  if (memory === undefined) {
    const where =
      project === null ? 'among the global memories' : `in ${project} or among the global memories`;
    throw new CliError(`No memory named "${ref}" ${where}.`);
  }
  return memory;
}
