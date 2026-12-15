// F5, F8 (read side) and F4 (Dinis, 15 Dec 2026, relayed by cl-2.crm.workflow gen 1: "I also want to understand everything I
// know about a particular person"): one person's page gathers everything the vault holds about them, first what was
// captured on each day (R39-1's debriefs: the day record and notes.md, as allDebriefs reads them; their other files by name
// only, the R39-1 rule), then the events met at, the emails made for them and their mail threads. It adds no reader: notes
// text comes only from R39-1's v.day_text. Read only, from data only; nothing here writes, and none of it goes to Ask or the
// agent tools (only counts do). Runs the same in Node and the browser (build-site copies it next to crm.mjs).
// By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026. Apache-2.0.
import { outbox, contacts } from './crm.mjs';
import { dayData, gatherings, gatheringPeople } from './events.mjs';
import { allDebriefs, splitQuestions } from './debriefs.mjs';

const SLUG = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/; // a person's id: the event agents' slug, or an older id like p-b8370a6d
const IMAGE = /\.(png|jpe?g|webp|gif)$/i;
// record.json fields that only say what the file is, or that the debrief already shows; the rest is shown as it is.
const QUIET = new Set(['id', 'schema', 'v', 'name', 'role', 'org', 'day', 'source', 'added_by', 'added_at']);

// record.json as label and value pairs, in the file's own order: strings and numbers as they are, lists of strings one per
// line, anything else as compact JSON. Never guessed, never reworded.
export function recordFields(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return [];
  return Object.entries(r).filter(([k, x]) => !QUIET.has(k) && x !== null && x !== '' && !(Array.isArray(x) && !x.length)).map(([k, x]) => ({
    key: k,
    value: typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean' ? String(x) : Array.isArray(x) && x.every((y) => typeof y === 'string') ? x.join('\n') : JSON.stringify(x),
  }));
}

// The photo a day record names (source.photo, relative to the day folder: photos/09-badge-<slug>.jpg), as a vault path, or
// null. Only a plain relative path inside that day folder counts.
// crm.security P2-1: only from the day's shared photos/ folder (where the badge photos are) or this person's own folder, never
// another person's.
export function recordPhoto(day, r, slug = '') {
  const p = r && typeof r === 'object' && r.source && typeof r.source === 'object' ? r.source.photo : null;
  if (typeof p !== 'string' || !IMAGE.test(p) || p.startsWith('/') || p.split('/').some((s) => !s || s === '.' || s === '..') || /[\u0000-\u001f\\]/.test(p)) return null;
  if (!p.startsWith('photos/') && !(slug && p.startsWith(`people/${slug}/`))) return null;
  return `days/${day}/${p}`;
}

// Everything the vault holds about one person. person is the top-level people/<id>.json (null when only day folders know
// them); days newest first, one per day folder or debrief; events every gathering whose people include them; emails the
// outbox drafts made for them; threads their mail threads, as Contacts counts them.
export function personDossier(v, id) {
  if (!v || typeof id !== 'string' || !SLUG.test(id)) return null;
  const person = (v.people || []).find((p) => p.id === id) || null;
  const folders = new Map(dayData(v).days.filter((d) => d.slug === id).map((d) => [d.day, d]));
  const debriefs = new Map(allDebriefs(v).filter((d) => d.kind === 'person' && d.slug === id).map((d) => [d.date, d]));
  const dates = [...new Set([...folders.keys(), ...debriefs.keys()])].sort().reverse();
  const days = dates.map((day) => {
    const f = folders.get(day) || null, d = debriefs.get(day) || null, sp = d && typeof d.text === 'string' ? splitQuestions(d.text) : null;
    return {
      day, path: `days/${day}/people/${id}/`, debrief: !!d,
      error: d?.error || f?.error || '', fields: recordFields(f?.record), photo: recordPhoto(day, f?.record, id),
      text: sp ? sp.debrief : null, questions: sp ? sp.questions : '', textError: d?.textError || '',
      other: d ? d.other : (f?.files || []).filter((n) => n !== 'record.json' && n !== 'notes.md').map((name) => ({ name, kind: 'file' })),
      added: d?.since?.items?.length || 0,
    };
  });
  if (!person && !days.length) return null;
  const first = [...debriefs.values()].sort((a, b) => b.date.localeCompare(a.date))[0] || {};
  const c = person ? contacts(v).find((x) => x.id === id) : null;
  const events = gatherings(v).filter((g) => gatheringPeople(v, g.id).some((m) => m.slug === id)).map((g) => ({ id: g.id, name: g.name, starts: g.starts, ends: g.ends, derived: g.derived }));
  // E1: each email's state and where it is now. A placement counts only when it names the text signed off (V, path.mjs).
  const placedAt = (r) => (v.placements || []).filter((x) => x?.draft_id === r.draft.id && x.where === 'gmail' && /^[0-9a-f]{64}$/.test(x.draft_sha256 || '') && x.draft_sha256 === r.approved?.draft_sha256).map((x) => String(x.at || '')).sort()[0] || '';
  const emails = outbox(v).filter((r) => r.draft.crm?.person === id).map((r) => ({ id: r.draft.id, subject: r.draft.subject || '', state: r.state, created_at: r.draft.created_at || '', placed_at: r.state === 'approved' ? placedAt(r) : '', sent_at: r.sent?.sent_at || '' }));
  const threads = (v.threads || []).filter((t) => t.person === id || (person && (t.participants || []).some((a) => (person.emails || []).includes(a))))
    .map((t) => ({ id: t.id, subject: t.subject || '', last_date: t.last_date || '' })).sort((a, b) => String(b.last_date).localeCompare(String(a.last_date)));
  return {
    id,
    name: person?.name || first.name || id,
    role: person?.role || first.role || '',
    org: person?.org || null,
    org_name: c?.org_name || first.org_text || '',
    email: c?.email || null,
    person, days, events, emails, threads,
  };
}

// For Ask and the agent tools: counts only, never a day file's text (security R38-2a-1 and R39-1's rule, kept on this page).
export function personAskRecord(v, id) {
  const d = personDossier(v, id);
  if (!d) return null;
  return { name: d.name, company: d.org_name || '', days_captured: d.days.length, debriefs: d.days.filter((x) => x.debrief && x.text !== null).length, events: d.events.length, emails: d.emails.length, threads: d.threads.length };
}

// crm.security E2-1: a thread's subject is written by whoever sent the mail, so Ask gets it cut to 200 characters with
// characters that do not show marked, and named as the sender's words; with the count and the date, nothing else.
const HIDDEN_RE = /[\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;
export function threadAskRecord(v, id) {
  const t = threadDossier(v, id);
  if (!t) return null;
  return { subject_as_the_sender_wrote_it: t.subject.replace(HIDDEN_RE, (c) => `[U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}]`).slice(0, 200), messages: t.messages.length, last_date: t.last_date };
}

export const personHref = (id) => `#/person/${encodeURIComponent(id)}`;

// E2 (F10): one mail thread, headers only: subject, who took part, and per message who it was from, when, its subject and the
// mail cell's verdict. No message text: no page of the CRM web shows mail text yet, and that waits on crm.security's rules.
const THREAD_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
export function threadDossier(v, id) {
  if (!v || typeof id !== 'string' || !THREAD_ID.test(id)) return null;
  const t = (v.threads || []).find((x) => x.id === id);
  if (!t) return null;
  const s = (x, n = 300) => (typeof x === 'string' ? x.slice(0, n) : '');
  const msgs = (Array.isArray(t.messages) ? t.messages : []).map((mid) => {
    const m = v.messages instanceof Map ? v.messages.get(mid) : null;
    if (!m) return { id: s(mid, 128), missing: true };
    return { id: m.id, from: s(m.from?.name, 200), address: s(m.from?.address, 320), date: s(m.date, 40), subject: s(m.subject), verdict: s(m.verdict, 40) };
  }).sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  const byMail = (v.people || []).find((p) => (t.participants || []).some((a) => (p.emails || []).includes(a)));
  const person = (v.people || []).find((p) => p.id === t.person) || byMail || null;
  return { id: t.id, subject: s(t.subject), participants: (t.participants || []).filter((x) => typeof x === 'string').map((x) => x.slice(0, 320)), last_date: s(t.last_date, 40), person: person ? { id: person.id, name: s(person.name, 200) || person.id, org: person.org || null } : null, messages: msgs };
}
