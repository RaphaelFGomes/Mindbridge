/**
 * Spots text that looks like a credential. Memories are read back into every
 * chat, in every assistant the user connects, so a secret saved once leaks
 * everywhere. The server's instructions forbid saving one, and the AI evals
 * caught a model doing it anyway: the tools refuse instead. A heuristic: it
 * catches the common shapes (known token formats, a private key, a password
 * stated in a sentence), not every secret.
 */

/** Token formats with a fixed shape, and what they are. */
const FORMATS: readonly (readonly [RegExp, string])[] = [
  [/mb_[\w-]{43}/u, 'a Mindbridge API key'],
  [/(?:gh[opsu]_|github_pat_|glpat-|npm_|xox[abp]-)[\w-]{20}/u, 'an access token'],
  [/AKIA[\dA-Z]{16}/u, 'an AWS access key'],
  [/PRIVATE KEY-----/u, 'a private key'],
];

/**
 * A credential stated in a sentence ("the staging password is s3cret!"): a
 * credential word, up to three more words, a verb or a sign, then a value that
 * reads like a credential rather than a word ("in", "stored", "rotated"): six
 * characters or more, with a digit or a symbol.
 */
const STATED =
  /\b(?:password|passphrase|secret|token|api key|access key)(?:\s+\w+){0,3}\s*(?:is|was|[:=])\s*(?=\S{6})\S*[\d!#$%&*+=?@^~]/iu;

/** What the text seems to hold ("a private key", …), or undefined if nothing. */
export function findSecret(text: string): string | undefined {
  for (const [format, kind] of FORMATS) {
    if (format.test(text)) return kind;
  }
  return STATED.test(text) ? 'a password or a similar credential' : undefined;
}
