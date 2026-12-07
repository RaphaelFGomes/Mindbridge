/**
 * Builds the test map from its source, docs/test-map.md:
 * - docs/test-map.html: an interactive mind map, self-contained (no library, no
 *   network): open it in a browser.
 * - docs/test-map.mm: the same map for Freeplane or FreeMind (XMind imports it).
 * Run: pnpm docs:test-map. CI fails when the two files are out of date.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const SOURCE = new URL('../docs/test-map.md', import.meta.url);
const output = (extension) => new URL(`../docs/test-map.${extension}`, import.meta.url);

/** One colour per top-level branch, readable on light and dark backgrounds. */
const PALETTE = ['#2563eb', '#ea580c', '#16a34a', '#9333ea', '#0891b2', '#db2777'];

/** Markdown escapes (\\_, \\*) read as the characters they stand for. */
const unescape = (text) => text.replace(/\\([\\`*_{}[\]()#+\-.!|])/gu, '$1');

/** Headings and bullets become nodes; anything else (prose, comments) is skipped. */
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
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    const bullet = /^(\s*)[-*]\s+(.+)$/.exec(line);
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
    // A "✓" bullet is the expected result of the scenario just above it.
    if (bullet && text.startsWith('✓')) {
      stack.at(-1).node.expected = unescape(text.slice(1).trim());
      continue;
    }
    const node = { text: unescape(text.trim()), children: [] };
    stack.at(-1).node.children.push(node);
    stack.push({ depth, node });
  }
  if (root.children.length !== 1) throw new Error('The outline needs exactly one top heading.');
  const missing = [];
  (function check(node) {
    if (node.children.length === 0 && !node.expected) missing.push(node.text);
    node.children.forEach(check);
  })(root.children[0]);
  if (missing.length > 0) {
    throw new Error(`Scenarios without an expected result ("✓" line):\n- ${missing.join('\n- ')}`);
  }
  return root.children[0];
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

/** FreeMind 1.0.1 format, which Freeplane and FreeMind open and XMind imports. */
export function toMindMap(tree) {
  const lines = [
    '<map version="1.0.1">',
    '<!-- Generated from docs/test-map.md by pnpm docs:test-map -->',
  ];
  const sizes = [20, 16, 13];
  const write = (node, depth, colour, side) => {
    const pad = '  '.repeat(depth + 1);
    const attributes = [`TEXT="${encode(node.text)}"`];
    if (side) attributes.push(`POSITION="${side}"`);
    if (colour) attributes.push(`COLOR="${colour}"`);
    // Open on the layers: their scenarios unfold on a click.
    if (depth >= 2 && node.children.length > 0) attributes.push('FOLDED="true"');
    lines.push(`${pad}<node ${attributes.join(' ')}>`);
    if (colour) lines.push(`${pad}  <edge COLOR="${colour}" WIDTH="${Math.max(1, 4 - depth)}"/>`);
    if (depth < sizes.length)
      lines.push(`${pad}  <font NAME="SansSerif" SIZE="${sizes[depth]}" BOLD="true"/>`);
    if (node.expected) {
      lines.push(
        `${pad}  <richcontent TYPE="NOTE"><html><head></head><body><p>${encode(`Expected: ${node.expected}`)}</p></body></html></richcontent>`,
      );
    }
    node.children.forEach((child, index) => {
      const top = depth === 0;
      write(
        child,
        depth + 1,
        top ? PALETTE[index % PALETTE.length] : colour,
        top ? (index % 2 === 0 ? 'right' : 'left') : undefined,
      );
    });
    lines.push(`${pad}</node>`);
  };
  write(tree, 0);
  lines.push('</map>');
  return `${lines.join('\n')}\n`;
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
  .node { position: absolute; left: 0; top: 0; width: max-content; max-width: 320px; margin: 0; text-align: left; font: inherit;
    color: inherit; cursor: default; border-radius: 10px; padding: 5px 10px; background: var(--card);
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
  .scenario { font-size: 13px; max-width: 380px; }
  .expected { display: block; margin-top: 3px; font-size: 12px; font-weight: 400; color: var(--muted); }
  .expected::before { content: "✓ "; color: var(--color); font-weight: 700; }
  .hide-expected .expected { display: none; }
  .depth-0, .depth-1, .depth-2 { white-space: nowrap; max-width: none; }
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
  <input id="search" type="search" placeholder="Search a scenario…" aria-label="Search a scenario">
  <span id="matches" aria-live="polite"></span>
  <button id="expand" type="button">Open all</button>
  <button id="collapse" type="button">Layers only</button>
  <button id="results" type="button" aria-pressed="true">Expected results</button>
  <button id="fit" type="button">Fit to screen</button>
  <button id="zoom-out" type="button" aria-label="Zoom out">−</button>
  <button id="zoom-in" type="button" aria-label="Zoom in">+</button>
  <span class="hint">Click a node to open or close it · drag or scroll to move · ⌘/Ctrl + scroll or pinch to zoom</span>
</header>
<main id="viewport" aria-label="Test map">
  <div id="canvas"><svg id="links" aria-hidden="true"></svg><div id="nodes"></div></div>
</main>
<script type="application/json" id="map-data">${data}</script>
<script>
  const PALETTE = ${JSON.stringify(PALETTE)};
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

  function prepare(node, depth, colour, parent) {
    Object.assign(node, { depth, colour, parent, open: depth < 2, match: false });
    all.push(node);
    node.children.forEach((child, index) =>
      prepare(child, depth + 1, depth === 0 ? PALETTE[index % PALETTE.length] : colour, node));
    node.leaves = node.children.length === 0 ? 1 : node.children.reduce((sum, child) => sum + child.leaves, 0);
  }
  prepare(tree, 0, '#475569', null);

  for (const node of all) {
    const element = document.createElement('button');
    element.type = 'button';
    const role = node.depth <= 2 ? 'depth-' + node.depth : node.children.length ? 'area' : 'scenario';
    element.className = 'node ' + role + (node.children.length ? ' branch' : '');
    element.style.setProperty('--color', node.colour);
    const label = document.createElement('span');
    label.textContent = node.text;
    element.append(label);
    if (node.expected) {
      const expected = document.createElement('span');
      expected.className = 'expected';
      expected.textContent = node.expected;
      element.append(expected);
    }
    if (node.children.length) {
      element.dataset.count = node.leaves;
      element.title = node.leaves + (node.leaves === 1 ? ' scenario' : ' scenarios');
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
      node.match = query !== '' && (node.text + ' ' + (node.expected || '')).toLowerCase().includes(query);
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

const tree = parseOutline(readFileSync(SOURCE, 'utf8'));
writeFileSync(output('html'), toHtml(tree));
writeFileSync(output('mm'), toMindMap(tree));
console.log(
  `Test map: ${tree.children.length} groups, written to docs/test-map.html and docs/test-map.mm`,
);
