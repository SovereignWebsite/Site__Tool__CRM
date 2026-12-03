// A real join, end to end: the browser's entry built and signed as me.js sendJoin builds and signs it, sealed to the
// onboarding agent and put on the lane as btoa(enc); the agent opens it (accept-join.mjs), checks it against the code the
// person sent, and gets the vault's files: the member, their signed crm.key/1 and the case. Share it then offers them.
// Keys are made fresh here; public halves only are written.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as crm from '../model/crm.mjs';
import * as K from '../vendor/pki/v0.2.28/keys.js';
import { keyCode, parseKeyCode } from '../vendor/pki/v0.2.28/message.js';
import { keysOfVault } from '../site/create.mjs';
import { openJoin, checkedJoin, acceptJoin, readFolder } from '../tools/accept-join.mjs';

const TOOL = join(dirname(fileURLToPath(import.meta.url)), '..', 'tools', 'accept-join.mjs');
const AT = '2026-12-03T13:30:00Z', j = (x) => JSON.stringify(x, null, 2) + '\n';
const vaultFiles = () => ({
  'manifest.json': j({ schema: 'crm.manifest/1', name: 'Test team' }),
  'orgs/o-team/org.json': j({ schema: 'crm.org/1', id: 'o-team', name: 'The team', kind: 'team', added_by: 'Owner A', added_at: AT }),
  'crm/onboarding/case-a1b2c3.json': j({ schema: 'crm.onboarding/1', case: 'case-a1b2c3', track: 'member', org: 'o-team', stage: 'sealed', waits: 'keeper', since: AT, history: [], updated_at: AT, updated_by: 'Owner A' }),
});
// me.js sendJoin, step by step: the entry, its JSON, the browser's signature over those bytes, the body, the seal, the payload.
async function sendJoin(person, onboarding, name = 'Typed Name') {
  const b = person.bundle;
  const entry = { kind: 'crm.join/1', at: AT, by: 'Owner A', name, bundle: { v: 1, encrypt: b.encrypt, sign: b.sign, label: String(b.label || '').slice(0, 80), fingerprint: b.fingerprint, signing_fingerprint: b.signing_fingerprint }, site_version: 'v0.1.250' };
  const entry_json = JSON.stringify(entry);
  const sig = K.b64(await K.signBytes(person.private.sign, new TextEncoder().encode(entry_json)));
  const body = JSON.stringify({ signed: { key: b.signing_fingerprint, alg: 'ECDSA-P256-SHA256-P1363', sig }, entry_json });
  return { payload: btoa(await K.seal({ encrypt: onboarding.bundle.encrypt }, body)), body, entry };
}
const ids = {};
const id = async (k, label) => (ids[k] ||= await K.generate(label));

test('a join from the lane is opened, checked against its code, and becomes a member with a signed, verified key', async () => {
  const person = await id('person', 'CRM tool, crm.tool.sovereignweb.site'), onb = await id('onb', 'cl-4-crm-onboarding-sovereignwebsite');
  const { payload } = await sendJoin(person, onb);
  const entry = await checkedJoin(await openJoin(onb.private.encrypt, payload), crm.joinCode(person.bundle.signing_fingerprint));
  const files = await acceptJoin(crm.readVault(vaultFiles()), entry, { caseId: 'case-a1b2c3', id: 'p-0a1b2c3d', by: 'cl-4.crm.onboarding', at: AT, signer: { bundle: onb.bundle, sign: onb.private.sign } });
  assert.deepEqual(files.map((f) => f.path), ['people/p-0a1b2c3d.json', 'crm/keys/p-0a1b2c3d.json', 'crm/onboarding/case-a1b2c3.json']);
  const rec = files[1].record;
  assert.equal(rec.how, 'join'); assert.equal(rec.code, keyCode(person.bundle).code); assert.equal(rec.fp, person.bundle.signing_fingerprint);
  assert.ok(await K.verifyStatement(rec, (await parseKeyCode(rec.verifier)).sign), 'signed by the onboarding agent, as the page checks it');
  assert.equal(rec.verifier_fp, onb.bundle.signing_fingerprint);
  const text = files.map((f) => f.text).join('');
  assert.ok(!text.includes('Typed Name'), 'the typed name never reaches the vault'); assert.ok(!/PRIVATE/.test(text), 'public halves only');
  const v2 = crm.readVault({ ...vaultFiles(), ...Object.fromEntries(files.map((f) => [f.path, f.text])) });
  assert.deepEqual(crm.checkCrm(v2), []);
  assert.deepEqual(keysOfVault(v2, 'Test team').map((k) => [k.fp, k.kind]), [[person.bundle.signing_fingerprint, 'person']], 'Share it offers the new member');
});

test('a join that is not what it says is refused before anything is made', async () => {
  const person = await id('person', 'CRM tool, crm.tool.sovereignweb.site'), onb = await id('onb', 'x'), other = await id('other', 'CRM tool, elsewhere');
  const { body } = await sendJoin(person, onb);
  const code = crm.joinCode(person.bundle.signing_fingerprint);
  const b = JSON.parse(body);
  await assert.rejects(checkedJoin(body, crm.joinCode(other.bundle.signing_fingerprint)), /code does not match/);
  await assert.rejects(checkedJoin(JSON.stringify({ ...b, entry_json: b.entry_json.replace('Owner A', 'Owner B') }), code), /signature does not check/);
  const swapped = JSON.parse(b.entry_json); swapped.bundle.encrypt = other.bundle.encrypt;
  await assert.rejects(checkedJoin(JSON.stringify({ ...b, entry_json: JSON.stringify(swapped) }), code), /do not match its fingerprints/);
  await assert.rejects(checkedJoin(JSON.stringify({ ...b, signed: { ...b.signed, key: other.bundle.signing_fingerprint } }), code), /another key/);
  await assert.rejects(checkedJoin(JSON.stringify({ ...b, extra: 1 }), code), /not \{ signed, entry_json \}/);
  await assert.rejects(openJoin(other.private.encrypt, (await sendJoin(person, onb)).payload), /not sealed to this key/);
});

test('the command line writes the files under --out and prints no name or key', async () => {
  const person = await id('person', 'CRM tool, crm.tool.sovereignweb.site'), onb = await id('onb', 'x');
  const d = mkdtempSync(join(tmpdir(), 'accept-join-'));
  try {
    const { payload } = await sendJoin(person, onb);
    for (const [p, t] of Object.entries(vaultFiles())) { mkdirSync(dirname(join(d, 'vault', p)), { recursive: true }); writeFileSync(join(d, 'vault', p), t); }
    writeFileSync(join(d, 'payload'), payload); writeFileSync(join(d, 'enc.der'), onb.private.encrypt); writeFileSync(join(d, 'sign.der'), onb.private.sign);
    writeFileSync(join(d, 'bundle.json'), JSON.stringify({ agent: 'cl-4.crm.onboarding@dinis', bundle: onb.bundle }));
    const out = execFileSync('node', [TOOL, '--payload', join(d, 'payload'), '--enc-key', join(d, 'enc.der'), '--vault', join(d, 'vault'), '--case', 'case-a1b2c3',
      '--code', crm.joinCode(person.bundle.signing_fingerprint), '--sign-key', join(d, 'sign.der'), '--from-bundle', join(d, 'bundle.json'), '--by', 'cl-4.crm.onboarding', '--out', join(d, 'out')], { encoding: 'utf8' });
    assert.match(out, /wrote people\/p-[0-9a-f]{8}\.json/); assert.match(out, /wrote crm\/keys\/p-[0-9a-f]{8}\.json/);
    assert.ok(!out.includes('Typed Name') && !/k1\.|PRIVATE/.test(out), 'no name, no key code, no private part printed');
    const all = { ...readFolder(join(d, 'vault')), ...readFolder(join(d, 'out')) };
    assert.deepEqual(crm.checkCrm(crm.readVault(all)), []);
    assert.equal(crm.readVault(all).keys[0].fp, person.bundle.signing_fingerprint);
    assert.throws(() => execFileSync('node', [TOOL, '--payload', join(d, 'payload'), '--enc-key', join(d, 'enc.der'), '--vault', join(d, 'vault'), '--case', 'case-a1b2c3',
      '--code', 'AAAA BBBB CCCC DDDD', '--sign-key', join(d, 'sign.der'), '--from-bundle', join(d, 'bundle.json'), '--by', 'x', '--out', join(d, 'out2')], { stdio: 'pipe' }), /code does not match/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});
