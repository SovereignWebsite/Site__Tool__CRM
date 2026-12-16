// org-task0044 slice 1: the menu from a person's UX (firstvisit.mjs menuFor, homeFor, menuHtml, lookFor, uxLine).
// Made-up data only. By cl-1.crm.admin-dev. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  ? { from: 'built-in owner', sections: crm.UX_BUILT_IN.owner.sections, more: [] }
  : { from: `built-in ${profile}`, sections: usable.map((x) => x.id).filter((id) => !OLD_MORE.includes(id)), more: usable.map((x) => x.id).filter((id) => OLD_MORE.includes(id)) };
// The member built-in as crm-ux-035 had it before walk 16 (hot under More, people in the list): menuFor still gives navFor.
const OLD_MORE = ['import', 'threads', 'hot'];

// With no file the menu is navFor's, with everything else the role may use added under More (org-task0087: keepAll).
const full = (p, usable, opts = {}) => FV.keepAll(p, FV.navFor(p, usable, opts), usable, opts);
test('no file: the menu is navFor\'s, with the rest the role may use under More, for owner, member and invitee', () => {
  for (const usable of [ALL, MEMBER, NO_TODAY]) for (const p of ['owner', 'member', 'invitee']) {
    assert.deepEqual(FV.menuFor(p, builtIn(p, usable), usable), full(p, usable), `${p} on ${usable.length} sections`);
  }
});

// Runs against the model once cl-1.crm.ontologist's change is on dev (UX_THEMES are the app's); skipped before.
const modelLanded = crm.UX_THEMES.includes('day') && crm.UX_DESIGNS.join() === 'day,board';
test('no file: the model\'s uxFor gives navFor\'s menu', { skip: !modelLanded && 'waits for the model change (UX_BUILT_IN as crm-ux-035)' }, () => {
  const j = JSON.stringify;
  for (const sections of [ALL, MEMBER, NO_TODAY]) {
    const v = crm.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', sections: sections.map((x) => ({ id: x.id, title: x.title })) }) });
    const usable = crm.sectionsFor(v.manifest).filter((x) => HREFS[x.id]);
    for (const p of ['owner', 'member', 'invitee']) assert.deepEqual(FV.menuFor(p, crm.uxFor(v, 'p-0000aaaa', { profile: p }), usable), full(p, usable), p);
  }
});

test('the menu rule: Today and You kept, unusable pages skipped, More in file order, nothing twice', () => {
  const ux = { from: 'ux/p-0000aaaa.json', sections: ['board', 'me', 'calendar', 'board', 'people'], more: ['threads', 'nowhere', 'people', 'import', 'threads'] };
  const m = FV.menuFor('member', ux, MEMBER);
  assert.deepEqual(m.items.map((x) => x.id), ['board', 'today', 'me'], 'people and calendar are not usable here; Today added at the end; You last');
  assert.deepEqual(m.more.map((x) => x.id), ['threads', 'import', 'contacts'], 'Contacts, which the file left out, stays reachable under More');
  assert.deepEqual(FV.menuFor('member', { from: 'ux/p-0000aaaa.json', sections: 'board', more: { a: 1 } }, MEMBER).items.map((x) => x.id), ['today', 'me'], 'a broken file still gives Today and You');
  assert.deepEqual(FV.menuFor('member', null, []).items.map((x) => x.id), ['today', 'me'], 'no file: navFor\'s menu, Today first (org-task0085)');
  assert.deepEqual(FV.navFor('member', NO_TODAY).items.map((x) => x.id), ['today', 'board', 'me'], 'Today for members: first when the vault has none');
  assert.deepEqual(FV.menuFor('member', { from: 'built-in member', sections: ['board', 'people'], more: ['hot'] }, NO_TODAY).items.map((x) => x.id), ['today', 'board', 'me'], 'before the model adds it: Today first all the same');
  assert.deepEqual(FV.menuFor('invitee', ux, MEMBER), { items: [], more: [] }, 'no menu for an invitee until a vault is open');
  assert.equal(FV.menuFor('owner', ux, ALL).items[0].title, 'Lead board', 'the owner keeps the menu\'s own names');
  assert.deepEqual(FV.menuFor('owner', { from: 'ux/p.json', sections: ['board'], more: ['hot'] }, S(['today', 'board', 'hot'])).more.map((x) => x.id), ['hot', 'decisions', 'follow-ups', 'contacts', 'people', 'outbox', 'import', 'threads', 'tasks', 'vault', 'admin'], 'an owner keeps Decisions and People, and every other page, under More');
});

test('home: the UX\'s home only if it is in the menu, else the profile\'s default', () => {
  const items = FV.menuFor('member', { from: 'ux/p.json', sections: ['board'] }, MEMBER).items;
  assert.equal(FV.homeFor({ home: 'board' }, items, 'today'), 'board');
  assert.equal(FV.homeFor({ home: 'people' }, items, 'today'), 'today');
  assert.equal(FV.homeFor({ home: 'me' }, items, 'today'), 'me');
  assert.equal(FV.homeFor({ home: 7 }, items, 'today'), 'today');
});

test('menuHtml: More is a dropdown button and a panel, marked when the page is under it, absent when empty; all escaped', () => {
  const m = { items: [{ id: 'board', title: 'T board' }, { id: 'me', title: 'You' }], more: [{ id: 'threads', title: 'T threads' }, { id: 'import', title: 'T import' }] };
  const shut = FV.menuHtml(m, { hrefs: HREFS, esc, current: 'board' });
  const I = (id) => `<svg class="i" aria-hidden="true" focusable="false"><use href="#i-${id}"></use></svg>`;
  assert.ok(shut.includes(`<a href="#/board" aria-current="page">${I('board')}<span class="lbl">T board</span></a>`));
  assert.ok(shut.endsWith(`<div class="nav-more"><button type="button" class="nav-more-btn" aria-expanded="false" aria-controls="nav-more-panel">${I('more')}<span class="lbl">More</span></button><div class="nav-more-panel" id="nav-more-panel" hidden><p class="nav-more-h">More</p><a href="#/threads">${I('threads')}<span class="lbl">T threads</span></a><a href="#/import">${I('import')}<span class="lbl">T import</span></a></div></div>`));
  const here = FV.menuHtml(m, { hrefs: HREFS, esc, current: 'import' });
  assert.match(here, /<div class="nav-more here"><button[^>]*><svg[^>]*><use href="#i-more"><\/use><\/svg><span class="lbl">More<\/span><\/button><div class="nav-more-panel" id="nav-more-panel" hidden><p class="nav-more-h">More<\/p><a href="#\/threads"><svg[^>]*><use href="#i-threads"><\/use><\/svg><span class="lbl">T threads<\/span><\/a><a href="#\/import" aria-current="page">/);
  assert.doesNotMatch(FV.menuHtml({ items: m.items, more: [] }, { hrefs: HREFS, esc }), /nav-more/);
  const hostile = [{ id: 'board', title: '<img src=x onerror=alert(1)>' }, { id: '"><script>', title: 'x' }];
  const h = FV.menuHtml(FV.menuFor('member', { sections: ['board', '"><script>'] }, hostile), { hrefs: HREFS, esc });
  // The icon and the label span are fixed markup (the icon id comes from NAV_ICONS, never the menu); the rest is checked as before.
  assert.doesNotMatch(h.replace(/<svg class="i" aria-hidden="true" focusable="false"><use href="#i-[a-z-]+"><\/use><\/svg>/g, '').replace(/<span class="lbl">/g, ''), /<img|<script|"><|onerror="/);
  assert.match(h, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('menuHtml icons: every menu id has its own icon in the sprite, an unknown id gets the dot, the name stays as text', () => {
  const sprite = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  for (const id of [...Object.keys(FV.MENU_HREFS), 'more', 'dot', 'ask', 'feedback']) assert.match(sprite, new RegExp(`<symbol id="i-${id}"`), `no icon for ${id}`);
  for (const id of Object.keys(FV.MENU_HREFS)) assert.ok(FV.NAV_ICONS.has(id), `${id} not in NAV_ICONS`);
  const h = FV.menuHtml({ items: [{ id: 'board', title: 'Lead board' }, { id: 'odd', title: 'Odd' }], more: [] }, { hrefs: { ...HREFS, odd: '#/odd' }, esc });
  assert.match(h, /<use href="#i-board"><\/use><\/svg><span class="lbl">Lead board<\/span>/);
  assert.match(h, /<use href="#i-dot"><\/use><\/svg><span class="lbl">Odd<\/span>/);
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
    assert.deepEqual(FV.menuFor('member', builtIn('member', ALL), ALL, { team }), FV.keepAll('member', n, ALL, { team }), 'no file: menuFor gives navFor, with the rest under More');
  }
  assert.deepEqual(FV.navFor('owner', ALL, { team: false }).items.map((x) => x.id), ['decisions', 'today', 'board', 'hot', 'follow-ups', 'contacts', 'people', 'outbox', 'me'], 'the owner keeps People (and, for density, the four pages that were under More)');
  assert.ok(FV.navFor('power', ALL).items.some((x) => x.id === 'hot') || FV.navFor('power', ALL).more.some((x) => x.id === 'hot'), 'power is unchanged');
});

// org-task0087 (Dinis Cruz, 2 Dec 2026, via cl-1.crm.design and cl-1.conductor.crm): nothing a role may use ever leaves the
// menu, it can only move under More; the first row holds at most four pages and You. navFor as it was before slice 1
// (crm-ux-035 at 6e0afd9), to compare against: the owner's four, or the vault's sections with import, threads and hot
// under More. The two exceptions are design's: no Hot list for a member, and People for a member only with a team.
const beforeSlice1 = (p, usable) => p === 'invitee' ? [] : p === 'owner' ? ['decisions', 'today', 'board', 'people', 'me'] : [...usable.map((x) => x.id), 'me'];
// A real team vault's manifest shape (made-up titles): its own name for the board, every page the site has, in its order.
const REAL = [{ id: 'today' }, { id: 'board', title: 'Work board' }, { id: 'follow-ups' }, { id: 'people' }, { id: 'hot' }, { id: 'contacts' }, { id: 'outbox' }, { id: 'import' }, { id: 'threads' }, { id: 'decisions' }];
test('nothing a role may use leaves the menu: what was reachable before slice 1 is reachable now, first row at most FIRST_ROW (eight since the icons) and You', () => {
  const j = JSON.stringify;
  for (const sections of [REAL, ALL, MEMBER, NO_TODAY]) for (const team of [false, true]) {
    const v = crm.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', sections }) });
    const usable = crm.sectionsFor(v.manifest).filter((x) => HREFS[x.id]);
    for (const p of ['owner', 'member', 'power', 'invitee']) {
      const m = FV.menuFor(p, crm.uxFor(v, 'p-0000aaaa', { profile: p }), usable, { team });
      const now = new Set([...m.items, ...m.more].map((x) => x.id));
      const lost = beforeSlice1(p, usable).filter((id) => !now.has(id) && !(p === 'member' && (id === 'hot' || (id === 'people' && !team))));
      assert.deepEqual(lost, [], `${p}, team ${team}, on ${sections.length} sections: lost ${lost.join(', ')}`);
      for (const id of FV.mayUse(p, usable, { team })) assert.ok(now.has(id), `${p}: ${id} may be used but is not in the menu`);
      assert.ok(m.items.filter((x) => x.id !== 'me').length <= FV.FIRST_ROW, `${p}: first row has ${m.items.length}`);
      assert.equal(new Set([...m.items, ...m.more].map((x) => x.id)).size, m.items.length + m.more.length, `${p}: a page twice`);
    }
  }
  // The real vault shape, by profile (made-up names): the board keeps the vault's own name for a member.
  const v = crm.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', sections: REAL }) });
  const usable = crm.sectionsFor(v.manifest).filter((x) => HREFS[x.id]);
  const row = (p) => FV.menuFor(p, crm.uxFor(v, 'p-0000aaaa', { profile: p }), usable).items.map((x) => x.title).join(', ');
  assert.equal(row('owner'), 'Decisions, Today, Lead board, Hot list, Follow-ups, Contacts, People, Outbox, You');
  assert.equal(row('member'), 'Today, Work board, Follow-ups, Contacts, Outbox, Decisions, You', 'with icons the first row holds eight (density, 8 Dec 2026)');
  // A file cannot take a page away either: what it leaves out goes under More.
  const f = FV.menuFor('member', { from: 'ux/p.json', sections: ['board'] }, usable);
  assert.deepEqual(f.items.map((x) => x.id), ['board', 'today', 'me']);
  assert.ok(['follow-ups', 'contacts', 'outbox', 'import', 'threads', 'decisions'].every((id) => f.more.some((x) => x.id === id)));
});

// org-task0087 (0): the real CRM team vault's manifest shape as the conductor gave it (no values): sections today, board,
// people, follow-ups, inbox, files; no trust_root, no owner_fp. A browser that is not its maker reads it as "power", and
// nothing is hidden: the vault's own pages first, then every other page this site has under More.
test('a real team vault with no recorded owner reads as power, and its menu hides nothing', () => {
  const j = JSON.stringify;
  const manifest = { schema: 'crm.vault/1', synthetic: false, name: 'Team vault (made up)', owner: 'Owner A (made up)', created_at: '2026-11-20T10:00:00Z', created_by: 'p-0000aaaa', about: 'Made up.', confidential: false,
    sections: [{ id: 'today' }, { id: 'board', title: 'Work board' }, { id: 'people' }, { id: 'follow-ups' }, { id: 'inbox' }, { id: 'files' }] };
  const p = FV.profileFor({ mode: 'vault', manifest, vaultRole: 'team', fp: 'sha256:0123456789abcdef' });
  assert.equal(p, 'power');
  const v = crm.readVault({ 'manifest.json': j(manifest) });
  const m = FV.myMenu(p, crm.uxFor(v, null, { profile: p }), crm.sectionsFor(v.manifest), { team: true });
  assert.deepEqual(m.items.map((x) => x.title), ['Today', 'Work board', 'People', 'Follow-ups', 'You']);
  assert.deepEqual(m.more.map((x) => x.title), ['Decisions', 'Hot list', 'Contacts', 'Outbox', 'Import', 'Unlinked threads', 'Tasks board', 'Vault', 'Admin']); // F16 Tasks board, F15 Vault, F1(a) Admin, under More
  assert.equal(FV.uxLine(null, p), 'Built-in for power users');
  // Made in this browser, or its key is the trust root: owner.
  assert.equal(FV.profileFor({ mode: 'vault', manifest, vaultRole: 'team', owns: 'created' }), 'owner');
});

test('E: the owner\'s More ends with Email, Sovereign Mail\'s own site in a new tab, without opener or referrer; off by default', () => {
  const m = { items: [{ id: 'today', title: 'Today' }], more: [{ id: 'import', title: 'Import' }] };
  const on = FV.menuHtml(m, { hrefs: HREFS, esc, email: true }), off = FV.menuHtml(m, { hrefs: HREFS, esc });
  assert.ok(on.includes('<a href="https://gmail.google.tool.sovereignweb.site/app/mailbox/" target="_blank" rel="noopener noreferrer" class="nav-out">'));
  assert.ok(on.indexOf('Email (Inbox, Drafts, Received)') > on.indexOf('Import'), 'after the pages, inside More');
  assert.ok(!off.includes('gmail.google.tool'));
});
