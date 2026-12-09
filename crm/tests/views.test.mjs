// Agent views (org-task0045 part 2): what waits on a person, by flow; every page's view is its model output; Markdown
// carries the same rows. Made-up records only. By cl-1.crm.ontologist, 1 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';
import '../model/events.mjs'; // R38-3: registers the events agent view (crm.mjs imports nothing)

const AT = '2026-12-01T15:00:00Z', NOW = Date.parse(AT), j = (x) => JSON.stringify(x);
const files = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Pat Example' }),
  'crm/stages.json': j({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'Asked' }, { id: 'proposal', name: 'Waiting on Pat' }, { id: 'won', name: 'Done', done: true }] }),
  'orgs/o-1/org.json': j({ schema: 'crm.org/1', id: 'o-1', name: 'Decision: go ahead?', kind: 'other' }),
  'orgs/o-2/org.json': j({ schema: 'crm.org/1', id: 'o-2', name: 'Example Ltd', kind: 'prospect' }),
  'people/p-pat/person.json': j({ schema: 'crm.person/1', id: 'p-pat', name: 'Pat Example', emails: ['pat@example.com'], org: 'o-2', type: 'team' }),
  'crm/leads/o-1.json': j({ schema: 'crm.lead/1', org: 'o-1', stage: 'proposal', owner: 'Pat Example', next_step_due: '2026-12-03', updated_at: AT }),
  'crm/leads/o-2.json': j({ schema: 'crm.lead/1', org: 'o-2', stage: 'new', owner: 'Pat Example', updated_at: AT }),
  'crm/decisions/o-1.json': j({ schema: 'crm.decision/1', org: 'o-1', question: 'Go ahead?', options: [{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }], due: '2026-12-03' }),
  'crm/tasks/t-1.json': j({ schema: 'crm.task/1', id: 't-1', title: 'Sign the form', stage: 'waiting', waiting_on: 'Pat', owner: 'Owner A', updated_at: AT }),
  'crm/comments/c-1.json': j({ schema: 'crm.comment/1', id: 'c-1', on: { type: 'lead', id: 'o-2' }, kind: 'blocker', text: 'Needs Pat', by: 'Owner A', tagged: ['p-pat'], at: AT }),
  'crm/onboarding/case-abc123.json': j({ schema: 'crm.onboarding/1', case: 'case-abc123', stage: 'live', waits: 'dinis', since: AT, history: [], updated_at: AT, updated_by: 'x' }),
});

test('what waits on a person, by flow', () => {
  const v = crm.readVault(files(), { vault_id: 'abcd1234' });
  const w = crm.waitingOn(v, { name: 'Pat Example', person: 'p-pat', waits: 'dinis' });
  assert.deepEqual(w.counts, { lead: 1, decision: 1, task: 1, onboarding: 1, blocker: 1, call: 0 });
  assert.equal(w.total, 5);
  assert.equal(w.flows.decision[0].name, 'Go ahead?');
  assert.equal(crm.waitingOn(v, { name: 'Nobody Here' }).total, 0);
});

test('every page gives a crm.view/1 whose data is the page function output', () => {
  const v = crm.readVault(files(), { vault_id: 'abcd1234' });
  for (const p of crm.VIEW_PAGES) {
    const view = crm.pageView(v, p, { now: NOW, who: { name: 'Pat Example', person: 'p-pat' } });
    assert.equal(view.schema, 'crm.view/1'); assert.equal(view.page, p); assert.equal(view.vault, 'abcd1234'); assert.equal(view.at, AT);
    assert.ok(Array.isArray(view.flows) && view.links.human.startsWith('#/'), p);
    assert.equal(typeof view.title, 'string'); assert.equal(view.confidential, false);
  }
  assert.deepEqual(crm.pageView(v, 'board', { now: NOW, filters: { stage: 'new' } }).data, crm.filterBoard(crm.leadBoard(v, NOW), { stage: 'new' }, NOW));
  assert.deepEqual(crm.pageView(v, 'flows', { now: NOW }).data.counts, crm.flowCounts(v));
  assert.throws(() => crm.pageView(v, 'nowhere'), /no agent view/);
  for (const s of crm.SECTIONS) assert.ok(crm.VIEW_PAGES.includes(s.id) || s.id in crm.VIEW_EXEMPT, s.id);
});

test('the Markdown view carries the same rows', () => {
  const v = crm.readVault(files(), { vault_id: 'abcd1234' });
  const md = crm.viewMarkdown(crm.pageView(v, 'waiting', { now: NOW, who: { name: 'Pat Example', person: 'p-pat', waits: 'dinis' } }));
  assert.match(md, /^## Waiting on you/);
  assert.match(md, /### flows \/ decision \(1\)/);
  assert.match(md, /\| o-1 \| Go ahead\? \|/);
  assert.match(md, /### flows \/ call\n\nNone\./);
});

test('a confidential vault says so in every view, and in the Markdown', () => {
  const f = files(); f['manifest.json'] = j({ schema: 'crm.vault/1', owner: 'Pat Example', confidential: true });
  const view = crm.pageView(crm.readVault(f), 'board', { now: NOW });
  assert.equal(view.confidential, true); assert.equal(view.title, 'Lead board');
  assert.match(crm.viewMarkdown(view), /confidential: redact before sending this anywhere/);
});
