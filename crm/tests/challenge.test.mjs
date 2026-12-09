// A challenge: a comment that disputes a decision, task or page without changing it (cl-1.crm.ontologist, 1 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';
import '../model/events.mjs'; // R38-3: registers the events agent view (crm.mjs imports nothing)

const j = (x) => JSON.stringify(x), AT = '2026-12-01T15:30:00Z';
const vaultFiles = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'orgs/o-1/org.json': j({ schema: 'crm.org/1', id: 'o-1', name: 'Example team', kind: 'community' }),
  'crm/decisions/o-1.json': j({ schema: 'crm.decision/1', org: 'o-1', title: 'Keep contacts in your own browser', question: 'Keep contacts in the browser?',
    options: [{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }], answer: { option: 'y', by: 'Owner A', at: '2026-12-01T12:00:00Z' } }),
});
const C = (id, extra) => j({ schema: 'crm.comment/1', id, on: { type: 'decision', id: 'o-1' }, kind: 'challenge', text: 'A phone loses its data more often than a laptop.', by: 'Pat Example', at: AT, ...extra });

test('a challenge on an answered decision is open until resolved, and never changes the decision', () => {
  const files = vaultFiles();
  const before = files['crm/decisions/o-1.json'];
  files['crm/comments/c-1.json'] = C('c-1');
  let v = crm.readVault(files);
  assert.deepEqual(crm.checkCrm(v), []);
  assert.equal(crm.openChallenges(v, 'decision', 'o-1').length, 1);
  const [row] = crm.challengedDecisions(v);
  assert.equal(row.label, '1 open challenge');
  assert.equal(row.state, 'answered');
  assert.equal(files['crm/decisions/o-1.json'], before);
  assert.equal(crm.flowCounts(v).challenge.open, 1);
  files['crm/comments/c-2.json'] = j({ schema: 'crm.comment/1', id: 'c-2', on: { type: 'decision', id: 'o-1' }, kind: 'resolved', reply_to: 'c-1', text: 'Kept as answered; phones get a backup prompt.', by: 'Owner A', at: '2026-12-01T15:40:00Z' });
  v = crm.readVault(files);
  assert.deepEqual(crm.checkCrm(v), []);
  assert.deepEqual(crm.challengedDecisions(v), []);
  assert.equal(crm.flowCounts(v).challenge.resolved, 1);
});

test('an open decision shows its challenges in the queue; a challenge is only on a decision, task or page', () => {
  const files = vaultFiles();
  files['crm/decisions/o-1.json'] = j({ ...JSON.parse(files['crm/decisions/o-1.json']), answer: undefined });
  files['crm/comments/c-1.json'] = C('c-1');
  files['crm/comments/c-3.json'] = C('c-3', { at: '2026-12-01T15:31:00Z' });
  const q = crm.decisionQueue(crm.readVault(files), Date.parse(AT));
  assert.equal(q[0].challenges, 2);
  assert.equal(q[0].challenge_label, '2 open challenges');
  files['crm/comments/c-4.json'] = j({ schema: 'crm.comment/1', id: 'c-4', on: { type: 'lead', id: 'o-1' }, kind: 'challenge', text: 'x', by: 'Pat', at: AT });
  files['crm/comments/c-5.json'] = C('c-5', { reply_to: 'c-1' });
  const e = crm.checkCrm(crm.readVault(files)).join('\n');
  assert.match(e, /c-4: A challenge can only be on a decision, a task or a page\./);
  assert.match(e, /c-5: A challenge starts its own thread; it cannot be a reply/);
  assert.equal(crm.challengeLabel(0), '');
});

test('an agent view leads with the page\'s line and lists what can be done there', () => {
  const files = vaultFiles();
  files['crm/decisions/o-1.json'] = j({ ...JSON.parse(files['crm/decisions/o-1.json']), answer: undefined, due: '2026-12-01', if_you_wait: 'Contacts stay in the vault.' });
  const v = crm.readVault(files), view = crm.pageView(v, 'decisions', { now: Date.parse(AT) });
  assert.equal(view.summary.line, '1 decision waits; 1 needs an answer now');
  assert.deepEqual(view.summary.next, { label: 'Keep contacts in your own browser', id: 'o-1' });
  assert.deepEqual(view.actions.map((a) => a.id), ['answer', 'close', 'challenge', 'comment']);
  assert.equal(view.actions[0].writes, 'crm/decisions/<id>.json (answer)');
  assert.equal(view.actions[0].via, 'answerFiles');
  const nv = crm.readVault({ ...files, 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', layout: 'board/1' }) });
  assert.equal(crm.pageView(nv, 'decisions', { now: Date.parse(AT) }).actions[0].writes, 'board/decisions/<id>.json (answer)', 'the path follows the layout');
  assert.match(crm.viewMarkdown(view), /1 decision waits; 1 needs an answer now\. Next: Keep contacts in your own browser\.[\s\S]*Actions: Answer a decision \(its decider; writes crm\/decisions\/<id>\.json \(answer\), via answerFiles\)/);
  for (const p of crm.VIEW_PAGES) { const x = crm.pageView(v, p, { now: Date.parse(AT) }); assert.ok(x.summary.line, p); assert.ok(Array.isArray(x.actions), p); }
});

test('the Markdown view has no JSON in a cell: objects become text, lists of objects their own table', () => {
  const md = crm.viewMarkdown({ page: 'x', title: 'X', vault: null, at: AT, filters: {}, data: [
    { id: 'r1', d: { title: 'Keep contacts', due: '2026-12-02', options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] }, tags: ['a', 'b'], reasons: [{ kind: 'overdue', days: 2 }] },
  ], links: { human: '#/x' } });
  assert.doesNotMatch(md, /[{}"]/, md);
  assert.match(md, /\| r1 \| title: Keep contacts; due: 2026-12-02; options: id: yes; label: Yes, id: no; label: No \| a, b \| 1 \(see x \/ reasons\) \|/);
  assert.match(md, /### x \/ reasons \(1\)\n\n\| of \| kind \| days \|\n\|---\|---\|---\|\n\| r1 \| overdue \| 2 \|/);
});

test("Dinis's priority puts a decision first, only from his own words, quoted and sourced", () => {
  const files = vaultFiles();
  files['people/p-dec.json'] = j({ schema: 'crm.person/1', id: 'p-dec', name: 'Dee Example', org: 'o-1', type: 'team' });
  const open = (org, extra) => j({ schema: 'crm.decision/1', org, question: `Q ${org}?`, options: [{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }], decider: 'p-dec', ...extra });
  files['orgs/o-2.json'] = j({ schema: 'crm.org/1', id: 'o-2', name: 'Two', kind: 'other' });
  files['crm/decisions/o-1.json'] = open('o-1', { due: '2026-12-01', if_you_wait: 'it slips' });
  files['crm/decisions/o-2.json'] = open('o-2');
  let v = crm.readVault(files);
  assert.deepEqual(crm.decisionQueue(v, Date.parse(AT)).map((r) => r.id), ['o-1', 'o-2']);
  const pr = { by: 'Dee', words: 'This is now our top priority.', at: AT, ref: 'https://claude.ai/code/session_0123456789' };
  const [f] = crm.priorityFile(v, 'o-2', pr);
  files[f.path] = f.text; v = crm.readVault(files);
  assert.deepEqual(crm.checkCrm(v), []);
  assert.deepEqual(crm.decisionQueue(v, Date.parse(AT)).map((r) => r.id), ['o-2', 'o-1'], 'the priority goes first, with no due date');
  assert.throws(() => crm.priorityFile(v, 'o-1', { ...pr, by: 'Pat' }), /decider's own words: Dee Example, not Pat/);
  assert.throws(() => crm.priorityFile(v, 'o-1', { ...pr, words: '' }), /needs the words quoted/);
  assert.throws(() => crm.priorityFile(v, 'o-1', { ...pr, ref: 'he said so' }), /ref is not a session link/);
  assert.equal(crm.priorityFile(v, 'o-2', { clear: true })[0].record.priority, undefined);
});
