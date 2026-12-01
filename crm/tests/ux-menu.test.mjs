// org-task0044 slice 1: the menu from a person's UX (firstvisit.mjs menuFor, homeFor, menuHtml, lookFor, uxLine).
// Made-up data only. By cl-1.crm.admin-dev. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as FV from '../site/firstvisit.mjs';
import * as crm from '../model/crm.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HREFS = { me: '#/me', decisions: '#/decisions', today: '#/today', hot: '#/hot', board: '#/board', 'follow-ups': '#/follow-ups', contacts: '#/contacts', people: '#/people', outbox: '#/outbox', import: '#/import', threads: '#/threads' };
const S = (ids) => ids.map((id) => ({ id, title: `T ${id}` }));
const ALL = S(['today', 'board', 'people', 'decisions', 'follow-ups', 'contacts', 'outbox', 'import', 'threads', 'hot']);
const MEMBER = S(['today', 'hot', 'board', 'import', 'contacts', 'threads']);
const NO_TODAY = S(['board', 'people', 'hot']);
// crm-ux-035, as design settled the built-ins (20:39 UTC): owner sections [decisions, today, board, people], more [];
// member the vault's sections with import, threads and hot under more.
const builtIn = (profile, usable) => profile === 'owner'
  ? { from: 'built-in owner', sections: ['decisions', 'today', 'board', 'people'], more: [] }
  : { from: `built-in ${profile}`, sections: usable.map((x) => x.id).filter((id) => !OLD_MORE.includes(id)), more: usable.map((x) => x.id).filter((id) => OLD_MORE.includes(id)) };
// The member built-in as crm-ux-035 had it before walk 16 (hot under More, people in the list): menuFor still gives navFor.
const OLD_MORE = ['import', 'threads', 'hot'];

test('no file: the menu is identical to navFor for owner, member and invitee', () => {
  for (const usable of [ALL, MEMBER, NO_TODAY]) for (const p of ['owner', 'member', 'invitee']) {
    assert.deepEqual(FV.menuFor(p, builtIn(p, usable), usable), FV.navFor(p, usable), `${p} on ${usable.length} sections`);
  }
});

// Runs against the model once cl-1.crm.ontologist's change is on dev (UX_THEMES are the app's); skipped before.
const modelLanded = crm.UX_THEMES.includes('day') && crm.UX_DESIGNS.join() === 'day,board';
test('no file: the model\'s uxFor gives navFor\'s menu', { skip: !modelLanded && 'waits for the model change (UX_BUILT_IN as crm-ux-035)' }, () => {
  const j = JSON.stringify;
  for (const sections of [ALL, MEMBER, NO_TODAY]) {
    const v = crm.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', sections: sections.map((x) => ({ id: x.id, title: x.title })) }) });
    const usable = crm.sectionsFor(v.manifest).filter((x) => HREFS[x.id]);
    for (const p of ['owner', 'member', 'invitee']) assert.deepEqual(FV.menuFor(p, crm.uxFor(v, 'p-0000aaaa', { profile: p }), usable), FV.navFor(p, usable), p);
  }
});

test('the menu rule: Today and You kept, unusable pages skipped, More in file order, nothing twice', () => {
  const ux = { from: 'ux/p-0000aaaa.json', sections: ['board', 'me', 'calendar', 'board', 'people'], more: ['threads', 'nowhere', 'people', 'import', 'threads'] };
  const m = FV.menuFor('member', ux, MEMBER);
  assert.deepEqual(m.items.map((x) => x.id), ['board', 'today', 'me'], 'people and calendar are not usable here; Today added at the end; You last');
  assert.deepEqual(m.more.map((x) => x.id), ['threads', 'import']);
  assert.deepEqual(FV.menuFor('member', { from: 'ux/p-0000aaaa.json', sections: 'board', more: { a: 1 } }, MEMBER).items.map((x) => x.id), ['today', 'me'], 'a broken file still gives Today and You');
  assert.deepEqual(FV.menuFor('member', null, []).items.map((x) => x.id), ['today', 'me'], 'no file: navFor\'s menu, Today first (org-task0085)');
  assert.deepEqual(FV.navFor('member', NO_TODAY).items.map((x) => x.id), ['today', 'board', 'me'], 'Today for members: first when the vault has none');
  assert.deepEqual(FV.menuFor('member', { from: 'built-in member', sections: ['board', 'people'], more: ['hot'] }, NO_TODAY).items.map((x) => x.id), ['today', 'board', 'me'], 'before the model adds it: Today first all the same');
  assert.deepEqual(FV.menuFor('invitee', ux, MEMBER), { items: [], more: [] }, 'no menu for an invitee until a vault is open');
  assert.equal(FV.menuFor('owner', ux, ALL).items[0].title, 'Lead board', 'the owner keeps the menu\'s own names');
  assert.deepEqual(FV.menuFor('owner', { from: 'ux/p.json', sections: ['board'], more: ['hot'] }, S(['today', 'board', 'hot'])).more.map((x) => x.id), ['hot', 'decisions', 'people'], 'an owner keeps Decisions and People under More');
});

test('home: the UX\'s home only if it is in the menu, else the profile\'s default', () => {
  const items = FV.menuFor('member', { from: 'ux/p.json', sections: ['board'] }, MEMBER).items;
  assert.equal(FV.homeFor({ home: 'board' }, items, 'today'), 'board');
  assert.equal(FV.homeFor({ home: 'people' }, items, 'today'), 'today');
  assert.equal(FV.homeFor({ home: 'me' }, items, 'today'), 'me');
  assert.equal(FV.homeFor({ home: 7 }, items, 'today'), 'today');
});

test('menuHtml: More is a details fold, open with aria-current on the current page, absent when empty; all escaped', () => {
  const m = FV.menuFor('member', { from: 'ux/p.json', sections: ['board'], more: ['threads', 'import'] }, MEMBER);
  const shut = FV.menuHtml(m, { hrefs: HREFS, esc, current: 'board' });
  assert.match(shut, /<a href="#\/board" aria-current="page">T board<\/a>/);
  assert.match(shut, /<details class="nav-more"><summary>More<\/summary><a href="#\/threads">T threads<\/a><a href="#\/import">T import<\/a><\/details>$/);
  const open = FV.menuHtml(m, { hrefs: HREFS, esc, current: 'import' });
  assert.match(open, /<details class="nav-more" open><summary>More<\/summary><a href="#\/threads">T threads<\/a><a href="#\/import" aria-current="page">/);
  assert.doesNotMatch(FV.menuHtml(FV.menuFor('member', { sections: ['board'] }, MEMBER), { hrefs: HREFS, esc }), /details/);
  const hostile = [{ id: 'board', title: '<img src=x onerror=alert(1)>' }, { id: '"><script>', title: 'x' }];
  const h = FV.menuHtml(FV.menuFor('member', { sections: ['board', '"><script>'] }, hostile), { hrefs: HREFS, esc });
  assert.doesNotMatch(h, /<img|<script|"><|onerror="/);
  assert.match(h, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('look and the You line: only listed designs and themes, else the browser\'s own; a hostile why is plain text', () => {
  const lists = { designs: ['day', 'board'], themes: ['auto', 'day', 'board', 'ledger', 'map', 'night'] };
  assert.deepEqual(FV.lookFor({ design: 'board', theme: 'night' }, lists), { design: 'board', theme: 'night' });
  assert.deepEqual(FV.lookFor({ design: 'thread', theme: 'neon' }, lists), { design: null, theme: null });
  assert.deepEqual(FV.lookFor({ design: { toString: () => 'day' }, theme: ['night'] }, lists), { design: null, theme: null });
  assert.deepEqual(FV.lookFor(null, lists), { design: null, theme: null });
  assert.equal(FV.uxLine(null, 'owner', lists), 'Built-in for owners');
  assert.equal(FV.uxLine({ from: 'built-in invitee' }, 'invitee', lists), 'Built-in for invitees');
  assert.equal(FV.uxLine({ from: 'ux/p-0000bbbb.json', design: 'board', theme: 'night', why: 'What is due first.' }, 'member', lists), 'How it looks for you: Board, Night. What is due first.');
  assert.equal(FV.uxLine({ from: 'ux/p-0000bbbb.json', design: 'thread', theme: 'neon' }, 'member', lists), 'How it looks for you: your browser\'s own.');
  const bad = FV.uxLine({ from: 'ux/p-0000bbbb.json', design: 'day', why: '<script>alert(1)</script>\u0007' }, 'member', lists);
  assert.doesNotMatch(esc(bad), /<|>/);
  assert.doesNotMatch(bad, /\u0007/);
  assert.equal(FV.uxLine({ from: 'ux/p-0000bbbb.json', design: 'day', why: 'x'.repeat(201) }, 'member', lists), 'How it looks for you: Day.', 'an over-long why is left out');
});

test('the agent views carry the same menu: myMenu keeps only this site\'s pages, menuDoc adds each route', () => {
  const m = FV.myMenu('member', { from: 'ux/p.json', sections: ['board', 'calendar'], more: ['threads'] }, [...S(['today', 'board', 'threads']), { id: 'calendar', title: 'Calendar' }]);
  assert.deepEqual(FV.menuDoc(m), { items: [{ id: 'board', title: 'T board', route: '#/board' }, { id: 'today', title: 'T today', route: '#/today' }, { id: 'me', title: 'You', route: '#/me' }], more: [{ id: 'threads', title: 'T threads', route: '#/threads' }] });
});

test('walk 16: a member never gets the Hot list; People only under More as "The team", and only with a team to show', () => {
  for (const team of [false, true]) {
    const n = FV.navFor('member', ALL, { team });
    assert.ok(!n.items.concat(n.more).some((x) => x.id === 'hot'), 'no Hot list');
    assert.ok(!n.items.some((x) => x.id === 'people'), 'People not in the main list');
    assert.deepEqual(n.more.map((x) => x.title), team ? ['T import', 'T threads', 'The team'] : ['T import', 'T threads']);
    // Whatever the model's built-in or a file says, the role decides.
    for (const ux of [builtIn('member', ALL), { from: 'ux/p.json', sections: ['people', 'hot', 'board'], more: ['hot', 'people', 'import'] }]) {
      const m = FV.menuFor('member', ux, ALL, { team });
      assert.ok(!m.items.concat(m.more).some((x) => x.id === 'hot'), `menuFor: no Hot list (${ux.from})`);
      assert.ok(!m.items.some((x) => x.id === 'people'), `menuFor: People not in the main list (${ux.from})`);
      assert.equal(m.more.some((x) => x.id === 'people' && x.title === 'The team'), team, `menuFor: The team only with a team (${ux.from})`);
    }
    assert.deepEqual(FV.menuFor('member', builtIn('member', ALL), ALL, { team }), n, 'no file: menuFor gives navFor');
  }
  assert.deepEqual(FV.navFor('owner', ALL, { team: false }).items.map((x) => x.id), ['decisions', 'today', 'board', 'people', 'me'], 'the owner keeps People');
  assert.ok(FV.navFor('power', ALL).items.some((x) => x.id === 'hot') || FV.navFor('power', ALL).more.some((x) => x.id === 'hot'), 'power is unchanged');
});
