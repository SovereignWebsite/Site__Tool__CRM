#!/usr/bin/env node
// Answer a request sent from the CRM site's Requests page (send/): seal the answer to the browser that asked and list that
// browser in answers/index.json, so its Requests page fetches answers/<fp>.json (QA-009, org-task0077: a browser that is
// not listed fetches nothing, so a browser with no answers makes no request that 404s; the for/index.json pattern).
//   node crm/tools/answer-request.mjs --bundle <file: the request's signed.bundle as JSON> --text-file <file>
//        [--re "<what it answers>"] [--dir site/app/send/answers]
// The bundle is the one inside the opened request (crm.request/v1 signed.bundle): public keys only. Its keys must hash to
// its fingerprints. The answer is sealed with the page's own envelope (pki.sgit.ai v2: RSA-OAEP-SHA256 wrapping an
// AES-256-GCM key) to the browser's encryption key, so only that browser opens it; the file and the index hold nothing
// readable but fingerprints and times. Prints what it wrote, never the answer's text.
// Uses the vendored pki.sgit.ai library (v0.2.28, unedited). By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026.
// Apache-2.0.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const K = await import(pathToFileURL(join(ROOT, 'crm/vendor/pki/v0.2.28/keys.js')));
const FP = /^sha256:[0-9a-f]{16}$/;
const ABOUT = "The browser keys that have answers waiting (answers/<fp>.json, sealed to that browser). Fingerprints only. The keeper adds one when it writes that browser's first answer.";

// Seal `text` to `bundle`'s browser and add it to <dir>/<fp>.json, listing the browser in <dir>/index.json.
// Returns { file, fp, answers, listed } (no text).
export async function addAnswer({ dir, bundle, text, re = '', at = new Date().toISOString().replace(/\.\d+Z$/, 'Z') }) {
  if (!bundle || !FP.test(bundle.fingerprint || '') || !FP.test(bundle.signing_fingerprint || '')) throw new Error('the bundle has no fingerprints');
  if ((await K.fingerprint(bundle.encrypt)) !== bundle.fingerprint) throw new Error("the bundle's encryption key does not match its fingerprint");
  if ((await K.fingerprint(bundle.sign)) !== bundle.signing_fingerprint) throw new Error("the bundle's signing key does not match its fingerprint");
  if (/PRIVATE/.test(JSON.stringify(bundle))) throw new Error('the bundle holds a private part: refused');
  text = String(text || '').trim(); re = String(re || '').trim().slice(0, 200);
  if (!text) throw new Error('an answer needs text');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(at)) throw new Error('at is not an ISO time in whole seconds');
  const fp = bundle.signing_fingerprint.replace(':', '-');
  const enc = await K.seal(bundle, JSON.stringify({ at, ...(re ? { re } : {}), text }));
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${fp}.json`);
  const list = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
  if (!Array.isArray(list)) throw new Error(`${file} is not a list of answers`);
  list.push({ at, enc });
  writeFileSync(file, JSON.stringify(list, null, 2) + '\n');
  const ix = join(dir, 'index.json');
  const index = existsSync(ix) ? JSON.parse(readFileSync(ix, 'utf8')) : { about: ABOUT, fingerprints: [] };
  const listed = !(index.fingerprints || []).includes(fp);
  index.fingerprints = [...new Set([...(index.fingerprints || []), fp])].sort();
  writeFileSync(ix, JSON.stringify({ about: index.about || ABOUT, fingerprints: index.fingerprints }, null, 2) + '\n');
  return { file, fp, answers: list.length, listed };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };
  const need = (k) => opt(k) || (console.error(`answer-request: --${k} is needed`), process.exit(2));
  const b = JSON.parse(readFileSync(need('bundle'), 'utf8'));
  const r = await addAnswer({ dir: opt('dir') || join(ROOT, 'site/app/send/answers'), bundle: { encrypt: b.encrypt, sign: b.sign, label: b.label, fingerprint: b.fingerprint, signing_fingerprint: b.signing_fingerprint }, text: readFileSync(need('text-file'), 'utf8'), re: opt('re') });
  console.log(`answer ${r.answers} written to ${r.file}${r.listed ? `; ${r.fp} added to answers/index.json` : ''}`);
}
