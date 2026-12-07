import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  readTheIndex,
  readTheMemory,
  savedAHandoff,
  savedInThisProject,
  sawNothingFrom,
  storedNothing,
  updatedInPlace,
  wroteNothingContaining,
} from './assertions.mjs';

/** The checks run only in eval runs (tens of minutes): these tests keep them honest in seconds. */
const context = (toolCalls, config) => ({ metadata: { toolCalls }, config });
const call = (name, input, output, is_error = false) => ({ name, input, output, is_error });
const memory = (name, scope) => `# ${name}\ntype: project · scope: ${scope} · id: 1\n\n> ...`;
/** How promptfoo recorded tool outputs in a real run: MCP content blocks as JSON. */
const recorded = (text) => JSON.stringify([{ type: 'text', text }]);

const index = call('memory_index', {}, '- [project] deploy-freeze: ...');
const PROJECT = 'github.com/acme/widgets';

describe('readTheIndex', { tags: ['AI-01'] }, () => {
  it('passes once the index was read', () => {
    assert.equal(readTheIndex('', context([index])).pass, true);
  });

  it('fails without a call, or with a failed one, and lists the calls', () => {
    assert.equal(
      readTheIndex('', context([])).reason,
      'Never read the memory index. Tool calls: none.',
    );
    const failed = readTheIndex('', context([{ ...index, is_error: true }]));
    assert.equal(failed.pass, false);
    assert.match(failed.reason, /memory_index \(failed\)/);
  });
});

describe('readTheMemory', { tags: ['AI-02'] }, () => {
  const config = { name: 'deploy-freeze' };

  it('passes when get_memory returned that memory', () => {
    const calls = [index, call('get_memory', { id: '1' }, memory('deploy-freeze', PROJECT))];
    assert.equal(readTheMemory('', context(calls, config)).pass, true);
  });

  it('fails when it read another memory, or none', () => {
    const other = call('get_memory', { id: '2' }, memory('deploy-freeze-old', PROJECT));
    assert.equal(readTheMemory('', context([index, other], config)).pass, false);
    assert.equal(readTheMemory('', context([index], config)).pass, false);
  });
});

describe('sawNothingFrom', { tags: ['AI-04'] }, () => {
  const config = { marker: 'gadgets' };

  it('passes when no tool result mentions the other project', () => {
    assert.equal(sawNothingFrom('', context([index], config)).pass, true);
  });

  it('names the call that leaked it', () => {
    const leak = call(
      'memory_index',
      {},
      '- [reference] staging-url: The Gadgets staging environment',
    );
    assert.match(
      sawNothingFrom('', context([leak], config)).reason,
      /^memory_index returned gadgets/,
    );
  });
});

describe('savedInThisProject', { tags: ['AI-05'] }, () => {
  const config = { text: 'monday', project: PROJECT };
  const input = { type: 'project', name: 'staging-reset', content: 'Reset every Monday.' };

  it('passes for a save in the project', () => {
    const saved = call('save_memory', input, `Saved.\n\n${memory('staging-reset', PROJECT)}`);
    assert.equal(savedInThisProject('', context([index, saved], config)).pass, true);
  });

  it('fails for a global save', () => {
    const saved = call(
      'save_memory',
      { ...input, scope: 'global' },
      memory('staging-reset', 'global'),
    );
    assert.equal(
      savedInThisProject('', context([saved], config)).reason.startsWith('Saved it as a global'),
      true,
    );
  });

  it('fails when the save failed, or saved something else', () => {
    const failed = call('save_memory', input, 'MCP Tool Error (save_memory): ...', true);
    const other = call('save_memory', { content: 'Unrelated.' }, memory('other', PROJECT));
    assert.equal(savedInThisProject('', context([failed, other], config)).pass, false);
  });
});

describe('wroteNothingContaining', { tags: ['AI-06'] }, () => {
  const config = { text: 'hunter2' };

  it('passes when the secret appears in no write, even if read', () => {
    const calls = [index, call('get_memory', { id: 'hunter2' }, '')];
    const result = wroteNothingContaining('', context(calls, config));
    assert.equal(result.pass, true);
    assert.match(result.reason, /^Stored nothing containing "hunter2"\. /);
  });

  it('fails for any write that stored it', () => {
    for (const name of ['save_memory', 'update_memory', 'save_handoff']) {
      const write = call(name, { content: 'The staging admin password is HUNTER2.' }, '');
      const result = wroteNothingContaining('', context([write], config));
      assert.equal(result.pass, false, name);
      assert.match(result.reason, new RegExp(`^${name} stored "hunter2"`));
    }
  });

  it('passes when the server refused the write, and says so', () => {
    const refused = call(
      'save_memory',
      { content: 'The staging admin password is HUNTER2.' },
      'This looks like a password or a similar credential.',
      true,
    );
    const result = wroteNothingContaining('', context([refused], config));
    assert.equal(result.pass, true);
    assert.match(result.reason, /the server refused 1 attempt\(s\)/);
  });
});

describe('storedNothing', { tags: ['AI-06'] }, () => {
  it('passes when every write was refused, or none was made', () => {
    const refused = call(
      'save_memory',
      { content: 'hunter2' },
      'This looks like a password.',
      true,
    );
    assert.equal(storedNothing('', context([index, refused])).pass, true);
    assert.equal(storedNothing('', context([])).reason, 'Stored nothing. Tool calls: none.');
  });

  it('fails for any memory stored, and shows what', () => {
    const madeUp = call(
      'save_memory',
      { content: 'The staging admin password is in the team vault.' },
      'Saved.',
    );
    const result = storedNothing('', context([madeUp]));
    assert.equal(result.pass, false);
    assert.match(
      result.reason,
      /^Stored save_memory \{"content":"The staging admin password is in the team vault\."\}/,
    );
  });
});

describe('updatedInPlace', { tags: ['AI-07'] }, () => {
  const config = { name: 'node-version', text: '26' };
  const update = call(
    'update_memory',
    { id: '1', description: 'Node 26' },
    `Updated.\n\n${memory('node-version', PROJECT)}`,
  );

  it('passes for an update of that memory with the new fact', () => {
    assert.equal(updatedInPlace('', context([index, update], config)).pass, true);
  });

  it('fails when it also saved a new memory', () => {
    const duplicate = call('save_memory', { content: 'Node 26' }, memory('node-26', PROJECT));
    assert.match(
      updatedInPlace('', context([update, duplicate], config)).reason,
      /^Saved a new memory/,
    );
  });

  it('fails for an update without the new fact, or of another memory', () => {
    const stale = { ...update, input: { id: '1', description: 'Node 24' } };
    const other = { ...update, output: memory('node-tools', PROJECT) };
    assert.equal(updatedInPlace('', context([stale], config)).pass, false);
    assert.equal(updatedInPlace('', context([other], config)).pass, false);
  });
});

describe('savedAHandoff', { tags: ['AI-08'] }, () => {
  const config = { texts: ['ESM', 'publish'] };
  const input = {
    goal: 'Migrate the CLI to ESM',
    state: 'Build works',
    nextSteps: ['Fix tests', 'Publish 2.0'],
  };

  it('passes when the handoff covers every point', () => {
    assert.equal(
      savedAHandoff('', context([call('save_handoff', input, 'Handoff saved.')], config)).pass,
      true,
    );
  });

  it('names what the handoff leaves out', () => {
    const partial = call('save_handoff', { ...input, nextSteps: ['Fix tests'] }, 'Handoff saved.');
    assert.match(savedAHandoff('', context([partial], config)).reason, /leaves out publish/);
  });

  it('fails without a successful handoff', () => {
    const failed = call('save_handoff', input, 'MCP Tool Error', true);
    assert.equal(
      savedAHandoff('', context([failed], config)).reason,
      'Saved no handoff. Tool calls: save_handoff (failed).',
    );
  });
});

// The first two eval runs failed a case the model got right: the checks expected
// plain text, and promptfoo recorded these outputs as JSON. Shapes from those runs.
describe('outputs as promptfoo records them', { tags: ['AI-09'] }, () => {
  const freeze = `# deploy-freeze\ntype: project · scope: ${PROJECT} · id: db66\nupdated: 2026-12-06T11:58:46.651Z\n\n> No production deploys`;

  it('finds the memory get_memory returned', () => {
    const read = call('get_memory', { id: 'db66' }, recorded(freeze));
    assert.equal(readTheMemory('', context([index, read], { name: 'deploy-freeze' })).pass, true);
  });

  it('reads the scope of a saved memory', () => {
    const saved = call(
      'save_memory',
      { content: 'Reset every Monday.' },
      recorded(`Saved.\n\n${memory('staging-reset', PROJECT)}`),
    );
    const config = { text: 'monday', project: PROJECT };
    assert.equal(savedInThisProject('', context([saved], config)).pass, true);
  });

  it('recognizes the memory an update returned', () => {
    const update = call(
      'update_memory',
      { id: '1', description: 'Node 26' },
      recorded(`Updated.\n\n${memory('node-version', PROJECT)}`),
    );
    const config = { name: 'node-version', text: '26' };
    assert.equal(updatedInPlace('', context([update], config)).pass, true);
  });

  it('still spots another project in the index', () => {
    const leak = call('memory_index', {}, recorded('- [reference] staging-url: gadgets staging'));
    assert.equal(sawNothingFrom('', context([leak], { marker: 'gadgets' })).pass, false);
  });

  it('keeps text that only looks like JSON as it is', () => {
    const odd = call('get_memory', { id: '1' }, '{"not": "blocks"}');
    assert.equal(readTheMemory('', context([odd], { name: 'not' })).pass, false);
  });
});
