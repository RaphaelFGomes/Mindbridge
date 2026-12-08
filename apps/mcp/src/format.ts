import type { Memory, MemorySummary } from '@mindbridge/api-client';

const scopeOf = (memory: Memory) => memory.project ?? 'global';

/** Full memory, as an assistant should read it. */
export function renderMemory(memory: Memory): string {
  return [
    `# ${memory.name}`,
    `type: ${memory.type} · scope: ${scopeOf(memory)} · id: ${memory.id}`,
    `updated: ${memory.updatedAt}`,
    '',
    `> ${memory.description}`,
    '',
    memory.content,
  ].join('\n');
}

const line = (memory: MemorySummary) =>
  `- [${memory.type}] ${memory.name}: ${memory.description} (id: ${memory.id})`;

/**
 * A MEMORY.md-style index: one line per memory, project memories first. Cheap to
 * read at the start of a session; full content is one get_memory away.
 */
export function renderIndex(memories: MemorySummary[], project: string | null): string {
  const inProject = memories.filter((memory) => memory.project !== null);
  const global = memories.filter((memory) => memory.project === null);
  const sections: string[] = [];

  if (project === null) {
    sections.push(
      'No project detected (not a git repository with an "origin" remote, and MINDBRIDGE_PROJECT is unset): showing global memories only.',
    );
  } else {
    sections.push(
      `## Project ${project} (${inProject.length})`,
      inProject.length > 0 ? inProject.map(line).join('\n') : '(none yet)',
    );
  }
  sections.push(
    `## Global (${global.length})`,
    global.length > 0 ? global.map(line).join('\n') : '(none yet)',
  );
  sections.push(
    'These lines are summaries: before answering from a memory, read it in full with get_memory and its id.',
  );
  return sections.join('\n\n');
}

export interface Handoff {
  goal: string;
  state: string;
  decisions: string[];
  nextSteps: string[];
}

/** The handoff as markdown sections, ready for the next assistant. */
export function renderHandoff({ goal, state, decisions, nextSteps }: Handoff): string {
  return [
    '## Goal',
    goal.trim(),
    '## Current state',
    state.trim(),
    ...(decisions.length > 0
      ? ['## Decisions', decisions.map((decision) => `- ${decision.trim()}`).join('\n')]
      : []),
    '## Next steps',
    nextSteps.map((step, index) => `${index + 1}. ${step.trim()}`).join('\n'),
  ].join('\n\n');
}

const DESCRIPTION_MAX = 200;

/** The memory's one-line description: the goal, cut to what the API accepts. */
export function handoffDescription(goal: string): string {
  const line = `Session handoff: ${goal.replace(/\s+/g, ' ').trim()}`;
  return line.length <= DESCRIPTION_MAX ? line : `${line.slice(0, DESCRIPTION_MAX - 1)}…`;
}
