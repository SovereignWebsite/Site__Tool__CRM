// A person's CRM UX (crm.ux/1, org-task0044): cl-1.crm.design's spec, as agreed with cl-1.crm.ontologist on 1 Dec 2026.
// Made-up people only. By cl-1.crm.ontologist@SovereignWebsite.dinis. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const j = (x) => JSON.stringify(x);
const AT = '2026-12-01T19:00:00Z';
const base = {
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', sections: [{ id: 'today' }, { id: 'board' }, { id: 'people' }, { id: 'decisions' }] }),
  'orgs/o-1.json': j({ schema: 'crm.org/1', id: 'o-1', name: 'Example team', kind: 'community' }),
  'people/p-0000aaaa.json': j({ schema: 'crm.person/1', id: 'p-0000aaaa', name: 'Owner A (made up)', org: 'o-1' }),
  'people/p-0000bbbb.json': j({ schema: 'crm.person/1', id: 'p-0000bbbb', type: 'member', org: 'o-1' }),
  'crm/stages.json': j({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'New' }, { id: 'won', name: 'Done', done: true }] }),
};
// Design's two examples, with made-up ids.
const owner = { schema: 'crm.ux/1', person: 'p-0000aaaa', profile: 'owner', design: 'board', theme: 'auto', home: 'decisions', sections: ['decisions', 'today', 'board', 'people'],
  features: { ask: true, board_filters: false, add_company: true, import: false, decision_notes: true }, density: 'comfortable', why: 'Decides and steers: decisions first, then what is due.', updated_at: AT, updated_by: 'p-0000aaaa' };
const invitee = { schema: 'crm.ux/1', person: 'p-0000bbbb', profile: 'invitee', design: 'day', home: 'me', sections: ['me', 'today'], updated_at: AT, updated_by: 'p-0000aaaa', proposed_by: 'cl-1.crm.onboarding' };

test('crm.ux/1: both examples check out, and each rule refuses what it should', () => {
  const v = crm.readVault({ ...base, 'ux/p-0000aaaa.json': j(owner), 'ux/p-0000bbbb.json': j(invitee) });
  assert.equal(v.ux.length, 2);
  assert.deepEqual(crm.checkCrm(v), []);
  for (const [x, re] of [
    [{ person: 'person-nobody' }, /person person-nobody is not in people/],
    [{ applies_to_keys: ['sha256:0000000000000000'] }, /field applies_to_keys is not allowed/],
    [{ features: { add_compnay: false } }, /feature add_compnay is not one of/],
    [{ features: { ask: 'yes' } }, /feature ask is not true or false/],
    [{ sections: ['today', 'nowhere'] }, /section nowhere is not a page/],
    [{ home: 'board', sections: ['today'] }, /home board is not one of its sections, or me/],
    [{ theme: 'neon' }, /theme is not/],
    [{ why: 'x'.repeat(201) }, /why is not plain text/],
    [{ updated_by: 'cl-1.crm.llm' }, /updated_by cl-1.crm.llm is not in people/],
  ]) assert.match(crm.checkUx(v, { ...owner, ...x }).join('; '), re, JSON.stringify(x));
});

test('uxFor narrows the vault menu, never widens it, and falls back to the built-in profiles', () => {
  const v = crm.readVault({ ...base, 'ux/p-0000aaaa.json': j({ ...owner, sections: ['decisions', 'today', 'outbox'], home: 'decisions' }) });
  const a = crm.uxFor(v, 'p-0000aaaa');
  assert.deepEqual(a.sections, ['decisions', 'today']);
  assert.deepEqual(a.more, ['board', 'people']);
  assert.equal(a.home, 'decisions');
  assert.match(a.notes.join(), /section outbox is not in this vault's menu/);
  assert.equal(a.features.import, false); assert.equal(a.features.ask, true);
  const b = crm.uxFor(v, 'p-0000bbbb', { profile: 'invitee' });
  assert.equal(b.from, 'built-in invitee'); assert.equal(b.home, 'me'); assert.deepEqual(b.sections, ['me', 'today']);
  assert.equal(b.features.add_company, false);
  const m = crm.uxFor(v, 'p-0000bbbb');
  assert.deepEqual(m.sections, ['today', 'board', 'people', 'decisions']); assert.equal(m.features.import, false);
});

test('uxProposal: an agent proposes only the agreed fields; the person who confirmed is updated_by', () => {
  const v = crm.readVault({ ...base });
  const [f] = crm.uxProposal(v, 'p-0000bbbb', { home: 'today', sections: ['today', 'people'], why: 'What is due, then the team.' }, { by: 'p-0000bbbb', at: AT, proposed_by: 'cl-1.crm.llm' });
  assert.equal(f.path, 'ux/p-0000bbbb.json'); assert.equal(f.record.updated_by, 'p-0000bbbb'); assert.equal(f.record.proposed_by, 'cl-1.crm.llm'); assert.equal(f.before, null);
  assert.throws(() => crm.uxProposal(v, 'p-0000bbbb', { profile: 'power' }, { by: 'p-0000bbbb', at: AT, proposed_by: 'cl-1.crm.llm' }), /an agent may not change: profile/);
  assert.throws(() => crm.uxProposal(v, 'p-0000bbbb', { person: 'p-0000aaaa' }, { by: 'p-0000bbbb', at: AT, proposed_by: 'cl-1.crm.llm' }), /an agent may not change: person/);
  assert.equal(crm.uxProposal(v, 'p-0000bbbb', { profile: 'member' }, { by: 'p-0000aaaa', at: AT })[0].record.profile, 'member', 'a person may set a profile');
  assert.throws(() => crm.uxProposal(v, 'p-0000bbbb', { features: { imprt: true } }, { by: 'p-0000bbbb', at: AT }), /feature imprt is not one of/);
  const v2 = crm.readVault({ ...base, [f.path]: f.text });
  assert.equal(crm.uxProposal(v2, 'p-0000bbbb', { theme: 'night' }, { by: 'p-0000bbbb', at: AT })[0].record.home, 'today', 'a change keeps the rest');
});
