// Tests for crm/llm/agent.mjs against a scripted fake model: no network, no key. By cl-1.crm.llm@SovereignWebsite.dinis,
// 2026-12-01. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAgent, parseReply, checkCall, capText, agentSystemPrompt, exportLog, importLog, describeEvent, AGENT_LOG_SCHEMA } from '../llm/agent.mjs';

const NOW = () => new Date('2026-12-01T12:00:00Z');
// A model that replies from a script, one reply per call, and records what it was sent.
const scripted = (replies, cost = 0.001) => {
  const sent = [];
  return { sent, id: 'fake', label: 'a scripted fake', offDevice: true, chat: async ({ messages }) => { sent.push(messages.map((m) => ({ ...m }))); const c = replies.shift(); if (c === undefined) throw new Error('script ran out'); return { content: c, model: 'fake/model', usage: { in: 10, out: 5 }, cost: { usd: cost, source: 'test', estimated: false } }; } };
};
const TOOLS = () => {
  const calls = [];
  return { calls, tools: [
    { name: 'decisions', kind: 'read', about: 'open decisions', args: { open_only: { type: 'boolean' } }, run: async (a) => { calls.push(['decisions', a]); return 'a relay for the example site: Owner A decides; due 2026-12-04'; } },
    { name: 'company', kind: 'read', about: 'one company', args: { name_or_id: { type: 'string', required: true } }, run: async (a) => { calls.push(['company', a]); return Array.from({ length: 50 }, (_, i) => `row ${i + 1}`).join('\n'); } },
    { name: 'draft_board_item', kind: 'act', about: 'draft a board item', args: { title: { type: 'string', required: true }, body: { type: 'string' } }, run: async (a) => { calls.push(['draft', a]); return { proposal: { title: a.title, body: a.body || '' } }; } },
  ] };
};

test('parseReply: tool calls, answers, fenced JSON, plain text and broken replies', () => {
  assert.deepEqual(parseReply('{"tool":"decisions","args":{"open_only":true},"why":"to list them"}'), { kind: 'tool', tool: 'decisions', args: { open_only: true }, why: 'to list them' });
  assert.deepEqual(parseReply('```json\n{"answer":"Two are open."}\n```'), { kind: 'answer', text: 'Two are open.' });
  assert.deepEqual(parseReply('Sure! {"answer":"a } inside a string"}'), { kind: 'answer', text: 'a } inside a string' });
  assert.equal(parseReply('Just words.').kind, 'answer');
  assert.equal(parseReply('Just words.').plain, true);
  assert.equal(parseReply('{"tool": "x"').kind, 'invalid');
  assert.equal(parseReply('{"foo": 1}').kind, 'invalid');
  assert.equal(parseReply('').kind, 'invalid');
});

test('checkCall: unknown tools, extra, missing and wrongly typed arguments are refused', () => {
  const { tools } = TOOLS();
  assert.equal(checkCall(tools, { tool: 'decisions', args: { open_only: true } }), null);
  assert.match(checkCall(tools, { tool: 'delete_everything', args: {} }), /no such tool/);
  assert.match(checkCall(tools, { tool: 'company', args: {} }), /needs "name_or_id"/);
  assert.match(checkCall(tools, { tool: 'company', args: { name_or_id: 3 } }), /must be a string/);
  assert.match(checkCall(tools, { tool: 'decisions', args: { open_only: true, sql: 'x' } }), /takes no argument "sql"/);
  assert.match(checkCall(tools, { tool: 'decisions', args: [] }), /must be an object/);
});

test('capText: 40 rows and 4,000 characters, cut at a whole row, with "and N more."', () => {
  const fifty = Array.from({ length: 50 }, (_, i) => `row ${i + 1}`).join('\n');
  const c = capText(fifty);
  assert.equal(c.split('\n').length, 41);
  assert.match(c, /\nand 10 more\.$/);
  const long = Array.from({ length: 30 }, (_, i) => `${i}:${'x'.repeat(200)}`).join('\n');
  const d = capText(long);
  assert.ok(d.length <= 4000);
  assert.match(d, /\nand \d+ more\.$/);
  assert.equal(capText('one\ntwo'), 'one\ntwo');
});

test('a turn: calls a tool, feeds back the result as material, answers, and logs every step', async () => {
  const { tools, calls } = TOOLS();
  const model = scripted(['{"tool":"decisions","args":{"open_only":true},"why":"to see what waits"}', '{"answer":"One decision waits on you: the relay."}']);
  const agent = createAgent({ provider: model, tools, now: NOW, person: 'Owner A' });
  const r = await agent.turn('What is waiting on me?');
  assert.equal(r.answer, 'One decision waits on you: the relay.');
  assert.deepEqual(calls, [['decisions', { open_only: true }]]);
  assert.match(model.sent[0][0].content, /Reply with exactly one JSON object/);
  assert.match(model.sent[0][0].content, /helping Owner A/);
  assert.match(model.sent[1].at(-1).content, /^\{"result":"a relay for the example site/);
  assert.deepEqual(agent.log.map((e) => e.type), ['question', 'model', 'tool', 'model', 'answer']);
  assert.equal(agent.spent.usd, 0.002);
  assert.match(describeEvent(agent.log[2]), /^Tool decisions \{"open_only":true\}: to see what waits/);
});

test('tool results are capped before the model sees them', async () => {
  const { tools } = TOOLS();
  const model = scripted(['{"tool":"company","args":{"name_or_id":"o01"}}', '{"answer":"done"}']);
  const agent = createAgent({ provider: model, tools, now: NOW });
  await agent.turn('Tell me about o01');
  const result = JSON.parse(model.sent[1].at(-1).content).result;
  assert.match(result, /\nand 10 more\.$/);
});

test('act tools only propose: the proposal is logged and the model is told nothing changed', async () => {
  const { tools } = TOOLS();
  const model = scripted(['{"tool":"draft_board_item","args":{"title":"Chase the relay decision"},"why":"you asked me to"}', '{"answer":"I drafted it; confirm to add it."}']);
  const agent = createAgent({ provider: model, tools, now: NOW });
  await agent.turn('Draft a board item to chase the relay');
  const p = agent.log.find((e) => e.type === 'proposal');
  assert.deepEqual(p.proposal, { title: 'Chase the relay decision', body: '' });
  assert.match(model.sent[1].at(-1).content, /nothing is changed yet/);
});

test('refused calls and invalid replies are logged and the model gets another go', async () => {
  const { tools, calls } = TOOLS();
  const model = scripted(['{"tool":"delete_everything","args":{}}', 'not { json', '{"answer":"I cannot do that."}']);
  const agent = createAgent({ provider: model, tools, now: NOW });
  const r = await agent.turn('Delete it all');
  assert.equal(r.answer, 'I cannot do that.');
  assert.equal(calls.length, 0);
  assert.deepEqual(agent.log.map((e) => e.type), ['question', 'model', 'refused-call', 'model', 'invalid', 'model', 'answer']);
});

test('limits: a repeated call, too many calls, the spend cap and the turn cap all stop it', async () => {
  let { tools } = TOOLS();
  let agent = createAgent({ provider: scripted(['{"tool":"decisions","args":{}}', '{"tool":"decisions","args":{}}']), tools, now: NOW });
  assert.equal((await agent.turn('x')).event.stoppedBy, 'repeat');

  ({ tools } = TOOLS());
  const many = Array.from({ length: 8 }, (_, i) => `{"tool":"company","args":{"name_or_id":"o${i}"}}`);
  agent = createAgent({ provider: scripted(many), tools, now: NOW, limits: { callsPerTurn: 3 } });
  const r = await agent.turn('x');
  assert.equal(r.event.stoppedBy, 'calls');
  assert.equal(r.calls, 3);

  agent = createAgent({ provider: scripted(['{"tool":"decisions","args":{}}', '{"answer":"never"}'], 0.3), tools, now: NOW, limits: { usd: 0.25 } });
  assert.equal((await agent.turn('x')).event.stoppedBy, 'spend');

  agent = createAgent({ provider: scripted(['{"answer":"one"}', '{"answer":"two"}']), tools, now: NOW, limits: { turns: 1 } });
  await agent.turn('first');
  await assert.rejects(agent.turn('second'), (e) => e.code === 'ELIMIT');
});

test('the confidential gate refuses before anything is sent, and stop() ends the session', async () => {
  const { tools } = TOOLS();
  const model = scripted(['{"answer":"x"}']);
  const gated = createAgent({ provider: model, tools, now: NOW, gate: () => 'This vault is marked confidential, so Ask is off. Dinis can change that.' });
  await assert.rejects(gated.turn('anything'), (e) => e.code === 'ECONFIDENTIAL');
  assert.equal(model.sent.length, 0);
  const agent = createAgent({ provider: scripted(['{"answer":"x"}']), tools, now: NOW });
  agent.stop();
  await assert.rejects(agent.turn('anything'), (e) => e.code === 'ESTOPPED');
});

test('history carries across turns; the log exports and imports for replay', async () => {
  const { tools } = TOOLS();
  const model = scripted(['{"answer":"Hi, Owner A."}', '{"answer":"Still here."}']);
  const agent = createAgent({ provider: model, tools, now: NOW });
  await agent.turn('Hello');
  await agent.turn('Are you there?');
  assert.ok(model.sent[1].some((m) => m.role === 'user' && m.content === 'Hello'));
  const j = JSON.parse(JSON.stringify(agent.export()));
  assert.equal(j.schema, AGENT_LOG_SCHEMA);
  const events = importLog(j);
  assert.equal(events.length, agent.log.length);
  assert.equal(events.filter((e) => e.type === 'answer').length, 2);
  assert.throws(() => importLog({ schema: 'other' }));
  assert.match(agentSystemPrompt(tools), /draft_board_item\(title: string; body: string, optional\) \[proposal/);
});

// The ChatGPT team's PR #14 (3e2aa4e): a viewer that reads its data again between questions gives turnContext(), and each
// turn takes its tools and system prompt from it; the session's log, history, turn count and spend carry on.
test('turnContext: each turn takes its tools and prompt afresh, and the session carries on', async () => {
  const { tools } = TOOLS();
  const read = tools.filter((t) => t.kind === 'read');
  let ctx = { tools: read, person: 'Owner A' }, asked = 0;
  const model = scripted(['{"tool":"draft_board_item","args":{"title":"x"}}', '{"answer":"first"}', '{"tool":"draft_board_item","args":{"title":"y"}}', '{"answer":"second"}'], 0.01);
  const agent = createAgent({ provider: model, turnContext: () => { asked++; return ctx; }, now: NOW, limits: { turns: 2 } });
  assert.equal((await agent.turn('one')).answer, 'first');
  assert.doesNotMatch(model.sent[0][0].content, /draft_board_item/);
  assert.match(model.sent[0][0].content, /helping Owner A/);
  assert.equal(agent.log.filter((e) => e.type === 'proposal').length, 0, 'a tool this turn does not offer is refused');
  ctx = { tools, person: 'Owner B' };
  assert.equal((await agent.turn('two')).answer, 'second');
  assert.equal(asked, 2, 'asked once per turn');
  assert.match(model.sent[2][0].content, /draft_board_item/);
  assert.match(model.sent[2][0].content, /helping Owner B/);
  assert.ok(model.sent[2].some((m) => m.role === 'user' && m.content === 'one'), 'the history carries on');
  assert.equal(agent.log.filter((e) => e.type === 'proposal').length, 1);
  assert.equal(agent.spent.usd, 0.04);
  await assert.rejects(agent.turn('three'), { code: 'ELIMIT' });
});
