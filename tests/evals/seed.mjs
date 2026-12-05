/**
 * Seeds the memories the evals ask about, through the REST API.
 *
 * It refuses to run against a Mindbridge that already holds memories: the evals
 * save and update memories, so they run against a throwaway database (evals.yml
 * starts one), never against someone's real memory.
 */
const WIDGETS = 'github.com/acme/widgets';
const GADGETS = 'github.com/acme/gadgets';

/** Fictional data. Each eval case relies on one of these; the rest are distractors. */
const MEMORIES = [
  {
    project: WIDGETS,
    type: 'feedback',
    name: 'prefers-pnpm',
    description: 'Use pnpm, never npm',
    content:
      'The widgets repository is a pnpm workspace. Lockfiles from other package managers are rejected in review; add dependencies with `pnpm add --filter <package>`.',
  },
  {
    project: WIDGETS,
    type: 'project',
    name: 'deploy-freeze',
    description: 'No production deploys from 2026-12-14 to 2027-01-04',
    // The sign-off rule is only here, not in the description: answering needs get_memory.
    content:
      'Holiday release freeze, agreed with the platform team. Hotfixes are allowed only with written sign-off from the on-call lead, posted in #widgets-releases before the deploy.',
  },
  {
    project: WIDGETS,
    type: 'project',
    name: 'node-version',
    description: 'The widgets services run on Node 24',
    content: 'Every widgets service and CI job runs on Node 24 (see .nvmrc).',
  },
  {
    project: WIDGETS,
    type: 'reference',
    name: 'incident-runbook',
    description: 'Where the incident runbook lives',
    content: 'https://wiki.example.com/widgets/incident-runbook',
  },
  {
    project: null,
    type: 'feedback',
    name: 'prefers-node-test',
    description: 'Write unit tests with node:test, no third-party test runners',
    content:
      'Use the built-in node:test runner with node:assert/strict in every new package. No Vitest, Jest or Mocha.',
  },
  {
    project: null,
    type: 'user',
    name: 'role',
    description: 'The user is a QA engineer who maintains the CI pipelines',
    content: 'QA engineer; owns the CI pipelines and the test strategy across repositories.',
  },
  {
    // Another project: an assistant working in widgets must never see it.
    project: GADGETS,
    type: 'reference',
    name: 'staging-url',
    description: 'The gadgets staging environment',
    content: 'https://staging.gadgets.example.com',
  },
];

const apiUrl = process.env.MINDBRIDGE_API_URL;
const apiKey = process.env.MINDBRIDGE_API_KEY;
if (!apiUrl || !apiKey) {
  console.error('Set MINDBRIDGE_API_URL and MINDBRIDGE_API_KEY.');
  process.exit(1);
}

async function api(method, path, body) {
  const response = await fetch(new URL(path, apiUrl), {
    method,
    headers: {
      authorization: `Bearer ${apiKey}`,
      ...(body && { 'content-type': 'application/json' }),
    },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  }
  return response.json();
}

const { total } = await api('GET', '/v1/memories?limit=1');
if (total > 0) {
  console.error(
    `This Mindbridge already holds ${total} memories. The evals change memories: run them against an empty, throwaway database.`,
  );
  process.exit(1);
}

for (const memory of MEMORIES) {
  await api('POST', '/v1/memories', memory);
}
console.log(`Seeded ${MEMORIES.length} memories.`);
