// crm/tools/seal-for.mjs --token-file (org-dec00045/46; Dinis Cruz, about 16:57 UTC 1 Dec 2026: the access token "you
// should had received already from the other QR code"): the hand-over carries the vault's access token, sealed in the same
// message as a pki.sgit.ai grant; the tool never prints it; without the option there is no grant. All keys are made here
// (WebCrypto) and the token is made up. By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const K = await import('../vendor/pki/v0.2.28/keys.js');
const M = await import('../vendor/pki/v0.2.28/message.js');
const s = crypto.subtle;
async function party(label) {
  const enc = await s.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
  const sig = await s.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pem = async (k) => K.pem(new Uint8Array(await s.exportKey('spki', k)), 'PUBLIC KEY');
  const encrypt = await pem(enc.publicKey), sign = await pem(sig.publicKey);
  return { bundle: { v: 1, encrypt, sign, label, fingerprint: await K.fingerprint(encrypt), signing_fingerprint: await K.fingerprint(sign) },
    encPkcs8: new Uint8Array(await s.exportKey('pkcs8', enc.privateKey)), signPkcs8: new Uint8Array(await s.exportKey('pkcs8', sig.privateKey)) };
}
async function seal(withToken) {
  const dir = mkdtempSync(join(tmpdir(), 'seal-for-')), agent = await party('test agent'), person = await party('test browser');
  const token = 'made-up-' + 'access-token-0001';
  writeFileSync(join(dir, 'to.txt'), M.qrKey({ fp: person.bundle.signing_fingerprint, label: 'test browser', code: M.keyCode(person.bundle).code }));
  writeFileSync(join(dir, 'vault-key'), ['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':test0001');
  writeFileSync(join(dir, 'sign.pkcs8'), agent.signPkcs8);
  writeFileSync(join(dir, 'agent.json'), JSON.stringify({ ...agent.bundle, agent: 'test-agent@example' }));
  writeFileSync(join(dir, 'token'), token + '\n');
  const args = ['crm/tools/seal-for.mjs', '--to', join(dir, 'to.txt'), '--vault-key-file', join(dir, 'vault-key'), '--sign-key', join(dir, 'sign.pkcs8'), '--from-bundle', join(dir, 'agent.json'), '--for', 'Test Person', '--vault-name', 'Test CRM', ...(withToken ? ['--token-file', join(dir, 'token')] : [])];
  const out = execFileSync('node', args, { cwd: ROOT, encoding: 'utf8' }).trim();
  const q = M.parseQrText(out), c = M.parseCode(q.code);
  const msg = JSON.parse((await K.unseal(person.encPkcs8, c.enc)).text);
  return { out, msg, token, dir, args, person };
}
test('seal-for --token-file seals the access token into the hand-over as a grant, never printed', async () => {
  const r = await seal(true);
  assert.deepEqual(r.msg.grant, { service: 'sg-send', endpoint: 'https://dev.send.sgraph.ai', token: r.token, name: 'CRM' });
  assert.ok(!r.out.includes(r.token), 'the token is printed');
  assert.match(r.msg.text, /An SG\/Send access token comes with it/);
});
test('seal-for without --token-file carries no grant; a token file with more than one token is refused', async () => {
  const r = await seal(false);
  assert.equal(r.msg.grant, undefined);
  writeFileSync(join(r.dir, 'token'), 'two tokens\n');
  assert.throws(() => execFileSync('node', [...r.args, '--token-file', join(r.dir, 'token')], { cwd: ROOT, stdio: 'pipe' }), /no single token|Command failed/);
});

// cl-2.crm.workflow (15 Dec 2026): the You page refused codes from this tool sent by a sender it does not know, because they
// did not carry the key that sealed them (me.js carriedSigner). By default the message now carries it as an s1. line whose
// fingerprint is the sender's signing fingerprint; --no-signer leaves it out. By cl-2.crm.llm-dev@dinis gen 11.
test('seal-for carries the sender\'s signing key as an s1. line by default, matching its fingerprint; --no-signer leaves it out', async () => {
  const r = await seal(false);
  const m = /\bs1\.([A-Za-z0-9_-]{60,200})\b/.exec(r.msg.text);
  assert.ok(m, 'an s1. line in the sealed text');
  const der = Buffer.from(m[1], 'base64url');
  const agent = JSON.parse((await import('node:fs')).readFileSync(join(r.dir, 'agent.json'), 'utf8'));
  assert.equal(await K.fingerprint(K.pem(new Uint8Array(der), 'PUBLIC KEY')), agent.signing_fingerprint, 'the carried key is the one that signed');
  const out = execFileSync('node', [...r.args, '--no-signer'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const plain = JSON.parse((await K.unseal(r.person.encPkcs8, M.parseCode(M.parseQrText(out).code).enc)).text);
  assert.ok(!/\bs1\./.test(plain.text), '--no-signer: no s1. line');
});
