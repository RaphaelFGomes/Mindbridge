import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { expect, test } from '../fixtures.js';
import type { Memory } from '../support/memories-client.js';

/**
 * End to end: the built remote MCP server (dist/http.js) as an OAuth resource
 * server in front of the real API, with a fake authorization server issuing
 * the tokens. What a remote client (ChatGPT) goes through, step by step.
 */
const initialize = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'api-tests', version: '0.0.0' },
  },
};

test.describe('Remote MCP server (HTTP + OAuth)', () => {
  test(
    'a client without a token is pointed, step by step, to where it can get one',
    { tag: '@BB-08' },
    async ({ request, remoteMcp }) => {
      const challenge = await request.post(remoteMcp.url, { data: initialize });
      expect(challenge.status()).toBe(401);
      const header = challenge.headers()['www-authenticate'] ?? '';
      const metadataUrl = /resource_metadata="([^"]+)"/.exec(header)?.[1];
      expect(metadataUrl).toBe(
        remoteMcp.url.replace('/mcp', '/.well-known/oauth-protected-resource/mcp'),
      );
      expect(header).toContain('scope="memories"');

      // RFC 9728: the resource names its authorization server...
      const metadata = await request.get(metadataUrl ?? '');
      expect(await metadata.json()).toMatchObject({
        resource: remoteMcp.url,
        authorization_servers: [remoteMcp.issuer],
        scopes_supported: ['memories'],
      });
      // ...whose own metadata (RFC 8414) the client reads next.
      const authorizationServer = await request.get(
        `${remoteMcp.issuer}/.well-known/oauth-authorization-server`,
      );
      expect(await authorizationServer.json()).toMatchObject({ issuer: remoteMcp.issuer });
    },
  );

  test(
    "with the owner's token, the tools work and what they save is stored by the API",
    { tag: '@BB-08' },
    async ({ remoteMcp, memories }) => {
      const client = new Client({ name: 'api-tests', version: '0.0.0' });
      await client.connect(
        new StreamableHTTPClientTransport(new URL(remoteMcp.url), {
          requestInit: {
            headers: { authorization: `Bearer ${await remoteMcp.token()}` },
          },
        }),
      );
      try {
        const { tools } = await client.listTools();
        expect(tools.map((tool) => tool.name)).toContain('save_memory');

        const saved = (await client.callTool({
          name: 'save_memory',
          arguments: {
            type: 'project',
            name: 'remote-session',
            description: 'Saved from a remote assistant',
            content: 'Through Streamable HTTP, with an OAuth token.',
          },
        })) as CallToolResult;
        expect(saved.isError, JSON.stringify(saved.content)).toBeFalsy();
        const memory = (saved.structuredContent as { memory: Memory }).memory;
        memories.track(memory.id);

        const stored = await memories.listOk({ project: remoteMcp.project, includeGlobal: false });
        expect(stored.items).toContainEqual(memory);
        expect(memory.project).toBe(remoteMcp.project);
      } finally {
        await client.close();
      }
    },
  );

  test(
    'refuses every token that is not a valid one for its owner',
    { tag: '@BB-08' },
    async ({ request, remoteMcp }) => {
      const now = Math.floor(Date.now() / 1000);
      const cases = [
        {
          why: "someone else's",
          claims: { sub: 'user_stranger' },
          status: 403,
          error: 'insufficient_scope',
        },
        {
          why: 'without the scope',
          claims: { scope: 'profile' },
          status: 403,
          error: 'insufficient_scope',
        },
        { why: 'expired', claims: { exp: now - 120 }, status: 401, error: 'invalid_token' },
        {
          why: 'for another resource',
          claims: { aud: 'https://other.example.com/mcp' },
          status: 401,
          error: 'invalid_token',
        },
      ];
      for (const { why, claims, status, error } of cases) {
        const token = await remoteMcp.token(claims);
        const response = await request.post(remoteMcp.url, {
          headers: { authorization: `Bearer ${token}` },
          data: initialize,
        });
        expect(response.status(), why).toBe(status);
        expect(response.headers()['www-authenticate'], why).toContain(`error="${error}"`);
      }

      const forged = await remoteMcp.token({}, { forged: true });
      const response = await request.post(remoteMcp.url, {
        headers: { authorization: `Bearer ${forged}` },
        data: initialize,
      });
      expect(response.status()).toBe(401);
      expect(response.headers()['www-authenticate']).toContain(
        'error_description="The token is not signed by the authorization server."',
      );
    },
  );

  test(
    'refuses web pages from other origins, even with a valid token (DNS rebinding)',
    { tag: '@BB-08' },
    async ({ request, remoteMcp }) => {
      const response = await request.post(remoteMcp.url, {
        headers: {
          authorization: `Bearer ${await remoteMcp.token()}`,
          origin: 'https://evil.example.com',
        },
        data: initialize,
      });
      expect(response.status()).toBe(403);
    },
  );
});
