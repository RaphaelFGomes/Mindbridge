import type { Memory, MemorySummary } from '@mindbridge/api-client';
import type { GitSnapshot } from './git.js';

export const scopeOf = (memory: Memory): string => memory.project ?? 'global';

/** One memory in full. */
export function formatMemory(memory: Memory): string {
  return [
    memory.name,
    `${memory.type} · ${scopeOf(memory)} · updated ${memory.updatedAt} · id ${memory.id}`,
    '',
    memory.description,
    '',
    memory.content,
    '',
  ].join('\n');
}

const line = (memory: MemorySummary) => `  [${memory.type}] ${memory.name}: ${memory.description}`;

function section(title: string, memories: MemorySummary[]): string[] {
  return [
    `${title} (${memories.length})`,
    ...(memories.length > 0 ? memories.map(line) : ['  (none yet)']),
  ];
}

/** One line per memory: this project's first, then the global ones. */
export function formatIndex(memories: MemorySummary[], project: string | null): string {
  const inProject = memories.filter((memory) => memory.project !== null);
  const global = memories.filter((memory) => memory.project === null);
  return [
    ...(project === null ? [] : [...section(`Project ${project}`, inProject), '']),
    ...section('Global', global),
    '',
  ].join('\n');
}

export const toJson = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

export interface HandoffCard {
  project: string;
  /** The project's handoff memory, if an assistant saved one. */
  handoff: Memory | null;
  git: GitSnapshot | null;
  /** Everything else this project sees: its memories and the global ones. */
  memories: Memory[];
}

const listing = (title: string, lines: string[]) =>
  lines.length === 0 ? [`${title}: none`] : [`${title}:`, '', '```text', ...lines, '```'];

function repository(git: GitSnapshot | null): string[] {
  if (git === null) return ['_Not run inside a git repository._'];
  return [
    `Branch: ${git.branch === '' ? '(detached HEAD)' : git.branch}`,
    '',
    ...listing('Uncommitted changes', git.changes),
    '',
    ...listing('Recent commits', git.commits),
  ];
}

const entry = (memory: Memory) => [
  `### ${memory.name} (${memory.type}, ${scopeOf(memory)})`,
  '',
  `> ${memory.description}`,
  '',
  memory.content,
];

/**
 * Markdown to paste into an assistant that can't reach Mindbridge: the last
 * session, the repository right now, and every memory in full (the assistant
 * can't look them up).
 */
export function formatHandoff({ project, handoff, git, memories }: HandoffCard): string {
  return [
    `# Handoff: ${project}`,
    '',
    "You are picking up work another AI assistant started. Below: where its session stopped, the state of the repository, and what Mindbridge (the memory the user's assistants share) knows about this project and the user.",
    '',
    ...(handoff === null
      ? [
          '_No handoff saved for this project yet: an assistant connected to Mindbridge saves one with the MCP tool `save_handoff`._',
        ]
      : [handoff.content, '', `_Saved ${handoff.updatedAt}._`]),
    '',
    '## Repository',
    '',
    ...repository(git),
    '',
    '## Memories',
    ...(memories.length === 0
      ? ['', '_None yet._']
      : memories.flatMap((memory) => ['', ...entry(memory)])),
    '',
  ].join('\n');
}
