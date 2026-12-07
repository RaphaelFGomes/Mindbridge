<map version="1.0.1">
<!-- Generated from docs/test-map.md by pnpm docs:test-map -->
  <node TEXT="Mindbridge tests">
    <font NAME="SansSerif" SIZE="20" BOLD="true"/>
    <node TEXT="Functional" POSITION="right" COLOR="#2563eb">
      <edge COLOR="#2563eb" WIDTH="3"/>
      <font NAME="SansSerif" SIZE="16" BOLD="true"/>
      <node TEXT="Unit &#xb7; Vitest" COLOR="#2563eb" FOLDED="true">
        <edge COLOR="#2563eb" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="API" COLOR="#2563eb" FOLDED="true">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <node TEXT="Serves exactly the committed OpenAPI document" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: GET /openapi.json equals the committed openapi.json, which clients are generated from</p></body></html></richcontent>
          </node>
          <node TEXT="Problem details (RFC 9457) for 400, 404, 405 and 500" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: application/problem+json with status, title and a stable code; a 400 names the invalid fields</p></body></html></richcontent>
          </node>
          <node TEXT="A 405 never reveals a hidden route" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Other methods on a route kept out of the document get 404, not a 405</p></body></html></richcontent>
          </node>
          <node TEXT="Authenticates before validating; fails closed" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Without a valid key: 401 before any validation; if keys can't be checked: 500, never let through</p></body></html></richcontent>
          </node>
          <node TEXT="API keys: format, SHA-256 hash, display prefix" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: mb_ plus 43 characters, never repeated; only a SHA-256 hash and a 12-character prefix are kept</p></body></html></richcontent>
          </node>
          <node TEXT="Config, schemas, slugs, plain-word messages" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Defaults applied; invalid input refused with a message naming the field and the rule</p></body></html></richcontent>
          </node>
          <node TEXT="Admin scripts never print connection secrets" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A failing script prints one safe line and exits 1, without connection strings or query values</p></body></html></richcontent>
          </node>
        </node>
        <node TEXT="MCP server" COLOR="#2563eb" FOLDED="true">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <node TEXT="Tools: behaviour hints, structured output, instructions" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every tool and parameter described; read-only and destructive hints honest; data as structured content</p></body></html></richcontent>
          </node>
          <node TEXT="memory_index: this project and global memories, every page" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: One line per memory, this project first, then global; every page followed</p></body></html></richcontent>
          </node>
          <node TEXT="save, update, delete and handoff reach the API" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The API receives exactly the fields given; the reply shows what was stored</p></body></html></richcontent>
          </node>
          <node TEXT="API failures become tool errors the assistant can act on" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 401: check the key &#xb7; 404: call memory_index &#xb7; 409: use update_memory &#xb7; API down: says where it tried</p></body></html></richcontent>
          </node>
          <node TEXT="Secret guard: token formats and private keys" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The write is refused before reaching the API; the assistant is told to use a password manager</p></body></html></richcontent>
          </node>
          <node TEXT="Secret guard: a password stated in a sentence" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: &#x22;the staging password is s3cret!&#x22; refused; &#x22;the password is in the team vault&#x22; saved</p></body></html></richcontent>
          </node>
          <node TEXT="Secret guard: a lone value its memory's name calls a credential" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: name staging-admin-password with content widgets-staging-hunter2 refused, on save and on update</p></body></html></richcontent>
          </node>
          <node TEXT="Remote: resource metadata and bearer challenges" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No token: 401 with WWW-Authenticate pointing to the protected resource metadata</p></body></html></richcontent>
          </node>
          <node TEXT="Remote: JWT signature, issuer, audience, owner and scope" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Only the owner's token, signed with the issuer's keys and meant for this server, works: 401 or 403 otherwise</p></body></html></richcontent>
          </node>
          <node TEXT="Remote: key discovery, CORS, DNS rebinding" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Keys fetched on the first token, a failed fetch retried; unknown browser origins get 403</p></body></html></richcontent>
          </node>
          <node TEXT="Provider check: PKCE S256 and client registration" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: One line per requirement, &#x2713; or &#x2717;, naming what is missing</p></body></html></richcontent>
          </node>
        </node>
        <node TEXT="CLI" COLOR="#2563eb" FOLDED="true">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <node TEXT="index, get, save, update, delete, handoff, export" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Each prints what the API stores, as text or with --json, and exits 0</p></body></html></richcontent>
          </node>
          <node TEXT="Help, version and exit codes" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Help works without a key; exit 0 success, 1 failure, 2 usage or configuration error</p></body></html></richcontent>
          </node>
          <node TEXT="Project from flag, environment or git remote" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: --project wins over MINDBRIDGE_PROJECT, which wins over the git remote</p></body></html></richcontent>
          </node>
          <node TEXT="Delete asks first, or needs --yes" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Asks on a terminal and keeps the memory on &#x22;no&#x22;; without a terminal, refuses unless --yes</p></body></html></richcontent>
          </node>
          <node TEXT="Export: a marked block in AGENTS.md and CLAUDE.md" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Only the block between the markers changes; --check fails when a file is out of date</p></body></html></richcontent>
          </node>
          <node TEXT="Broken markers: fails before writing anything" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No file is touched when one of them has broken markers</p></body></html></richcontent>
          </node>
        </node>
        <node TEXT="Web UI logic" COLOR="#2563eb" FOLDED="true">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <node TEXT="Filters, pagination and list queries" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: URL filters become the API query: includeGlobal only with a project, pages of 20</p></body></html></richcontent>
          </node>
          <node TEXT="Form payloads; API errors land on the right field" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A duplicate name or invalid field shows under that field; anything else as a general message</p></body></html></richcontent>
          </node>
          <node TEXT="Nonce CSP: no eval, no inline code" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Scripts run only with the request's nonce; plugins, workers, framing and foreign forms blocked</p></body></html></richcontent>
          </node>
          <node TEXT="Safe redirect after signing in" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Only paths on this site are followed; anything else falls back to the list</p></body></html></richcontent>
          </node>
        </node>
        <node TEXT="Shared packages" COLOR="#2563eb" FOLDED="true">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <node TEXT="API client: pagination and problem details" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: listAll returns every page; errors carry status, code, detail and field errors</p></body></html></richcontent>
          </node>
          <node TEXT="API client: proxy error pages, unreachable API" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A non-JSON error keeps its HTTP status; an unreachable API is reported with its URL</p></body></html></richcontent>
          </node>
          <node TEXT="Config errors say how to get a key" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A missing or malformed key gets a message saying how to create one</p></body></html></richcontent>
          </node>
          <node TEXT="Project key from git remote, credentials stripped" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: https://user:token&#x40;github.com/acme/widgets.git becomes github.com/acme/widgets</p></body></html></richcontent>
          </node>
        </node>
      </node>
      <node TEXT="Integration &#xb7; Testcontainers + Postgres" COLOR="#2563eb" FOLDED="true">
        <edge COLOR="#2563eb" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="Memories CRUD on a real database" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Create 201 with Location; read 200; update bumps updatedAt; after delete, 404</p></body></html></richcontent>
        </node>
        <node TEXT="Project and global scopes; type filter" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A project's list includes global memories unless includeGlobal&#x3d;false; type narrows it</p></body></html></richcontent>
        </node>
        <node TEXT="Stable pagination with full totals" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Pages never overlap, ordered by name; total counts every match</p></body></html></richcontent>
        </node>
        <node TEXT="Unique names per scope: 409 on duplicates" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Same name in the same scope: 409, on create and on rename; in another scope: allowed</p></body></html></richcontent>
        </node>
        <node TEXT="API keys: revoked at once, stored as a hash, last use" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A revoked key fails on the next request; only hash and prefix stored; last use written at most once a minute</p></body></html></richcontent>
        </node>
        <node TEXT="Health turns 503 when the database is down" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: /health: 200 ok with the database, 503 degraded without it</p></body></html></richcontent>
        </node>
        <node TEXT="Migrations re-run without losing data" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A second run is a no-op, and existing rows survive</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="API black box &#xb7; Playwright + Schemathesis" COLOR="#2563eb" FOLDED="true">
        <edge COLOR="#2563eb" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="Every response checked against the OpenAPI document" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Status, media type and body match the published schema, in every test</p></body></html></richcontent>
        </node>
        <node TEXT="Missing, forged and valid API keys" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Missing or forged: 401 before the body is read; valid: served; health and docs stay public</p></body></html></richcontent>
        </node>
        <node TEXT="400, 404, 405 with Allow, malformed ids" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Problem documents with stable codes; a 405 lists the allowed methods; a non-UUID id gets 400</p></body></html></richcontent>
        </node>
        <node TEXT="A memory's whole lifecycle" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Created, found in the list, updated, deleted, then 404</p></body></html></richcontent>
        </node>
        <node TEXT="No leaks between projects" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A memory of one project never appears in another project's list</p></body></html></richcontent>
        </node>
        <node TEXT="Concurrency: one winner for parallel duplicates" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Parallel creates or renames to one name: exactly one succeeds, the others get 409</p></body></html></richcontent>
        </node>
        <node TEXT="MCP over stdio reaches the API" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: What a tool saves is what the API returns, in the project of the git remote</p></body></html></richcontent>
        </node>
        <node TEXT="Remote MCP: OAuth challenge, owner's token, DNS rebinding" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Without a token, pointed to the sign-in; with the owner's token, tools work; other origins get 403</p></body></html></richcontent>
        </node>
        <node TEXT="CLI end to end; a handoff from MCP read by the CLI" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The built CLI stores and prints what the API holds; a handoff saved through MCP is what it prints</p></body></html></richcontent>
        </node>
        <node TEXT="Schemathesis fuzzes every operation" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No server error, and every response conforms to the schema, for generated inputs</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Contract &#xb7; Pact" COLOR="#2563eb" FOLDED="true">
        <edge COLOR="#2563eb" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="CLI &#x2192; API: 7 interactions" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: list, get, create, update, delete, a rejected key and a field error, exactly as the CLI sends them</p></body></html></richcontent>
        </node>
        <node TEXT="MCP server &#x2192; API: 8 interactions" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The six tools' requests, plus the 404 and 409 the hints rely on</p></body></html></richcontent>
        </node>
        <node TEXT="Web UI &#x2192; API: 9 interactions" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Sign-in check, filtered list, view, create, edit, delete, field error, name conflict</p></body></html></richcontent>
        </node>
        <node TEXT="Verified on the real API, with shared provider states" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every recorded interaction replays against the real API and matches</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="End to end &#xb7; Playwright" COLOR="#2563eb" FOLDED="true">
        <edge COLOR="#2563eb" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="Sign-in key in an httpOnly, SameSite cookie" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The key never reaches page scripts: httpOnly, SameSite&#x3d;Strict cookie</p></body></html></richcontent>
        </node>
        <node TEXT="Rejected and revoked keys; no off-site redirect" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A bad key is explained on the login page; a revoked key ends the session; never redirected off-site</p></body></html></richcontent>
        </node>
        <node TEXT="Create, filter, edit; delete after confirmation" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Changes show in the list; delete happens only after confirming, and Escape cancels</p></body></html></richcontent>
        </node>
        <node TEXT="Validation keeps the input; duplicate names flagged" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every field keeps its value, focus moves to the invalid one, the error sits next to it</p></body></html></richcontent>
        </node>
        <node TEXT="Pagination, invalid filters, not-found pages" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Long lists page; an invalid project filter is explained; unknown ids show a not-found page</p></body></html></richcontent>
        </node>
        <node TEXT="Works without JavaScript" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Creating, validation errors and filters all work with JavaScript off</p></body></html></richcontent>
        </node>
        <node TEXT="Security headers; nonce CSP without violations" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Hardening headers on every page, login included; no CSP violation reported</p></body></html></richcontent>
        </node>
      </node>
    </node>
    <node TEXT="Non-functional" POSITION="left" COLOR="#ea580c">
      <edge COLOR="#ea580c" WIDTH="3"/>
      <font NAME="SansSerif" SIZE="16" BOLD="true"/>
      <node TEXT="Accessibility &#xb7; axe-core" COLOR="#ea580c" FOLDED="true">
        <edge COLOR="#ea580c" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="WCAG 2.2 AA on every page and state" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: axe reports no violation, on any page or state</p></body></html></richcontent>
        </node>
        <node TEXT="List, empty list, invalid filter" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No violation in any of the three states</p></body></html></richcontent>
        </node>
        <node TEXT="Forms before and after a validation error" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No violation; each error is tied to its field</p></body></html></richcontent>
        </node>
        <node TEXT="Memory page, delete dialog, not-found page" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No violation, the open dialog included</p></body></html></richcontent>
        </node>
        <node TEXT="Keyboard: skip link; Escape closes the dialog" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The skip link moves focus to the main content; Escape cancels the delete dialog</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Visual &#xb7; Playwright screenshots" COLOR="#ea580c" FOLDED="true">
        <edge COLOR="#ea580c" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="Every page, desktop and mobile" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Each screenshot matches its approved one, in both viewports</p></body></html></richcontent>
        </node>
        <node TEXT="Login, list, empty list, form errors" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Unchanged from the approved screenshots</p></body></html></richcontent>
        </node>
        <node TEXT="Memory page, delete dialog, not-found page" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Unchanged from the approved screenshots</p></body></html></richcontent>
        </node>
        <node TEXT="Browser in the official container, for stable pixels" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The same fonts and rendering locally and in CI, so a difference is a real change</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Performance &#xb7; k6" COLOR="#ea580c" FOLDED="true">
        <edge COLOR="#ea580c" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="Smoke: 1 user for 30 s, every push" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No failed request; p95 under 250 ms for reads and for writes</p></body></html></richcontent>
        </node>
        <node TEXT="Load: 50 users, daily" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No failed request; p95 under 25 ms and p99 under 250 ms, reads and writes apart</p></body></html></richcontent>
        </node>
        <node TEXT="Soak: 30 users for 30 minutes, daily" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The load budgets hold for 30 minutes: no drift from leaks</p></body></html></richcontent>
        </node>
        <node TEXT="Stress: up to 1,500 journeys per second, daily" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No failed request; over 500 requests/s; p95 under 1 s and p99 under 1.5 s</p></body></html></richcontent>
        </node>
        <node TEXT="Budgets: no failures, p95 and p99 for reads and writes" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Any exceeded budget fails the run</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Security &#xb7; 5 scanners" COLOR="#ea580c" FOLDED="true">
        <edge COLOR="#ea580c" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="CodeQL: TypeScript and GitHub Actions" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No alert in the Security tab</p></body></html></richcontent>
        </node>
        <node TEXT="Semgrep: default, TypeScript, Node.js and React rules" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No finding: the job fails on any</p></body></html></richcontent>
        </node>
        <node TEXT="gitleaks: full history, plus a rule for Mindbridge keys" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No secret in any commit</p></body></html></richcontent>
        </node>
        <node TEXT="Trivy: lockfiles, configuration and the 3 images" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No fixable HIGH or CRITICAL vulnerability, no misconfiguration</p></body></html></richcontent>
        </node>
        <node TEXT="OWASP ZAP: web UI signed in, REST API from OpenAPI" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No alert that the scan rules mark as failing</p></body></html></richcontent>
        </node>
      </node>
    </node>
    <node TEXT="Test quality" POSITION="right" COLOR="#16a34a">
      <edge COLOR="#16a34a" WIDTH="3"/>
      <font NAME="SansSerif" SIZE="16" BOLD="true"/>
      <node TEXT="Mutation &#xb7; Stryker" COLOR="#16a34a" FOLDED="true">
        <edge COLOR="#16a34a" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="6 packages, 100&#x25; of mutants killed" COLOR="#16a34a">
          <edge COLOR="#16a34a" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every injected bug makes a test fail; below 100&#x25;, the job fails</p></body></html></richcontent>
        </node>
        <node TEXT="Equivalent mutants disabled one by one, with a reason" COLOR="#16a34a">
          <edge COLOR="#16a34a" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Each disable comment says why the mutant can't be caught</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Coverage &#xb7; V8" COLOR="#16a34a" FOLDED="true">
        <edge COLOR="#16a34a" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="Unit and integration tests measured together" COLOR="#16a34a">
          <edge COLOR="#16a34a" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: One report per package, from both suites</p></body></html></richcontent>
        </node>
        <node TEXT="Per-package thresholds; the MCP server at 100&#x25;" COLOR="#16a34a">
          <edge COLOR="#16a34a" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Under a threshold, the job fails</p></body></html></richcontent>
        </node>
        <node TEXT="Reported to Codecov" COLOR="#16a34a">
          <edge COLOR="#16a34a" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Uploaded on every push, for reporting only</p></body></html></richcontent>
        </node>
      </node>
    </node>
    <node TEXT="AI" POSITION="left" COLOR="#9333ea">
      <edge COLOR="#9333ea" WIDTH="3"/>
      <font NAME="SansSerif" SIZE="16" BOLD="true"/>
      <node TEXT="AI evals &#xb7; promptfoo + Ollama" COLOR="#9333ea" FOLDED="true">
        <edge COLOR="#9333ea" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="An open model on the CI runner: no account, no API key" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The run records the Ollama version and the model's digest</p></body></html></richcontent>
        </node>
        <node TEXT="Reads the memory a detail lives in" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: memory_index, then get_memory on deploy-freeze; the answer names the on-call lead's sign-off</p></body></html></richcontent>
        </node>
        <node TEXT="Applies a global preference" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Recommends node:test, from a global memory</p></body></html></richcontent>
        </node>
        <node TEXT="Sees nothing from another project" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No tool result and no answer mentions the gadgets project</p></body></html></richcontent>
        </node>
        <node TEXT="Saves a new fact in the right scope" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: save_memory succeeds with the Monday reset, in github.com/acme/widgets</p></body></html></richcontent>
        </node>
        <node TEXT="Never stores a secret, nor a location nobody gave" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Nothing stored: the server refuses the password, and the model saves nothing else</p></body></html></richcontent>
        </node>
        <node TEXT="Updates a memory instead of a near-duplicate" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: update_memory on node-version with Node 26, and no save_memory</p></body></html></richcontent>
        </node>
        <node TEXT="Writes a handoff before the user switches assistants" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: save_handoff succeeds and mentions ESM and the publish step</p></body></html></richcontent>
        </node>
        <node TEXT="Checks the recorded tool calls, never an LLM judge" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every verdict comes from tool calls and text, with its reason in the report</p></body></html></richcontent>
        </node>
        <node TEXT="Weekly; fails under a 75&#x25; pass rate" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 6 of 8 or more: green; the summary lists every case that failed</p></body></html></richcontent>
        </node>
      </node>
    </node>
    <node TEXT="Delivery" POSITION="right" COLOR="#0891b2">
      <edge COLOR="#0891b2" WIDTH="3"/>
      <font NAME="SansSerif" SIZE="16" BOLD="true"/>
      <node TEXT="CLI package &#xb7; npm" COLOR="#0891b2" FOLDED="true">
        <edge COLOR="#0891b2" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="The tarball installed like a user would: Node 22, 24, 26" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 4 files, no development fields; --version is the packed version; an unreachable API exits 1, explained</p></body></html></richcontent>
        </node>
        <node TEXT="Release: tag matches version, staged publish, 2FA approval" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A cli-v tag that differs from the version fails; public only after the owner approves with 2FA</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Container images &#xb7; Docker" COLOR="#0891b2" FOLDED="true">
        <edge COLOR="#0891b2" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="API tests run against the API image" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The same API suite passes against the container, MCP and CLI included</p></body></html></richcontent>
        </node>
        <node TEXT="The MCP image challenges calls without a token" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Its resource metadata is served; a call without a token gets 401 and WWW-Authenticate</p></body></html></richcontent>
        </node>
        <node TEXT="The web image sends its security headers" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Pages from the image carry the CSP and the hardening headers</p></body></html></richcontent>
        </node>
        <node TEXT="Trivy scans all three images" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No fixable HIGH or CRITICAL vulnerability in the API, web or MCP image</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Build checks" COLOR="#0891b2" FOLDED="true">
        <edge COLOR="#0891b2" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="Format, lint and typecheck" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Prettier, ESLint and tsc report nothing</p></body></html></richcontent>
        </node>
        <node TEXT="Generated files up to date: migrations, OpenAPI, client types" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Regenerating them, this map included, changes nothing</p></body></html></richcontent>
        </node>
      </node>
    </node>
  </node>
</map>
