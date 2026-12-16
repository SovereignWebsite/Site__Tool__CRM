// C1: this browser's sealed copy of a vault (crm/site/vault-cache.mjs) and readWithCopy (crm/site/vault.js).
// By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../site/vault-cache.mjs';
import { readWithCopy } from '../site/vault.js';

const memStore = () => {
  const m = new Map();
  return { m, get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async (k) => { m.delete(k); }, keys: async () => [...m.keys()] };
};
const FILES = { 'manifest.json': '{"schema":"crm.vault/1"}', 'crm/people/ada.json': '{"name":"Ada"}' };
const T = { keyTag: 'k1', idTag: 'i1' };
const BLOBS = { 'manifest.json': 'obj-cas-imm-aaaaaaaaaaaa', 'crm/people/ada.json': 'obj-cas-imm-bbbbbbbbbbbb' };

test('the device key is AES-GCM, made once, and never extractable', async () => {
  const s = memStore();
  const k = await C.deviceKey(s);
  assert.equal(k.extractable, false);
  assert.equal(k.algorithm.name, 'AES-GCM');
  assert.equal(k.algorithm.length, 256);
  await assert.rejects(crypto.subtle.exportKey('raw', k));
  assert.equal(await C.deviceKey(s), k, 'the same key on the next call');
});

test('a copy round-trips, and holds no file text in the clear', async () => {
  const s = memStore();
  assert.equal(await C.save(s, { vaultId: 'v1', head: 'obj-cas-imm-head00000001', files: FILES, blobs: BLOBS, ...T }), true);
  const rec = s.m.get('vault:v1');
  assert.ok(!Buffer.from(rec.sealed).toString('latin1').includes('Ada'));
  assert.ok(!JSON.stringify(rec).includes('Ada'));
  const got = await C.load(s, 'v1', T);
  assert.deepEqual(got.files, FILES);
  assert.deepEqual(got.blobs, BLOBS);
  assert.equal(got.head, 'obj-cas-imm-head00000001');
});

test('a copy moved to another head or vault, or changed, does not open and is removed', async () => {
  for (const spoil of [(r) => { r.head = 'obj-cas-imm-other'; }, (r) => { r.sealed[3] ^= 1; }, (r) => { r.iv[0] ^= 1; }]) {
    const s = memStore();
    await C.save(s, { vaultId: 'v1', head: 'h1', files: FILES, blobs: BLOBS, ...T });
    spoil(s.m.get('vault:v1'));
    assert.equal(await C.load(s, 'v1', T), null);
    assert.equal(s.m.has('vault:v1'), false);
  }
  const s = memStore();
  await C.save(s, { vaultId: 'v1', head: 'h1', files: FILES, blobs: BLOBS, ...T });
  s.m.set('vault:v2', { ...s.m.get('vault:v1'), vaultId: 'v2' }); // another vault's copy under this name
  assert.equal(await C.load(s, 'v2', T), null);
  s.m.delete('device-key'); // a lost device key: no copy opens
  assert.equal(await C.load(s, 'v1', T), null);
});

test('too large is not kept; clear forgets one vault or all, keeping the device key', async () => {
  const s = memStore();
  await C.save(s, { vaultId: 'v1', head: 'h1', files: FILES, blobs: BLOBS, ...T });
  assert.equal(await C.save(s, { vaultId: 'v1', head: 'h2', files: { big: 'x'.repeat(C.MAX_BYTES) }, blobs: {}, ...T }), false);
  assert.equal(s.m.has('vault:v1'), false);
  await C.save(s, { vaultId: 'v1', head: 'h1', files: FILES, blobs: BLOBS, ...T });
  await C.save(s, { vaultId: 'v2', head: 'h1', files: FILES, blobs: BLOBS, ...T });
  await C.clear(s, 'v1');
  assert.deepEqual((await s.keys()).sort(), ['device-key', 'vault:v2']);
  await C.clear(s);
  assert.deepEqual(await s.keys(), ['device-key']);
});

test('whyNoCopy: only a remembered, non-confidential, non-demo vault', () => {
  assert.equal(C.whyNoCopy({ remembered: true, manifest: {} }), null);
  assert.match(C.whyNoCopy({ remembered: false }), /does not remember/);
  assert.match(C.whyNoCopy({ remembered: true, demo: true }), /demo/);
  assert.match(C.whyNoCopy({ remembered: true, manifest: { confidential: true } }), /confidential/);
  assert.match(C.readLine('copy', '2026-12-16T00:30:00Z'), /^Opened from this browser's copy, checked against the vault at 00:30 UTC\.$/);
  assert.equal(C.readLine('full'), '');
});

// A stand-in vault: one folder level, files with blob ids; counts the file reads.
function fakeVault(head, files) {
  const reads = [];
  const children = Object.fromEntries(Object.entries(files).map(([n, f]) => [n, { type: 'file', blob_id: f.blob, size: 10 }]));
  const root = { type: 'folder', children };
  return {
    reads, _headCommitId: head,
    needsLoading: () => false, loadSubTreeOnDemand: async () => {},
    _findNode: (p) => (p === '/' ? root : null),
    listFolder: (p) => (p === '/' ? Object.entries(children).map(([name, c]) => ({ name, type: c.type })) : []),
    getFile: async (folder, name) => { reads.push(name); return files[name].text; },
  };
}

test('readWithCopy: same head reads nothing; a moved head reads only changed and new files; removed ones go', async () => {
  const s = memStore();
  const v1 = fakeVault('h1', { 'a.json': { blob: 'b-a1', text: 'A1' }, 'b.json': { blob: 'b-b1', text: 'B1' }, 'c.md': { blob: 'b-c1', text: 'C1' } });
  const first = await readWithCopy(v1, 'v', { store: s });
  assert.equal(first.how, 'full');
  assert.deepEqual(v1.reads.sort(), ['a.json', 'b.json', 'c.md']);
  await C.save(s, { vaultId: 'v', head: first.head, files: first.files, blobs: first.blobs, ...T });

  const again = fakeVault('h1', { 'a.json': { blob: 'b-a1', text: 'A1' }, 'b.json': { blob: 'b-b1', text: 'B1' }, 'c.md': { blob: 'b-c1', text: 'C1' } });
  const hit = await readWithCopy(again, 'v', { store: s, tags: T });
  assert.equal(hit.how, 'copy');
  assert.deepEqual(again.reads, []);
  assert.deepEqual(hit.files, first.files);

  const moved = fakeVault('h2', { 'a.json': { blob: 'b-a2', text: 'A2' }, 'b.json': { blob: 'b-b1', text: 'B1' }, 'd.json': { blob: 'b-d1', text: 'D1' } });
  const ch = await readWithCopy(moved, 'v', { store: s, tags: T });
  assert.equal(ch.how, 'changes');
  assert.deepEqual(moved.reads.sort(), ['a.json', 'd.json']);
  assert.deepEqual(ch.files, { 'a.json': 'A2', 'b.json': 'B1', 'd.json': 'D1' });
  assert.deepEqual(ch.blobs, { 'a.json': 'b-a2', 'b.json': 'b-b1', 'd.json': 'b-d1' });

  const none = fakeVault('h2', { 'a.json': { blob: 'b-a2', text: 'A2' } });
  const full = await readWithCopy(none, 'v', { store: null });
  assert.equal(full.how, 'full');
  assert.deepEqual(none.reads, ['a.json']);
});

test('C1a: a copy opens only with the same key, the same identity, and within 30 days of its last use', async () => {
  const s = memStore();
  await C.save(s, { vaultId: 'v1', head: 'h1', files: FILES, blobs: BLOBS, ...T });
  assert.equal(await C.load(s, 'v1', { keyTag: 'k2', idTag: 'i1' }), null, 'another key (moved or rotated)');
  await C.save(s, { vaultId: 'v1', head: 'h1', files: FILES, blobs: BLOBS, ...T });
  assert.equal(await C.load(s, 'v1', { keyTag: 'k1', idTag: 'i2' }), null, 'another identity');
  assert.equal(await C.save(s, { vaultId: 'v1', head: 'h1', files: FILES, blobs: BLOBS }), false, 'no tags: never kept');
  const t0 = Date.parse('2026-12-16T00:00:00Z'), day = 24 * 3600 * 1000;
  await C.save(s, { vaultId: 'v1', head: 'h1', files: FILES, blobs: BLOBS, ...T }, { now: () => new Date(t0) });
  assert.ok(await C.load(s, 'v1', { ...T, now: () => new Date(t0 + 20 * day) }), 'used on day 20');
  assert.ok(await C.load(s, 'v1', { ...T, now: () => new Date(t0 + 45 * day) }), 'day 45 is 25 days after the last use');
  assert.equal(await C.load(s, 'v1', { ...T, now: () => new Date(t0 + 76 * day) }), null, '31 days idle: removed');
  assert.equal(s.m.has('vault:v1'), false);
  assert.equal(await C.tagOf('a'), await C.tagOf('a'));
  assert.notEqual(await C.tagOf('a'), await C.tagOf('b'));
  assert.match(await C.tagOf('sgit_private_vault_x:y'), /^[0-9a-f]{16}$/);
});

test('C1a: the off switch, and "Read again" (fresh) ignores the copy', async () => {
  const ls = new Map(), L = { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v), removeItem: (k) => ls.delete(k) };
  assert.equal(C.isOff(L), false);
  C.setOff(L, true); assert.equal(C.isOff(L), true);
  assert.match(C.whyNoCopy({ remembered: true, off: true }), /keep no copy/);
  C.setOff(L, false); assert.equal(C.isOff(L), false);
  const s = memStore();
  const v = fakeVault('h1', { 'a.json': { blob: 'b-a1', text: 'A1' } });
  await C.save(s, { vaultId: 'v', head: 'h1', files: { 'a.json': 'A1' }, blobs: { 'a.json': 'b-a1' }, ...T });
  const r = await readWithCopy(v, 'v', { store: s, tags: T, fresh: true });
  assert.equal(r.how, 'full');
  assert.deepEqual(v.reads, ['a.json']);
});

test('C1a rule 5: what a copy gives the page is exactly what a full read gives', async () => {
  const s = memStore(), spec = { 'a.json': { blob: 'b1', text: '{"x":1}' }, 'b.md': { blob: 'b2', text: '# b' } };
  const full = await readWithCopy(fakeVault('h1', spec), 'v', { store: s, tags: T });
  await C.save(s, { vaultId: 'v', head: 'h1', files: full.files, blobs: full.blobs, ...T });
  const hit = await readWithCopy(fakeVault('h1', spec), 'v', { store: s, tags: T });
  assert.equal(hit.how, 'copy');
  assert.equal(JSON.stringify(hit.files), JSON.stringify(full.files));
});
