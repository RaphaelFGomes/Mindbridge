// Screenshots of the real web UI for the explainer videos, with fictional data:
// the production build of the web app against a stand-in API that serves a fixed
// set of memories, so no database, Docker, port or API key is needed.
// Writes docs/videos/dist/ui/*.png.
//
//   pnpm --filter @mindbridge/web build && pnpm video:ui
//
// Playwright comes from tests/e2e (pnpm --filter @mindbridge/e2e exec playwright install chromium).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { chromium } = createRequire(join(root, 'tests', 'e2e', 'package.json'))('@playwright/test');
const out = join(root, 'docs', 'videos', 'dist', 'ui');
const PROJECT = 'github.com/acme/widgets';

const memory = (id, project, type, name, description, content, updatedAt) => ({
  id: `0b6f6d2e-4c1a-4f7e-9a3b-${String(id).padStart(12, '0')}`,
  project,
  type,
  name,
  description,
  content,
  createdAt: '2026-11-02T09:00:00.000Z',
  updatedAt,
});

const MEMORIES = [
  memory(
    1,
    PROJECT,
    'project',
    'deploy-freeze',
    'No production deploys until Monday the 14th',
    'Release 2.4 is in acceptance testing with the client. Until they sign it off, only approved hotfixes go to production, through the release/2.4 branch.',
    '2026-12-04T16:20:00.000Z',
  ),
  memory(
    2,
    PROJECT,
    'project',
    'staging-reset',
    'The staging database is reset every Monday at 06:00 UTC',
    'Anything created on staging during the week is gone after the reset. Seed data lives in scripts/seed.',
    '2026-12-02T10:05:00.000Z',
  ),
  memory(
    3,
    PROJECT,
    'feedback',
    'pull-request-notes',
    'Every pull request says how it was tested',
    'Reviewers asked for it after a regression slipped through: list the tests you ran, or why none apply.',
    '2026-11-28T14:40:00.000Z',
  ),
  memory(
    4,
    PROJECT,
    'reference',
    'on-call-runbook',
    'The on-call runbook is in the team wiki, under Operations',
    'It covers restarts, rollbacks and who to call for each service.',
    '2026-11-21T08:30:00.000Z',
  ),
  memory(
    5,
    null,
    'feedback',
    'use-pnpm',
    'Use pnpm, never npm',
    'Every repository standardized on pnpm workspaces; npm creates a second lockfile.',
    '2026-11-18T11:15:00.000Z',
  ),
  memory(
    6,
    null,
    'user',
    'prefers-short-answers',
    'Prefers short answers, with one example',
    'Skip the background unless asked. One code example beats three paragraphs.',
    '2026-11-10T17:45:00.000Z',
  ),
  memory(
    7,
    'github.com/acme/gadgets',
    'reference',
    'staging-url',
    'Where the Gadgets staging environment lives',
    'Another project: never shown in Widgets.',
    '2026-11-25T12:00:00.000Z',
  ),
];

/** Just enough of the REST API for the pages the videos show; any key is accepted. */
function standIn(url) {
  const json = (status, body) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': status < 400 ? 'application/json' : 'application/problem+json' },
    });
  if (url.pathname === '/v1/memories') {
    const project = url.searchParams.get('project');
    const includeGlobal = url.searchParams.get('includeGlobal') !== 'false';
    const type = url.searchParams.get('type');
    const limit = Number(url.searchParams.get('limit') ?? 20);
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const visible = MEMORIES.filter(
      (m) =>
        (project === null || m.project === project || (includeGlobal && m.project === null)) &&
        (type === null || m.type === type),
    );
    return json(200, {
      items: visible.slice(offset, offset + limit),
      total: visible.length,
      limit,
      offset,
    });
  }
  const found = MEMORIES.find((m) => url.pathname === `/v1/memories/${m.id}`);
  return found
    ? json(200, found)
    : json(404, { status: 404, code: 'NOT_FOUND', detail: 'No such memory.' });
}

// Nothing listens on a port: the web app runs in this process, its calls to the
// API are answered by standIn(), and the browser's requests by the app's handler
// (through light-my-request, the library behind Fastify's inject).
const API = 'http://stand-in-api.test';
process.env.MINDBRIDGE_API_URL = API;
// Set, so apps/web/.env.local can't supply one: blank means "not signed in".
process.env.MINDBRIDGE_API_KEY = ' ';
process.env.NEXT_TELEMETRY_DISABLED = '1';
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const request = new Request(input, init);
  return request.url.startsWith(API)
    ? Promise.resolve(standIn(new URL(request.url)))
    : realFetch(input, init);
};

const webDir = join(root, 'apps', 'web');
const next = createRequire(join(webDir, 'package.json'))('next');
const fastify = createRequire(join(root, 'apps', 'api', 'package.json')).resolve('fastify');
const inject = createRequire(fastify)('light-my-request');
const app = next({ dev: false, dir: webDir });
await app.prepare();
const handle = app.getRequestHandler();

// https: the session cookie is Secure in production builds.
const base = 'https://web.test';
const browser = await chromium.launch();
try {
  mkdirSync(out, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
  });
  await context.route(`${base}/**`, async (route) => {
    const request = route.request();
    const response = await inject(handle, {
      method: request.method(),
      url: new URL(request.url()).pathname + new URL(request.url()).search,
      headers: await request.allHeaders(),
      payload: request.postDataBuffer() ?? undefined,
    });
    await route.fulfill({
      status: response.statusCode,
      headers: Object.fromEntries(
        Object.entries(response.headers).map(([name, value]) => [name, [value].flat().join('\n')]),
      ),
      body: response.rawPayload,
    });
  });
  const page = await context.newPage();
  const shot = async (name) => {
    await page.screenshot({ path: join(out, `${name}.png`) });
    console.log(`${name}.png`);
  };

  await page.goto(`${base}/login`);
  await shot('login');
  // Fictional, and it never leaves this process.
  const key = `mb_${'x'.repeat(43)}`;
  await page.getByLabel('API key').fill(key);
  await shot('login-filled');
  await context.addCookies([{ name: 'mindbridge_session', value: key, url: base }]);

  await page.goto(`${base}/memories?project=${encodeURIComponent(PROJECT)}`);
  await shot('memories');
  await page.goto(`${base}/memories?project=${encodeURIComponent(PROJECT)}&type=feedback`);
  await shot('memories-feedback');
  await page.goto(`${base}/memories/${MEMORIES[0].id}`);
  await shot('memory');

  await page.goto(`${base}/memories/new?project=${encodeURIComponent(PROJECT)}`);
  await page.getByLabel('Type').selectOption('project');
  await page.getByLabel('Name', { exact: true }).fill('demo-day');
  await page.getByLabel('Description').fill('The client demo is on Thursday at 15:00');
  await page
    .getByLabel('Content')
    .fill('Show the new checkout flow. Staging must be frozen from Wednesday evening.');
  await shot('new-memory');
} finally {
  await browser.close();
  await app.close();
}
