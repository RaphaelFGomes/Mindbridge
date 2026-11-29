import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts'],
  platform: 'node',
  format: 'esm',
  fixedExtension: false,
  outDir: 'dist',
  clean: true,
  dts: false,
  deps: {
    // Workspace packages aren't published, so their code is inlined (they resolve
    // outside node_modules). Nothing from node_modules may be: npm packages stay
    // dependencies, installed with their own licenses. The build fails otherwise.
    onlyBundle: [],
    onlyImport: ['commander', 'openapi-fetch', 'zod'],
  },
});
