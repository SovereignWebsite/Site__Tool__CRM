// crm/tools/answer-request.mjs (QA-009, org-task0077): an answer is sealed to the asking browser, and that browser is listed
// in answers/index.json once, so its Requests page fetches its answers file and a browser with none fetches nothing. The
// browser's keys are made here (WebCrypto), never kept. By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const K = await import('../vendor/pki/v0.2.28/keys.js');
const { addAnswer } = await import('../tools/answer-request.mjs');

async function browser() {
  const s = crypto.subtle;
  const enc = await s.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
  const sig = await s.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pem = (der) => K.pem(new Uint8Array(der), 'PUBLIC KEY');
  const encrypt = pem(await s.exportKey('spki', enc.publicKey)), sign = pem(await s.exportKey('spki', sig.publicKey));
  return { bundle: { encrypt, sign, label: 'test browser', fingerprint: await K.fingerprint(encrypt), signing_fingerprint: await K.fingerprint(sign) }, pkcs8: new Uint8Array(await s.exportKey('pkcs8', enc.privateKey)) };
}

test('an answer is sealed to the asking browser, which is listed once in answers/index.json', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'answers-')), a = await browser(), other = await browser();
  const r1 = await addAnswer({ dir, bundle: a.bundle, text: 'Thank you: added to the board.', re: 'a vault switcher', at: '2026-12-01T16:00:00Z' });
  const r2 = await addAnswer({ dir, bundle: a.bundle, text: 'Done.', at: '2026-12-01T16:05:00Z' });
  const fp = a.bundle.signing_fingerprint.replace(':', '-');
  assert.equal(r1.listed, true); assert.equal(r2.listed, false); assert.equal(r2.answers, 2);
  const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));
  assert.deepEqual(index.fingerprints, [fp], 'listed once');
  const list = JSON.parse(readFileSync(join(dir, `${fp}.json`), 'utf8'));
  assert.deepEqual(list.map((x) => x.at), ['2026-12-01T16:00:00Z', '2026-12-01T16:05:00Z']);
  assert.ok(!readFileSync(join(dir, `${fp}.json`), 'utf8').includes('Thank you'), 'nothing readable in the file');
  const m = JSON.parse((await K.unseal(a.pkcs8, list[0].enc)).text);
  assert.deepEqual(m, { at: '2026-12-01T16:00:00Z', re: 'a vault switcher', text: 'Thank you: added to the board.' });
  await assert.rejects(K.unseal(other.pkcs8, list[0].enc), 'another browser cannot open it');
  assert.ok(!existsSync(join(dir, `${other.bundle.signing_fingerprint.replace(':', '-')}.json`)));
});

test('answer-request refuses a bundle whose keys do not match its fingerprints, and an empty answer', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'answers-')), a = await browser(), b = await browser();
  await assert.rejects(addAnswer({ dir, bundle: { ...a.bundle, encrypt: b.bundle.encrypt }, text: 'x' }), /encryption key does not match/);
  await assert.rejects(addAnswer({ dir, bundle: { ...a.bundle, sign: b.bundle.sign }, text: 'x' }), /signing key does not match/);
  await assert.rejects(addAnswer({ dir, bundle: a.bundle, text: '  ' }), /needs text/);
  assert.ok(!existsSync(join(dir, 'index.json')), 'nothing written on a refusal');
});
