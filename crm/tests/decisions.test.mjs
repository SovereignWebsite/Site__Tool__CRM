// Decisions: the optional fields, closing without an answer, an answer's source, and the order the decider answers in
// (cl-1.crm.decisions, 1 Dec 2026; proposals 1 and 2 in Site__Agent__Decisions-CRM). Made-up records only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const AT = '2026-12-01T13:00:00Z', NOW = Date.parse('2026-12-01T14:00:00Z'), j = (x) => JSON.stringify(x);
const opts = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];
const org = (id) => ({ [`orgs/${id}/org.json`]: j({ schema: 'crm.org/1', id, name: `Item ${id}`, kind: 'other', added_by: 'Owner A', added_at: AT }) });
const dec = (id, extra = {}) => ({ [`crm/decisions/${id}.json`]: j({ schema: 'crm.decision/1', org: id, question: `${id}?`, options: opts, asked_by: 'Owner B', asked_at: AT, ...extra }) });
const vault = (...parts) => crm.readVault(Object.assign({ 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }) }, ...parts));

test('the five optional fields are checked, and older records stay valid', () => {
  assert.deepEqual(crm.checkCrm(vault(org('d1'), dec('d1'))), []);
  const good = vault(org('d1'), dec('d1', { if_you_wait: 'the lane stays exposed', one_way: true, checked_on: '2026-12-01' }));
  assert.deepEqual(crm.checkCrm(good), []);
  const bad = vault(org('d1'), dec('d1', { one_way: 'yes', checked_on: '1 Dec', if_you_wait: 3 }));
  const e = crm.checkCrm(bad).join(' | ');
  assert.match(e, /one_way must be true or false/); assert.match(e, /checked_on must be yyyy-mm-dd/); assert.match(e, /if_you_wait must be text/);
});

test('closing is never an answer: merged, stale or withdrawn, with who and when', () => {
  const v = vault(org('d1'), org('d2'), dec('d1'), dec('d2'));
  const [f] = crm.closeDecisionFiles(v, 'd1', { reason: 'merged', into: 'd2', by: 'Owner B', at: AT, note: 'same question' });
  assert.equal(f.path, 'crm/decisions/d1.json');
  assert.deepEqual(f.record.closed, { reason: 'merged', into: 'd2', by: 'Owner B', at: AT, note: 'same question' });
  assert.equal(f.record.answer, undefined);
  const w = vault(org('d1'), org('d2'), { [f.path]: f.text }, dec('d2'));
  assert.deepEqual(crm.checkCrm(w), []);
  assert.deepEqual(crm.decisionQueue(w, NOW).map((r) => r.id), ['d2']);
  assert.throws(() => crm.answerFiles(w, 'd1', { option: 'yes', by: 'Owner A', at: AT }), /closed/);
  assert.throws(() => crm.closeDecisionFiles(v, 'd1', { reason: 'merged', by: 'Owner B', at: AT }), /merged needs/);
  assert.throws(() => crm.closeDecisionFiles(v, 'd1', { reason: 'answered', by: 'Owner B', at: AT }), /a reason is one of/);
  assert.throws(() => crm.closeDecisionFiles(v, 'd1', { reason: 'stale', at: AT }), /who did it/);
  const answered = vault(org('d1'), dec('d1', { answer: { option: 'yes', by: 'Owner A', at: AT } }));
  assert.throws(() => crm.closeDecisionFiles(answered, 'd1', { reason: 'stale', by: 'Owner B', at: AT }), /never undone/);
  const both = vault(org('d1'), dec('d1', { answer: { option: 'yes', by: 'Owner A', at: AT }, closed: { reason: 'stale', by: 'Owner B', at: AT } }));
  assert.match(crm.checkCrm(both).join(' '), /answered and closed/);
});

test("an answer given outside the page carries the decider's own words and where", () => {
  const v = vault(org('d1'), dec('d1'));
  const [f] = crm.answerFiles(v, 'd1', { option: 'yes', by: 'Owner A', at: AT, source: { words: 'yes, rotate it', session: 'https://claude.ai/code/session_0example', event: 'e1' } });
  assert.deepEqual(f.record.answer.source, { words: 'yes, rotate it', session: 'https://claude.ai/code/session_0example', event: 'e1' });
  assert.throws(() => crm.answerFiles(v, 'd1', { option: 'yes', by: 'Owner A', at: AT, source: { words: 'yes', session: 'my session' } }), /session link/);
  assert.throws(() => crm.answerFiles(v, 'd1', { option: 'yes', by: 'Owner A', at: AT, source: { session: 'https://claude.ai/code/session_0example' } }), /words and a session link/);
  const [g] = crm.answerFiles(v, 'd1', { option: 'no', by: 'Owner A', at: AT });
  assert.equal(g.record.answer.source, undefined);
});

test('the queue: tiers from the fields, a deadline by the end of tomorrow first, then most blocked, then a recommendation', () => {
  const v = vault(
    org('a'), dec('a', { due: '2026-12-02', if_you_wait: 'expires tonight', blocks: ['p1'] }),
    org('b'), dec('b', { due: '2026-12-03', blocks: ['p1', 'p2', 'p3'], recommendation: 'yes' }),
    org('c'), dec('c', { due: '2026-12-03', blocks: ['p1', 'p2'], recommendation: 'yes' }),
    org('d'), dec('d', { due: '2026-12-03', blocks: ['p1', 'p2'] }),
    org('e'), dec('e', { due: '2026-12-04', blocks: ['p1'], recommendation: 'yes' }),
    org('f'), dec('f', { asked_at: '2026-11-20T10:00:00Z' }),
    org('g'), dec('g', { answer: { option: 'yes', by: 'Owner A', at: AT } }),
  );
  const q = crm.decisionQueue(v, NOW);
  assert.deepEqual(q.map((r) => r.id), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.deepEqual(q.map((r) => r.tier), ['now', 'now', 'now', 'now', 'week', 'later']);
  assert.equal(q[0].hard, true); assert.equal(q[1].hard, false);
  assert.equal(q.find((r) => r.id === 'f').stale, true);
  assert.equal(q.find((r) => r.id === 'e').stale, false);
});

test("a task's decision is in the queue too, named after the task", () => {
  const v = vault(
    { 'crm/tasks/task0001.json': j({ schema: 'crm.task/1', id: 'task0001', title: 'Write the glossary', stage: 'waiting', owner: 'Owner B', created_at: AT, updated_at: AT }) },
    { 'crm/decisions/task0001.json': j({ schema: 'crm.decision/1', task: 'task0001', question: 'Parked or Paused?', options: opts, due: '2026-12-02', if_you_wait: 'the glossary waits', asked_at: AT }) },
  );
  assert.deepEqual(crm.checkCrm(v), []);
  const [r] = crm.decisionQueue(v, NOW);
  assert.equal(r.id, 'task0001'); assert.equal(r.about, 'task'); assert.equal(r.name, 'Write the glossary'); assert.equal(r.tier, 'now');
});

test('a person blocked twice counts once; a closed decision waits on nobody', () => {
  const v = vault(org('a'), dec('a', { blocks: ['p1', 'p1'], due: '2026-12-20' }));
  const [r] = crm.decisionQueue(v, NOW);
  assert.equal(r.blocked, 1); assert.equal(r.tier, 'week');
  const open = vault(org('b'), dec('b', { decider: 'p-dec' }), { 'people/p-dec/person.json': j({ schema: 'crm.person/1', id: 'p-dec', name: 'Decider Example', added_by: 'Owner A', added_at: AT }) });
  assert.equal(crm.waitingOn(open, { person: "p-dec", name: "Decider Example" }).counts.decision, 1);
  const shut = vault(org('b'), dec('b', { decider: 'p-dec', closed: { reason: 'stale', by: 'Owner B', at: AT } }), { 'people/p-dec/person.json': j({ schema: 'crm.person/1', id: 'p-dec', name: 'Decider Example', added_by: 'Owner A', added_at: AT }) });
  assert.equal(crm.waitingOn(shut, { person: "p-dec", name: "Decider Example" }).counts.decision, 0);
});

test('due may carry a time: among hard deadlines the earliest comes first, before who is blocked or recommended (patch D3)', () => {
  const v = vault(
    org('day'), dec('day', { due: '2026-12-02', if_you_wait: 'x', blocks: ['p1'], recommendation: 'yes' }),
    org('hour'), dec('hour', { due: '2026-12-02T01:51:00Z', if_you_wait: 'y', blocks: ['p1'] }),
    org('bad'), dec('bad', { due: '2 Dec' }),
  );
  assert.match(crm.checkCrm(v).join(' '), /decision bad: due must be yyyy-mm-dd or an ISO time/);
  const q = crm.decisionQueue(v, NOW).filter((r) => r.id !== 'bad');
  assert.deepEqual(q.map((r) => r.id), ['hour', 'day']);
  assert.equal(crm.decisionDueAt({ due: '2026-12-02' }), Date.parse('2026-12-02T23:59:59Z'));
  assert.equal(crm.decisionDueAt({ due: '2026-12-02T01:51:00Z' }), Date.parse('2026-12-02T01:51:00Z'));
  assert.equal(crm.decisionDueAt({}), null);
});
