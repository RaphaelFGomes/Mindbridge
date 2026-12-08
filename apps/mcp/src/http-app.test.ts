import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { FetchLike } from '@modelcontextprotocol/sdk/shared/transport.js';
import { createApiClient } from '@mindbridge/api-client';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildHttpApp, type HttpAppOptions } from './http-app.js';
import { TokenError } from './oauth.js';

const PUBLIC_URL = 'https://mcp.example.com/mcp';
const ISSUER = 'https://auth.example.com';
const SERVICE_KEY = `mb_${'s'.repeat(43)}`;
const METADATA_URL = 'https://mcp.example.com/.well-known/oauth-protected-resource/mcp';

/** The API behind the MCP server: records requests, answers an empty list. */
function fakeApi() {
  const requests: string[] = [];
  const api = createApiClient({
    baseUrl: 'http://api.test',
    apiKey: SERVICE_KEY,
    fetch: (request) => {
      requests.push(
        `${request.method} ${new URL(request.url).pathname} ${request.headers.get('authorization') ?? ''}`,
      );
      return Promise.resolve(
        new Response(JSON.stringify({ items: [], total: 0, limit: 100, offset: 0 }), {
          headers: { 'content-type': 'application/json' },
        }),
      );
    },
  });
  return { api, requests };
}

/** Tokens the fake verifier knows. */
function verifyToken(token: string): Promise<void> {
  if (token === 'owner') return Promise.resolve();
  if (token === 'stranger') {
    return Promise.reject(
      new TokenError(403, 'insufficient_scope', 'This Mindbridge instance serves another account.'),
    );
  }
  if (token === 'broken') return Promise.reject(new Error('JWKS endpoint unreachable'));
  return Promise.reject(new TokenError(401, 'invalid_token', 'The token has expired.'));
}

const apps: FastifyInstance[] = [];

function build(overrides: Partial<HttpAppOptions> = {}) {
  const { api, requests } = fakeApi();
  const app = buildHttpApp({
    api,
    project: null,
    verifyToken,
    publicUrl: PUBLIC_URL,
    issuer: ISSUER,
    scope: 'memories',
    allowedOrigins: ['https://inspector.example.com'],
    ...overrides,
  });
  apps.push(app);
  return { app, requests };
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

/** A fetch that reaches the app in-process, so the real MCP client can talk to it. */
function injectFetch(app: FastifyInstance): FetchLike {
  return async (url, init) => {
    const target = new URL(url);
    const response = await app.inject({
      method: init?.method ?? 'GET',
      url: target.pathname + target.search,
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      ...(typeof init?.body === 'string' && { payload: init.body }),
    });
    const headers = new Headers();
    for (const [name, value] of Object.entries(response.headers)) {
      if (value !== undefined) headers.set(name, String(value));
    }
    return new Response(response.body === '' ? null : response.body, {
      status: response.statusCode,
      headers,
    });
  };
}

const post = (app: FastifyInstance, headers: Record<string, string> = {}, payload: unknown = {}) =>
  app.inject({ method: 'POST', url: '/mcp', headers, payload: payload as object });

describe('Protected Resource Metadata (RFC 9728)', { tags: ['U-MCP-12'] }, () => {
  it('describes the resource and its authorization server, at both well-known paths', async () => {
    const { app } = build();
    for (const url of [
      '/.well-known/oauth-protected-resource/mcp',
      '/.well-known/oauth-protected-resource',
    ]) {
      const response = await app.inject({ url });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        resource: PUBLIC_URL,
        authorization_servers: [ISSUER],
        bearer_methods_supported: ['header'],
        resource_name: 'Mindbridge',
        scopes_supported: ['memories'],
      });
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.headers['x-content-type-options']).toBe('nosniff');
    }
  });

  it('lists no scopes when none is required, and handles an endpoint at the root', async () => {
    const { app } = build({ scope: undefined, publicUrl: 'https://mcp.example.com/' });
    const response = await app.inject({ url: '/.well-known/oauth-protected-resource' });
    expect(response.json()).toEqual({
      resource: 'https://mcp.example.com/',
      authorization_servers: [ISSUER],
      bearer_methods_supported: ['header'],
      resource_name: 'Mindbridge',
    });
    const challenge = await app.inject({ method: 'POST', url: '/', payload: {} });
    expect(challenge.statusCode).toBe(401);
    expect(challenge.headers['www-authenticate']).toBe(
      'Bearer resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource"',
    );
  });
});

describe('bearer tokens', { tags: ['U-MCP-13'] }, () => {
  it('challenges a request without a token, pointing to the metadata', async () => {
    const { app, requests } = build();
    const response = await post(app);
    expect(response.statusCode).toBe(401);
    expect(response.headers['www-authenticate']).toBe(
      `Bearer resource_metadata="${METADATA_URL}", scope="memories"`,
    );
    expect(response.json()).toEqual({
      jsonrpc: '2.0',
      error: { code: -32001, message: 'Authentication required.' },
      id: null,
    });
    expect(requests).toEqual([]);
  });

  it.each(['Basic b3duZXI6eA==', 'Bearer', 'Bearer two words', 'owner', 'Token Bearer owner'])(
    'treats "Authorization: %s" as no token',
    async (authorization) => {
      const response = await post(build().app, { authorization });
      expect(response.statusCode).toBe(401);
      expect(response.headers['www-authenticate']).toBe(
        `Bearer resource_metadata="${METADATA_URL}", scope="memories"`,
      );
    },
  );

  it('accepts the scheme in any case', async () => {
    const response = await post(build().app, { authorization: 'bearer owner' });
    expect(response.statusCode).not.toBe(401);
  });

  it('says why a token was refused', async () => {
    const { app } = build();
    const expired = await post(app, { authorization: 'Bearer expired' });
    expect(expired.statusCode).toBe(401);
    expect(expired.headers['www-authenticate']).toBe(
      `Bearer resource_metadata="${METADATA_URL}", scope="memories", error="invalid_token", error_description="The token has expired."`,
    );
    expect(expired.json()).toMatchObject({
      error: { code: -32001, message: 'The token has expired.' },
    });

    const stranger = await post(app, { authorization: 'Bearer stranger' });
    expect(stranger.statusCode).toBe(403);
    expect(stranger.headers['www-authenticate']).toContain('error="insufficient_scope"');
  });

  it('logs unexpected failures, not refused tokens', async () => {
    const logs: string[] = [];
    const { app } = build({
      logger: { level: 'error', stream: { write: (line: string) => logs.push(line) } },
    });
    await post(app, { authorization: 'Bearer expired' });
    await app.inject({
      method: 'POST',
      url: '/mcp',
      headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
      payload: '{"jsonrpc":',
    });
    expect(logs).toEqual([]);
    await post(app, { authorization: 'Bearer broken' });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain('"msg":"Unhandled error"');
    expect(logs[0]).toContain('JWKS endpoint unreachable');
  });

  it("doesn't leak an unexpected failure", async () => {
    const response = await post(build().app, { authorization: 'Bearer broken' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      jsonrpc: '2.0',
      error: { code: -32603, message: 'Internal error.' },
      id: null,
    });
  });
});

describe('transport rules', { tags: ['U-MCP-16'] }, () => {
  it('refuses browser origins it does not know (DNS rebinding), on every route', async () => {
    const { app } = build();
    for (const url of ['/mcp', '/.well-known/oauth-protected-resource', '/health']) {
      const response = await app.inject({
        method: 'GET',
        url,
        headers: { origin: 'https://evil.example.com' },
      });
      expect(response.statusCode, url).toBe(403);
      expect(response.json()).toEqual({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Origin https://evil.example.com is not allowed.' },
        id: null,
      });
    }
    const allowed = await app.inject({
      url: '/health',
      headers: { origin: 'https://inspector.example.com' },
    });
    expect(allowed.json()).toEqual({ status: 'ok' });
  });

  it('answers allowed browser origins with CORS headers, the transport included', async () => {
    const { app } = build();
    const origin = 'https://inspector.example.com';
    const cors = {
      'access-control-allow-origin': origin,
      vary: 'Origin',
      'access-control-expose-headers': 'WWW-Authenticate, Mcp-Protocol-Version',
    };

    const metadata = await app.inject({
      url: '/.well-known/oauth-protected-resource/mcp',
      headers: { origin },
    });
    expect(metadata.headers).toMatchObject(cors);

    const challenge = await post(app, { origin });
    expect(challenge.statusCode).toBe(401);
    expect(challenge.headers).toMatchObject(cors);

    const call = await post(
      app,
      { origin, authorization: 'Bearer owner', accept: 'application/json, text/event-stream' },
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-11-25',
          capabilities: {},
          clientInfo: { name: 'web', version: '0' },
        },
      },
    );
    expect(call.statusCode).toBe(200);
    expect(call.headers).toMatchObject(cors);

    const anonymous = await app.inject({ url: '/health' });
    expect(anonymous.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers the CORS preflight of an allowed origin, and refuses others', async () => {
    const { app } = build();
    const preflight = await app.inject({
      method: 'OPTIONS',
      url: '/mcp',
      headers: { origin: 'https://inspector.example.com', 'access-control-request-method': 'POST' },
    });
    expect(preflight.statusCode).toBe(204);
    expect(preflight.headers).toMatchObject({
      'access-control-allow-origin': 'https://inspector.example.com',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'Authorization, Content-Type, Accept, Mcp-Protocol-Version',
      'access-control-max-age': '600',
    });
    expect(preflight.body).toBe('');

    const stranger = await app.inject({
      method: 'OPTIONS',
      url: '/mcp',
      headers: { origin: 'https://evil.example.com', 'access-control-request-method': 'POST' },
    });
    expect(stranger.statusCode).toBe(403);
    expect(stranger.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('is stateless: POST only', async () => {
    const { app } = build();
    for (const method of ['GET', 'DELETE'] as const) {
      const response = await app.inject({ method, url: '/mcp' });
      expect(response.statusCode).toBe(405);
      expect(response.headers.allow).toBe('POST');
      expect(response.json()).toEqual({
        jsonrpc: '2.0',
        error: {
          code: -32000,
          message: 'Method not allowed: this server is stateless, POST only.',
        },
        id: null,
      });
    }
  });

  it('answers malformed JSON with a JSON-RPC error', async () => {
    const response = await build().app.inject({
      method: 'POST',
      url: '/mcp',
      headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
      payload: '{"jsonrpc":',
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ jsonrpc: '2.0', error: { code: -32600 }, id: null });
    expect(response.json<{ error: { message: string } }>().error.message).toMatch(
      /^Invalid request: /,
    );
  });
});

describe('MCP over HTTP', { tags: ['U-MCP-17'] }, () => {
  async function connect(app: FastifyInstance, token = 'owner') {
    const client = new Client({ name: 'http-tests', version: '0.0.0' });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(PUBLIC_URL), {
        fetch: injectFetch(app),
        requestInit: { headers: { authorization: `Bearer ${token}` } },
      }),
    );
    return client;
  }

  it('serves the same tools as the stdio server, calling the API with its service key', async () => {
    const { app, requests } = build();
    const client = await connect(app);

    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'delete_memory',
      'get_memory',
      'memory_index',
      'save_handoff',
      'save_memory',
      'update_memory',
    ]);
    expect(client.getServerVersion()?.name).toBe('mindbridge');

    const index = await client.callTool({ name: 'memory_index', arguments: {} });
    expect(index.structuredContent).toEqual({ project: null, memories: [] });
    expect(requests).toEqual([`GET /v1/memories/index Bearer ${SERVICE_KEY}`]);
    await client.close();
  });

  it('answers with no-store responses', async () => {
    const { app } = build();
    const response = await post(
      app,
      { authorization: 'Bearer owner', accept: 'application/json, text/event-stream' },
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-11-25',
          capabilities: {},
          clientInfo: { name: 'raw', version: '0.0.0' },
        },
      },
    );
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.json()).toMatchObject({
      id: 1,
      result: { serverInfo: { name: 'mindbridge' } },
    });
  });
});
