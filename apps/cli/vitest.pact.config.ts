import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * The test case IDs (docs/test-map.md) that tests carry as tags, found by
 * looking up from here: Stryker runs a copy of the package, deeper down.
 */
const testCases = (function find(dir: string): { id: string; title: string }[] {
  const file = join(dir, 'docs', 'test-cases.json');
  if (existsSync(file))
    return JSON.parse(readFileSync(file, 'utf8')) as { id: string; title: string }[];
  if (dirname(dir) === dir) throw new Error('No docs/test-cases.json: run pnpm docs:test-map.');
  return find(dirname(dir));
})(dirname(fileURLToPath(import.meta.url)));

/** Consumer contracts (`*.pact.ts`): written to <repo>/pacts, verified by the API. */
export default defineConfig({
  ssr: {
    resolve: { conditions: ['@mindbridge/source', 'module', 'node', 'development|production'] },
  },
  test: {
    // The test case IDs (docs/test-map.md) that tests carry as tags: a run fails on an
    // unknown one, and `vitest --tags-filter U-MCP-08` runs a single case's tests.
    tags: testCases.map(({ id, title }) => ({ name: id, description: title })),
    fsModuleCache: false,
    include: ['src/**/*.pact.ts'],
    // Pact's mock server keeps one contract file per consumer: no parallel writers.
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
