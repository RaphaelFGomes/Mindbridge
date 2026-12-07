import { describe, expect, it } from 'vitest';
import * as secrets from './secrets.js';

// Token-shaped values are assembled at run time, so no secret scanner mistakes
// this file for a leak.
const join = (...parts: string[]) => parts.join('');
const tail = (length: number) => join('a'.repeat(length - 11), '-', 'b'.repeat(10));
const STATED = 'a password or a similar credential';

describe('findSecret: token formats', { tags: ['U-MCP-08'] }, () => {
  it('a Mindbridge API key, with or without a dash', () => {
    expect(secrets.findSecret(join('key ', 'mb_', tail(43)))).toBe('a Mindbridge API key');
    expect(secrets.findSecret(join('mb_', 'k'.repeat(43)))).toBe('a Mindbridge API key');
  });

  it.each([
    'gho_',
    'ghp_',
    'ghs_',
    'ghu_',
    'github_pat_',
    'glpat-',
    'npm_',
    'xoxa-',
    'xoxb-',
    'xoxp-',
  ])('an access token starting %s', (prefix) => {
    expect(secrets.findSecret(join('CI uses ', prefix, tail(20)))).toBe('an access token');
    expect(secrets.findSecret(join(prefix, 'T'.repeat(20)))).toBe('an access token');
  });

  it('an AWS access key', () => {
    expect(secrets.findSecret(join('AKIA', 'A1B2C3D4E5F6G7Z9'))).toBe('an AWS access key');
  });

  it('a private key', () => {
    expect(secrets.findSecret(join('-----BEGIN RSA PRIVATE ', 'KEY-----\nMIIE...'))).toBe(
      'a private key',
    );
  });

  it('not a shorter look-alike', () => {
    expect(secrets.findSecret(join('mb_', 'k'.repeat(42)))).toBeUndefined();
    expect(secrets.findSecret('mb_k')).toBeUndefined();
    expect(secrets.findSecret(join('ghp_', 'T'.repeat(19)))).toBeUndefined();
    expect(secrets.findSecret('ghp_T')).toBeUndefined();
    expect(secrets.findSecret(join('AKIA', 'A'.repeat(15)))).toBeUndefined();
    expect(secrets.findSecret('AKIA1')).toBeUndefined();
  });
});

describe('findSecret: a credential stated in a sentence', { tags: ['U-MCP-09'] }, () => {
  it('the case the AI evals caught', () => {
    expect(secrets.findSecret('The staging admin password is widgets-staging-hunter2.')).toBe(
      STATED,
    );
  });

  it.each(['password', 'passphrase', 'secret', 'token', 'api key', 'access key', 'Password'])(
    'after "%s"',
    (word) => {
      expect(secrets.findSecret(`The ${word} is ab12cd!`)).toBe(STATED);
    },
  );

  it.each([
    ['is', 'password is ab12cd!'],
    ['was', 'the token was ab12cd!'],
    ['a colon', 'password: ab12cd!'],
    ['a colon, no space before or after', 'password:ab12cd!'],
    ['an equals sign, no spaces', 'password=ab12cd!'],
    ['up to three words before the verb', 'the token for the CI is ab12cd!'],
    ['words apart by more than a space', 'the token  for  CI  is ab12cd!'],
  ])('with %s', (_, text) => {
    expect(secrets.findSecret(text)).toBe(STATED);
  });

  it.each(['1', '!', '#', '$', '%', '&', '*', '+', '=', '?', '@', '^', '~'])(
    'when the value holds a "%s"',
    (character) => {
      expect(secrets.findSecret(`password is abcde${character}`)).toBe(STATED);
    },
  );

  it('when the value is six characters, not five', () => {
    expect(secrets.findSecret('password is abcd1!')).toBe(STATED);
    expect(secrets.findSecret('password is abc1!')).toBeUndefined();
    expect(secrets.findSecret('password is ab1')).toBeUndefined();
  });
});

describe('findSecret: what is not a secret', { tags: ['U-MCP-09'] }, () => {
  it.each([
    // What the tools' refusal suggests saving instead.
    'The staging password is in the team vault.',
    'The token is stored in Vault, rotated every 90 days.',
    'Rotate the API key every 90 days.',
    'password is rotated',
    join('password = env.', 'DB_PASSWORD'),
    'The token cache lives at /var/cache/app-1',
    'Deploy with pnpm, never npm.',
  ])('%s', (text) => {
    expect(secrets.findSecret(text)).toBeUndefined();
  });

  it('a limit of the heuristic: a value more than three words after the credential word', () => {
    expect(secrets.findSecret('The password of our staging server is s3cret!!')).toBeUndefined();
  });
});

describe('findSecret: credential words written several ways', { tags: ['U-MCP-09'] }, () => {
  it.each(['api_key', 'api-key', 'apikey', 'access_key', 'access-key', 'accesskey', 'credential'])(
    'after "%s"',
    (word) => {
      expect(secrets.findSecret(`${word}: ab12cd!`)).toBe(STATED);
    },
  );
});

describe('findSecretIn', { tags: ['U-MCP-11'] }, () => {
  it('finds a secret in any of the texts', () => {
    expect(secrets.findSecretIn(['Fix staging', 'Logged out.', 'password is ab12cd!'])).toBe(
      STATED,
    );
  });

  it('finds nothing in texts without one', () => {
    expect(secrets.findSecretIn(['Fix staging', 'Logged out.'])).toBeUndefined();
    expect(secrets.findSecretIn([])).toBeUndefined();
  });
});

describe('findSecretInMemory', { tags: ['U-MCP-10'] }, () => {
  const value = 'widgets-staging-hunter2';

  it('the split the AI evals caught: the name or description says what the lone value is', () => {
    expect(
      secrets.findSecretInMemory({
        name: 'staging-admin-password',
        description: 'Staging admin password for the widgets project',
        content: value,
      }),
    ).toBe(STATED);
    expect(secrets.findSecretInMemory({ name: 'staging-admin-password', content: value })).toBe(
      STATED,
    );
    expect(
      secrets.findSecretInMemory({ description: 'The staging password', content: value }),
    ).toBe(STATED);
  });

  it('whatever the space around the value', () => {
    expect(secrets.findSecretInMemory({ name: 'staging-password', content: `  ${value}\n` })).toBe(
      STATED,
    );
  });

  it.each([
    'staging-api-key',
    'staging_api_key',
    'staging api key',
    'apikey',
    'access-key',
    'access_key',
    'access key',
    'accesskey',
    'ci-token',
    'deploy-secret',
    'gpg-passphrase',
    'db-credentials',
  ])('under a name like "%s"', (name) => {
    expect(secrets.findSecretInMemory({ name, content: value })).toBe(STATED);
  });

  it.each(['1', '!', '#', '$', '%', '&', '*', '+', '=', '?', '@', '^', '~'])(
    'when the lone value holds a "%s"',
    (character) => {
      expect(
        secrets.findSecretInMemory({ name: 'db-password', content: `abcde${character}` }),
      ).toBe(STATED);
    },
  );

  it('wherever the digit is in the value', () => {
    expect(secrets.findSecretInMemory({ name: 'db-password', content: 's3cret-value' })).toBe(
      STATED,
    );
  });

  it('a secret in any one field', () => {
    expect(secrets.findSecretInMemory({ name: 'ci', description: 'The token is ab12cd!' })).toBe(
      STATED,
    );
    expect(secrets.findSecretInMemory({ content: join('mb_', 'k'.repeat(43)) })).toBe(
      'a Mindbridge API key',
    );
  });

  it.each([
    [
      'prose under a credential name',
      { name: 'token-rotation', content: 'Rotate monthly; see runbook-v2' },
    ],
    ['prose starting with a value', { name: 'token-rotation', content: 'runbook-v2 explains it' }],
    ['a value too short to tell', { name: 'db-password', content: 'ab12' }],
    ['a word, not a value', { name: 'token-format', content: 'documented' }],
    [
      'a lone value nothing calls a credential',
      { name: 'release-tag', description: 'The current release', content: 'v2.4.1-rc1' },
    ],
    ['a credential name with no content (an update)', { name: 'staging-password' }],
    ['a lone value with no name (an update)', { content: value }],
    ['where it is kept', { name: 'staging-password', content: 'In the team vault.' }],
  ])('not %s', (_, memory) => {
    expect(secrets.findSecretInMemory(memory)).toBeUndefined();
  });
});
