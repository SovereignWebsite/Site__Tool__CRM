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
