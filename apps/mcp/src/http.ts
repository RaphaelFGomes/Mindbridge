#!/usr/bin/env node
import { createApiClient } from '@mindbridge/api-client';
import { ConfigError, loadConfig } from '@mindbridge/context';
import { createRemoteJWKSet } from 'jose';
import { buildHttpApp } from './http-app.js';
import { loadHttpConfig } from './http-config.js';
import { createTokenVerifier, discoverJwksUri } from './oauth.js';

// The remote server: Streamable HTTP, OAuth-protected. (index.ts is the stdio one.)
try {
  const config = loadConfig();
  const http = loadHttpConfig();
  const issuer = http.MINDBRIDGE_OAUTH_ISSUER;
  const jwksUri = await discoverJwksUri(issuer);

  const app = buildHttpApp({
    api: createApiClient({
      baseUrl: config.MINDBRIDGE_API_URL,
      apiKey: config.MINDBRIDGE_API_KEY,
    }),
    project: config.MINDBRIDGE_PROJECT ?? null,
    verifyToken: createTokenVerifier({
      keys: createRemoteJWKSet(new URL(jwksUri)),
      issuer,
      audience: http.MINDBRIDGE_OAUTH_AUDIENCE ?? http.MINDBRIDGE_MCP_PUBLIC_URL,
      subject: http.MINDBRIDGE_OAUTH_SUBJECT,
      ...(http.MINDBRIDGE_OAUTH_SCOPE !== undefined && { scope: http.MINDBRIDGE_OAUTH_SCOPE }),
    }),
    publicUrl: http.MINDBRIDGE_MCP_PUBLIC_URL,
    issuer,
    ...(http.MINDBRIDGE_OAUTH_SCOPE !== undefined && { scope: http.MINDBRIDGE_OAUTH_SCOPE }),
    allowedOrigins: http.MINDBRIDGE_MCP_ALLOWED_ORIGINS,
    // JSON logs on stdout, like the API; tokens never appear in them.
    logger: { level: http.LOG_LEVEL, redact: ['req.headers.authorization'] },
  });

  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      void app.close();
    });
  }
  await app.listen({ host: http.HOST, port: http.PORT });
} catch (error) {
  console.error(error instanceof ConfigError ? error.message : error);
  process.exit(1);
}
