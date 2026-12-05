# Remote MCP server (ChatGPT and other remote clients)

`apps/mcp/dist/http.js` serves the same tools as the local (stdio) server over
Streamable HTTP, for clients that only reach MCP servers on the internet, such
as ChatGPT. It is an OAuth 2.1 resource server: it never handles passwords or
logins. An authorization server signs the user in and issues the tokens; the
MCP server checks every token, then calls the Mindbridge API with its own API
key.

```text
ChatGPT ──(1) POST /mcp, no token──────────────▶ MCP server: 401 + where to sign in
        ──(2) /.well-known/oauth-protected-resource/mcp ─▶ the authorization server
        ──(3) registers itself, signs you in ─────▶ authorization server (Auth0...)
        ──(4) POST /mcp, Bearer <JWT> ─────────▶ MCP server ──API key──▶ Mindbridge API
```

The server accepts a token only if it is signed by the authorization server's
published keys, issued by the configured issuer, for this server (audience),
unexpired, and **for the configured subject**: an instance serves its owner,
even when other people can sign in at the provider.

## Choosing an authorization server

It must offer, in its metadata, what the MCP authorization specification asks
of it: the authorization code flow with PKCE (S256), signing keys (JWKS), and
a way for clients to register themselves. ChatGPT registers with **Dynamic
Client Registration (DCR)**; newer clients may use Client ID Metadata
Documents (CIMD) instead. It must also issue **JWT** access tokens whose
audience is the MCP server's URL.

Check a provider before connecting anything:

```bash
pnpm turbo run build --filter @mindbridge/mcp
NODE_USE_ENV_PROXY=1 pnpm --filter @mindbridge/mcp check:issuer https://<issuer>/
```

Every line must start with ✓. `NODE_USE_ENV_PROXY=1` is only needed behind an
HTTP proxy. The issuer must be written exactly as the provider's metadata
states it, trailing slash included.

## Auth0

OpenAI's own example of an authenticated MCP server for ChatGPT uses Auth0
([openai-apps-sdk-examples](https://github.com/openai/openai-apps-sdk-examples/tree/main/authenticated_server_python)).
Labels below may move around in Auth0's dashboard; the settings are what matter.

1. **Create a tenant.** Its issuer is `https://<tenant>.<region>.auth0.com/`.
2. **Create an API** (Applications → APIs → Create API). Identifier: the MCP
   server's public URL, e.g. `https://mcp.example.com/mcp`. It becomes the
   tokens' audience. Signing algorithm: RS256.
3. **Make it the default audience** (Settings → General → API Authorization
   Settings → Default Audience). Clients like ChatGPT don't always ask for an
   audience; without a default, Auth0 issues opaque tokens the server can't
   check.
4. **Enable Dynamic Client Registration** (Settings → Advanced → OIDC Dynamic
   Application Registration), so ChatGPT can register itself.
5. **Add GitHub sign-in** (Authentication → Social → GitHub), preferably with
   your own GitHub OAuth app, then **promote the connection to domain level**
   so dynamically registered clients can use it.
6. **Optional, defense in depth: let only you sign in** (Actions → Triggers →
   post-login), with your user id stored as the Action secret `OWNER_USER_ID`:

   ```js
   exports.onExecutePostLogin = async (event, api) => {
     if (event.user.user_id !== event.secrets.OWNER_USER_ID) {
       api.access.deny('This Mindbridge instance is private.');
     }
   };
   ```

   The MCP server refuses other subjects anyway (403).

7. **Find your subject** after signing in once: User Management → Users →
   you → `user_id`, e.g. `github|1234567`.
8. **Check it:** `check:issuer https://<tenant>.<region>.auth0.com/` must pass,
   with a registration endpoint listed.

## Server settings

| Variable                         | Value                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| `MINDBRIDGE_MCP_PUBLIC_URL`      | The endpoint as clients reach it (= the Auth0 API identifier)                            |
| `MINDBRIDGE_OAUTH_ISSUER`        | `https://<tenant>.<region>.auth0.com/`, trailing slash included                          |
| `MINDBRIDGE_OAUTH_SUBJECT`       | Your `user_id`, e.g. `github\|1234567`                                                   |
| `MINDBRIDGE_OAUTH_AUDIENCE`      | Unset: the public URL. Set it only if the API identifier differs                         |
| `MINDBRIDGE_OAUTH_SCOPE`         | Unset, or a permission defined on the Auth0 API (then advertised to clients)             |
| `MINDBRIDGE_API_URL`             | The Mindbridge API, as the MCP server reaches it                                         |
| `MINDBRIDGE_API_KEY`             | A key of its own: `pnpm keys:create --name remote-mcp`                                   |
| `MINDBRIDGE_PROJECT`             | Optional: remote clients have no git repository, so memories are global otherwise        |
| `MINDBRIDGE_MCP_ALLOWED_ORIGINS` | Unset; browser clients you trust while testing (e.g. the MCP Inspector), comma-separated |
| `HOST`, `PORT`, `LOG_LEVEL`      | Default `127.0.0.1`, `4200`, `info` (`0.0.0.0` in the container image)                   |

The keys are fetched on the first token, so the server starts even while the
authorization server is unreachable.
