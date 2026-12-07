import { ConfigError } from '@mindbridge/context';
import { describe, expect, it } from 'vitest';
import { loadHttpConfig } from './http-config.js';

const REQUIRED = {
  MINDBRIDGE_MCP_PUBLIC_URL: 'https://mcp.example.com/mcp',
  MINDBRIDGE_OAUTH_ISSUER: 'https://auth.example.com',
  MINDBRIDGE_OAUTH_SUBJECT: 'user_owner',
};

const failure = (env: NodeJS.ProcessEnv) => {
  try {
    loadHttpConfig(env);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as Error).message;
  }
  throw new Error('expected a ConfigError');
};

describe('loadHttpConfig', { tags: ['U-MCP-18'] }, () => {
  it('listens on localhost by default, with no optional checks', () => {
    expect(loadHttpConfig(REQUIRED)).toEqual({
      ...REQUIRED,
      HOST: '127.0.0.1',
      PORT: 4200,
      LOG_LEVEL: 'info',
      MINDBRIDGE_OAUTH_AUDIENCE: undefined,
      MINDBRIDGE_OAUTH_SCOPE: undefined,
      MINDBRIDGE_MCP_ALLOWED_ORIGINS: [],
    });
  });

  it('reads every setting, trimmed', () => {
    expect(
      loadHttpConfig({
        ...REQUIRED,
        HOST: '0.0.0.0',
        PORT: '8080',
        LOG_LEVEL: 'warn',
        MINDBRIDGE_OAUTH_SUBJECT: ' user_owner ',
        MINDBRIDGE_OAUTH_AUDIENCE: ' api://mindbridge ',
        MINDBRIDGE_OAUTH_SCOPE: ' memories ',
        MINDBRIDGE_MCP_ALLOWED_ORIGINS: ' https://a.example.com , ,https://b.example.com ',
      }),
    ).toMatchObject({
      HOST: '0.0.0.0',
      PORT: 8080,
      LOG_LEVEL: 'warn',
      MINDBRIDGE_OAUTH_SUBJECT: 'user_owner',
      MINDBRIDGE_OAUTH_AUDIENCE: 'api://mindbridge',
      MINDBRIDGE_OAUTH_SCOPE: 'memories',
      MINDBRIDGE_MCP_ALLOWED_ORIGINS: ['https://a.example.com', 'https://b.example.com'],
    });
  });

  it('treats empty optional settings as unset', () => {
    expect(
      loadHttpConfig({ ...REQUIRED, MINDBRIDGE_OAUTH_AUDIENCE: ' ', MINDBRIDGE_OAUTH_SCOPE: '' }),
    ).toMatchObject({ MINDBRIDGE_OAUTH_AUDIENCE: undefined, MINDBRIDGE_OAUTH_SCOPE: undefined });
  });

  it('needs the endpoint, the issuer and the owner', () => {
    const message = failure({});
    expect(message).toMatch(/^Invalid Mindbridge MCP HTTP configuration:\n/);
    expect(message).toContain('MINDBRIDGE_MCP_PUBLIC_URL');
    expect(message).toContain('MINDBRIDGE_OAUTH_ISSUER');
    expect(message).toContain('is required: the owner the instance serves');
    expect(failure({ ...REQUIRED, MINDBRIDGE_OAUTH_SUBJECT: '  ' })).toContain(
      'MINDBRIDGE_OAUTH_SUBJECT',
    );
  });

  it('wants http(s) URLs, and a resource identifier without query or fragment', () => {
    expect(failure({ ...REQUIRED, MINDBRIDGE_OAUTH_ISSUER: 'ftp://auth.example.com' })).toContain(
      'must be an http(s) URL: the authorization server issuer',
    );
    expect(failure({ ...REQUIRED, MINDBRIDGE_MCP_PUBLIC_URL: 'mcp.example.com' })).toContain(
      'must be an http(s) URL: the MCP endpoint as clients reach it',
    );
    for (const url of ['https://mcp.example.com/mcp?x=1', 'https://mcp.example.com/mcp#top']) {
      expect(failure({ ...REQUIRED, MINDBRIDGE_MCP_PUBLIC_URL: url })).toContain(
        'must not have a query or fragment: it identifies the OAuth resource',
      );
    }
  });

  it.each(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])(
    'accepts the log level %s',
    (level) => {
      expect(loadHttpConfig({ ...REQUIRED, LOG_LEVEL: level }).LOG_LEVEL).toBe(level);
    },
  );

  it('accepts plain http for local runs', () => {
    expect(
      loadHttpConfig({
        ...REQUIRED,
        MINDBRIDGE_MCP_PUBLIC_URL: 'http://127.0.0.1:4200/mcp',
        MINDBRIDGE_OAUTH_ISSUER: 'http://127.0.0.1:4300',
      }),
    ).toMatchObject({ MINDBRIDGE_MCP_PUBLIC_URL: 'http://127.0.0.1:4200/mcp' });
  });

  it.each(['xhttp://auth.example.com', 'httpx://auth.example.com'])(
    'rejects the look-alike scheme of %s',
    (issuer) => {
      expect(failure({ ...REQUIRED, MINDBRIDGE_OAUTH_ISSUER: issuer })).toContain(
        'must be an http(s) URL',
      );
    },
  );

  it('rejects a port or log level that cannot be used', () => {
    expect(failure({ ...REQUIRED, PORT: 'http' })).toContain('PORT');
    expect(failure({ ...REQUIRED, PORT: '70000' })).toContain('PORT');
    expect(failure({ ...REQUIRED, LOG_LEVEL: 'loud' })).toContain('LOG_LEVEL');
  });
});
