import type { Memory } from '@mindbridge/api-client';
import { describe, expect, it } from 'vitest';
import { handoffDescription, renderHandoff, renderIndex, renderMemory } from './format.js';

const memory = (overrides: Partial<Memory> = {}): Memory => ({
  id: 'id-1',
  project: 'github.com/acme/widgets',
  type: 'feedback',
  name: 'prefers-pnpm',
  description: 'Use pnpm, never npm',
  content: 'The team uses pnpm.',
  createdAt: '2026-11-25T10:00:00.000Z',
  updatedAt: '2026-11-26T10:00:00.000Z',
  ...overrides,
});

describe('renderMemory', { tags: ['U-MCP-05'] }, () => {
  it('renders a project memory', () => {
    expect(renderMemory(memory())).toBe(
      [
        '# prefers-pnpm',
        'type: feedback · scope: github.com/acme/widgets · id: id-1',
        'updated: 2026-11-26T10:00:00.000Z',
        '',
        '> Use pnpm, never npm',
        '',
        'The team uses pnpm.',
      ].join('\n'),
    );
  });

  it('calls a memory without project global', () => {
    expect(renderMemory(memory({ project: null }))).toContain('scope: global ·');
  });
});

describe('renderIndex', { tags: ['U-MCP-03'] }, () => {
  const global = memory({ id: 'id-2', project: null, type: 'user', name: 'prefers-concise' });

  it('lists project memories, then global ones, then how to read one', () => {
    expect(renderIndex([memory(), global], 'github.com/acme/widgets')).toBe(
      [
        '## Project github.com/acme/widgets (1)',
        '- [feedback] prefers-pnpm: Use pnpm, never npm (id: id-1)',
        '## Global (1)',
        '- [user] prefers-concise: Use pnpm, never npm (id: id-2)',
        'These lines are summaries: before answering from a memory, read it in full with get_memory and its id.',
      ].join('\n\n'),
    );
  });

  it('puts each memory on its own line', () => {
    const second = memory({ id: 'id-3', name: 'uses-turbo', description: 'Turborepo for tasks' });
    const third = memory({ id: 'id-4', project: null, name: 'tz', description: 'UTC everywhere' });
    const sections = renderIndex(
      [memory(), second, global, third],
      'github.com/acme/widgets',
    ).split('\n\n');
    expect(sections[1]?.split('\n')).toHaveLength(2);
    expect(sections[3]?.split('\n')).toHaveLength(2);
  });

  it('says when a section is empty', () => {
    expect(renderIndex([], 'github.com/acme/widgets')).toBe(
      [
        '## Project github.com/acme/widgets (0)',
        '(none yet)',
        '## Global (0)',
        '(none yet)',
        'These lines are summaries: before answering from a memory, read it in full with get_memory and its id.',
      ].join('\n\n'),
    );
  });

  it('explains global-only mode when no project is detected', () => {
    const text = renderIndex([global], null);
    expect(text.split('\n\n')[0]).toMatch(/^No project detected/);
    expect(text).not.toContain('## Project');
    expect(text).toContain('## Global (1)');
  });
});

describe('renderHandoff', { tags: ['U-MCP-06'] }, () => {
  it('renders the sections in order, every entry trimmed and on its own line', () => {
    expect(
      renderHandoff({
        goal: ' Ship the CLI\n',
        state: '\nHalfway. ',
        decisions: [' Bundle it ', 'Keep npm deps external\n'],
        nextSteps: [' Test it ', 'Release it'],
      }),
    ).toBe(
      [
        '## Goal',
        'Ship the CLI',
        '## Current state',
        'Halfway.',
        '## Decisions',
        '- Bundle it\n- Keep npm deps external',
        '## Next steps',
        '1. Test it\n2. Release it',
      ].join('\n\n'),
    );
  });

  it('leaves out the decisions when there are none', () => {
    expect(
      renderHandoff({ goal: 'Ship', state: 'Halfway.', decisions: [], nextSteps: ['Test it'] }),
    ).toBe('## Goal\n\nShip\n\n## Current state\n\nHalfway.\n\n## Next steps\n\n1. Test it');
  });
});

describe('handoffDescription', { tags: ['U-MCP-06'] }, () => {
  it('fits the goal on one line', () => {
    expect(handoffDescription('Ship\n  the   CLI ')).toBe('Session handoff: Ship the CLI');
  });

  it('cuts a long goal to the 200 characters the API accepts', () => {
    const prefix = 'Session handoff: ';
    const fits = 'g'.repeat(200 - prefix.length);
    expect(handoffDescription(fits)).toBe(`${prefix}${fits}`);
    const cut = handoffDescription(`${fits}x`);
    expect(cut).toHaveLength(200);
    expect(cut).toBe(`${prefix}${'g'.repeat(fits.length - 1)}…`);
  });
});
