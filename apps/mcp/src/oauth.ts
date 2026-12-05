import {
  createRemoteJWKSet,
  customFetch,
  errors,
  jwtVerify,
  type JWTPayload,
  type JWTVerifyGetKey,
} from 'jose';

/** Why a request's token was refused, as RFC 6750 names it. */
export class TokenError extends Error {
  override name = 'TokenError';

  constructor(
    readonly status: 401 | 403,
    readonly code: 'invalid_token' | 'insufficient_scope',
    message: string,
  ) {
    super(message);
  }
}

export type VerifyToken = (token: string) => Promise<void>;

export interface TokenVerifierOptions {
  /** The authorization server's signing keys (its JWKS). */
  keys: JWTVerifyGetKey;
  issuer: string;
  audience: string;
  /** The one subject accepted. */
  subject: string;
  /** A scope the token must carry. */
  scope?: string;
}

/** Asymmetric only: a symmetric (HS*) or unsigned token could be forged. */
const ALGORITHMS = ['RS256', 'PS256', 'ES256', 'EdDSA'];

/**
 * What is wrong with the token itself, or undefined when the failure lies
 * elsewhere (keys unreachable, a broken JWKS response): that is the server's
 * problem, not a reason to reject the token.
 */
function describe(error: unknown): string | undefined {
  if (error instanceof errors.JWTExpired) return 'The token has expired.';
  if (error instanceof errors.JWTClaimValidationFailed) {
    return `The token's "${error.claim}" claim is not accepted here.`;
  }
  if (error instanceof errors.JOSEAlgNotAllowed) {
    return 'The token is not signed with an accepted algorithm.';
  }
  if (
    error instanceof errors.JWKSNoMatchingKey ||
    error instanceof errors.JWSSignatureVerificationFailed
  ) {
    return 'The token is not signed by the authorization server.';
  }
  if (error instanceof errors.JWSInvalid || error instanceof errors.JWTInvalid) {
    return 'The token is malformed.';
  }
  return undefined;
}

/** `scope` is a space-separated string (RFC 9068); some servers send an `scp` array. */
function hasScope(payload: JWTPayload, scope: string): boolean {
  if (typeof payload.scope === 'string') return payload.scope.split(' ').includes(scope);
  return Array.isArray(payload.scp) && (payload.scp as unknown[]).includes(scope);
}

/**
 * Checks a JWT access token: signature (the authorization server's keys),
 * issuer, audience, lifetime, and then that it belongs to the owner and has
 * the required scope.
 */
export function createTokenVerifier({
  keys,
  issuer,
  audience,
  subject,
  scope,
}: TokenVerifierOptions): VerifyToken {
  return async (token) => {
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, keys, {
        issuer,
        audience,
        algorithms: ALGORITHMS,
        clockTolerance: 30,
      }));
    } catch (error) {
      const problem = describe(error);
      if (problem === undefined) throw error;
      throw new TokenError(401, 'invalid_token', problem);
    }
    if (payload.sub !== subject) {
      throw new TokenError(
        403,
        'insufficient_scope',
        'This Mindbridge instance serves another account.',
      );
    }
    if (scope !== undefined && !hasScope(payload, scope)) {
      throw new TokenError(403, 'insufficient_scope', `The token lacks the "${scope}" scope.`);
    }
  };
}

/**
 * Where the authorization server's metadata may live, in the order the MCP
 * specification tries: RFC 8414, then OpenID Connect Discovery. For an issuer
 * with a path, the well-known segment goes before it, then OIDC's appended form.
 */
export function metadataUrls(issuer: string): URL[] {
  const { origin, pathname } = new URL(issuer);
  const path = pathname.replace(/\/$/, '');
  const urls = [
    `${origin}/.well-known/oauth-authorization-server${path}`,
    `${origin}/.well-known/openid-configuration${path}`,
    `${origin}${path}/.well-known/openid-configuration`,
  ];
  return [...new Set(urls)].map((url) => new URL(url));
}

export type Fetch = (url: string | URL, init?: RequestInit) => Promise<Response>;

export interface DiscoveredMetadata {
  /** Where it was found. */
  url: URL;
  metadata: Record<string, unknown>;
}

/**
 * The authorization server's metadata (RFC 8414, then OpenID Connect
 * Discovery), from the first location that answers. Metadata naming another
 * issuer is refused (RFC 8414 §3.3).
 */
export async function discoverMetadata(
  issuer: string,
  fetch: Fetch = globalThis.fetch,
): Promise<DiscoveredMetadata> {
  for (const url of metadataUrls(issuer)) {
    let response: Response;
    try {
      response = await fetch(url, { headers: { accept: 'application/json' } });
    } catch {
      continue; // unreachable: try the next location
    }
    if (!response.ok) continue;
    const metadata = (await response.json()) as Record<string, unknown>;
    if (metadata.issuer !== issuer) {
      throw new Error(
        `The metadata at ${url.href} is for issuer ${String(metadata.issuer)}, not ${issuer}.`,
      );
    }
    return { url, metadata };
  }
  throw new Error(`No authorization server metadata found for ${issuer}.`);
}

/** The authorization server's JWKS URL, from its metadata. */
export async function discoverJwksUri(
  issuer: string,
  fetch: Fetch = globalThis.fetch,
): Promise<string> {
  const { url, metadata } = await discoverMetadata(issuer, fetch);
  if (typeof metadata.jwks_uri !== 'string') {
    throw new Error(`The metadata at ${url.href} has no jwks_uri.`);
  }
  return metadata.jwks_uri;
}

/**
 * The authorization server's signing keys, discovered on the first token rather
 * than at startup: the server boots even while the authorization server is
 * unreachable (cold starts). A failed discovery isn't kept; the next token
 * retries it. jose caches and refreshes the keys themselves.
 */
export function discoveredKeys(issuer: string, fetch: Fetch = globalThis.fetch): JWTVerifyGetKey {
  let keys: Promise<JWTVerifyGetKey> | undefined;
  const load = () =>
    (keys ??= discoverJwksUri(issuer, fetch).then(
      (uri) => createRemoteJWKSet(new URL(uri), { [customFetch]: fetch }),
      (error: unknown) => {
        keys = undefined;
        throw error;
      },
    ));
  return async (header, token) => (await load())(header, token);
}
