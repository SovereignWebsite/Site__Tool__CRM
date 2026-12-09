// G1 Add to Gmail, as pure functions over a vault read (crm.mjs readVault), so tests run them with made-up mail.
// An Outbox draft (drafts/<id>.json, v:1, signed off in drafts/<id>.approved.json) becomes a Gmail draft only after the
// page checks, again, in this browser: the sign-off is good for these exact bytes (signoff.mjs verifyApproval, against
// keys pinned from the vault's verified key records), the person still has a recorded basis for email
// (crm.mjs draftBasisProblems), and the Gmail tool's own sending rules pass (gmail-send.js problems). The person sees the
// exact email first. What the page writes back is drafts/<id>.placed.json (the shape agreed with cl-2.crm.llm-dev patch U
// f923abc and cl-2.crm.outreach), never the draft itself, which the sign-off hashes.
// By cl-2.crm.gmail@dinis gen 2, 9 Dec 2026. Apache-2.0.
import { readVault, outbox, draftBasisProblems, gmailMeta } from './crm.mjs';
import { messageOf, problems as gmailProblems, rawMessage } from './gmail-send.js';
import { verifyApproval, draftHash, draftProblems, fingerprint } from './signoff.mjs';
import { parseKeyCode } from './vendor/pki/v0.2.28/message.js';

const ISO = (d) => d.toISOString().replace(/\.\d+Z$/, 'Z');
const unpemDer = (pem) => Uint8Array.from(atob(String(pem).replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));

// The signing keys this page trusts for sign-offs: only the approvers pinned in config.mjs (APPROVERS, in the signed
// repository; security's G1-1). The vault supplies the key itself (crm/keys/<person>.json, crm.key/1, read from its key
// code), kept only if its fingerprint is pinned and the code really is that key. Anyone who can write the vault can add
// a key record, so a record alone never makes a signer. extra: keys the host adds, also only if pinned.
export async function pinnedKeys(V, approvers, extra = []) {
  const allowed = new Set((approvers || []).filter((f) => /^sha256:[0-9a-f]{16}$/.test(f)));
  const out = extra.filter((k) => allowed.has(k.fingerprint));
  for (const k of V?.keys || []) {
    if (k?.schema !== 'crm.key/1' || !allowed.has(k.fp) || out.some((o) => o.fingerprint === k.fp)) continue;
    const b = await parseKeyCode(k.code).catch(() => null);
    if (!b || b.signing_fingerprint !== k.fp) continue;
    const spki = unpemDer(b.sign);
    if ((await fingerprint(spki)) !== k.fp) continue;
    const who = (V.people || []).find((p) => p.id === k.person)?.name || k.person;
    out.push({ fingerprint: k.fp, spki, name: `${who} (${k.fp})` });
  }
  return out;
}

// Everything G1 needs to show and place one draft: { row, message, raw, problems, signer }. problems empty means the
// person may press Add to Gmail.
export async function addCheck(V, id, pinned) {
  const row = outbox(V).find((r) => r.draft.id === id);
  if (!row) return { problems: [`no Outbox draft ${id} in this vault`] };
  const d = row.draft, problems = [];
  const m = messageOf(gmailMeta(d), d.text);
  problems.push(...draftProblems(d));
  if (d.attachments?.length) problems.push('it has attachments, which Add to Gmail does not carry yet');
  if (row.state === 'sent') problems.push('it is already sent');
  let signer = null;
  if (!row.approved) problems.push('it is not signed off');
  else {
    const c = await verifyApproval(d, row.approved, pinned, row.approved.batch_id);
    if (c.ok) signer = c.signer; else problems.push(`its sign-off fails: ${c.reason}`);
  }
  problems.push(...draftBasisProblems(V, d));
  problems.push(...gmailProblems(m, { sentToday: 0 }));
  const placed = placedFor(V, id);
  if (placed.length) problems.push(`it is already in Gmail (placed ${placed[0].at})`);
  return { row, message: m, raw: problems.length ? '' : rawMessage(m), problems: [...new Set(problems)], signer };
}

// The record written after drafts.create: drafts/<id>.placed.json.
export async function placedFile(row, res, { by, at = new Date() }) {
  if (!by) throw new Error('set your name first');
  if (!res?.id || !res?.message?.id) throw new Error('Gmail did not return the draft');
  const record = { v: 1, draft_id: row.draft.id, where: 'gmail', at: typeof at === 'string' ? at : ISO(at), by, ref: { gmail_draft_id: res.id, gmail_message_id: res.message.id, ...(res.message.threadId ? { gmail_thread_id: res.message.threadId } : {}) }, draft_sha256: await draftHash(row.draft) };
  return { path: `drafts/${row.draft.id}.placed.json`, record, text: JSON.stringify(record, null, 2) + '\n' };
}

// After Remove from Gmail: the placed record goes too (the page shows this before it writes it).
export const unplacedFile = (id) => ({ path: `drafts/${id}.placed.json`, text: null });

// The placements this vault records, newest first; for one draft with id.
export const placedFor = (V, id = null) => (V?.placed || []).filter((p) => p?.where === 'gmail' && (!id || p.draft_id === id)).sort((a, b) => String(b.at).localeCompare(String(a.at)));
export const PLACED = /^drafts\/[^/]+\.placed\.json$/;
const parse = (t) => { try { return typeof t === 'string' ? JSON.parse(t) : t; } catch { return null; } };
// The vault as this page reads it: the CRM's own read (crm.mjs readVault, which leaves placed records out of the Outbox),
// plus placed: the drafts/<id>.placed.json records (kept here, not in readVault, whose read is frozen in /api/v1/).
export const readGmailVault = (files) => ({ ...readVault(files), placed: Object.keys(files).filter((p) => PLACED.test(p)).sort().map((p) => parse(files[p])).filter((x) => x && x.v === 1) });
