import { describe, expect, it } from 'vitest';
import { CliError, EXIT } from './io.js';

describe('CliError', { tags: ['U-CLI-01'] }, () => {
  it('is named, and a failure unless told otherwise', () => {
    expect(new CliError('No such memory.')).toMatchObject({
      name: 'CliError',
      message: 'No such memory.',
      exitCode: EXIT.failure,
    });
    expect(new CliError('Bad flag.', EXIT.usage).exitCode).toBe(2);
  });
});
