// No silent overwrite (R17 S4): the page checks the vault before a write and stops when a file it would replace changed.
// Synthetic records only. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as ST from '../site/stale.mjs';

const lead = (o) => JSON.stringify({ schema: 'crm.lead/1', org: 'acme', stage: 'talking', ...o }, null, 2) + '\n';

test('who and when come from the record when it says', () => {
  assert.deepEqual(ST.whoWhen(lead({ owner: 'x', updated_at: '2026-12-08T21:40:00Z', updated_by: 'note-taker' })), { by: 'note-taker', at: '2026-12-08T21:40:00Z' });
  assert.deepEqual(ST.whoWhen(JSON.stringify({ by: 'agent-a', at: '2026-12-08T09:05:00Z' })), { by: 'agent-a', at: '2026-12-08T09:05:00Z' });
  assert.deepEqual(ST.whoWhen('not json'), { by: '', at: '' });
});

test('only files whose vault text moved on are stale; line endings and a final newline do not count', () => {
  const shown = { 'crm/leads/acme.json': lead({}), 'crm/leads/beta.json': lead({ org: 'beta' }) };
  const now = { 'crm/leads/acme.json': lead({}).replace(/\n/g, '\r\n').trimEnd(), 'crm/leads/beta.json': lead({ org: 'beta', stage: 'won', by: 'note-taker', at: '2026-12-08T21:41:00Z' }), 'crm/new.json': '{}' };
  const s = ST.staleFiles({ shown, now, paths: ['crm/leads/acme.json', 'crm/leads/beta.json', 'crm/new.json', 'crm/unread.json'] });
  assert.deepEqual(s, [
    { path: 'crm/leads/beta.json', by: 'note-taker', at: '2026-12-08T21:41:00Z', gone: false, added: false, text: now['crm/leads/beta.json'] },
    { path: 'crm/new.json', by: '', at: '', gone: false, added: true, text: '{}' },
  ]);
  assert.deepEqual(ST.staleFiles({ shown: { a: '{}' }, now: { a: null }, paths: ['a'] })[0].gone, true);
});

test('plain names, in ux gen 3\'s words', () => {
  const names = { person: (id) => ({ p1: 'Ana Example' })[id], org: (id) => ({ acme: 'Acme Example Ltd' })[id] };
  assert.equal(ST.thingName('people/p1.json', '{}', names), "Ana Example's record");
  assert.equal(ST.thingName('people/p1/person.json', '{"name":"Ana E."}', names), "Ana E.'s record");
  assert.equal(ST.thingName('orgs/acme/org.json', null, names), "Acme Example Ltd's record");
  assert.equal(ST.thingName('crm/leads/acme.json', '{}', names), "Acme Example Ltd's record");
  assert.equal(ST.thingName('crm/decisions/acme.json', '{"title":"Send the proposal?"}', names), 'the decision "Send the proposal?"');
  assert.equal(ST.thingName('crm/actions/a1.json', '{"org":"acme"}', names), "Acme Example Ltd's log");
  assert.equal(ST.thingName('crm/links/t1.json', '{}', names), 'a file in the vault (crm/links/t1.json)');
  assert.equal(ST.thingName('orgs/zeta.json', null, {}), "zeta's record", 'no name known: the id');
});

test('the line says what, who, when, that nothing was written over it, and that his text is kept', () => {
  const names = { org: () => 'Acme Example Ltd' };
  const t = ST.staleText([{ path: 'crm/leads/acme.json', by: 'note-taker', at: '2026-12-08T21:41:00Z', gone: false, added: false, text: '{}' }], { names });
  assert.equal(t, "Not saved: Acme Example Ltd's record was changed by note-taker at 21:41 UTC, after you opened it. Nothing was written over it. The page now shows the newer version, and your text is kept below: check it, then save again.");
  const two = ST.staleText([{ path: 'crm/leads/acme.json', by: '', at: '', gone: false, added: false, text: '{}' }, { path: 'crm/decisions/d.json', by: '', at: '', gone: true, added: false, text: null }], { shown: { 'crm/decisions/d.json': '{"title":"Go?"}' }, names });
  assert.equal(two, "Not saved: Acme Example Ltd's record was changed; the decision \"Go?\" was removed, after you opened them. Nothing was written over them. The page now shows the newer version, and your text is kept below: check it, then save again.");
  assert.equal(ST.staleText([]), '');
});

test('freshen reads only when the vault moved on, after a fast-forward', async () => {
  const { freshen } = await import('../site/vault.js');
  const calls = [];
  const mk = (behind) => ({ writable: true, getBehindCount: async () => { calls.push('behind'); return behind; }, pull: async () => { calls.push('pull'); return true; },
    needsLoading: () => false, listFolder: () => [{ name: 'acme.json', type: 'file' }], getFile: async () => { calls.push('read'); return new TextEncoder().encode('{"v":2}'); } });
  assert.deepEqual(await freshen(mk(0), ['crm/leads/acme.json']), { behind: 0, now: null }); assert.deepEqual(calls, ['behind']);
  calls.length = 0;
  assert.deepEqual(await freshen(mk(2), ['crm/leads/acme.json']), { behind: 2, now: { 'crm/leads/acme.json': '{"v":2}' } }); assert.deepEqual(calls, ['behind', 'pull', 'read']);
  assert.deepEqual(await freshen({ writable: false }, ['x']), { behind: 0, now: null });
});

test('the write checks the vault first and stops on a stale file (reads the code)', async () => {
  const app = await readFile(new URL('../site/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('async function doPending'), app.indexOf('async function doPending') + 3000);
  const check = body.indexOf('freshen(CRMV'), write = body.indexOf('writeFiles(CRMV');
  assert.ok(check > 0 && write > check, 'freshen comes before writeFiles');
  assert.match(body.slice(check, write), /if \(stale\.length\) \{[\s\S]*PENDING\.focus = true; route\(\); return;/);
  assert.doesNotMatch(body.slice(check, write), /PENDING = null/, 'his change is kept');
});

test('R32: freshen gives pull the token, clears it after, and throws rather than read a failure as nothing changed', async () => {
  const { freshen } = await import('../site/vault.js');
  const seen = [];
  const mk = (pullOk) => { const v = { writable: true, _sgSend: { token: '' }, getBehindCount: async () => 1,
    pull: async () => { seen.push(v._sgSend.token); if (!pullOk) throw new Error('401'); return true; },
    needsLoading: () => false, listFolder: () => [], getFile: async () => null }; return v; };
  const ok = mk(true); await freshen(ok, ['a'], 'made-up-token'); assert.deepEqual(seen, ['made-up-token']); assert.equal(ok._sgSend.token, '');
  const bad = mk(false); await assert.rejects(freshen(bad, ['a'], 'made-up-token'), /401/); assert.equal(bad._sgSend.token, '');
  await assert.rejects(freshen({ writable: true, getBehindCount: async () => { throw new Error('offline'); } }, ['a'], 't'), /offline/);
  assert.equal(ST.checkFailedText(new Error('401')), 'Not saved: the vault could not be checked for newer changes (the vault refused this key, 401). Nothing was written; your change is kept here, so you can try again.');
  assert.equal(ST.plainReason(new TypeError('Failed to fetch')), 'no answer from the vault');
  assert.equal(ST.plainReason(new Error('conflicts: x')), 'conflicts: x');
});

test('R32: the page stops the write when the check fails (reads the code)', async () => {
  const app = await readFile(new URL('../site/app.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('async function doPending'), app.indexOf('async function doPending') + 3500);
  const failure = body.match(/try \{ fresh = await freshen\(CRMV, paths, token\); \} catch \(e\) \{([^}]*)\}/)?.[1] || '';
  assert.match(failure, /if \(p !== PENDING \|\| p.restartCall \|\| !\$\('#w-go'\)\) return;/);
  assert.match(failure, /\$\('#w-go'\)\.disabled = false; return st\(STALE\.checkFailedText\(e\), true\);/);
  assert.doesNotMatch(body, /freshen\([^)]*\)\.catch\(/, 'no failure is read as nothing changed');
});
