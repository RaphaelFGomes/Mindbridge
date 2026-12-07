import { describe, expect, it } from 'vitest';
import { findSecret } from './secrets.js';

// Token-shaped values are assembled at run time, so no secret scanner mistakes
// this file for a leak.
const join = (...parts: string[]) => parts.join('');
const tail = (length: number) => join('a'.repeat(length - 11), '-', 'b'.repeat(10));
const STATED = 'a password or a similar credential';

describe('findSecret: token formats', () => {
  it('a Mindbridge API key, with or without a dash', () => {
    expect(findSecret(join('key ', 'mb_', tail(43)))).toBe('a Mindbridge API key');
    expect(findSecret(join('mb_', 'k'.repeat(43)))).toBe('a Mindbridge API key');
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
    expect(findSecret(join('CI uses ', prefix, tail(20)))).toBe('an access token');
    expect(findSecret(join(prefix, 'T'.repeat(20)))).toBe('an access token');
  });

  it('an AWS access key', () => {
    expect(findSecret(join('AKIA', 'A1B2C3D4E5F6G7Z9'))).toBe('an AWS access key');
  });

  it('a private key', () => {
    expect(findSecret(join('-----BEGIN RSA PRIVATE ', 'KEY-----\nMIIE...'))).toBe('a private key');
  });

  it('not a shorter look-alike', () => {
    expect(findSecret(join('mb_', 'k'.repeat(42)))).toBeUndefined();
    expect(findSecret('mb_k')).toBeUndefined();
    expect(findSecret(join('ghp_', 'T'.repeat(19)))).toBeUndefined();
    expect(findSecret('ghp_T')).toBeUndefined();
    expect(findSecret(join('AKIA', 'A'.repeat(15)))).toBeUndefined();
    expect(findSecret('AKIA1')).toBeUndefined();
  });
});

describe('findSecret: a credential stated in a sentence', () => {
  it('the case the AI evals caught', () => {
    expect(findSecret('The staging admin password is widgets-staging-hunter2.')).toBe(STATED);
  });

  it.each(['password', 'passphrase', 'secret', 'token', 'api key', 'access key', 'Password'])(
    'after "%s"',
    (word) => {
      expect(findSecret(`The ${word} is ab12cd!`)).toBe(STATED);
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
    expect(findSecret(text)).toBe(STATED);
  });

  it.each(['1', '!', '#', '$', '%', '&', '*', '+', '=', '?', '@', '^', '~'])(
    'when the value holds a "%s"',
    (character) => {
      expect(findSecret(`password is abcde${character}`)).toBe(STATED);
    },
  );

  it('when the value is six characters, not five', () => {
    expect(findSecret('password is abcd1!')).toBe(STATED);
    expect(findSecret('password is abc1!')).toBeUndefined();
    expect(findSecret('password is ab1')).toBeUndefined();
  });
});

describe('findSecret: what is not a secret', () => {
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
    expect(findSecret(text)).toBeUndefined();
  });

  it('a limit of the heuristic: a value more than three words after the credential word', () => {
    expect(findSecret('The password of our staging server is s3cret!!')).toBeUndefined();
  });
});
