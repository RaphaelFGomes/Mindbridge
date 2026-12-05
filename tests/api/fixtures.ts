import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  getDefaultEnvironment,
  StdioClientTransport,
} from '@modelcontextprotocol/sdk/client/stdio.js';
import { test as base, type APIRequestContext } from '@playwright/test';
import { loadContract, type Contract } from './support/contract.js';
import { MemoriesClient, type NewMemory } from './support/memories-client.js';
import {
  startAuthorizationServer,
  startRemoteMcp,
  type AuthorizationServer,
} from './support/remote-mcp.js';

/** The built MCP server binary, run exactly as an assistant would spawn it. */
const MCP_SERVER = fileURLToPath(new URL('../../apps/mcp/dist/index.js', import.meta.url));

/** The built CLI, run as a person or a script would. */
const CLI = fileURLToPath(new URL('../../apps/cli/dist/index.js', import.meta.url));

export interface CliOptions {
  /** Defaults to the test's project; null leaves MINDBRIDGE_PROJECT unset (git detection). */
  project?: string | null;
  apiKey?: string;
  cwd?: string;
  /** Written to stdin, which is never a terminal here. */
  input?: string;
}

export interface CliResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

export interface McpOptions {
  /** Defaults to the test's project; null leaves MINDBRIDGE_PROJECT unset (git detection). */
  project?: string | null;
  apiKey?: string;
  cwd?: string;
}

const testRunKey = () => {
  const key = process.env.MINDBRIDGE_API_KEY;
  if (!key) throw new Error('MINDBRIDGE_API_KEY is not set; global setup should have created one');
  return key;
};

export interface RemoteMcp {
  /** The MCP endpoint, also the audience its tokens need. */
  url: string;
  issuer: string;
  /** MINDBRIDGE_PROJECT of this server: remote clients have no git repository. */
  project: string;
  /** Mints tokens at the fake authorization server: the owner's, for this server, by default. */
  token: AuthorizationServer['token'];
}

interface WorkerFixtures {
  contract: Contract;
  /** The built remote MCP server (HTTP + OAuth), with a fake authorization server; one per worker. */
  remoteMcp: RemoteMcp;
}

interface TestFixtures {
  /** Like `request`, but authenticated with the test run's API key. */
  api: APIRequestContext;
  memories: MemoriesClient;
  /** A project key no other test uses, so tests can run in parallel on one database. */
  project: string;
  /** Builds a valid memory in `project` with a unique name. */
  memory: (overrides?: Partial<NewMemory>) => NewMemory;
  /** Spawns the MCP server over stdio and returns a connected MCP client. */
  connectMcp: (options?: McpOptions) => Promise<Client>;
  /** Runs the CLI to completion. */
  cli: (args: string[], options?: CliOptions) => Promise<CliResult>;
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  contract: [
    async ({ playwright }, use, workerInfo) => {
      const request = await playwright.request.newContext({
        baseURL: workerInfo.project.use.baseURL,
      });
      await use(await loadContract(request));
      await request.dispose();
    },
    { scope: 'worker' },
  ],

  remoteMcp: [
    // eslint-disable-next-line no-empty-pattern -- Playwright requires a destructuring pattern here.
    async ({}, use, workerInfo) => {
      const authorizationServer = await startAuthorizationServer();
      const project = `github.com/api-tests/remote-mcp-${randomUUID()}`;
      const server = await startRemoteMcp({
        apiUrl: workerInfo.project.use.baseURL ?? '',
        apiKey: testRunKey(),
        issuer: authorizationServer.issuer,
        port: 4310 + workerInfo.parallelIndex,
        project,
      });
      await use({
        url: server.url,
        issuer: authorizationServer.issuer,
        project,
        // Tokens for this server's resource unless a test says otherwise.
        token: (claims, options) =>
          authorizationServer.token({ aud: server.url, ...claims }, options),
      });
      await server.stop();
      await authorizationServer.close();
    },
    { scope: 'worker' },
  ],

  // eslint-disable-next-line no-empty-pattern -- Playwright requires a destructuring pattern here.
  project: async ({}, use) => {
    await use(`github.com/api-tests/${randomUUID()}`);
  },

  memory: async ({ project }, use) => {
    await use((overrides = {}) => ({
      project,
      type: 'feedback',
      name: `memory-${randomUUID()}`,
      description: 'Use pnpm, never npm',
      content: 'The widgets team standardized on pnpm workspaces.',
      ...overrides,
    }));
  },

  api: async ({ playwright, baseURL }, use) => {
    const api = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: {
        accept: 'application/json, application/problem+json',
        authorization: `Bearer ${testRunKey()}`,
      },
    });
    await use(api);
    await api.dispose();
  },

  connectMcp: async ({ baseURL, project }, use) => {
    const clients: Client[] = [];
    await use(async ({ project: scope = project, apiKey = testRunKey(), cwd } = {}) => {
      const transport = new StdioClientTransport({
        command: process.execPath,
        args: [MCP_SERVER],
        ...(cwd !== undefined && { cwd }),
        // Safe defaults (PATH, HOME...) plus Mindbridge settings: nothing else leaks in.
        env: {
          ...getDefaultEnvironment(),
          MINDBRIDGE_API_URL: baseURL ?? '',
          MINDBRIDGE_API_KEY: apiKey,
          ...(scope !== null && { MINDBRIDGE_PROJECT: scope }),
        },
        stderr: 'pipe',
      });
      const client = new Client({ name: 'mindbridge-e2e', version: '0.0.0' });
      await client.connect(transport);
      clients.push(client);
      return client;
    });
    await Promise.all(clients.map((client) => client.close()));
  },

  cli: async ({ baseURL, project }, use) => {
    await use(
      (args, { project: scope = project, apiKey = testRunKey(), cwd, input = '' } = {}) =>
        new Promise((resolve, reject) => {
          const child = spawn(process.execPath, [CLI, ...args], {
            ...(cwd !== undefined && { cwd }),
            // PATH for git, HOME for its config, plus Mindbridge settings: nothing else leaks in.
            env: {
              PATH: process.env.PATH,
              HOME: process.env.HOME,
              MINDBRIDGE_API_URL: baseURL,
              MINDBRIDGE_API_KEY: apiKey,
              ...(scope !== null && { MINDBRIDGE_PROJECT: scope }),
            },
          });
          let stdout = '';
          let stderr = '';
          child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk));
          child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));
          child.on('error', reject);
          child.on('close', (status) => {
            resolve({ status, stdout, stderr });
          });
          child.stdin.end(input);
        }),
    );
  },

  memories: async ({ api, contract }, use) => {
    const client = new MemoriesClient(api, contract);
    await use(client);
    await client.cleanup();
  },
});

export { expect } from '@playwright/test';
