import { ConfigError } from '@mindbridge/context';
import { z } from 'zod';

/** Optional text: empty counts as unset, as with MINDBRIDGE_PROJECT. */
const optionalText = () =>
  z
    .string()
    .trim()
    .optional()
    .transform((value) => (value === '' ? undefined : value));

const httpUrl = (what: string) =>
  z.url({ protocol: /^https?$/, error: `must be an http(s) URL: ${what}` });

const httpEnvSchema = z.object({
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(0).max(65_535).default(4200),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /**
   * The MCP endpoint as clients reach it, e.g. https://mcp.example.com/mcp. It is
   * also the OAuth resource identifier (RFC 8707), so no query or fragment.
   */
  MINDBRIDGE_MCP_PUBLIC_URL: httpUrl('the MCP endpoint as clients reach it').refine(
    (value) => !value.includes('?') && !value.includes('#'),
    {
      error: 'must not have a query or fragment: it identifies the OAuth resource',
    },
  ),
  /** The authorization server's issuer, exactly as its metadata states it. */
  MINDBRIDGE_OAUTH_ISSUER: httpUrl('the authorization server issuer'),
  /** The audience tokens must carry. Defaults to the public URL (the resource indicator). */
  MINDBRIDGE_OAUTH_AUDIENCE: optionalText(),
  /** The only token subject accepted: an instance serves its owner, whoever else can sign in. */
  MINDBRIDGE_OAUTH_SUBJECT: z
    .string({ error: 'is required: the owner the instance serves' })
    .trim()
    .min(1),
  /** A scope every token must have, if the authorization server issues one. */
  MINDBRIDGE_OAUTH_SCOPE: optionalText(),
  /** Browser origins allowed to call the endpoint, comma-separated. None by default. */
  MINDBRIDGE_MCP_ALLOWED_ORIGINS: z
    .string()
    .optional()
    .transform((value) =>
      (value ?? '')
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin !== ''),
    ),
});

export type HttpConfig = z.infer<typeof httpEnvSchema>;

/** Settings of the remote (Streamable HTTP) server, on top of the client config. */
export function loadHttpConfig(env: NodeJS.ProcessEnv = process.env): HttpConfig {
  const result = httpEnvSchema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(
      `Invalid Mindbridge MCP HTTP configuration:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
