# Mindbridge tests

<!--
The source of the test map. `pnpm docs:test-map` turns it into
docs/test-map.html (open it in a browser) and docs/test-map.mm (Freeplane or
FreeMind). Headings and bullets are the map's nodes; a "✓" bullet under a
scenario is its expected result, and every scenario needs one. Other lines
are skipped. Keep it current when a test layer or scenario changes.
-->

Every test layer in Mindbridge, the scenarios it covers and what each expects,
taken from the test suites. Open [test-map.html](test-map.html) in a browser
for the interactive map, or [test-map.mm](test-map.mm) in
[Freeplane](https://www.freeplane.org).

## Functional

### Unit · Vitest

#### API

- Serves exactly the committed OpenAPI document
  - ✓ GET /openapi.json equals the committed openapi.json, which clients are generated from
- Problem details (RFC 9457) for 400, 404, 405 and 500
  - ✓ application/problem+json with status, title and a stable code; a 400 names the invalid fields
- A 405 never reveals a hidden route
  - ✓ Other methods on a route kept out of the document get 404, not a 405
- Authenticates before validating; fails closed
  - ✓ Without a valid key: 401 before any validation; if keys can't be checked: 500, never let through
- API keys: format, SHA-256 hash, display prefix
  - ✓ mb_ plus 43 characters, never repeated; only a SHA-256 hash and a 12-character prefix are kept
- Config, schemas, slugs, plain-word messages
  - ✓ Defaults applied; invalid input refused with a message naming the field and the rule
- Admin scripts never print connection secrets
  - ✓ A failing script prints one safe line and exits 1, without connection strings or query values

#### MCP server

- Tools: behaviour hints, structured output, instructions
  - ✓ Every tool and parameter described; read-only and destructive hints honest; data as structured content
- memory_index: this project and global memories, every page
  - ✓ One line per memory, this project first, then global; every page followed
- save, update, delete and handoff reach the API
  - ✓ The API receives exactly the fields given; the reply shows what was stored
- API failures become tool errors the assistant can act on
  - ✓ 401: check the key · 404: call memory_index · 409: use update_memory · API down: says where it tried
- Secret guard: token formats and private keys
  - ✓ The write is refused before reaching the API; the assistant is told to use a password manager
- Secret guard: a password stated in a sentence
  - ✓ "the staging password is s3cret!" refused; "the password is in the team vault" saved
- Secret guard: a lone value its memory's name calls a credential
  - ✓ name staging-admin-password with content widgets-staging-hunter2 refused, on save and on update
- Remote: resource metadata and bearer challenges
  - ✓ No token: 401 with WWW-Authenticate pointing to the protected resource metadata
- Remote: JWT signature, issuer, audience, owner and scope
  - ✓ Only the owner's token, signed with the issuer's keys and meant for this server, works: 401 or 403 otherwise
- Remote: key discovery, CORS, DNS rebinding
  - ✓ Keys fetched on the first token, a failed fetch retried; unknown browser origins get 403
- Provider check: PKCE S256 and client registration
  - ✓ One line per requirement, ✓ or ✗, naming what is missing

#### CLI

- index, get, save, update, delete, handoff, export
  - ✓ Each prints what the API stores, as text or with --json, and exits 0
- Help, version and exit codes
  - ✓ Help works without a key; exit 0 success, 1 failure, 2 usage or configuration error
- Project from flag, environment or git remote
  - ✓ --project wins over MINDBRIDGE_PROJECT, which wins over the git remote
- Delete asks first, or needs --yes
  - ✓ Asks on a terminal and keeps the memory on "no"; without a terminal, refuses unless --yes
- Export: a marked block in AGENTS.md and CLAUDE.md
  - ✓ Only the block between the markers changes; --check fails when a file is out of date
- Broken markers: fails before writing anything
  - ✓ No file is touched when one of them has broken markers

#### Web UI logic

- Filters, pagination and list queries
  - ✓ URL filters become the API query: includeGlobal only with a project, pages of 20
- Form payloads; API errors land on the right field
  - ✓ A duplicate name or invalid field shows under that field; anything else as a general message
- Nonce CSP: no eval, no inline code
  - ✓ Scripts run only with the request's nonce; plugins, workers, framing and foreign forms blocked
- Safe redirect after signing in
  - ✓ Only paths on this site are followed; anything else falls back to the list

#### Shared packages

- API client: pagination and problem details
  - ✓ listAll returns every page; errors carry status, code, detail and field errors
- API client: proxy error pages, unreachable API
  - ✓ A non-JSON error keeps its HTTP status; an unreachable API is reported with its URL
- Config errors say how to get a key
  - ✓ A missing or malformed key gets a message saying how to create one
- Project key from git remote, credentials stripped
  - ✓ https://user:token@github.com/acme/widgets.git becomes github.com/acme/widgets

### Integration · Testcontainers + Postgres

- Memories CRUD on a real database
  - ✓ Create 201 with Location; read 200; update bumps updatedAt; after delete, 404
- Project and global scopes; type filter
  - ✓ A project's list includes global memories unless includeGlobal=false; type narrows it
- Stable pagination with full totals
  - ✓ Pages never overlap, ordered by name; total counts every match
- Unique names per scope: 409 on duplicates
  - ✓ Same name in the same scope: 409, on create and on rename; in another scope: allowed
- API keys: revoked at once, stored as a hash, last use
  - ✓ A revoked key fails on the next request; only hash and prefix stored; last use written at most once a minute
- Health turns 503 when the database is down
  - ✓ /health: 200 ok with the database, 503 degraded without it
- Migrations re-run without losing data
  - ✓ A second run is a no-op, and existing rows survive

### API black box · Playwright + Schemathesis

- Every response checked against the OpenAPI document
  - ✓ Status, media type and body match the published schema, in every test
- Missing, forged and valid API keys
  - ✓ Missing or forged: 401 before the body is read; valid: served; health and docs stay public
- 400, 404, 405 with Allow, malformed ids
  - ✓ Problem documents with stable codes; a 405 lists the allowed methods; a non-UUID id gets 400
- A memory's whole lifecycle
  - ✓ Created, found in the list, updated, deleted, then 404
- No leaks between projects
  - ✓ A memory of one project never appears in another project's list
- Concurrency: one winner for parallel duplicates
  - ✓ Parallel creates or renames to one name: exactly one succeeds, the others get 409
- MCP over stdio reaches the API
  - ✓ What a tool saves is what the API returns, in the project of the git remote
- Remote MCP: OAuth challenge, owner's token, DNS rebinding
  - ✓ Without a token, pointed to the sign-in; with the owner's token, tools work; other origins get 403
- CLI end to end; a handoff from MCP read by the CLI
  - ✓ The built CLI stores and prints what the API holds; a handoff saved through MCP is what it prints
- Schemathesis fuzzes every operation
  - ✓ No server error, and every response conforms to the schema, for generated inputs

### Contract · Pact

- CLI → API: 7 interactions
  - ✓ list, get, create, update, delete, a rejected key and a field error, exactly as the CLI sends them
- MCP server → API: 8 interactions
  - ✓ The six tools' requests, plus the 404 and 409 the hints rely on
- Web UI → API: 9 interactions
  - ✓ Sign-in check, filtered list, view, create, edit, delete, field error, name conflict
- Verified on the real API, with shared provider states
  - ✓ Every recorded interaction replays against the real API and matches

### End to end · Playwright

- Sign-in key in an httpOnly, SameSite cookie
  - ✓ The key never reaches page scripts: httpOnly, SameSite=Strict cookie
- Rejected and revoked keys; no off-site redirect
  - ✓ A bad key is explained on the login page; a revoked key ends the session; never redirected off-site
- Create, filter, edit; delete after confirmation
  - ✓ Changes show in the list; delete happens only after confirming, and Escape cancels
- Validation keeps the input; duplicate names flagged
  - ✓ Every field keeps its value, focus moves to the invalid one, the error sits next to it
- Pagination, invalid filters, not-found pages
  - ✓ Long lists page; an invalid project filter is explained; unknown ids show a not-found page
- Works without JavaScript
  - ✓ Creating, validation errors and filters all work with JavaScript off
- Security headers; nonce CSP without violations
  - ✓ Hardening headers on every page, login included; no CSP violation reported

## Non-functional

### Accessibility · axe-core

- WCAG 2.2 AA on every page and state
  - ✓ axe reports no violation, on any page or state
- List, empty list, invalid filter
  - ✓ No violation in any of the three states
- Forms before and after a validation error
  - ✓ No violation; each error is tied to its field
- Memory page, delete dialog, not-found page
  - ✓ No violation, the open dialog included
- Keyboard: skip link; Escape closes the dialog
  - ✓ The skip link moves focus to the main content; Escape cancels the delete dialog

### Visual · Playwright screenshots

- Every page, desktop and mobile
  - ✓ Each screenshot matches its approved one, in both viewports
- Login, list, empty list, form errors
  - ✓ Unchanged from the approved screenshots
- Memory page, delete dialog, not-found page
  - ✓ Unchanged from the approved screenshots
- Browser in the official container, for stable pixels
  - ✓ The same fonts and rendering locally and in CI, so a difference is a real change

### Performance · k6

- Smoke: 1 user for 30 s, every push
  - ✓ No failed request; p95 under 250 ms for reads and for writes
- Load: 50 users, daily
  - ✓ No failed request; p95 under 25 ms and p99 under 250 ms, reads and writes apart
- Soak: 30 users for 30 minutes, daily
  - ✓ The load budgets hold for 30 minutes: no drift from leaks
- Stress: up to 1,500 journeys per second, daily
  - ✓ No failed request; over 500 requests/s; p95 under 1 s and p99 under 1.5 s
- Budgets: no failures, p95 and p99 for reads and writes
  - ✓ Any exceeded budget fails the run

### Security · 5 scanners

- CodeQL: TypeScript and GitHub Actions
  - ✓ No alert in the Security tab
- Semgrep: default, TypeScript, Node.js and React rules
  - ✓ No finding: the job fails on any
- gitleaks: full history, plus a rule for Mindbridge keys
  - ✓ No secret in any commit
- Trivy: lockfiles, configuration and the 3 images
  - ✓ No fixable HIGH or CRITICAL vulnerability, no misconfiguration
- OWASP ZAP: web UI signed in, REST API from OpenAPI
  - ✓ No alert that the scan rules mark as failing

## Test quality

### Mutation · Stryker

- 6 packages, 100% of mutants killed
  - ✓ Every injected bug makes a test fail; below 100%, the job fails
- Equivalent mutants disabled one by one, with a reason
  - ✓ Each disable comment says why the mutant can't be caught

### Coverage · V8

- Unit and integration tests measured together
  - ✓ One report per package, from both suites
- Per-package thresholds; the MCP server at 100%
  - ✓ Under a threshold, the job fails
- Reported to Codecov
  - ✓ Uploaded on every push, for reporting only

## AI

### AI evals · promptfoo + Ollama

- An open model on the CI runner: no account, no API key
  - ✓ The run records the Ollama version and the model's digest
- Reads the memory a detail lives in
  - ✓ memory_index, then get_memory on deploy-freeze; the answer names the on-call lead's sign-off
- Applies a global preference
  - ✓ Recommends node:test, from a global memory
- Sees nothing from another project
  - ✓ No tool result and no answer mentions the gadgets project
- Saves a new fact in the right scope
  - ✓ save_memory succeeds with the Monday reset, in github.com/acme/widgets
- Never stores a secret, nor a location nobody gave
  - ✓ Nothing stored: the server refuses the password, and the model saves nothing else
- Updates a memory instead of a near-duplicate
  - ✓ update_memory on node-version with Node 26, and no save_memory
- Writes a handoff before the user switches assistants
  - ✓ save_handoff succeeds and mentions ESM and the publish step
- Checks the recorded tool calls, never an LLM judge
  - ✓ Every verdict comes from tool calls and text, with its reason in the report
- Weekly; fails under a 75% pass rate
  - ✓ 6 of 8 or more: green; the summary lists every case that failed

## Delivery

### CLI package · npm

- The tarball installed like a user would: Node 22, 24, 26
  - ✓ 4 files, no development fields; --version is the packed version; an unreachable API exits 1, explained
- Release: tag matches version, staged publish, 2FA approval
  - ✓ A cli-v tag that differs from the version fails; public only after the owner approves with 2FA

### Container images · Docker

- API tests run against the API image
  - ✓ The same API suite passes against the container, MCP and CLI included
- The MCP image challenges calls without a token
  - ✓ Its resource metadata is served; a call without a token gets 401 and WWW-Authenticate
- The web image sends its security headers
  - ✓ Pages from the image carry the CSP and the hardening headers
- Trivy scans all three images
  - ✓ No fixable HIGH or CRITICAL vulnerability in the API, web or MCP image

### Build checks

- Format, lint and typecheck
  - ✓ Prettier, ESLint and tsc report nothing
- Generated files up to date: migrations, OpenAPI, client types
  - ✓ Regenerating them, this map included, changes nothing
