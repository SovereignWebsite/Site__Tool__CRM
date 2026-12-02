// Feedback's envelope v3 and its recipients (org-task0089; crm/site/feedback-seal.mjs, crm/tools/envelope_v3.py,
// crm/tools/feedback-recipients.mjs). Keys are made here for the test; Dinis's kept register record is public.
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 2 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import * as F from '../site/feedback-seal.mjs';
import { personFromRegister, buildRecipients } from '../tools/feedback-recipients.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const pem = (der, label) => `-----BEGIN ${label}-----\n${Buffer.from(der).toString('base64').match(/.{1,64}/g).join('\n')}\n-----END ${label}-----\n`;
async function keyPair() {
  const k = await crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
  const encrypt = pem(await crypto.subtle.exportKey('spki', k.publicKey), 'PUBLIC KEY');
  return { encrypt, fp: await F.encFp(encrypt), priv: k.privateKey, pkcs8: pem(await crypto.subtle.exportKey('pkcs8', k.privateKey), 'PRIVATE KEY') };
}

test('v3: one payload every recipient opens, and nobody else', async () => {
  const [a, b, c] = await Promise.all([keyPair(), keyPair(), keyPair()]);
  const text = JSON.stringify({ kind: 'feedback', text: 'the Share button is hard to find', pictures: [] });
  const s = await F.sealToMany([{ encrypt: a.encrypt }, { encrypt: b.encrypt }, { encrypt: a.encrypt }], text);
  assert.deepEqual(s.to, [a.fp, b.fp], 'each recipient once, in order');
  const env = JSON.parse(atob(s.payload));
  assert.equal(env.v, 3); assert.equal(env.to.length, 2); assert.deepEqual(Object.keys(env).sort(), ['c', 'i', 'to', 'v']);
  assert.equal(await F.openV3(a.priv, a.fp, s.payload), text);
  assert.equal(await F.openV3(b.priv, b.fp, s.payload), text);
  await assert.rejects(F.openV3(c.priv, c.fp, s.payload), /not sealed to this key/);
  await assert.rejects(F.openV3(c.priv, a.fp, s.payload)); // claiming another's entry does not open it
  await assert.rejects(F.sealToMany([], text), /no recipients/);
});

test('size: over the cap is refused, and pictures are counted before sealing', async () => {
  const a = await keyPair();
  await assert.rejects(F.sealToMany([{ encrypt: a.encrypt }], 'x'.repeat(3_300_000)), (e) => e.tooBig === true && /too big to send/.test(e.message));
  const ok = await F.sealToMany([{ encrypt: a.encrypt }], 'x'.repeat(2_300_000)); // text grows about 1.78 times on the way to the payload
  assert.ok(ok.bytes <= F.LIMITS.payloadCap && F.LIMITS.payloadCap < F.LIMITS.payload);
  // the budget holds for the largest pictures allowed: 1.5 MB raw, as base64 inside the text
  const pics = 'y'.repeat(Math.ceil(F.LIMITS.picturesBytes * 4 / 3));
  assert.ok((await F.sealToMany([{ encrypt: a.encrypt }], JSON.stringify({ text: 'z'.repeat(5000), pictures: [pics] }))).bytes <= F.LIMITS.payloadCap);
  assert.equal(F.picturesFit([500_000, 500_000, 400_000]).ok, true);
  assert.match(F.picturesFit([1, 1, 1, 1]).why, /at most 3 pictures/);
  assert.match(F.picturesFit([900_000, 700_000]).why, /1\.6 MB; at most 1\.5 MB/);
});

test('the Python reader (drain-inbox.py) opens the same payload', async (t) => {
  const probe = spawnSync('python3', ['-I', '-c', 'import cryptography'], { encoding: 'utf8' });
  if (probe.status !== 0) { t.skip('python3 with cryptography is not installed here'); return; }
  const [a, b] = await Promise.all([keyPair(), keyPair()]);
  const s = await F.sealToMany([{ encrypt: a.encrypt }, { encrypt: b.encrypt }], 'hello from the panel');
  const dir = mkdtempSync(join(tmpdir(), 'v3-'));
  try {
    writeFileSync(join(dir, 'key.pem'), b.pkcs8); writeFileSync(join(dir, 'payload'), s.payload);
    const code = `import sys; sys.path.insert(0, ${JSON.stringify(join(ROOT, 'crm/tools'))})\nfrom envelope_v3 import open_v3\nfrom cryptography.hazmat.primitives import serialization\nk = serialization.load_pem_private_key(open(sys.argv[1],'rb').read(), password=None)\nprint(open_v3(k, open(sys.argv[2]).read()))`;
    const r = spawnSync('python3', ['-I', '-c', code, join(dir, 'key.pem'), join(dir, 'payload')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout.trim(), 'hello from the panel');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('recipients: Dinis from his kept register record, trusted from the pinned root; a changed record is refused', async () => {
  const pin = 'sha256:db7f79fdd87e030a';
  const kept = JSON.parse(readFileSync(join(ROOT, 'crm/team/register/sha256-db7f79fdd87e030a.json'), 'utf8')).statements;
  const ok = await personFromRegister(kept, pin, pin);
  assert.equal(ok.ok, true, ok.why); assert.equal(ok.recipient.kind, 'person'); assert.match(ok.recipient.encrypt, /BEGIN PUBLIC KEY/);
  assert.equal(ok.recipient.enc_fp, await F.encFp(ok.recipient.encrypt), 'the published fingerprint is the key\'s own');
  assert.equal((await personFromRegister(kept, pin, 'sha256:0000000000000000')).ok, false, 'another pinned root');
  const changed = JSON.parse(JSON.stringify(kept)); changed[0].body.name = 'someone else';
  assert.equal((await personFromRegister(changed, pin, pin)).ok, false, 'a changed statement no longer checks');
  const b = await buildRecipients(ROOT);
  assert.ok(b.recipients.some((r) => r.kind === 'person' && r.fp === pin));
  assert.ok(b.recipients.every((r) => /BEGIN PUBLIC KEY/.test(r.encrypt) && !/PRIVATE/.test(JSON.stringify(r))));
  assert.ok(b.skipped.every((x) => typeof x === 'string'), 'a missing key is named, never silent');
});
