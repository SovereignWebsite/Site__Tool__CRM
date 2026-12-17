// Tests for the agent map (crm/admin/map.mjs, org-task0008). cl-1.crm.admin-dev, 1 Dec 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { declaredWiring, nameCheck, cleanup } from '../admin/map.mjs';

test('wiring is read from each shape agent files use', () => {
  assert.deepEqual(declaredWiring({ repos: [{ repo: 'AgentiCCells/AgentiCCells__Cell__Email', branch: 'work/crm.llm', access: 'push' }, { repo: 'SovereignWebsite/Site__Tool__CRM', branch: 'dev', access: 'read (public clone)' }] }),
    [{ repo: 'AgentiCCells/AgentiCCells__Cell__Email', branch: 'work/crm.llm', access: 'push' }, { repo: 'SovereignWebsite/Site__Tool__CRM', branch: 'dev', access: 'read' }]);
  const c = declaredWiring({ repositories: { home: 'SovereignWebsite/Site__Agent__CRM (dev); I change only this folder', read_only: 'SovereignWebsite/Site__Tool__CRM dev at c106016 (public clone, never changed)' } });
  assert.deepEqual(c.map((e) => `${e.repo}@${e.branch}:${e.access}`), ['SovereignWebsite/Site__Agent__CRM@dev:push', 'SovereignWebsite/Site__Tool__CRM@dev:read']);
  assert.deepEqual(declaredWiring({ branch: 'AgentiCCells__Cell__Email work/crm.vault-app' }), [{ repo: 'AgentiCCells/AgentiCCells__Cell__Email', branch: 'work/crm.vault-app', access: 'push' }]);
  assert.deepEqual(declaredWiring({ repositories: { home: 'SovereignWebsite/Site__Agent__Conductor (this area)', work: ['SovereignWebsite/Site__Agent__Conductor branch dev'] } }).length, 1);
});

test('name check compares the name with the role and the account', () => {
  assert.equal(nameCheck('cl-1.crm.llm@SovereignWebsite.dinis', 'LLM in the browser', 'A (cl-1)').ok, true);
  assert.match(nameCheck('c.crm.studio@SovereignWebsite.dinis', 'videos', 'A (cl-1)').notes[0], /account C/);
  assert.match(nameCheck('cl-1.crm.design@SovereignWebsite.dinis', 'onboards members', 'A (cl-1)').notes[0], /does not match its role/);
});

test('cleanup lists mismatches, archive candidates and gaps', () => {
  const now = Date.parse('2026-12-01T13:00:00Z');
  const base = { key: { signing_fingerprint: 'sha256:x' }, has_session: true, pushed: [], name_check: { ok: true, notes: [] } };
  const items = cleanup([
    { ...base, name: 'cl-1.crm.x@P.dinis', state: 'standing by', last_activity: '2026-12-01T10:00Z', source: 'AgentiCCells__Cell__Email work/crm.x crm/team/x/agent.json', wired: [{ repo: 'AgentiCCells/AgentiCCells__Cell__Email', branch: 'work/crm.x', access: 'push' }] },
    { ...base, name: 'c.crm.y@P.dinis', state: 'working', last_activity: '2026-11-20T10:00Z', source: 'Site__Agent__CRM', wired: [], has_session: false, pushed: ['Site__Tool__CRM@dev'] },
  ], { now });
  const titles = items.map((i) => i.title);
  assert.ok(titles.some((t) => /wired to the Email Cell/.test(t)));
  assert.ok(titles.some((t) => /standing by/.test(t)));
  assert.ok(titles.some((t) => /more than 5 days/.test(t)));
  assert.ok(titles.some((t) => /Missing from crm\/team/.test(t)));
  assert.ok(titles.some((t) => /does not list/.test(t)));
  assert.ok(titles.some((t) => /No session/.test(t)));
});

test('archived sessions are listed once and left out of the other lists', () => {
  const now = Date.parse('2026-12-01T13:00:00Z');
  const a = { name: 'crm.dev.a@A.dinis', state: 'handing over', last_activity: '2026-11-25T18:50Z', source: 'x', wired: [], pushed: [], has_session: true, key: null, name_check: { ok: true, notes: [] }, session_status: 'archived' };
  const b = { ...a, name: 'cl-1.crm.llm@P.dinis', state: 'standing by', last_activity: '2026-12-01T12:00Z', source: 'crm/team/x', session_status: 'waiting for an answer in its own session', key: { signing_fingerprint: 's' }, wired: [{ repo: 'SovereignWebsite/Site__Tool__CRM', branch: 'dev', access: 'push' }] };
  const items = cleanup([a, b], { now });
  const by = Object.fromEntries(items.map((i) => [i.title, i.agents]));
  assert.deepEqual(by['Sessions already archived'], ['crm.dev.a@A.dinis']);
  assert.deepEqual(by['Waiting for an answer in their own session'], ['cl-1.crm.llm@P.dinis']);
  assert.ok(!JSON.stringify(items.filter((i) => i.kind !== 'archived')).includes('crm.dev.a'));
});

test('an agent with a crm/team file is not missing, whichever source wins', () => {
  const now = Date.parse('2026-12-01T13:00:00Z');
  const a = { name: 'cl-1.conductor.crm@P.dinis', state: 'active', last_activity: '2026-12-01T12:00Z', source: 'Site__Agent__Conductor area', in_crm_team: true, wired: [{ repo: 'SovereignWebsite/Site__Tool__CRM', branch: 'dev', access: 'push' }], pushed: [], has_session: true, key: { signing_fingerprint: 's' }, name_check: { ok: true, notes: [] } };
  assert.ok(!cleanup([a], { now }).some((i) => /Missing from crm\/team/.test(i.title)));
});

// M1, the search-first map (cl-2.crm.dev gen 3, 17 Dec 2026): the find text, matching, and the page's shape.
import { mapFindText, mapMatches, MAP_JS } from '../admin/map.mjs';
import { renderPages } from '../admin/pages.mjs';
test('M1: an agent is found by name, account, role, state and every repository it names', () => {
  const a = { name: 'cl-2.crm.dev@dinis', account: 'cl-2', role: 'The CRM code agent', state: 'active', wired: [{ repo: 'SovereignWebsite/Site__Agent__CRM' }], pushed: ['Site__Tool__CRM@dev'], session_started_with: ['SovereignWebsite/Site__Agent__Conductor'] };
  const t = mapFindText(a);
  for (const q of ['cl-2', 'CRM code', 'site__agent__crm', 'site__tool__crm', 'conductor', 'ACTIVE', 'cl-2 tool']) assert.ok(mapMatches(t, q), q);
  for (const q of ['cl-8', 'site__tool__gmail', 'cl-2 gmail']) assert.ok(!mapMatches(t, q), q);
  assert.ok(mapMatches(t, '  '), 'an empty query matches all');
  assert.equal(mapFindText({}), '');
});
test('M1: the map page leads with a find box, one folded card per agent, repository filter links, cleanup folded last', () => {
  const agent = (n, repo) => ({ name: `${n}@dinis`, account: 'cl-2', role: 'Made-up role', state: 'active', last_activity: '2026-12-16T10:00:00Z', wired: [{ repo: `SovereignWebsite/${repo}`, branch: 'dev', access: 'push' }], pushed: [], name_check: { ok: true, notes: [] }, source: 'x', has_session: false });
  const files = renderPages({ team: { agents: [agent('a.one', 'Site__Made__One'), agent('b.<two>', 'Site__Made__Two')], read: '2026-12-16T10:00:00Z' }, repos: { repos: [], vaults: [], active_days: 7 }, decisions: { decisions: [] }, map: { read: '2026-12-16T10:00:00Z', idle_days: 2, old_days: 5, cleanup: [{ kind: 'old', title: 'Made-up', agents: ['a.one'], why: 'made up' }] }, at: '2026-12-16T10:00:00Z' });
  const html = files['admin/map/index.html'];
  assert.equal(files['admin/map.js'], MAP_JS);
  assert.match(html, /<script defer src="\/admin\/map\.js"><\/script>/);
  assert.match(html, /<form id="map-find"[^>]* hidden>/, 'the find box shows only with the script');
  assert.equal((html.match(/<li class="card map-agent"/g) || []).length, 2);
  assert.ok(html.indexOf('id="map-find"') < html.indexOf('map-agent') && html.indexOf('map-agent') < html.indexOf('class="map-cleanup"'), 'find, agents, then cleanup');
  assert.match(html, /<a class="map-q" href="#q=Site__Made__One"/);
  assert.doesNotMatch(html, /b\.<two>/, 'names escaped');
  assert.match(html, /<details class="map-cleanup"><summary><h2 id="cleanup">Cleanup list: 1<\/h2>/);
  assert.doesNotMatch(MAP_JS, /innerHTML|fetch\(|localStorage|sessionStorage|XMLHttpRequest/, 'no HTML writes, network or storage');
});
