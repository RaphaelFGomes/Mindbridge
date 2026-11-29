/**
 * The session handoff is an ordinary memory with a reserved name: one per
 * project, replaced on every save. The MCP server writes it (`save_handoff`),
 * the CLI prints it (`mindbridge handoff`). Changing this orphans saved handoffs.
 */
export const HANDOFF = { name: 'handoff', type: 'project' } as const;
