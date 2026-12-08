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
    { path: 'crm/leads/beta.json', by: 'note-taker', at: '2026-12-08T21:41:00Z', gone: false, added: false },
    { path: 'crm/new.json', by: '', at: '', gone: false, added: true },
  ]);
  assert.deepEqual(ST.staleFiles({ shown: { a: '{}' }, now: { a: null }, paths: ['a'] })[0].gone, true);
});

test('the line says who, when, that nothing was written and what to do', () => {
  const t = ST.staleText([{ path: 'crm/leads/beta.json', by: 'note-taker', at: '2026-12-08T21:41:00Z', gone: false, added: false }]);
  assert.equal(t, 'Not saved: crm/leads/beta.json was changed by note-taker at 21:41 UTC, since you opened the vault. Nothing of yours was written, so neither version is lost. The page now shows the newer one: look, then make your change again.');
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
  assert.match(body.slice(check, write), /if \(stale\.length\) \{[\s\S]*PENDING = null; route\(\); return;/);
});
