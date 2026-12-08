/** Where the API runs and the key to use: `k6 run -e API_URL=... -e MINDBRIDGE_API_KEY=...`. */
export const API_URL = __ENV.API_URL ?? 'http://127.0.0.1:4000';
export const API_KEY = __ENV.MINDBRIDGE_API_KEY ?? '';

export const MEMORY_TYPES = ['user', 'feedback', 'project', 'reference'] as const;

/**
 * The remote MCP endpoint, a token its authorization server signed, and the
 * project the server serves (its MINDBRIDGE_PROJECT): the MCP index scenario.
 */
export const MCP_URL = __ENV.MCP_URL ?? 'http://127.0.0.1:4330/mcp';
export const MCP_TOKEN = __ENV.MCP_TOKEN ?? '';
export const MCP_PROJECT = __ENV.MCP_PROJECT ?? 'github.com/k6/mcp-index';
