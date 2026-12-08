import {
  type ApiClient,
  createApiClient,
  type MemoryPatch,
  type MemoryType,
  MindbridgeApiError,
} from '@mindbridge/api-client';
import { ConfigError, detectProject, HANDOFF, loadConfig } from '@mindbridge/context';
import { Command, CommanderError, Option } from 'commander';
import pkg from '../package.json' with { type: 'json' };
import { formatHandoff, formatIndex, formatMemory, scopeOf, toJson } from './format.js';
import { applyPlan, planExport, renderBlock, TARGETS, type Target } from './export.js';
import { gitSnapshot, repositoryRoot } from './git.js';
import { CliError, EXIT, type Io } from './io.js';
import { findMemory, indexVisible, listVisible } from './memories.js';

const MEMORY_TYPES: readonly MemoryType[] = ['user', 'feedback', 'project', 'reference'];

const NO_PROJECT =
  'No project detected (no git "origin" remote here, MINDBRIDGE_PROJECT is unset and --project was not given)';

const HELP_FOOTER = `
Environment:
  MINDBRIDGE_API_URL  API address (default: http://127.0.0.1:4000)
  MINDBRIDGE_API_KEY  API key, created on the Mindbridge server: pnpm keys:create --name cli
  MINDBRIDGE_PROJECT  project key, instead of the git remote of the current directory

Exit codes: 0 success, 1 failure, 2 usage or configuration error.`;

interface Session {
  api: ApiClient;
  project: string | null;
}

interface ScopeOptions {
  global?: boolean;
}

interface JsonOption {
  json?: boolean;
}

const typeOption = () => new Option('-t, --type <type>', 'memory type').choices(MEMORY_TYPES);

/** Runs one command line and returns the exit code. Never calls process.exit. */
export async function main(argv: string[], io: Io): Promise<number> {
  try {
    await buildProgram(io).parseAsync(argv, { from: 'user' });
    return EXIT.ok;
  } catch (error) {
    return report(error, io);
  }
}

function report(error: unknown, io: Io): number {
  // Commander has already printed its message (or the help, or the version).
  if (error instanceof CommanderError) return error.exitCode === 0 ? EXIT.ok : EXIT.usage;
  if (error instanceof ConfigError) {
    io.stderr(`${error.message}\n`);
    return EXIT.usage;
  }
  if (error instanceof CliError) {
    io.stderr(`mindbridge: ${error.message}\n`);
    return error.exitCode;
  }
  if (error instanceof MindbridgeApiError) {
    const fields = error.fieldErrors.map(({ path, message }) => `  ${path}: ${message}\n`);
    io.stderr(`mindbridge: ${error.message}\n${fields.join('')}`);
    return EXIT.failure;
  }
  throw error; // a bug: let Node print the stack trace
}

function buildProgram(io: Io): Command {
  const program = new Command('mindbridge')
    .description('Read and write the memory your AI assistants share.')
    .version(pkg.version)
    .option('-p, --project <key>', 'project key (default: MINDBRIDGE_PROJECT or the git remote)')
    .addHelpText('after', HELP_FOOTER)
    // Subcommand help lists --project too.
    .configureHelp({ showGlobalOptions: true })
    .configureOutput({
      writeOut: io.stdout,
      writeErr: io.stderr,
      getOutHelpWidth: () => io.columns,
      getErrHelpWidth: () => io.columns,
    })
    .exitOverride();

  /** Configuration is read only when a command needs the API, so --help always works. */
  async function connect(): Promise<Session> {
    const { project: flag } = program.opts<{ project?: string }>();
    const config = loadConfig({
      ...io.env,
      ...(flag !== undefined && { MINDBRIDGE_PROJECT: flag }),
    });
    const api = createApiClient({
      baseUrl: config.MINDBRIDGE_API_URL,
      apiKey: config.MINDBRIDGE_API_KEY,
      ...(io.fetch && { fetch: io.fetch }),
    });
    return { api, project: config.MINDBRIDGE_PROJECT ?? (await detectProject(io.cwd)) };
  }

  const content = (value: string) => (value === '-' ? io.readStdin() : Promise.resolve(value));
  const print = (json: boolean | undefined, value: unknown, text: string) => {
    io.stdout(json ? toJson(value) : text);
  };

  program
    .command('index')
    .description('list the memories of this project and the global ones, one line each')
    .addOption(typeOption())
    .option('--json', 'print JSON')
    .action(async (options: JsonOption & { type?: MemoryType }) => {
      const { api, project } = await connect();
      const memories = await indexVisible(api, project, options.type);
      if (project === null && !options.json) io.stderr(`${NO_PROJECT}: global memories only.\n`);
      print(options.json, memories, formatIndex(memories, project));
    });

  program
    .command('get')
    .description('print one memory in full')
    .argument('<memory>', 'name or id')
    .option('-g, --global', 'look only among the global memories')
    .option('--json', 'print JSON')
    .action(async (ref: string, options: ScopeOptions & JsonOption) => {
      const { api, project } = await connect();
      const memory = await findMemory(api, ref, options.global ? null : project);
      print(options.json, memory, formatMemory(memory));
    });

  program
    .command('save')
    .description('save one fact, in this project (default) or global')
    .argument('<name>', 'kebab-case name, unique in its scope')
    .addOption(typeOption().makeOptionMandatory())
    .requiredOption('-d, --description <text>', 'one line, used to decide relevance')
    .requiredOption('-c, --content <text>', 'the fact itself (markdown); "-" reads stdin')
    .option('-g, --global', 'save it as a global memory')
    .option('--json', 'print JSON')
    .action(
      async (
        name: string,
        options: ScopeOptions &
          JsonOption & { type: MemoryType; description: string; content: string },
      ) => {
        const { api, project } = await connect();
        if (!options.global && project === null) {
          throw new CliError(`${NO_PROJECT}: pass --global to save a global memory.`, EXIT.usage);
        }
        const memory = await api.create({
          project: options.global ? null : project,
          type: options.type,
          name,
          description: options.description,
          content: await content(options.content),
        });
        print(
          options.json,
          memory,
          `Saved ${memory.name} (${memory.type}, ${scopeOf(memory)}) · id ${memory.id}\n`,
        );
      },
    );

  program
    .command('update')
    .description('change the type, name, description or content of a memory')
    .argument('<memory>', 'name or id')
    .addOption(typeOption())
    .option('-n, --name <name>', 'new name')
    .option('-d, --description <text>', 'new description')
    .option('-c, --content <text>', 'new content; "-" reads stdin')
    .option('-g, --global', 'look only among the global memories')
    .option('--json', 'print JSON')
    .action(async (ref: string, options: ScopeOptions & JsonOption & MemoryPatch) => {
      const patch: MemoryPatch = {
        ...(options.type !== undefined && { type: options.type }),
        ...(options.name !== undefined && { name: options.name }),
        ...(options.description !== undefined && { description: options.description }),
        ...(options.content !== undefined && { content: await content(options.content) }),
      };
      if (Object.keys(patch).length === 0) {
        throw new CliError(
          'Nothing to update: pass --type, --name, --description or --content.',
          EXIT.usage,
        );
      }
      const { api, project } = await connect();
      const target = await findMemory(api, ref, options.global ? null : project);
      const memory = await api.update(target.id, patch);
      print(options.json, memory, `Updated ${memory.name} · id ${memory.id}\n`);
    });

  program
    .command('delete')
    .description('delete a memory (asks first, unless --yes)')
    .argument('<memory>', 'name or id')
    .option('-g, --global', 'look only among the global memories')
    .option('-y, --yes', 'do not ask for confirmation')
    .action(async (ref: string, options: ScopeOptions & { yes?: boolean }) => {
      const { api, project } = await connect();
      const memory = await findMemory(api, ref, options.global ? null : project);
      if (!options.yes) {
        const answer = await io.confirm(
          `Delete ${memory.name} (${memory.type}, ${scopeOf(memory)})? [y/N] `,
        );
        if (answer === null) {
          throw new CliError(
            'Not deleted: pass --yes when there is no terminal to ask on.',
            EXIT.usage,
          );
        }
        if (!answer) throw new CliError('Not deleted.');
      }
      await api.remove(memory.id);
      io.stdout(`Deleted ${memory.name} · id ${memory.id}\n`);
    });

  program
    .command('handoff')
    .description(
      'print a card to paste into another assistant: the last session, the repository and the memories',
    )
    .option('--json', 'print JSON')
    .action(async (options: JsonOption) => {
      const { api, project } = await connect();
      if (project === null) {
        throw new CliError(`${NO_PROJECT}: handoffs belong to a project.`, EXIT.usage);
      }
      const [visible, git] = await Promise.all([listVisible(api, project), gitSnapshot(io.cwd)]);
      const handoff =
        visible.find((memory) => memory.project === project && memory.name === HANDOFF.name) ??
        null;
      const card = {
        project,
        handoff,
        git,
        memories: visible.filter((memory) => memory !== handoff),
      };
      print(options.json, card, formatHandoff(card));
    });

  program
    .command('export')
    .description(
      "write this project's memories into AGENTS.md and the instruction files of the tools the repository uses",
    )
    .addOption(
      new Option(
        '--target <targets...>',
        'files to write (default: AGENTS.md, plus CLAUDE.md, Copilot and Cursor files when the repository has them)',
      ).choices(TARGETS),
    )
    .option(
      '--include-global',
      'export global memories too (often personal: review before committing)',
    )
    .option('--check', 'write nothing; fail if a file is out of date (for CI)')
    .option('--json', 'print JSON')
    .action(
      async (
        options: JsonOption & { target?: Target[]; includeGlobal?: boolean; check?: boolean },
      ) => {
        const { api, project } = await connect();
        if (project === null) {
          throw new CliError(`${NO_PROJECT}: export writes a project's memories.`, EXIT.usage);
        }
        const memories = (await listVisible(api, project)).filter(
          (memory) =>
            // The handoff is session state, not something to commit.
            !(memory.project === project && memory.name === HANDOFF.name) &&
            (options.includeGlobal === true || memory.project !== null),
        );
        const root = (await repositoryRoot(io.cwd)) ?? io.cwd;
        const plan = await planExport(root, renderBlock(project, memories), options.target);
        const stale = plan.filter((file) => file.status === 'created' || file.status === 'updated');

        if (!options.check) await applyPlan(root, plan);
        const files = plan.map(({ target, path, status }) => ({ target, path, status }));
        const label = (status: string) =>
          !options.check ? status : status === 'unchanged' ? 'up to date' : 'out of date';
        print(
          options.json,
          files,
          plan
            .map((file) =>
              file.status === 'skipped'
                ? `skipped ${file.path} (${file.reason})\n`
                : `${label(file.status)} ${file.path}\n`,
            )
            .join(''),
        );
        if (options.includeGlobal && memories.some((memory) => memory.project === null)) {
          io.stderr(
            'Global memories included: they are often personal, so review the files before committing them.\n',
          );
        }
        if (options.check && stale.length > 0) {
          throw new CliError(
            `Out of date: ${stale.map((file) => file.path).join(', ')}. Run \`mindbridge export\` and commit the result.`,
          );
        }
      },
    );

  return program;
}
