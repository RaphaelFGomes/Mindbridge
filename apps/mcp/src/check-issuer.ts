import { discoverMetadata, type Fetch } from './oauth.js';

export interface IssuerCheck {
  requirement: string;
  ok: boolean;
  detail: string;
}

const lists = (value: unknown, item: string) => Array.isArray(value) && value.includes(item);
const text = (value: unknown) => (typeof value === 'string' ? value : undefined);

/**
 * Can this authorization server issue tokens for the remote MCP server, to
 * clients like ChatGPT? What the MCP authorization spec needs from it, read
 * from its metadata. Run it against a provider before connecting a client.
 */
export async function checkIssuer(
  issuer: string,
  fetch: Fetch = globalThis.fetch,
): Promise<IssuerCheck[]> {
  const { url, metadata } = await discoverMetadata(issuer, fetch);
  const endpoint = (requirement: string, field: string) => {
    const value = text(metadata[field]);
    return { requirement, ok: value !== undefined, detail: value ?? `${field} is missing` };
  };
  const registration = text(metadata.registration_endpoint);
  const cimd = metadata.client_id_metadata_document_supported === true;

  return [
    { requirement: 'Metadata', ok: true, detail: `${url.href}, for this issuer` },
    endpoint('Signing keys', 'jwks_uri'),
    endpoint('Authorization endpoint', 'authorization_endpoint'),
    endpoint('Token endpoint', 'token_endpoint'),
    {
      requirement: 'Authorization code flow',
      ok: lists(metadata.response_types_supported, 'code'),
      detail: lists(metadata.response_types_supported, 'code')
        ? 'response type "code"'
        : 'response_types_supported must list "code"',
    },
    {
      requirement: 'PKCE with S256',
      ok: lists(metadata.code_challenge_methods_supported, 'S256'),
      detail: lists(metadata.code_challenge_methods_supported, 'S256')
        ? 'S256'
        : "code_challenge_methods_supported must list S256: MCP clients refuse servers that don't advertise it",
    },
    {
      requirement: 'Client registration',
      ok: registration !== undefined || cimd,
      detail:
        registration !== undefined
          ? `dynamic client registration at ${registration}${cimd ? ', and client ID metadata documents' : ''}`
          : cimd
            ? 'client ID metadata documents'
            : 'neither registration_endpoint (DCR) nor client_id_metadata_document_supported (CIMD): clients like ChatGPT cannot register. In Auth0, enable Dynamic Client Registration.',
    },
  ];
}

export const formatChecks = (checks: IssuerCheck[]): string =>
  `${checks.map(({ requirement, ok, detail }) => `${ok ? '✓' : '✗'} ${requirement}: ${detail}`).join('\n')}\n`;
