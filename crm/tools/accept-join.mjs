#!/usr/bin/env node
// Accept a self-serve join: open one entry from the onboarding lane, check it, and make the member's files for the vault,
// the person record and their verified key (crm.key/1, how 'join'), so Share it can seal a vault to them.
// By cl-4.crm.onboarding@dinis, 3 Dec 2026 (the member-key fix had no caller: nothing in the site or tools accepted a join).
//
// The lane (me.js sendJoin) holds, per join, payload = btoa(seal(onboarding's encrypt key, body)), where body is
//   { signed: { key: <signing fp>, alg: 'ECDSA-P256-SHA256-P1363', sig }, entry_json }   and entry_json is a crm.join/1.
// Checks, all before anything is written: the entry's shape (checkJoin), that it signs as its own bundle's key, that the
// bundle's keys hash to its fingerprints, and, when a code is given, that it matches the code the person sent to Dinis
// (joinMatches). Then memberFile (crm/model/crm.mjs) makes the files and the key record is signed with this agent's key.
//
//   node crm/tools/accept-join.mjs --payload <file> --enc-key <file: PKCS8 DER> --vault <dir of the vault's files>
//        --case <case-xxxxxx> --code "<the code the person sent>" --sign-key <file: PKCS8 DER>
//        --from-bundle site/keys/<agent>.json --by <agent name> --out <dir>
//   (--body <file> in place of --payload and --enc-key when the entry is already opened.)
// Writes the files under --out at their vault paths, for the vault's keeper to commit; never into the vault itself.
// Prints paths and fingerprints only: never a key, never the person's typed name (it stays out of every vault).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const K = await import(pathToFileURL(join(ROOT, 'crm/vendor/pki/v0.2.28/keys.js')));
const { keyCode } = await import(pathToFileURL(join(ROOT, 'crm/vendor/pki/v0.2.28/message.js')));
const crm = await import(pathToFileURL(join(ROOT, 'crm/model/crm.mjs')));

// The lane's payload, opened with the onboarding agent's private encryption key: the body's text.
export async function openJoin(encPkcs8, payload) {
  let enc; try { enc = atob(String(payload).trim()); } catch { throw new Error('the payload is not base64'); }
  return (await K.unseal(encPkcs8, enc)).text;
}

// The checked crm.join/1 entry from a body, or an Error naming the first thing that does not check.
export async function checkedJoin(bodyText, code = null) {
  let body; try { body = JSON.parse(bodyText); } catch { throw new Error('the body is not JSON'); }
  const s = body?.signed;
  if (!s || typeof body.entry_json !== 'string' || Object.keys(body).length !== 2) throw new Error('the body is not { signed, entry_json }');
  if (s.alg !== 'ECDSA-P256-SHA256-P1363') throw new Error('the signature is not ECDSA-P256-SHA256-P1363');
  let entry; try { entry = JSON.parse(body.entry_json); } catch { throw new Error('entry_json is not JSON'); }
  const bad = crm.checkJoin(entry); if (bad.length) throw new Error(bad.join('; '));
  const b = entry.bundle;
  if (s.key !== b.signing_fingerprint) throw new Error('signed by another key than the one it carries');
  if ((await K.fingerprint(b.encrypt)) !== b.fingerprint || (await K.fingerprint(b.sign)) !== b.signing_fingerprint) throw new Error("the bundle's keys do not match its fingerprints");
  let sig; try { sig = K.unb64(s.sig); } catch { throw new Error('the signature is not base64'); }
  if (!(await K.verifyBytes(b.sign, sig, new TextEncoder().encode(body.entry_json)))) throw new Error('the signature does not check');
  if (code != null && !crm.joinMatches(entry, code)) throw new Error('the code does not match this join');
  return entry;
}

// The files for the vault: memberFile's, with the crm.key/1 record signed by this agent (signer: { bundle, sign: PKCS8 }).
export async function acceptJoin(v, entry, { caseId, id = crm.newId('p'), by, at, signer }) {
  const files = crm.memberFile(v, caseId, { id, fp: entry.bundle.signing_fingerprint, by, at, join: entry, verifier: keyCode(signer.bundle).code, verifier_fp: signer.bundle.signing_fingerprint });
  return Promise.all(files.map(async (f) => {
    if (f.record?.schema !== 'crm.key/1') return f;
    const record = await K.signStatement(f.record, signer.sign);
    return crm.keyFile(record);
  }));
}

// The vault's files as { path: text }, from a folder (a checkout of the vault).
export function readFolder(dir) {
  const out = {};
  const walk = (d) => { for (const n of readdirSync(d)) { if (n.startsWith('.')) continue; const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (n.endsWith('.json')) out[relative(dir, p)] = readFileSync(p, 'utf8'); } };
  walk(dir); return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };
  const need = (k) => opt(k) || (console.error(`accept-join: --${k} is needed`), process.exit(2));
  try {
    const bodyText = opt('body') ? readFileSync(opt('body'), 'utf8') : await openJoin(new Uint8Array(readFileSync(need('enc-key'))), readFileSync(need('payload'), 'utf8'));
    const entry = await checkedJoin(bodyText, need('code'));
    const b = JSON.parse(readFileSync(need('from-bundle'), 'utf8')), bundle = b.bundle || b;
    const signer = { bundle: { v: bundle.v, encrypt: bundle.encrypt, sign: bundle.sign, label: bundle.label, fingerprint: bundle.fingerprint, signing_fingerprint: bundle.signing_fingerprint }, sign: new Uint8Array(readFileSync(need('sign-key'))) };
    const at = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const files = await acceptJoin(crm.readVault(readFolder(need('vault'))), entry, { caseId: need('case'), by: need('by'), at, signer });
    const out = need('out');
    for (const f of files) { const p = join(out, f.path); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, f.text); console.log(`wrote ${f.path}`); }
    console.log(`member key ${entry.bundle.signing_fingerprint}, signed for by ${signer.bundle.signing_fingerprint}`);
  } catch (e) { console.error(`accept-join: not accepted: ${e.message}`); process.exit(1); }
}
