import { spawn, type ChildProcess } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from 'jose';

/** The built remote MCP server, run as a deployment would run it. */
const MCP_HTTP_SERVER = fileURLToPath(new URL('../../../apps/mcp/dist/http.js', import.meta.url));

export const OWNER = 'user_owner';
export const SCOPE = 'memories';

export interface AuthorizationServer {
  issuer: string;
  /** A token for the owner, signed with the published key; claims override the defaults. */
  token: (claims?: JWTPayload, options?: { forged?: boolean }) => Promise<string>;
  close: () => Promise<void>;
}

/**
 * Just enough of an OAuth authorization server for the resource server side:
 * RFC 8414 metadata, a JWKS, and tokens signed with its key (or, when forged,
 * with a key it never published).
 */
export async function startAuthorizationServer(): Promise<AuthorizationServer> {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const forgedKey = (await generateKeyPair('ES256')).privateKey;
  const jwk = { ...(await exportJWK(publicKey)), kid: 'fake-as-1', alg: 'ES256', use: 'sig' };

  let issuer = '';
  const server: Server = createServer((request, response) => {
    const body =
      request.url === '/.well-known/oauth-authorization-server'
        ? { issuer, jwks_uri: `${issuer}/jwks`, response_types_supported: ['code'] }
        : request.url === '/jwks'
          ? { keys: [jwk] }
          : undefined;
    response.writeHead(body ? 200 : 404, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body ?? { error: 'not_found' }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  issuer = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  return {
    issuer,
    token: (claims = {}, { forged = false } = {}) => {
      const now = Math.floor(Date.now() / 1000);
      return new SignJWT({
        iss: issuer,
        sub: OWNER,
        scope: SCOPE,
        iat: now,
        exp: now + 300,
        ...claims,
      })
        .setProtectedHeader({ alg: 'ES256', kid: 'fake-as-1' })
        .sign(forged ? forgedKey : privateKey);
    },
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          resolve();
        });
      }),
  };
}

export interface RemoteMcpServer {
  /** The MCP endpoint, also the OAuth resource (the audience tokens need). */
  url: string;
  stop: () => Promise<void>;
}

/** Starts dist/http.js against the API and the authorization server; waits until it answers. */
export async function startRemoteMcp(options: {
  apiUrl: string;
  apiKey: string;
  issuer: string;
  port: number;
  project: string;
}): Promise<RemoteMcpServer> {
  const url = `http://127.0.0.1:${options.port}/mcp`;
  let output = '';
  const child: ChildProcess = spawn(process.execPath, [MCP_HTTP_SERVER], {
    // PATH and HOME plus Mindbridge settings: nothing else leaks in.
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      HOST: '127.0.0.1',
      PORT: String(options.port),
      LOG_LEVEL: 'warn',
      MINDBRIDGE_API_URL: options.apiUrl,
      MINDBRIDGE_API_KEY: options.apiKey,
      MINDBRIDGE_PROJECT: options.project,
      MINDBRIDGE_MCP_PUBLIC_URL: url,
      MINDBRIDGE_OAUTH_ISSUER: options.issuer,
      MINDBRIDGE_OAUTH_SUBJECT: OWNER,
      MINDBRIDGE_OAUTH_SCOPE: SCOPE,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout?.on('data', (chunk: Buffer) => (output += chunk.toString()));
  child.stderr?.on('data', (chunk: Buffer) => (output += chunk.toString()));

  const stop = () =>
    new Promise<void>((resolve) => {
      if (child.exitCode !== null) {
        resolve();
        return;
      }
      child.once('exit', () => {
        resolve();
      });
      child.kill('SIGTERM');
    });

  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`The remote MCP server exited:\n${output}`);
    const healthy = await fetch(`http://127.0.0.1:${options.port}/health`).then(
      (response) => response.ok,
      () => false,
    );
    if (healthy) return { url, stop };
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  await stop();
  throw new Error(`The remote MCP server did not start within 15 s:\n${output}`);
}
