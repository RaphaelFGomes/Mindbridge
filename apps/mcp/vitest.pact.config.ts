import { defineConfig } from 'vitest/config';

/** Consumer contracts (`*.pact.ts`): written to <repo>/pacts, verified by the API. */
export default defineConfig({
  ssr: {
    resolve: { conditions: ['@mindbridge/source', 'module', 'node', 'development|production'] },
  },
  test: {
    fsModuleCache: false,
    include: ['src/**/*.pact.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
