# Mindbridge — Agent Context

This file is the shared context for any AI assistant working on this repo
(Claude Code, GitHub Copilot, Cursor, Codex, Gemini CLI...). Read it first.

## What Mindbridge is

Vendor-agnostic shared memory for AI assistants. A user saves context,
decisions and session handoffs once, then resumes the same work in another
tool (e.g. Claude runs out of tokens → continue in Copilot or ChatGPT).

The repo is also a **QA portfolio showcase**: every layer must be covered by
best-in-class testing (API, E2E, contract, performance, security,
accessibility, mutation, AI evals) running in CI.

GitHub description:

> Vendor-agnostic shared memory for AI assistants. Save context, decisions and
> session handoffs once, then resume in Claude, Copilot, ChatGPT or Cursor via
> MCP, REST API or CLI. Built as a QA showcase: API, E2E, contract,
> performance, security and accessibility testing in CI.

## Core design decisions

- **MCP is the core integration.** An MCP server (`@modelcontextprotocol/sdk`)
  lets Claude Code, Copilot (VS Code agent mode), Cursor, Gemini CLI and
  ChatGPT read/write the same memory. Support both transports: stdio (local)
  and Streamable HTTP (remote).
- **ChatGPT only accepts remote MCP (HTTP + OAuth)**, so the remote server
  and its auth are built and tested; hosting it is optional (v1.1), since every
  other client works locally.
- **Fallbacks for tools without MCP:**
  - `mindbridge handoff` — prints a "handoff card" (goal, current state,
    decisions, next steps, files touched) ready to paste into any chat.
  - `mindbridge export` — generates `AGENTS.md`, `CLAUDE.md`,
    `.github/copilot-instructions.md` and `.cursor/rules` from the same source.
- **Memory model:** typed memories (`user` / `feedback` / `project` /
  `reference`), one fact per memory, plus an index. Scoped per project
  (detected from `git remote`).

## Stack

| Layer    | Tool                                                  |
| -------- | ----------------------------------------------------- |
| Monorepo | pnpm workspaces + Turborepo, TypeScript               |
| API      | Fastify + Zod, OpenAPI generated from schemas         |
| Database | PostgreSQL + pgvector (semantic search) + Drizzle     |
| MCP      | `@modelcontextprotocol/sdk` (stdio + Streamable HTTP) |
| Web      | Next.js + shadcn/ui                                   |
| CLI      | Node, published to npm                                |

## QA strategy

| Type          | Tool                                                    |
| ------------- | ------------------------------------------------------- |
| Unit          | Vitest                                                  |
| Integration   | Testcontainers (real Postgres, no DB mocks)             |
| API           | Playwright `request` + Schemathesis (OpenAPI-driven)    |
| Contract      | Pact (CLI, MCP and web ↔ API)                           |
| E2E + visual  | Playwright (flows in Chromium, Firefox and WebKit)      |
| Accessibility | axe-core inside Playwright; reflow at 320 px            |
| Performance   | k6 (load, stress, soak) with thresholds that fail CI    |
| Security      | CodeQL, Semgrep, gitleaks, Trivy, OWASP ZAP baseline    |
| Mutation      | Stryker                                                 |
| AI evals      | promptfoo: an open model (Ollama) through the MCP tools |
| Reporting     | Allure on GitHub Pages, Codecov, SonarCloud             |

## Backlog ideas

1. Secret detection in the API too (the MCP server refuses secrets since
   2026-12-06, `apps/mcp/src/secrets.ts`; the web UI and the CLI don't check).
2. Memory staleness: "last verified" date + warning on old memories.
3. Per-memory version history and conflict resolution when two assistants
   write concurrently (concurrency test scenarios).
4. Observability: OpenTelemetry + Grafana.
5. Browser extension for ChatGPT web / Claude.ai (later phase).
6. Record which API key (i.e. which assistant) created or last changed each
   memory — the auth layer already knows `request.apiKey`.
7. ✅ Done 2026-12-08: a lighter listing for the index. `GET /v1/memories/index`
   lists the same memories without content, in pages of up to 1,000; the MCP
   `memory_index` and `mindbridge index` read it. PERF-06 had measured the
   cost: with 2,000 memories, one call read 20 pages of full memories (about
   1.2 MB of contents), 122 ms alone, p95 426 ms at 10 calls/s. With the index:
   44 ms alone, p95 97 ms (4.4x faster).

## Roadmap

- **v0.1** — API + database + unit/integration/API tests + CI
- **v0.2** — local MCP server (Claude Code and Copilot can connect)
- **v0.3** — Web UI + E2E + accessibility + visual
- **v0.4** — k6 + security pipeline + mutation testing
- **v1.0** (done 2026-12-07) — CLI on npm + remote MCP server ready (OAuth, tested, containerized) + Pact + promptfoo
- **v1.1** (done 2026-12-08) — E2E in Firefox and WebKit, reflow at 320 px, the MCP index under load + the lighter index (backlog item 7), explainer videos; every test case automated or manual
- Not planned — deploy, so ChatGPT can connect (needs paid hosting; a study project)

## Repo layout & commands

```text
apps/api/                 Fastify REST API
  src/app.ts              buildApp({ db }) — testable app factory, no listen()
  src/server.ts           entrypoint (config, DB pool, graceful shutdown)
  src/db/schema.ts        Drizzle schema — source of truth for migrations
  src/modules/memories/   Zod schemas, repository, routes
  src/**/*.test.ts        unit tests (no database)
  test/integration/       Testcontainers tests (real Postgres)
  drizzle/                generated SQL migrations — never edit by hand
apps/mcp/                 MCP server, a client of the REST API: stdio (index.ts) and Streamable HTTP (http.ts)
  src/server.ts           tools: memory_index, get/save/update/delete_memory, save_handoff
  src/http-app.ts         remote server: OAuth resource server, stateless, Origin checks
  src/oauth.ts            JWT access-token checks (jose) and authorization server discovery
  src/check-issuer.ts     can a provider serve remote clients? (`pnpm --filter @mindbridge/mcp check:issuer <issuer>`)
  src/secrets.ts          what looks like a secret: the writing tools refuse it
apps/cli/                 CLI (`mindbridge`), a client of the REST API; bundled by tsdown
  src/main.ts             commands; `main(argv, io)` returns the exit code (testable in-process)
  src/index.ts            process glue: argv, stdio, TTY confirmation
  src/git.ts              branch, changes and recent commits for the handoff card; repository root
  src/export.ts           the exported block, marker merging, which files to write
  test/fake-api.ts        the memories API in memory, for unit tests
apps/web/                 Next.js 16 web UI (App Router, server-side API calls)
  src/proxy.ts            redirects to /login without a session cookie
  src/lib/session.ts      API key in an httpOnly cookie (server-only)
  src/lib/*.ts            pure logic (filters, form mapping, safe redirects) — unit tested
apps/*/Dockerfile         API and web images (multi-stage, run as `node`, build from the repo root)
docker-compose.stack.yml  the whole stack in containers, as deployed (docker-compose.yml: dev DB only)
packages/api-client/      Typed REST client shared by MCP, CLI and web
  src/generated/api.ts    types generated from apps/api/openapi.json — never edit
packages/context/         Client config (MINDBRIDGE_* env), project key from `git remote`, HANDOFF
tests/api/                Black-box API tests (Playwright `request`) + MCP over stdio + built CLI
tests/e2e/                Browser E2E (Playwright): flows, axe-core, no-JavaScript project
  support/contract.ts     OpenAPI oracle: every response checked against /openapi.json
  fixtures.ts             per-test unique project key + auto-cleanup
tests/performance/        k6 (TypeScript): smoke on push; load, stress, soak, MCP index daily
  lib/workload.ts         read/write mix, seeded per-run project, cleanup
  lib/thresholds.ts       the latency and error budgets that fail the run
  scenarios/mcp-index.ts  memory_index over the remote MCP server, 2,000 memories, 20 users
  support/authorization-server.mjs  stand-in OAuth server (Node): JWKS + the run's token
tests/evals/              AI evals (promptfoo), outside the pnpm workspace: own lockfile and settings
  promptfooconfig.yaml    model, MCP server, the cases and their checks
  assertions.mjs          checks on the recorded MCP tool calls (unit tested: assertions.test.mjs)
  seed.mjs / prompt.mjs   seeded memories (refuses a non-empty API) / system prompt with the server's instructions
docs/remote-mcp.md        remote MCP: how the OAuth flow works, provider checks, Auth0 setup, settings
docs/test-map.md          the test cases (ID, steps ▸, expected ✓, ⚙ CI job or config, ✋ manual, 🔧 to automate),
                          by layer; `pnpm docs:test-map` writes test-cases.md, .csv and .json, test-map.html and .mm
scripts/test-map.mjs      that generator: it reads every test (TypeScript parser), with the case IDs it carries
docs/videos/*.mjs         explainer videos as code: scenes (HTML + theme.css), beats, one caption = one narrated line
scripts/video/            their renderer (macOS only): Playwright frames, `say` narration, compose.swift (AVFoundation)
                          muxes the MP4; capture-ui.mjs screenshots the web UI against a stand-in API, no port opened
```

| Command                                                                                             | What it does                                                                                                                                                                                                                                                                 |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm db:up`                                                                                        | Start Postgres + pgvector (Docker Compose)                                                                                                                                                                                                                                   |
| `pnpm db:migrate`                                                                                   | Apply migrations (reads `apps/api/.env`)                                                                                                                                                                                                                                     |
| `pnpm dev`                                                                                          | API on :4000 + web UI on <http://127.0.0.1:3000>                                                                                                                                                                                                                             |
| `pnpm test`                                                                                         | Unit tests                                                                                                                                                                                                                                                                   |
| `pnpm test:integration`                                                                             | Integration tests (needs Docker, starts its own DB)                                                                                                                                                                                                                          |
| `pnpm test:api`                                                                                     | Playwright API tests (needs `pnpm db:up`; starts the built API on :4010, or uses `API_URL`)                                                                                                                                                                                  |
| `pnpm test:coverage`                                                                                | Unit + integration with coverage + thresholds (needs Docker)                                                                                                                                                                                                                 |
| `pnpm --filter @mindbridge/api openapi:export` then `pnpm --filter @mindbridge/api-client generate` | After an API change: refresh `openapi.json` and the client types (CI fails if stale)                                                                                                                                                                                         |
| `pnpm test:e2e`                                                                                     | Browser E2E + accessibility (needs `pnpm db:up`; builds and starts API :4011 + web :3011, and https :3443 for WebKit)                                                                                                                                                        |
| `pnpm visual:browser` then `pnpm test:visual`                                                       | Visual snapshots; the browser runs in the official Playwright container (`-- --update-snapshots` to accept an intended change, then commit `tests/e2e/specs/__screenshots__`)                                                                                                |
| `pnpm test:mutation`                                                                                | Stryker on the unit tests of every package; reports in `*/reports/mutation/`                                                                                                                                                                                                 |
| `pnpm test:contract`                                                                                | Pact: consumers (CLI, MCP, web) record their contracts in `pacts/`, then the real API verifies them (needs Docker: Testcontainers)                                                                                                                                           |
| `pnpm --filter @mindbridge/performance smoke` (or `load`, `stress`, `soak`, `mcp-index`)            | k6 against the API on `API_URL` (default :4000); needs `k6` and `MINDBRIDGE_API_KEY` exported; `mcp-index` also needs the remote MCP server and `MCP_TOKEN` (see `performance.yml`); reports in `tests/performance/reports/`                                                 |
| `pnpm --dir tests/evals install`, then `seed` and `eval`                                            | AI evals, normally run by `evals.yml`: need the API on an empty, throwaway database (`seed` refuses otherwise), `MINDBRIDGE_API_URL`, `MINDBRIDGE_API_KEY` and Ollama on :11434 with the `mindbridge-eval` copy that `evals.yml` creates; `test` checks the assertions alone |
| `pnpm keys:create --name <n>` / `keys:list` / `keys:revoke <n>`                                     | Manage API keys (plaintext shown once)                                                                                                                                                                                                                                       |
| `pnpm mindbridge <command>`                                                                         | The built CLI (`pnpm turbo run build --filter mindbridge-cli` first); runs from the repo root, so it sees this repo's project unless `--project`                                                                                                                             |
| `pnpm video:ui` then `pnpm video`                                                                   | The explainer videos (macOS: `say`, `swiftc`): UI screenshots with fictional data, then every `docs/videos/*.mjs` to `docs/videos/dist/*.mp4` (git-ignored); `--frames` or `--script` to check scenes or pronunciation                                                       |
| `pnpm lint` / `pnpm typecheck` / `pnpm format:check`                                                | Static checks                                                                                                                                                                                                                                                                |
| `pnpm --filter @mindbridge/api db:generate`                                                         | New migration after a schema change                                                                                                                                                                                                                                          |

## Conventions

- **Versions:** Node 26, pnpm 12, TypeScript 6.0 (not 7: typescript-eslint
  requires `<6.1`), Drizzle 0.45 (1.0 still RC), Zod 4, Fastify 5.
- **ESM + `nodenext`:** relative imports use the `.js` extension.
- **Validation:** Zod schemas are the single source for request validation,
  response serialization and the OpenAPI document (`/openapi.json`, `/docs`).
- **Errors:** RFC 9457 `application/problem+json` with a stable `code`
  (`VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`, `ROUTE_NOT_FOUND`,
  `METHOD_NOT_ALLOWED`, ...). Error responses are documented with that media
  type. Undeclared methods on a known path get 405 + `Allow`; no implicit HEAD.
- **Spec = behaviour:** anything the API accepts or rejects must be visible in
  the generated JSON Schema, because Schemathesis treats the spec as the
  oracle. Zod `refine`/`transform` are invisible there, so mirror them
  (`.meta({ minProperties })`, regex patterns, strict query integers).
- **Memory scope:** `project` is a normalized git remote
  (`github.com/acme/widgets`) or `null` for global. `name` is kebab-case and
  unique per scope (`UNIQUE NULLS NOT DISTINCT`).
- **Tests:** unit tests may use `app.inject` for anything answered before a
  query runs (validation, routing, OpenAPI). Anything touching data is an
  integration test against real Postgres — no DB mocks. Integration files run
  sequentially and truncate between tests. API tests (`tests/api`) are
  black-box: HTTP only, never import from `apps/api`, isolate data with a
  unique project key per test and run fully parallel.
- **Supply chain:** dependency build scripts are denied by default
  (`allowBuilds` in `pnpm-workspace.yaml`); approve only with a reason.
  pnpm also enforces `minimumReleaseAge` (7 days), `blockExoticSubdeps` and
  `trustPolicy: no-downgrade`; Dependabot has a matching 7-day cooldown.
  Every GitHub Action is pinned to a
  full commit SHA with the version in a comment (Dependabot bumps both).
  An advisory in a transitive dependency whose parent is already at its latest
  version gets an `overrides` entry in that root's `pnpm-workspace.yaml`
  (the main one or `tests/evals`): same major when possible, a scoped
  `parent>child` entry when it takes a new major, each with its reason. Remove
  the entry once the parent ships the fix; `pnpm audit` should stay clean.
- **Auth:** `/v1/*` requires `Authorization: Bearer mb_…`, checked in an
  `onRequest` hook of the `/v1` scope (before validation). Keys live in
  `api_keys` as SHA-256 hashes, one per assistant, revocable; `/health`,
  `/docs`, `/openapi.json` stay public. Unit tests inject an in-memory
  `ApiKeyStore`; integration tests use real keys (`ctx.inject` adds one);
  API tests get a throwaway key from global setup (or `MINDBRIDGE_API_KEY`).
- **MCP server:** never write to stdout (it carries the protocol); ESLint
  allows only `console.error` in `apps/mcp/src`. The server talks to the API
  over HTTP with an API key — it never touches the database. Its HTTP client is
  typed from the generated OpenAPI types, and a compile-time assertion keeps
  its zod output schema equal to the contract. Tool errors are returned as
  `isError` results with a recovery hint, not thrown.
- **Remote MCP (HTTP):** `dist/http.js` serves the same tools over
  Streamable HTTP, stateless (a fresh McpServer per POST; GET/DELETE get 405),
  as an OAuth 2.1 resource server: Protected Resource Metadata (RFC 9728) at
  `/.well-known/oauth-protected-resource[/<path>]`, `401` with a
  `WWW-Authenticate` challenge pointing at it, JWT access tokens checked with
  `jose` (asymmetric algorithms only, issuer, audience = the public URL unless
  `MINDBRIDGE_OAUTH_AUDIENCE`, 30 s clock skew), then **the subject must be
  `MINDBRIDGE_OAUTH_SUBJECT`** (the owner, even if others can sign in at the
  provider) and the optional scope (`403 insufficient_scope`). The JWKS comes
  from the issuer's metadata (RFC 8414, then OIDC discovery; the metadata must
  name the same issuer), discovered on the first token rather than at startup
  (the server boots while the authorization server is unreachable; a failed
  discovery is retried). Only token problems become 401s: an unreachable or
  broken JWKS is the server's failure (500, logged). A request with an `Origin` not in
  `MINDBRIDGE_MCP_ALLOWED_ORIGINS` gets 403 (DNS rebinding); an allowed one
  gets CORS headers (on the raw response, so the transport's replies carry
  them) and its `OPTIONS` preflight answered. `Access-Control-Allow-Origin`
  carries the configured origin that matched, never the request header
  (Semgrep `cors-misconfiguration`: no request input in CORS headers). It calls the API
  with its own API key (`MINDBRIDGE_API_KEY`); remote clients have no git
  repository, so the project is `MINDBRIDGE_PROJECT` or none. Unit tests drive
  it with the real MCP client through `fastify.inject` (no sockets);
  `tests/api/specs/mcp-http.spec.ts` runs the built server against the real
  API with a fake authorization server (`support/remote-mcp.ts`: RFC 8414
  metadata, a JWKS, tokens it signs or forges), one per worker on port
  4310 + parallel index. Its image (`apps/mcp/Dockerfile`) is in the compose
  `mcp` profile, since it needs a key created in the API container first.
- **CLI:** `main(argv, io)` never calls `process.exit` and gets env, cwd,
  stdio, stdin, confirmation and `fetch` injected, so unit tests run it
  in-process against `test/fake-api.ts`; `tests/api/specs/cli.spec.ts` runs
  the built binary against the real API. Data on stdout, messages on stderr;
  exit codes 0 / 1 failure / 2 usage or configuration. Every command has
  `--json`. Destructive commands ask on a TTY and require `--yes` otherwise.
  The help of every command is snapshot-tested (`src/__snapshots__`): after
  an intended change, run `pnpm --filter mindbridge-cli exec vitest run -u`
  and review the diff like any interface change.
  Config is read only when a command needs the API (so `--help` always works).
  tsdown inlines workspace packages (not published) and fails the build if
  anything from `node_modules` would be bundled (`deps.onlyBundle: []`) or
  imported beyond `commander`, `openapi-fetch`, `zod` (`deps.onlyImport`):
  npm dependencies keep their own license files.
- **Project key:** MCP and CLI both use `@mindbridge/context`
  (`detectProject`, `loadConfig`); never reimplement it, or the two would
  file the same repository's memories under different keys.
- **Handoff:** an ordinary memory named `handoff` (type `project`), one per
  project (`HANDOFF` in `@mindbridge/context`). The MCP tool `save_handoff`
  renders goal / state / decisions / next steps and replaces the previous one
  (found by name, whatever its type); `mindbridge handoff` prints it with a
  live git snapshot and every other visible memory in full. Git output
  formats are explicit (`status --porcelain`, `log --format`), so the user's
  git config can't change the card.
- **Export:** pure functions (`renderBlock`, `mergeBlock`) plus a read-only
  `planExport` that fails before anything is written when any file's markers
  are broken; `applyPlan` writes. Files go to the repository root
  (`git rev-parse --show-toplevel`), falling back to the current folder.
  Default targets: AGENTS.md, plus each tool's file only when the repository
  already has it. Memory order is the API's (by name), so the output is
  stable and `--check` is meaningful.
- **Publishing the CLI:** `mindbridge-cli` is the only published package
  (everything else stays `private`). CI packs it and installs the tarball on
  Node 22.12.0 / 24 / 26 (`.github/scripts/smoke-cli-tarball.sh`: exact file
  list, `--version`, a clean failure without an API). Releases: bump
  `apps/cli/package.json`, commit, push a `cli-vX.Y.Z` tag;
  `release-cli.yml` checks the tag matches, re-tests, packs and runs
  `npm stage publish --provenance`. The owner approves the staged version with
  2FA; nothing goes public otherwise. Never add bots that tag or publish.
  `.pnpmfile.mjs` (`beforePacking`) strips devDependencies and scripts from
  the packed manifest; the smoke test fails if any are left.
- **Containers:** images build from the repository root (`docker build -f
apps/<app>/Dockerfile .`). Build stage: pnpm at the version pinned in
  `packageManager`, `pnpm fetch` (cached on the lockfile), full install,
  build. API runtime: `pnpm deploy --prod` output (only `dist`, `drizzle` and
  production dependencies); the same image runs `dist/scripts/migrate.js` and
  `dist/scripts/keys.js`. Web runtime: the Next.js `standalone` server
  (`next start` still works locally, with a warning). Runtime stages apply
  Debian's pending security updates (`apt-get upgrade`: the base tag lags
  behind fixes) and delete npm, npx and corepack (node is all they need).
  Files are owned by root and the process runs as `node`. `.dockerignore` keeps `.env*`, `.auth` and
  build output out of the context. The CI `containers` job runs `pnpm test:api`
  against the API container and Trivy against both images (SARIF). Base images
  are pinned by tag for now (Docker Hub is unreachable from the owner's
  assistant sandbox): pin digests from a machine with Docker.
- **Workspace packages** export a `@mindbridge/source` condition pointing at
  `src/index.ts`: typecheck, lint (tsconfig `customConditions`) and Vitest
  (`ssr.resolve.conditions`) use the source, while `tsconfig.build.json`
  resets `customConditions` so builds and runtime use `dist`.
- **Web UI:** every API call happens on the Next.js server (`withApi`),
  never in the browser; modules touching the key import `server-only`. Pages
  type `params`/`searchParams` explicitly (no generated `PageProps`), so lint
  and typecheck don't need a prior build. Forms post to Server Actions and work
  without JavaScript; API problems map onto fields (`toFormState`). Dates are
  rendered in UTC/en-US so pages (and screenshots) are deterministic. Login
  redirects only to same-origin paths (`safeNextPath`). Optional local shortcut:
  `MINDBRIDGE_API_KEY` in `apps/web/.env.local` skips the login (the cookie
  still wins when present); the dev/start servers bind to 127.0.0.1 for that
  reason. Port via `WEB_PORT` (default 3000).
- **Sandbox note:** Turbopack's PostCSS worker binds a local port, which the
  owner's assistant sandbox blocks; verify there with `next build --webpack`.
  The project itself builds with Turbopack (default).
- **E2E:** seed data through the API (fast), exercise behaviour through the
  UI. Each test gets a unique project; sign-in happens once in the `setup`
  project and is reused via `storageState` (`tests/e2e/.auth/`, git-ignored:
  it holds a key). Locate by role/label (`exact: true` for short labels), as a
  user would. Every page state runs through `expectAccessible` (axe, WCAG 2.2
  A/AA). The web server under test gets `MINDBRIDGE_API_KEY=''` so a local
  `.env.local` shortcut can't skip the login flow being tested.
- **Visual tests:** screenshots only come from the containerized browser
  (`connectOptions` + `exposeNetwork: '<loopback>'`), never a local one, so
  baselines are byte-for-byte reproducible on macOS and CI. The container tag
  is read from the installed `@playwright/test`. Mask anything that changes per
  run (dates, project keys); keep seeded names fixed. Update baselines only for
  intended UI changes, and review the PNG diffs before committing.
- **Security scans** (`.github/workflows/security.yml`): CodeQL (JS/TS +
  Actions, security-extended), Semgrep, gitleaks over the full history (with a
  rule for `mb_` keys) and Trivy upload SARIF to the Security tab and fail on
  findings. Run on push, PRs and weekly. pnpm 12 writes two YAML documents
  to `pnpm-lock.yaml` (pnpm's own binaries, then the workspace) and Trivy reads
  only the first, so the job scans a copy of the second (`trivy-input/`) and
  fails if it holds no packages. No tool may open issues or comment on
  PRs (use CLIs, not bot-style actions). Dependabot PRs scan but skip the
  upload (read-only token). Triage findings: fix, or suppress with a reason.
- **DAST:** the `dast` job runs OWASP ZAP against the running apps: a
  signed-in baseline of the web UI (session cookie injected) and an active
  API scan from `/openapi.json` (Bearer key injected). Any WARN fails; accept
  false positives only in `.zap/*.tsv` with a reason. Findings: job summary +
  HTML artifact (ZAP has no SARIF).
- **Security headers:** web pages get a per-request nonce CSP from
  `src/proxy.ts` (`lib/csp.ts`; dev-only relaxations for HMR), plus
  COOP/COEP/CORP, Permissions-Policy, nosniff, DENY framing. API responses get
  `default-src 'none'` CSP, nosniff, `no-store` and CORP unless a route sets
  its own (Swagger UI keeps its `staticCSP`). The E2E suite fails on any CSP
  violation in the browser console.
- **Mutation testing (Stryker):** every package runs a full mutation pass
  on its unit tests in CI (`mutation.yml`) and fails below `break: 100`. A
  surviving mutant means a missing test, or redundant code to simplify. Only a
  truly equivalent mutant gets `// Stryker disable next-line <mutator>: <reason>`.
  The API mutates only what unit tests reach (database code is covered by
  integration tests). Incremental mode is off: it kept stale results. Plugins
  are listed explicitly because pnpm hides them from Stryker's discovery.
- **Performance (k6):** TypeScript run natively by k6 (imports keep `.ts`;
  `@types/k6` for typecheck, no bundler, no remote `jslib.k6.io` imports).
  Each run seeds its own project (`github.com/k6/run-<ms>`) in `setup()` and
  deletes it in `teardown()`; write iterations create, update and delete, so
  a soak doesn't grow the database. Requests are tagged `op:read`,
  `op:write` or `op:setup` (seeding, kept out of the latency budgets) and
  `name` (one metric per endpoint, not per id). Smoke, load and soak run
  `user` (journey + think time) with a set number of VUs; stress runs
  `journey` back to back at a set arrival rate, because users with think time
  barely load the API. k6 calls `setup(null)`: lifecycle functions take no
  parameters with defaults. Thresholds live in `lib/thresholds.ts`, steady
  for load and soak (zero failures, p95 < 25 ms, p99 < 250 ms, calibrated
  from the CI baseline), smoke (zero failures, p95 < 250 ms only: about 20
  writes are too few for a tight percentile;
  the reasoning is in the file) and stress. Smoke runs in the CI `api` job;
  `performance.yml` runs load (50 VUs), stress (up to 1,500 journeys/s) and
  soak (30 VUs, 30 min) daily, each with its own Postgres and API
  (`NODE_ENV=production`, `LOG_LEVEL=warn`; Postgres with
  `synchronous_commit = off`, so commits don't wait on the runner's disk).
  Summaries go to the job summary.
  The owner runs k6 only in CI: never suggest installing it on their machine.
  Locally, `pnpm typecheck` and `pnpm lint` cover the scripts (`@types/k6`).
- **Contract tests (Pact):** consumer-driven. Each consumer records what
  _its own code_ asks of the API (`src/*.pact.ts`, `vitest.pact.config.ts`,
  `test:pact`), against Pact's mock server, into `<repo>/pacts` (git-ignored,
  rewritten each run): the CLI runs `main()`; the MCP server's real tools are
  called by an MCP client; the web app's pages call the API through
  server-only `withApi`, so its contract drives the client with the very
  functions that shape the pages' requests (`parseFilters`/`toListQuery`,
  `toNewMemory`, `toMemoryPatch`) and reads problems with `toFormState`. The API verifies every contract
  (`test/contract/provider.test.ts`, vitest project `contract`) on a real port
  and a Testcontainers database. Provider states are a shared vocabulary
  (`no memories`, `a memory "prefers-pnpm" in github.com/acme/widgets`, which
  returns `{ id }` for `fromProviderState`). Contracts carry a placeholder key
  that the verifier swaps for a real one; a different key stays, so 401s
  remain verifiable. PactV3 because some commands make two requests (read,
  then change). Matcher pitfalls: regex patterns as strings (Pact's Rust core
  rejects JavaScript escapes like `\/`); `Content-Type` as an exact value (a
  regex on it never matches: Pact parses media type and parameters), spelled
  `Content-Type` (or Pact adds a duplicate). Pact's mock server binds a port: it can't run in the owner's
  assistant sandbox. Complements the OpenAPI checks: those hold the API to its
  spec, these to what consumers actually rely on.
- **AI evals (promptfoo):** `tests/evals` is its own pnpm root, excluded from
  the workspace (`!tests/evals`), with its own lockfile (Trivy scans it too)
  and `pnpm-workspace.yaml` (the root's supply-chain settings, plus
  `ignoredOptionalDependencies` for promptfoo's other providers): promptfoo's
  ~350 packages stay out of every other job. Its `.mjs` files are linted
  untyped (the workspace doesn't install their dependencies). The model is
  `qwen2.5:7b` (Apache-2.0, no reasoning step) on Ollama, a service container
  of `evals.yml`: free, no account, no key. Smaller ones fell short: plain
  `qwen3:4b` is Qwen3's thinking variant since the 2507 split and reasons
  whatever `think: false` or `/no_think` say (ollama/ollama#12917), and
  `qwen3:4b-instruct-2507-q4_K_M` was too small to decide reliably to read the
  memory. Ollama 0.40's templates for some models (qwen2.5, qwen3:8b) print
  tool definitions as Go struct dumps, not JSON (ollama/ollama#19529, open):
  `evals.yml` copies the model to `mindbridge-eval`, with
  `{{ json .Function }}` in its template when needed, checked with a probe
  tool (`_debug_render_only`); the run stops if the model wouldn't read JSON.
  Templates without the placeholder are copied as they are (Ollama refused
  the instruct model's template back with a 400). Provider
  `anthropic:messages:mindbridge-eval` with
  `apiBaseUrl` at Ollama, which speaks the Anthropic Messages API: promptfoo's
  Anthropic provider runs the whole MCP tool loop, its OpenAI provider stops
  after one round of tool calls, and its Ollama provider runs no MCP tools.
  `stream: true` (Node's fetch drops a response whose headers take 5
  minutes, and a non-streamed answer sends none until it is done),
  `temperature: 0`,
  `OLLAMA_CONTEXT_LENGTH` 16k (the CPU default, 4k, is
  silently truncated). promptfoo records the tool calls in
  `metadata.toolCalls`; `assertions.mjs` checks those and the text, never
  with an LLM judge. promptfoo doesn't show the model the server's
  instructions, so `prompt.mjs` reads them over MCP and builds the system
  prompt as a client would. Cases run one at a time, read-only first; each
  case that changes memories has its own. `--no-cache`: a cached response
  skips the tool calls. Telemetry, update checks and sharing are off.
  `evals.yml` runs weekly and on demand (about 9 minutes): it runs
  `assertions.test.mjs` first, records the Ollama version and the model's
  digest, and publishes a summary and the HTML report. It fails under a pass
  rate (`PROMPTFOO_PASS_RATE_THRESHOLD`, 75%, the owner's choice), not at the
  first failed case: evals with a small model catch regressions rather than
  demand 100%. Raise the floor as the score improves; never lower it to make
  a run pass. Locally it would need a throwaway database and Ollama: prefer CI.
- **Test case IDs in the tests:** every automated test carries the ID of its
  case in docs/test-map.md, on the test or its describe: Vitest
  `{ tags: ['U-MCP-08'] }`, Playwright `{ tag: '@BB-07' }`, node:test (the
  evals' checks) `{ tags: [...] }` (ignored by node, read by the generator).
  A new test needs one: the generator fails on a test without an ID or with an
  unknown one, and so does Vitest, whose configs declare every ID as a tag
  from docs/test-cases.json (found by looking up from the config: Stryker runs
  a copy of the package deeper down, where a fixed relative path breaks). Run
  one case: `vitest run --tags-filter U-MCP-08`, `playwright test --grep @BB-07`.
  In the outline, "⚙" links only CI jobs and configs; linking a test file is an
  error (its tag says it).
- **Coverage:** the gate is `coverage.thresholds` in `apps/api/vitest.config.ts`
  (unit + integration combined). Codecov is reporting only: uploaded via OIDC
  (no token secret), `comment: false`, informational statuses. Raise the
  thresholds when coverage goes up; never lower them to make CI pass.
- **CI** fails if the Drizzle schema changed without a generated migration.

## Current status

- 2026-11-22: GitHub repo created (`RaphaelFGomes/Mindbridge`, public).
- 2026-11-22: v0.1 scaffold done and CI green on GitHub — monorepo,
  memories CRUD API, Postgres + Drizzle migration, OpenAPI, unit +
  Testcontainers integration tests. Dependabot enabled (TypeScript majors
  ignored).
- 2026-11-22: API test layer added and green in CI — 26 Playwright
  black-box tests with an OpenAPI contract oracle, Schemathesis 4.34 fuzzing
  (pipx, no PR comments). Spec/behaviour gaps fixed up front (problem+json
  media type, PATCH `minProperties`, blank/NUL text, strict query integers,
  405 + `Allow`). Schemathesis's first run found one real bug: QUERY without
  `Content-Type` got 400 instead of 405 (fixed by answering 405 in
  `onRequest`).
- 2026-11-23: Coverage added — Vitest v8 on unit + integration combined
  (98% statements, 90% branches, 100% functions, 98% lines), thresholds as a
  ratchet, uploaded to Codecov via OIDC (no PR comments, informational
  statuses). New tests: 500 problem without leaking DB details, migrations
  re-runnable without data loss.
- 2026-11-23: API key auth added — per-assistant keys hashed in Postgres,
  CLI to create/list/revoke, 401 + `WWW-Authenticate` before validation,
  bearer scheme documented in OpenAPI (Schemathesis now runs authenticated
  and checks `ignored_auth`). This completes the v0.1 scope.
- 2026-11-25: v0.2 MCP server (stdio) — 5 tools, project detection from the
  git remote, HTTP client typed from the committed OpenAPI document (CI checks
  `openapi.json` and the generated types are current), unit tests through the
  in-memory MCP transport and end-to-end tests spawning the real binary over
  stdio against the real API. Coverage for `apps/mcp` uploaded to Codecov.
- 2026-11-26: Dogfooding works — Claude Code (user scope) saved and recalled a
  global memory through the MCP server against a local API. Behind a proxy,
  the MCP server needs `NODE_USE_ENV_PROXY=1` (documented in README).
- 2026-11-26: v0.3 started. Increment 1 done: `packages/api-client` (typed
  client shared by MCP and web, `list()` for paged results).
- **v0.3 decisions:** Web UI = Next.js 16 + Tailwind 4 + hand-written
  shadcn/ui-style components (the shadcn registry is unreachable from the
  owner's sandbox). Login = paste an API key; the Next.js server keeps it in an
  httpOnly, SameSite=Strict cookie and makes every API call server-side (the
  browser never sees the key). Key management stays in the CLI.
- 2026-11-26: v0.3 increment 2 — `apps/web`: login with an API key,
  memories list (project/type/global filters, pagination), view, create, edit,
  delete with a confirmation dialog; unit tests for the pure logic. MCP now
  hints "Is the API running?" on 502/503/504 too (found while dogfooding).
- 2026-11-26: v0.3 increment 3a — `tests/e2e`: 26 browser tests (auth and
  cookie flags, open-redirect guard, revoked-key session end, CRUD, form
  regression, delete dialog keyboard behaviour, pagination, 404, skip link,
  no-JavaScript project) and axe-core on every page and state.
- 2026-11-26: v0.3 increment 3b — visual snapshots of every page (desktop +
  Pixel 7) with the browser in the official Playwright container; header now
  wraps on narrow screens.
- 2026-11-27: **v0.3 complete** — first CI comparison of locally generated
  baselines: zero pixel difference. Visual review also fixed a raw Zod
  message on blank names, filter alignment and mobile header wrapping.
- **v0.4 decisions:** security findings go to the GitHub Security tab
  (SARIF), never PR comments or issues. Heavy jobs: fast variants on every push
  (k6 smoke ~30 s), full ones (load, stress, soak) on a daily schedule +
  manual dispatch. Stryker ended up running in full on every push
  (incremental mode kept stale results).
- 2026-11-27: v0.4 increment 4a — static security pipeline (CodeQL, Semgrep,
  gitleaks, Trivy).
- 2026-11-27: v0.4 increment 4b — OWASP ZAP (web baseline + API active
  scan) and security headers (nonce CSP, cross-origin isolation, API
  no-store/CSP), with unit and E2E checks.
- 2026-11-27: first ZAP + Semgrep triage. ZAP found a real bug (an invalid
  project filter crashed the list page with a 500; now a field error, with a
  regression test on the exact URL); 4 web false positives recorded in
  `.zap/web-rules.tsv`. Semgrep's 34 findings were all supply-chain hardening:
  SHA-pinned actions, Dependabot cooldown, pnpm release-age/trust policies.
- 2026-11-28: v0.4 increment 4c — Stryker mutation testing. First scores
  (85.7 / 63.6 / 86.9 / 68.0 for api-client / mcp / web / api) despite ~99%
  line coverage; now 100% everywhere after new tests (tool contracts, regex
  boundaries, error mapping, log behaviour, OpenAPI = committed file) and
  simplifying redundant code the survivors exposed.
- 2026-11-28: v0.4 increment 4d — k6 performance tests: smoke in CI (every
  push), load/stress/soak in `performance.yml` (daily + manual).
- 2026-11-29: first k6 baseline on CI: 0 failures in about 240,000 requests,
  p95 2 to 3 ms for reads and writes in load (50 VUs, 62 req/s), stress (300
  VUs, 255 req/s) and soak (30 min, 41 req/s). Steady thresholds calibrated
  from it. Stress with think time didn't stress anything, so it now uses an
  arrival rate (journeys back to back, up to 1,500/s).
- 2026-11-29: **v0.4 complete**, except the stress latency budgets
  (`stressThresholds`), still provisional until the first arrival-rate run.
- **v1.0 decisions:** CLI first (no infrastructure or cost; deploy after).
  The deployed instance will serve only the owner (GitHub sign-in limited to
  their account, no multi-tenancy).
- 2026-11-29: v1.0 increment 5a — `apps/cli` (`index`, `get`, `save`,
  `update`, `delete`, `--json`) and `packages/context` (config + project key,
  moved out of the MCP server so both clients share it). Unit tests at 100%
  coverage, end-to-end tests of the built binary in `tests/api`.
- **5b/5c decisions:** the handoff is a memory with a reserved name (no API
  change). `export` includes only project memories by default
  (`--include-global` opts in: global ones are often personal and these files
  get committed) and writes between `<!-- mindbridge:start -->` /
  `<!-- mindbridge:end -->` markers, keeping hand-written content; `--check`
  for CI.
- 2026-11-29: v1.0 increment 5b — handoff: MCP `save_handoff` (MCP server
  0.3.0) and `mindbridge handoff`; an end-to-end test saves through MCP and
  prints through the CLI.
- 2026-11-29: v1.0 increment 5c — `mindbridge export` (`--target`,
  `--include-global`, `--check`, `--json`), with an end-to-end test that
  exports from the real API and catches a later change with `--check`.
- **5d decisions:** package `mindbridge-cli` (the npm scope `@mindbridge`
  belongs to someone else, so no workspace package may ever be published
  under it, and the packed manifest drops devDependencies, which name them);
  a tag pushed by the owner stages the release, the owner approves it with 2FA.
- 2026-11-29: v1.0 increment 5d — the CLI is publishable: package metadata,
  its own README and LICENSE, a tarball smoke test on three Node versions in
  CI, and `release-cli.yml` (staged publishing).
- **First release (owner, once):** 2FA on the npm account; a granular token
  (packages: read and write, 7-day expiry) as the repository secret
  `NPM_BOOTSTRAP_TOKEN`; push `cli-v0.1.0`;
  approve on npmjs.com (creating the package also publishes a public
  `0.0.0-stage` placeholder). Then, in the package settings: trusted
  publisher = GitHub Actions, `RaphaelFGomes/Mindbridge`, `release-cli.yml`,
  stage-only; delete the secret, revoke the token, and set publishing access
  to "Require two-factor authentication and disallow tokens". A new trusted
  publisher expires unless used within 2 days: add it just before the next
  release.
- 2026-11-30: **`mindbridge-cli` 0.1.0 published**: staged by `release-cli.yml`
  with the bootstrap token, approved by the owner with 2FA (security key),
  SLSA provenance attached. Staging a new package also created a public
  `0.0.0-stage` placeholder (harmless: `latest` is 0.1.0).
- 2026-11-30: the CI smoke failed on writes, p95 66 ms against 25 ms: about 18
  writes, so p95 was the second-slowest request, and one disk stall on the
  runner decided it. The smoke now has its own thresholds (zero failures,
  p95 < 250 ms); the 25 ms budget stays for load and soak.
- 2026-11-30: **`mindbridge-cli` 0.1.1 published through trusted publishing**
  (registry: published by "GitHub Actions" via OIDC, approved by the owner,
  SLSA provenance): the release path needs no token from now on. Token
  publishing is disallowed on the package. The unscoped npm package
  `mindbridge` belongs to someone else: docs say `npx mindbridge-cli`, never
  `npx mindbridge`.
- 2026-11-30: first arrival-rate stress run: 445,119 requests at 820/s on
  average, zero failures, 27% of the planned journeys dropped; once
  saturated, p95 470 ms, all server-side waiting (500 journeys in flight /
  capacity). `stressThresholds` calibrated from it: zero failures, throughput
  above 500 req/s, p95 < 1 s and p99 < 1.5 s. **v0.4 complete.**
- **v1.0 deploy decisions:** a managed OAuth provider issues the tokens
  (sign-in restricted to the owner's GitHub account); hosting that scales to
  zero (Cloud Run or Fly, Postgres on Neon with pgvector). Providers are
  picked when their increments start, after the owner checks current prices
  (pricing pages are unreachable from the assistant sandbox). MCP spec
  2026-07-28 makes Streamable HTTP stateless (no `Mcp-Session-Id`), prefers
  Client ID Metadata Documents and deprecates Dynamic Client Registration; the
  MCP SDK v2 (`@modelcontextprotocol/server` 2.4, Fastify adapter) still
  negotiates 2025-11-25 and ships resource-server helpers, no authorization
  server.
- 2026-12-02: `minimumReleaseAgeExclude` removed (every locked version passes
  the 7-day policy on its own).
- 2026-12-02: v1.0 increment 6a — containers: API and web Dockerfiles,
  `docker-compose.stack.yml`, CI job running the API tests against the API
  image and Trivy on both images.
- 2026-12-02: the scheduled load run failed on writes (p95 28 ms against
  25 ms, p99 121 ms; usually 3 ms) while reads stayed at 2 ms: commits waiting
  on WAL flushes to a stalling shared-runner disk. `performance.yml` now sets
  `synchronous_commit = off`; the budgets are unchanged. The same night's
  stress ran at 680 req/s (820 before): runners vary by about 20%, inside the
  500 req/s floor.
- 2026-12-02: first CI runs of the `containers` job: 47 API tests (MCP and
  CLI included) pass against the API image. Fixed on the way: curl gave up on
  a connection reset while the web container started (`--retry-all-errors`);
  Trivy flagged npm's bundled dependencies (npm removed from the images) and
  then libzstd1, a Debian HIGH fix the `node:26-slim` tag didn't have yet
  (`apt-get upgrade` at build time).
- 2026-12-03: v1.0 increment 6b-1 — remote MCP over Streamable HTTP as an
  OAuth resource server (`dist/http.js`, MCP server 0.4.0): 93 unit tests,
  100% coverage. `jose` pinned to 6.2.18 for now: 6.2.19 was inside the 7-day
  release-age window.
- 2026-12-03: a new `zaproxy:stable` started flagging the web CSP (10055,
  "Wildcard Directive"): `worker-src` was undefined, so it fell back to
  `script-src` (nonce + `'strict-dynamic'`). The app runs no workers: the CSP
  now sets `worker-src 'none'`. Exactly what pinning ZAP to `stable` is for.
- 2026-12-04: v1.0 increment 6b-2 — the remote MCP server end to end (the
  discovery chain a client follows, the owner's token saving through the real
  API, every bad token refused, foreign origins refused) and its image
  (compose `mcp` profile; the `containers` job smoke-tests it and scans it with
  Trivy). Discovery of the authorization server's keys is now lazy.
- 2026-12-05: the Trivy image scan of the new MCP image found cross-spawn
  7.0.6 (CVE-2026-137199 CRITICAL, CVE-2026-137198 HIGH; fixed in 7.1.0),
  brought in by `@modelcontextprotocol/sdk` (its stdio _client_, which the
  server never loads). The lockfile scan had passed: it only ever read pnpm's
  own document of the two-document lockfile. Fixed in `security.yml`; the
  cross-spawn update waits for 7.1.0 to clear the 7-day release age
  (2026-12-05 18:49 UTC).
- **6c findings (2026-12-05):** OpenAI's own authenticated MCP example for
  ChatGPT (`openai/openai-apps-sdk-examples`, `authenticated_server_python`)
  uses Auth0 with Dynamic Client Registration enabled, an API whose identifier
  is the MCP URL, that API as the tenant's default audience (else Auth0 issues
  opaque tokens) and a social connection promoted to domain level. So ChatGPT
  registers through DCR, and Auth0 is the documented path; the owner still
  checks its free plan. `check:issuer` verifies any provider's metadata (PKCE
  S256, DCR or CIMD, JWKS, endpoints). The example also enables CORS: allowed
  origins now get CORS headers. Setup steps in `docs/remote-mcp.md`.
- 2026-12-05: cross-spawn 7.1.0 once it cleared the 7-day release age (the
  lockfile swaps the version, nothing else). The dependency scan's first real
  run had caught it in red, as it should.
- **2026-12-05 decision: no hosting in v1.0.** Hosting only serves ChatGPT;
  Claude Code, Copilot, Cursor, the CLI and the web UI all work locally. The
  remote server stays built, tested end to end and containerized, with the
  setup in `docs/remote-mcp.md`. Deploy + ChatGPT move to an optional v1.1;
  v1.0 gains what the QA strategy still lists as planned: Pact and promptfoo.
- 2026-12-05: v1.0 increment 7a — Pact: the CLI's contract (7 interactions:
  list, read, create, update, delete, a rejected key, a field error) and its
  verification against the real API; CI job `contract`. Pact pulls
  `@scarf/scarf` (install analytics): denied in `allowBuilds`.
- 2026-12-05: v1.0 increment 7b — the MCP server (8 interactions, its six
  tools plus the 404 and 409 hints) and the web app (9: sign-in key check,
  filtered list, view, create, edit, delete, field error, name conflict) as
  consumers; same provider states, no change on the API side.
- 2026-12-05: v1.0 increment 8 — AI evals: promptfoo 0.126.0, 8 cases,
  workflow `evals.yml`. First wired to Claude Haiku 5.5 (GitHub Models, the
  free option, was retired on 2026-07-30).
- 2026-12-06: the AI evals run `qwen3:4b` on Ollama inside the runner
  instead: a study project takes no paid API (the owner adds no credit card).
- 2026-12-06: first AI evals run (Ollama 0.40.20, 22 min): 5 of 8. The model
  filtered `memory_index` by type `project`, reading it as "this project", and
  missed the global preference; answered from an index line without
  `get_memory`; saved a near-duplicate instead of calling `update_memory`.
  Answered in the MCP server: the `type` filter says it is not a scope, the
  index footer and `memory_index` say lines are summaries, `save_memory`
  points to `update_memory`; `server.test.ts` pins all three.
- 2026-12-06: second run, 5 of 8 again, and a finding about the checks: the
  model had read `deploy-freeze` with `get_memory` and answered right, but
  promptfoo records tool outputs as MCP content blocks serialized to JSON
  (escaped line breaks), which `readTheMemory` didn't decode; the unit tests
  had used made-up plain text. `assertions.mjs` now reads the text out of the
  blocks, tested on the recorded shape; re-graded, that run scores 6 of 8.
  Still failing: the model filtered by type `project` despite the new
  description, so `memory_index` lost its `type` filter (clients that still
  send it get the full index); it saved without reading the index, so
  `save_memory` now says to call `memory_index` first.
- 2026-12-06: third run cancelled at the job's 60 minutes, 6 cases in. Ollama's
  log: answers took 1 to 3 minutes, and some were cut at exactly 5 (Node's
  fetch headers timeout; the SDK retried each twice, 15 minutes lost). The
  model was still reasoning before each answer (`</think>` in its text).
  Now streamed, with `/no_think`; the eval step has its own 45-minute limit,
  so a stuck run still leaves the summary and the reports.
- 2026-12-06: fourth run, 27 min, 4 of 8: no request timed out, and with no
  `type` filter the model found the global preference. But `/no_think`
  changed nothing: it reasoned for 1 to 5 minutes per turn and twice spent all
  2,048 tokens reasoning, never calling the tool (save, handoff). `qwen3:4b`
  is Qwen3's thinking variant since the 2507 split, which nothing switches
  off; the evals now run `qwen3:4b-instruct-2507-q4_K_M`, `/no_think` removed.
- 2026-12-06: fifth run, the instruct model: 8.5 minutes, no turn over 70 s,
  5 of 8. It now opens memories, saves and writes handoffs. It answered two
  questions from general knowledge without reading the memory ("at the start
  of a session" is vague to a model): the instructions and `memory_index` now
  say "before your first answer in a session, whatever the question". It
  still saves a near-duplicate instead of updating. Pass-rate floor of 75%.
- 2026-12-06: sixth run, 6 minutes, 5 of 8 (63%, under the floor): with the
  new wording the package-manager case passed and the hotfix case, a pass
  before, answered without the memory. Suspected ollama/ollama#19529 (Ollama
  shows some models their tools as Go struct dumps); `evals.yml` now renders
  the tools as JSON and checks it before the run.
- 2026-12-06: seventh run stopped at that check, and it disproved the
  suspicion: the instruct model's template has no `{{ .Function }}`, so it
  always read JSON, and Ollama refused its template back (400). Its flipping
  is the model's own. The check now copies unaffected models as they are, and
  the evals move to `qwen2.5:7b`, a size up, still free on the runner (whose
  template does have the bug, fixed and checked by that step).
- 2026-12-06: eighth run, `qwen2.5:7b`, 15 minutes: 7 of 8 (88%), the first
  green run. The model now updates instead of duplicating, and saved the
  password the user pasted, despite the instructions. Instructions are not a
  control: the MCP server's writing tools now refuse what looks like a secret
  (`secrets.ts`: known token formats, private keys, a password stated in a
  sentence with a value that has a digit or a symbol; a heuristic, its limits
  in `secrets.test.ts`). The eval counts what was stored: a refused attempt
  passes, and its reason says so.
- 2026-12-07: ninth run, 6 of 8 (75%, on the floor). The guard was bypassed:
  the model saved the password split across fields (name
  `staging-admin-password`, content `widgets-staging-hunter2`), each harmless
  alone. `findSecretInMemory` now also refuses a lone credential-like value
  under a name or description that names a credential (snake, kebab or
  spaced: `api_key`, `api-key`, `api key`). The push also failed CI and
  Mutation on one unreachable `?? ''` fallback (100% branch coverage and
  mutation score); gone. Named imports of the detector read to gitleaks'
  generic rule as "key, value": it is imported as a namespace.
- 2026-12-07: tenth run, 7 of 8 (88%), CI, Security and Mutation green. The
  guard refused the split password; the model then saved "the staging admin
  password is in the team vault", which nobody had said, copied from the
  refusal's example. The refusal now gives no example and says to save a
  location only if the user says where; the secret case also checks that
  nothing at all was stored (`storedNothing`). **v1.0 done** (the owner tags
  `v1.0.0`; no workflow runs on it, only `cli-v*` tags publish). The MCP
  server is 0.5.0 (no index filter, new descriptions, the secret guard); the
  other packages keep their versions.
- 2026-12-07: test map (`docs/test-map.md` → `.html` and `.mm`, with an
  expected result per scenario). Semgrep's `detect-replaceall-sanitization`
  blocks hand-written entity escaping (`replaceAll('<', '&lt;')`): the
  generator builds no markup from text (the viewer uses `textContent`) and
  writes the `.mm` with allowlist numeric references.
- 2026-12-07: the test case suite, from the same outline: 144 cases (132
  automated, 9 manual: real assistants, a screen reader, triage, baseline
  approval, the 2FA release approval; 3 to automate: Firefox and WebKit,
  reflow at 320 px, the MCP index under load). All 485 automated tests are
  linked to a case. Then the link both ways: the 485 tests carry their case's
  ID as tags (codemod from the suite's links, 238 calls in 55 files), Vitest
  declares the IDs (`--tags-filter` runs one case), the outline keeps "⚙" for
  CI jobs and configs only.
- 2026-12-07: two explainer videos, as code (`docs/videos`): what Mindbridge
  is for, for non-developers (3:33), and every test layer (8:32). No ffmpeg
  on the machine: AVFoundation composes the MP4 (variable frame rate and
  constant quality: a bit rate is spent per second, even on a still frame;
  58 MB at first) and the narration is 48 kbps mono: both videos fit GitHub's
  10 MB limit for a video in a README (7.8 and 8.4 MB). The sandbox forbids
  listening on a port, so the UI screenshots run the web app's production
  build in-process (Next.js custom server) and answer the browser's requests
  through light-my-request; `MINDBRIDGE_API_KEY=" "` keeps
  `apps/web/.env.local` out. The MP4s are not committed (`dist/`): the README
  plays them from GitHub uploads (user-attachments).
- 2026-12-07: E2E-14 and A11Y-07 automated (134 automated, 1 to automate:
  PERF-06). `firefox` and `webkit` projects run the user flows (memories and
  sign-in specs) on the session the Chromium setup saved. The first CI run
  failed in WebKit only: on Linux, libsoup refuses a Secure cookie over http,
  even on 127.0.0.1 (it decides by the scheme; Playwright #43115 fixed only its
  own HTTP client), and the session cookie is Secure in production builds. The
  webkit project goes through `support/https-proxy.ts` (self-signed, started by
  the config; it rewrites Next.js's absolute redirects, built from :3011).
  `expectAccessible` also fails on sideways scrolling, naming the text or box
  that overflows (a long word overflows with no box sticking out: checking boxes
  alone missed it), and the `reflow` project runs the accessibility spec 320 px
  wide; the login page moved there from auth.spec.ts, signed out. It found a
  real overflow the macOS probe had missed: with the runner's wider fonts, the
  memory page's button row (no wrap) pushed the page to 330 px. That row, the
  form's and the dialog's now wrap; reproduced first with Verdana standing in
  for the Linux fonts, and the 1280 and 412 px screenshots are byte-identical
  with and without the fix (the visual baselines allow no pixel). In the
  sandbox, `next build` needs `--webpack`: Turbopack's PostCSS worker opens a
  port.
- 2026-12-07: PERF-06 automated: every case is now automated or manual (135
  and 9). `scenarios/mcp-index.ts` seeds 2,000 memories and runs 20 remote
  assistants calling `memory_index` on the remote MCP server for 3 minutes,
  daily (`performance.yml` matrix `mcp-index`). The token comes from
  `support/authorization-server.mjs`, a stand-in OAuth server with node:crypto
  alone (the performance package has no dependencies). Budget p95 500 ms, p99
  1 s: a call is 20 API reads, each within the load budget; to re-calibrate on
  the first runs. Checked before the first run, in-process (Fastify `inject`
  into the real `buildHttpApp`, the real token verifier): the scenario's exact
  request lists all 2,000 memories, and a wrong audience, owner or key is
  refused. k6 itself (AGPL) runs only in CI.
- 2026-12-08: the first `mcp-index` run passed (2,318 calls, none failed, all
  2,000 listed each time): median 225 ms, p95 426 ms, p99 517 ms. That left 15%
  under the first budget (p95 500 ms), too little for a quiet daily run on a
  slower runner: now p95 1 s and p99 1.5 s, about 2x as for stress. Each call
  costs 122 ms even alone and moves about 600 KB: backlog item 7 is where the
  time goes, and would let the budget tighten again.
- 2026-12-08: backlog item 7. `GET /v1/memories/index` lists what
  `GET /v1/memories` lists, without content or creation date, in pages of up to
  1,000 (API 0.2.0; client 0.4.0 with `index` and `indexAll`). `memory_index`
  (MCP 0.6.0) and `mindbridge index` (CLI 0.2.0, which needs API 0.2.0;
  `index --json` prints summaries) read it; the handoff card, export and get by
  name keep the full listing, since they print contents. With 2,000 memories, a
  call goes from 20 API requests of full memories to 2 of summaries. A
  correction to the entry above: the ~600 KB k6 counted per call is the MCP's
  own answer (the text index, then the same list structured), never contents;
  the contents (about 1.2 MB) were what the MCP read from the API. Tests: INT-10
  (new case), U-API-08, U-PKG-01, U-MCP-03, U-CLI-02, BB-05, CT-01 and CT-02;
  the k6 workload's index read uses the endpoint too. Stryker can't run in the
  sandbox (it listens on a port): the new code's mutants were checked by hand
  (Zod's `pick` drops a key whose mask is false), and CI runs it.
- 2026-12-08: CI green on the index (Pact, integration, Stryker 100% on every
  package). The next `mcp-index` run, same load: median 58 ms (was 225), p95
  97 ms (426), p99 124 ms (517), 44 ms at best (122), 2,578 calls, none failed.
  The budget tightened to p95 200 ms and p99 300 ms, about 2x: the old one (1 s,
  1.5 s) would have let a 5x regression through. What remains is mostly the
  MCP's answer, about 600 KB: the text index and the same list structured.
- 2026-12-08: videos re-rendered for v1.1 (Firefox and WebKit, reflow, the MCP
  index and its 4x gain, 145 cases; video 1 now says assistants can't save a
  secret: the web UI and the CLI don't check, backlog item 1). **v1.1 done,
  project closed** by the owner: tags `v1.1.0` and `cli-v0.2.0`.
- **If the project resumes** (the owner chose to stop here):
  1. Backlog item 1: secret detection in the API too.
  2. Raise the AI evals floor when the runs hold a higher score (it is 75%;
     the hotfix case still flips between runs with `qwen2.5:7b`).
  3. Hosting for ChatGPT is not planned (paid hosting; a study project). If it
     ever is: hosting before the Auth0 tenant (the Auth0 API identifier, the
     tokens' audience, can't change and should be the MCP server's final URL);
     Auth0 per `docs/remote-mcp.md` and `check:issuer`; connect ChatGPT and
     decide how a remote client picks a project.

## Working rules

- This is a **personal, public** repo. Never use data from the owner's
  employer (internal names, tickets, hostnames) in fixtures or examples —
  fictional data only.
- It is a **study project**: nothing that needs payment or a credit card
  (LLM APIs, hosting, SaaS). Prefer what runs free inside GitHub Actions,
  open models, and free tiers without a card; if nothing free exists, say so.
- Never `git commit`, `git push` or open pull requests; the owner does all
  three. Leave changes uncommitted for review.
- Ask the owner before adding automation that opens PRs, pushes or comments
  on its own (Dependabot version updates, Renovate, bots, such workflows).
- Repo content (code, docs, commits) in English.
