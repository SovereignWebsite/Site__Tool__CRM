// Feedback's envelope (org-task0089, the sending half; cl-1.conductor.crm's steer, 2 Dec 2026 about 13:56 UTC): one
// append to the lane, readable by every recipient, nothing readable by anyone else. Dinis decided who receives it
// (org-dec00060, 13:30 UTC: "Agents get everything": Dinis and the team's agents get the text and the screenshots).
//
// Envelope v3, the v2 hybrid envelope (sgit pki: AES-256-GCM, the key wrapped with RSA-OAEP-SHA256) with the AES key
// wrapped once per recipient:
//   { v: 3, to: [{ fp, w }], i, c }
//   fp: the recipient's encryption-key fingerprint (sha256:<16 hex> of its SPKI, as pki.sgit.ai's bundle.fingerprint);
//   w: the AES key wrapped to that key (base64); i: the 12-byte IV; c: the AES-GCM ciphertext with its tag (base64).
// The append's payload is base64 of that JSON. Readers: openV3 here, crm/tools/envelope_v3.py (drain-inbox.py).
//
// Size: the vault service's own limits (GET https://dev.send.sgraph.ai/api/vault/append/limits, read 2 Dec 2026):
// max_inline_payload 4,400,000. The payload is base64 of JSON whose ciphertext is base64, and a picture inside the text
// is base64 again, so raw pictures fit in about a third of that. sealToMany refuses a payload over LIMITS.payloadCap
// (err.tooBig), and the panel keeps to LIMITS.pictures and LIMITS.picturesBytes (picturesFit).
// Plain WebCrypto: runs in the page and in Node. By cl-1.crm.vault-app@SovereignWebsite.dinis, 2 Dec 2026. Apache-2.0.

export const LIMITS = Object.freeze({
  payload: 4_400_000, // the service's max_inline_payload (bytes of the base64 payload)
  payloadCap: 4_300_000, // what sealToMany allows, leaving room for the request's JSON around it
  pictures: 3, // at most this many screenshots in one message
  picturesBytes: 1_500_000, // their raw bytes together (each grows by about 2.4 times on the way to the payload)
});

const b64 = (bytes) => { let s = ''; const u = new Uint8Array(bytes); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(String(s)), (c) => c.charCodeAt(0));
const unpem = (pem) => unb64(String(pem || '').replace(/-----[^-]+-----/g, '').replace(/\s/g, ''));
const FP = /^sha256:[0-9a-f]{16}$/;

// The fingerprint pki.sgit.ai gives an encryption key: sha256 of its SPKI, the first 16 hex digits.
export async function encFp(pem) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', unpem(pem)));
  return 'sha256:' + Array.from(h.slice(0, 8), (x) => x.toString(16).padStart(2, '0')).join('');
}

// Seal `text` to every recipient ([{ encrypt: <PEM> }], duplicates once). Returns { payload, bytes, to: [fp] }.
export async function sealToMany(recipients, text) {
  const subtle = crypto.subtle, seen = new Set(), to = [];
  const aes = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const raw = await subtle.exportKey('raw', aes);
  for (const r of recipients || []) {
    if (!r?.encrypt) continue;
    const fp = await encFp(r.encrypt); if (seen.has(fp)) continue; seen.add(fp);
    const pub = await subtle.importKey('spki', unpem(r.encrypt), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
    to.push({ fp, w: b64(await subtle.encrypt({ name: 'RSA-OAEP' }, pub, raw)) });
  }
  if (!to.length) throw new Error('no recipients to seal to');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await subtle.encrypt({ name: 'AES-GCM', iv, tagLength: 128 }, aes, new TextEncoder().encode(String(text)));
  const payload = btoa(JSON.stringify({ v: 3, to, i: b64(iv), c: b64(c) }));
  if (payload.length > LIMITS.payloadCap) throw Object.assign(new Error(`too big to send: ${payload.length} bytes sealed, the most is ${LIMITS.payloadCap}. Remove a picture or use a smaller one.`), { tooBig: true, bytes: payload.length });
  return { payload, bytes: payload.length, to: to.map((x) => x.fp) };
}

// Open a v3 payload (base64, as appended) with this reader's RSA-OAEP private key (a CryptoKey that can decrypt) and
// its encryption fingerprint. Returns the text; throws when the payload is not v3 or not sealed to this key.
export async function openV3(privateKey, myFp, payload) {
  if (!FP.test(myFp || '')) throw new Error('not an encryption fingerprint');
  let env; try { env = JSON.parse(atob(String(payload))); } catch { throw new Error('not a sealed payload'); }
  if (!env || env.v !== 3 || !Array.isArray(env.to) || !env.i || !env.c) throw new Error('not a v3 envelope');
  const mine = env.to.find((x) => x?.fp === myFp); if (!mine) throw new Error('not sealed to this key');
  const raw = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, unb64(mine.w));
  const aes = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.i), tagLength: 128 }, aes, unb64(env.c)));
}

// Do these pictures fit (raw sizes in bytes)? { ok, why }.
export function picturesFit(sizes = []) {
  const n = sizes.length, total = sizes.reduce((a, b) => a + (Number(b) || 0), 0);
  if (n > LIMITS.pictures) return { ok: false, why: `at most ${LIMITS.pictures} pictures in one message` };
  if (total > LIMITS.picturesBytes) return { ok: false, why: `the pictures come to ${(total / 1e6).toFixed(1)} MB; at most ${(LIMITS.picturesBytes / 1e6).toFixed(1)} MB in one message` };
  return { ok: true, why: '' };
}
