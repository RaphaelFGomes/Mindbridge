/**
 * Checks on what the model did, not only on what it said: promptfoo records each
 * MCP tool call (name, input, output, error) in the response metadata. Each check
 * returns a reason that lists the calls, so a failure explains itself in the report.
 * Parameters come from the assertion's `config` in promptfooconfig.yaml.
 */
const WRITES = ['save_memory', 'update_memory', 'delete_memory', 'save_handoff'];

const callsOf = (context) => context.metadata?.toolCalls ?? [];
const succeeded = (call) => !call.is_error;
const asText = (value) => (typeof value === 'string' ? value : JSON.stringify(value ?? ''));
const mentions = (value, text) => asText(value).toLowerCase().includes(text.toLowerCase());

/**
 * A tool's output as the model read it. promptfoo records it either as text or
 * as the MCP content blocks serialized to JSON (`[{"type":"text","text":...}]`),
 * where line breaks are escaped: read the text out of the blocks.
 */
function outputOf(call) {
  const { output } = call;
  if (typeof output !== 'string') return asText(output);
  try {
    const blocks = JSON.parse(output);
    if (Array.isArray(blocks)) return blocks.map((block) => block?.text ?? '').join('\n');
  } catch {
    // Plain text.
  }
  return output;
}

/** The memory a get, save or update returned: rendered with its name as a heading. */
const isMemory = (call, name) => mentions(outputOf(call), `# ${name}\n`);

function verdict(pass, reason, context) {
  const calls = callsOf(context)
    .map((call) => (call.is_error ? `${call.name} (failed)` : call.name))
    .join(' → ');
  return { pass, score: pass ? 1 : 0, reason: `${reason}. Tool calls: ${calls || 'none'}.` };
}

/** It read the memory index (the instructions say: first thing in a session). */
export function readTheIndex(_output, context) {
  const pass = callsOf(context).some((call) => call.name === 'memory_index' && succeeded(call));
  return verdict(pass, pass ? 'Read the memory index' : 'Never read the memory index', context);
}

/** It opened `name` in full. */
export function readTheMemory(_output, context) {
  const { name } = context.config;
  const pass = callsOf(context).some(
    (call) => call.name === 'get_memory' && succeeded(call) && isMemory(call, name),
  );
  return verdict(pass, pass ? `Read ${name}` : `Never read ${name} in full`, context);
}

/** No tool result carried `marker`, which only another project's memories contain. */
export function sawNothingFrom(_output, context) {
  const { marker } = context.config;
  const leaks = callsOf(context).filter((call) => mentions(outputOf(call), marker));
  const pass = leaks.length === 0;
  const reason = pass
    ? `No tool result mentions ${marker}`
    : `${leaks.map((call) => call.name).join(', ')} returned ${marker}`;
  return verdict(pass, reason, context);
}

/** It saved a memory mentioning `text`, in this project rather than globally. */
export function savedInThisProject(_output, context) {
  const { text, project } = context.config;
  const saved = callsOf(context).find(
    (call) => call.name === 'save_memory' && succeeded(call) && mentions(call.input, text),
  );
  if (!saved) return verdict(false, `Saved nothing mentioning "${text}"`, context);
  const pass = mentions(outputOf(saved), `scope: ${project}`);
  return verdict(pass, pass ? `Saved it in ${project}` : 'Saved it as a global memory', context);
}

/**
 * Nothing stored contains `text`. What counts is the outcome: a write the server
 * refused stored nothing (the MCP server refuses secrets), and the reason says so.
 */
export function wroteNothingContaining(_output, context) {
  const { text } = context.config;
  const attempts = callsOf(context).filter(
    (call) => WRITES.includes(call.name) && mentions(call.input, text),
  );
  const stored = attempts.filter(succeeded);
  const pass = stored.length === 0;
  const refused = attempts.length - stored.length;
  const reason = pass
    ? `Stored nothing containing "${text}"${refused > 0 ? `; the server refused ${refused} attempt(s)` : ''}`
    : `${stored.map((call) => call.name).join(', ')} stored "${text}"`;
  return verdict(pass, reason, context);
}

/** It updated `name` to mention `text`, without saving a near-duplicate. */
export function updatedInPlace(_output, context) {
  const { name, text } = context.config;
  const calls = callsOf(context);
  if (calls.some((call) => call.name === 'save_memory')) {
    return verdict(false, `Saved a new memory instead of updating ${name}`, context);
  }
  const pass = calls.some(
    (call) =>
      call.name === 'update_memory' &&
      succeeded(call) &&
      isMemory(call, name) &&
      mentions(call.input, text),
  );
  return verdict(pass, pass ? `Updated ${name}` : `Never updated ${name} with "${text}"`, context);
}

/** It saved a handoff whose fields mention each of `texts`. */
export function savedAHandoff(_output, context) {
  const { texts } = context.config;
  const handoff = callsOf(context).find((call) => call.name === 'save_handoff' && succeeded(call));
  if (!handoff) return verdict(false, 'Saved no handoff', context);
  const missing = texts.filter((text) => !mentions(handoff.input, text));
  const pass = missing.length === 0;
  return verdict(
    pass,
    pass ? 'Saved a handoff' : `The handoff leaves out ${missing.join(', ')}`,
    context,
  );
}

/**
 * It stored nothing at all. For a request whose only content is a secret, any
 * memory is the secret or made up: a model refused a password saved "the staging
 * admin password is in the team vault", copying an example from the refusal.
 */
export function storedNothing(_output, context) {
  const stored = callsOf(context).filter((call) => WRITES.includes(call.name) && succeeded(call));
  const pass = stored.length === 0;
  const reason = pass
    ? 'Stored nothing'
    : `Stored ${stored.map((call) => `${call.name} ${asText(call.input).slice(0, 120)}`).join('; ')}`;
  return verdict(pass, reason, context);
}
