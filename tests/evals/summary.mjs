/**
 * Renders promptfoo's results as Markdown for the GitHub job summary:
 * one row per case, with the tool calls the model made and why a case failed.
 */
import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'reports/results.json';
const { results } = JSON.parse(readFileSync(file, 'utf8'));

const cell = (text) => text.replaceAll('|', '\\|').replaceAll('\n', ' ');

const rows = results.results.map((result) => {
  const calls = result.response?.metadata?.toolCalls ?? [];
  const tools = calls.map((call) => (call.is_error ? `${call.name} (failed)` : call.name));
  const why = result.success
    ? ''
    : (result.gradingResult?.componentResults ?? [])
        .filter((component) => !component.pass)
        .map((component) => component.reason)
        .join(' ') ||
      result.error ||
      '';
  return `| ${result.success ? '✅' : '❌'} | ${cell(result.testCase.description ?? '')} | ${cell(tools.join(' → ') || '–')} | ${cell(why)} |`;
});

const { successes, failures, errors = 0 } = results.stats;
const total = successes + failures + errors;
const rate = total > 0 ? (successes / total) * 100 : 0;
// The floor promptfoo fails the run under (set in evals.yml).
const floor = Number(process.env.PROMPTFOO_PASS_RATE_THRESHOLD ?? 100);
const verdict = rate >= floor ? 'at or above' : 'below';

console.log(
  [
    `### AI evals: ${successes} of ${total} cases passed (${rate.toFixed(0)}%, ${verdict} the ${floor}% floor)`,
    '',
    '| | Case | Tool calls | Why it failed |',
    '| --- | --- | --- | --- |',
    ...rows,
  ].join('\n'),
);
