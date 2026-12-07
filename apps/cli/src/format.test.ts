import { describe, expect, it } from 'vitest';
import { memory } from '../test/fake-api.js';
import { formatHandoff } from './format.js';

const PROJECT = 'github.com/acme/widgets';
const INTRO =
  "You are picking up work another AI assistant started. Below: where its session stopped, the state of the repository, and what Mindbridge (the memory the user's assistants share) knows about this project and the user.";

describe('formatHandoff', { tags: ['U-CLI-08'] }, () => {
  const handoff = memory({
    name: 'handoff',
    project: PROJECT,
    type: 'project',
    content: '## Goal\n\nShip the CLI',
  });
  const pnpm = memory({ name: 'prefers-pnpm', project: PROJECT, description: 'Use pnpm' });
  const concise = memory({ name: 'concise', type: 'user', content: 'Short answers.' });

  it('puts the session first, then the repository, then every memory in full', () => {
    expect(
      formatHandoff({
        project: PROJECT,
        handoff,
        git: {
          branch: 'feature/cli',
          changes: [' M src/main.ts', '?? notes.md'],
          commits: ['abc1234 feat: index', 'def5678 chore: init'],
        },
        memories: [pnpm, concise],
      }),
    ).toBe(
      [
        `# Handoff: ${PROJECT}`,
        '',
        INTRO,
        '',
        '## Goal',
        '',
        'Ship the CLI',
        '',
        '_Saved 2026-11-02T10:00:00.000Z._',
        '',
        '## Repository',
        '',
        'Branch: feature/cli',
        '',
        'Uncommitted changes:',
        '',
        '```text',
        ' M src/main.ts',
        '?? notes.md',
        '```',
        '',
        'Recent commits:',
        '',
        '```text',
        'abc1234 feat: index',
        'def5678 chore: init',
        '```',
        '',
        '## Memories',
        '',
        `### prefers-pnpm (feedback, ${PROJECT})`,
        '',
        '> Use pnpm',
        '',
        'Content of prefers-pnpm',
        '',
        '### concise (user, global)',
        '',
        '> About concise',
        '',
        'Short answers.',
        '',
      ].join('\n'),
    );
  });

  it('says what is missing: no handoff, a detached clean repository, no memories', () => {
    const card = formatHandoff({
      project: PROJECT,
      handoff: null,
      git: { branch: '', changes: [], commits: [] },
      memories: [],
    });
    expect(card).toContain(
      `${INTRO}\n\n_No handoff saved for this project yet: an assistant connected to Mindbridge saves one with the MCP tool \`save_handoff\`._\n\n## Repository\n`,
    );
    expect(card).toContain(
      '## Repository\n\nBranch: (detached HEAD)\n\nUncommitted changes: none\n\nRecent commits: none\n\n## Memories\n\n_None yet._\n',
    );
  });

  it('notes when it is not run in a repository', () => {
    const card = formatHandoff({ project: PROJECT, handoff, git: null, memories: [] });
    expect(card).toContain('## Repository\n\n_Not run inside a git repository._\n\n## Memories');
  });
});
