// A stand-in OAuth authorization server for the k6 MCP index scenario (Node, not
// k6): RFC 8414 metadata and a JWKS, so the remote MCP server can check tokens,
// and one token for the run, written to TOKEN_FILE before it listens. The same
// role as the fake server in tests/api/support/remote-mcp.ts, with node:crypto
// alone, since the performance package has no dependencies to sign with.
//
//   AS_PORT=4320 MCP_URL=http://127.0.0.1:4330/mcp TOKEN_FILE=token.txt \
//     node tests/performance/support/authorization-server.mjs
import { generateKeyPairSync, sign } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

/** Who the remote MCP server serves (MINDBRIDGE_OAUTH_SUBJECT) and the scope it asks for. */
export const OWNER = 'k6-owner';
export const SCOPE = 'memories';

const KID = 'k6-as-1';
const segment = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** A fresh ES256 key: its public JWKS, and tokens signed with it, valid for two hours. */
export function authority(issuer) {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwks = {
    keys: [{ ...publicKey.export({ format: 'jwk' }), kid: KID, alg: 'ES256', use: 'sig' }],
  };
  const token = (claims = {}) => {
    const now = Math.floor(Date.now() / 1000);
    const header = segment({ alg: 'ES256', kid: KID, typ: 'JWT' });
    const payload = segment({
      iss: issuer,
      sub: OWNER,
      scope: SCOPE,
      iat: now,
      exp: now + 2 * 60 * 60,
      ...claims,
    });
    // JWS wants the raw r||s signature (IEEE P1363), not DER.
    const signature = sign('sha256', Buffer.from(`${header}.${payload}`), {
      key: privateKey,
      dsaEncoding: 'ieee-p1363',
    });
    return `${header}.${payload}.${signature.toString('base64url')}`;
  };
  return { jwks, token };
}

function main() {
  const port = Number(process.env.AS_PORT ?? 4320);
  const issuer = `http://127.0.0.1:${port}`;
  const { jwks, token } = authority(issuer);
  writeFileSync(process.env.TOKEN_FILE ?? 'token.txt', token({ aud: process.env.MCP_URL }));

  const metadata = { issuer, jwks_uri: `${issuer}/jwks`, response_types_supported: ['code'] };
  createServer((request, response) => {
    const body =
      request.url === '/.well-known/oauth-authorization-server'
        ? metadata
        : request.url === '/jwks'
          ? jwks
          : undefined;
    response.writeHead(body ? 200 : 404, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body ?? { error: 'not_found' }));
  }).listen(port, '127.0.0.1', () => {
    console.log(`Stand-in authorization server on ${issuer}`);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
