// draft_board_item: the browser agent proposes a new board item (crm.task/1), built and checked by the CRM model's own
// taskFile, said in words, and written nowhere. Made-up data only. By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01.
// Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as CRM from '../model/crm.mjs';
import { proposeTask, nextTaskId, makeTaskTools } from '../llm/tools.mjs';
import { createAgent } from '../llm/agent.mjs';
import { unsecret } from '../llm/llm.mjs';

const NOW = Date.parse('2026-12-01T16:00:00Z');
const BY = 'Owner A via cl-1.crm.llm browser agent';
const V = {
  orgs: [{ id: 'o01', name: 'Example Analytics (mock)' }, { id: 'o02', name: 'Example Bakery (mock)' }, { id: 'o03', name: 'Example Bank (mock)' }],
  people: [], initiatives: [],
  tasks: [
    { schema: 'crm.task/1', id: 'org-task0007', title: 'Write the welcome email', stage: 'working', owner: 'Owner A', updated_at: '2026-12-01T10:00:00Z' },
    { schema: 'crm.task/1', id: 'org-task0012', title: 'Old idea', stage: 'parked', owner: 'Owner A', updated_at: '2026-12-01T10:00:00Z' },
    { schema: 'crm.task/1', id: 'custom-id', title: 'Not numbered', stage: 'asked', owner: 'Owner A', updated_at: '2026-12-01T10:00:00Z' },
  ],
};
const opts = { crm: CRM, owner: 'Owner A', by: BY, now: NOW };

test('nextTaskId: the next free org-task number, ignoring other ids', () => {
  assert.equal(nextTaskId(V), 'org-task0013');
  assert.equal(nextTaskId({ tasks: [] }), 'org-task0001');
});

test('proposeTask builds a checked crm.task/1 record and says it in words', () => {
  const r = proposeTask(V, { title: '  Send the  deck to Example Analytics ', about: 'analytics', next_step: 'Ask for a date', next_step_due: '2026-12-04', why: 'they asked twice' }, opts);
  assert.ok(r.proposal, r.error);
  const p = r.proposal;
  assert.equal(p.kind, 'task');
  assert.equal(p.path, 'crm/tasks/org-task0013.json');
  assert.equal(p.before, null);
  assert.deepEqual(CRM.checkTask(V, p.after), []);
  assert.equal(p.after.title, 'Send the deck to Example Analytics');
  assert.equal(p.after.stage, 'asked');
  assert.equal(p.after.about, 'o01');
  assert.equal(p.after.updated_at, '2026-12-01T16:00:00Z');
  assert.equal(p.after.history[0].by, BY);
  assert.equal(p.words, [
    'Send the deck to Example Analytics',
    'Stage: Asked. Owner: Owner A.',
    'Suggested ID org-task0013.',
    'Confirm shows text to copy. It does not save the task or reserve the ID.',
    'Check the path. If taken, reload and ask again.',
    '',
    'About: Example Analytics (mock).',
    'Next step: Ask for a date. Due 2026-12-04.',
    'Reason given: they asked twice',
    `Drafted by ${BY}.`,
  ].join('\n'));
});

test('proposeTask refuses what does not fit, and says why', () => {
  const no = (args) => proposeTask(V, args, opts).error;
  assert.match(no({}), /needs a title/);
  assert.match(no({ title: 'x'.repeat(121) }), /longer than 120/);
  assert.match(no({ title: 'write the WELCOME email' }), /already has this: org-task0007/);
  assert.equal(no({ title: 'Old idea' }), undefined, 'a parked item with the same title does not block');
  assert.match(no({ title: 'T', about: 'Example Ba' }), /matches 2 companies/);
  assert.match(no({ title: 'T', about: 'Nowhere Ltd' }), /no company "Nowhere Ltd"/);
  assert.match(no({ title: 'T', next_step: 'x', next_step_due: '4 Dec' }), /yyyy-mm-dd/);
  assert.match(no({ title: 'T', next_step_due: '2026-12-04' }), /needs the next step/);
  assert.match(proposeTask(V, { title: 'T' }, { ...opts, owner: '' }).error, /needs an owner/);
  assert.equal(proposeTask(V, { title: 'T', about: 'o03' }, opts).proposal.after.about, 'o03');
});

test('Ask carries the last displayed ID across a refresh without reserving it on another page', async () => {
  const v = structuredClone(V);
  const suggest = async (model, lastShown) => {
    const [tool] = makeTaskTools({ v: model, crm: CRM, owner: 'Design', now: () => NOW, lastShown });
    return (await tool.run({ title: 'Review the dates' })).proposal;
  };
  const first = await suggest(v, 'org-task9999');
  assert.equal(first.path, 'crm/tasks/org-task10000.json');
  assert.equal((await suggest(v, 'org-task9999')).after.id, 'org-task10001');
  const refreshed = { ...structuredClone(V), manifest: { layout: CRM.BOARD_LAYOUT } };
  const next = await suggest(refreshed, first.after.id);
  assert.equal(next.path, 'board/tasks/org-task10001.json');
  assert.equal(next.after.id, 'org-task10001');
  assert.equal((await suggest(structuredClone(V))).after.id, 'org-task0013');
  assert.deepEqual(v, V);
});

test('through the agent: the proposal reaches the panel, nothing is written; a key-shaped string is refused', async () => {
  const key = 'k1.' + 'A'.repeat(80);
  const replies = [
    `{"tool":"draft_board_item","args":{"title":"Chase the bakery, code ${key}"},"why":"asked to"}`,
    '{"tool":"draft_board_item","args":{"title":"Chase the bakery","about":"bakery"},"why":"without the code"}',
    '{"answer":"I have proposed it; confirm it if you want it."}'];
  const seen = [];
  const provider = { id: 'mock', label: 'a mock', offDevice: false, chat: async (req) => { seen.push(req); return { content: replies.shift(), model: 'mock', cost: { usd: 0, estimated: false } }; } };
  const tools = makeTaskTools({ v: V, crm: CRM, owner: 'Owner A', by: BY, hide: unsecret, now: () => NOW });
  assert.deepEqual(tools.map((t) => [t.name, t.kind]), [['draft_board_item', 'act']]);
  const agent = createAgent({ provider, tools, person: 'Owner A', now: () => new Date(NOW) });
  const events = [];
  const r = await agent.turn('Put chasing the bakery on the board', { onEvent: (e) => events.push(e) });
  assert.equal(r.answer, 'I have proposed it; confirm it if you want it.');
  const props = events.filter((e) => e.type === 'proposal');
  assert.equal(props.length, 1, 'only the clean call makes a proposal');
  assert.ok(props[0].proposal.path === 'crm/tasks/org-task0013.json' && props[0].proposal.after.about === 'o02');
  assert.ok(seen[1].messages.some((m) => m.role !== 'assistant' && /looks like a key or a secret/.test(m.content)), 'the model is told why');
  assert.ok(!JSON.stringify(props[0]).includes('AAAAAAAAAA'));
  assert.equal(V.tasks.length, 3, 'nothing was added to the vault');
  assert.deepEqual(makeTaskTools({ v: V, crm: {} }), [], 'no tool without the model\'s taskFile');
});

test('the proposed path follows the vault\'s layout: crm/tasks/ by default, board/tasks/ under board/1', () => {
  // cl-1.crm.ontologist's one switch (d8a1150): the model's taskPath decides, so the agent never writes its own path.
  assert.equal(proposeTask({ ...V, manifest: {} }, { title: 'Layout probe' }, opts).proposal.path, 'crm/tasks/org-task0013.json');
  assert.equal(proposeTask({ ...V, manifest: { layout: CRM.BOARD_LAYOUT } }, { title: 'Layout probe' }, opts).proposal.path, 'board/tasks/org-task0013.json');
});

test('Ask keeps two pending proposals distinct across tool rebuilds on one read', async () => {
  const v = structuredClone(V);
  const submit = (title) => makeTaskTools({ v, crm: CRM, owner: 'Design', now: () => NOW })[0].run({ title });
  const first = (await submit('First draft')).proposal;
  assert.match(await submit(''), /needs a title/);
  const second = (await submit('Second draft')).proposal;
  assert.equal(second.path, 'crm/tasks/org-task0014.json');
  assert.equal(second.after.id, 'org-task0014');
  assert.equal(second.after.title, 'Second draft');
  assert.match(second.words, /Suggested ID org-task0014/);
  assert.equal(first.path, 'crm/tasks/org-task0013.json');
  assert.equal(first.after.id, 'org-task0013');
  assert.equal(first.after.title, 'First draft');
  assert.deepEqual(v, V);
  assert.equal(nextTaskId(v), 'org-task0013', 'suggestions do not reserve a file');
  const [other] = makeTaskTools({ v: structuredClone(v), crm: CRM, owner: 'Design' });
  assert.equal((await other.run({ title: 'Another read' })).proposal.path, first.path);
});

test('Ask checks stored paths again even after a local suggestion', async () => {
  const v = { ...V, board_paths: { tasks: new Map() } };
  const [tool] = makeTaskTools({ v, crm: CRM, owner: 'Design' });
  const draft = async title => (await tool.run({ title })).proposal.after.id;
  assert.equal(await draft('First'), 'org-task0013');
  v.board_paths.tasks.set('org-task0020', 'board/tasks/org-task0020.json');
  assert.equal(await draft('Second'), 'org-task0021');
  assert.equal(await draft('Third'), 'org-task0022');
});
