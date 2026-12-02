// org-task0088: owner_fp and access on the manifest, crm/holders.json (crm.holders/1), and a key's kind (cl-1.crm.ontologist,
// 2 Dec 2026, on cl-1.crm.design's request agreed with cl-1.crm.vault-app). Made-up people only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const fp = (n) => 'sha256:' + String(n).repeat(16).slice(0, 16);
const ME = fp('a'), ANA = fp('b'), BOT = fp('c'), AT = '2026-12-02T12:50:00Z';
const vault = (manifest = {}, extra = {}) => {
  const files = { 'manifest.json': JSON.stringify({ schema: 'crm.vault/1', owner: 'Owner A', owner_fp: ME, access: 'people', ...manifest }), ...extra };
  return crm.readVault(files);
};

test('a new vault records its maker by fingerprint and is for people unless chosen otherwise', () => {
  const m = JSON.parse(crm.newVaultFiles({ owner: 'Owner A', at: AT, owner_fp: ME })[0].text);
  assert.equal(m.owner_fp, ME);
  assert.equal(m.access, 'people');
  assert.equal(JSON.parse(crm.newVaultFiles({ owner: 'Owner A', at: AT, access: 'people-and-agents' })[0].text).access, 'people-and-agents');
  assert.throws(() => crm.newVaultFiles({ owner: 'Owner A', at: AT, access: 'everyone' }), /access is not people or people-and-agents/);
  assert.throws(() => crm.newVaultFiles({ owner: 'Owner A', at: AT, owner_fp: 'Owner A' }), /owner_fp is not a signing fingerprint/);
  assert.match(crm.checkCrm(vault({ access: 'all' })).join('\n'), /manifest: access is not people or people-and-agents/);
  assert.match(crm.checkCrm(vault({ owner_fp: 'x' })).join('\n'), /manifest: owner_fp is not a signing fingerprint/);
});

test('the owner is read by owner_fp, and by name only in a vault made before it', () => {
  assert.equal(crm.isVaultOwner({ owner: 'Owner A', owner_fp: ME }, { fp: ME }), true);
  assert.equal(crm.isVaultOwner({ owner: 'Owner A', owner_fp: ME }, { fp: ANA, name: 'Owner A' }), false, 'a matching name does not override owner_fp');
  assert.equal(crm.isVaultOwner({ owner: 'Owner A' }, { name: 'Owner A' }), true, 'an older vault falls back to the name');
  assert.equal(crm.isVaultOwner({ owner: 'Owner A' }, { fp: ME }), false);
  assert.equal(crm.isVaultOwner(null, { fp: ME }), false);
});

test('holders are appended after each seal, counted for You, and a people-only vault lists no agent', () => {
  let v = vault();
  const [f] = crm.holdersAdd(v, { fp: ANA, kind: 'person', name: 'Ana Example' }, { at: AT, by_fp: ME });
  assert.equal(f.path, 'crm/holders.json');
  v = vault({}, { 'crm/holders.json': f.text });
  assert.deepEqual(crm.checkCrm(v).filter((x) => /holder/.test(x)), []);
  assert.deepEqual(crm.holderCounts(v, ME), { people: 1, agents: 0 });
  assert.deepEqual(crm.holderCounts(v, ANA), { people: 0, agents: 0 }, 'the reader is left out');
  assert.throws(() => crm.holdersAdd(v, { fp: BOT, kind: 'agent', name: 'Example agent' }, { at: AT, by_fp: ME }), /an agent, but this vault is for people only/);
  const va = vault({ access: 'people-and-agents' }, { 'crm/holders.json': f.text });
  const [g] = crm.holdersAdd(va, { fp: BOT, kind: 'agent', name: 'Example agent' }, { at: AT, by_fp: ME });
  assert.deepEqual(crm.holderCounts(vault({ access: 'people-and-agents' }, { 'crm/holders.json': g.text }), ME), { people: 1, agents: 1 });
  assert.equal(JSON.parse(crm.holdersAdd(va, { fp: ANA, kind: 'person', name: 'Ana E' }, { at: AT, by_fp: ME })[0].text).holders.length, 1, 'sealing again replaces the entry');
  const bad = (h, re) => assert.match(crm.checkHolders(vault(), { schema: 'crm.holders/1', holders: [{ fp: ANA, kind: 'person', name: 'Ana Example', added_at: AT, added_by_fp: ME, ...h }] }).join('\n'), re);
  bad({ name: 'ana@example.com' }, /name is not plain text/);
  bad({ kind: 'robot' }, /kind is not person or agent/);
  bad({ added_at: '2 Dec' }, /added_at is not an ISO time/);
  bad({ fp: ME }, /is the owner, who is not listed/);
  bad({ note: 'x' }, /field note is not known/);
  assert.match(crm.checkHolders(vault(), { schema: 'crm.holders/1', holders: [{ fp: ANA, kind: 'person', name: 'A', added_at: AT, added_by_fp: ME }, { fp: ANA, kind: 'person', name: 'A', added_at: AT, added_by_fp: ME }] }).join(), /listed twice/);
});

test("a key's kind: agent if any source says so, person if one says person, else the maker is asked", () => {
  const v = vault();
  assert.deepEqual(crm.holderKind(v, BOT), { kind: null, from: null, ask: true });
  assert.deepEqual(crm.holderKind(v, BOT, { maker: 'agent' }), { kind: 'agent', from: 'maker', ask: false });
  assert.equal(crm.holderKind(v, BOT, { trusted: [{ label: 'x', bundle: { signing_fingerprint: BOT } }] }).from, 'trusted');
  const reg = (kind, more = {}) => [{ fp: BOT, ok: true, fixture: false, revoked: null, statements: [{ type: 'identity', body: { kind, name: 'x' } }], ...more }];
  assert.deepEqual(crm.holderKind(v, BOT, { register: reg('agent') }), { kind: 'agent', from: 'register', ask: false });
  assert.deepEqual(crm.holderKind(v, BOT, { register: reg('person') }), { kind: 'person', from: 'register', ask: false });
  assert.equal(crm.holderKind(v, BOT, { register: reg('person'), maker: 'agent' }).kind, 'agent', 'agent wins a disagreement');
  assert.equal(crm.holderKind(v, BOT, { register: reg('agent', { fixture: true }) }).ask, true, 'fixtures are not read');
  assert.equal(crm.holderKind(v, BOT, { register: reg('agent', { revoked: { at: AT } }) }).ask, true, 'revoked records are not read');
  const vk = { ...v, people: [{ id: 'p-bot', type: 'agent' }], keys: [{ person: 'p-bot', fp: BOT }] };
  assert.deepEqual(crm.holderKind(vk, BOT), { kind: 'agent', from: 'key', ask: false });
  const vv = { ...v, vouches: [{ fp: BOT, kind: 'person' }] };
  assert.equal(crm.holderKind(vv, BOT).kind, 'person');
});
