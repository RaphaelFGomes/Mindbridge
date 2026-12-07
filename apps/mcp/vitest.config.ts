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
  // Resolve workspace packages to their TypeScript source, like tsconfig's customConditions.
  ssr: {
    resolve: { conditions: ['@mindbridge/source', 'module', 'node', 'development|production'] },
  },
  test: {
    // The test case IDs (docs/test-map.md) that tests carry as tags: a run fails on an
    // unknown one, and `vitest --tags-filter U-MCP-08` runs a single case's tests.
    tags: testCases.map(({ id, title }) => ({ name: id, description: title })),
    // See apps/api/vitest.config.ts: the on-disk module cache proved non-deterministic.
    fsModuleCache: false,
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.test.ts',
        // Consumer contracts: run by test:pact, verified by the API.
        'src/**/*.pact.ts',
        'src/generated/**',
        // Process entry points: exercised end to end by tests/api (stdio and HTTP).
        'src/index.ts',
        'src/http.ts',
        'src/check-issuer-main.ts',
      ],
      reporter: [
        'text',
        'html',
        // Repo-relative paths, so Codecov maps files without path fixes.
        ['lcov', { projectRoot: fileURLToPath(new URL('../..', import.meta.url)) }],
        'json-summary',
      ],
      // Ratchet: just below measured coverage. Raise when it goes up; never lower.
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
    },
  },
});
