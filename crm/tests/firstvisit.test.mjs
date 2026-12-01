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
test('profile: a personal vault, or a manifest naming you, is owner; anything else member', () => {
  assert.equal(FV.profileFor({ mode: 'vault', vaultRole: 'crm' }), 'owner');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { owner: 'Dinis Cruz' }, name: ' dinis cruz ' }), 'owner');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { owner: 'Dinis Cruz' }, name: 'Sam' }), 'member');
  assert.equal(FV.profileFor({ mode: 'vault', manifest: { owner: '' }, name: '' }), 'member');
  assert.equal(FV.profileFor({ mode: 'vault', vaultRole: 'team' }), 'member');
});
test('menu: owner sees Decisions, Today, Board, People, You; member the vault sections then You; invitee You', () => {
  assert.deepEqual(FV.navFor('owner', [{ id: 'hot', title: 'Hot list' }]).map((x) => x.title), ['Decisions', 'Today', 'Board', 'People', 'You']);
  assert.deepEqual(FV.navFor('member', [{ id: 'today', title: 'Today' }, { id: 'hot', title: 'Hot list' }]).map((x) => x.id), ['today', 'hot', 'me']);
  assert.deepEqual(FV.navFor('invitee', [{ id: 'today', title: 'Today' }]).map((x) => x.id), ['me']);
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
test('plain title: the short title, else the question', () => {
  assert.equal(FV.plainTitle({ title: 'Pilot for Example Security', question: 'Offer a pilot?' }), 'Pilot for Example Security');
  assert.equal(FV.plainTitle({ question: 'Offer a pilot?' }), 'Offer a pilot?');
  assert.equal(FV.plainTitle({}), 'A decision');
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
