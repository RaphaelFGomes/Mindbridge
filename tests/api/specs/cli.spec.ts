import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { expect, test } from '../fixtures.js';
import type { Memory } from '../support/memories-client.js';

/**
 * End to end: the built CLI as a separate process (stdin is not a terminal),
 * talking to the real API. What the CLI prints must be what the API stores.
 */
const parse = (stdout: string) => JSON.parse(stdout) as Memory;

test.describe('CLI', () => {
  test(
    'a memory saved with the CLI is stored by the API in the current project',
    { tag: '@BB-09' },
    async ({ cli, memories, project }) => {
      const result = await cli([
        'save',
        'deploy-freeze',
        '--type',
        'project',
        '--description',
        'No deploys until the 2nd',
        '--content',
        'Release freeze agreed with the platform team.',
        '--json',
      ]);
      expect(result.status, result.stderr).toBe(0);
      const saved = parse(result.stdout);
      memories.track(saved.id);

      const stored = await memories.listOk({ project, includeGlobal: false });
      expect(stored.items).toEqual([saved]);
      expect(saved).toMatchObject({ project, type: 'project', name: 'deploy-freeze' });
    },
  );

  test(
    'index and get print what the API stores',
    { tag: '@BB-09' },
    async ({ cli, memories, memory, project }) => {
      const created = await memories.createOk(memory({ description: 'Use pnpm 12 or newer' }));

      const index = await cli(['index']);
      expect(index.status, index.stderr).toBe(0);
      expect(index.stdout).toContain(
        `Project ${project} (1)\n  [feedback] ${created.name}: Use pnpm 12 or newer\n`,
      );

      const byName = await cli(['get', created.name, '--json']);
      expect(parse(byName.stdout)).toEqual(created);
      const byId = await cli(['get', created.id, '--json']);
      expect(parse(byId.stdout)).toEqual(created);
    },
  );

  test(
    'update takes the content from stdin',
    { tag: '@BB-09' },
    async ({ cli, memories, memory }) => {
      const created = await memories.createOk(memory());

      const result = await cli(['update', created.name, '--content', '-'], {
        input: 'Piped from another command.\n',
      });
      expect(result.status, result.stderr).toBe(0);
      expect(result.stdout).toBe(`Updated ${created.name} · id ${created.id}\n`);

      const response = await memories.get(created.id);
      // The API trims content, as it documents.
      expect(await response.json()).toMatchObject({ content: 'Piped from another command.' });
    },
  );

  test(
    'delete needs --yes without a terminal to ask on',
    { tag: '@BB-09' },
    async ({ cli, memories, memory }) => {
      const created = await memories.createOk(memory());

      const refused = await cli(['delete', created.name]);
      expect(refused).toMatchObject({
        status: 2,
        stdout: '',
        stderr: 'mindbridge: Not deleted: pass --yes when there is no terminal to ask on.\n',
      });
      expect((await memories.get(created.id)).status()).toBe(200);

      const deleted = await cli(['delete', created.name, '--yes']);
      expect(deleted.status, deleted.stderr).toBe(0);
      expect((await memories.get(created.id)).status()).toBe(404);
    },
  );

  test(
    'without MINDBRIDGE_PROJECT, the project comes from the git remote',
    { tag: '@BB-09' },
    async ({ cli, memories }) => {
      const repo = mkdtempSync(join(tmpdir(), 'mindbridge-cli-'));
      const slug = `cli-tests/${randomUUID()}`;
      try {
        execFileSync('git', ['init', '--quiet'], { cwd: repo });
        execFileSync('git', ['remote', 'add', 'origin', `git@github.com:${slug}.git`], {
          cwd: repo,
        });

        const result = await cli(
          ['save', 'from-git', '-t', 'user', '-d', 'Detected', '-c', 'From the remote', '--json'],
          { project: null, cwd: repo },
        );
        expect(result.status, result.stderr).toBe(0);
        const saved = parse(result.stdout);
        memories.track(saved.id);
        expect(saved.project).toBe(`github.com/${slug}`);
      } finally {
        rmSync(repo, { recursive: true, force: true });
      }
    },
  );

  test('a rejected key fails with the API explanation', { tag: '@BB-09' }, async ({ cli }) => {
    const result = await cli(['index'], { apiKey: `mb_${'x'.repeat(43)}` });
    expect(result).toMatchObject({
      status: 1,
      stdout: '',
      stderr: 'mindbridge: A valid API key is required: Authorization: Bearer <key>.\n',
    });
  });

  test(
    'a handoff saved through MCP is what the CLI prints, and a new one replaces it',
    { tag: '@BB-09' },
    async ({ cli, connectMcp, memories, project }) => {
      const client = await connectMcp();
      const save = async (args: Record<string, unknown>) => {
        const result = (await client.callTool({
          name: 'save_handoff',
          arguments: args,
        })) as CallToolResult;
        expect(result.isError, JSON.stringify(result.content)).toBeFalsy();
        return (result.structuredContent as { memory: Memory }).memory;
      };

      const first = await save({
        goal: 'Ship the CLI',
        state: 'Commands work.',
        nextSteps: ['Write the docs'],
      });
      memories.track(first.id);

      // Outside any repository, so the card doesn't depend on this checkout's state.
      const card = await cli(['handoff'], { cwd: tmpdir() });
      expect(card.status, card.stderr).toBe(0);
      expect(card.stdout).toContain(
        '## Goal\n\nShip the CLI\n\n## Current state\n\nCommands work.\n\n## Next steps\n\n1. Write the docs\n',
      );
      expect(card.stdout).toContain('_Not run inside a git repository._');

      const second = await save({
        goal: 'Release it',
        state: 'Docs done.',
        nextSteps: ['Tag v1.0'],
      });
      expect(second.id).toBe(first.id);
      const stored = await memories.listOk({ project, includeGlobal: false });
      expect(stored.items).toEqual([second]);
      expect(second).toMatchObject({
        name: 'handoff',
        type: 'project',
        description: 'Session handoff: Release it',
      });
    },
  );

  test(
    'export writes the memories into the repository, and --check sees later changes',
    { tag: '@BB-09' },
    async ({ cli, memories, memory }) => {
      const created = await memories.createOk(memory({ description: 'Use pnpm 12 or newer' }));
      const repo = mkdtempSync(join(tmpdir(), 'mindbridge-cli-export-'));
      try {
        execFileSync('git', ['init', '--quiet'], { cwd: repo });
        writeFileSync(join(repo, 'AGENTS.md'), '# Widgets\n\nHand-written notes.\n');

        const exported = await cli(['export'], { cwd: repo });
        expect(exported.status, exported.stderr).toBe(0);
        expect(exported.stdout).toBe('updated AGENTS.md\n');
        const agentsMd = readFileSync(join(repo, 'AGENTS.md'), 'utf8');
        expect(agentsMd).toMatch(/^# Widgets\n\nHand-written notes\.\n\n<!-- mindbridge:start -->/);
        expect(agentsMd).toContain(`#### ${created.name}\n\nUse pnpm 12 or newer`);

        expect((await cli(['export', '--check'], { cwd: repo })).status).toBe(0);
        await memories.update(created.id, { description: 'Use pnpm 13 or newer' });
        const stale = await cli(['export', '--check'], { cwd: repo });
        expect(stale).toMatchObject({ status: 1, stdout: 'out of date AGENTS.md\n' });
      } finally {
        rmSync(repo, { recursive: true, force: true });
      }
    },
  );
});
