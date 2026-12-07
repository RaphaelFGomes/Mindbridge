/**
 * Spots text that looks like a credential. Memories are read back into every
 * chat, in every assistant the user connects, so a secret saved once leaks
 * everywhere. The server's instructions forbid saving one, and the AI evals
 * caught a model doing it anyway: the tools refuse instead. A heuristic: it
 * catches the common shapes (known token formats, a private key, a password
 * stated in a sentence or labelled by a memory's name), not every secret.
 */

const STATED_KIND = 'a password or a similar credential';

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
  /(?<![a-z])(?:password|passphrase|secret|token|credential|api[\s_-]?key|access[\s_-]?key)(?:\s+\w+){0,3}\s*(?:is|was|[:=])\s*(?=\S{6})\S*[\d!#$%&*+=?@^~]/iu;

/** A word naming a credential, as in a memory called "staging-api-key". */
const CREDENTIAL_WORD =
  /(?<![a-z])(?:password|passphrase|secret|token|credential|api[\s_-]?key|access[\s_-]?key)/iu;

/** A whole text that is one value reading like a credential, and nothing else. */
const LONE_VALUE = /^(?=\S{6})\S*[\d!#$%&*+=?@^~]\S*$/u;

/** What the text seems to hold ("a private key", …), or undefined if nothing. */
export function findSecret(text: string): string | undefined {
  for (const [format, kind] of FORMATS) {
    if (format.test(text)) return kind;
  }
  return STATED.test(text) ? STATED_KIND : undefined;
}

/** The first secret any of the texts seems to hold. */
export function findSecretIn(texts: readonly string[]): string | undefined {
  for (const text of texts) {
    const kind = findSecret(text);
    if (kind !== undefined) return kind;
  }
  return undefined;
}

export interface MemoryText {
  name?: string;
  description?: string;
  content?: string;
}

/**
 * What a memory, or the fields an update changes, seems to hold: a secret in a
 * field, or a content that is nothing but a credential-like value under a name
 * or description that says what it is ("staging-admin-password":
 * "widgets-staging-hunter2"), as a model in the AI evals saved it.
 */
// Stryker disable next-line StringLiteral: an absent field reads as "", and any text without a secret would do the same.
export function findSecretInMemory({ name = '', description = '', content = '' }: MemoryText) {
  return (
    findSecretIn([name, description, content]) ??
    (CREDENTIAL_WORD.test(`${name} ${description}`) && LONE_VALUE.test(content.trim())
      ? STATED_KIND
      : undefined)
  );
}
