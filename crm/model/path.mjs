// Priority on a person and the eight-step path (cl-2.crm.ux gen 3 and 4, cl-2.crm.designer gen 2, cl-2.crm.gmail and
// cl-2.crm.outreach gen 2, 8 Dec 2026). Kept out of crm.mjs to hold its size (cl-2.crm.qa's ratchet); runs the same in Node
// and the browser, next to crm.mjs (build-site copies both). By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.
import { personPath, outbox, threadOrg, isoSeconds, isPriorityPerson } from './crm.mjs';
export { isPriorityPerson };

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/;
const wIso = (t) => (ISO.test(t || '') ? isoSeconds(t) : '');
// Priority on a person (cl-2.crm.ux gen 3 and cl-2.crm.designer gen 2, 8 Dec 2026, from Dinis's brain dump: "the contacts,
// and the priority contacts"): an optional priority { on, by, at } on crm.person/1, written by the UI or an agent, who and
// when always said. Returns the one file to write. By cl-2.crm.llm-dev@dinis, 8 Dec 2026.
export function personPriorityFile(v, id, { on, by, at }) {
  const p = v.people.find((x) => x.id === id);
  if (!p) throw new Error(`no such person ${id}`);
  if (!String(by || '').trim()) throw new Error('say who set the priority');
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  const next = { ...p, priority: { on: !!on, by: String(by).trim(), at } };
  return [{ path: personPath(v, id), record: next, text: JSON.stringify(next, null, 2) + '\n' }];
}

// The path one person has come along, in one vocabulary for the person card and Admin's Where we are (cl-2.crm.ux gen 3,
// 21:39 and 21:55 UTC 8 Dec, data rules as it wrote them). Each step is ticked only from data, with the date it first held;
// where the data cannot tell, it is not done (the view says "not yet"), never guessed. Views may fold steps, never rename.
export const PATH_STEPS = [
  { id: 'contact-found', label: 'Contact found' },
  { id: 'message-defined', label: 'Message defined' },
  { id: 'draft-made', label: 'Draft made' },
  { id: 'sent', label: 'Sent' },
  { id: 'reply-received', label: 'Reply received' },
  { id: 'follow-up-drafted', label: 'Follow-up drafted' },
  { id: 'follow-up-sent', label: 'Follow-up sent' },
  { id: 'sale', label: 'Sale' },
];
const firstAt = (xs) => xs.filter(Boolean).map((t) => String(t)).filter((t) => !Number.isNaN(Date.parse(t))).sort((a, b) => Date.parse(a) - Date.parse(b))[0] || null;
// Draft made: an approved draft placed where it is sent: its sidecar drafts/<id>.placed.json { v: 1, draft_id, where:
// 'gmail' | 'linkedin' | 'other', at, by, draft_sha256, ref? } (cl-2.crm.gmail and outreach gen 2: a field inside the draft
// would void its sign-off, which hashes the draft); a send also proves it.
export function pathSteps(v, id) {
  const p = v.people.find((x) => x.id === id);
  const done = (at) => ({ done: !!at, at: at || null });
  if (!p) return PATH_STEPS.map((s) => ({ ...s, done: false, at: null }));
  const mine = outbox(v).filter((o) => o.draft.crm?.person === id);
  const approvedAt = mine.filter((o) => o.approved).map((o) => o.approved.signed_at);
  const msgs = (v.threads || []).filter((t) => threadOrg(v, t)?.person === id)
    .flatMap((t) => (t.messages || []).map((m) => v.messages?.get?.(m)).filter(Boolean));
  const outs = [...msgs.filter((m) => m.direction === 'outbound').map((m) => m.date), ...mine.filter((o) => o.sent).map((o) => o.sent.sent_at),
    ...(v.actions || []).filter((a) => a.person === id && a.direction === 'out' && ['email', 'linkedin'].includes(a.kind)).map((a) => a.at)].filter(Boolean)
    .sort((a, b) => Date.parse(a) - Date.parse(b));
  const ins = [...msgs.filter((m) => m.direction === 'inbound').map((m) => m.date),
    ...(v.actions || []).filter((a) => a.person === id && a.direction === 'in').map((a) => a.at)].filter(Boolean);
  const sent = outs[0] || null;
  const reply = sent ? firstAt(ins.filter((t) => Date.parse(t) > Date.parse(sent))) : null;
  // U1 (outreach gen 2): a placement counts only for the text that was signed off: its draft_sha256 equals the latest
  // sign-off's. One from before the sign-off, or from an earlier text signed off again, does not.
  const placedAt = (o) => (v.placements || []).filter((x) => x?.draft_id === o.draft.id && x.draft_sha256 && x.draft_sha256 === o.approved?.draft_sha256).map((x) => x.at);
  const placed = firstAt(mine.filter((o) => o.approved).flatMap((o) => [...placedAt(o), o.sent?.sent_at]));
  const fuDrafted = sent ? firstAt(approvedAt.filter((t) => Date.parse(t) > Date.parse(reply || sent))) : null;
  const lead = (v.leads || []).find((l) => l.org === p.org);
  const at = {
    'contact-found': p.added_at || firstAt([p.met]) || (p ? 'known' : null),
    'message-defined': firstAt(approvedAt),
    'draft-made': placed,
    'sent': sent,
    'reply-received': reply,
    'follow-up-drafted': fuDrafted,
    'follow-up-sent': outs[1] || null,
    'sale': lead?.stage === 'won' ? (lead.updated_at || 'known') : null,
  };
  return PATH_STEPS.map((s) => { const a = at[s.id]; return { ...s, ...done(a), at: a && a !== 'known' ? a : null }; });
}

// U2 (outreach gen 2): what is wrong with each placement, as warnings (a placement is never a record the page relies on).
export function placementWarnings(v) {
  const w = [], ids = new Set((v.outbox || []).map((d) => d.id));
  for (const [i, x] of (v.placements || []).entries()) {
    const who = `placement ${x?.draft_id || i + 1}`;
    if (x?.v !== 1) w.push(`${who}: v must be 1`);
    if (!ids.has(x?.draft_id)) w.push(`${who}: names no draft in the outbox`);
    if (!['gmail', 'linkedin', 'other'].includes(x?.where)) w.push(`${who}: where must be gmail, linkedin or other`);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(x?.at || '')) w.push(`${who}: at must be a whole ISO time`);
    if (!String(x?.by || '').trim()) w.push(`${who}: by is missing`);
    if (!/^[0-9a-f]{64}$/.test(x?.draft_sha256 || '')) w.push(`${who}: draft_sha256 is missing (it ties the placement to the text signed off)`);
    if (x?.ref != null && typeof x.ref !== 'string' && (typeof x.ref !== 'object' || Array.isArray(x.ref))) w.push(`${who}: ref must be a string or an object`);
  }
  return w;
}
