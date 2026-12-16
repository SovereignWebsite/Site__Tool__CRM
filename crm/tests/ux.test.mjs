// A person's CRM UX (crm.ux/1, org-task0044): cl-1.crm.design's spec, as agreed with cl-1.crm.ontologist on 1 Dec 2026.
// Made-up people only. By cl-1.crm.ontologist@SovereignWebsite.dinis. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';
import { navFor } from '../site/firstvisit.mjs';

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
const invitee = { schema: 'crm.ux/1', person: 'p-0000bbbb', profile: 'invitee', design: 'day', home: 'me', sections: ['today'], updated_at: AT, updated_by: 'p-0000aaaa', proposed_by: 'cl-1.crm.onboarding' };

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
    [{ theme: 'paper' }, /theme is not/],
    [{ design: 'thread' }, /design is not/],
    [{ sections: ['me', 'today'], home: 'me' }, /section me is not listed: the app always adds You/],
    [{ why: 'x'.repeat(201) }, /why is not plain text/],
    [{ updated_by: 'cl-1.crm.llm' }, /updated_by cl-1.crm.llm is not in people/],
  ]) assert.match(crm.checkUx(v, { ...owner, ...x }).join('; '), re, JSON.stringify(x));
});

test('uxFor narrows the vault menu, never widens it, and falls back to the built-in profiles', () => {
  const v = crm.readVault({ ...base, 'ux/p-0000aaaa.json': j({ ...owner, sections: ['decisions', 'today', 'threads'], home: 'decisions' }) });
  const a = crm.uxFor(v, 'p-0000aaaa');
  assert.deepEqual(a.sections, ['decisions', 'today']);
  assert.deepEqual(a.more, ['board', 'people', 'hot', 'follow-ups', 'contacts', 'outbox'], "the owner's built-in pages a file leaves out go under More (density, 8 Dec 2026)");
  assert.equal(a.home, 'decisions');
  assert.match(a.notes.join(), /section threads is not in this vault's menu/);
  assert.equal(a.features.import, false); assert.equal(a.features.ask, true);
  const b = crm.uxFor(v, 'p-0000bbbb', { profile: 'invitee' });
  assert.equal(b.from, 'built-in invitee'); assert.equal(b.home, null); assert.deepEqual(b.sections, []);
  assert.equal(b.features.add_company, false);
  const m = crm.uxFor(v, 'p-0000bbbb');
  assert.deepEqual(m.sections, ['today', 'board', 'decisions']); assert.deepEqual(m.more, [], 'no team or agent in this vault: no People'); assert.equal(m.features.import, false);
  assert.equal(m.home, null, 'no file: the app keeps its own home'); assert.equal(m.design, null); assert.equal(m.theme, null);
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

// cl-1.crm.design, 1 Dec 2026, 20:39 UTC (via admin-dev (5)): with no file, reading crm.ux/1 changes nobody's menu.
test("with no file, uxFor gives the same menu as the app's navFor, for every built-in profile and menu", () => {
  const menus = [undefined, [{ id: 'today' }, { id: 'board' }, { id: 'people' }, { id: 'decisions' }],
    [{ id: 'today' }, { id: 'hot' }, { id: 'board' }, { id: 'import' }, { id: 'threads' }, { id: 'people' }],
    [{ id: 'board' }, { id: 'people' }, { id: 'hot' }]]; // no today (org-task0085: Today first for a member)
  for (const sections of menus) for (const profile of ['owner', 'member', 'invitee']) {
    const v = crm.readVault({ ...base, 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', ...(sections ? { sections } : {}) }) });
    const u = crm.uxFor(v, 'p-0000bbbb', { profile }), g = crm.peopleByType(v), n = navFor(profile, crm.sectionsFor(v.manifest), { team: g.team.length + g.agent.length > 0 });
    assert.deepEqual(u.sections, n.items.map((x) => x.id).filter((x) => x !== 'me'), `${profile} ${JSON.stringify(sections)}: sections`);
    assert.deepEqual(u.more, n.more.map((x) => x.id), `${profile} ${JSON.stringify(sections)}: more`);
  }
});

test("read leniently: values outside the lists fall back to the app's default, with a note", () => {
  const v = crm.readVault({ ...base, 'ux/p-0000aaaa.json': j({ ...owner, theme: 'paper', design: 'thread', features: { ask: false, add_compnay: true } }) });
  assert.match(crm.checkCrm(v).join(), /theme is not/);
  const u = crm.uxFor(v, 'p-0000aaaa');
  assert.equal(u.theme, null); assert.equal(u.design, null); assert.equal(u.features.ask, false);
  assert.match(u.notes.join('; '), /theme paper ignored.*design thread ignored|design thread ignored.*theme paper ignored/s);
  assert.match(u.notes.join('; '), /feature add_compnay ignored/);
});

// cl-1.crm.admin-dev (6), via cl-1.conductor.crm, 1 Dec 2026, 21:07 UTC: an owner's four pages never vanish.
test("an owner's file keeps the owner's pages: listed ones shown even if the vault's menu lacks them, the rest under More", () => {
  const files = { ...base, 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', sections: [{ id: 'today' }, { id: 'board' }, { id: 'people' }, { id: 'hot' }] }) };
  const a = crm.uxFor(crm.readVault({ ...files, 'ux/p-0000aaaa.json': j({ ...owner, sections: ['today', 'board'], home: 'today' }) }), 'p-0000aaaa');
  assert.deepEqual(a.sections, ['today', 'board']);
  assert.deepEqual(a.more, ['people', 'hot', 'decisions', 'follow-ups', 'contacts', 'outbox'], 'decisions is under More, not gone');
  const b = crm.uxFor(crm.readVault({ ...files, 'ux/p-0000aaaa.json': j({ ...owner, sections: ['decisions', 'today'], home: 'decisions' }) }), 'p-0000aaaa');
  assert.deepEqual(b.sections, ['decisions', 'today']); assert.equal(b.home, 'decisions');
  const m = crm.uxFor(crm.readVault({ ...files, 'ux/p-0000bbbb.json': j({ ...invitee, profile: 'member', sections: ['today', 'decisions'] }) }), 'p-0000bbbb');
  assert.deepEqual(m.sections, ['today'], "a member's file still only narrows the vault's menu");
});

// org-task0085 (cl-1.crm.admin-dev (6), 1 Dec 2026, 21:21 UTC): Today for members.
test('Today is always there: first for a member with no file when the menu lacks it, last when a file leaves it out', () => {
  const files = { ...base, 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', sections: [{ id: 'board' }, { id: 'people' }, { id: 'hot' }] }) };
  const m = crm.uxFor(crm.readVault(files), 'p-0000bbbb');
  assert.deepEqual(m.sections, ['today', 'board']); assert.deepEqual(m.more, [], 'a member never sees the hot list, and People only with a team');
  assert.equal(crm.uxFor(crm.readVault(files), 'p-0000bbbb', { profile: 'power' }).sections[0], 'today');
  const f = crm.uxFor(crm.readVault({ ...files, 'ux/p-0000bbbb.json': j({ ...invitee, profile: 'member', sections: ['people', 'board'] }) }), 'p-0000bbbb');
  assert.deepEqual(f.sections, ['board', 'today']); assert.ok(!f.more.includes('today')); assert.match(f.notes.join(), /section people is not shown to a member/);
  const listed = crm.uxFor(crm.readVault({ ...base, 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', sections: [{ id: 'board' }, { id: 'today' }] }) }), 'p-0000bbbb');
  assert.deepEqual(listed.sections, ['board', 'today'], 'a vault that lists today keeps its place');
  assert.deepEqual(crm.uxFor(crm.readVault(files), 'p-0000bbbb', { profile: 'invitee' }).sections, [], 'an invitee has no menu yet');
});

// cl-1.crm.design after the sherpa's walk 16 (via cl-1.crm.admin-dev (6), 1 Dec 2026, 22:05 UTC): a member's menu.
test("a member never sees the hot list; People only under More, last, when the vault has a team member or agent", () => {
  const man = j({ schema: 'crm.vault/1', owner: 'Owner A', sections: [{ id: 'today' }, { id: 'hot' }, { id: 'board' }, { id: 'import' }, { id: 'people' }, { id: 'threads' }] });
  const none = crm.uxFor(crm.readVault({ ...base, 'manifest.json': man }), 'p-0000bbbb');
  assert.deepEqual(none.sections, ['today', 'board']); assert.deepEqual(none.more, ['import', 'threads']);
  const synth = crm.uxFor(crm.readVault({ ...base, 'manifest.json': man, 'people/p-0000cccc.json': j({ schema: 'crm.person/1', id: 'p-0000cccc', name: 'Made-up synthetic', type: 'synthetic', org: 'o-1' }) }), 'p-0000bbbb');
  assert.deepEqual(synth.more, ['import', 'threads'], 'synthetic users alone do not count');
  const team = crm.uxFor(crm.readVault({ ...base, 'manifest.json': man, 'people/p-0000dddd.json': j({ schema: 'crm.person/1', id: 'p-0000dddd', name: 'Made-up teammate', type: 'team', org: 'o-1' }) }), 'p-0000bbbb');
  assert.deepEqual(team.sections, ['today', 'board']); assert.deepEqual(team.more, ['import', 'threads', 'people']);
  const file = crm.uxFor(crm.readVault({ ...base, 'manifest.json': man, 'ux/p-0000bbbb.json': j({ ...invitee, profile: 'member', sections: ['hot', 'people', 'board'] }) }), 'p-0000bbbb');
  assert.deepEqual(file.sections, ['board', 'today']); assert.ok(!file.more.includes('hot') && !file.more.includes('people'));
  assert.match(file.notes.join('; '), /section hot is not shown to a member/);
  const owner = crm.uxFor(crm.readVault({ ...base, 'manifest.json': man }), 'p-0000aaaa', { profile: 'power' });
  assert.ok(owner.sections.includes('hot') && owner.sections.includes('people'), 'power is unchanged');
});
