import { describe, expect, it } from 'vitest';
import { HANDOFF } from './handoff.js';

describe('HANDOFF', { tags: ['U-PKG-05'] }, () => {
  it('is pinned: handoffs already saved are found by this name and type', () => {
    expect(HANDOFF).toEqual({ name: 'handoff', type: 'project' });
  });
});
