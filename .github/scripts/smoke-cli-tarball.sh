#!/usr/bin/env bash
# Installs a packed mindbridge-cli tarball the way a user would (npm, empty
# project, no install scripts) and checks what was published actually runs.
set -euo pipefail

tarball="$(realpath "$1")"

# Exactly these files, nothing from the source tree.
files="$(tar -tzf "$tarball" | sort | paste -sd ' ' -)"
expected='package/LICENSE package/README.md package/dist/index.js package/package.json'
if [ "$files" != "$expected" ]; then
  echo "Unexpected tarball contents: $files" >&2
  exit 1
fi

# The manifest carries no development fields: devDependencies would name the
# private workspace packages, in an npm scope (@mindbridge) owned by someone else.
manifest="$(tar -xzOf "$tarball" package/package.json)"
if [[ "$manifest" == *'"devDependencies"'* || "$manifest" == *'"scripts"'* || "$manifest" == *'@mindbridge/'* ]]; then
  echo "The packed package.json still has development fields:" >&2
  echo "$manifest" >&2
  exit 1
fi

consumer="$(mktemp -d)"
cd "$consumer"
npm init --yes >/dev/null
npm install --no-audit --no-fund --ignore-scripts "$tarball"

# The bundle and its npm dependencies load, and report the packed version.
packed="$(echo "$manifest" | node -p 'JSON.parse(require("fs").readFileSync(0, "utf8")).version')"
reported="$(npx --no-install mindbridge --version)"
if [ "$reported" != "$packed" ]; then
  echo "mindbridge --version printed '$reported', the package is $packed" >&2
  exit 1
fi

# A command that needs the API fails cleanly when it's unreachable (exit 1, a message).
set +e
output="$(MINDBRIDGE_API_KEY="mb_$(printf 'k%.0s' $(seq 43))" MINDBRIDGE_API_URL=http://127.0.0.1:1 \
  npx --no-install mindbridge index --project github.com/acme/widgets 2>&1)"
status=$?
set -e
if [ "$status" -ne 1 ] || [[ "$output" != *"Cannot reach the Mindbridge API"* ]]; then
  echo "Expected exit 1 and an unreachable-API message, got $status: $output" >&2
  exit 1
fi

echo "mindbridge-cli $packed installs and runs on Node $(node --version)."
