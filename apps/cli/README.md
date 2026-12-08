# mindbridge-cli

Read and write the memory your AI assistants share, from the terminal.

[Mindbridge](https://github.com/RaphaelFGomes/Mindbridge) keeps one typed
memory store (`user`, `feedback`, `project`, `reference`) that Claude, Copilot,
Cursor and ChatGPT read and write through MCP. This CLI is the same memory for
people and scripts, and the way to carry a session to an assistant that can't
connect to Mindbridge.

## Requirements

- Node.js 22.12 or newer.
- A running Mindbridge API, 0.2.0 or newer (`mindbridge index` reads its
  `/v1/memories/index`), and an API key for it. The API is self-hosted for
  now: see [Getting started](https://github.com/RaphaelFGomes/Mindbridge#getting-started),
  then create a key on the server with `pnpm keys:create --name cli`.

## Install

```bash
npm install --global mindbridge-cli               # or one-off: npx mindbridge-cli <command>
export MINDBRIDGE_API_KEY=mb_...                 # the key, shown once by keys:create
export MINDBRIDGE_API_URL=http://127.0.0.1:4000  # the default
mindbridge --help
```

The package is `mindbridge-cli`; the command it installs is `mindbridge`.
Don't run `npx mindbridge`: on npm, `mindbridge` is an unrelated package.

Memories belong to the git repository you run the CLI in (its `origin`
remote, so SSH and HTTPS clones share them) or are global. Override the
project with `--project github.com/acme/widgets` or `MINDBRIDGE_PROJECT`.

## Commands

| Command                      | What it does                                                              |
| ---------------------------- | ------------------------------------------------------------------------- |
| `mindbridge index`           | This project's memories and the global ones, one line each (no content)   |
| `mindbridge get <memory>`    | One memory in full, by name (project first, then global) or id            |
| `mindbridge save <name>`     | Save a fact: `--type`, `--description`, `--content` (`-` reads stdin)     |
| `mindbridge update <memory>` | Change its type, name, description or content                             |
| `mindbridge delete <memory>` | Delete it: asks on a terminal, needs `--yes` in scripts                   |
| `mindbridge handoff`         | A Markdown card to paste into another assistant (see below)               |
| `mindbridge export`          | Write the project's memories into `AGENTS.md` and other instruction files |

```bash
mindbridge save prefers-pnpm --type feedback \
  --description "Use pnpm, never npm" --content "The team standardized on pnpm."
git log -1 --format=%B | mindbridge update prefers-pnpm --content -
mindbridge index --json | jq -r '.[].name'
```

**Handoff.** Assistants connected through MCP save where a session stands with
the `save_handoff` tool. `mindbridge handoff` prints it with the repository's
branch, uncommitted changes and recent commits, plus every memory in full:
paste it into a chat that can't reach Mindbridge (`mindbridge handoff | pbcopy`).

**Export.** `mindbridge export` writes the project's memories between
`<!-- mindbridge:start -->` and `<!-- mindbridge:end -->` in `AGENTS.md`, and in
`CLAUDE.md`, `.github/copilot-instructions.md` and `.cursor/rules/mindbridge.mdc`
when the repository uses them. Your own text around the block is kept. Global
memories are left out unless `--include-global`, since these files are usually
committed. `mindbridge export --check` writes nothing and fails when a file is
out of date.

## Scripting

Every command takes `--json`, which prints what the API returns. Data goes to
stdout and messages to stderr. Exit codes: `0` success, `1` failure (API error,
no such memory, cancelled), `2` usage or configuration error.

## License

[MIT](./LICENSE)
