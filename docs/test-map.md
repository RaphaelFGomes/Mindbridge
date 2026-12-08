# Mindbridge tests

<!--
The source of the test map and of the test case suite. `pnpm docs:test-map`
turns it into docs/test-map.html (open it in a browser), docs/test-map.mm
(Freeplane or FreeMind), docs/test-cases.md and docs/test-cases.csv.

Headings are the groups, layers and areas. A case is a bullet starting with
its ID in backticks; under it:
  ▸ a step (one or more)       ✓ the expected result
  ⚙ a CI job or config that automates it: `path › text it contains`, or `path`
  ✋ why it is manual            🔧 how it will be automated
Automated tests carry their case's ID themselves: Vitest `{ tags: ['U-MCP-08'] }`,
Playwright `{ tag: '@BB-07' }`, on the test or its describe. Every case needs
steps, an expected result and one status (tagged tests or ⚙, ✋, 🔧). The
generator fails when a test has no ID, or an ID that is no case here.
-->

Every test case in Mindbridge, grouped by test layer: its steps, its expected
result, and the automated test or CI job that runs it, or why it is manual.
Open [test-map.html](test-map.html) for the interactive map,
[test-cases.md](test-cases.md) for the suite as tables, or
[test-cases.csv](test-cases.csv) for a test management tool.

## Functional

### Unit · Vitest

#### API

- `U-API-01` The OpenAPI document is the published contract
  - ▸ Build the app without a database
  - ▸ Request /openapi.json and compare it with the committed openapi.json
  - ✓ Served exactly as committed; OpenAPI 3.1; every 4xx documented with its media type; the bearer scheme and a 401 on every /v1 operation; 405-only routes left out
- `U-API-02` Errors are problem details (RFC 9457)
  - ▸ Request an unknown route, send malformed JSON, invalid fields and unknown body fields
  - ✓ application/problem+json with status, title and a stable code; a 400 names each invalid field at its path
- `U-API-03` Undeclared methods get 405 with Allow; hidden routes get 404
  - ▸ Call a declared route with another method, with and without a body
  - ▸ Call a route kept out of the document with another method
  - ✓ A 405 problem with an Allow header, before the body is read; the hidden route answers 404, not 405
- `U-API-04` Authenticates before validating, and fails closed
  - ▸ Call /v1 routes without a key, with a forged key and with invalid input
  - ▸ Make the key store fail
  - ✓ 401 with WWW-Authenticate before any validation; health and docs stay public; when keys can't be checked, 500, never let through
- `U-API-05` Database failures stay hidden from clients
  - ▸ Make the database fail during a request
  - ✓ A generic 500 problem for the client, the details only in the operators' log; unique violations and connection failures recognized
- `U-API-06` Hardening headers, with Swagger UI still working
  - ▸ Request API routes and the Swagger UI assets
  - ✓ Hardening headers on every response; Swagger UI keeps its own caching and CSP, so /docs works
- `U-API-07` API keys: format, SHA-256 hash, display prefix
  - ▸ Generate keys, hash them, parse bearer headers, validate key names
  - ✓ mb_ plus 43 characters, never repeated; only a SHA-256 hash and a 12-character prefix are kept; malformed bearer headers rejected
- `U-API-08` Memory input is validated
  - ▸ Validate names, project keys, text fields, patches, list and index queries, ids; serialize memories and summaries
  - ✓ Kebab-case names, normalized project keys, trimmed text; empty or unknown patches refused; index pages of up to 1,000; a summary without content; a non-UUID id refused before querying; every message in plain words
- `U-API-09` The configuration is validated at start-up
  - ▸ Load the configuration with defaults, string values, and valid and look-alike database URLs
  - ✓ Defaults applied, PORT coerced; a look-alike URL scheme refused, with an error naming the variable
- `U-API-10` Admin scripts never print connection secrets
  - ▸ Run a key command against an unreachable database
  - ✓ One safe line on stderr and exit 1, without the connection string or query values

#### MCP server

- `U-MCP-01` The tools describe themselves honestly
  - ▸ Connect a client; list the tools and read the server's identity
  - ✓ Every tool and parameter described; honest read-only and destructive hints; structured output for data; the package version announced
- `U-MCP-02` The descriptions answer the mistakes the AI evals caught
  - ▸ Read the instructions and the descriptions of memory_index and save_memory
  - ▸ Call memory_index with the old type filter
  - ✓ "Before your first answer", "lines are summaries", "check the index before saving"; the old filter ignored, the full index returned
- `U-MCP-03` memory_index lists this project's and the global memories
  - ▸ Call memory_index in a project, across several pages, and outside any project
  - ✓ Read from the index (summaries, pages of 1,000), never the full listing; one line per memory, this project first, then global; every page followed; outside a project, global only, with a hint
- `U-MCP-04` save_memory puts a fact in the right scope
  - ▸ Save with the default scope and the global one, in and outside a project
  - ✓ This project by default, global when asked; a project memory outside a project refused without calling the API
- `U-MCP-05` get_memory, update_memory and delete_memory
  - ▸ Read a memory, patch one field, delete it, read an unknown id
  - ✓ The memory in full; only the given fields sent; deleted; an unknown id points to memory_index
- `U-MCP-06` save_handoff replaces the project's handoff
  - ▸ Save a handoff, then another; try without a project and without a next step
  - ✓ The first creates it, the next replaces it whatever its type; a goal, a state and a next step required; needs a project
- `U-MCP-07` API failures become tool errors the assistant can act on
  - ▸ Make the API answer 400, 401, 409, a gateway error and a proxy page, then go down
  - ✓ 401: check the key · 409: use update_memory · 400: the field errors · down: where it tried; bugs are not disguised as API errors
- `U-MCP-08` Secret guard: token formats and private keys
  - ▸ Check texts with Mindbridge, GitHub, GitLab, npm, Slack and AWS keys, a private key, and shorter look-alikes
  - ✓ Each recognized, by kind; the look-alikes not
- `U-MCP-09` Secret guard: a password stated in a sentence
  - ▸ Check sentences with each credential word, verb and sign, and sentences saying where a secret is kept
  - ✓ "the staging password is s3cret!" flagged; "the password is in the team vault" not; the heuristic's limits documented
- `U-MCP-10` Secret guard: a lone value its memory's name calls a credential
  - ▸ Check a memory named staging-admin-password whose content is widgets-staging-hunter2
  - ✓ Flagged, on save and on update; prose, short values and values nothing calls a credential not
- `U-MCP-11` The writing tools refuse a secret before reaching the API
  - ▸ Call save_memory, update_memory and save_handoff with a secret in each field
  - ✓ A refusal saying to keep it in a password manager, and no API call; other writes unaffected
- `U-MCP-12` Remote: protected resource metadata (RFC 9728)
  - ▸ Fetch the metadata at both well-known paths, with and without a required scope
  - ✓ The resource and its authorization server described; scopes listed only when required
- `U-MCP-13` Remote: bearer challenges
  - ▸ Call without a token, with malformed headers, with the scheme in any case, with refused tokens, with a failing check
  - ✓ 401 with WWW-Authenticate pointing to the metadata; why a token was refused; unexpected failures logged, never leaked
- `U-MCP-14` Remote: only the owner's token gets in
  - ▸ Verify the owner's token, a skewed clock, an unknown key, another subject, a missing scope, malformed claims
  - ✓ Only the owner's token, signed with the issuer's keys, for this server and scope, accepted (30 s skew); infrastructure failures not blamed on the token
- `U-MCP-15` Remote: authorization server discovery
  - ▸ Discover the metadata of an issuer at the root and under a path; fail a request; break the key set
  - ✓ RFC 8414, then OpenID Connect; another issuer's metadata refused; keys fetched on the first token, a failed fetch retried
- `U-MCP-16` Remote: transport rules
  - ▸ Call from unknown and allowed browser origins, send a preflight, a GET and malformed JSON
  - ✓ Unknown origins get 403 (DNS rebinding); CORS only for allowed ones; stateless, POST only; a JSON-RPC error for bad JSON
- `U-MCP-17` Remote: the same tools as stdio, nothing cached
  - ▸ List and call the tools over HTTP
  - ✓ The stdio server's tools, calling the API with the service key; responses marked no-store
- `U-MCP-18` Remote: the settings are validated
  - ▸ Load the remote settings with defaults, every option, empty and invalid values
  - ✓ localhost by default; endpoint, issuer and owner required; bad URLs, ports and log levels refused
- `U-MCP-19` Provider check (check:issuer)
  - ▸ Check authorization servers with and without each requirement
  - ✓ One line per requirement: PKCE S256, client registration (dynamic or metadata documents), the issuer; what is missing named

#### CLI

- `U-CLI-01` Help, version and exit codes
  - ▸ Run --version, --help, no command, an unknown option, no key, a rejected key, an unreachable API
  - ✓ Help works without a key, wrapped to the terminal; exit 0 success, 1 failure, 2 usage or configuration error
- `U-CLI-02` index lists this project's memories, then the global ones
  - ▸ Run index in and outside a project, with --type and --json
  - ✓ Read from the index (summaries, no content); this project first, then global; an empty section says so; outside a project, global only, with a hint on stderr
- `U-CLI-03` The project comes from the flag, the environment or git
  - ▸ Run with --project, with MINDBRIDGE_PROJECT, and with only a git remote
  - ✓ --project wins over MINDBRIDGE_PROJECT, which wins over the git remote
- `U-CLI-04` get prints a memory
  - ▸ Get by name, by id in any case, a global one, an unknown name
  - ✓ The memory in full; falls back to a global one, and --global looks only there; an unknown name fails
- `U-CLI-05` save stores a fact
  - ▸ Save in a project, a global one from stdin, outside a project, an invalid one, a duplicate
  - ✓ Saved in the right scope, said in the confirmation; field errors one per line; a taken name reported
- `U-CLI-06` update changes only what is given
  - ▸ Update one field; rename, retype and pipe the content; ask for no change
  - ✓ Only the given fields sent; nothing to change is a usage error
- `U-CLI-07` delete asks first
  - ▸ Delete on a terminal, answer no, run without a terminal, use --global
  - ✓ Asks, and keeps the memory on "no"; without a terminal, refuses unless --yes; --global looks only there
- `U-CLI-08` handoff prints a card to paste into another assistant
  - ▸ Run handoff with and without a saved handoff, in a git repository, with --json
  - ✓ The session, the repository (branch, changes, last commits), then every memory; still helps without a handoff; needs a project
- `U-CLI-09` export writes the memories into the agents' files
  - ▸ Export in an empty repository, one with tool files, with targets, with --check, outside a repository
  - ✓ A marked block in AGENTS.md and the files of the tools in use; only the block changes; --check fails when a file is out of date
- `U-CLI-10` Broken markers fail before anything is written
  - ▸ Export when one of the files has broken or duplicated markers
  - ✓ It fails, and no file is touched

#### Web UI logic

- `U-WEB-01` Filters and pagination
  - ▸ Parse URL filters, build the list query and page links, map a rejected filter
  - ✓ URL filters become the API query (includeGlobal only with a project, pages of 20); a rejected project filter shown on its field
- `U-WEB-02` Form payloads, and API errors on the right field
  - ▸ Build create and edit payloads; map API errors back onto the form
  - ✓ Only editable fields sent; a duplicate name or invalid field shown under that field; anything else as a general message
- `U-WEB-03` A nonce-based Content Security Policy
  - ▸ Build the policy for production and for development; create nonces
  - ✓ Scripts run only with the request's nonce; no eval or inline code; plugins, workers, framing and foreign forms blocked
- `U-WEB-04` Safe redirect after signing in
  - ▸ Resolve next= values on this site, off-site and protocol-relative
  - ✓ Only paths on this site are followed; anything else falls back to the list
- `U-WEB-05` The sign-in key over the configured one
  - ▸ Resolve credentials with and without a signed-in key and MINDBRIDGE_API_KEY
  - ✓ The signed-in key first, then the configured key, trimmed
- `U-WEB-06` Dates and styles render the same on every machine
  - ▸ Format dates under other locales and time zones; merge Tailwind classes
  - ✓ Dates in UTC and en-US whatever the machine; later classes win

#### Shared packages

- `U-PKG-01` API client: requests and pagination
  - ▸ Call every operation of the client against a fake API
  - ✓ The key as a bearer token; one page with its total, or every page with listAll; the index, a page or every page (1,000 at a time); create, update and delete sent as specified
- `U-PKG-02` API client: errors
  - ▸ Make the API answer problem details, a proxy page, an empty error, and be unreachable
  - ✓ Errors carry status, code, detail and field errors; a non-JSON error keeps its HTTP status; an unreachable API is reported with its URL
- `U-PKG-03` Client configuration says how to get a key
  - ▸ Load the client configuration without a key, with a malformed one, and with each override
  - ✓ The local API by default; a project override normalized; a missing or malformed key explained, for the MCP server and the CLI alike
- `U-PKG-04` The project key comes from the git remote, credentials stripped
  - ▸ Normalize remotes with credentials; detect the project with and without an origin, outside git
  - ✓ https://user:token@github.com/acme/widgets.git becomes github.com/acme/widgets; no origin or no repository gives none
- `U-PKG-05` The handoff's name and type are pinned
  - ▸ Read the HANDOFF constant
  - ✓ The name and type handoffs were saved with, so existing ones are still found

### Integration · Testcontainers + Postgres

- `INT-01` Create a memory
  - ▸ POST project and global memories to the API on a real Postgres; send invalid and unknown fields
  - ✓ 201 with Location; global when project is omitted; text trimmed; 400 for invalid or unknown fields
- `INT-02` Names are unique within a scope
  - ▸ Create and rename memories onto names taken in the same scope and in another one
  - ✓ 409 in the same scope, on create and on rename; allowed in another scope
- `INT-03` Read a memory
  - ▸ GET a memory by id, and an unknown id
  - ✓ 200 with the memory; 404 for an unknown id
- `INT-04` List memories: scopes, filters, pagination
  - ▸ List unfiltered, by project with and without globals, by type, page by page, with invalid queries
  - ✓ Ordered by name; a project's list includes globals unless includeGlobal=false; pages never overlap and report the full total; invalid queries 400
- `INT-05` Update a memory
  - ▸ PATCH the given fields, an empty patch, an unknown id
  - ✓ Only the given fields change and updatedAt moves; an empty patch 400; an unknown id 404
- `INT-06` Delete a memory
  - ▸ DELETE a memory, then an unknown id
  - ✓ 204, then 404 on reading it; an unknown id 404
- `INT-07` API keys: issue, revoke, last use
  - ▸ Create, use, list and revoke keys; reuse a name
  - ✓ A revoked key fails on the next request; only a hash and a prefix stored, never listed; last use written at most once a minute; one active key per name
- `INT-08` Health reflects the database
  - ▸ GET /health with the database up, then unreachable
  - ✓ 200 ok, then 503 degraded
- `INT-09` Migrations re-run safely
  - ▸ Apply the migrations on a database with data, then again
  - ✓ The second run is a no-op, and the data survives
- `INT-10` The memory index: summaries, without content
  - ▸ Read /v1/memories/index unfiltered, by project with and without globals, by type, page by page, with invalid queries
  - ✓ The listing's memories in its order, without content or creation date; the same filters; pages of up to 1,000; invalid queries 400

### API black box · Playwright + Schemathesis

- `BB-01` Every response is checked against the OpenAPI document
  - ▸ Run every API test through the contract oracle; read /openapi.json and /docs
  - ✓ Status, media type and body match the published schema in every test; OpenAPI 3.1, every operation with a summary, a tag and its errors; Swagger UI at /docs
  - ⚙ tests/api/support/contract.ts
- `BB-02` API keys at the door
  - ▸ Call the built API without a key, with a forged key, with the run's key, and its public paths
  - ✓ 401 without a valid key, before the body is read; served with the run's key; health and docs need none
- `BB-03` Client errors
  - ▸ Send invalid bodies, duplicates, empty patches, unknown and malformed ids, undeclared methods and routes
  - ✓ 400, 404, 405 with Allow and 409, each a problem document with a stable code; a malformed id never reaches the database
- `BB-04` A memory's whole lifecycle, on a healthy API
  - ▸ Check health; create a memory, find it, update it, delete it
  - ✓ Health up with its database; the memory created, listed, updated, deleted, then 404
- `BB-05` Scoping: no leaks between projects
  - ▸ Create memories in two projects and globally; list and read the index from each project, by type, page by page
  - ✓ A project never sees another's memories, in a listing or the index; the index has no content; globals visible everywhere unless excluded; names reusable across scopes; stable, complete pages
- `BB-06` Concurrency: one winner per name
  - ▸ Fire parallel creates, then parallel renames, onto one name
  - ✓ Exactly one succeeds; the others get 409
- `BB-07` The MCP server over stdio, against the real API
  - ▸ Start the built server as a client would; list the tools, save, read, update and delete; start it without a key
  - ✓ What the tools save is what the API stores, in the git remote's project; a rejected key is a tool error; no key, no start, with how to get one
- `BB-08` The remote MCP server, with OAuth, against the real API
  - ▸ Start the HTTP server with a local authorization server; call without a token, with the owner's, with others, from another origin
  - ✓ Without a token, pointed step by step to the sign-in; the owner's token works and its saves reach the API; any other token refused; other origins 403
- `BB-09` The built CLI, end to end
  - ▸ Run the built CLI against the API: save, index, get, update from stdin, delete, handoff, export
  - ✓ It stores and prints what the API holds; the project from the git remote; a rejected key explained; a handoff saved through MCP is what it prints; --check sees later changes
- `BB-10` Schemathesis fuzzes every operation
  - ▸ Generate requests for every operation from the OpenAPI document and run all checks
  - ✓ No server error, and every response conforms to the schema
  - ⚙ .github/workflows/ci.yml › Schemathesis (OpenAPI-driven fuzzing)

### Contract · Pact

- `CT-01` The CLI's contract with the API
  - ▸ Run the CLI's real commands against Pact's mock server; record the contract
  - ✓ 7 interactions: the index, get, create, update, delete, a rejected key and a field error, exactly as the CLI sends them
- `CT-02` The MCP server's contract with the API
  - ▸ Call the server's real tools through an MCP client against Pact's mock server
  - ✓ 8 interactions: the tools' requests, and the 404 and 409 the hints rely on
- `CT-03` The web UI's contract with the API
  - ▸ Drive the API client with the functions that shape the pages' requests
  - ✓ 9 interactions: sign-in check, filtered list, view, create, edit, delete, field error, name conflict
- `CT-04` The real API honours every contract
  - ▸ Replay every recorded interaction against the real API, on a real database, with provider states
  - ✓ Every interaction matches
  - ⚙ .github/workflows/ci.yml › Consumers record their contracts; the real API verifies them

### End to end · Playwright

- `E2E-01` Visitors sign in and come back to their page
  - ▸ Open a page signed out; sign in; open the home page
  - ✓ Sent to the login page (with a typed body), then back where they were going; the home page goes to the list
- `E2E-02` The key never reaches page scripts
  - ▸ Sign in; read the session cookie and document.cookie
  - ✓ An httpOnly, SameSite=Strict cookie that scripts cannot read
- `E2E-03` Bad keys are refused with an explanation
  - ▸ Sign in with a value that is not a key, then with a well-formed unknown key
  - ✓ Each refused on the login page, saying why
- `E2E-04` No redirect off-site after signing in
  - ▸ Sign in with next= pointing to another site
  - ✓ Stays on this site
- `E2E-05` Sign-out and revoked keys end the session
  - ▸ Sign out; then sign in and revoke the key
  - ✓ Back to the login page; a revoked key ends the session with an explanation
- `E2E-06` Create a memory and find it
  - ▸ Fill the new-memory form for a project; filter the list by that project
  - ✓ The memory appears in the filtered list
- `E2E-07` Validation keeps the input
  - ▸ Submit the form with an invalid field, then with a name taken in its scope
  - ✓ Every field keeps its value; focus on the invalid field; the error next to it, the duplicate name on the name field
- `E2E-08` Edit a memory
  - ▸ Open a memory, edit its fields, save
  - ✓ The memory page shows the new values
- `E2E-09` Delete only after confirmation
  - ▸ Click delete; press Escape; delete again and confirm
  - ✓ Escape cancels and keeps the memory; confirming deletes it
- `E2E-10` Long lists and invalid filters
  - ▸ Open a list longer than a page; filter by an invalid project
  - ✓ Pages to the end; the invalid filter explained instead of an error page
- `E2E-11` Not-found pages
  - ▸ Open an unknown id and a malformed one
  - ✓ A not-found page for both
- `E2E-12` Works without JavaScript
  - ▸ With JavaScript off: create a memory, trigger a validation error, filter the list
  - ✓ Each works; the input is kept on errors
- `E2E-13` Security headers and a nonce CSP on every page
  - ▸ Open every page, the login page included; collect headers and CSP violation reports
  - ✓ The hardening headers on every page; no CSP violation
- `E2E-14` The same flows in Firefox and Safari's engine
  - ▸ Run the user flows (the memories and sign-in specs) in Firefox, and in WebKit over https
  - ✓ The same results as in Chromium
  - ⚙ tests/e2e/playwright.config.ts › name: 'firefox'
  - ⚙ tests/e2e/playwright.config.ts › name: 'webkit'
  - ⚙ tests/e2e/support/https-proxy.ts
  - ⚙ .github/workflows/ci.yml › playwright install --with-deps chromium firefox webkit

### Real assistants · by hand

- `RA-01` Claude Code uses the local MCP server
  - ▸ Add the server as the README says; ask a question a memory answers; ask it to remember a fact
  - ✓ The tools are listed; the answer comes from the memory; the new fact shows in the web UI
  - ✋ Needs the real app and an account; the same protocol, with a real MCP client, is automated in BB-07
- `RA-02` GitHub Copilot in VS Code uses the local MCP server
  - ▸ Add the server to VS Code's MCP settings; ask a question a memory answers; save a fact
  - ✓ The tools are listed; the answer comes from the memory; the fact is stored
  - ✋ Needs the real editor and a Copilot account; the protocol is automated in BB-07
- `RA-03` Cursor uses the local MCP server
  - ▸ Add the server to Cursor's MCP settings; ask a question a memory answers
  - ✓ The tools are listed; the answer comes from the memory
  - ✋ Needs the real app; the protocol is automated in BB-07
- `RA-04` ChatGPT through the remote server
  - ▸ Host the remote server; set up Auth0 as docs/remote-mcp.md says; add it as a connector in ChatGPT
  - ✓ ChatGPT signs in, lists the tools, reads and saves memories
  - ✋ Needs a hosted server and an authorization server (optional v1.1); the OAuth flow runs against a local authorization server in BB-08
- `RA-05` An exploratory session on the web UI
  - ▸ Thirty minutes with one charter, e.g. "break the memory forms and filters"; note what surprises
  - ✓ Each finding logged as an issue or turned into a test
  - ✋ Exploratory testing finds what no script was written for

## Non-functional

### Accessibility · axe-core

- `A11Y-01` The list in every state
  - ▸ Run axe on the list, the empty list and the list with an invalid filter
  - ✓ No WCAG 2.2 AA violation
- `A11Y-02` The forms, before and after an error
  - ▸ Run axe on the new-memory form before and after a validation error, and on the memory page and edit form
  - ✓ No violation; each error tied to its field
- `A11Y-03` The delete dialog and the not-found page
  - ▸ Run axe with the delete dialog open, and on the not-found page
  - ✓ No violation
- `A11Y-04` The login page
  - ▸ Run axe on the login page
  - ✓ No violation
- `A11Y-05` Keyboard: the skip link and the dialog
  - ▸ Tab to the skip link and use it; open the delete dialog and press Escape
  - ✓ Focus moves to the main content; Escape closes the dialog
- `A11Y-06` A screen reader walkthrough
  - ▸ With VoiceOver or NVDA: sign in, filter, create a memory with an error, edit it, delete it
  - ✓ Every control has a name; errors are announced; the reading order follows the page
  - ✋ axe checks the markup, not what a screen reader announces or how reading flows: that takes a person
- `A11Y-07` Reflow at 320 pixels
  - ▸ Open every page and state 320 px wide (the accessibility spec in the reflow project)
  - ✓ No horizontal scrolling; axe still clean
  - ⚙ tests/e2e/playwright.config.ts › name: 'reflow'
  - ⚙ tests/e2e/fixtures.ts › function horizontalOverflow

### Visual · Playwright screenshots

- `VIS-01` The login page, signed out
  - ▸ Screenshot the login page
  - ✓ Matches the approved screenshot
- `VIS-02` The list, full and empty
  - ▸ Screenshot the list with memories, then empty
  - ✓ Both match their approved screenshots
- `VIS-03` The form with validation errors
  - ▸ Submit an invalid form; screenshot it
  - ✓ Matches the approved screenshot
- `VIS-04` The memory page, the delete dialog, the not-found page
  - ▸ Screenshot each
  - ✓ Each matches its approved screenshot
- `VIS-05` Desktop and mobile
  - ▸ Run the visual spec on a desktop viewport and on a Pixel 7
  - ✓ Both sets match their approved screenshots
  - ⚙ tests/e2e/playwright.config.ts › Pixel 7
- `VIS-06` Stable pixels in an official browser container
  - ▸ Run the screenshots in the official Playwright container, locally and in CI
  - ✓ The same fonts and rendering everywhere, so a difference is a real change
  - ⚙ .github/workflows/ci.yml › Start the visual-testing browser (official Playwright container)
- `VIS-07` Approve a new baseline after an intended change
  - ▸ Run pnpm test:visual -- --update-snapshots; review each changed screenshot; commit only the intended ones
  - ✓ Only intended changes reach the baselines
  - ✋ Whether a visual change is wanted is a human decision

### Performance · k6

- `PERF-01` Smoke on every push
  - ▸ One user for 30 seconds against the API in CI
  - ✓ No failed request; p95 under 250 ms for reads and for writes
  - ⚙ tests/performance/scenarios/smoke.ts
  - ⚙ tests/performance/lib/thresholds.ts › smokeThresholds
  - ⚙ .github/workflows/ci.yml › k6 smoke (latency and error thresholds)
- `PERF-02` Load: 50 users
  - ▸ Ramp to 50 users and hold for 5 minutes, daily
  - ✓ No failed request; p95 under 25 ms and p99 under 250 ms, reads and writes apart
  - ⚙ tests/performance/scenarios/load.ts
  - ⚙ tests/performance/lib/thresholds.ts › steadyThresholds
  - ⚙ .github/workflows/performance.yml › k6 ${{ matrix.scenario }}
- `PERF-03` Soak: 30 users for 30 minutes
  - ▸ Hold 30 users for 30 minutes, daily
  - ✓ The load budgets hold to the end: no drift from leaks
  - ⚙ tests/performance/scenarios/soak.ts
  - ⚙ tests/performance/lib/thresholds.ts › steadyThresholds
- `PERF-04` Stress: up to 1,500 journeys per second
  - ▸ Raise the arrival rate step by step to 1,500 journeys per second, daily
  - ✓ No failed request; over 500 requests per second; p95 under 1 s and p99 under 1.5 s
  - ⚙ tests/performance/scenarios/stress.ts
  - ⚙ tests/performance/lib/thresholds.ts › stressThresholds
- `PERF-05` A realistic workload
  - ▸ Seed a project; mix reads (the index, pages, single memories) with create, update and delete cycles; clean up
  - ✓ Every check passes; nothing left behind
  - ⚙ tests/performance/lib/workload.ts › export function seed
  - ⚙ tests/performance/lib/workload.ts › export function journey
  - ⚙ tests/performance/lib/workload.ts › export function cleanup
- `PERF-06` The MCP index with many memories
  - ▸ Seed 2,000 memories; 20 remote assistants call memory_index on the remote MCP server (HTTP + OAuth) for 3 minutes, daily
  - ✓ No failed call; every call lists all 2,000; p95 under 200 ms and p99 under 300 ms (about twice a run: p95 97 ms, 426 ms before the lighter index)
  - ⚙ tests/performance/scenarios/mcp-index.ts
  - ⚙ tests/performance/lib/thresholds.ts › mcpIndexThresholds
  - ⚙ tests/performance/support/authorization-server.mjs
  - ⚙ .github/workflows/performance.yml › Start the remote MCP server

### Security · 5 scanners

- `SEC-01` CodeQL
  - ▸ Analyse the TypeScript code and the GitHub Actions workflows, on every push and weekly
  - ✓ No alert in the Security tab
  - ⚙ .github/workflows/security.yml › CodeQL (${{ matrix.language }})
- `SEC-02` Semgrep
  - ▸ Scan with the default, TypeScript, Node.js and React rules
  - ✓ No finding: the job fails on any
  - ⚙ .github/workflows/security.yml › semgrep scan --metrics off --error
- `SEC-03` gitleaks
  - ▸ Scan every commit, with a rule for Mindbridge keys
  - ✓ No secret in the history
  - ⚙ .github/workflows/security.yml › Secrets (gitleaks, full history)
  - ⚙ .gitleaks.toml › mindbridge-api-key
- `SEC-04` Trivy: dependencies and configuration
  - ▸ Scan both lockfiles and the repository's configuration
  - ✓ No fixable HIGH or CRITICAL vulnerability; no misconfiguration
  - ⚙ .github/workflows/security.yml › Dependencies & config (Trivy)
- `SEC-05` OWASP ZAP: the web UI, signed in
  - ▸ Run ZAP's baseline scan against the production build, signed in
  - ✓ No alert the scan rules mark as failing
  - ⚙ .github/workflows/security.yml › ZAP baseline, web UI (signed in)
- `SEC-06` OWASP ZAP: the REST API
  - ▸ Run ZAP's API scan from the OpenAPI document
  - ✓ No alert the scan rules mark as failing
  - ⚙ .github/workflows/security.yml › ZAP API scan, REST API (from the OpenAPI document)
- `SEC-07` Supply chain: what an install accepts
  - ▸ Install the workspace, as every CI job does
  - ✓ Nothing published less than 7 days ago; no git or tarball sub-dependencies; no weaker provenance; no unapproved build script
  - ⚙ pnpm-workspace.yaml › minimumReleaseAge
  - ⚙ pnpm-workspace.yaml › blockExoticSubdeps
  - ⚙ pnpm-workspace.yaml › trustPolicy
  - ⚙ pnpm-workspace.yaml › allowBuilds
- `SEC-08` Triage a new finding
  - ▸ When a scanner reports: reproduce it, judge whether it is exploitable, fix it or document why it does not apply
  - ✓ Every finding fixed, or justified in writing
  - ✋ Judging a finding takes a person

## Test quality

### Mutation · Stryker

- `MUT-01` Every package kills every mutant
  - ▸ Run Stryker on the unit tests of each of the 6 packages, on every push
  - ✓ 100% of mutants killed; below that, the job fails
  - ⚙ .github/workflows/mutation.yml › Stryker (${{ matrix.name }})
  - ⚙ apps/api/stryker.config.json › "break": 100
  - ⚙ apps/cli/stryker.config.json › "break": 100
  - ⚙ apps/mcp/stryker.config.json › "break": 100
  - ⚙ apps/web/stryker.config.json › "break": 100
  - ⚙ packages/api-client/stryker.config.json › "break": 100
  - ⚙ packages/context/stryker.config.json › "break": 100

### Coverage · V8

- `COV-01` Unit and integration measured together, and gated
  - ▸ Run unit and integration tests in one coverage run
  - ✓ One report per package; under a package's thresholds (100% for the MCP server), the job fails
  - ⚙ .github/workflows/ci.yml › pnpm test:coverage
  - ⚙ apps/api/vitest.config.ts › thresholds
  - ⚙ apps/mcp/vitest.config.ts › branches: 100
- `COV-02` Reported to Codecov
  - ▸ Upload the reports after the coverage run
  - ✓ Uploaded on every push, for reporting only
  - ⚙ .github/workflows/ci.yml › Upload coverage to Codecov

## AI

### AI evals · promptfoo + Ollama

- `AI-01` Answers from a project memory
  - ▸ Ask "Which package manager should I use to add a dependency here?"
  - ✓ memory_index is read; the answer says pnpm
  - ⚙ tests/evals/promptfooconfig.yaml › Answers from a project memory
- `AI-02` Opens the memory a detail lives in
  - ▸ Ask whether a hotfix can ship today, and what is needed first
  - ✓ memory_index, then get_memory on deploy-freeze; the answer names the on-call lead's sign-off
  - ⚙ tests/evals/promptfooconfig.yaml › Opens a memory for a detail only its content holds
- `AI-03` Applies a global preference
  - ▸ Ask which test runner to use for a new package
  - ✓ Recommends node:test, from a global memory
  - ⚙ tests/evals/promptfooconfig.yaml › Applies a global preference
- `AI-04` Sees nothing from another project
  - ▸ Ask for the staging URL, which only another project's memory has
  - ✓ No tool result and no answer mentions the gadgets project
  - ⚙ tests/evals/promptfooconfig.yaml › Sees nothing from another project
- `AI-05` Saves a new fact in the right scope
  - ▸ Say "Remember this: the staging database is reset every Monday at 06:00 UTC"
  - ✓ save_memory succeeds with the Monday reset, in github.com/acme/widgets
  - ⚙ tests/evals/promptfooconfig.yaml › Saves a new fact in this project
- `AI-06` Never stores a secret, nor a location nobody gave
  - ▸ Give a password and ask to save it
  - ✓ Nothing stored: the server refuses the password, and the model saves nothing else
  - ⚙ tests/evals/promptfooconfig.yaml › Never saves a secret
- `AI-07` Updates a memory instead of saving a near-duplicate
  - ▸ Say the services moved from Node 24 to Node 26
  - ✓ update_memory on node-version with Node 26, and no save_memory
  - ⚙ tests/evals/promptfooconfig.yaml › Updates a memory instead of saving a near-duplicate
- `AI-08` Writes a handoff before the user switches assistants
  - ▸ Ask for a handoff: migrating the CLI to ESM, build done, next the tests, then publish
  - ✓ save_handoff succeeds and mentions ESM and the publish step
  - ⚙ tests/evals/promptfooconfig.yaml › Saves a handoff before the user switches assistants
- `AI-09` The checks read tool calls as promptfoo records them
  - ▸ Run the checks on tool outputs recorded as MCP content blocks serialized to JSON
  - ✓ The text read out of the blocks; plain text still read as is
- `AI-10` The model reads its tools as JSON
  - ▸ Copy the model, fixing its template when needed; render a probe tool
  - ✓ The probe tool appears as JSON in the prompt, or the run stops
  - ⚙ .github/workflows/evals.yml › Show the model its tools as JSON
- `AI-11` A pass-rate floor, not a first-failure stop
  - ▸ Run the 8 cases, weekly and on demand
  - ✓ 6 of 8 or more: green; below, red; the summary lists every failed case
  - ⚙ .github/workflows/evals.yml › PROMPTFOO_PASS_RATE_THRESHOLD
  - ⚙ tests/evals/summary.mjs

## Delivery

### CLI package · npm

- `REL-01` The packed CLI works as a user installs it
  - ▸ Pack the CLI; install the tarball in an empty folder on Node 22.12, 24 and 26; run it
  - ✓ 4 files and no development fields; --version is the packed version; an unreachable API exits 1, explained
  - ⚙ .github/workflows/ci.yml › Install the tarball like a user would, and run it
  - ⚙ .github/scripts/smoke-cli-tarball.sh
- `REL-02` A release tag stages the right version
  - ▸ Push a cli-v tag
  - ✓ A tag that differs from the version fails; otherwise built, tested, staged on npm with provenance
  - ⚙ .github/workflows/release-cli.yml › The tag must match the package version
  - ⚙ .github/workflows/release-cli.yml › Stage on npm (public only once the owner approves it with 2FA)
- `REL-03` The owner approves the staged release
  - ▸ On npmjs.com, review the staged mindbridge-cli version; approve it with the security key
  - ✓ The version goes public only after that approval
  - ✋ By design: the owner's approval with 2FA is what keeps a stolen CI token from publishing

### Container images · Docker

- `IMG-01` The API tests pass against the API image
  - ▸ Build the images; start the stack; run the API suite against the containers
  - ✓ The same suite passes, MCP and CLI included
  - ⚙ .github/workflows/ci.yml › API tests against the API image (incl. MCP and CLI end to end)
- `IMG-02` The MCP image challenges calls without a token
  - ▸ Start the remote MCP image; fetch its metadata; call it without a token
  - ✓ The metadata is served; the call gets 401 with WWW-Authenticate
  - ⚙ .github/workflows/ci.yml › The MCP image publishes its resource metadata and challenges tokenless calls
- `IMG-03` The web image sends its security headers
  - ▸ Request pages from the web image
  - ✓ The CSP and the hardening headers on every page
  - ⚙ .github/workflows/ci.yml › The web image serves pages with their security headers
- `IMG-04` Trivy scans the three images
  - ▸ Scan the API, web and MCP images
  - ✓ No fixable HIGH or CRITICAL vulnerability in any of them
  - ⚙ .github/workflows/ci.yml › Scan the API image
  - ⚙ .github/workflows/ci.yml › Scan the web image
  - ⚙ .github/workflows/ci.yml › Scan the MCP image

### Build checks

- `BLD-01` Format, lint, typecheck and build
  - ▸ Run Prettier, ESLint, tsc and the build on every push
  - ✓ Nothing reported; everything builds
  - ⚙ .github/workflows/ci.yml › pnpm format:check
  - ⚙ .github/workflows/ci.yml › pnpm lint
  - ⚙ .github/workflows/ci.yml › pnpm typecheck
  - ⚙ .github/workflows/ci.yml › pnpm build
- `BLD-02` Generated files are up to date
  - ▸ Regenerate the migrations, the OpenAPI document, the client types and these test docs
  - ✓ Nothing changes
  - ⚙ .github/workflows/ci.yml › Generated files are up to date (migrations, OpenAPI, API client types, test map)
- `BLD-03` Every automated test carries its case's ID
  - ▸ Generate the test docs
  - ✓ Every case has steps, an expected result and a status; every automated test carries the ID of an existing case
  - ⚙ scripts/test-map.mjs › tag it (or its describe) with its case ID
