// A member who joins is written with a crm.key/1 record from the join's own public bundle, so Share it can seal a vault
// to them (cl-4.crm.onboarding, 3 Dec 2026; traced by cl-4.crm.admin-dev: memberFile wrote only a fingerprint).
// The join entry is built exactly as the join page builds it (site/app/me.js, sendJoin); keys are made fresh here, and
// one published public bundle (site/keys/) checks the k1 code against pki.sgit.ai's own keyCode. Public halves only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as crm from '../model/crm.mjs';
import * as K from '../vendor/pki/v0.2.28/keys.js';
import { keyCode, parseKeyCode } from '../vendor/pki/v0.2.28/message.js';
import { keysOfVault } from '../../site/app/create.mjs';

const AT = '2026-12-03T13:30:00Z', j = (x) => JSON.stringify(x);
const mk = async (label) => {
  const enc = await crypto.subtle.generateKey(K.RSA_GEN, true, ['encrypt', 'decrypt']), sig = await crypto.subtle.generateKey(K.EC, false, ['sign', 'verify']);
  const b = await K.bundleOf(new Uint8Array(await crypto.subtle.exportKey('spki', enc.publicKey)), new Uint8Array(await crypto.subtle.exportKey('spki', sig.publicKey)), label);
  return { b, sign: sig.privateKey };
};
// The join page's entry (me.js): only these fields, the bundle's public halves and fingerprints.
const joinOf = (b, at = AT) => ({ kind: 'crm.join/1', at, by: 'Owner A', name: 'Typed Name', bundle: { v: 1, encrypt: b.encrypt, sign: b.sign, label: String(b.label || '').slice(0, 80), fingerprint: b.fingerprint, signing_fingerprint: b.signing_fingerprint }, site_version: 'v0.1.250' });
const vault = () => crm.readVault({ ...vaultFiles(),
  'crm/onboarding/case-a1b2c3.json': j({ schema: 'crm.onboarding/1', case: 'case-a1b2c3', track: 'member', org: 'o-team', stage: 'sealed', waits: 'keeper', since: AT, history: [], updated_at: AT, updated_by: 'Owner A' }),
});

test('the k1 code made from a join bundle is pki.sgit.ai\'s own, for a published bundle and a fresh one', async () => {
  const pub = JSON.parse(readFileSync(new URL('../../site/keys/cl-4.crm.keeper.json', import.meta.url))).bundle;
  assert.equal(crm.joinKeyCode(pub), keyCode(pub).code);
  const them = await mk('CRM tool, crm.tool.sovereignweb.site');
  const code = crm.joinKeyCode(joinOf(them.b).bundle);
  assert.equal(code, keyCode(them.b).code);
  const back = await parseKeyCode(code);
  assert.equal(back.signing_fingerprint, them.b.signing_fingerprint); assert.equal(back.fingerprint, them.b.fingerprint);
});

test('a member who joins is written with a signed-for crm.key/1 from the join, and Share it offers them', async () => {
  const them = await mk('CRM tool, crm.tool.sovereignweb.site'), me = await mk('cl-4-crm-onboarding-sovereignwebsite');
  const v = vault(), join = joinOf(them.b), fp = them.b.signing_fingerprint;
  const out = crm.memberFile(v, 'case-a1b2c3', { id: 'p-0a1b2c3d', fp, by: 'cl-4.crm.onboarding', at: AT, join, verifier: keyCode(me.b).code, verifier_fp: me.b.signing_fingerprint });
  assert.deepEqual(out.map((f) => f.path), ['people/p-0a1b2c3d.json', 'crm/keys/p-0a1b2c3d.json', 'crm/onboarding/case-a1b2c3.json']);
  const key = out[1].record;
  assert.deepEqual(key, { schema: 'crm.key/1', person: 'p-0a1b2c3d', code: keyCode(them.b).code, fp, enc_fp: them.b.fingerprint, label: 'CRM tool, crm.tool.sovereignweb.site', how: 'join', verified_by: 'cl-4.crm.onboarding', verified_at: AT, verifier: keyCode(me.b).code, verifier_fp: me.b.signing_fingerprint });
  assert.ok(!JSON.stringify(out).includes('Typed Name'), 'the typed name is never written to the vault');
  assert.ok(!/PRIVATE/.test(JSON.stringify(out)), 'public halves only');
  // The writer signs it as the page does (me.js signKeyRecord), and it checks as the page checks (me.js checkKeyRecord).
  const signed = { ...key, sig: K.b64(new Uint8Array(await crypto.subtle.sign(K.ECDSA, me.sign, K.canonicalBytes(key)))) };
  assert.ok(await K.verifyStatement(signed, (await parseKeyCode(signed.verifier)).sign));
  const kb = await parseKeyCode(signed.code);
  assert.equal(kb.signing_fingerprint, signed.fp); assert.equal(kb.fingerprint, signed.enc_fp);
  const v2 = crm.readVault({ ...vaultFiles(), [out[0].path]: out[0].text, [out[1].path]: crm.keyFile(signed).text, [out[2].path]: out[2].text });
  assert.deepEqual(crm.checkCrm(v2), []);
  assert.equal(crm.personKey(v2, 'p-0a1b2c3d').code, keyCode(them.b).code);
  const offered = keysOfVault(v2, 'Test team');
  assert.deepEqual(offered.map((k) => [k.fp, k.code, k.kind]), [[fp, keyCode(them.b).code, 'person']], 'Share it offers the new member, as a person, with their code');
});

test('without a join, a member is written as before; a bad or mismatched join writes nothing', async () => {
  const them = await mk('CRM tool, crm.tool.sovereignweb.site'), other = await mk('CRM tool, elsewhere'), me = await mk('verifier');
  const v = vault(), fp = them.b.signing_fingerprint, mine = { verifier: keyCode(me.b).code, verifier_fp: me.b.signing_fingerprint };
  assert.deepEqual(crm.memberFile(v, 'case-a1b2c3', { id: 'p-0a1b2c3d', fp, by: 'x', at: AT }).map((f) => f.path), ['people/p-0a1b2c3d.json', 'crm/onboarding/case-a1b2c3.json']);
  assert.throws(() => crm.memberFile(v, 'case-a1b2c3', { id: 'p-0a1b2c3d', fp, by: 'x', at: AT, join: joinOf(other.b), ...mine }), /join entry is for/);
  const priv = joinOf(them.b); priv.bundle.sign = ['BEGIN', 'END'].map((w) => `-----${w} ${['PRIV', 'ATE'].join('')} KEY-----`).join('\nAAAA\n'); // built from parts for the leak scan
  assert.throws(() => crm.memberFile(v, 'case-a1b2c3', { id: 'p-0a1b2c3d', fp, by: 'x', at: AT, join: priv, ...mine }), /does not check/);
  assert.throws(() => crm.memberFile(v, 'case-a1b2c3', { id: 'p-0a1b2c3d', fp, by: 'x', at: AT, join: { ...joinOf(them.b), extra: 1 }, ...mine }), /does not check/);
  assert.throws(() => crm.memberFile(v, 'case-a1b2c3', { id: 'p-0a1b2c3d', fp, by: 'x', at: AT, join: joinOf(them.b) }), /verifier/);
  assert.throws(() => crm.memberFile(v, 'case-a1b2c3', { id: 'p-0a1b2c3d', fp, by: 'x', at: AT, join: joinOf(them.b), verifier: keyCode(them.b).code, verifier_fp: fp }), /your own key/);
});

function vaultFiles() {
  return {
    'manifest.json': j({ schema: 'crm.manifest/1', name: 'Test team' }),
    'orgs/o-team/org.json': j({ schema: 'crm.org/1', id: 'o-team', name: 'The team', kind: 'team', added_by: 'Owner A', added_at: AT }),
  };
}
