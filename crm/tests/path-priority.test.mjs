// Priority on a person and the eight-step path (cl-2.crm.ux gen 3, cl-2.crm.designer gen 2, 8 Dec 2026). Synthetic people at
// example domains only. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../model/crm.mjs';
import * as PATH from '../model/path.mjs';
const CRM = { ...M, ...PATH };

const j = (o) => JSON.stringify(o);
const base = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', name: 'Test' }),
  'orgs/acme.json': j({ schema: 'crm.org/1', id: 'acme', name: 'Acme Example', domain: 'acme.example' }),
  'people/p1.json': j({ schema: 'crm.person/1', id: 'p1', name: 'Ana Example', org: 'acme', emails: ['ana@acme.example'], added_at: '2026-12-01T10:00:00Z' }),
  'crm/leads/acme.json': j({ schema: 'crm.lead/1', org: 'acme', stage: 'talking', owner: 'dinis', updated_at: '2026-12-01T10:00:00Z' }),
});
const steps = (files) => Object.fromEntries(CRM.pathSteps(CRM.readVault(files), 'p1').map((s) => [s.id, s.at || (s.done ? 'done' : 'not yet')]));

test('a priority says who set it and when, and is written to the person\'s own file', () => {
  const v = CRM.readVault(base());
  const [f] = CRM.personPriorityFile(v, 'p1', { on: true, by: 'dinis', at: '2026-12-08T22:00:00.123Z' });
  assert.equal(f.path, 'people/p1.json');
  assert.deepEqual(f.record.priority, { on: true, by: 'dinis', at: '2026-12-08T22:00:00Z' });
  assert.ok(CRM.isPriorityPerson(f.record)); assert.ok(!CRM.isPriorityPerson(v.people[0]));
  assert.throws(() => CRM.personPriorityFile(v, 'p1', { on: true, by: '', at: '2026-12-08T22:00:00Z' }), /who set/);
  assert.throws(() => CRM.personPriorityFile(v, 'nobody', { on: true, by: 'x', at: '2026-12-08T22:00:00Z' }), /no such person/);
  const schema = JSON.parse(readFileSync(new URL('../model/schemas/crm.person-1.json', import.meta.url)));
  assert.deepEqual(schema.properties.priority.required, ['on', 'by', 'at']);
});

test('the path has eight steps in one order, named as agreed', () => {
  assert.deepEqual(CRM.PATH_STEPS.map((s) => s.label), ['Contact found', 'Message defined', 'Draft made', 'Sent', 'Reply received', 'Follow-up drafted', 'Follow-up sent', 'Sale']);
});

test('each step is ticked only from data, with the date it first held; the rest are not yet', () => {
  assert.deepEqual(steps(base()), { 'contact-found': '2026-12-01T10:00:00Z', 'message-defined': 'not yet', 'draft-made': 'not yet', sent: 'not yet', 'reply-received': 'not yet', 'follow-up-drafted': 'not yet', 'follow-up-sent': 'not yet', sale: 'not yet' });
  const f = base();
  f['drafts/d1.json'] = j({ v: 1, id: 'd1', crm: { org: 'acme', person: 'p1' }, subject: 'Hello', created_at: '2026-12-02T09:00:00Z' });
  assert.equal(steps(f)['message-defined'], 'not yet', 'a draft not approved does not count');
  f['drafts/d1.approved.json'] = j({ draft_id: 'd1', draft_sha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', signed_at: '2026-12-02T10:00:00Z' });
  assert.equal(steps(f)['message-defined'], '2026-12-02T10:00:00Z');
  assert.equal(steps(f)['draft-made'], 'not yet', 'approved but not placed');
  f['drafts/d1.placed.json'] = j({ v: 1, draft_id: 'd1', where: 'gmail', at: '2026-12-02T11:00:00Z', by: 'cl-2.crm.gmail', draft_sha256: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', ref: { gmail_draft_id: 'r-made-up' } });
  assert.equal(steps(f)['draft-made'], 'not yet', 'U1: a placement of another text than the one signed off does not count');
  f['drafts/d1.placed.json'] = j({ v: 1, draft_id: 'd1', where: 'gmail', at: '2026-12-02T11:00:00Z', by: 'cl-2.crm.gmail', draft_sha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', ref: { gmail_draft_id: 'r-made-up' } });
  { const v = CRM.readVault(f); assert.equal(v.outbox.length, 1, 'the sidecar is not a draft'); assert.equal(v.placements.length, 1); }
  f['crm/actions/a1.json'] = j({ schema: 'crm.action/1', id: 'a1', org: 'acme', person: 'p1', kind: 'email', direction: 'out', at: '2026-12-03T09:00:00Z', by: 'dinis', summary: 'sent', logged_at: '2026-12-03T09:05:00Z' });
  f['crm/actions/a2.json'] = j({ schema: 'crm.action/1', id: 'a2', org: 'acme', person: 'p1', kind: 'email', direction: 'in', at: '2026-12-04T09:00:00Z', by: 'dinis', summary: 'reply', logged_at: '2026-12-04T09:05:00Z' });
  f['drafts/d2.json'] = j({ v: 1, id: 'd2', crm: { org: 'acme', person: 'p1' }, subject: 'Re', created_at: '2026-12-05T09:00:00Z' });
  f['drafts/d2.approved.json'] = j({ draft_id: 'd2', signed_at: '2026-12-05T10:00:00Z' });
  f['crm/actions/a3.json'] = j({ schema: 'crm.action/1', id: 'a3', org: 'acme', person: 'p1', kind: 'linkedin', direction: 'out', at: '2026-12-06T09:00:00Z', by: 'dinis', summary: 'follow-up', logged_at: '2026-12-06T09:05:00Z' });
  f['crm/leads/acme.json'] = j({ schema: 'crm.lead/1', org: 'acme', stage: 'won', owner: 'dinis', updated_at: '2026-12-07T09:00:00Z' });
  assert.deepEqual(steps(f), { 'contact-found': '2026-12-01T10:00:00Z', 'message-defined': '2026-12-02T10:00:00Z', 'draft-made': '2026-12-02T11:00:00Z', sent: '2026-12-03T09:00:00Z', 'reply-received': '2026-12-04T09:00:00Z', 'follow-up-drafted': '2026-12-05T10:00:00Z', 'follow-up-sent': '2026-12-06T09:00:00Z', sale: '2026-12-07T09:00:00Z' });
});

test('an unknown person has every step not yet', () => {
  assert.ok(CRM.pathSteps(CRM.readVault(base()), 'nobody').every((s) => !s.done && s.at === null));
});

test('U2: each placement is checked; U3: a placement alone puts nothing on Follow-ups', () => {
  const f = base();
  f['drafts/d1.json'] = j({ v: 1, id: 'd1', crm: { org: 'acme', person: 'p1' }, subject: 'Hello', created_at: '2026-12-02T09:00:00Z' });
  f['drafts/d1.approved.json'] = j({ draft_id: 'd1', draft_sha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', signed_at: '2026-12-02T10:00:00Z' });
  f['drafts/d1.placed.json'] = j({ v: 1, draft_id: 'd1', where: 'gmail', at: '2026-12-02T11:00:00Z', by: 'cl-2.crm.gmail', draft_sha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
  f['drafts/zz.placed.json'] = j({ v: 2, draft_id: 'zz', where: 'fax', at: '2026-12-02T11:00:00.5Z', by: '', ref: [1] });
  const v = CRM.readVault(f), w = CRM.placementWarnings(v).join('\n');
  for (const x of ['v must be 1', 'names no draft', 'where must be', 'whole ISO time', 'by is missing', 'draft_sha256 is missing', 'ref must be']) assert.match(w, new RegExp(x));
  assert.doesNotMatch(w, /placement d1:/, 'a good placement has no warning');
  assert.deepEqual(CRM.followUps(v, Date.parse('2026-12-30T00:00:00Z')), [], 'placed is not sent: the clock starts at sent/ only');
  assert.equal(steps(f).sent, 'not yet');
});
