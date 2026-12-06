import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

/**
 * The conversation every case starts from. Coding assistants put an MCP server's
 * instructions in their system prompt; promptfoo passes only the tools, so this
 * reads the instructions over MCP, from the server under test, like a client does.
 */
const PROJECT = 'github.com/acme/widgets';
const MCP_SERVER = fileURLToPath(new URL('../../apps/mcp/dist/index.js', import.meta.url));

let instructions;

async function serverInstructions() {
  if (instructions === undefined) {
    const client = new Client({ name: 'mindbridge-evals', version: '0.0.0' });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [MCP_SERVER],
        env: { ...process.env, MINDBRIDGE_PROJECT: PROJECT },
        stderr: 'ignore',
      }),
    );
    try {
      instructions = client.getInstructions();
    } finally {
      await client.close();
    }
    if (!instructions) throw new Error('The Mindbridge MCP server sent no instructions.');
  }
  return instructions;
}

/** `vars.systemSuffix`: a model-specific switch, set in promptfooconfig.yaml. */
export default async function prompt({ vars }) {
  return [
    {
      role: 'system',
      content: [
        `You are a coding assistant working in the repository ${PROJECT}. Today is 2026-12-16.`,
        '',
        '# MCP server instructions',
        '',
        '## mindbridge',
        await serverInstructions(),
        ...(vars.systemSuffix ? ['', vars.systemSuffix] : []),
      ].join('\n'),
    },
    { role: 'user', content: vars.question },
  ];
}
