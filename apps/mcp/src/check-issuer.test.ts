import { describe, expect, it } from 'vitest';
import { checkIssuer, formatChecks } from './check-issuer.js';

const ISSUER = 'https://tenant.example.com/';
const METADATA_URL = 'https://tenant.example.com/.well-known/oauth-authorization-server';

const complete = {
  issuer: ISSUER,
  jwks_uri: 'https://tenant.example.com/.well-known/jwks.json',
  authorization_endpoint: 'https://tenant.example.com/authorize',
  token_endpoint: 'https://tenant.example.com/oauth/token',
  registration_endpoint: 'https://tenant.example.com/oidc/register',
  response_types_supported: ['code', 'token'],
  code_challenge_methods_supported: ['S256', 'plain'],
};

/** An authorization server answering with this metadata at the RFC 8414 location. */
const serving = (metadata: object) => (url: string | URL) =>
  Promise.resolve(
    String(url) === METADATA_URL
      ? new Response(JSON.stringify(metadata), { headers: { 'content-type': 'application/json' } })
      : new Response('not found', { status: 404 }),
  );

const check = async (metadata: object) => checkIssuer(ISSUER, serving(metadata));

describe('checkIssuer', { tags: ['U-MCP-19'] }, () => {
  it('passes an authorization server with everything a remote client needs', async () => {
    expect(await check(complete)).toEqual([
      { requirement: 'Metadata', ok: true, detail: `${METADATA_URL}, for this issuer` },
      { requirement: 'Signing keys', ok: true, detail: complete.jwks_uri },
      { requirement: 'Authorization endpoint', ok: true, detail: complete.authorization_endpoint },
      { requirement: 'Token endpoint', ok: true, detail: complete.token_endpoint },
      { requirement: 'Authorization code flow', ok: true, detail: 'response type "code"' },
      { requirement: 'PKCE with S256', ok: true, detail: 'S256' },
      {
        requirement: 'Client registration',
        ok: true,
        detail: `dynamic client registration at ${complete.registration_endpoint}`,
      },
    ]);
  });

  it('names what is missing', async () => {
    const checks = await check({ issuer: ISSUER });
    expect(checks.filter((item) => !item.ok)).toEqual([
      { requirement: 'Signing keys', ok: false, detail: 'jwks_uri is missing' },
      {
        requirement: 'Authorization endpoint',
        ok: false,
        detail: 'authorization_endpoint is missing',
      },
      { requirement: 'Token endpoint', ok: false, detail: 'token_endpoint is missing' },
      {
        requirement: 'Authorization code flow',
        ok: false,
        detail: 'response_types_supported must list "code"',
      },
      {
        requirement: 'PKCE with S256',
        ok: false,
        detail:
          "code_challenge_methods_supported must list S256: MCP clients refuse servers that don't advertise it",
      },
      {
        requirement: 'Client registration',
        ok: false,
        detail:
          'neither registration_endpoint (DCR) nor client_id_metadata_document_supported (CIMD): clients like ChatGPT cannot register. In Auth0, enable Dynamic Client Registration.',
      },
    ]);
  });

  it('wants S256 itself, not just any PKCE method', async () => {
    const [pkce] = (
      await check({ ...complete, code_challenge_methods_supported: ['plain'] })
    ).filter((item) => item.requirement === 'PKCE with S256');
    expect(pkce?.ok).toBe(false);
  });

  it('accepts client ID metadata documents instead of dynamic registration, or both', async () => {
    const { registration_endpoint: _dcr, ...withoutDcr } = complete;
    const registration = async (metadata: object) =>
      (await check(metadata)).find((item) => item.requirement === 'Client registration');

    expect(
      await registration({ ...withoutDcr, client_id_metadata_document_supported: true }),
    ).toEqual({
      requirement: 'Client registration',
      ok: true,
      detail: 'client ID metadata documents',
    });
    expect(
      await registration({ ...complete, client_id_metadata_document_supported: true }),
    ).toEqual({
      requirement: 'Client registration',
      ok: true,
      detail: `dynamic client registration at ${complete.registration_endpoint}, and client ID metadata documents`,
    });
    expect(
      (await registration({ ...withoutDcr, client_id_metadata_document_supported: 'yes' }))?.ok,
    ).toBe(false);
  });

  it('fails like discovery does when the metadata is for another issuer', async () => {
    await expect(check({ ...complete, issuer: 'https://evil.example.com/' })).rejects.toThrow(
      'is for issuer https://evil.example.com/',
    );
  });
});

describe('formatChecks', { tags: ['U-MCP-19'] }, () => {
  it('prints one line per requirement', () => {
    expect(
      formatChecks([
        { requirement: 'Signing keys', ok: true, detail: 'https://x/jwks' },
        { requirement: 'PKCE with S256', ok: false, detail: 'missing' },
      ]),
    ).toBe('✓ Signing keys: https://x/jwks\n✗ PKCE with S256: missing\n');
  });
});
