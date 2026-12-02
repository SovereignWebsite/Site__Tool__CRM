// Trust (org-task0045 part 4): one vouch per key, a trust root pinned in the manifest, chains of at most two, and a
// decision's decider. Made-up keys built from parts; nothing here is a real key. By cl-1.crm.ontologist, 1 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const AT = '2026-12-01T15:00:00Z', j = (x) => JSON.stringify(x);
const code = (c) => ['k1', c.repeat(120), c.repeat(64), ''].join('.');
const fp = (c) => 'sha256:' + c.repeat(16);
const ROOT = { fp: fp('a'), code: code('A'), person: 'p-root' };
const base = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Root Example', trust_root: ROOT }),
  'orgs/o-team/org.json': j({ schema: 'crm.org/1', id: 'o-team', name: 'Example team', kind: 'community' }),
  'people/p-root/person.json': j({ schema: 'crm.person/1', id: 'p-root', name: 'Root Example', emails: ['root@example.com'], org: 'o-team', type: 'team' }),
  'people/p-lead/person.json': j({ schema: 'crm.person/1', id: 'p-lead', name: 'lead.agent', emails: [], org: 'o-team', type: 'agent' }),
  'people/p-helper/person.json': j({ schema: 'crm.person/1', id: 'p-helper', name: 'helper.agent', emails: [], org: 'o-team', type: 'agent' }),
  'people/p-guest/person.json': j({ schema: 'crm.person/1', id: 'p-guest', name: 'Guest Example', emails: ['guest@example.org'], org: 'o-team' }),
});
const vouch = (v, who, c, f, level, scope, by) => crm.vouchFile({ ...crm.vouchRecord(v, { person: who, kind: who === 'p-guest' ? 'person' : 'agent', code: code(c), fp: fp(f), enc_fp: fp({ b: 'c', d: 'e', f: '0' }[f]), level, scope, verified_by: by.name, at: AT, verifier: by.code, verifier_fp: by.fp }), sig: 'made-up-signature' });

test('a vouch by the root is trusted; through a key the root lets vouch, two steps; otherwise not', () => {
  const files = base(); let v = crm.readVault(files);
  const rootBy = { name: 'Root Example', code: ROOT.code, fp: ROOT.fp };
  const lead = vouch(v, 'p-lead', 'L', 'b', 'trusted', ['seal', 'vouch'], rootBy); files[lead.path] = lead.text;
  const leadBy = { name: 'lead.agent', code: code('L'), fp: fp('b') };
  const helper = vouch(v, 'p-helper', 'H', 'd', 'trusted', ['sign'], leadBy); files[helper.path] = helper.text;
  const guest = vouch(v, 'p-guest', 'G', 'f', 'verified', ['member'], rootBy); files[guest.path] = guest.text;
  v = crm.readVault(files);
  assert.deepEqual(crm.checkCrm(v), []); assert.deepEqual(crm.crmWarnings(v), []);
  assert.equal(crm.trustOf(v, ROOT.fp).level, 'root');
  assert.deepEqual([crm.trustOf(v, fp('b')).trusted, crm.trustOf(v, fp('b')).why], [true, 'vouched for by the trust root']);
  assert.deepEqual(crm.trustOf(v, fp('d')).chain, [fp('d'), fp('b'), ROOT.fp]);
  assert.equal(crm.trustOf(v, fp('f')).trusted, false); assert.equal(crm.trustOf(v, fp('f')).why, 'verified, not trusted');
  assert.equal(lead.path, 'crm/trust/' + 'b'.repeat(16) + '.json');
  // The middle key loses vouch scope: the helper is no longer trusted.
  files[lead.path] = j({ ...JSON.parse(lead.text), scope: ['seal'] }); v = crm.readVault(files);
  assert.equal(crm.trustOf(v, fp('d')).trusted, false);
  // Revoked: not trusted.
  files[lead.path] = j({ ...crm.revokeVouch(JSON.parse(lead.text), AT), sig: 'made-up-signature' }); v = crm.readVault(files);
  assert.equal(crm.trustOf(v, fp('b')).why, 'no vouch for this key');
});

test('no trust root, no trust; the root is pinned only by trustRootFile, and checked', () => {
  const files = base(); files['manifest.json'] = j({ schema: 'crm.vault/1', owner: 'Root Example' });
  assert.equal(crm.trustOf(crm.readVault(files), ROOT.fp).why, 'this vault has no trust root');
  const [m] = crm.trustRootFile(crm.readVault(files), ROOT);
  assert.deepEqual(m.record.trust_root, ROOT);
  assert.throws(() => crm.trustRootFile(crm.readVault(files), { fp: 'nope', code: 'nope' }), /signing fingerprint/);
  files['manifest.json'] = j({ schema: 'crm.vault/1', owner: 'x', trust_root: { fp: 'nope' } });
  assert.ok(crm.checkCrm(crm.readVault(files)).some((e) => /trust_root\.fp/.test(e)));
});

test('a vouch is checked: its own key, scope, signature, signing fingerprint', () => {
  const v = crm.readVault(base());
  const ok = { person: 'p-lead', kind: 'agent', code: code('L'), fp: fp('b'), enc_fp: fp('c'), level: 'trusted', scope: ['seal'], verified_by: 'Root Example', at: AT, verifier: ROOT.code, verifier_fp: ROOT.fp };
  assert.throws(() => crm.vouchRecord(v, { ...ok, verifier_fp: fp('b') }), /cannot vouch for itself/);
  assert.throws(() => crm.vouchRecord(v, { ...ok, scope: ['everything'] }), /scope/);
  assert.throws(() => crm.vouchRecord(v, { ...ok, enc_fp: fp('b') }), /SIGNING fingerprint/);
  assert.throws(() => crm.vouchRecord(v, { ...ok, person: 'p-nobody' }), /no such person/);
  assert.throws(() => crm.vouchRecord(v, { ...ok, kind: 'human' }), /kind human is now person/);
  assert.throws(() => crm.vouchRecord(v, { ...ok, kind: 'robot' }), /kind is not person or agent/);
  assert.ok(crm.checkVouch(v, crm.vouchRecord(v, ok)).some((e) => /not signed/.test(e)), 'an unsigned record does not check');
});

test('a decision names its decider, and waitingOn finds it by person', () => {
  const files = base();
  files['crm/decisions/o-team.json'] = j({ schema: 'crm.decision/1', org: 'o-team', title: 'Who the team trusts starts from one key', question: 'Pin the root?', options: [{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }], decider: 'p-root' });
  const v = crm.readVault(files);
  assert.deepEqual(crm.crmWarnings(v), []);
  assert.equal(crm.waitingOn(v, { name: 'Root Example', person: 'p-root' }).counts.decision, 1);
  files['crm/decisions/o-team.json'] = j({ ...JSON.parse(files['crm/decisions/o-team.json']), decider: 'p-nobody' });
  assert.ok(crm.crmWarnings(crm.readVault(files)).some((w) => /decider p-nobody is no person here/.test(w)));
});
