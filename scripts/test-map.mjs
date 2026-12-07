/**
 * Builds the test map and the test case suite from one source, docs/test-map.md:
 * - docs/test-map.html: an interactive mind map, self-contained (no library, no
 *   network): open it in a browser.
 * - docs/test-map.mm: the same map for Freeplane or FreeMind (XMind imports it).
 * - docs/test-cases.md, .csv and .json: the test cases, readable, ready to import
 *   into a test management tool, and declared as tags by the Vitest configs.
 * Each automated test carries the ID of its case (Vitest `tags`, Playwright
 * `tag`). It fails when a test has none, when an ID is no case, and when a case
 * lacks steps, an expected result or a status.
 * Run: pnpm docs:test-map (or with --tests to list the automated tests).
 * CI fails when the generated files are out of date.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const ROOT = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8');
const write = (path, content) => writeFileSync(new URL(path, ROOT), content);

/** One colour per top-level branch, readable on light and dark backgrounds. */
const PALETTE = ['#2563eb', '#ea580c', '#16a34a', '#9333ea', '#0891b2', '#db2777'];

const STATUS = {
  automated: { mark: '⚙', label: 'Automated' },
  manual: { mark: '✋', label: 'Manual' },
  planned: { mark: '🔧', label: 'To automate' },
};

/** Markdown escapes (\_, \*) read as the characters they stand for. */
const unescape = (text) => text.replace(/\\([\\`*_{}[\]()#+\-.!|])/gu, '$1');

/**
 * Headings and bullets become the map's nodes. A case is a bullet starting with
 * its ID in backticks; under it, "▸" bullets are its steps, "✓" its expected
 * result, "⚙" what automates it (path › test or job), "✋" why it is manual and
 * "🔧" how it will be automated. Anything else (prose, comments) is skipped.
 */
export function parseOutline(markdown) {
  const root = { text: '', children: [] };
  const stack = [{ depth: 0, node: root }];
  let headingDepth = 0;
  let inComment = false;
  for (const line of markdown.split('\n')) {
    if (line.includes('<!--')) inComment = true;
    if (inComment) {
      if (line.includes('-->')) inComment = false;
      continue;
    }
    const heading = /^(#{1,6})\s+(.+)$/u.exec(line);
    const bullet = /^(\s*)[-*]\s+(.+)$/u.exec(line);
    let depth;
    let text;
    if (heading) {
      depth = heading[1].length;
      headingDepth = depth;
      text = heading[2];
    } else if (bullet) {
      depth = headingDepth + 1 + Math.floor(bullet[1].length / 2);
      text = bullet[2];
    } else {
      continue;
    }
    while (stack.at(-1).depth >= depth) stack.pop();
    const parent = stack.at(-1).node;
    const detail = bullet ? /^(✓|▸|⚙|✋|🔧)\s*(.*)$/u.exec(text.trim()) : null;
    if (detail) {
      const [, mark, value] = detail;
      const content = unescape(value.trim());
      if (mark === '✓') parent.expected = content;
      if (mark === '▸') (parent.steps ??= []).push(content);
      if (mark === '⚙') (parent.automated ??= []).push(content);
      if (mark === '✋') parent.manual = content;
      if (mark === '🔧') parent.planned = content;
      continue;
    }
    const id = bullet ? /^`([^`]+)`\s+(.+)$/u.exec(text.trim()) : null;
    const node = id
      ? { id: id[1], text: unescape(id[2].trim()), children: [] }
      : { text: unescape(text.trim()), children: [] };
    parent.children.push(node);
    stack.push({ depth, node });
  }
  if (root.children.length !== 1) throw new Error('The outline needs exactly one top heading.');
  return root.children[0];
}

/** Every case of the tree, with the group, layer and area it sits in. */
export function casesOf(tree) {
  const cases = [];
  (function walk(node, trail) {
    if (node.children.length === 0) {
      const [group = '', layer = '', area = ''] = trail;
      cases.push({ node, group, layer, area });
      return;
    }
    for (const child of node.children) walk(child, node === tree ? [] : [...trail, node.text]);
  })(tree, []);
  return cases;
}

const statusOf = (node) =>
  (node.automatedBy ?? node.automated ?? []).length > 0
    ? 'automated'
    : node.manual
      ? 'manual'
      : node.planned
        ? 'planned'
        : undefined;

/** The automated tests in the repository: test files, with their tests and describe blocks. */
export function inventory() {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: new URL(ROOT),
    encoding: 'utf8',
  })
    .split('\n')
    .filter((path) => /\.(?:test|spec)\.(?:ts|tsx|mjs)$|\.pact\.ts$/u.test(path))
    .filter((path) => existsSync(new URL(path, ROOT)));
  const NOT_TESTS = new Set([
    'step',
    'use',
    'beforeEach',
    'afterEach',
    'beforeAll',
    'afterAll',
    'configure',
    'info',
    'extend',
    'fixme',
    'slow',
  ]);
  const result = new Map();
  for (const path of files) {
    const source = ts.createSourceFile(
      path,
      read(path),
      ts.ScriptTarget.Latest,
      true,
      path.endsWith('.mjs') ? ts.ScriptKind.JS : ts.ScriptKind.TSX,
    );
    const tests = [];
    const titles = new Set();
    const chainOf = (call) => {
      const chain = [];
      let expression = call.expression;
      for (;;) {
        if (ts.isPropertyAccessExpression(expression)) {
          chain.unshift(expression.name.text);
          expression = expression.expression;
        } else if (ts.isCallExpression(expression)) {
          expression = expression.expression;
        } else break;
      }
      if (ts.isIdentifier(expression)) chain.unshift(expression.text);
      return chain;
    };
    const titleOf = (call) => {
      const [first] = call.arguments;
      if (!first) return undefined;
      if (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first)) return first.text;
      if (ts.isTemplateExpression(first)) return first.getText(source).slice(1, -1);
      return undefined;
    };
    /** The case IDs a call declares: Vitest's `tags`, Playwright's `tag` (its "@" dropped). */
    const tagsOf = (call) => {
      const options = call.arguments[1];
      if (!options || !ts.isObjectLiteralExpression(options)) return [];
      const ids = [];
      for (const property of options.properties) {
        if (!ts.isPropertyAssignment(property)) continue;
        if (!['tags', 'tag'].includes(property.name.getText(source))) continue;
        const values = ts.isArrayLiteralExpression(property.initializer)
          ? property.initializer.elements
          : [property.initializer];
        for (const value of values) {
          if (ts.isStringLiteral(value)) ids.push(value.text.replace(/^@/u, ''));
        }
      }
      return ids;
    };
    const carriers = [];
    const visit = (node, describes, inherited, open) => {
      if (ts.isCallExpression(node)) {
        const chain = chainOf(node);
        const title = titleOf(node);
        const isDescribe =
          chain[0] === 'describe' || (chain[0] === 'test' && chain[1] === 'describe');
        const isTest =
          (chain[0] === 'it' || chain[0] === 'test') &&
          !isDescribe &&
          !chain.slice(1).some((name) => NOT_TESTS.has(name));
        if (title !== undefined && (isDescribe || isTest)) {
          titles.add(title);
          const own = tagsOf(node);
          const carrier =
            own.length > 0 ? { title, describe: isDescribe, tags: own, count: 0 } : undefined;
          if (carrier) carriers.push(carrier);
          const tags = [...new Set([...inherited, ...own])];
          const active = carrier ? [...open, carrier] : open;
          if (isTest) {
            tests.push({ title, describes, tags });
            for (const holder of active) holder.count++;
            return;
          }
          node.arguments.forEach((argument) =>
            ts.forEachChild(argument, (child) => visit(child, [...describes, title], tags, active)),
          );
          return;
        }
      }
      ts.forEachChild(node, (child) => visit(child, describes, inherited, open));
    };
    visit(source, [], [], []);
    if (tests.length > 0) result.set(path, { tests, titles, carriers });
  }
  return result;
}

/**
 * Checks the cases against the tests, and links them: each case gets
 * `automatedBy` (the tests tagged with its ID, then its "⚙" CI or config links)
 * and `testCount`. Returns the problems found.
 */
export function check(tree, tests) {
  const problems = [];
  const ids = new Map();
  const cases = casesOf(tree);
  for (const { node } of cases) {
    const name = node.id ?? node.text;
    if (!node.id) problems.push(`"${node.text}" has no ID (\`ID\` before its title).`);
    else if (!/^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+$/u.test(node.id))
      problems.push(`${name}: the ID should look like U-API-01.`);
    else if (ids.has(node.id)) problems.push(`${name}: the ID is used twice.`);
    else ids.set(node.id, node);
  }
  const tagged = new Map();
  for (const [path, file] of tests) {
    for (const carrier of file.carriers) {
      for (const id of carrier.tags) {
        if (!ids.has(id)) problems.push(`${path} › ${carrier.title}: "${id}" is no case ID.`);
        if (!tagged.has(id)) tagged.set(id, []);
        tagged.get(id).push({ path, ...carrier });
      }
    }
    for (const test of file.tests) {
      if (test.tags.length === 0) {
        problems.push(
          `${path} › ${[...test.describes, test.title].join(' › ')}: tag it (or its describe) with its case ID.`,
        );
      }
    }
  }
  for (const { node } of cases) {
    const name = node.id ?? node.text;
    const carriers = tagged.get(node.id) ?? [];
    node.automatedBy = [
      ...carriers.map(
        (carrier) =>
          `${carrier.path} › ${carrier.title}${carrier.describe ? ` (${carrier.count} tests)` : ''}`,
      ),
      ...(node.automated ?? []),
    ];
    node.testCount = carriers.reduce((sum, carrier) => sum + carrier.count, 0);
    if (!node.steps) problems.push(`${name}: no steps ("▸").`);
    if (!node.expected) problems.push(`${name}: no expected result ("✓").`);
    const statuses = [node.automatedBy.length > 0, node.manual, node.planned].filter(Boolean);
    if (statuses.length !== 1) {
      problems.push(
        `${name}: needs exactly one status: tests tagged with its ID or "⚙" links, "✋" or "🔧".`,
      );
    }
    for (const reference of node.automated ?? []) {
      const [path, text] = reference.split(' › ').map((part) => part.trim());
      if (tests.has(path)) {
        problems.push(
          `${name}: tag the tests in ${path} with "${node.id}" instead of linking them.`,
        );
      } else if (!existsSync(new URL(path, ROOT))) {
        problems.push(`${name}: ${path} does not exist.`);
      } else if (text !== undefined && !read(path).includes(text)) {
        problems.push(`${name}: "${text}" is not in ${path}.`);
      }
    }
  }
  return problems;
}

/**
 * Text for the .mm file, by allowlist: letters, digits, spaces and plain
 * punctuation stay; every other character (&, <, >, ", accents, symbols)
 * becomes a numeric character reference, which XML always reads back as text.
 */
const encode = (text) =>
  text.replace(
    /[^\w ,.:;!?()/+'-]/gu,
    (character) => `&#x${character.codePointAt(0).toString(16)};`,
  );

const detailLines = (node) => [
  `Expected: ${node.expected}`,
  `Steps: ${node.steps.join(' / ')}`,
  node.automatedBy.length > 0
    ? `Automated by: ${node.automatedBy.join(' ; ')}`
    : node.manual
      ? `Manual: ${node.manual}`
      : `To automate: ${node.planned}`,
];

/** FreeMind 1.0.1 format, which Freeplane and FreeMind open and XMind imports. */
export function toMindMap(tree) {
  const lines = [
    '<map version="1.0.1">',
    '<!-- Generated from docs/test-map.md by pnpm docs:test-map -->',
  ];
  const sizes = [20, 16, 13];
  const visit = (node, depth, colour, side) => {
    const pad = '  '.repeat(depth + 1);
    const label = node.id ? `${node.id} ${STATUS[statusOf(node)].mark} ${node.text}` : node.text;
    const attributes = [`TEXT="${encode(label)}"`];
    if (side) attributes.push(`POSITION="${side}"`);
    if (colour) attributes.push(`COLOR="${colour}"`);
    // Open on the layers: their cases unfold on a click.
    if (depth >= 2 && node.children.length > 0) attributes.push('FOLDED="true"');
    lines.push(`${pad}<node ${attributes.join(' ')}>`);
    if (colour) lines.push(`${pad}  <edge COLOR="${colour}" WIDTH="${Math.max(1, 4 - depth)}"/>`);
    if (depth < sizes.length)
      lines.push(`${pad}  <font NAME="SansSerif" SIZE="${sizes[depth]}" BOLD="true"/>`);
    if (node.expected) {
      const paragraphs = detailLines(node)
        .map((line) => `<p>${encode(line)}</p>`)
        .join('');
      lines.push(
        `${pad}  <richcontent TYPE="NOTE"><html><head></head><body>${paragraphs}</body></html></richcontent>`,
      );
    }
    node.children.forEach((child, index) => {
      const top = depth === 0;
      visit(
        child,
        depth + 1,
        top ? PALETTE[index % PALETTE.length] : colour,
        top ? (index % 2 === 0 ? 'right' : 'left') : undefined,
      );
    });
    lines.push(`${pad}</node>`);
  };
  visit(tree, 0);
  lines.push('</map>');
  return `${lines.join('\n')}\n`;
}

/** A Markdown table cell: pipes escaped, line breaks as <br>. */
const cell = (text) => text.replaceAll('|', '\\|').replaceAll('\n', '<br>');
const code = (reference) => {
  const [path, text] = reference.split(' › ');
  return text === undefined ? `\`${path}\`` : `\`${path}\` › ${text}`;
};

/** The suite as Markdown: a summary per layer, then one table per layer or area. */
export function toCasesMarkdown(tree, tests) {
  const cases = casesOf(tree);
  const count = (list, status) => list.filter(({ node }) => statusOf(node) === status).length;
  const layers = [];
  for (const item of cases) {
    const key = `${item.group}\u0000${item.layer}`;
    if (layers.at(-1)?.key !== key)
      layers.push({ key, group: item.group, layer: item.layer, cases: [] });
    layers.at(-1).cases.push(item);
  }
  const testCount = [...tests.values()].reduce((sum, file) => sum + file.tests.length, 0);
  const lines = [
    '# Mindbridge test cases',
    '',
    '<!-- Generated from docs/test-map.md by pnpm docs:test-map: edit the outline, not this file. -->',
    '',
    'Every test case, its steps, its expected result, and what runs it. Generated',
    'from the outline in [test-map.md](test-map.md), which also draws the',
    '[test map](test-map.html); as [CSV](test-cases.csv) for a test management tool',
    '(TestRail, Qase, Xray) or a spreadsheet.',
    '',
    `**${cases.length} cases: ${count(cases, 'automated')} automated, ${count(cases, 'manual')} manual, ${count(cases, 'planned')} to automate.**`,
    `Each of the ${testCount} automated tests in the repository carries the ID of its case`,
    '(a Vitest or Playwright tag: `vitest --tags-filter U-MCP-08`, `playwright test --grep @BB-07`);',
    'the generator fails when one does not, or names a case that does not exist.',
    '',
    `${STATUS.automated.mark} automated (the file and test, or the CI job, that runs it) ·`,
    `${STATUS.manual.mark} manual (why it cannot be automated) ·`,
    `${STATUS.planned.mark} to automate (how)`,
    '',
    '## Summary',
    '',
    '| Group | Layer | Cases | ⚙ Automated | ✋ Manual | 🔧 To automate |',
    '| --- | --- | ---: | ---: | ---: | ---: |',
    ...layers.map(
      (layer) =>
        `| ${layer.group} | ${layer.layer} | ${layer.cases.length} | ${count(layer.cases, 'automated')} | ${count(layer.cases, 'manual')} | ${count(layer.cases, 'planned')} |`,
    ),
    `| **Total** | | **${cases.length}** | **${count(cases, 'automated')}** | **${count(cases, 'manual')}** | **${count(cases, 'planned')}** |`,
  ];
  let group;
  let layer;
  let area;
  for (const item of cases) {
    if (item.group !== group) lines.push('', `## ${item.group}`);
    if (item.group !== group || item.layer !== layer) {
      lines.push('', `### ${item.layer}`);
      area = undefined;
    }
    if (item.area !== area || item.group !== group || item.layer !== layer) {
      if (item.area) lines.push('', `#### ${item.area}`);
      lines.push(
        '',
        '| ID | Test case | Steps | Expected result | Status |',
        '| --- | --- | --- | --- | --- |',
      );
    }
    [group, layer, area] = [item.group, item.layer, item.area];
    const { node } = item;
    const status = statusOf(node);
    const how =
      status === 'automated'
        ? node.automatedBy.map(code).join('<br>')
        : status === 'manual'
          ? node.manual
          : node.planned;
    lines.push(
      `| ${node.id} | ${cell(node.text)} | ${cell(node.steps.map((step, index) => `${index + 1}. ${step}`).join('\n'))} | ${cell(node.expected)} | ${STATUS[status].mark} ${STATUS[status].label}:<br>${cell(how)} |`,
    );
  }
  return `${lines.join('\n')}\n`;
}

/** RFC 4180 CSV, one row per case, for test management tools and spreadsheets. */
export function toCasesCsv(tree) {
  const field = (text) => (/[",\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text);
  const rows = [
    [
      'ID',
      'Group',
      'Layer',
      'Area',
      'Test case',
      'Steps',
      'Expected result',
      'Status',
      'Automated by',
      'Notes',
    ],
  ];
  for (const { node, group, layer, area } of casesOf(tree)) {
    const status = statusOf(node);
    rows.push([
      node.id,
      group,
      layer,
      area,
      node.text,
      node.steps.map((step, index) => `${index + 1}. ${step}`).join('\n'),
      node.expected,
      STATUS[status].label,
      node.automatedBy.join('\n'),
      node.manual ?? node.planned ?? '',
    ]);
  }
  return `${rows.map((row) => row.map(field).join(',')).join('\r\n')}\r\n`;
}

/** The suite for machines: the Vitest configs declare these IDs as test tags. */
export function toCasesJson(tree) {
  const cases = casesOf(tree).map(({ node, group, layer, area }) => ({
    id: node.id,
    title: node.text,
    group,
    layer,
    area,
    steps: node.steps,
    expected: node.expected,
    status: STATUS[statusOf(node)].label,
    automatedBy: node.automatedBy,
    notes: node.manual ?? node.planned ?? '',
  }));
  return `${JSON.stringify(cases, null, 2)}\n`;
}

/**
 * A self-contained page: the map as JSON in a script element ("<" escaped, so
 * no text can close it), and a small viewer that puts text in with textContent.
 */
export function toHtml(tree) {
  const data = JSON.stringify(tree).replaceAll('<', '\\u003c');
  return `<!doctype html>
<!-- Generated from docs/test-map.md by pnpm docs:test-map. Open it in a browser. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Test map</title>
<style>
  :root { color-scheme: light dark; --bg: #f8fafc; --fg: #0f172a; --card: #ffffff; --muted: #64748b; --line: #cbd5e1; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #0b1120; --fg: #e2e8f0; --card: #111827; --muted: #94a3b8; --line: #334155; }
  }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  body { margin: 0; height: 100vh; display: flex; flex-direction: column; background: var(--bg); color: var(--fg);
    font: 14px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  header { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 16px;
    border-bottom: 1px solid var(--line); background: var(--card); }
  header h1 { margin: 0 8px 0 0; font-size: 16px; }
  header .hint { color: var(--muted); font-size: 12px; margin-left: auto; }
  header input, header button { font: inherit; color: inherit; background: var(--bg); border: 1px solid var(--line);
    border-radius: 8px; padding: 6px 10px; }
  header input { width: 240px; }
  header button { cursor: pointer; }
  header button:hover { border-color: var(--muted); }
  header button[aria-pressed="true"] { background: color-mix(in srgb, var(--fg) 10%, var(--bg)); }
  #matches { color: var(--muted); font-size: 12px; min-width: 70px; }
  #viewport { position: relative; flex: 1; overflow: hidden; cursor: grab; touch-action: none; }
  #viewport.dragging { cursor: grabbing; }
  #canvas { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  #canvas.animate { transition: transform .3s ease; }
  #links { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; }
  #links path { fill: none; }
  .node { position: absolute; left: 0; top: 0; width: max-content; max-width: 320px; margin: 0; text-align: left;
    font: inherit; color: inherit; cursor: default; border-radius: 10px; padding: 5px 10px; background: var(--card);
    border: 1px solid transparent; border-left: 3px solid var(--color); transition: transform .25s ease, opacity .2s; }
  .node.branch { cursor: pointer; }
  .node:focus-visible { outline: 3px solid var(--color); outline-offset: 2px; }
  .node.branch:hover { box-shadow: 0 2px 10px #0f172a26; }
  .depth-0 { font-size: 20px; font-weight: 700; padding: 10px 18px; border: 0; border-radius: 14px;
    background: var(--fg); color: var(--bg); }
  .depth-1 { font-size: 16px; font-weight: 700; padding: 8px 14px; border: 0; border-radius: 12px;
    background: var(--color); color: #fff; }
  .depth-2 { font-weight: 650; padding: 6px 12px; border: 2px solid var(--color);
    background: color-mix(in srgb, var(--color) 12%, var(--card)); }
  .area { font-weight: 600; border: 1px solid color-mix(in srgb, var(--color) 50%, transparent); }
  .case { font-size: 13px; max-width: 400px; }
  .depth-0, .depth-1, .depth-2 { white-space: nowrap; max-width: none; }
  .id { font: 600 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--muted); margin-right: 6px; }
  .tag { display: inline-block; margin-left: 6px; padding: 1px 6px; border-radius: 6px; font-size: 11px; font-weight: 600;
    vertical-align: 1px; white-space: nowrap; }
  .tag.automated { background: color-mix(in srgb, var(--color) 15%, transparent); color: var(--color); }
  .tag.manual { background: #f59e0b26; color: #b45309; }
  .tag.planned { background: #64748b26; color: var(--muted); }
  .expected { display: block; margin-top: 3px; font-size: 12px; font-weight: 400; color: var(--muted); }
  .expected::before { content: "✓ "; color: var(--color); font-weight: 700; }
  .hide-expected .expected { display: none; }
  .node.closed::after { content: attr(data-count); display: inline-block; margin-left: 8px; padding: 0 7px;
    border-radius: 999px; font-size: 11px; font-weight: 700; line-height: 18px; vertical-align: 1px;
    background: var(--color); color: #fff; }
  .depth-0.closed::after, .depth-1.closed::after { background: #ffffff33; }
  .searching .node:not(.match) { opacity: .3; }
  .node.match { box-shadow: 0 0 0 3px #facc15; }
</style>
</head>
<body>
<header>
  <h1 id="title">Test map</h1>
  <input id="search" type="search" placeholder="Search a case, an ID, a test…" aria-label="Search a case, an ID or a test">
  <span id="matches" aria-live="polite"></span>
  <button id="expand" type="button">Open all</button>
  <button id="collapse" type="button">Layers only</button>
  <button id="results" type="button" aria-pressed="true">Expected results</button>
  <button id="fit" type="button">Fit to screen</button>
  <button id="zoom-out" type="button" aria-label="Zoom out">−</button>
  <button id="zoom-in" type="button" aria-label="Zoom in">+</button>
  <span class="hint">⚙ automated · ✋ manual · 🔧 to automate · hover a case for its steps · drag or scroll to move · ⌘/Ctrl + scroll to zoom</span>
</header>
<main id="viewport" aria-label="Test map">
  <div id="canvas"><svg id="links" aria-hidden="true"></svg><div id="nodes"></div></div>
</main>
<script type="application/json" id="map-data">${data}</script>
<script>
  const PALETTE = ${JSON.stringify(PALETTE)};
  const MARKS = { automated: '⚙', manual: '✋ manual', planned: '🔧 to automate' };
  const GAP_X = 56;
  const GAP_Y = 8;
  const viewport = document.getElementById('viewport');
  const canvas = document.getElementById('canvas');
  const links = document.getElementById('links');
  const nodesLayer = document.getElementById('nodes');
  const search = document.getElementById('search');
  const matches = document.getElementById('matches');
  const tree = JSON.parse(document.getElementById('map-data').textContent);
  // Text reaches the page only as text: no markup is built from it.
  document.title = tree.text + ' · test map';
  document.getElementById('title').textContent = tree.text;
  const all = [];
  const statusOf = (node) =>
    node.automatedBy && node.automatedBy.length ? 'automated' : node.manual ? 'manual' : node.planned ? 'planned' : '';

  function prepare(node, depth, colour, parent) {
    Object.assign(node, { depth, colour, parent, open: depth < 2, match: false });
    all.push(node);
    node.children.forEach((child, index) =>
      prepare(child, depth + 1, depth === 0 ? PALETTE[index % PALETTE.length] : colour, node));
    node.leaves = node.children.length === 0 ? 1 : node.children.reduce((sum, child) => sum + child.leaves, 0);
    node.haystack = [node.id, node.text, node.expected, ...(node.steps || []), ...(node.automatedBy || []),
      node.manual, node.planned].filter(Boolean).join(' ').toLowerCase();
  }
  prepare(tree, 0, '#475569', null);

  const span = (className, text) => {
    const element = document.createElement('span');
    if (className) element.className = className;
    element.textContent = text;
    return element;
  };
  for (const node of all) {
    const element = document.createElement('button');
    element.type = 'button';
    const role = node.depth <= 2 ? 'depth-' + node.depth : node.children.length ? 'area' : 'case';
    element.className = 'node ' + role + (node.children.length ? ' branch' : '');
    element.style.setProperty('--color', node.colour);
    if (node.id) element.append(span('id', node.id));
    element.append(span('', node.text));
    const status = statusOf(node);
    if (status) {
      const count = status === 'automated' ? ' ' + (node.testCount || node.automatedBy.length) : '';
      element.append(span('tag ' + status, MARKS[status] + count));
      element.title = [
        'Steps: ' + node.steps.map((step, index) => index + 1 + '. ' + step).join('  '),
        status === 'automated' ? 'Automated by:\\n' + node.automatedBy.join('\\n')
          : status === 'manual' ? 'Manual: ' + node.manual : 'To automate: ' + node.planned,
      ].join('\\n\\n');
    }
    if (node.expected) element.append(span('expected', node.expected));
    if (node.children.length) {
      element.dataset.count = node.leaves;
      element.title = node.leaves + (node.leaves === 1 ? ' case' : ' cases');
      element.addEventListener('click', () => toggle(node));
    } else {
      element.tabIndex = -1;
    }
    node.element = element;
    nodesLayer.append(element);
  }

  function visible(node, list = []) {
    list.push(node);
    if (node.open) node.children.forEach((child) => visible(child, list));
    return list;
  }

  let size = { width: 0, height: 0 };
  function render() {
    const shown = visible(tree);
    const isShown = new Set(shown);
    for (const node of all) {
      node.element.hidden = !isShown.has(node);
      node.element.classList.toggle('closed', node.children.length > 0 && !node.open);
      node.element.classList.toggle('match', node.match);
      if (node.children.length) node.element.setAttribute('aria-expanded', String(node.open));
    }
    for (const node of shown) {
      node.width = node.element.offsetWidth;
      node.height = node.element.offsetHeight;
    }
    const columns = [];
    for (const node of shown) columns[node.depth] = Math.max(columns[node.depth] || 0, node.width);
    const columnX = [0];
    for (let depth = 1; depth < columns.length; depth++) columnX[depth] = columnX[depth - 1] + columns[depth - 1] + GAP_X;
    let cursor = 0;
    (function place(node) {
      node.x = columnX[node.depth];
      const kids = node.open ? node.children : [];
      if (kids.length === 0) {
        node.y = cursor;
        cursor += node.height + GAP_Y;
        return;
      }
      kids.forEach(place);
      const first = kids[0];
      const last = kids[kids.length - 1];
      node.y = (first.y + first.height / 2 + last.y + last.height / 2) / 2 - node.height / 2;
      cursor = Math.max(cursor, node.y + node.height + GAP_Y) + (node.depth <= 2 ? GAP_Y * 2 : 0);
    })(tree);
    const top = Math.min(...shown.map((node) => node.y));
    for (const node of shown) {
      node.y -= top;
      node.element.style.transform = 'translate(' + node.x + 'px,' + node.y + 'px)';
    }
    size = {
      width: Math.max(...shown.map((node) => node.x + node.width)),
      height: Math.max(...shown.map((node) => node.y + node.height)),
    };
    links.setAttribute('width', size.width);
    links.setAttribute('height', size.height);
    links.replaceChildren(...shown.filter((node) => node.parent).map((node) => {
      const parent = node.parent;
      const x1 = parent.x + parent.width;
      const y1 = parent.y + parent.height / 2;
      const x2 = node.x;
      const y2 = node.y + node.height / 2;
      const bend = (x2 - x1) / 2;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M' + x1 + ',' + y1 + ' C' + (x1 + bend) + ',' + y1 + ' ' + (x2 - bend) + ',' + y2 + ' ' + x2 + ',' + y2);
      path.setAttribute('stroke', node.colour);
      path.setAttribute('stroke-width', String(Math.max(1.25, 4 - node.depth)));
      path.setAttribute('stroke-opacity', viewport.classList.contains('searching') && !node.match ? '0.25' : '0.8');
      return path;
    }));
  }

  let scale = 1;
  let shiftX = 0;
  let shiftY = 0;
  const MARGIN = 24;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  let settle;
  function apply(animate) {
    canvas.classList.toggle('animate', Boolean(animate));
    clearTimeout(settle);
    if (animate) settle = setTimeout(() => canvas.classList.remove('animate'), 350);
    canvas.style.transform = 'translate(' + shiftX + 'px,' + shiftY + 'px) scale(' + scale + ')';
  }
  function bounds(nodes) {
    return {
      left: Math.min(...nodes.map((node) => node.x)),
      top: Math.min(...nodes.map((node) => node.y)),
      right: Math.max(...nodes.map((node) => node.x + node.width)),
      bottom: Math.max(...nodes.map((node) => node.y + node.height)),
    };
  }
  /** Frames the nodes at a readable size: what doesn't fit is aligned to the top left, to scroll to. */
  function fit(nodes = visible(tree), minScale = 0.25) {
    const box = bounds(nodes);
    const width = viewport.clientWidth - 2 * MARGIN;
    const height = viewport.clientHeight - 2 * MARGIN;
    const boxWidth = box.right - box.left;
    const boxHeight = box.bottom - box.top;
    scale = clamp(Math.min(width / boxWidth, height / boxHeight), minScale, 1.25);
    shiftX = MARGIN - box.left * scale + Math.max(0, (width - boxWidth * scale) / 2);
    shiftY = MARGIN - box.top * scale + Math.max(0, (height - boxHeight * scale) / 2);
    apply(true);
  }
  /** Moves the view just enough to show a branch that opened, its own node first. */
  function reveal(node) {
    const box = bounds(visible(node));
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    if (box.right * scale + shiftX > width - MARGIN) shiftX = width - MARGIN - box.right * scale;
    if (box.left * scale + shiftX < MARGIN) shiftX = MARGIN - box.left * scale;
    if (box.bottom * scale + shiftY > height - MARGIN) shiftY = height - MARGIN - box.bottom * scale;
    if (box.top * scale + shiftY < MARGIN) shiftY = MARGIN - box.top * scale;
  }
  function toggle(node) {
    const before = { x: node.x * scale + shiftX, y: node.y * scale + shiftY };
    node.open = !node.open;
    render();
    // The clicked node stays where it was; then the view slides to what opened.
    shiftX = before.x - node.x * scale;
    shiftY = before.y - node.y * scale;
    if (node.open) reveal(node);
    apply(true);
  }
  function zoomAt(factor, x, y) {
    const next = clamp(scale * factor, 0.2, 3);
    shiftX = x - ((x - shiftX) * next) / scale;
    shiftY = y - ((y - shiftY) * next) / scale;
    scale = next;
    apply();
  }

  viewport.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      // A trackpad pinch arrives as a wheel event with ctrlKey set.
      const box = viewport.getBoundingClientRect();
      zoomAt(Math.exp(-event.deltaY * 0.01), event.clientX - box.left, event.clientY - box.top);
    } else {
      shiftX -= event.deltaX;
      shiftY -= event.deltaY;
      apply();
    }
  }, { passive: false });
  let drag = null;
  viewport.addEventListener('pointerdown', (event) => {
    if (event.target.closest('.branch')) return;
    drag = { x: event.clientX - shiftX, y: event.clientY - shiftY };
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('dragging');
  });
  viewport.addEventListener('pointermove', (event) => {
    if (!drag) return;
    shiftX = event.clientX - drag.x;
    shiftY = event.clientY - drag.y;
    apply();
  });
  const stop = () => { drag = null; viewport.classList.remove('dragging'); };
  viewport.addEventListener('pointerup', stop);
  viewport.addEventListener('pointercancel', stop);

  const zoomCentre = (factor) => {
    zoomAt(factor, viewport.clientWidth / 2, viewport.clientHeight / 2);
    apply(true);
  };
  document.getElementById('zoom-in').addEventListener('click', () => zoomCentre(1.25));
  document.getElementById('zoom-out').addEventListener('click', () => zoomCentre(0.8));
  document.getElementById('expand').addEventListener('click', () => {
    for (const node of all) node.open = true;
    render();
    fit(visible(tree), 0.6);
  });
  document.getElementById('collapse').addEventListener('click', () => {
    for (const node of all) node.open = node.depth < 2;
    render();
    fit();
  });
  document.getElementById('fit').addEventListener('click', () => fit());
  const results = document.getElementById('results');
  results.addEventListener('click', () => {
    const shown = results.getAttribute('aria-pressed') !== 'true';
    results.setAttribute('aria-pressed', String(shown));
    viewport.classList.toggle('hide-expected', !shown);
    render();
  });
  search.addEventListener('input', () => {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    for (const node of all) {
      node.match = query !== '' && node.haystack.includes(query);
      if (node.match) {
        count++;
        for (let parent = node.parent; parent; parent = parent.parent) parent.open = true;
      }
    }
    viewport.classList.toggle('searching', query !== '');
    matches.textContent = query === '' ? '' : count + (count === 1 ? ' match' : ' matches');
    render();
    const found = all.filter((node) => node.match);
    fit(found.length ? found : visible(tree), 0.45);
  });

  render();
  fit();
</script>
</body>
</html>
`;
}

/** Generates the files when run, not when imported (e.g. to test the checks). */
function main() {
  const tests = inventory();
  if (process.argv.includes('--tests')) {
    for (const [path, file] of tests) {
      console.log(path);
      for (const test of file.tests)
        console.log(`  ${[...test.describes, test.title].join(' › ')}  [${test.tags.join(', ')}]`);
    }
    return;
  }
  const tree = parseOutline(read('docs/test-map.md'));
  const problems = check(tree, tests);
  if (problems.length > 0) {
    console.error(`The test map has ${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  write('docs/test-map.html', toHtml(tree));
  write('docs/test-map.mm', toMindMap(tree));
  write('docs/test-cases.md', toCasesMarkdown(tree, tests));
  write('docs/test-cases.csv', toCasesCsv(tree));
  write('docs/test-cases.json', toCasesJson(tree));
  const cases = casesOf(tree);
  console.log(
    `Test map: ${cases.length} cases; each of the ${[...tests.values()].reduce((sum, file) => sum + file.tests.length, 0)} automated tests tagged with its case; written to docs/test-map.{html,mm} and docs/test-cases.{md,csv,json}`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
