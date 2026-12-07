import {
  CompactSign,
  createLocalJWKSet,
  errors,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type JWK,
  type JWTPayload,
} from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  createTokenVerifier,
  discoveredKeys,
  discoverJwksUri,
  metadataUrls,
  TokenError,
} from './oauth.js';

const ISSUER = 'https://auth.example.com';
const AUDIENCE = 'https://mcp.example.com/mcp';
const OWNER = 'user_owner';

let sign: (
  claims: JWTPayload,
  options?: { key?: CryptoKey; alg?: string; kid?: string },
) => Promise<string>;
let otherKey: CryptoKey;
let ownKey: CryptoKey;
let publicJwk: JWK;
let keys: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  otherKey = (await generateKeyPair('ES256')).privateKey;
  ownKey = privateKey;
  publicJwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
  keys = createLocalJWKSet({ keys: [publicJwk] });
  // Every claim in the payload, so a test can override any of them.
  sign = (claims, { key = privateKey, alg = 'ES256', kid = 'k1' } = {}) => {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({
      iss: ISSUER,
      aud: AUDIENCE,
      sub: OWNER,
      scope: 'memories',
      iat: now,
      exp: now + 300,
      ...claims,
    })
      .setProtectedHeader({ alg, kid })
      .sign(key);
  };
});

const verify = (scope?: string) =>
  createTokenVerifier({
    keys,
    issuer: ISSUER,
    audience: AUDIENCE,
    subject: OWNER,
    ...(scope !== undefined && { scope }),
  });

async function refusal(token: string, scope?: string) {
  const error = await verify(scope)(token).then(
    () => null,
    (failure: unknown) => failure,
  );
  expect(error).toBeInstanceOf(TokenError);
  const { status, code, message } = error as TokenError;
  return { status, code, message };
}

describe('createTokenVerifier', { tags: ['U-MCP-14'] }, () => {
  it("accepts the owner's token from the authorization server", async () => {
    await expect(verify()(await sign({}))).resolves.toBeUndefined();
    await expect(verify('memories')(await sign({}))).resolves.toBeUndefined();
  });

  it.each([
    ['expired', { exp: Math.floor(Date.now() / 1000) - 120 }, 'The token has expired.'],
    [
      'from another issuer',
      { iss: 'https://evil.example.com' },
      'The token\'s "iss" claim is not accepted here.',
    ],
    [
      'for another resource',
      { aud: 'https://other.example.com/mcp' },
      'The token\'s "aud" claim is not accepted here.',
    ],
  ])('refuses a token %s', async (_case, claims, message) => {
    expect(await refusal(await sign(claims))).toEqual({
      status: 401,
      code: 'invalid_token',
      message,
    });
  });

  it('tolerates 30 seconds of clock skew', async () => {
    const recent = await sign({ exp: Math.floor(Date.now() / 1000) - 20 });
    await expect(verify()(recent)).resolves.toBeUndefined();
  });

  it('refuses tokens it cannot trust', async () => {
    expect(await refusal(await sign({}, { key: otherKey }))).toEqual({
      status: 401,
      code: 'invalid_token',
      message: 'The token is not signed by the authorization server.',
    });
    const hmac = await new SignJWT({ sub: OWNER })
      .setProtectedHeader({ alg: 'HS256', kid: 'k1' })
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode('a-shared-secret-anyone-could-guess'));
    expect((await refusal(hmac)).message).toBe(
      'The token is not signed with an accepted algorithm.',
    );
    expect((await refusal('not.a.jwt')).message).toBe('The token is malformed.');
  });

  it('accepts every asymmetric algorithm it allows', async () => {
    const algorithms = ['RS256', 'PS256', 'ES256', 'EdDSA'];
    const pairs = await Promise.all(algorithms.map((alg) => generateKeyPair(alg)));
    const jwks = createLocalJWKSet({
      keys: await Promise.all(
        pairs.map(async ({ publicKey }, index) => ({
          ...(await exportJWK(publicKey)),
          kid: algorithms[index],
          alg: algorithms[index],
        })),
      ),
    });
    const verifyAny = createTokenVerifier({
      keys: jwks,
      issuer: ISSUER,
      audience: AUDIENCE,
      subject: OWNER,
    });
    for (const [index, alg] of algorithms.entries()) {
      const key = pairs[index]?.privateKey;
      await expect(verifyAny(await sign({}, { key, alg, kid: alg })), alg).resolves.toBeUndefined();
    }
  });

  it('refuses a token signed with a key the server does not publish', async () => {
    expect((await refusal(await sign({}, { kid: 'retired' }))).message).toBe(
      'The token is not signed by the authorization server.',
    );
  });

  it('refuses a valid token of someone else', async () => {
    expect(await refusal(await sign({ sub: 'user_stranger' }))).toEqual({
      status: 403,
      code: 'insufficient_scope',
      message: 'This Mindbridge instance serves another account.',
    });
  });

  it('requires the configured scope, as a string or an scp array', async () => {
    expect(await refusal(await sign({ scope: 'profile email' }), 'memories')).toEqual({
      status: 403,
      code: 'insufficient_scope',
      message: 'The token lacks the "memories" scope.',
    });
    expect((await refusal(await sign({ scope: undefined }), 'memories')).status).toBe(403);
    await expect(
      verify('memories')(await sign({ scope: 'profile memories' })),
    ).resolves.toBeUndefined();
    await expect(
      verify('memories')(await sign({ scope: undefined, scp: ['memories', 7] })),
    ).resolves.toBeUndefined();
    expect(
      (await refusal(await sign({ scope: undefined, scp: 'memories' }), 'memories')).status,
    ).toBe(403);
  });

  it('calls a token whose claims are not an object malformed', async () => {
    const notClaims = await new CompactSign(new TextEncoder().encode('"just a string"'))
      .setProtectedHeader({ alg: 'ES256', kid: 'k1' })
      .sign(ownKey);
    expect((await refusal(notClaims)).message).toBe('The token is malformed.');
  });

  it("lets infrastructure failures through: they aren't the token's fault", async () => {
    const unreachable = new Error('connect ECONNREFUSED');
    const brokenJwks = new errors.JOSEError(
      'Expected 200 OK from the JSON Web Key Set HTTP response',
    );
    for (const failure of [unreachable, brokenJwks]) {
      const verifyDown = createTokenVerifier({
        keys: () => Promise.reject(failure),
        issuer: ISSUER,
        audience: AUDIENCE,
        subject: OWNER,
      });
      await expect(verifyDown(await sign({}))).rejects.toBe(failure);
    }
  });

  it('names its errors', () => {
    expect(new TokenError(401, 'invalid_token', 'x').name).toBe('TokenError');
  });
});

describe('metadataUrls', { tags: ['U-MCP-15'] }, () => {
  it('tries RFC 8414, then OpenID Connect, for an issuer at the root', () => {
    expect(metadataUrls('https://auth.example.com/').map(String)).toEqual([
      'https://auth.example.com/.well-known/oauth-authorization-server',
      'https://auth.example.com/.well-known/openid-configuration',
    ]);
  });

  it('inserts the well-known segment before an issuer path, then appends the OIDC one', () => {
    expect(metadataUrls('https://auth.example.com/tenant/x').map(String)).toEqual([
      'https://auth.example.com/.well-known/oauth-authorization-server/tenant/x',
      'https://auth.example.com/.well-known/openid-configuration/tenant/x',
      'https://auth.example.com/tenant/x/.well-known/openid-configuration',
    ]);
  });
});

describe('discoverJwksUri', { tags: ['U-MCP-15'] }, () => {
  const metadata = (body: object, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  function serve(responses: Record<string, Response | Error>) {
    const asked: string[] = [];
    const fetch = (url: string | URL, init?: RequestInit) => {
      const href = String(url);
      asked.push(`${href} ${new Headers(init?.headers).get('accept') ?? ''}`);
      const answer = responses[href] ?? new Response('not found', { status: 404 });
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    };
    return { asked, fetch };
  }

  it('reads the JWKS URL from the first metadata document found', async () => {
    const server = serve({
      [`${ISSUER}/.well-known/oauth-authorization-server`]: metadata({
        issuer: ISSUER,
        jwks_uri: `${ISSUER}/jwks`,
      }),
    });
    expect(await discoverJwksUri(ISSUER, server.fetch)).toBe(`${ISSUER}/jwks`);
    expect(server.asked).toEqual([
      `${ISSUER}/.well-known/oauth-authorization-server application/json`,
    ]);
  });

  it('falls back to OpenID Connect Discovery when a request fails or finds nothing', async () => {
    const server = serve({
      [`${ISSUER}/.well-known/oauth-authorization-server`]: new Error('connection reset'),
      [`${ISSUER}/.well-known/openid-configuration`]: metadata({
        issuer: ISSUER,
        jwks_uri: `${ISSUER}/oidc/jwks`,
      }),
    });
    expect(await discoverJwksUri(ISSUER, server.fetch)).toBe(`${ISSUER}/oidc/jwks`);
  });

  it('refuses metadata naming another issuer, or without keys', async () => {
    const impostor = serve({
      [`${ISSUER}/.well-known/oauth-authorization-server`]: metadata({
        issuer: 'https://evil.example.com',
        jwks_uri: 'https://evil.example.com/jwks',
      }),
    });
    await expect(discoverJwksUri(ISSUER, impostor.fetch)).rejects.toThrow(
      `The metadata at ${ISSUER}/.well-known/oauth-authorization-server is for issuer https://evil.example.com, not ${ISSUER}.`,
    );
    const keyless = serve({
      [`${ISSUER}/.well-known/oauth-authorization-server`]: metadata({ issuer: ISSUER }),
    });
    await expect(discoverJwksUri(ISSUER, keyless.fetch)).rejects.toThrow(
      `The metadata at ${ISSUER}/.well-known/oauth-authorization-server has no jwks_uri.`,
    );
  });

  it('says when there is no metadata at all', async () => {
    await expect(discoverJwksUri(ISSUER, serve({}).fetch)).rejects.toThrow(
      `No authorization server metadata found for ${ISSUER}.`,
    );
  });
});

describe('discoveredKeys', { tags: ['U-MCP-15'] }, () => {
  const METADATA = `${ISSUER}/.well-known/oauth-authorization-server`;
  const JWKS = `${ISSUER}/jwks`;
  const json = (body: object, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });

  function authorizationServer(available = true) {
    const asked: string[] = [];
    const state = { available, jwksStatus: 200 };
    const fetch = (url: string | URL) => {
      const href = String(url);
      asked.push(href);
      if (href === METADATA && state.available) {
        return Promise.resolve(json({ issuer: ISSUER, jwks_uri: JWKS }));
      }
      if (href === JWKS) return Promise.resolve(json({ keys: [publicJwk] }, state.jwksStatus));
      return Promise.resolve(new Response('not found', { status: 404 }));
    };
    return { asked, state, fetch };
  }

  const verifyWith = (keySource: ReturnType<typeof discoveredKeys>) =>
    createTokenVerifier({ keys: keySource, issuer: ISSUER, audience: AUDIENCE, subject: OWNER });

  it('discovers the keys on the first token, once', async () => {
    const server = authorizationServer();
    const verifyDiscovered = verifyWith(discoveredKeys(ISSUER, server.fetch));
    expect(server.asked).toEqual([]);

    await expect(verifyDiscovered(await sign({}))).resolves.toBeUndefined();
    await expect(verifyDiscovered(await sign({}))).resolves.toBeUndefined();
    expect(server.asked).toEqual([METADATA, JWKS]);
  });

  it('retries a discovery that failed', async () => {
    const server = authorizationServer(false);
    const verifyDiscovered = verifyWith(discoveredKeys(ISSUER, server.fetch));
    await expect(verifyDiscovered(await sign({}))).rejects.toThrow(
      `No authorization server metadata found for ${ISSUER}.`,
    );

    server.state.available = true;
    await expect(verifyDiscovered(await sign({}))).resolves.toBeUndefined();
  });

  it('does not reject the token when the key set is broken', async () => {
    const server = authorizationServer();
    server.state.jwksStatus = 503;
    const error = await verifyWith(discoveredKeys(ISSUER, server.fetch))(await sign({})).catch(
      (failure: unknown) => failure,
    );
    expect(error).toBeInstanceOf(errors.JOSEError);
    expect(error).not.toBeInstanceOf(TokenError);
  });
});
