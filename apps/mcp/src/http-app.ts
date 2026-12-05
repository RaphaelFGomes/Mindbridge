import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { ApiClient } from '@mindbridge/api-client';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { TokenError, type VerifyToken } from './oauth.js';
import { createServer } from './server.js';

export interface HttpAppOptions {
  api: ApiClient;
  /** Remote clients have no git repository: null unless MINDBRIDGE_PROJECT is set. */
  project: string | null;
  verifyToken: VerifyToken;
  /** The MCP endpoint as clients reach it; also the OAuth resource identifier. */
  publicUrl: string;
  issuer: string;
  scope?: string;
  /** Browser origins allowed to call (DNS rebinding protection). */
  allowedOrigins: string[];
  logger?: FastifyServerOptions['logger'];
}

/** JSON-RPC error with no request id: the request was refused before being read. */
const rpcError = (code: number, message: string) => ({
  jsonrpc: '2.0',
  error: { code, message },
  id: null,
});

const BEARER = /^Bearer ([A-Za-z0-9\-._~+/]+=*)$/i;

/**
 * The remote MCP server (Streamable HTTP, stateless) as an OAuth 2.1 resource
 * server: Protected Resource Metadata (RFC 9728), bearer tokens checked on
 * every request, the same tools as the stdio server.
 */
export function buildHttpApp(options: HttpAppOptions): FastifyInstance {
  const endpoint = new URL(options.publicUrl);
  const metadataPath = `/.well-known/oauth-protected-resource${endpoint.pathname === '/' ? '' : endpoint.pathname}`;
  const metadataUrl = new URL(metadataPath, endpoint.origin).href;
  const metadata = {
    resource: endpoint.href,
    authorization_servers: [options.issuer],
    bearer_methods_supported: ['header'],
    resource_name: 'Mindbridge',
    ...(options.scope !== undefined && { scopes_supported: [options.scope] }),
  };

  /** RFC 6750 challenge, pointing clients to the metadata (RFC 9728 §5.1). */
  const challenge = (error?: TokenError) =>
    `Bearer ${[
      `resource_metadata="${metadataUrl}"`,
      ...(options.scope === undefined ? [] : [`scope="${options.scope}"`]),
      ...(error === undefined
        ? []
        : [`error="${error.code}"`, `error_description="${error.message}"`]),
    ].join(', ')}`;

  // No logger unless one is given (Fastify's default).
  const app = Fastify({ logger: options.logger });

  app.setErrorHandler((error: { statusCode?: number; message: string }, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 500) request.log.error({ err: error }, 'Unhandled error');
    return reply
      .code(status)
      .send(
        status < 500
          ? rpcError(-32600, `Invalid request: ${error.message}`)
          : rpcError(-32603, 'Internal error.'),
      );
  });

  // DNS rebinding: a web page on another origin must not reach the server.
  // Allowed origins (browser clients such as the MCP Inspector) get CORS headers,
  // set on the raw response so the transport's own responses carry them too.
  app.addHook('onRequest', async (request, reply) => {
    const { origin } = request.headers;
    if (origin === undefined) return;
    // The header carries the configured origin that matched, never the request's text.
    let allowed: string | undefined;
    for (const candidate of options.allowedOrigins) {
      if (candidate === origin) allowed = candidate;
    }
    if (allowed === undefined) {
      await reply.code(403).send(rpcError(-32000, `Origin ${origin} is not allowed.`));
      return;
    }
    reply.raw.setHeader('access-control-allow-origin', allowed);
    reply.raw.setHeader('vary', 'Origin');
    reply.raw.setHeader('access-control-expose-headers', 'WWW-Authenticate, Mcp-Protocol-Version');
  });

  // CORS preflight.
  app.options('*', (_request, reply) =>
    reply
      .code(204)
      .header('access-control-allow-methods', 'GET, POST, OPTIONS')
      .header(
        'access-control-allow-headers',
        'Authorization, Content-Type, Accept, Mcp-Protocol-Version',
      )
      .header('access-control-max-age', '600')
      .send(),
  );

  app.addHook('onSend', async (_request, reply) => {
    reply.header('cache-control', 'no-store').header('x-content-type-options', 'nosniff');
  });

  app.get('/health', () => ({ status: 'ok' }));

  for (const path of new Set([metadataPath, '/.well-known/oauth-protected-resource'])) {
    app.get(path, () => metadata);
  }

  app.post(endpoint.pathname, async (request, reply) => {
    const header = request.headers.authorization;
    const token = header === undefined ? undefined : BEARER.exec(header)?.[1];
    if (token === undefined) {
      return reply
        .code(401)
        .header('www-authenticate', challenge())
        .send(rpcError(-32001, 'Authentication required.'));
    }
    try {
      await options.verifyToken(token);
    } catch (error) {
      if (!(error instanceof TokenError)) throw error;
      return reply
        .code(error.status)
        .header('www-authenticate', challenge(error))
        .send(rpcError(-32001, error.message));
    }

    // Stateless: a fresh server per request, nothing kept between requests.
    const server = createServer({ api: options.api, project: options.project });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    // Stryker disable next-line BlockStatement,CallExpression,StringLiteral: cleanup once the response is gone; nothing a request can observe.
    reply.raw.on('close', () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    // The transport writes the response itself; onSend hooks don't run.
    reply.raw.setHeader('cache-control', 'no-store');
    reply.raw.setHeader('x-content-type-options', 'nosniff');
    // Stryker disable next-line CallExpression: tells Fastify the transport owns the response. With JSON responses the transport ends it before the handler returns, so no test can tell.
    reply.hijack();
    await transport.handleRequest(request.raw, reply.raw, request.body);
  });

  app.route({
    method: ['GET', 'DELETE'],
    url: endpoint.pathname,
    handler: (_request, reply) =>
      reply
        .code(405)
        .header('allow', 'POST')
        .send(rpcError(-32000, 'Method not allowed: this server is stateless, POST only.')),
  });

  return app;
}
