// The first visit (org-task0064): profile, menu, first open, the decisions line on Today, Next for you.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as FV from '../site/firstvisit.mjs';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };

test('profile: the demo is the owner\'s view; an invite link in the demo is an invitee', () => {
  assert.equal(FV.profileFor({ mode: 'demo' }), 'owner');
  assert.equal(FV.profileFor({ mode: 'demo', invited: true }), 'invitee');
});
test('profile: a personal vault, or this browser\'s key as the trust root or the root person\'s key, is owner; never a typed name', () => {
  const fp = 'sha256:0123456789abcdef', other = 'sha256:fedcba9876543210';
  assert.equal(FV.profileFor({ mode: 'vault', vaultRole: 'crm' }), 'owner');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { owner: 'Dinis Cruz' }, name: 'Dinis Cruz' }), 'power', 'a typed name is never proof; a vault with no recorded owner reads as power');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { trust_root: { fp } }, fp }), 'owner');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { trust_root: { fp: other } }, fp }), 'member');
  const v = { keys: [{ person: 'pa01', fp }], people: [{ id: 'pb02', keys: [{ fp: other }] }] };
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { trust_root: { fp: 'sha256:1111111111111111', person: 'pa01' } }, fp, v }), 'owner');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { trust_root: { fp: 'sha256:1111111111111111', person: 'pb02' } }, fp: other, v }), 'owner');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { trust_root: { person: 'pb02' } }, fp, v }), 'member');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { trust_root: { fp } }, fp: '' }), 'member');
  assert.equal(FV.profileFor({ mode: 'vault', vaultRole: 'team' }), 'power', 'a team vault with no trust_root and no owner_fp: power, nothing hidden');
  assert.equal(FV.profileFor({ mode: 'vault', vaultRole: 'team', manifest: { owner_fp: other }, fp }), 'member', 'an owner is recorded and it is not this browser');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { trust_root: { fp: other } }, fp, owns: 'created' }), 'owner', 'made in this browser (ownsVault)');
  assert.equal(FV.profileFor({ mode: 'vault', vaultRole: 'team', manifest: { owner_fp: fp }, fp, owns: 'owner' }), 'owner', 'the owner by owner_fp (ownsVault)');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: {}, owns: 'root' }), 'owner');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { trust_root: { fp: other } }, fp, owns: 'nonsense' }), 'member', 'only root or created count');
  assert.equal(FV.personByKey(v, other), 'pb02');
  assert.equal(FV.personByKey(v, ''), null);
});
test('menu: owner sees Decisions, Today, Board, People, You; member the vault sections then You; invitee You', () => {
  assert.deepEqual(FV.navFor('owner', [{ id: 'hot', title: 'Hot list' }]).items.map((x) => x.title), ['Decisions', 'Today', 'Lead board', 'Hot list', 'Follow-ups', 'Contacts', 'People', 'Outbox', 'You']);
  { const n = FV.navFor('member', [{ id: 'today', title: 'Today' }, { id: 'hot', title: 'Hot list' }]); assert.deepEqual(n.items.map((x) => x.id), ['today', 'me']); assert.deepEqual(n.more.map((x) => x.id), [], 'no Hot list for a member (walk 16)'); }
  assert.deepEqual(FV.navFor('invitee', [{ id: 'today', title: 'Today' }]), { items: [], more: [] });
});
test('first open: once per vault per browser; storage that throws counts as opened', () => {
  const s = mem();
  assert.equal(FV.firstOpen(s, 'abcd1234'), true);
  FV.markOpened(s, 'abcd1234', '2026-12-01T16:00:00Z');
  assert.equal(FV.firstOpen(s, 'abcd1234'), false);
  assert.equal(FV.firstOpen(s, 'efgh5678'), true);
  assert.equal(FV.firstOpen(broken, 'abcd1234'), false);
  assert.equal(FV.firstOpen(null, 'abcd1234'), false);
  assert.doesNotThrow(() => FV.markOpened(broken, 'abcd1234'));
  assert.equal(FV.landingFor(true), '#/welcome');
  assert.equal(FV.landingFor(false, '#/board'), '#/board');
});
test('decisions line: owner gets a count; others only decisions whose decider is them; none means no line', () => {
  const q = [{ d: { decider: 'p1' } }, { d: { decider: 'p2' } }, { d: {} }];
  assert.deepEqual(FV.decisionsLine('owner', q), { n: 3, text: '3 decisions wait for you.', href: '#/decisions' });
  assert.equal(FV.decisionsLine('member', q, 'p2').text, '1 decision waits for you.');
  assert.equal(FV.decisionsLine('member', q, null), null);
  assert.equal(FV.decisionsLine('invitee', q, 'p9'), null);
  assert.equal(FV.decisionsLine('owner', []), null);
});
test('plain title: the short title, else the question with ids turned into plain words', () => {
  assert.equal(FV.plainTitle({ title: 'Pilot for Example Security', question: 'Offer a pilot?' }), 'Pilot for Example Security');
  assert.equal(FV.plainTitle({ question: 'Offer a pilot?' }), 'Offer a pilot?');
  assert.equal(FV.plainTitle({}), 'A decision');
  assert.equal(FV.stripIds('Rotate the key of m330f3fd for org-task0063?'), 'Rotate the key of the vault?');
  assert.equal(FV.stripIds('Should cl-1.crm.design ask cl-1.crm.pm?'), 'Should an agent ask?');
  assert.equal(FV.stripIds('Rotate m330f3fd now?'), 'Rotate the vault now?');
  assert.equal(FV.stripIds('Should cl-1.crm.design own the board (sha256:7e8dbc7668df8c1d)?'), 'Should an agent own the board?');
  assert.equal(FV.stripIds('Move case-ab12 to person-dinis001 now?'), 'Move an invitation now?');
  assert.equal(FV.stripIds('Close org-dec00048 for org-a1b2?'), 'Close a decision?');
  assert.equal(FV.stripIds('Is followup the right word for Example Security (demo)?'), 'Is followup the right word for Example Security (demo)?');
  for (const q of ['Ask crm.dev.a@AgentiCCells.dinis about tezq66k0?', 'Pick for task0901 and org-o03x1?']) assert.doesNotMatch(FV.stripIds(q), /@|tezq66k0|task0901|org-o03/);
});
test('Next for you: items met in this browser drop out; the pane empties when nothing is left', () => {
  const nfy = { items: [
    { id: 't1', title: 'Read the rules', done_when: { kind: 'clicked', target: 'read-rules' } },
    { id: 't2', title: 'Open Today', done_when: { kind: 'visited', target: '#/today' } },
    { id: 't3', title: 'Start my vault', done_when: { kind: 'vault_created' } },
    { id: 't4', title: 'Add people', done_when: { kind: 'mark_done' } }] };
  assert.equal(FV.nextItems(nfy).length, 4);
  const s = mem();
  FV.noteSeen(s, 'v1', 'clicked', 'read-rules'); FV.noteSeen(s, 'v1', 'visited', '#/today');
  const seen = FV.readSeen(s, 'v1');
  assert.deepEqual(FV.nextItems(nfy, { ...seen, vault_created: true }).map((x) => x.id), ['t4']);
  assert.deepEqual(FV.nextItems(nfy, FV.readSeen(s, 'other')).map((x) => x.id), ['t1', 't2', 't3', 't4']);
  assert.equal(FV.nextItems({ items: [] }).length, 0);
  assert.deepEqual(FV.itemAction(nfy.items[3]), { kind: 'mark', label: 'Mark done' });
  assert.equal(FV.itemAction(nfy.items[1]).href, '#/today');
  FV.noteSeen(s, 'v1', 'bogus', 'x'); FV.noteSeen(broken, 'v1', 'clicked', 'x');
  assert.deepEqual(FV.readSeen(broken, 'v1').clicked.size, 0);
});
test('top pages have no trail', () => {
  for (const p of ['today', 'decisions', 'board', 'people', 'welcome', 'me', undefined]) assert.equal(FV.isTopPage(p), true, p);
  for (const p of ['company', 'decision', 'draft']) assert.equal(FV.isTopPage(p), false, p);
});

test('one queue: decisions first, then tasks that can finish, then what needs you; the same for Today and the welcome', () => {
  const q = FV.oneQueue({
    decisions: [{ id: 'o03', d: { question: 'Offer a pilot to org-a1b2?', why: 'They asked twice.' } }],
    tasks: [{ id: 't1', title: 'Read the rules', done_when: { kind: 'mark_done' } }, { id: 't2', title: 'Look at the board', done_when: { kind: 'visited', target: '#/board' } }],
    needs: [{ org: 'o01', name: 'Example A (demo)', next_step: 'Agree dates', why: ['overdue'] }, { org: 'o02', name: 'Example B (demo)', why: ['draft'] }],
  }, { href: { decision: (id) => `#/company/${id}`, draft: (r) => `#/draft/${r.org}` }, whyText: { overdue: 'Overdue', draft: 'Draft waiting' } });
  assert.deepEqual(q.map((x) => x.id), ['decision:o03', 't1', 't2', 'lead:o01', 'lead:o02']);
  assert.equal(q[0].title, 'Offer a pilot to a company?');
  assert.deepEqual(q[0].action, { label: 'Decide', href: '#/company/o03' });
  assert.deepEqual(q[1].action, { label: 'Mark done' });
  assert.deepEqual(q[2].action, { label: 'Open', href: '#/board' });
  assert.equal(q[3].title, 'Example A (demo): Agree dates');
  assert.deepEqual(q[4].action, { label: 'Review the draft', href: '#/draft/o02' });
  assert.deepEqual(FV.oneQueue({}), []);
});
