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

const { successes, failures } = results.stats;
const cost = results.results.reduce((sum, result) => sum + (result.cost ?? 0), 0);

console.log(
  [
    `### AI evals: ${successes} of ${successes + failures} cases passed`,
    '',
    '| | Case | Tool calls | Why it failed |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
    `Anthropic API cost of this run: $${cost.toFixed(4)}`,
  ].join('\n'),
);
