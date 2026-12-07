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
    // See apps/api/vitest.config.ts: the on-disk module cache proved non-deterministic.
    fsModuleCache: false,
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/generated/**', 'src/index.ts'],
      reporter: [
        'text',
        'html',
        // Repo-relative paths, so Codecov maps files without path fixes.
        ['lcov', { projectRoot: fileURLToPath(new URL('../..', import.meta.url)) }],
        'json-summary',
      ],
      // Ratchet: just below measured coverage. Raise when it goes up; never lower.
      thresholds: {
        statements: 99,
        branches: 93,
        functions: 100,
        lines: 100,
      },
    },
  },
});
