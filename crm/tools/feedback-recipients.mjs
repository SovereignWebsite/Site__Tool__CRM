#!/usr/bin/env node
// Who feedback is sealed to (org-task0089; Dinis, org-dec00060, 2 Dec 2026 about 13:30 UTC: "Agents get everything").
// crm/team/feedback-recipients.json names them: people by their pki.sgit.ai register record, each checked from a root
// pinned in that file (trustFrom), and agents by their published key under crm/team/keys/. The build (build-site.mjs)
// calls buildRecipients and publishes the result as feedback/recipients.json: public keys and fingerprints only.
// A person's key is never typed in: their record's signed statements are kept under crm/team/register/ (copied from the
// register with `pull`), and the build reads them with the vendored directory.js and refuses any that do not check.
//   node crm/tools/feedback-recipients.mjs pull <sha256:fp>   copy that record's statements from pki.sgit.ai
//   node crm/tools/feedback-recipients.mjs check              print who the build would seal to, or why not
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 2 Dec 2026. Apache-2.0.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const D = await import(pathToFileURL(join(ROOT, 'crm/vendor/pki/v0.2.28/directory.js')));
const FP = /^sha256:[0-9a-f]{16}$/;
const REGISTER = 'https://pki.sgit.ai/directory/index.json';
const recordFile = (root, fp) => join(root, 'crm/team/register', fp.replace(':', '-') + '.json');

// A person from their kept register record, trusted from the pinned root. { ok, why, recipient? }.
export async function personFromRegister(statements, fp, pin) {
  if (!FP.test(fp || '') || !FP.test(pin || '')) return { ok: false, why: 'no fingerprint or no pinned root' };
  const rec = await D.readRecord(statements, { dir: fp });
  if (!rec.ok) return { ok: false, why: `${fp}: the record does not check (${rec.problems.join('; ')})` };
  if (rec.revoked) return { ok: false, why: `${fp}: the identity is revoked` };
  if (rec.identity?.body?.kind !== 'person') return { ok: false, why: `${fp}: not a person's record` };
  const t = D.trustFrom(D.graph([rec], { anchors: [pin] }), fp, pin);
  if (!t.ok) return { ok: false, why: `${fp}: ${t.why}` };
  return { ok: true, why: t.why, recipient: { kind: 'person', name: rec.name, fp, enc_fp: rec.bundle.fingerprint, encrypt: rec.bundle.encrypt, from: `pki.sgit.ai register, ${t.why}` } };
}

// The recipients file the build publishes. Never throws for one bad entry: it is left out and named in `skipped`.
export async function buildRecipients(root = ROOT) {
  const cfg = JSON.parse(readFileSync(join(root, 'crm/team/feedback-recipients.json'), 'utf8'));
  const out = [], skipped = [];
  for (const p of cfg.people || []) {
    const f = recordFile(root, p.fp);
    if (!existsSync(f)) { skipped.push(`${p.fp}: no kept record (run: node crm/tools/feedback-recipients.mjs pull ${p.fp})`); continue; }
    const r = await personFromRegister(JSON.parse(readFileSync(f, 'utf8')).statements, p.fp, cfg.pinned_root);
    if (r.ok) out.push(r.recipient); else skipped.push(r.why);
  }
  for (const a of cfg.agents || []) {
    const f = join(root, 'crm/team/keys', `${a}.json`);
    if (!existsSync(f)) { skipped.push(`${a}: no published key under crm/team/keys/`); continue; }
    const k = JSON.parse(readFileSync(f, 'utf8'));
    if (!k.encrypt || !FP.test(k.fingerprint || '')) { skipped.push(`${a}: the key file has no encryption key`); continue; }
    out.push({ kind: 'agent', name: k.agent || k.label || a, fp: k.signing_fingerprint, enc_fp: k.fingerprint, encrypt: k.encrypt, from: `crm/team/keys/${a}.json` });
  }
  return { about: 'Who feedback is sealed to (org-dec00060: Dinis and the team\'s agents, text and screenshots). Public keys only. Built from crm/team/feedback-recipients.json.', pinned_root: cfg.pinned_root, recipients: out, skipped };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'pull') {
    if (!FP.test(arg || '')) { console.error('feedback-recipients: pull needs a sha256:<16 hex> fingerprint'); process.exit(2); }
    const index = await (await fetch(REGISTER, { cache: 'no-store' })).json();
    const r = (index.records || []).find((x) => x.fp === arg && !x.fixture);
    if (!r) { console.error(`feedback-recipients: ${arg} is not in the register`); process.exit(1); }
    const rec = await D.readRecord(r.statements, { dir: arg });
    if (!rec.ok) { console.error(`feedback-recipients: the record does not check: ${rec.problems.join('; ')}`); process.exit(1); }
    mkdirSync(join(ROOT, 'crm/team/register'), { recursive: true });
    writeFileSync(recordFile(ROOT, arg), JSON.stringify({ about: `${rec.name}'s pki.sgit.ai register record: its signed statements, copied unchanged from ${REGISTER}. The build checks the signatures; this copy is not trusted on its own.`, fp: arg, pulled_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), statements: r.statements }, null, 2) + '\n');
    console.log(`kept ${rec.name} (${arg}): ${r.statements.length} statements`);
  } else if (cmd === 'check') {
    const b = await buildRecipients();
    for (const r of b.recipients) console.log(`${r.kind} ${r.name} ${r.enc_fp} (${r.from})`);
    for (const s of b.skipped) console.log(`skipped: ${s}`);
    process.exit(b.recipients.length ? 0 : 1);
  } else { console.error('usage: feedback-recipients.mjs pull <fp> | check'); process.exit(2); }
}
