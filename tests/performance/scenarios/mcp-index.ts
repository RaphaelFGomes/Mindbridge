import { check, sleep } from 'k6';
import http, { type Response } from 'k6/http';
import type { Options } from 'k6/options';
import { createMemory, deleteMemory } from '../lib/api.ts';
import { API_KEY, MCP_PROJECT, MCP_TOKEN, MCP_URL } from '../lib/config.ts';
import { summarize } from '../lib/summary.ts';
import { mcpIndexThresholds, summaryTrendStats } from '../lib/thresholds.ts';

/**
 * The MCP index with thousands of memories (PERF-06): remote assistants open
 * their sessions with memory_index on the remote MCP server (Streamable HTTP,
 * OAuth), which reads every memory of the project from the API, 100 per page.
 * performance.yml starts that server, and a stand-in authorization server that
 * signs MCP_TOKEN (support/authorization-server.mjs).
 */
const SEED_COUNT = 2000;

export const options: Options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '3m', target: 20 },
    { duration: '15s', target: 0 },
  ],
  setupTimeout: '5m',
  teardownTimeout: '5m',
  thresholds: mcpIndexThresholds,
  summaryTrendStats,
};

interface SetupData {
  ids: string[];
}

interface ToolCall {
  result?: { isError?: boolean; structuredContent?: { memories?: unknown[] } };
}

/** One memory_index call, as a remote client sends it: JSON-RPC over HTTP, no session. */
function memoryIndex(op: 'mcp' | 'setup'): { response: Response; listed: number | null } {
  const response = http.post(
    MCP_URL,
    JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'memory_index', arguments: {} },
    }),
    {
      headers: {
        authorization: `Bearer ${MCP_TOKEN}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': '2025-11-25',
      },
      tags: { op, name: 'memory_index' },
    },
  );
  const result =
    response.status === 200 ? (response.json() as unknown as ToolCall).result : undefined;
  const listed =
    result && !result.isError ? (result.structuredContent?.memories?.length ?? null) : null;
  return { response, listed };
}

/** 2,000 memories in the project the MCP server serves, then one call to prove the setup works. */
export function setup(): SetupData {
  if (!API_KEY || !MCP_TOKEN) {
    throw new Error(
      'Set the keys: k6 run -e MINDBRIDGE_API_KEY=mb_... -e MCP_TOKEN=... (see performance.yml)',
    );
  }
  const run = Date.now();
  const ids: string[] = [];
  for (let index = 0; index < SEED_COUNT; index++) {
    const memory = createMemory(
      {
        project: MCP_PROJECT,
        type: index % 2 === 0 ? 'project' : 'reference',
        name: `index-${run}-${index}`,
        description: `Seeded memory ${index} for the MCP index`,
        content: 'Seeded for the performance test. '.repeat(10),
      },
      'setup',
    );
    if (memory) ids.push(memory.id);
  }
  if (ids.length !== SEED_COUNT) {
    throw new Error(`Seeding failed: created ${ids.length} of ${SEED_COUNT} memories.`);
  }

  // A wrong token, audience or project would fail every call: stop here with the reason.
  const { response, listed } = memoryIndex('setup');
  if (listed === null || listed < SEED_COUNT) {
    const body = typeof response.body === 'string' ? response.body.slice(0, 300) : '';
    throw new Error(
      `memory_index is not ready (HTTP ${response.status}, ${listed ?? 'no'} memories): ${body}`,
    );
  }
  return { ids };
}

/** An assistant starting a session: the index, then a pause before the next one. */
export default function session(): void {
  const { response, listed } = memoryIndex('mcp');
  check(response, {
    'memory_index: 200': (r) => r.status === 200,
    [`memory_index: lists all ${SEED_COUNT} memories`]: () =>
      listed !== null && listed >= SEED_COUNT,
  });
  sleep(1 + Math.random());
}

export function teardown({ ids }: SetupData): void {
  for (const id of ids) deleteMemory(id, 'setup');
}

export const handleSummary = summarize('mcp-index', [
  ['memory_index (MCP)', 'http_req_duration{op:mcp}'],
  ['all requests', 'http_req_duration'],
]);
