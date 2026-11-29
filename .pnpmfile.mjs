/**
 * The package.json inside a packed tarball (pnpm pack / publish) carries only
 * what users need. Development fields go: devDependencies name the private
 * workspace packages, whose npm scope (@mindbridge) belongs to someone else.
 * The local package.json files are unchanged.
 */
function beforePacking(pkg) {
  delete pkg.devDependencies;
  delete pkg.scripts;
  return pkg;
}

export const hooks = { beforePacking };
