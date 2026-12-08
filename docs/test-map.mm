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
          <node TEXT="U-API-01 &#x2699; The OpenAPI document is the published contract" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Served exactly as committed; OpenAPI 3.1; every 4xx documented with its media type; the bearer scheme and a 401 on every /v1 operation; 405-only routes left out</p><p>Steps: Build the app without a database / Request /openapi.json and compare it with the committed openapi.json</p><p>Automated by: apps/api/src/app.test.ts &#x203a; serves exactly the committed OpenAPI document (the contract clients are generated from) ; apps/api/src/app.test.ts &#x203a; serves an OpenAPI 3.1 document describing the public routes ; apps/api/src/app.test.ts &#x203a; documents every 4xx response with its real media type ; apps/api/src/app.test.ts &#x203a; keeps 405 routes out of the OpenAPI document ; apps/api/src/app.test.ts &#x203a; documents the bearer scheme, and a 401, on every /v1 operation</p></body></html></richcontent>
          </node>
          <node TEXT="U-API-02 &#x2699; Errors are problem details (RFC 9457)" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: application/problem+json with status, title and a stable code; a 400 names each invalid field at its path</p><p>Steps: Request an unknown route, send malformed JSON, invalid fields and unknown body fields</p><p>Automated by: apps/api/src/app.test.ts &#x203a; answers unknown routes with a 404 problem ; apps/api/src/app.test.ts &#x203a; reports field-level validation errors as a 400 problem ; apps/api/src/app.test.ts &#x203a; rejects malformed JSON with a 400 problem ; apps/api/src/app.test.ts &#x203a; reports unknown body fields at the body itself ; apps/api/src/errors.test.ts &#x203a; problem (3 tests) ; apps/api/src/errors.test.ts &#x203a; HttpProblem factories (1 tests) ; apps/api/src/errors.test.ts &#x203a; problem titles (1 tests) ; apps/api/src/errors.test.ts &#x203a; toProblem (4 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-API-03 &#x2699; Undeclared methods get 405 with Allow; hidden routes get 404" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A 405 problem with an Allow header, before the body is read; the hidden route answers 404, not 405</p><p>Steps: Call a declared route with another method, with and without a body / Call a route kept out of the document with another method</p><p>Automated by: apps/api/src/app.test.ts &#x203a; does not advertise hidden routes through 405 answers ; apps/api/src/app.test.ts &#x203a; explains a 405 as a problem document ; apps/api/src/app.test.ts &#x203a; answers &#x25;s &#x25;s with 405 and Allow: &#x25;s ; apps/api/src/app.test.ts &#x203a; answers 405 before looking at the body (&#x25;s)</p></body></html></richcontent>
          </node>
          <node TEXT="U-API-04 &#x2699; Authenticates before validating, and fails closed" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 401 with WWW-Authenticate before any validation; health and docs stay public; when keys can't be checked, 500, never let through</p><p>Steps: Call /v1 routes without a key, with a forged key and with invalid input / Make the key store fail</p><p>Automated by: apps/api/src/app.test.ts &#x203a; API key authentication (5 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-API-05 &#x2699; Database failures stay hidden from clients" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A generic 500 problem for the client, the details only in the operators' log; unique violations and connection failures recognized</p><p>Steps: Make the database fail during a request</p><p>Automated by: apps/api/src/app.test.ts &#x203a; hides database failures behind a generic 500 problem ; apps/api/src/app.test.ts &#x203a; logs unexpected failures for operators, and only those ; apps/api/src/db/errors.test.ts &#x203a; isUniqueViolation (3 tests) ; apps/api/src/db/errors.test.ts &#x203a; isConnectionFailure (3 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-API-06 &#x2699; Hardening headers, with Swagger UI still working" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Hardening headers on every response; Swagger UI keeps its own caching and CSP, so /docs works</p><p>Steps: Request API routes and the Swagger UI assets</p><p>Automated by: apps/api/src/app.test.ts &#x203a; security headers (3 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-API-07 &#x2699; API keys: format, SHA-256 hash, display prefix" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: mb_ plus 43 characters, never repeated; only a SHA-256 hash and a 12-character prefix are kept; malformed bearer headers rejected</p><p>Steps: Generate keys, hash them, parse bearer headers, validate key names</p><p>Automated by: apps/api/src/modules/api-keys/api-key.test.ts &#x203a; generateApiKey (2 tests) ; apps/api/src/modules/api-keys/api-key.test.ts &#x203a; hashApiKey (2 tests) ; apps/api/src/modules/api-keys/api-key.test.ts &#x203a; displayPrefix (1 tests) ; apps/api/src/modules/api-keys/api-key.test.ts &#x203a; isWellFormedApiKey (1 tests) ; apps/api/src/modules/api-keys/api-key.test.ts &#x203a; parseBearerToken (2 tests) ; apps/api/src/modules/api-keys/api-key.test.ts &#x203a; apiKeyNameSchema (2 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-API-08 &#x2699; Memory input is validated" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Kebab-case names, normalized project keys, trimmed text; empty or unknown patches refused; index pages of up to 1,000; a summary without content; a non-UUID id refused before querying; every message in plain words</p><p>Steps: Validate names, project keys, text fields, patches, list and index queries, ids; serialize memories and summaries</p><p>Automated by: apps/api/src/app.test.ts &#x203a; rejects a non-UUID id before querying ; apps/api/src/modules/memories/memory.schemas.test.ts &#x203a; memoryNameSchema (2 tests) ; apps/api/src/modules/memories/memory.schemas.test.ts &#x203a; projectKeySchema (2 tests) ; apps/api/src/modules/memories/memory.schemas.test.ts &#x203a; createMemoryBodySchema text fields (2 tests) ; apps/api/src/modules/memories/memory.schemas.test.ts &#x203a; updateMemoryBodySchema (3 tests) ; apps/api/src/modules/memories/memory.schemas.test.ts &#x203a; listMemoriesQuerySchema (3 tests) ; apps/api/src/modules/memories/memory.schemas.test.ts &#x203a; the memory index (4 tests) ; apps/api/src/modules/memories/memory.schemas.test.ts &#x203a; toMemoryDto (1 tests) ; apps/api/src/modules/memories/memory.schemas.test.ts &#x203a; validation messages (1 tests) ; apps/api/src/shared/slug.test.ts &#x203a; slugSchema (2 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-API-09 &#x2699; The configuration is validated at start-up" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Defaults applied, PORT coerced; a look-alike URL scheme refused, with an error naming the variable</p><p>Steps: Load the configuration with defaults, string values, and valid and look-alike database URLs</p><p>Automated by: apps/api/src/config.test.ts &#x203a; loadConfig (9 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-API-10 &#x2699; Admin scripts never print connection secrets" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: One safe line on stderr and exit 1, without the connection string or query values</p><p>Steps: Run a key command against an unreachable database</p><p>Automated by: apps/api/src/scripts/cli.test.ts &#x203a; describeFailure (3 tests) ; apps/api/src/scripts/cli.test.ts &#x203a; runCli (2 tests)</p></body></html></richcontent>
          </node>
        </node>
        <node TEXT="MCP server" COLOR="#2563eb" FOLDED="true">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <node TEXT="U-MCP-01 &#x2699; The tools describe themselves honestly" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every tool and parameter described; honest read-only and destructive hints; structured output for data; the package version announced</p><p>Steps: Connect a client; list the tools and read the server's identity</p><p>Automated by: apps/mcp/src/server.test.ts &#x203a; exposes the memory tools with honest hints and usage instructions ; apps/mcp/src/server.test.ts &#x203a; announces itself with the package version ; apps/mcp/src/server.test.ts &#x203a; describes every tool and parameter, since assistants choose tools by reading them ; apps/mcp/src/server.test.ts &#x203a; declares honest behaviour hints for every tool ; apps/mcp/src/server.test.ts &#x203a; declares structured output for every tool that returns data</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-02 &#x2699; The descriptions answer the mistakes the AI evals caught" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: &#x22;Before your first answer&#x22;, &#x22;lines are summaries&#x22;, &#x22;check the index before saving&#x22;; the old filter ignored, the full index returned</p><p>Steps: Read the instructions and the descriptions of memory_index and save_memory / Call memory_index with the old type filter</p><p>Automated by: apps/mcp/src/server.test.ts &#x203a; steers assistants away from the mistakes the AI evals caught ; apps/mcp/src/server.test.ts &#x203a; lists everything, even for a client that still sends the old type filter</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-03 &#x2699; memory_index lists this project's and the global memories" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Read from the index (summaries, pages of 1,000), never the full listing; one line per memory, this project first, then global; every page followed; outside a project, global only, with a hint</p><p>Steps: Call memory_index in a project, across several pages, and outside any project</p><p>Automated by: apps/mcp/src/format.test.ts &#x203a; renderIndex (4 tests) ; apps/mcp/src/server.test.ts &#x203a; lists the project plus global memories, authenticated with the API key ; apps/mcp/src/server.test.ts &#x203a; follows pagination to the end ; apps/mcp/src/server.test.ts &#x203a; shows only global memories when no project is detected</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-04 &#x2699; save_memory puts a fact in the right scope" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: This project by default, global when asked; a project memory outside a project refused without calling the API</p><p>Steps: Save with the default scope and the global one, in and outside a project</p><p>Automated by: apps/mcp/src/server.test.ts &#x203a; saves into the current project by default ; apps/mcp/src/server.test.ts &#x203a; saves a global memory when asked ; apps/mcp/src/server.test.ts &#x203a; still saves global memories when no project is detected ; apps/mcp/src/server.test.ts &#x203a; refuses a project memory when no project is detected, without calling the API</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-05 &#x2699; get_memory, update_memory and delete_memory" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The memory in full; only the given fields sent; deleted; an unknown id points to memory_index</p><p>Steps: Read a memory, patch one field, delete it, read an unknown id</p><p>Automated by: apps/mcp/src/format.test.ts &#x203a; renderMemory (2 tests) ; apps/mcp/src/server.test.ts &#x203a; get_memory, update_memory and delete_memory (4 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-06 &#x2699; save_handoff replaces the project's handoff" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The first creates it, the next replaces it whatever its type; a goal, a state and a next step required; needs a project</p><p>Steps: Save a handoff, then another; try without a project and without a next step</p><p>Automated by: apps/mcp/src/format.test.ts &#x203a; renderHandoff (2 tests) ; apps/mcp/src/format.test.ts &#x203a; handoffDescription (2 tests) ; apps/mcp/src/server.test.ts &#x203a; save_handoff (4 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-07 &#x2699; API failures become tool errors the assistant can act on" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 401: check the key &#xb7; 409: use update_memory &#xb7; 400: the field errors &#xb7; down: where it tried; bugs are not disguised as API errors</p><p>Steps: Make the API answer 400, 401, 409, a gateway error and a proxy page, then go down</p><p>Automated by: apps/mcp/src/server.test.ts &#x203a; explains how to recover from a duplicate name ; apps/mcp/src/server.test.ts &#x203a; relays field-level validation errors ; apps/mcp/src/server.test.ts &#x203a; API failures (6 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-08 &#x2699; Secret guard: token formats and private keys" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Each recognized, by kind; the look-alikes not</p><p>Steps: Check texts with Mindbridge, GitHub, GitLab, npm, Slack and AWS keys, a private key, and shorter look-alikes</p><p>Automated by: apps/mcp/src/secrets.test.ts &#x203a; findSecret: token formats (5 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-09 &#x2699; Secret guard: a password stated in a sentence" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: &#x22;the staging password is s3cret!&#x22; flagged; &#x22;the password is in the team vault&#x22; not; the heuristic's limits documented</p><p>Steps: Check sentences with each credential word, verb and sign, and sentences saying where a secret is kept</p><p>Automated by: apps/mcp/src/secrets.test.ts &#x203a; findSecret: a credential stated in a sentence (5 tests) ; apps/mcp/src/secrets.test.ts &#x203a; findSecret: what is not a secret (2 tests) ; apps/mcp/src/secrets.test.ts &#x203a; findSecret: credential words written several ways (1 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-10 &#x2699; Secret guard: a lone value its memory's name calls a credential" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Flagged, on save and on update; prose, short values and values nothing calls a credential not</p><p>Steps: Check a memory named staging-admin-password whose content is widgets-staging-hunter2</p><p>Automated by: apps/mcp/src/secrets.test.ts &#x203a; findSecretInMemory (7 tests) ; apps/mcp/src/server.test.ts &#x203a; save_memory refuses a lone value its name and description call a password ; apps/mcp/src/server.test.ts &#x203a; update_memory refuses the same split, without calling the API</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-11 &#x2699; The writing tools refuse a secret before reaching the API" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A refusal saying to keep it in a password manager, and no API call; other writes unaffected</p><p>Steps: Call save_memory, update_memory and save_handoff with a secret in each field</p><p>Automated by: apps/mcp/src/secrets.test.ts &#x203a; findSecretIn (2 tests) ; apps/mcp/src/server.test.ts &#x203a; save_memory refuses one in its &#x25;s, without calling the API ; apps/mcp/src/server.test.ts &#x203a; save_memory still saves where a secret is kept ; apps/mcp/src/server.test.ts &#x203a; update_memory refuses one, without calling the API ; apps/mcp/src/server.test.ts &#x203a; update_memory still changes the other fields ; apps/mcp/src/server.test.ts &#x203a; save_handoff refuses one in its &#x25;s, before reading anything</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-12 &#x2699; Remote: protected resource metadata (RFC 9728)" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The resource and its authorization server described; scopes listed only when required</p><p>Steps: Fetch the metadata at both well-known paths, with and without a required scope</p><p>Automated by: apps/mcp/src/http-app.test.ts &#x203a; Protected Resource Metadata (RFC 9728) (2 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-13 &#x2699; Remote: bearer challenges" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 401 with WWW-Authenticate pointing to the metadata; why a token was refused; unexpected failures logged, never leaked</p><p>Steps: Call without a token, with malformed headers, with the scheme in any case, with refused tokens, with a failing check</p><p>Automated by: apps/mcp/src/http-app.test.ts &#x203a; bearer tokens (6 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-14 &#x2699; Remote: only the owner's token gets in" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Only the owner's token, signed with the issuer's keys, for this server and scope, accepted (30 s skew); infrastructure failures not blamed on the token</p><p>Steps: Verify the owner's token, a skewed clock, an unknown key, another subject, a missing scope, malformed claims</p><p>Automated by: apps/mcp/src/oauth.test.ts &#x203a; createTokenVerifier (11 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-15 &#x2699; Remote: authorization server discovery" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: RFC 8414, then OpenID Connect; another issuer's metadata refused; keys fetched on the first token, a failed fetch retried</p><p>Steps: Discover the metadata of an issuer at the root and under a path; fail a request; break the key set</p><p>Automated by: apps/mcp/src/oauth.test.ts &#x203a; metadataUrls (2 tests) ; apps/mcp/src/oauth.test.ts &#x203a; discoverJwksUri (4 tests) ; apps/mcp/src/oauth.test.ts &#x203a; discoveredKeys (3 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-16 &#x2699; Remote: transport rules" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Unknown origins get 403 (DNS rebinding); CORS only for allowed ones; stateless, POST only; a JSON-RPC error for bad JSON</p><p>Steps: Call from unknown and allowed browser origins, send a preflight, a GET and malformed JSON</p><p>Automated by: apps/mcp/src/http-app.test.ts &#x203a; transport rules (5 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-17 &#x2699; Remote: the same tools as stdio, nothing cached" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The stdio server's tools, calling the API with the service key; responses marked no-store</p><p>Steps: List and call the tools over HTTP</p><p>Automated by: apps/mcp/src/http-app.test.ts &#x203a; MCP over HTTP (2 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-18 &#x2699; Remote: the settings are validated" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: localhost by default; endpoint, issuer and owner required; bad URLs, ports and log levels refused</p><p>Steps: Load the remote settings with defaults, every option, empty and invalid values</p><p>Automated by: apps/mcp/src/http-config.test.ts &#x203a; loadHttpConfig (9 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-MCP-19 &#x2699; Provider check (check:issuer)" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: One line per requirement: PKCE S256, client registration (dynamic or metadata documents), the issuer; what is missing named</p><p>Steps: Check authorization servers with and without each requirement</p><p>Automated by: apps/mcp/src/check-issuer.test.ts &#x203a; checkIssuer (5 tests) ; apps/mcp/src/check-issuer.test.ts &#x203a; formatChecks (1 tests)</p></body></html></richcontent>
          </node>
        </node>
        <node TEXT="CLI" COLOR="#2563eb" FOLDED="true">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <node TEXT="U-CLI-01 &#x2699; Help, version and exit codes" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Help works without a key, wrapped to the terminal; exit 0 success, 1 failure, 2 usage or configuration error</p><p>Steps: Run --version, --help, no command, an unknown option, no key, a rejected key, an unreachable API</p><p>Automated by: apps/cli/src/io.test.ts &#x203a; CliError (1 tests) ; apps/cli/src/main.test.ts &#x203a; command line (8 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-CLI-02 &#x2699; index lists this project's memories, then the global ones" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Read from the index (summaries, no content); this project first, then global; an empty section says so; outside a project, global only, with a hint on stderr</p><p>Steps: Run index in and outside a project, with --type and --json</p><p>Automated by: apps/cli/src/main.test.ts &#x203a; lists this project's memories, then the global ones ; apps/cli/src/main.test.ts &#x203a; filters by type and prints JSON ; apps/cli/src/main.test.ts &#x203a; says so when a section is empty ; apps/cli/src/main.test.ts &#x203a; shows only global memories outside a project, with a hint on stderr ; apps/cli/src/main.test.ts &#x203a; filters global memories by type outside a project</p></body></html></richcontent>
          </node>
          <node TEXT="U-CLI-03 &#x2699; The project comes from the flag, the environment or git" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: --project wins over MINDBRIDGE_PROJECT, which wins over the git remote</p><p>Steps: Run with --project, with MINDBRIDGE_PROJECT, and with only a git remote</p><p>Automated by: apps/cli/src/main.test.ts &#x203a; takes the project from --project, then MINDBRIDGE_PROJECT, then the git remote</p></body></html></richcontent>
          </node>
          <node TEXT="U-CLI-04 &#x2699; get prints a memory" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The memory in full; falls back to a global one, and --global looks only there; an unknown name fails</p><p>Steps: Get by name, by id in any case, a global one, an unknown name</p><p>Automated by: apps/cli/src/main.test.ts &#x203a; get (5 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-CLI-05 &#x2699; save stores a fact" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Saved in the right scope, said in the confirmation; field errors one per line; a taken name reported</p><p>Steps: Save in a project, a global one from stdin, outside a project, an invalid one, a duplicate</p><p>Automated by: apps/cli/src/main.test.ts &#x203a; save (6 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-CLI-06 &#x2699; update changes only what is given" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Only the given fields sent; nothing to change is a usage error</p><p>Steps: Update one field; rename, retype and pipe the content; ask for no change</p><p>Automated by: apps/cli/src/main.test.ts &#x203a; update (3 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-CLI-07 &#x2699; delete asks first" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Asks, and keeps the memory on &#x22;no&#x22;; without a terminal, refuses unless --yes; --global looks only there</p><p>Steps: Delete on a terminal, answer no, run without a terminal, use --global</p><p>Automated by: apps/cli/src/main.test.ts &#x203a; delete (4 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-CLI-08 &#x2699; handoff prints a card to paste into another assistant" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The session, the repository (branch, changes, last commits), then every memory; still helps without a handoff; needs a project</p><p>Steps: Run handoff with and without a saved handoff, in a git repository, with --json</p><p>Automated by: apps/cli/src/format.test.ts &#x203a; formatHandoff (3 tests) ; apps/cli/src/git.test.ts &#x203a; gitSnapshot (4 tests) ; apps/cli/src/main.test.ts &#x203a; handoff (4 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-CLI-09 &#x2699; export writes the memories into the agents' files" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A marked block in AGENTS.md and the files of the tools in use; only the block changes; --check fails when a file is out of date</p><p>Steps: Export in an empty repository, one with tool files, with targets, with --check, outside a repository</p><p>Automated by: apps/cli/src/export.test.ts &#x203a; renderBlock (3 tests) ; apps/cli/src/export.test.ts &#x203a; mergeBlock (4 tests) ; apps/cli/src/export.test.ts &#x203a; planExport and applyPlan (9 tests) ; apps/cli/src/git.test.ts &#x203a; repositoryRoot (2 tests) ; apps/cli/src/main.test.ts &#x203a; export (6 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-CLI-10 &#x2699; Broken markers fail before anything is written" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: It fails, and no file is touched</p><p>Steps: Export when one of the files has broken or duplicated markers</p><p>Automated by: apps/cli/src/export.test.ts &#x203a; refuses &#x25;s ; apps/cli/src/export.test.ts &#x203a; fails before writing anything when a file has broken markers</p></body></html></richcontent>
          </node>
        </node>
        <node TEXT="Web UI logic" COLOR="#2563eb" FOLDED="true">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <node TEXT="U-WEB-01 &#x2699; Filters and pagination" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: URL filters become the API query (includeGlobal only with a project, pages of 20); a rejected project filter shown on its field</p><p>Steps: Parse URL filters, build the list query and page links, map a rejected filter</p><p>Automated by: apps/web/src/lib/filters.test.ts &#x203a; parseFilters (4 tests) ; apps/web/src/lib/filters.test.ts &#x203a; toListQuery (2 tests) ; apps/web/src/lib/filters.test.ts &#x203a; pageHref (1 tests) ; apps/web/src/lib/filters.test.ts &#x203a; toFilterProblem (3 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-WEB-02 &#x2699; Form payloads, and API errors on the right field" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Only editable fields sent; a duplicate name or invalid field shown under that field; anything else as a general message</p><p>Steps: Build create and edit payloads; map API errors back onto the form</p><p>Automated by: apps/web/src/lib/memory-form.test.ts &#x203a; payloads (5 tests) ; apps/web/src/lib/memory-form.test.ts &#x203a; toFormState (4 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-WEB-03 &#x2699; A nonce-based Content Security Policy" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Scripts run only with the request's nonce; no eval or inline code; plugins, workers, framing and foreign forms blocked</p><p>Steps: Build the policy for production and for development; create nonces</p><p>Automated by: apps/web/src/lib/csp.test.ts &#x203a; contentSecurityPolicy (production) (4 tests) ; apps/web/src/lib/csp.test.ts &#x203a; contentSecurityPolicy (development) (1 tests) ; apps/web/src/lib/csp.test.ts &#x203a; createNonce (1 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-WEB-04 &#x2699; Safe redirect after signing in" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Only paths on this site are followed; anything else falls back to the list</p><p>Steps: Resolve next&#x3d; values on this site, off-site and protocol-relative</p><p>Automated by: apps/web/src/lib/navigation.test.ts &#x203a; safeNextPath (2 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-WEB-05 &#x2699; The sign-in key over the configured one" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The signed-in key first, then the configured key, trimmed</p><p>Steps: Resolve credentials with and without a signed-in key and MINDBRIDGE_API_KEY</p><p>Automated by: apps/web/src/lib/credentials.test.ts &#x203a; resolveCredentials (3 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-WEB-06 &#x2699; Dates and styles render the same on every machine" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Dates in UTC and en-US whatever the machine; later classes win</p><p>Steps: Format dates under other locales and time zones; merge Tailwind classes</p><p>Automated by: apps/web/src/lib/utils.test.ts &#x203a; formatDate (1 tests) ; apps/web/src/lib/utils.test.ts &#x203a; cn (1 tests)</p></body></html></richcontent>
          </node>
        </node>
        <node TEXT="Shared packages" COLOR="#2563eb" FOLDED="true">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <node TEXT="U-PKG-01 &#x2699; API client: requests and pagination" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The key as a bearer token; one page with its total, or every page with listAll; the index, a page or every page (1,000 at a time); create, update and delete sent as specified</p><p>Steps: Call every operation of the client against a fake API</p><p>Automated by: packages/api-client/src/client.test.ts &#x203a; createApiClient (4 tests) ; packages/api-client/src/client.test.ts &#x203a; the memory index (3 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-PKG-02 &#x2699; API client: errors" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Errors carry status, code, detail and field errors; a non-JSON error keeps its HTTP status; an unreachable API is reported with its URL</p><p>Steps: Make the API answer problem details, a proxy page, an empty error, and be unreachable</p><p>Automated by: packages/api-client/src/client.test.ts &#x203a; errors (4 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-PKG-03 &#x2699; Client configuration says how to get a key" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The local API by default; a project override normalized; a missing or malformed key explained, for the MCP server and the CLI alike</p><p>Steps: Load the client configuration without a key, with a malformed one, and with each override</p><p>Automated by: packages/context/src/config.test.ts &#x203a; loadConfig (9 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-PKG-04 &#x2699; The project key comes from the git remote, credentials stripped" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: https://user:token&#x40;github.com/acme/widgets.git becomes github.com/acme/widgets; no origin or no repository gives none</p><p>Steps: Normalize remotes with credentials; detect the project with and without an origin, outside git</p><p>Automated by: packages/context/src/git-remote.test.ts &#x203a; normalizeGitRemote (3 tests) ; packages/context/src/git-remote.test.ts &#x203a; detectProject (3 tests)</p></body></html></richcontent>
          </node>
          <node TEXT="U-PKG-05 &#x2699; The handoff's name and type are pinned" COLOR="#2563eb">
            <edge COLOR="#2563eb" WIDTH="1"/>
            <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The name and type handoffs were saved with, so existing ones are still found</p><p>Steps: Read the HANDOFF constant</p><p>Automated by: packages/context/src/handoff.test.ts &#x203a; HANDOFF (1 tests)</p></body></html></richcontent>
          </node>
        </node>
      </node>
      <node TEXT="Integration &#xb7; Testcontainers + Postgres" COLOR="#2563eb" FOLDED="true">
        <edge COLOR="#2563eb" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="INT-01 &#x2699; Create a memory" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 201 with Location; global when project is omitted; text trimmed; 400 for invalid or unknown fields</p><p>Steps: POST project and global memories to the API on a real Postgres; send invalid and unknown fields</p><p>Automated by: apps/api/test/integration/memories.test.ts &#x203a; creates a project memory and points Location at it ; apps/api/test/integration/memories.test.ts &#x203a; creates a global memory when project is omitted ; apps/api/test/integration/memories.test.ts &#x203a; trims description and content ; apps/api/test/integration/memories.test.ts &#x203a; returns 400 when &#x25;s ; apps/api/test/integration/memories.test.ts &#x203a; returns 400 for unknown fields</p></body></html></richcontent>
        </node>
        <node TEXT="INT-02 &#x2699; Names are unique within a scope" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 409 in the same scope, on create and on rename; allowed in another scope</p><p>Steps: Create and rename memories onto names taken in the same scope and in another one</p><p>Automated by: apps/api/test/integration/memories.test.ts &#x203a; returns 409 when the name already exists in the same project ; apps/api/test/integration/memories.test.ts &#x203a; returns 409 when a global name is reused globally ; apps/api/test/integration/memories.test.ts &#x203a; allows the same name in different scopes ; apps/api/test/integration/memories.test.ts &#x203a; returns 409 when renaming onto an existing name in the same scope</p></body></html></richcontent>
        </node>
        <node TEXT="INT-03 &#x2699; Read a memory" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 200 with the memory; 404 for an unknown id</p><p>Steps: GET a memory by id, and an unknown id</p><p>Automated by: apps/api/test/integration/memories.test.ts &#x203a; GET /v1/memories/:id (2 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="INT-04 &#x2699; List memories: scopes, filters, pagination" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Ordered by name; a project's list includes globals unless includeGlobal&#x3d;false; pages never overlap and report the full total; invalid queries 400</p><p>Steps: List unfiltered, by project with and without globals, by type, page by page, with invalid queries</p><p>Automated by: apps/api/test/integration/memories.test.ts &#x203a; GET /v1/memories (6 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="INT-05 &#x2699; Update a memory" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Only the given fields change and updatedAt moves; an empty patch 400; an unknown id 404</p><p>Steps: PATCH the given fields, an empty patch, an unknown id</p><p>Automated by: apps/api/test/integration/memories.test.ts &#x203a; returns 404 for an unknown id ; apps/api/test/integration/memories.test.ts &#x203a; updates the given fields and bumps updatedAt ; apps/api/test/integration/memories.test.ts &#x203a; returns 400 for an empty patch ; apps/api/test/integration/memories.test.ts &#x203a; returns 404 for an unknown id ; apps/api/test/integration/memories.test.ts &#x203a; returns 404 for an unknown id</p></body></html></richcontent>
        </node>
        <node TEXT="INT-06 &#x2699; Delete a memory" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 204, then 404 on reading it; an unknown id 404</p><p>Steps: DELETE a memory, then an unknown id</p><p>Automated by: apps/api/test/integration/memories.test.ts &#x203a; DELETE /v1/memories/:id (2 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="INT-07 &#x2699; API keys: issue, revoke, last use" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A revoked key fails on the next request; only a hash and a prefix stored, never listed; last use written at most once a minute; one active key per name</p><p>Steps: Create, use, list and revoke keys; reuse a name</p><p>Automated by: apps/api/test/integration/api-keys.test.ts &#x203a; API keys (8 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="INT-08 &#x2699; Health reflects the database" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 200 ok, then 503 degraded</p><p>Steps: GET /health with the database up, then unreachable</p><p>Automated by: apps/api/test/integration/health.test.ts &#x203a; GET /health (2 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="INT-09 &#x2699; Migrations re-run safely" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The second run is a no-op, and the data survives</p><p>Steps: Apply the migrations on a database with data, then again</p><p>Automated by: apps/api/test/integration/migrations.test.ts &#x203a; database migrations (1 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="INT-10 &#x2699; The memory index: summaries, without content" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The listing's memories in its order, without content or creation date; the same filters; pages of up to 1,000; invalid queries 400</p><p>Steps: Read /v1/memories/index unfiltered, by project with and without globals, by type, page by page, with invalid queries</p><p>Automated by: apps/api/test/integration/memories.test.ts &#x203a; GET /v1/memories/index (4 tests)</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="API black box &#xb7; Playwright + Schemathesis" COLOR="#2563eb" FOLDED="true">
        <edge COLOR="#2563eb" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="BB-01 &#x2699; Every response is checked against the OpenAPI document" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Status, media type and body match the published schema in every test; OpenAPI 3.1, every operation with a summary, a tag and its errors; Swagger UI at /docs</p><p>Steps: Run every API test through the contract oracle; read /openapi.json and /docs</p><p>Automated by: tests/api/specs/openapi.spec.ts &#x203a; is OpenAPI 3.1 with a title and a version ; tests/api/specs/openapi.spec.ts &#x203a; gives every operation a summary, a tag and documented error responses ; tests/api/specs/openapi.spec.ts &#x203a; is browsable through Swagger UI at /docs ; tests/api/support/contract.ts</p></body></html></richcontent>
        </node>
        <node TEXT="BB-02 &#x2699; API keys at the door" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 401 without a valid key, before the body is read; served with the run's key; health and docs need none</p><p>Steps: Call the built API without a key, with a forged key, with the run's key, and its public paths</p><p>Automated by: tests/api/specs/auth.spec.ts &#x203a; rejects requests without an API key ; tests/api/specs/auth.spec.ts &#x203a; rejects a forged key before validating the body ; tests/api/specs/auth.spec.ts &#x203a; accepts the test run key ; tests/api/specs/auth.spec.ts &#x203a; does not require a key for &#x24;&#x7b;path&#x7d;</p></body></html></richcontent>
        </node>
        <node TEXT="BB-03 &#x2699; Client errors" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 400, 404, 405 with Allow and 409, each a problem document with a stable code; a malformed id never reaches the database</p><p>Steps: Send invalid bodies, duplicates, empty patches, unknown and malformed ids, undeclared methods and routes</p><p>Automated by: tests/api/specs/memories.errors.spec.ts &#x203a; POST /v1/memories returns 400 when &#x24;&#x7b;scenario&#x7d; ; tests/api/specs/memories.errors.spec.ts &#x203a; POST /v1/memories returns 409 for a duplicate name in the same scope ; tests/api/specs/memories.errors.spec.ts &#x203a; PATCH /v1/memories/:id returns 400 for an empty patch ; tests/api/specs/memories.errors.spec.ts &#x203a; unknown ids return 404 on read, update and delete ; tests/api/specs/memories.errors.spec.ts &#x203a; a malformed id returns 400 instead of reaching the database ; tests/api/specs/memories.errors.spec.ts &#x203a; undeclared methods return 405 with an Allow header ; tests/api/specs/memories.errors.spec.ts &#x203a; unknown routes return a 404 problem</p></body></html></richcontent>
        </node>
        <node TEXT="BB-04 &#x2699; A memory's whole lifecycle, on a healthy API" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Health up with its database; the memory created, listed, updated, deleted, then 404</p><p>Steps: Check health; create a memory, find it, update it, delete it</p><p>Automated by: tests/api/specs/health.spec.ts &#x203a; GET /health reports the API and its database as up ; tests/api/specs/memories.lifecycle.spec.ts &#x203a; a memory can be created, found, updated and deleted</p></body></html></richcontent>
        </node>
        <node TEXT="BB-05 &#x2699; Scoping: no leaks between projects" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A project never sees another's memories, in a listing or the index; the index has no content; globals visible everywhere unless excluded; names reusable across scopes; stable, complete pages</p><p>Steps: Create memories in two projects and globally; list and read the index from each project, by type, page by page</p><p>Automated by: tests/api/specs/memories.scoping.spec.ts &#x203a; project memories do not leak into other projects ; tests/api/specs/memories.scoping.spec.ts &#x203a; the index sees what the listing sees, without the content ; tests/api/specs/memories.scoping.spec.ts &#x203a; global memories are visible from every project unless excluded ; tests/api/specs/memories.scoping.spec.ts &#x203a; the same name can be reused in another scope ; tests/api/specs/memories.scoping.spec.ts &#x203a; lists can be filtered by type ; tests/api/specs/memories.scoping.spec.ts &#x203a; pagination is stable, ordered by name and reports the full total</p></body></html></richcontent>
        </node>
        <node TEXT="BB-06 &#x2699; Concurrency: one winner per name" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Exactly one succeeds; the others get 409</p><p>Steps: Fire parallel creates, then parallel renames, onto one name</p><p>Automated by: tests/api/specs/memories.concurrency.spec.ts &#x203a; parallel creates with the same name yield exactly one memory ; tests/api/specs/memories.concurrency.spec.ts &#x203a; parallel renames onto the same name let exactly one win</p></body></html></richcontent>
        </node>
        <node TEXT="BB-07 &#x2699; The MCP server over stdio, against the real API" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: What the tools save is what the API stores, in the git remote's project; a rejected key is a tool error; no key, no start, with how to get one</p><p>Steps: Start the built server as a client would; list the tools, save, read, update and delete; start it without a key</p><p>Automated by: tests/api/specs/mcp.spec.ts &#x203a; offers the memory tools ; tests/api/specs/mcp.spec.ts &#x203a; a memory saved through MCP is stored by the API in the current project ; tests/api/specs/mcp.spec.ts &#x203a; what the API stores is what memory_index and get_memory return ; tests/api/specs/mcp.spec.ts &#x203a; updates and deletes made through MCP reach the API ; tests/api/specs/mcp.spec.ts &#x203a; detects the project from the git remote of its working directory ; tests/api/specs/mcp.spec.ts &#x203a; reports a rejected API key as a tool error the assistant can act on ; tests/api/specs/mcp.spec.ts &#x203a; refuses to start without an API key and says how to get one</p></body></html></richcontent>
        </node>
        <node TEXT="BB-08 &#x2699; The remote MCP server, with OAuth, against the real API" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Without a token, pointed step by step to the sign-in; the owner's token works and its saves reach the API; any other token refused; other origins 403</p><p>Steps: Start the HTTP server with a local authorization server; call without a token, with the owner's, with others, from another origin</p><p>Automated by: tests/api/specs/mcp-http.spec.ts &#x203a; a client without a token is pointed, step by step, to where it can get one ; tests/api/specs/mcp-http.spec.ts &#x203a; with the owner's token, the tools work and what they save is stored by the API ; tests/api/specs/mcp-http.spec.ts &#x203a; refuses every token that is not a valid one for its owner ; tests/api/specs/mcp-http.spec.ts &#x203a; refuses web pages from other origins, even with a valid token (DNS rebinding)</p></body></html></richcontent>
        </node>
        <node TEXT="BB-09 &#x2699; The built CLI, end to end" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: It stores and prints what the API holds; the project from the git remote; a rejected key explained; a handoff saved through MCP is what it prints; --check sees later changes</p><p>Steps: Run the built CLI against the API: save, index, get, update from stdin, delete, handoff, export</p><p>Automated by: tests/api/specs/cli.spec.ts &#x203a; a memory saved with the CLI is stored by the API in the current project ; tests/api/specs/cli.spec.ts &#x203a; index and get print what the API stores ; tests/api/specs/cli.spec.ts &#x203a; update takes the content from stdin ; tests/api/specs/cli.spec.ts &#x203a; delete needs --yes without a terminal to ask on ; tests/api/specs/cli.spec.ts &#x203a; without MINDBRIDGE_PROJECT, the project comes from the git remote ; tests/api/specs/cli.spec.ts &#x203a; a rejected key fails with the API explanation ; tests/api/specs/cli.spec.ts &#x203a; a handoff saved through MCP is what the CLI prints, and a new one replaces it ; tests/api/specs/cli.spec.ts &#x203a; export writes the memories into the repository, and --check sees later changes</p></body></html></richcontent>
        </node>
        <node TEXT="BB-10 &#x2699; Schemathesis fuzzes every operation" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No server error, and every response conforms to the schema</p><p>Steps: Generate requests for every operation from the OpenAPI document and run all checks</p><p>Automated by: .github/workflows/ci.yml &#x203a; Schemathesis (OpenAPI-driven fuzzing)</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Contract &#xb7; Pact" COLOR="#2563eb" FOLDED="true">
        <edge COLOR="#2563eb" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="CT-01 &#x2699; The CLI's contract with the API" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 7 interactions: the index, get, create, update, delete, a rejected key and a field error, exactly as the CLI sends them</p><p>Steps: Run the CLI's real commands against Pact's mock server; record the contract</p><p>Automated by: apps/cli/src/main.pact.ts &#x203a; mindbridge-cli &#x2192; mindbridge-api (7 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="CT-02 &#x2699; The MCP server's contract with the API" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 8 interactions: the tools' requests, and the 404 and 409 the hints rely on</p><p>Steps: Call the server's real tools through an MCP client against Pact's mock server</p><p>Automated by: apps/mcp/src/server.pact.ts &#x203a; mindbridge-mcp &#x2192; mindbridge-api (8 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="CT-03 &#x2699; The web UI's contract with the API" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 9 interactions: sign-in check, filtered list, view, create, edit, delete, field error, name conflict</p><p>Steps: Drive the API client with the functions that shape the pages' requests</p><p>Automated by: apps/web/src/lib/api.pact.ts &#x203a; mindbridge-web &#x2192; mindbridge-api (9 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="CT-04 &#x2699; The real API honours every contract" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every interaction matches</p><p>Steps: Replay every recorded interaction against the real API, on a real database, with provider states</p><p>Automated by: apps/api/test/contract/provider.test.ts &#x203a; mindbridge-api honours its consumers' contracts (1 tests) ; .github/workflows/ci.yml &#x203a; Consumers record their contracts; the real API verifies them</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="End to end &#xb7; Playwright" COLOR="#2563eb" FOLDED="true">
        <edge COLOR="#2563eb" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="E2E-01 &#x2699; Visitors sign in and come back to their page" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Sent to the login page (with a typed body), then back where they were going; the home page goes to the list</p><p>Steps: Open a page signed out; sign in; open the home page</p><p>Automated by: tests/e2e/specs/auth.spec.ts &#x203a; redirects to the login page with a typed body (ZAP 10019) ; tests/e2e/specs/auth.spec.ts &#x203a; sends visitors to the login page and back to where they were going ; tests/e2e/specs/memories.spec.ts &#x203a; the home page goes straight to the list</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-02 &#x2699; The key never reaches page scripts" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: An httpOnly, SameSite&#x3d;Strict cookie that scripts cannot read</p><p>Steps: Sign in; read the session cookie and document.cookie</p><p>Automated by: tests/e2e/specs/auth.spec.ts &#x203a; keeps the key in an httpOnly, SameSite&#x3d;Strict cookie out of JavaScript reach</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-03 &#x2699; Bad keys are refused with an explanation" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Each refused on the login page, saying why</p><p>Steps: Sign in with a value that is not a key, then with a well-formed unknown key</p><p>Automated by: tests/e2e/specs/auth.spec.ts &#x203a; rejects (2 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-04 &#x2699; No redirect off-site after signing in" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Stays on this site</p><p>Steps: Sign in with next&#x3d; pointing to another site</p><p>Automated by: tests/e2e/specs/auth.spec.ts &#x203a; never redirects off-site after signing in</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-05 &#x2699; Sign-out and revoked keys end the session" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Back to the login page; a revoked key ends the session with an explanation</p><p>Steps: Sign out; then sign in and revoke the key</p><p>Automated by: tests/e2e/specs/auth.spec.ts &#x203a; signing out ends the session ; tests/e2e/specs/auth.spec.ts &#x203a; a revoked key ends the session with an explanation</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-06 &#x2699; Create a memory and find it" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The memory appears in the filtered list</p><p>Steps: Fill the new-memory form for a project; filter the list by that project</p><p>Automated by: tests/e2e/specs/memories.spec.ts &#x203a; creates a project memory and finds it with the project filter</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-07 &#x2699; Validation keeps the input" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every field keeps its value; focus on the invalid field; the error next to it, the duplicate name on the name field</p><p>Steps: Submit the form with an invalid field, then with a name taken in its scope</p><p>Automated by: tests/e2e/specs/memories.spec.ts &#x203a; keeps every field after a validation error and focuses the invalid one ; tests/e2e/specs/memories.spec.ts &#x203a; points out a duplicate name on the name field</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-08 &#x2699; Edit a memory" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The memory page shows the new values</p><p>Steps: Open a memory, edit its fields, save</p><p>Automated by: tests/e2e/specs/memories.spec.ts &#x203a; edits a memory</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-09 &#x2699; Delete only after confirmation" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Escape cancels and keeps the memory; confirming deletes it</p><p>Steps: Click delete; press Escape; delete again and confirm</p><p>Automated by: tests/e2e/specs/memories.spec.ts &#x203a; deletes only after confirmation, and Escape cancels</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-10 &#x2699; Long lists and invalid filters" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Pages to the end; the invalid filter explained instead of an error page</p><p>Steps: Open a list longer than a page; filter by an invalid project</p><p>Automated by: tests/e2e/specs/memories.spec.ts &#x203a; paginates long lists ; tests/e2e/specs/memories.spec.ts &#x203a; explains an invalid project filter instead of failing</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-11 &#x2699; Not-found pages" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A not-found page for both</p><p>Steps: Open an unknown id and a malformed one</p><p>Automated by: tests/e2e/specs/memories.spec.ts &#x203a; shows a not-found page for unknown or malformed ids</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-12 &#x2699; Works without JavaScript" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Each works; the input is kept on errors</p><p>Steps: With JavaScript off: create a memory, trigger a validation error, filter the list</p><p>Automated by: tests/e2e/specs/no-javascript.spec.ts &#x203a; Without JavaScript (3 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-13 &#x2699; Security headers and a nonce CSP on every page" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The hardening headers on every page; no CSP violation</p><p>Steps: Open every page, the login page included; collect headers and CSP violation reports</p><p>Automated by: tests/e2e/specs/security-headers.spec.ts &#x203a; Security headers (3 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="E2E-14 &#x2699; The same flows in Firefox and Safari's engine" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The same results as in Chromium</p><p>Steps: Run the user flows (the memories and sign-in specs) in Firefox, and in WebKit over https</p><p>Automated by: tests/e2e/playwright.config.ts &#x203a; name: 'firefox' ; tests/e2e/playwright.config.ts &#x203a; name: 'webkit' ; tests/e2e/support/https-proxy.ts ; .github/workflows/ci.yml &#x203a; playwright install --with-deps chromium firefox webkit</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Real assistants &#xb7; by hand" COLOR="#2563eb" FOLDED="true">
        <edge COLOR="#2563eb" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="RA-01 &#x270b; Claude Code uses the local MCP server" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The tools are listed; the answer comes from the memory; the new fact shows in the web UI</p><p>Steps: Add the server as the README says; ask a question a memory answers; ask it to remember a fact</p><p>Manual: Needs the real app and an account; the same protocol, with a real MCP client, is automated in BB-07</p></body></html></richcontent>
        </node>
        <node TEXT="RA-02 &#x270b; GitHub Copilot in VS Code uses the local MCP server" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The tools are listed; the answer comes from the memory; the fact is stored</p><p>Steps: Add the server to VS Code's MCP settings; ask a question a memory answers; save a fact</p><p>Manual: Needs the real editor and a Copilot account; the protocol is automated in BB-07</p></body></html></richcontent>
        </node>
        <node TEXT="RA-03 &#x270b; Cursor uses the local MCP server" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The tools are listed; the answer comes from the memory</p><p>Steps: Add the server to Cursor's MCP settings; ask a question a memory answers</p><p>Manual: Needs the real app; the protocol is automated in BB-07</p></body></html></richcontent>
        </node>
        <node TEXT="RA-04 &#x270b; ChatGPT through the remote server" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: ChatGPT signs in, lists the tools, reads and saves memories</p><p>Steps: Host the remote server; set up Auth0 as docs/remote-mcp.md says; add it as a connector in ChatGPT</p><p>Manual: Needs a hosted server and an authorization server (optional v1.1); the OAuth flow runs against a local authorization server in BB-08</p></body></html></richcontent>
        </node>
        <node TEXT="RA-05 &#x270b; An exploratory session on the web UI" COLOR="#2563eb">
          <edge COLOR="#2563eb" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Each finding logged as an issue or turned into a test</p><p>Steps: Thirty minutes with one charter, e.g. &#x22;break the memory forms and filters&#x22;; note what surprises</p><p>Manual: Exploratory testing finds what no script was written for</p></body></html></richcontent>
        </node>
      </node>
    </node>
    <node TEXT="Non-functional" POSITION="left" COLOR="#ea580c">
      <edge COLOR="#ea580c" WIDTH="3"/>
      <font NAME="SansSerif" SIZE="16" BOLD="true"/>
      <node TEXT="Accessibility &#xb7; axe-core" COLOR="#ea580c" FOLDED="true">
        <edge COLOR="#ea580c" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="A11Y-01 &#x2699; The list in every state" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No WCAG 2.2 AA violation</p><p>Steps: Run axe on the list, the empty list and the list with an invalid filter</p><p>Automated by: tests/e2e/specs/accessibility.spec.ts &#x203a; memories list ; tests/e2e/specs/accessibility.spec.ts &#x203a; empty list ; tests/e2e/specs/accessibility.spec.ts &#x203a; list with an invalid filter</p></body></html></richcontent>
        </node>
        <node TEXT="A11Y-02 &#x2699; The forms, before and after an error" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No violation; each error tied to its field</p><p>Steps: Run axe on the new-memory form before and after a validation error, and on the memory page and edit form</p><p>Automated by: tests/e2e/specs/accessibility.spec.ts &#x203a; new memory form, before and after a validation error ; tests/e2e/specs/accessibility.spec.ts &#x203a; memory page and edit form</p></body></html></richcontent>
        </node>
        <node TEXT="A11Y-03 &#x2699; The delete dialog and the not-found page" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No violation</p><p>Steps: Run axe with the delete dialog open, and on the not-found page</p><p>Automated by: tests/e2e/specs/accessibility.spec.ts &#x203a; delete confirmation dialog ; tests/e2e/specs/accessibility.spec.ts &#x203a; not-found page</p></body></html></richcontent>
        </node>
        <node TEXT="A11Y-04 &#x2699; The login page" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No violation</p><p>Steps: Run axe on the login page</p><p>Automated by: tests/e2e/specs/accessibility.spec.ts &#x203a; login page</p></body></html></richcontent>
        </node>
        <node TEXT="A11Y-05 &#x2699; Keyboard: the skip link and the dialog" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Focus moves to the main content; Escape closes the dialog</p><p>Steps: Tab to the skip link and use it; open the delete dialog and press Escape</p><p>Automated by: tests/e2e/specs/memories.spec.ts &#x203a; deletes only after confirmation, and Escape cancels ; tests/e2e/specs/memories.spec.ts &#x203a; the skip link moves focus to the main content</p></body></html></richcontent>
        </node>
        <node TEXT="A11Y-06 &#x270b; A screen reader walkthrough" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every control has a name; errors are announced; the reading order follows the page</p><p>Steps: With VoiceOver or NVDA: sign in, filter, create a memory with an error, edit it, delete it</p><p>Manual: axe checks the markup, not what a screen reader announces or how reading flows: that takes a person</p></body></html></richcontent>
        </node>
        <node TEXT="A11Y-07 &#x2699; Reflow at 320 pixels" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No horizontal scrolling; axe still clean</p><p>Steps: Open every page and state 320 px wide (the accessibility spec in the reflow project)</p><p>Automated by: tests/e2e/playwright.config.ts &#x203a; name: 'reflow' ; tests/e2e/fixtures.ts &#x203a; function horizontalOverflow</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Visual &#xb7; Playwright screenshots" COLOR="#ea580c" FOLDED="true">
        <edge COLOR="#ea580c" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="VIS-01 &#x2699; The login page, signed out" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Matches the approved screenshot</p><p>Steps: Screenshot the login page</p><p>Automated by: tests/e2e/specs/visual.spec.ts &#x203a; signed out (1 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="VIS-02 &#x2699; The list, full and empty" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Both match their approved screenshots</p><p>Steps: Screenshot the list with memories, then empty</p><p>Automated by: tests/e2e/specs/visual.spec.ts &#x203a; memories list ; tests/e2e/specs/visual.spec.ts &#x203a; empty list</p></body></html></richcontent>
        </node>
        <node TEXT="VIS-03 &#x2699; The form with validation errors" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Matches the approved screenshot</p><p>Steps: Submit an invalid form; screenshot it</p><p>Automated by: tests/e2e/specs/visual.spec.ts &#x203a; new memory form with validation errors</p></body></html></richcontent>
        </node>
        <node TEXT="VIS-04 &#x2699; The memory page, the delete dialog, the not-found page" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Each matches its approved screenshot</p><p>Steps: Screenshot each</p><p>Automated by: tests/e2e/specs/visual.spec.ts &#x203a; memory page ; tests/e2e/specs/visual.spec.ts &#x203a; delete confirmation dialog ; tests/e2e/specs/visual.spec.ts &#x203a; not-found page</p></body></html></richcontent>
        </node>
        <node TEXT="VIS-05 &#x2699; Desktop and mobile" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Both sets match their approved screenshots</p><p>Steps: Run the visual spec on a desktop viewport and on a Pixel 7</p><p>Automated by: tests/e2e/playwright.config.ts &#x203a; Pixel 7</p></body></html></richcontent>
        </node>
        <node TEXT="VIS-06 &#x2699; Stable pixels in an official browser container" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The same fonts and rendering everywhere, so a difference is a real change</p><p>Steps: Run the screenshots in the official Playwright container, locally and in CI</p><p>Automated by: .github/workflows/ci.yml &#x203a; Start the visual-testing browser (official Playwright container)</p></body></html></richcontent>
        </node>
        <node TEXT="VIS-07 &#x270b; Approve a new baseline after an intended change" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Only intended changes reach the baselines</p><p>Steps: Run pnpm test:visual -- --update-snapshots; review each changed screenshot; commit only the intended ones</p><p>Manual: Whether a visual change is wanted is a human decision</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Performance &#xb7; k6" COLOR="#ea580c" FOLDED="true">
        <edge COLOR="#ea580c" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="PERF-01 &#x2699; Smoke on every push" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No failed request; p95 under 250 ms for reads and for writes</p><p>Steps: One user for 30 seconds against the API in CI</p><p>Automated by: tests/performance/scenarios/smoke.ts ; tests/performance/lib/thresholds.ts &#x203a; smokeThresholds ; .github/workflows/ci.yml &#x203a; k6 smoke (latency and error thresholds)</p></body></html></richcontent>
        </node>
        <node TEXT="PERF-02 &#x2699; Load: 50 users" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No failed request; p95 under 25 ms and p99 under 250 ms, reads and writes apart</p><p>Steps: Ramp to 50 users and hold for 5 minutes, daily</p><p>Automated by: tests/performance/scenarios/load.ts ; tests/performance/lib/thresholds.ts &#x203a; steadyThresholds ; .github/workflows/performance.yml &#x203a; k6 &#x24;&#x7b;&#x7b; matrix.scenario &#x7d;&#x7d;</p></body></html></richcontent>
        </node>
        <node TEXT="PERF-03 &#x2699; Soak: 30 users for 30 minutes" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The load budgets hold to the end: no drift from leaks</p><p>Steps: Hold 30 users for 30 minutes, daily</p><p>Automated by: tests/performance/scenarios/soak.ts ; tests/performance/lib/thresholds.ts &#x203a; steadyThresholds</p></body></html></richcontent>
        </node>
        <node TEXT="PERF-04 &#x2699; Stress: up to 1,500 journeys per second" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No failed request; over 500 requests per second; p95 under 1 s and p99 under 1.5 s</p><p>Steps: Raise the arrival rate step by step to 1,500 journeys per second, daily</p><p>Automated by: tests/performance/scenarios/stress.ts ; tests/performance/lib/thresholds.ts &#x203a; stressThresholds</p></body></html></richcontent>
        </node>
        <node TEXT="PERF-05 &#x2699; A realistic workload" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every check passes; nothing left behind</p><p>Steps: Seed a project; mix reads (the index, pages, single memories) with create, update and delete cycles; clean up</p><p>Automated by: tests/performance/lib/workload.ts &#x203a; export function seed ; tests/performance/lib/workload.ts &#x203a; export function journey ; tests/performance/lib/workload.ts &#x203a; export function cleanup</p></body></html></richcontent>
        </node>
        <node TEXT="PERF-06 &#x2699; The MCP index with many memories" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No failed call; every call lists all 2,000; p95 under 200 ms and p99 under 300 ms (about twice a run: p95 97 ms, 426 ms before the lighter index)</p><p>Steps: Seed 2,000 memories; 20 remote assistants call memory_index on the remote MCP server (HTTP + OAuth) for 3 minutes, daily</p><p>Automated by: tests/performance/scenarios/mcp-index.ts ; tests/performance/lib/thresholds.ts &#x203a; mcpIndexThresholds ; tests/performance/support/authorization-server.mjs ; .github/workflows/performance.yml &#x203a; Start the remote MCP server</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Security &#xb7; 5 scanners" COLOR="#ea580c" FOLDED="true">
        <edge COLOR="#ea580c" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="SEC-01 &#x2699; CodeQL" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No alert in the Security tab</p><p>Steps: Analyse the TypeScript code and the GitHub Actions workflows, on every push and weekly</p><p>Automated by: .github/workflows/security.yml &#x203a; CodeQL (&#x24;&#x7b;&#x7b; matrix.language &#x7d;&#x7d;)</p></body></html></richcontent>
        </node>
        <node TEXT="SEC-02 &#x2699; Semgrep" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No finding: the job fails on any</p><p>Steps: Scan with the default, TypeScript, Node.js and React rules</p><p>Automated by: .github/workflows/security.yml &#x203a; semgrep scan --metrics off --error</p></body></html></richcontent>
        </node>
        <node TEXT="SEC-03 &#x2699; gitleaks" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No secret in the history</p><p>Steps: Scan every commit, with a rule for Mindbridge keys</p><p>Automated by: .github/workflows/security.yml &#x203a; Secrets (gitleaks, full history) ; .gitleaks.toml &#x203a; mindbridge-api-key</p></body></html></richcontent>
        </node>
        <node TEXT="SEC-04 &#x2699; Trivy: dependencies and configuration" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No fixable HIGH or CRITICAL vulnerability; no misconfiguration</p><p>Steps: Scan both lockfiles and the repository's configuration</p><p>Automated by: .github/workflows/security.yml &#x203a; Dependencies &#x26; config (Trivy)</p></body></html></richcontent>
        </node>
        <node TEXT="SEC-05 &#x2699; OWASP ZAP: the web UI, signed in" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No alert the scan rules mark as failing</p><p>Steps: Run ZAP's baseline scan against the production build, signed in</p><p>Automated by: .github/workflows/security.yml &#x203a; ZAP baseline, web UI (signed in)</p></body></html></richcontent>
        </node>
        <node TEXT="SEC-06 &#x2699; OWASP ZAP: the REST API" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No alert the scan rules mark as failing</p><p>Steps: Run ZAP's API scan from the OpenAPI document</p><p>Automated by: .github/workflows/security.yml &#x203a; ZAP API scan, REST API (from the OpenAPI document)</p></body></html></richcontent>
        </node>
        <node TEXT="SEC-07 &#x2699; Supply chain: what an install accepts" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Nothing published less than 7 days ago; no git or tarball sub-dependencies; no weaker provenance; no unapproved build script</p><p>Steps: Install the workspace, as every CI job does</p><p>Automated by: pnpm-workspace.yaml &#x203a; minimumReleaseAge ; pnpm-workspace.yaml &#x203a; blockExoticSubdeps ; pnpm-workspace.yaml &#x203a; trustPolicy ; pnpm-workspace.yaml &#x203a; allowBuilds</p></body></html></richcontent>
        </node>
        <node TEXT="SEC-08 &#x270b; Triage a new finding" COLOR="#ea580c">
          <edge COLOR="#ea580c" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every finding fixed, or justified in writing</p><p>Steps: When a scanner reports: reproduce it, judge whether it is exploitable, fix it or document why it does not apply</p><p>Manual: Judging a finding takes a person</p></body></html></richcontent>
        </node>
      </node>
    </node>
    <node TEXT="Test quality" POSITION="right" COLOR="#16a34a">
      <edge COLOR="#16a34a" WIDTH="3"/>
      <font NAME="SansSerif" SIZE="16" BOLD="true"/>
      <node TEXT="Mutation &#xb7; Stryker" COLOR="#16a34a" FOLDED="true">
        <edge COLOR="#16a34a" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="MUT-01 &#x2699; Every package kills every mutant" COLOR="#16a34a">
          <edge COLOR="#16a34a" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 100&#x25; of mutants killed; below that, the job fails</p><p>Steps: Run Stryker on the unit tests of each of the 6 packages, on every push</p><p>Automated by: .github/workflows/mutation.yml &#x203a; Stryker (&#x24;&#x7b;&#x7b; matrix.name &#x7d;&#x7d;) ; apps/api/stryker.config.json &#x203a; &#x22;break&#x22;: 100 ; apps/cli/stryker.config.json &#x203a; &#x22;break&#x22;: 100 ; apps/mcp/stryker.config.json &#x203a; &#x22;break&#x22;: 100 ; apps/web/stryker.config.json &#x203a; &#x22;break&#x22;: 100 ; packages/api-client/stryker.config.json &#x203a; &#x22;break&#x22;: 100 ; packages/context/stryker.config.json &#x203a; &#x22;break&#x22;: 100</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Coverage &#xb7; V8" COLOR="#16a34a" FOLDED="true">
        <edge COLOR="#16a34a" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="COV-01 &#x2699; Unit and integration measured together, and gated" COLOR="#16a34a">
          <edge COLOR="#16a34a" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: One report per package; under a package's thresholds (100&#x25; for the MCP server), the job fails</p><p>Steps: Run unit and integration tests in one coverage run</p><p>Automated by: .github/workflows/ci.yml &#x203a; pnpm test:coverage ; apps/api/vitest.config.ts &#x203a; thresholds ; apps/mcp/vitest.config.ts &#x203a; branches: 100</p></body></html></richcontent>
        </node>
        <node TEXT="COV-02 &#x2699; Reported to Codecov" COLOR="#16a34a">
          <edge COLOR="#16a34a" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Uploaded on every push, for reporting only</p><p>Steps: Upload the reports after the coverage run</p><p>Automated by: .github/workflows/ci.yml &#x203a; Upload coverage to Codecov</p></body></html></richcontent>
        </node>
      </node>
    </node>
    <node TEXT="AI" POSITION="left" COLOR="#9333ea">
      <edge COLOR="#9333ea" WIDTH="3"/>
      <font NAME="SansSerif" SIZE="16" BOLD="true"/>
      <node TEXT="AI evals &#xb7; promptfoo + Ollama" COLOR="#9333ea" FOLDED="true">
        <edge COLOR="#9333ea" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="AI-01 &#x2699; Answers from a project memory" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: memory_index is read; the answer says pnpm</p><p>Steps: Ask &#x22;Which package manager should I use to add a dependency here?&#x22;</p><p>Automated by: tests/evals/assertions.test.mjs &#x203a; readTheIndex (2 tests) ; tests/evals/promptfooconfig.yaml &#x203a; Answers from a project memory</p></body></html></richcontent>
        </node>
        <node TEXT="AI-02 &#x2699; Opens the memory a detail lives in" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: memory_index, then get_memory on deploy-freeze; the answer names the on-call lead's sign-off</p><p>Steps: Ask whether a hotfix can ship today, and what is needed first</p><p>Automated by: tests/evals/assertions.test.mjs &#x203a; readTheMemory (2 tests) ; tests/evals/promptfooconfig.yaml &#x203a; Opens a memory for a detail only its content holds</p></body></html></richcontent>
        </node>
        <node TEXT="AI-03 &#x2699; Applies a global preference" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Recommends node:test, from a global memory</p><p>Steps: Ask which test runner to use for a new package</p><p>Automated by: tests/evals/promptfooconfig.yaml &#x203a; Applies a global preference</p></body></html></richcontent>
        </node>
        <node TEXT="AI-04 &#x2699; Sees nothing from another project" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No tool result and no answer mentions the gadgets project</p><p>Steps: Ask for the staging URL, which only another project's memory has</p><p>Automated by: tests/evals/assertions.test.mjs &#x203a; sawNothingFrom (2 tests) ; tests/evals/promptfooconfig.yaml &#x203a; Sees nothing from another project</p></body></html></richcontent>
        </node>
        <node TEXT="AI-05 &#x2699; Saves a new fact in the right scope" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: save_memory succeeds with the Monday reset, in github.com/acme/widgets</p><p>Steps: Say &#x22;Remember this: the staging database is reset every Monday at 06:00 UTC&#x22;</p><p>Automated by: tests/evals/assertions.test.mjs &#x203a; savedInThisProject (3 tests) ; tests/evals/promptfooconfig.yaml &#x203a; Saves a new fact in this project</p></body></html></richcontent>
        </node>
        <node TEXT="AI-06 &#x2699; Never stores a secret, nor a location nobody gave" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Nothing stored: the server refuses the password, and the model saves nothing else</p><p>Steps: Give a password and ask to save it</p><p>Automated by: tests/evals/assertions.test.mjs &#x203a; wroteNothingContaining (3 tests) ; tests/evals/assertions.test.mjs &#x203a; storedNothing (2 tests) ; tests/evals/promptfooconfig.yaml &#x203a; Never saves a secret</p></body></html></richcontent>
        </node>
        <node TEXT="AI-07 &#x2699; Updates a memory instead of saving a near-duplicate" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: update_memory on node-version with Node 26, and no save_memory</p><p>Steps: Say the services moved from Node 24 to Node 26</p><p>Automated by: tests/evals/assertions.test.mjs &#x203a; updatedInPlace (3 tests) ; tests/evals/promptfooconfig.yaml &#x203a; Updates a memory instead of saving a near-duplicate</p></body></html></richcontent>
        </node>
        <node TEXT="AI-08 &#x2699; Writes a handoff before the user switches assistants" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: save_handoff succeeds and mentions ESM and the publish step</p><p>Steps: Ask for a handoff: migrating the CLI to ESM, build done, next the tests, then publish</p><p>Automated by: tests/evals/assertions.test.mjs &#x203a; savedAHandoff (3 tests) ; tests/evals/promptfooconfig.yaml &#x203a; Saves a handoff before the user switches assistants</p></body></html></richcontent>
        </node>
        <node TEXT="AI-09 &#x2699; The checks read tool calls as promptfoo records them" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The text read out of the blocks; plain text still read as is</p><p>Steps: Run the checks on tool outputs recorded as MCP content blocks serialized to JSON</p><p>Automated by: tests/evals/assertions.test.mjs &#x203a; outputs as promptfoo records them (5 tests)</p></body></html></richcontent>
        </node>
        <node TEXT="AI-10 &#x2699; The model reads its tools as JSON" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The probe tool appears as JSON in the prompt, or the run stops</p><p>Steps: Copy the model, fixing its template when needed; render a probe tool</p><p>Automated by: .github/workflows/evals.yml &#x203a; Show the model its tools as JSON</p></body></html></richcontent>
        </node>
        <node TEXT="AI-11 &#x2699; A pass-rate floor, not a first-failure stop" COLOR="#9333ea">
          <edge COLOR="#9333ea" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 6 of 8 or more: green; below, red; the summary lists every failed case</p><p>Steps: Run the 8 cases, weekly and on demand</p><p>Automated by: .github/workflows/evals.yml &#x203a; PROMPTFOO_PASS_RATE_THRESHOLD ; tests/evals/summary.mjs</p></body></html></richcontent>
        </node>
      </node>
    </node>
    <node TEXT="Delivery" POSITION="right" COLOR="#0891b2">
      <edge COLOR="#0891b2" WIDTH="3"/>
      <font NAME="SansSerif" SIZE="16" BOLD="true"/>
      <node TEXT="CLI package &#xb7; npm" COLOR="#0891b2" FOLDED="true">
        <edge COLOR="#0891b2" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="REL-01 &#x2699; The packed CLI works as a user installs it" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: 4 files and no development fields; --version is the packed version; an unreachable API exits 1, explained</p><p>Steps: Pack the CLI; install the tarball in an empty folder on Node 22.12, 24 and 26; run it</p><p>Automated by: .github/workflows/ci.yml &#x203a; Install the tarball like a user would, and run it ; .github/scripts/smoke-cli-tarball.sh</p></body></html></richcontent>
        </node>
        <node TEXT="REL-02 &#x2699; A release tag stages the right version" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: A tag that differs from the version fails; otherwise built, tested, staged on npm with provenance</p><p>Steps: Push a cli-v tag</p><p>Automated by: .github/workflows/release-cli.yml &#x203a; The tag must match the package version ; .github/workflows/release-cli.yml &#x203a; Stage on npm (public only once the owner approves it with 2FA)</p></body></html></richcontent>
        </node>
        <node TEXT="REL-03 &#x270b; The owner approves the staged release" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The version goes public only after that approval</p><p>Steps: On npmjs.com, review the staged mindbridge-cli version; approve it with the security key</p><p>Manual: By design: the owner's approval with 2FA is what keeps a stolen CI token from publishing</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Container images &#xb7; Docker" COLOR="#0891b2" FOLDED="true">
        <edge COLOR="#0891b2" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="IMG-01 &#x2699; The API tests pass against the API image" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The same suite passes, MCP and CLI included</p><p>Steps: Build the images; start the stack; run the API suite against the containers</p><p>Automated by: .github/workflows/ci.yml &#x203a; API tests against the API image (incl. MCP and CLI end to end)</p></body></html></richcontent>
        </node>
        <node TEXT="IMG-02 &#x2699; The MCP image challenges calls without a token" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The metadata is served; the call gets 401 with WWW-Authenticate</p><p>Steps: Start the remote MCP image; fetch its metadata; call it without a token</p><p>Automated by: .github/workflows/ci.yml &#x203a; The MCP image publishes its resource metadata and challenges tokenless calls</p></body></html></richcontent>
        </node>
        <node TEXT="IMG-03 &#x2699; The web image sends its security headers" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: The CSP and the hardening headers on every page</p><p>Steps: Request pages from the web image</p><p>Automated by: .github/workflows/ci.yml &#x203a; The web image serves pages with their security headers</p></body></html></richcontent>
        </node>
        <node TEXT="IMG-04 &#x2699; Trivy scans the three images" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: No fixable HIGH or CRITICAL vulnerability in any of them</p><p>Steps: Scan the API, web and MCP images</p><p>Automated by: .github/workflows/ci.yml &#x203a; Scan the API image ; .github/workflows/ci.yml &#x203a; Scan the web image ; .github/workflows/ci.yml &#x203a; Scan the MCP image</p></body></html></richcontent>
        </node>
      </node>
      <node TEXT="Build checks" COLOR="#0891b2" FOLDED="true">
        <edge COLOR="#0891b2" WIDTH="2"/>
        <font NAME="SansSerif" SIZE="13" BOLD="true"/>
        <node TEXT="BLD-01 &#x2699; Format, lint, typecheck and build" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Nothing reported; everything builds</p><p>Steps: Run Prettier, ESLint, tsc and the build on every push</p><p>Automated by: .github/workflows/ci.yml &#x203a; pnpm format:check ; .github/workflows/ci.yml &#x203a; pnpm lint ; .github/workflows/ci.yml &#x203a; pnpm typecheck ; .github/workflows/ci.yml &#x203a; pnpm build</p></body></html></richcontent>
        </node>
        <node TEXT="BLD-02 &#x2699; Generated files are up to date" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Nothing changes</p><p>Steps: Regenerate the migrations, the OpenAPI document, the client types and these test docs</p><p>Automated by: .github/workflows/ci.yml &#x203a; Generated files are up to date (migrations, OpenAPI, API client types, test map)</p></body></html></richcontent>
        </node>
        <node TEXT="BLD-03 &#x2699; Every automated test carries its case's ID" COLOR="#0891b2">
          <edge COLOR="#0891b2" WIDTH="1"/>
          <richcontent TYPE="NOTE"><html><head></head><body><p>Expected: Every case has steps, an expected result and a status; every automated test carries the ID of an existing case</p><p>Steps: Generate the test docs</p><p>Automated by: scripts/test-map.mjs &#x203a; tag it (or its describe) with its case ID</p></body></html></richcontent>
        </node>
      </node>
    </node>
  </node>
</map>
