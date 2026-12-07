import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { MindbridgeApiError, type ApiClient, type Memory } from '@mindbridge/api-client';
import { HANDOFF } from '@mindbridge/context';
import { handoffDescription, renderHandoff, renderIndex, renderMemory } from './format.js';
import { findSecret } from './secrets.js';

export const SERVER_VERSION = '0.4.0';

const MEMORY_TYPES = ['user', 'feedback', 'project', 'reference'] as const;

const memorySchema = z.object({
  id: z.string(),
  project: z.string().nullable(),
  type: z.enum(MEMORY_TYPES),
  name: z.string(),
  description: z.string(),
  content: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

// Compile-time contract check: the output schema must match the type generated
// from the API's OpenAPI document. Regenerating after an API change breaks the
// build here instead of breaking assistants at runtime.
type MutuallyAssignable<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;
export type MemorySchemaMatchesContract = Assert<
  MutuallyAssignable<z.infer<typeof memorySchema>, Memory>
>;

const indexEntrySchema = memorySchema.pick({
  id: true,
  project: true,
  type: true,
  name: true,
  description: true,
});

const memoryTypeInput = z
  .enum(MEMORY_TYPES)
  .describe(
    'user: who the user is · feedback: how to work with them · project: goals, decisions, constraints · reference: pointers to external resources',
  );
const nameInput = z
  .string()
  .describe('kebab-case slug, unique within its scope, e.g. "prefers-pnpm"');
const descriptionInput = z
  .string()
  .describe('one line (max 200 chars) used to decide relevance from the index');
const contentInput = z.string().describe('the fact itself, in markdown (max 10,000 chars)');
const idInput = z.string().describe('memory id, as shown by memory_index');

const INSTRUCTIONS = `Mindbridge is the user's memory shared across AI assistants (Claude, Copilot, Cursor, ChatGPT...).
- Before your first answer in a session, whatever the question, call memory_index: the user's preferences and the project's decisions are there, and they override general advice. Then read the entries that matter to the task with get_memory.
- Save durable knowledge with save_memory: who the user is, how they want you to work, project decisions and constraints, pointers to resources. One fact per memory.
- Prefer update_memory over saving a near-duplicate. Delete memories that turn out to be wrong.
- When the user is about to switch to another assistant, or your context is running low, call save_handoff with where the session stands.
- Never save secrets (API keys, passwords, tokens) or data the user would not want shared with other assistants.`;

export interface ServerOptions {
  api: ApiClient;
  /** Project key detected from git (or MINDBRIDGE_PROJECT); null means global memories only. */
  project: string | null;
}

const ok = (text: string, structuredContent?: Record<string, unknown>): CallToolResult => ({
  content: [{ type: 'text', text }],
  ...(structuredContent && { structuredContent }),
});

const NO_PROJECT =
  'No project detected (no git "origin" remote here and MINDBRIDGE_PROJECT is unset).';

const refuse = (text: string): CallToolResult => ({
  isError: true,
  content: [{ type: 'text', text }],
});

/**
 * A refusal if any of the texts looks like a secret, saying what to do instead.
 * Every assistant reads memories back, so a secret saved once leaks everywhere.
 */
function refuseSecrets(texts: readonly (string | undefined)[]): CallToolResult | undefined {
  for (const text of texts) {
    const secret = findSecret(text ?? '');
    if (secret !== undefined) {
      return refuse(
        `This looks like ${secret}. Mindbridge never stores secrets: every assistant that reads this memory would see it. Tell the user to keep it in a password manager or a secret store; you may save where it is kept instead (e.g. "the staging password is in the team vault").`,
      );
    }
  }
  return undefined;
}

/** Turns API failures into tool errors the assistant can act on. */
function toolError(error: unknown): CallToolResult {
  if (!(error instanceof MindbridgeApiError)) throw error;

  const hints: Record<number, string> = {
    401: 'The Mindbridge API rejected the API key. Check MINDBRIDGE_API_KEY; revoked keys stop working immediately.',
    404: 'No memory with this id. Call memory_index to see the current ids.',
    409: 'A memory with this name already exists in this scope. Call memory_index to find its id, then use update_memory.',
  };
  const lines = [
    (error.status !== null ? hints[error.status] : undefined) ?? error.message,
    ...error.fieldErrors.map((field) => `- ${field.path}: ${field.message}`),
  ];
  // Behind a proxy or gateway, a stopped API shows up as 502/503/504 rather than a refused connection.
  // (A null status means there was no HTTP response at all.)
  const unavailable = error.status === null || [502, 503, 504].includes(error.status);
  if (unavailable) lines.push('Is the Mindbridge API running?');
  return { isError: true, content: [{ type: 'text', text: lines.join('\n') }] };
}

async function attempt(run: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await run();
  } catch (error) {
    return toolError(error);
  }
}

export function createServer({ api, project }: ServerOptions): McpServer {
  const server = new McpServer(
    { name: 'mindbridge', version: SERVER_VERSION },
    { instructions: INSTRUCTIONS },
  );

  // No filter: the index is cheap and meant to be read whole. It had a `type`
  // filter, and models read type "project" as "this project" and lost the
  // global memories, even when its description said otherwise (AI evals).
  server.registerTool(
    'memory_index',
    {
      title: 'Memory index',
      description:
        "List every memory available here: this project plus global ones, one line each (type, name, description, id). Call it before your first answer in a session, whatever the question: the user's preferences and the project's decisions are there. Each line is only a summary: read the memories that bear on the task with get_memory before answering from them.",
      outputSchema: { project: z.string().nullable(), memories: z.array(indexEntrySchema) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () =>
      attempt(async () => {
        const all =
          project === null
            ? (await api.listAll({})).filter((memory) => memory.project === null)
            : await api.listAll({ project, includeGlobal: 'true' });
        const memories = all.map(({ id, project, type, name, description }) => ({
          id,
          project,
          type,
          name,
          description,
        }));
        return ok(renderIndex(all, project), { project, memories });
      }),
  );

  server.registerTool(
    'get_memory',
    {
      title: 'Read a memory',
      description: 'Read one memory in full.',
      inputSchema: { id: idInput },
      outputSchema: { memory: memorySchema },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ id }) =>
      attempt(async () => {
        const memory = await api.get(id);
        return ok(renderMemory(memory), { memory });
      }),
  );

  server.registerTool(
    'save_memory',
    {
      title: 'Save a memory',
      description:
        'Save one durable fact so every assistant can recall it later. Call memory_index first, unless you already did in this session: if a memory on the same subject exists, change it with update_memory instead of saving a near-duplicate. Scope "project" (default) ties it to the current git repository; "global" applies everywhere (typically user and feedback memories).',
      inputSchema: {
        type: memoryTypeInput,
        name: nameInput,
        description: descriptionInput,
        content: contentInput,
        scope: z.enum(['project', 'global']).default('project'),
      },
      outputSchema: { memory: memorySchema },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    ({ scope, ...input }) =>
      attempt(async () => {
        const secret = refuseSecrets(Object.values(input));
        if (secret) return secret;
        if (scope === 'project' && project === null) {
          return refuse(`${NO_PROJECT} Save with scope "global", or configure MINDBRIDGE_PROJECT.`);
        }
        const memory = await api.create({
          ...input,
          project: scope === 'project' ? project : null,
        });
        return ok(`Saved.\n\n${renderMemory(memory)}`, { memory });
      }),
  );

  server.registerTool(
    'update_memory',
    {
      title: 'Update a memory',
      description: 'Change the type, name, description or content of an existing memory.',
      inputSchema: {
        id: idInput,
        type: memoryTypeInput.optional(),
        name: nameInput.optional(),
        description: descriptionInput.optional(),
        content: contentInput.optional(),
      },
      outputSchema: { memory: memorySchema },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    ({ id, ...patch }) =>
      attempt(async () => {
        const secret = refuseSecrets(Object.values(patch));
        if (secret) return secret;
        const memory = await api.update(id, patch);
        return ok(`Updated.\n\n${renderMemory(memory)}`, { memory });
      }),
  );

  server.registerTool(
    'delete_memory',
    {
      title: 'Delete a memory',
      description: 'Delete a memory that is wrong or no longer useful. This cannot be undone.',
      inputSchema: { id: idInput },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    ({ id }) =>
      attempt(async () => {
        await api.remove(id);
        return ok(`Deleted memory ${id}.`);
      }),
  );

  server.registerTool(
    'save_handoff',
    {
      title: 'Save a session handoff',
      description:
        "Record where this session stands, so the user can resume it in another assistant (the `mindbridge handoff` CLI prints it, ready to paste). Call it when the user is about to switch tools or your context is running low. Replaces this project's previous handoff.",
      inputSchema: {
        goal: z
          .string()
          .min(1)
          .describe('what this session is trying to achieve, in a sentence or two'),
        state: z.string().min(1).describe('where things stand: what is done, half-done or broken'),
        decisions: z
          .array(z.string())
          .default([])
          .describe('decisions taken in this session, each with its reason'),
        nextSteps: z
          .array(z.string())
          .min(1)
          .describe('what the next assistant should do, in order'),
      },
      outputSchema: { memory: memorySchema },
      annotations: {
        readOnlyHint: false,
        // It replaces the previous handoff.
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    (input) =>
      attempt(async () => {
        const secret = refuseSecrets([
          input.goal,
          input.state,
          ...input.decisions,
          ...input.nextSteps,
        ]);
        if (secret) return secret;
        if (project === null) {
          return refuse(
            `${NO_PROJECT} Handoffs belong to a project: run the server in the repository, or configure MINDBRIDGE_PROJECT.`,
          );
        }
        const fields = {
          type: HANDOFF.type,
          description: handoffDescription(input.goal),
          content: renderHandoff(input),
        };
        // One handoff per project: replace it, whatever type it was saved with.
        const previous = (await api.listAll({ project, includeGlobal: 'false' })).find(
          (memory) => memory.name === HANDOFF.name,
        );
        const memory = previous
          ? await api.update(previous.id, fields)
          : await api.create({ project, name: HANDOFF.name, ...fields });
        return ok(
          `Handoff saved. The user can print it with \`mindbridge handoff\` and paste it into another assistant.\n\n${renderMemory(memory)}`,
          { memory },
        );
      }),
  );

  return server;
}
