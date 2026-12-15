// Whether a write went through (writeresult.mjs). Made-up paths and text. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as WR from '../site/writeresult.mjs';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

test('what reads back as written is no mismatch; a change or a missing file is', () => {
  const files = [{ path: 'crm/a.json', text: '{"a":1}' }, { path: 'crm/b.json', text: null }];
  assert.deepEqual(WR.mismatches(files, { 'crm/a.json': '{"a":1}', 'crm/b.json': null }), []);
  assert.deepEqual(WR.mismatches(files, { 'crm/a.json': '{"a":2}', 'crm/b.json': null }), ['crm/a.json']);
  assert.deepEqual(WR.mismatches(files, { 'crm/b.json': 'still here' }), ['crm/a.json', 'crm/b.json']);
});

test('saved: the time, in UTC', () => {
  assert.deepEqual(WR.writeResult({ ok: true, at: '2026-12-08T02:31:09Z' }), { ok: true, text: 'Saved to the vault at 02:31 UTC.' });
});

test('not saved: the reason, and that nothing was written', () => {
  assert.equal(WR.writeResult({ ok: false, error: new Error('the vault service said 401.') }).text, 'Not saved: the vault service said 401. Nothing was written.');
});

test('saved but not reading back: says which files', () => {
  const r = WR.writeResult({ ok: true, at: new Date('2026-12-08T02:31:00Z'), wrong: ['crm/a.json'] });
  assert.equal(r.ok, false);
  assert.match(r.text, /^Saved at 02:31 UTC, but one file did not read back as written \(crm\/a\.json\)/);
});

test('the line is escaped and announced', () => {
  const h = WR.resultHtml(WR.writeResult({ ok: false, error: '<b>x</b>' }), esc);
  assert.match(h, /role="status"/);
  assert.match(h, /class="warn"/);
  assert.ok(!h.includes('<b>'));
  assert.equal(WR.resultHtml(null, esc), '');
});

// PR #4 review (crm.workflow, 15 Dec 2026): a read that fails is unknown, never "removed".
test('a read-back that could not read a path is unknown, never a removal; a whole read-back that threw leaves every path unknown', () => {
  const files = [{ path: 'crm/a.json', text: '{"a":1}' }, { path: 'crm/b.json', text: null }];
  assert.deepEqual(WR.sortBack(files, { 'crm/a.json': '{"a":1}', 'crm/b.json': WR.UNREAD }), { confirmed: ['crm/a.json'], unknown: ['crm/b.json'], differs: [] });
  assert.deepEqual(WR.sortBack(files, {}), { confirmed: [], unknown: ['crm/a.json', 'crm/b.json'], differs: [] }, 'readBack(...).catch(() => ({})): nothing passes');
  assert.deepEqual(WR.sortBack(files, { 'crm/a.json': '{"a":2}', 'crm/b.json': null }), { confirmed: ['crm/b.json'], unknown: [], differs: ['crm/a.json'] });
  assert.deepEqual(WR.mismatches(files, {}), ['crm/a.json', 'crm/b.json'], 'the old helper says the same');
  assert.deepEqual(WR.mismatches(files, { 'crm/b.json': undefined, 'crm/a.json': '{"a":1}' }), ['crm/b.json'], 'undefined is unknown too');
  const r = WR.writeResult({ ok: true, at: '2026-12-15T16:00:00Z', unknown: ['crm/b.json'] });
  assert.equal(r.ok, false); assert.match(r.text, /^Written at 16:00 UTC, but one file could not be read back to confirm \(crm\/b\.json\): it is marked unconfirmed\. Check again\.$/);
});

test('vault.js readBack marks a path it could not read as unknown, and freshen stops on it', async () => {
  const { readBack, freshen } = await import('../site/vault.js');
  const vault = { writable: true, needsLoading: () => false, listFolder: (f) => (f === '/crm' ? [{ name: 'a.json', type: 'file' }, { name: 'b.json', type: 'file' }] : []),
    getFile: async (folder, name) => { if (name === 'b.json') throw new Error('network'); return new TextEncoder().encode('{"a":1}'); },
    getBehindCount: async () => 1, pull: async () => {} };
  const back = await readBack(vault, [{ path: 'crm/a.json' }, { path: 'crm/b.json' }, { path: 'crm/c.json' }]);
  assert.equal(back['crm/a.json'], '{"a":1}'); assert.equal(back['crm/b.json'], WR.UNREAD); assert.equal(back['crm/c.json'], null, 'not listed: truly not there');
  await assert.rejects(freshen(vault, ['crm/a.json', 'crm/b.json']), /could not be read back for crm\/b\.json/);
});
