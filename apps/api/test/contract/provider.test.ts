import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Verifier } from '@pact-foundation/pact';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, memoryInput, type TestContext } from '../integration/helpers.js';

/**
 * Provider side of the contracts: the real API, on a real port and a real
 * database (Testcontainers), replays every interaction its consumers recorded
 * in <repo>/pacts. `pnpm test:contract` writes them first.
 */
const PACT_DIR = fileURLToPath(new URL('../../../../pacts', import.meta.url));
/** The placeholder key consumers record; swapped for a real key before each request. */
const CONSUMER_KEY = `mb_${'c'.repeat(43)}`;

let ctx: TestContext;
let baseUrl: string;

beforeAll(async () => {
  ctx = await createTestContext();
  baseUrl = await ctx.app.listen({ host: '127.0.0.1', port: 0 });
});

afterAll(async () => {
  await ctx.close();
});

function pactFiles(): string[] {
  const files = existsSync(PACT_DIR)
    ? readdirSync(PACT_DIR).filter((f) => f.endsWith('.json'))
    : [];
  if (files.length === 0) {
    throw new Error(`No contracts in ${PACT_DIR}: run the consumers first (pnpm test:contract).`);
  }
  return files.map((file) => join(PACT_DIR, file));
}

/** The request headers Pact's proxy hands to the filter (an Express middleware). */
interface ProxiedRequest {
  headers: Record<string, string | string[] | undefined>;
}

describe("mindbridge-api honours its consumers' contracts", { tags: ['CT-04'] }, () => {
  it('replays every recorded interaction against the real API', async () => {
    const swapKey = (request: ProxiedRequest, _response: unknown, next: () => void) => {
      if (request.headers.authorization === `Bearer ${CONSUMER_KEY}`) {
        request.headers.authorization = `Bearer ${ctx.apiKey}`;
      }
      next();
    };

    await new Verifier({
      provider: 'mindbridge-api',
      providerBaseUrl: baseUrl,
      pactUrls: pactFiles(),
      logLevel: 'warn',
      stateHandlers: {
        'no memories': async () => {
          await ctx.reset();
        },
        'a memory "prefers-pnpm" in github.com/acme/widgets': async () => {
          await ctx.reset();
          const created = await ctx.inject({
            method: 'POST',
            url: '/v1/memories',
            payload: memoryInput(),
          });
          expect(created.statusCode).toBe(201);
          return { id: created.json<{ id: string }>().id };
        },
      },
      requestFilter: swapKey,
    }).verifyProvider();
  });
});
