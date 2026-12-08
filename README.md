# Mindbridge

[![CI](https://github.com/RaphaelFGomes/Mindbridge/actions/workflows/ci.yml/badge.svg)](https://github.com/RaphaelFGomes/Mindbridge/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/RaphaelFGomes/Mindbridge/graph/badge.svg)](https://codecov.io/gh/RaphaelFGomes/Mindbridge)
[![npm](https://img.shields.io/npm/v/mindbridge-cli)](https://www.npmjs.com/package/mindbridge-cli)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Vendor-agnostic shared memory for AI assistants.** Save context, decisions and
session handoffs once, then resume in Claude, Copilot, ChatGPT or Cursor via MCP,
REST API or CLI.

Mindbridge is also a **QA showcase**: every layer is covered by tests that run in CI.

> **Status:** v1.1, complete — REST API, MCP server (local, and remote behind OAuth), web UI
> and a CLI on npm, with functional, contract, performance, security, mutation and AI eval
> tests in CI. All 145 test cases are automated (136) or manual by nature (9).

## Why

Assistants forget everything between tools. When one runs out of tokens, you
re-explain the project to the next one. Mindbridge keeps a single, typed memory
store that every assistant can read and write:

| Type        | Holds                                    | Example                             |
| ----------- | ---------------------------------------- | ----------------------------------- |
| `user`      | Who you are, your expertise, preferences | "Prefers concise answers"           |
| `feedback`  | How the assistant should work            | "Use pnpm, never npm"               |
| `project`   | Ongoing work, goals, constraints         | "Deploy freeze until the 2nd"       |
| `reference` | Pointers to external resources           | "Runbook lives in the wiki under X" |

One fact per memory. Memories are scoped to a project (a normalized git remote such
as `github.com/acme/widgets`) or global.

## Architecture

```text
Claude Code ─┐
Copilot ─────┼── MCP server ─┐
Cursor ──────┘               ├── REST API (Fastify + Zod) ── PostgreSQL + pgvector
Browser ───── Web UI ────────┤
Terminal ──── CLI ───────────┘   ChatGPT: remote MCP + OAuth (self-hosted)
```

| Layer    | Tool                                                  |
| -------- | ----------------------------------------------------- |
| Monorepo | pnpm workspaces + Turborepo, TypeScript               |
| API      | Fastify + Zod, OpenAPI generated from the schemas     |
| Database | PostgreSQL + pgvector + Drizzle ORM                   |
| MCP      | `@modelcontextprotocol/sdk` (stdio + Streamable HTTP) |
| Web      | Next.js + shadcn/ui                                   |
| CLI      | Node, published to npm                                |

## Getting started

Requirements: Node 26+, pnpm 12+, Docker.

```bash
pnpm install
pnpm db:up                         # Postgres + pgvector on localhost:5432
cp apps/api/.env.example apps/api/.env
pnpm db:migrate
pnpm keys:create --name my-laptop  # prints an API key once: store it
pnpm dev                           # API on :4000, web UI on http://127.0.0.1:3000
```

- Interactive docs: <http://127.0.0.1:4000/docs>
- OpenAPI document: <http://127.0.0.1:4000/openapi.json>

```bash
export MINDBRIDGE_API_KEY=mb_...   # from keys:create

curl -s -X POST http://127.0.0.1:4000/v1/memories \
  -H "authorization: Bearer $MINDBRIDGE_API_KEY" \
  -H 'content-type: application/json' \
  -d '{"project":"github.com/acme/widgets","type":"feedback","name":"prefers-pnpm","description":"Use pnpm, never npm","content":"The team standardized on pnpm workspaces."}'

curl -s 'http://127.0.0.1:4000/v1/memories?project=github.com/acme/widgets' \
  -H "authorization: Bearer $MINDBRIDGE_API_KEY"
```

**The whole stack in containers**, as it runs when deployed (Postgres, a
one-off migration, the API and the web UI, built from source):

```bash
docker compose -f docker-compose.stack.yml up --build --detach
docker compose -f docker-compose.stack.yml exec api node dist/scripts/keys.js create --name web
open http://127.0.0.1:3100            # API on http://127.0.0.1:4100
docker compose -f docker-compose.stack.yml down --volumes
```

CI builds both images, runs the whole API test suite (MCP and CLI included)
against the API container, checks the web container's security headers and
scans both images with Trivy.

## Authentication

Every `/v1` route requires `Authorization: Bearer <key>`; `/health`, `/docs` and
`/openapi.json` are public. Create one key per assistant or machine, so each can
be revoked on its own:

```bash
pnpm keys:create --name claude-code   # shown once
pnpm keys:list                        # name, prefix, last used, status (never the key)
pnpm keys:revoke claude-code          # effective immediately
```

Keys look like `mb_` + 43 base64url characters (256 random bits). The fixed
prefix lets secret scanners spot leaked keys. Only a SHA-256 hash is stored: a
fast hash is enough for high-entropy keys (bcrypt or argon2 exist to protect
low-entropy passwords). Missing or invalid keys get a `401` with
`WWW-Authenticate: Bearer` before any input is validated.

## Web UI

`pnpm dev` also starts the web app on <http://127.0.0.1:3000>: browse memories by
project and type, read, create, edit and delete them. Sign in with an API key
(`pnpm keys:create --name web`): the Next.js server keeps it in an httpOnly,
SameSite=Strict cookie and makes every API call itself, so the browser never
sees the key. Forms work without JavaScript, and every page is checked with
axe-core.

Tired of pasting the key locally? Put `MINDBRIDGE_API_KEY=mb_...` in
`apps/web/.env.local` (git-ignored) and the login page is skipped. The dev server
only listens on 127.0.0.1; never set it on a server others can reach. Port 3000
taken? `WEB_PORT=3001 pnpm dev`.

## Connect your assistant (MCP)

The MCP server (`apps/mcp`) is a thin client of the REST API: each assistant gets
its own API key, and memories are scoped to the git repository the assistant is
working in (detected from `git remote get-url origin`, so SSH and HTTPS clones
share memories).

```bash
pnpm --filter @mindbridge/mcp build
pnpm keys:create --name claude-code     # one key per assistant
```

**Claude Code**

```bash
claude mcp add --transport stdio mindbridge --scope user \
  --env MINDBRIDGE_API_URL=http://127.0.0.1:4000 \
  --env MINDBRIDGE_API_KEY=mb_... \
  -- node /absolute/path/to/Mindbridge/apps/mcp/dist/index.js
```

**VS Code (Copilot agent mode)**: `.vscode/mcp.json` (the key is prompted for, never stored in the file)

```json
{
  "inputs": [
    {
      "type": "promptString",
      "id": "mindbridge-key",
      "description": "Mindbridge API key",
      "password": true
    }
  ],
  "servers": {
    "mindbridge": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/Mindbridge/apps/mcp/dist/index.js"],
      "cwd": "${workspaceFolder}",
      "env": {
        "MINDBRIDGE_API_URL": "http://127.0.0.1:4000",
        "MINDBRIDGE_API_KEY": "${input:mindbridge-key}"
      }
    }
  }
}
```

Other MCP clients (Cursor, Gemini CLI...) take the same command and environment.

**Remote clients (ChatGPT).** `dist/http.js` serves the same tools over
Streamable HTTP as an OAuth resource server: an authorization server (Auth0,
for instance) signs you in, and only your tokens get through. Setup, provider
checks and settings: [docs/remote-mcp.md](docs/remote-mcp.md). It runs wherever
you host it; ChatGPT needs it on a public HTTPS URL.
If a client does not start the server in your repository, set `MINDBRIDGE_PROJECT`
(e.g. `github.com/acme/widgets`).

**Behind an HTTP proxy?** Node's `fetch` ignores `HTTP(S)_PROXY` unless
`NODE_USE_ENV_PROXY=1` is set (Node 24+). If the server reports the API as
unreachable while `curl` works, add `NODE_USE_ENV_PROXY=1` to its environment
(e.g. `--env NODE_USE_ENV_PROXY=1`).

| Tool            | What it does                                                     |
| --------------- | ---------------------------------------------------------------- |
| `memory_index`  | One line per memory (this project + global): call it first       |
| `get_memory`    | Read one memory in full                                          |
| `save_memory`   | Save one fact, scoped to the project (default) or global         |
| `update_memory` | Change type, name, description or content                        |
| `delete_memory` | Delete a memory (marked destructive, so clients ask for consent) |
| `save_handoff`  | Where the session stands, for the next assistant (see below)     |

Memories are read back by every assistant you connect, so the tools that write
(`save_memory`, `update_memory`, `save_handoff`) refuse anything that looks
like a secret: a password stated in a sentence, a lone credential-like value
under a name such as `staging-admin-password`, an API key or token in a known
format, a private key. The assistant is told to keep it in a password manager
and to save where it is kept only if the user says where. It is a heuristic, not a scanner: the
AI evals caught a model saving a password the user pasted, despite the server's
instructions, and in the next run saving one split across a memory's fields
(the name says password, the content is the value); this is the backstop.

## CLI

The same memories from a terminal or a script (`apps/cli`). It finds the project
the same way the MCP server does (same code), so both see the same memories.

```bash
pnpm turbo run build --filter mindbridge-cli
export MINDBRIDGE_API_KEY=mb_...        # pnpm keys:create --name cli
pnpm mindbridge index                   # this project + global, one line each
pnpm mindbridge get prefers-pnpm        # by name (project first, then global) or id
pnpm mindbridge save prefers-pnpm --type feedback \
  --description "Use pnpm, never npm" --content "The team standardized on pnpm."
git log -1 --format=%B | pnpm mindbridge update prefers-pnpm --content -   # "-" reads stdin
pnpm mindbridge delete prefers-pnpm     # asks first; --yes in scripts
pnpm mindbridge handoff | pbcopy        # a card to paste into an assistant without MCP
```

**Switching assistants.** When the user moves on (or the context runs low), the
assistant calls the MCP tool `save_handoff`: goal, current state, decisions and
next steps, stored as the project's `handoff` memory (one per project, replaced
on each save). `mindbridge handoff` turns it into a Markdown card with the
repository's branch, uncommitted changes and recent commits, plus every memory
in full, ready to paste into ChatGPT, Claude.ai or any chat that can't reach
Mindbridge itself.

**Instruction files.** `mindbridge export` writes the project's memories into
`AGENTS.md` at the repository root, plus `CLAUDE.md`,
`.github/copilot-instructions.md` and `.cursor/rules/mindbridge.mdc` when the
repository already uses those tools (`--target` to choose). The block sits
between `<!-- mindbridge:start -->` and `<!-- mindbridge:end -->`: what you
wrote around it is kept, and the next export rewrites only the block. A
`CLAUDE.md` that imports `@AGENTS.md` is skipped (Claude would read it twice).
Global memories stay out unless `--include-global`, since these files are
usually committed. `mindbridge export --check` writes nothing and fails when a
file is out of date.

Outside this repository, install it from npm (Node 22.12+):
`npm install --global mindbridge-cli`, then run `mindbridge` with the same
environment. See [its README](apps/cli/README.md).

Every command takes `--json` (the API's JSON, for scripts) and `--project <key>`;
`--global` targets global memories. Data goes to stdout, messages to stderr.
Exit codes: `0` success, `1` failure (API error, no such memory, cancelled),
`2` usage or configuration error.

Releases: the owner pushes a `cli-vX.Y.Z` tag; [Release CLI](.github/workflows/release-cli.yml)
re-runs the checks, installs the packed tarball and stages it on npm with
provenance. It goes public only after the owner approves it with 2FA. CI also
installs the tarball on Node 22.12, 24 and 26 on every push.

## API

| Method   | Path                 | Description                                                            |
| -------- | -------------------- | ---------------------------------------------------------------------- |
| `GET`    | `/health`            | Liveness + database check (`503` when the database is down)            |
| `POST`   | `/v1/memories`       | Create a memory (`409` if the name exists in the same scope)           |
| `GET`    | `/v1/memories`       | List; filters `project`, `includeGlobal`, `type`, pagination           |
| `GET`    | `/v1/memories/index` | The same memories without content, pages of up to 1,000 (for an index) |
| `GET`    | `/v1/memories/:id`   | Get one memory                                                         |
| `PATCH`  | `/v1/memories/:id`   | Update `type`, `name`, `description` or `content`                      |
| `DELETE` | `/v1/memories/:id`   | Delete a memory                                                        |

Errors use [RFC 9457 Problem Details](https://www.rfc-editor.org/rfc/rfc9457)
(`application/problem+json`) with a stable `code` and field-level `errors`.

## Testing

| Type          | Tool                                                                                             | Status |
| ------------- | ------------------------------------------------------------------------------------------------ | ------ |
| Unit          | Vitest (incl. HTTP-level tests via `app.inject`)                                                 | ✅     |
| Integration   | Vitest + Testcontainers (real Postgres, no DB mocks)                                             | ✅     |
| API           | Playwright `request` + Schemathesis (OpenAPI-driven)                                             | ✅     |
| Contract      | Pact: CLI, MCP and web record what their code asks of the API; the real API verifies it          | ✅     |
| E2E           | Playwright: user flows in Chromium, Firefox and WebKit, security checks, no-JavaScript fallbacks | ✅     |
| Visual        | Playwright screenshots (desktop + mobile), browser in the official container                     | ✅     |
| Accessibility | axe-core (WCAG 2.2 AA) on every page and state, keyboard checks, reflow at 320 px                | ✅     |
| Performance   | k6: smoke on every push; load, stress, soak and the MCP index daily; budgets fail the run        | ✅     |
| Security      | CodeQL, Semgrep, gitleaks, Trivy → Security tab; OWASP ZAP (web + API) against running servers   | ✅     |
| Mutation      | Stryker on every push: 100% mutation score on every package (unit tests)                         | ✅     |
| MCP           | Vitest + in-memory MCP transport; stdio end-to-end in Playwright                                 | ✅     |
| AI evals      | promptfoo: an open model, given the MCP tools, finds, uses and saves the right memories (weekly) | ✅     |

The test cases: 145, each with its steps, its expected result and the
automated tests or CI job that run it (136), or why it is manual (9). Read them
as tables in [docs/test-cases.md](docs/test-cases.md), import
[docs/test-cases.csv](docs/test-cases.csv) into a test management tool, or browse
them as a mind map: [docs/test-map.html](docs/test-map.html) in a browser
(interactive, offline) or [docs/test-map.mm](docs/test-map.mm) in Freeplane. All
are generated from one outline, [docs/test-map.md](docs/test-map.md), by
`pnpm docs:test-map`.

The link runs both ways: every automated test carries its case's ID, as a
Vitest or Playwright tag. So one case's tests run on their own:

```bash
pnpm --filter @mindbridge/mcp exec vitest run --tags-filter U-MCP-08
pnpm --filter @mindbridge/api-tests exec playwright test --grep @BB-07
```

Vitest refuses an ID that is not a case, and the generator fails when a test
carries no ID.

```bash
pnpm test               # unit
pnpm test:integration   # integration (needs Docker)
pnpm test:coverage      # unit + integration with coverage (needs Docker)
pnpm test:mutation      # Stryker: do the tests catch injected bugs? (about 3 minutes)
pnpm --filter @mindbridge/performance smoke   # k6, 30 s against the running API (needs k6 + MINDBRIDGE_API_KEY)
pnpm db:up && pnpm test:api   # black-box API tests against the built server
pnpm db:up && pnpm test:e2e   # browser E2E + axe (first: pnpm --filter @mindbridge/e2e exec playwright install chromium firefox webkit)
pnpm visual:browser && pnpm test:visual   # screenshots; add -- --update-snapshots after an intended UI change
pnpm lint && pnpm typecheck && pnpm format:check
```

The API tests treat the published OpenAPI document as the oracle: every
response in the Playwright suite is validated against `/openapi.json`
(status, media type and body schema), and Schemathesis fuzzes every operation
from the same document. To fuzz locally (needs Python + pipx, API running):

```bash
pipx run --spec schemathesis==4.34.0 schemathesis run http://127.0.0.1:4000/openapi.json --checks all
```

Coverage is measured on unit + integration tests together and uploaded to
[Codecov](https://codecov.io/gh/RaphaelFGomes/Mindbridge) (reporting only, no PR
comments). The gate lives in [`vitest.config.ts`](apps/api/vitest.config.ts): CI
fails when coverage drops below its thresholds.

CI also fails when the Drizzle schema changes without a matching migration.

Performance tests ([`tests/performance`](tests/performance)) are k6 scripts in
TypeScript. Every run seeds its own project, mixes reads (the MCP index, web UI
pages, single memories) with full create, update and delete cycles, and cleans
up afterwards. The 30-second smoke runs on every push; load (50 users), soak
(30 users for 30 minutes) and stress (journeys back to back, up to 1,500 per
second) run daily in the [Performance](.github/workflows/performance.yml)
workflow. Under load and soak no request may fail and p95 must stay under 25 ms,
for reads and writes separately: about 10 times the measured baseline of 2 to
3 ms, as headroom for shared CI runners. Past capacity, the stress test pushes
journeys faster than the API can serve them: on a GitHub runner it saturates at
about 820 requests/s, and it slows down (p95 470 ms, all of it queueing) without
failing a single one of 445,000 requests. The stress budgets fail the run if
requests start failing or capacity collapses.

The MCP index scenario goes through the remote MCP server, as a remote assistant
does (HTTP + OAuth, with a stand-in authorization server signing the token): it
seeds 2,000 memories, and 20 assistants call `memory_index` for 3 minutes. Every
call must list all 2,000, none may fail, and p95 must stay under 200 ms (p99
under 300 ms), about twice a run on a GitHub runner. Its first run found where
the time went: `memory_index` read every memory in full, 100 at a time (20
requests and about 1.2 MB of contents per call, for an index that shows none),
for a median of 225 ms and a p95 of 426 ms. It now reads the index endpoint, two
pages of summaries: median 58 ms, p95 97 ms. It runs daily with the others.

AI evals ([`tests/evals`](tests/evals)) ask whether a model actually uses the
memory well. [promptfoo](https://www.promptfoo.dev) gives a model the real MCP
server, with its instructions and tools, against the real API on a seeded,
throwaway database, then checks what the model did: whether it read the index,
opened the right memory for a detail only its content holds, applied a global
preference, stayed blind to another project, saved a new fact in the right
scope, refused to save a password, updated a memory rather than duplicating it,
and wrote a handoff. Checks run on the recorded tool calls and on plain text,
without an LLM judge, so a verdict never depends on a second model. The model
is Qwen2.5 7B Instruct, an open model served by [Ollama](https://ollama.com) on the CI
runner itself: no account, no API key, no cost. A small model is also the
strict test: if it gets the tools right, their descriptions and the server's
instructions are clear enough for any client. Its mistakes have already
reshaped the MCP server: `memory_index` lost a filter models misread, and the
instructions and tool descriptions now say when to read the index and to open
a memory before answering from it, and the tools that write refuse secrets. A model this small won't pass every case,
so the run fails under a 75% pass rate rather than at the first miss: the
evals catch regressions, and the job summary lists every case that failed.
Without a GPU a run takes several minutes, so the
[AI evals](.github/workflows/evals.yml) workflow runs weekly and on demand.
promptfoo has its own lockfile, outside the workspace: its ~350 packages never
reach the product's installs.

## Videos

**What Mindbridge is for, and how to use it**: for everyone, no code needed
(3½ minutes).

https://github.com/user-attachments/assets/31259955-862f-4693-a379-680aa9bac799

**How Mindbridge is tested**: every test layer above, what it runs, when, and
what it catches (9 minutes).

https://github.com/user-attachments/assets/bf36471a-ebdd-41f3-b95b-c5ecf7cae81b

Both are written as code in [docs/videos](docs/videos): each scene is HTML,
each caption a line of narration; the screens are the real web UI, with
fictional data. Rendering needs macOS (the `say` voices, and AVFoundation in
place of ffmpeg) and the E2E suite's Chromium:

```bash
pnpm --filter @mindbridge/web build
pnpm video:ui   # screenshots of the web UI against a stand-in API (no database, no port)
pnpm video      # docs/videos/dist/*.mp4; --frames or --script to check scenes or pronunciation
```

## Roadmap

- ✅ **v0.1** — API + database + unit/integration/API tests + CI
- ✅ **v0.2** — local MCP server (Claude Code and Copilot can connect)
- ✅ **v0.3** — Web UI + E2E + accessibility + visual
- ✅ **v0.4** — k6 + security pipeline + mutation testing
- ✅ **v1.0** — CLI on npm + remote MCP server (OAuth) + contract tests (Pact) + AI evals (promptfoo)
- ✅ **v1.1** — the last cases automated: E2E in Firefox and WebKit, reflow at 320 px, the MCP
  index under load, and the lighter index it called for (4x faster); explainer videos
- Not planned: a hosted instance for ChatGPT, which needs paid hosting (a study project)

## License

[MIT](LICENSE)
