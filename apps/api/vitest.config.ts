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

export default defineConfig({
  test: {
    // The test case IDs (docs/test-map.md) that tests carry as tags: a run fails on an
    // unknown one, and `vitest --tags-filter U-MCP-08` runs a single case's tests.
    tags: testCases.map(({ id, title }) => ({ name: id, description: title })),
    // Off on purpose: the on-disk module cache survived a `pnpm add` and kept
    // serving a transform bound to a stale copy of Vitest, so one test file
    // failed or passed depending on the environment. Determinism beats the
    // sub-second cold-start gain here.
    fsModuleCache: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.test.ts',
        // Process entry points: exercised end-to-end by the API test job, not in-process.
        'src/server.ts',
        'src/scripts/**',
      ],
      reporter: [
        'text',
        'html',
        // Repo-relative paths, so Codecov maps files without path fixes.
        ['lcov', { projectRoot: fileURLToPath(new URL('../..', import.meta.url)) }],
        'json-summary',
      ],
      // Ratchet: set just below the measured unit + integration coverage.
      // Raise when coverage goes up; never lower to make CI pass.
      thresholds: {
        statements: 98,
        branches: 90,
        functions: 100,
        lines: 98,
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['test/integration/**/*.test.ts'],
          globalSetup: ['test/integration/global-setup.ts'],
          // Files share one Postgres container and truncate between tests.
          fileParallelism: false,
          testTimeout: 15_000,
          hookTimeout: 120_000,
        },
      },
      {
        extends: true,
        test: {
          // Provider verification of the consumers' Pact contracts (pnpm test:contract).
          name: 'contract',
          include: ['test/contract/**/*.test.ts'],
          globalSetup: ['test/integration/global-setup.ts'],
          fileParallelism: false,
          testTimeout: 120_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
