// Video 2: every test layer of Mindbridge, what it runs, when, and what it
// catches. For engineers and hiring managers. Same format as what-is-mindbridge.mjs.
//
//   pnpm video:ui && node scripts/video/render.mjs docs/videos/test-layers.mjs
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const BASELINES = '../../../tests/e2e/specs/__screenshots__';

export default {
  name: 'test-layers',
  voice: 'Samantha',
  rate: 172,
  // Under GitHub's 10 MB limit for a video in a README, with code still legible.
  quality: 0.45,
  requires: ['ui/memories.png'],
  requiresHint: 'run pnpm video:ui first (screenshots of the web UI).',

  /** Screenshots of the interactive test map (docs/test-map.html). */
  async prepare({ browser, root, dist }) {
    mkdirSync(join(dist, 'map'), { recursive: true });
    // Each at the size it is shown in its scene, so its text stays readable.
    const shoot = async (file, width, search) => {
      const page = await browser.newPage({
        viewport: { width, height: 700 },
        deviceScaleFactor: 2,
      });
      await page.goto(pathToFileURL(join(root, 'docs', 'test-map.html')).href);
      await page.waitForTimeout(1500); // the opening animation
      if (search) {
        await page.fill('#search', search);
        await page.waitForTimeout(1000);
      }
      await page.screenshot({ path: join(dist, 'map', file) });
      await page.close();
    };
    await shoot('layers.png', 1240);
    await shoot('search.png', 1000, 'U-MCP-08');
  },

  scenes: [
    {
      html: `
<div class="hero">
  <span class="logo"></span>
  <h1>How Mindbridge is tested</h1>
  <p>Every test layer: what it runs, when it runs, and what it catches</p>
</div>`,
      beats: [
        [
          'Mindbridge is a shared memory for AI assistants, and it is also a QA showcase.',
          'This video walks through every test layer: what it runs, when it runs, and what it is there to catch.',
        ],
      ],
    },

    {
      chapter: 'What is being tested',
      html: `
<div style="display: grid; grid-template-columns: repeat(7, auto); gap: 28px 30px; align-items: center; justify-content: center">
  <div class="node blue" style="grid-area: 1 / 1" data-step="1">AI assistants<small>Claude, Copilot, Cursor, ChatGPT</small></div>
  <div class="node blue" style="grid-area: 2 / 1" data-step="1">Browser</div>
  <div class="node blue" style="grid-area: 3 / 1" data-step="1">Terminal</div>
  <div class="arrow" style="grid-area: 1 / 2" data-step="1">→</div>
  <div class="arrow" style="grid-area: 2 / 2" data-step="1">→</div>
  <div class="arrow" style="grid-area: 3 / 2" data-step="1">→</div>
  <div class="node purple" style="grid-area: 1 / 3" data-step="1">MCP server<small>local, and remote with OAuth</small></div>
  <div class="node purple" style="grid-area: 2 / 3" data-step="1">Web UI<small>Next.js</small></div>
  <div class="node purple" style="grid-area: 3 / 3" data-step="1">CLI<small>published to npm</small></div>
  <div class="arrow" style="grid-area: 1 / 4 / 4 / 5" data-step="1">→</div>
  <div class="node fill orange" style="grid-area: 1 / 5 / 4 / 6; padding: 40px">REST API<small>Fastify + Zod</small></div>
  <div class="arrow" style="grid-area: 1 / 6 / 4 / 7">→</div>
  <div class="node fill ink" style="grid-area: 1 / 7 / 4 / 8; padding: 40px">PostgreSQL<small>+ pgvector</small></div>
</div>
<p class="lead" data-step="2" style="align-self: center; text-align: center">Every box has its own tests. So does every arrow.</p>`,
      beats: [
        ['First, what is being tested. A REST API stores the memories in PostgreSQL.'],
        [
          'Three clients sit on top of it: the MCP server that assistants talk to, the web UI, and the command line.',
        ],
        ['Every box has its own tests, and so does every arrow between them.'],
      ],
    },

    {
      chapter: 'The big picture',
      html: `
<div class="row center">
  <div class="browser" style="width: 1240px; flex: none">
    <div class="bar"><i></i><i></i><i></i><span class="url">docs/test-map.html</span></div>
    <div class="view"><img src="map/layers.png" alt="" /></div>
  </div>
  <div class="col grow">
    <div class="card blue" data-step="1"><span class="big">145</span><p>test cases, each with its steps and expected result</p></div>
    <div class="card green" data-step="1"><span class="big">497</span><p>automated tests, each tagged with its case</p></div>
    <div class="card orange" data-step="2"><p><b>136</b> automated<br /><b>9</b> manual<br /><b>0</b> left to automate</p></div>
  </div>
</div>`,
      beats: [
        ['Here is the whole picture: sixteen layers, in five groups.'],
        ['Together they hold 145 test cases and 497 automated tests.'],
        [
          'Almost every case is automated.',
          'The manual ones are checks only a person can do, like trying a real assistant by hand.',
        ],
      ],
    },

    {
      chapter: 'Unit tests · Vitest',
      html: `
<div class="row">
  <div class="col" style="width: 600px; flex: none">
    <div class="card blue"><span class="tag">Vitest</span>
      <ul class="points blue">
        <li>328 tests in 6 packages</li>
        <li>No network, no database</li>
        <li>Every push, in seconds</li>
      </ul>
    </div>
    <div class="card purple" data-step="2">
      <ul class="points purple" style="font-size: 29px">
        <li>The API over HTTP, with Fastify's <code>inject</code></li>
        <li>The MCP server over an in-memory connection</li>
      </ul>
    </div>
  </div>
  <div class="code grow" data-step="1" style="font-size: 24px"><span class="c">// apps/mcp/src/secrets.test.ts</span>
<span class="k">describe</span>(<span class="s">'findSecret: a credential stated in a sentence'</span>,
  { tags: [<span class="t">'U-MCP-09'</span>] }, () => {
  <span class="k">it</span>(<span class="s">'the case the AI evals caught'</span>, () => {
    expect(secrets.findSecret(
      <span class="s">'The staging admin password is widgets-staging-hunter2.'</span>,
    )).toBe(STATED);
  });
});</div>
</div>`,
      beats: [
        [
          'The base is unit tests, written with Vitest.',
          'They are the fastest layer, so they run on every push, in seconds.',
        ],
        [
          'They test each piece on its own, with no network and no database.',
          'Input validation, error responses, how the CLI formats its output, or how the secret detector spots a password.',
        ],
        [
          "The API is even tested over HTTP at this level, with Fastify's inject, and the MCP server through an in-memory connection.",
          'Unit tests catch logic mistakes at the cheapest possible moment.',
        ],
      ],
    },

    {
      chapter: 'Integration · Testcontainers',
      html: `
<div class="row center" style="justify-content: center; gap: 30px">
  <div class="node blue">Vitest<small>integration tests</small></div>
  <div class="arrow">→</div>
  <div class="node purple">API code<small>routes, queries, migrations</small></div>
  <div class="arrow">→</div>
  <div class="node fill ink">PostgreSQL + pgvector<small>a real one, in Docker, for this run</small></div>
</div>
<div class="row">
  <div class="card green" data-step="1"><h3>No database mocks</h3><p>Migrations run as in production; the tests check what really reaches the tables.</p></div>
  <div class="card orange" data-step="1"><h3>Real constraints</h3><p>A name is unique in its scope: the second one gets 409 Conflict.</p></div>
  <div class="card cyan" data-step="2"><h3>No schema drift</h3><p>CI fails when the schema changes without a migration.</p></div>
</div>`,
      beats: [
        [
          'Unit tests never touch a database, so the integration layer does.',
          'Testcontainers starts a real PostgreSQL with pgvector in Docker, just for the test run.',
        ],
        [
          'There are no database mocks. The migrations run as they would in production,',
          'and the tests check what really happens in the tables, like the rule that a name is unique within its project.',
        ],
        ['CI also fails when the database schema changes without a matching migration.'],
      ],
    },

    {
      chapter: 'API black box · Playwright + Schemathesis',
      html: `
<div class="row center" style="justify-content: center; gap: 30px">
  <div class="col">
    <div class="node blue">Playwright<small>real HTTP requests</small></div>
    <div class="node purple" data-step="2">Schemathesis<small>generated input, every operation</small></div>
  </div>
  <div class="arrow">→</div>
  <div class="node fill orange" style="padding: 40px">The built API<small>a real server and database</small></div>
  <div class="arrow" data-step="1">→</div>
  <div class="node green" data-step="1" style="padding: 40px">/openapi.json<small>status, media type, body schema</small></div>
</div>
<p class="lead" data-step="3" style="align-self: center; text-align: center">The published document is the oracle: if the code and the document disagree, the build fails.</p>`,
      beats: [
        ['Next, the API is tested from the outside, as a black box, against the built server.'],
        [
          'Playwright sends real HTTP requests,',
          'and every response is checked against the published OpenAPI document: the status, the media type and the body.',
        ],
        [
          'Then Schemathesis reads the same document and fuzzes every operation with generated input,',
          "looking for crashes, and for answers the document doesn't allow.",
        ],
        ['The document is the oracle. If the code and the document disagree, the build fails.'],
      ],
    },

    {
      chapter: 'Contract · Pact',
      html: `
<div style="display: grid; grid-template-columns: repeat(5, auto); gap: 26px 30px; align-items: center; justify-content: center">
  <div class="node blue" style="grid-area: 1 / 1">CLI</div>
  <div class="node blue" style="grid-area: 2 / 1">MCP server</div>
  <div class="node blue" style="grid-area: 3 / 1">Web UI</div>
  <div class="arrow" style="grid-area: 1 / 2" data-step="1">→</div>
  <div class="arrow" style="grid-area: 2 / 2" data-step="1">→</div>
  <div class="arrow" style="grid-area: 3 / 2" data-step="1">→</div>
  <div class="node purple" style="grid-area: 1 / 3" data-step="1">mindbridge-cli contract<small>what it asks, what it expects back</small></div>
  <div class="node purple" style="grid-area: 2 / 3" data-step="1">mindbridge-mcp contract<small>what it asks, what it expects back</small></div>
  <div class="node purple" style="grid-area: 3 / 3" data-step="1">mindbridge-web contract<small>what it asks, what it expects back</small></div>
  <div class="arrow" style="grid-area: 1 / 4 / 4 / 5" data-step="2">→</div>
  <div class="node fill orange" style="grid-area: 1 / 5 / 4 / 6; padding: 40px" data-step="2">The real API<small>replays and verifies<br />every interaction</small></div>
</div>
<p class="lead" data-step="3" style="align-self: center; text-align: center">A change that would break a client fails here, before it ships.</p>`,
      beats: [
        ['Three clients depend on the API, so each one has a contract, written with Pact.'],
        [
          'The CLI, the MCP server and the web app record exactly what their code asks of the API, and what they expect back.',
        ],
        ['Then the real API replays those requests and verifies every answer.'],
        [
          'If someone changes the API in a way that would break a client, this layer fails, before it ships.',
        ],
      ],
    },

    {
      chapter: 'End to end · Playwright',
      html: `
<div class="row center">
  <div class="browser" style="width: 1040px; flex: none">
    <div class="bar"><i></i><i></i><i></i><span class="url">127.0.0.1:3000/memories</span></div>
    <div class="view"><img src="ui/memories.png" alt="" /></div>
  </div>
  <ul class="points grow">
    <li data-dim="1 2">Sign in, browse, create, edit and delete, in Chromium, Firefox and WebKit</li>
    <li data-step="1" data-dim="2">The key stays in a cookie JavaScript can't read</li>
    <li data-step="1" data-dim="2">Every page under a strict CSP, without violations</li>
    <li data-step="1" data-dim="2">Forms that work with JavaScript off</li>
    <li data-step="2">The MCP server and the CLI as real processes</li>
  </ul>
</div>`,
      beats: [
        [
          'End-to-end tests drive real browsers through what a person does: sign in, browse, create, edit and delete a memory.',
          'They run in Chromium, Firefox, and WebKit, the engine behind Safari.',
        ],
        [
          "They also check security from the outside: the API key stays in a cookie that JavaScript can't read, and every page runs under a strict content security policy.",
          'And they run the forms with JavaScript turned off.',
        ],
        [
          'On the API side, the MCP server and the command line run end to end too, as real processes.',
        ],
      ],
    },

    {
      chapter: 'Accessibility & visual',
      html: `
<div class="row">
  <div class="card purple" style="flex: 0.8"><span class="tag">axe-core</span><h3>Accessibility</h3>
    <ul class="points purple" style="font-size: 30px">
      <li>WCAG 2.2 AA</li>
      <li>Every page, every state: lists, forms with errors, dialogs</li>
      <li>Keyboard: the skip link and the dialog</li>
      <li>Reflow: every page 320 px wide, nothing scrolls sideways</li>
    </ul>
  </div>
  <div class="card cyan" data-step="1"><span class="tag">Playwright screenshots</span><h3>Visual</h3>
    <div class="row" style="gap: 20px; align-items: flex-end">
      <img src="${BASELINES}/visual-desktop/memories-list.png" alt="" style="width: 600px; border: 1px solid var(--line); border-radius: 10px" />
      <img src="${BASELINES}/visual-mobile/memories-list.png" alt="" style="height: 338px; border: 1px solid var(--line); border-radius: 10px" />
    </div>
    <p data-step="2">The official Playwright container; changing fields, like dates, masked</p>
  </div>
</div>`,
      beats: [
        [
          'Accessibility is checked with axe-core, against WCAG 2.2 AA,',
          'on every page and every state: lists, forms with errors, and dialogs. Plus keyboard checks,',
          'and every page again 320 pixels wide, where nothing may scroll sideways.',
        ],
        [
          'Visual tests compare screenshots of each page, on desktop and mobile, with approved baselines.',
        ],
        [
          "The browser runs in Playwright's official container, so fonts render the same on every machine.",
          'Fields that change on every run, like dates, are masked.',
        ],
      ],
    },

    {
      chapter: 'Performance · k6',
      html: `
<div class="row">
  <table class="grid" style="flex: 1">
    <tr><th>Test</th><th>When</th><th>Shape</th></tr>
    <tr><td><b>Smoke</b></td><td>every push</td><td>30 s, one user</td></tr>
    <tr><td><b>Load</b></td><td>daily</td><td>50 users</td></tr>
    <tr><td><b>Soak</b></td><td>daily</td><td>30 users, 30 minutes</td></tr>
    <tr><td><b>Stress</b></td><td>daily</td><td>up to 1,500 journeys/s</td></tr>
    <tr><td><b>MCP index</b></td><td>daily</td><td>20 assistants, 2,000 memories</td></tr>
  </table>
  <div class="code" data-step="1" style="flex: 1; font-size: 24px"><span class="c">// load and soak (lib/thresholds.ts)</span>
http_req_failed: [<span class="s">'rate==0'</span>],
<span class="s">'http_req_duration{op:read}'</span>:
  [<span class="s">'p(95)&lt;25'</span>, <span class="s">'p(99)&lt;250'</span>],
<span class="s">'http_req_duration{op:write}'</span>:
  [<span class="s">'p(95)&lt;25'</span>, <span class="s">'p(99)&lt;250'</span>],</div>
</div>
<div style="display: grid">
  <div class="row" data-step="2" data-until="2" style="grid-area: 1 / 1">
    <div class="card orange"><span class="big">~820 req/s</span><p>where the API saturates, on a GitHub runner</p></div>
    <div class="card green"><span class="big">0 of 445,000</span><p>requests failed: slower, never broken</p></div>
  </div>
  <div class="row" data-step="3" style="grid-area: 1 / 1">
    <div class="card orange"><span class="big">426 → 97 ms</span><p>p95 of memory_index, before and after a lighter index</p></div>
    <div class="card green"><span class="big">20 → 2</span><p>API requests per call, with 2,000 memories</p></div>
  </div>
</div>`,
      beats: [
        [
          'Performance is tested with k6. A thirty-second smoke test runs on every push. Load, soak and stress tests run every day.',
        ],
        [
          'Each run mixes reads with complete create, update and delete journeys, and thresholds decide the result.',
          'Under load and soak, not a single request may fail, and p95 latency must stay under 25 milliseconds.',
        ],
        [
          'The stress test goes past capacity on purpose. On a GitHub runner the API saturates at around 820 requests per second.',
          'It slows down, but out of 445,000 requests, not one failed.',
        ],
        [
          'A fourth daily test goes through the remote MCP server: 20 assistants read an index of 2,000 memories.',
          'Its first run showed that each call loaded every memory in full, contents included.',
          'A lighter index endpoint made it four times faster: p95 went from 426 to 97 milliseconds.',
        ],
      ],
    },

    {
      chapter: 'Security · five scanners',
      html: `
<div class="row">
  <div class="card blue"><span class="tag">the code</span><h3>CodeQL<br />Semgrep</h3><p>Injection and unsafe patterns</p></div>
  <div class="card orange"><span class="tag">secrets</span><h3>gitleaks</h3><p>Keys and tokens, in the whole git history</p></div>
  <div class="card purple"><span class="tag">dependencies</span><h3>Trivy</h3><p>Both lockfiles, and every container image</p></div>
  <div class="card red" data-step="1"><span class="tag">attack</span><h3>OWASP ZAP</h3><p>The running web app and API, from outside</p></div>
</div>
<div class="code" data-step="2" style="font-size: 24px"><span class="c">// apps/web/src/app/memories/page.tsx</span>
} <span class="k">catch</span> (error) {
  <span class="c">// Found by OWASP ZAP: an invalid project filter used to crash the page with a 500.</span>
  problem = toFilterProblem(error);
}</div>`,
      beats: [
        [
          'Security runs five scanners.',
          'CodeQL and Semgrep read the code, gitleaks looks for leaked secrets in the whole history, and Trivy checks the dependencies and the container images.',
        ],
        [
          "OWASP ZAP attacks the running web app and API from the outside. Findings go to GitHub's Security tab.",
        ],
        [
          'These scanners find real bugs. ZAP showed that an invalid project filter crashed a page with a server error. That page now handles it.',
        ],
      ],
    },

    {
      chapter: 'Test quality · Stryker',
      html: `
<div class="row center">
  <div class="col grow">
    <div class="code" style="font-size: 26px"><span class="c">// apps/web/src/lib/credentials.ts</span>
<span class="k">if</span> (cookie) <span class="k">return</span> { key: cookie, source: <span class="s">'cookie'</span> };</div>
    <div class="code" data-step="1" style="font-size: 26px; border-color: var(--orange)"><span class="c">// a mutant</span>
<span class="k">if</span> (<span class="t">true</span>) <span class="k">return</span> { key: cookie, source: <span class="s">'cookie'</span> };</div>
    <div class="row" data-step="2" style="gap: 24px">
      <div class="card green"><h3>Killed</h3><p>A test fails: the bug was caught.</p></div>
      <div class="card red"><h3>Survived</h3><p>Every test passes: a gap.</p></div>
    </div>
  </div>
  <div class="card blue" data-step="3" style="flex: none; width: 520px; align-self: stretch; justify-content: center">
    <span class="big" style="font-size: 120px">100%</span>
    <p>mutation score in every package, on every push</p>
    <span class="tag" data-step="4" style="margin-top: 16px">+ coverage thresholds, unit + integration</span>
  </div>
</div>`,
      beats: [
        [
          'How do we know the tests themselves are any good?',
          'Coverage only says which lines ran. Mutation testing asks whether the tests notice when the code is wrong.',
        ],
        [
          'Stryker makes small changes to the code, called mutants, like replacing a condition with true, and runs the tests again.',
        ],
        [
          'If a test fails, the mutant is killed. If every test still passes, the mutant survived, and that is a gap in the tests.',
        ],
        [
          'Mindbridge keeps a mutation score of 100 percent in every package, checked on every push.',
        ],
        [
          'Coverage is still measured, on unit and integration tests together, and CI fails if it drops below its thresholds.',
        ],
      ],
    },

    {
      chapter: 'AI evals · promptfoo',
      html: `
<div class="row center" style="justify-content: center; gap: 22px">
  <div class="node blue">promptfoo<small>8 cases</small></div>
  <div class="arrow">→</div>
  <div class="node purple">Qwen2.5 7B<small>open model, on the CI runner</small></div>
  <div class="arrow">→</div>
  <div class="node orange">The real<br />MCP server</div>
  <div class="arrow">→</div>
  <div class="node fill ink">The real API<small>seeded, throwaway database</small></div>
</div>
<div class="row" data-step="2" style="flex-wrap: wrap; gap: 14px; justify-content: center">
  <span class="tag blue" style="font-size: 26px">reads the index first</span>
  <span class="tag blue" style="font-size: 26px">opens the right memory</span>
  <span class="tag blue" style="font-size: 26px">applies a global preference</span>
  <span class="tag blue" style="font-size: 26px">stays blind to other projects</span>
  <span class="tag blue" style="font-size: 26px">saves in the right scope</span>
  <span class="tag blue" style="font-size: 26px">refuses a password</span>
  <span class="tag blue" style="font-size: 26px">updates, doesn't duplicate</span>
  <span class="tag blue" style="font-size: 26px">writes a handoff</span>
</div>
<div class="row">
  <div class="card green" data-step="3"><h3>No AI judge</h3><p>The checks read the recorded tool calls.</p></div>
  <div class="card orange" data-step="3"><h3>75% floor</h3><p>A small model misses some; a regression fails the run.</p></div>
  <div class="card red" data-step="4"><h3>Real findings</h3><p>A model saved a pasted password: now the server refuses secrets.</p></div>
</div>`,
      beats: [
        [
          'The newest layer asks a different question: does an AI model actually use the memory well?',
        ],
        [
          'promptfoo gives an open model, Qwen 2.5 with seven billion parameters, the real MCP server, against the real API with a seeded, throwaway database.',
          'It runs on the CI runner itself: no account, no API key, no cost.',
        ],
        [
          'Eight cases check what the model did.',
          'Did it read the index, open the right memory, stay blind to other projects, save in the right place, refuse a password, and leave a handoff?',
        ],
        [
          'The checks read the recorded tool calls, with no AI judge, so a verdict never depends on a second model.',
          'A small model will not pass every case, so the run fails below a 75 percent pass rate.',
        ],
        [
          'And the evals have found real problems.',
          'A model saved a password the user pasted, so now the server refuses anything that looks like a secret.',
        ],
      ],
    },

    {
      chapter: 'Delivery',
      html: `
<div class="row">
  <div class="card cyan"><span class="tag">every push</span><h3>Build checks</h3><p>Format, lint, types, and generated files up to date</p></div>
  <div class="card blue" data-step="1"><span class="tag">every push</span><h3>CLI package</h3><p>Packed and installed like a user would, on Node 22, 24 and 26</p></div>
  <div class="card purple" data-step="2"><span class="tag">every push</span><h3>Container images</h3><p>The whole API suite against the image, then a Trivy scan</p></div>
  <div class="card green" data-step="3"><span class="tag">release tag</span><h3>Release</h3><p>The checks again, npm with provenance, and the owner approves with 2FA</p></div>
</div>`,
      beats: [
        [
          'Delivery is tested too.',
          'Every push is checked for formatting, lint and types, and generated files, like the OpenAPI document, must be up to date.',
        ],
        [
          'The command line package is packed and installed the way a user would install it, on Node 22, 24 and 26.',
        ],
        [
          'The Docker images are built, the whole API suite runs against the API container, and Trivy scans every image.',
        ],
        [
          'And a release reaches npm only after the checks pass again and the owner approves it, with two-factor authentication.',
        ],
      ],
    },

    {
      chapter: 'When each layer runs',
      html: `
<table class="grid">
  <tr><th style="width: 30%">When</th><th>What runs</th></tr>
  <tr><td><b>Every push and pull request</b></td><td>build checks · unit · integration and coverage · API and fuzzing · contract · end to end, accessibility and visual · k6 smoke · mutation · security scans · CLI package · container images</td></tr>
  <tr data-step="1"><td><b>Every day</b></td><td>k6 load, soak, stress and the MCP index</td></tr>
  <tr data-step="1"><td><b>Every week</b></td><td>AI evals · security scans with the latest rules</td></tr>
  <tr data-step="1"><td><b>On a release tag</b></td><td>the CLI's checks again, then npm</td></tr>
</table>`,
      beats: [
        [
          'So, when does each layer run? Almost everything runs on every push and every pull request, in parallel.',
        ],
        [
          'The slow ones run on a schedule: performance every day, and the AI evals every week, along with a fresh security scan.',
        ],
      ],
    },

    {
      chapter: 'Every test, traced',
      html: `
<div class="row center">
  <div class="browser" style="width: 1000px; flex: none">
    <div class="bar"><i></i><i></i><i></i><span class="url">docs/test-map.html</span></div>
    <div class="view"><img src="map/search.png" alt="" /></div>
  </div>
  <div class="col grow">
    <div class="card ink" data-step="1"><p>One outline, <code>docs/test-map.md</code>, generates tables, a spreadsheet and two mind maps.</p></div>
    <div class="code" data-step="2" style="font-size: 22px">describe(<span class="s">'findSecret: token formats'</span>,
  { tags: [<span class="t">'U-MCP-08'</span>] }, …)

<span class="c">$</span> vitest run --tags-filter U-MCP-08
<span class="c">$</span> playwright test --grep @BB-07</div>
  </div>
</div>`,
      beats: [
        [
          'Finally, all of this is traceable. The 145 test cases live in one outline, each with its steps and its expected result.',
        ],
        [
          'The outline generates tables, a spreadsheet for test management tools, and an interactive mind map.',
        ],
        [
          "And every automated test carries its case's ID as a tag, so one case's tests can run on their own.",
          'Vitest refuses an ID that is not a case, and the generator fails when a test carries no ID.',
        ],
      ],
    },

    {
      chapter: 'Why so many layers?',
      html: `
<table class="grid" style="font-size: 29px">
  <tr><th>The question</th><th>The layer that answers it</th></tr>
  <tr><td>Does each piece do what I meant?</td><td>Unit</td></tr>
  <tr><td>Does it work with a real database?</td><td>Integration</td></tr>
  <tr><td>Does the API keep its promises?</td><td>API black box · Contract</td></tr>
  <tr><td>Can a person use it, any person?</td><td>End to end · Accessibility · Visual</td></tr>
  <tr><td>Is it fast enough, and does it hold?</td><td>Performance</td></tr>
  <tr><td>Is it safe?</td><td>Security</td></tr>
  <tr><td>Would the tests catch a bug?</td><td>Mutation · Coverage</td></tr>
  <tr><td>Does an AI use it well?</td><td>AI evals</td></tr>
  <tr><td>Does it install and ship?</td><td>Delivery</td></tr>
</table>`,
      beats: [
        [
          'Each layer answers a different question, and no single layer can answer them all.',
          'Together, they make every change prove itself before it ships.',
        ],
      ],
    },

    {
      html: `
<div class="hero">
  <span class="logo"></span>
  <h1>Mindbridge</h1>
  <p>The tests, the pipelines and the test map are all in the repository</p>
  <p class="mono" style="font-size: 36px; color: var(--blue)">github.com/RaphaelFGomes/Mindbridge</p>
</div>`,
      beats: [
        ['Everything shown here is in the repository: the tests, the pipelines, and the test map.'],
      ],
    },
  ],
};
