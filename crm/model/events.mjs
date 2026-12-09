// R38, follow-up at scale (Dinis, 9 Dec 2026 ~14:08 UTC, day 2 of Black Hat Europe, via cl-2.crm.blackhat-eu.day2:
// "This is all about communication flow now"; flows by cl-2.crm.ux gen 4, Site__Agent__UX 8ba86a5). An event as a thing
// (L1), the people met at it, and five strands per person (L2), all read only: every state comes from data, never guessed.
// Kept out of crm.mjs to hold its size; runs the same in Node and the browser (build-site copies it next to crm.mjs).
// By cl-2.crm.llm-dev@dinis gen 6, 9 Dec 2026. Apache-2.0.
import { outbox, isoSeconds, registerPageView } from './crm.mjs';
import { pathSteps } from './path.mjs';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/; // the event agents' slugs, also the shared people/<slug>.json id
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?Z$/;

// What readVault kept (v.day_files: path to .json text, other files by name only), read once per vault: event records,
// day folders and every path that could not be used, so nothing under days/ or crm/gatherings/ is dropped silently (qa Q11,
// Q12). A day counts only when it is a real date (Q14).
const realDay = (d) => DAY.test(d || '') && !Number.isNaN(Date.parse(d + 'T00:00:00Z')) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
const parse = (t) => { try { return { record: typeof t === 'string' ? JSON.parse(t) : t }; } catch (e) { return { error: e?.name || 'Error' }; } };
const READ = new WeakMap();
const dayMs = (d) => Date.parse(d + 'T00:00:00Z');
const plusDays = (d, n) => new Date(dayMs(d) + n * 864e5).toISOString().slice(0, 10);
export function dayData(v) {
  if (READ.has(v)) return READ.get(v);
  const out = { records: [], unreadable: [], days: [], skipped: [], dues: new Map(), badDues: [] }, days = new Map(), files = v.day_files || {};
  for (const p of Object.keys(files).sort()) {
    const g = /^crm\/gatherings\/([^/]+)\.json$/.exec(p);
    if (g) { const r = parse(files[p]); r.error ? out.unreadable.push({ path: p, error: r.error }) : out.records.push({ ...(r.record && typeof r.record === 'object' ? r.record : {}), __path: p }); continue; }
    const fu = /^crm\/follow-up\/([^/]+)\/([^/]+)\.json$/.exec(p);
    if (fu) { const r = parse(files[p]), why = r.error ? 'it could not be read' : dueProblem(r.record, fu[1], fu[2]);
      if (why) out.badDues.push({ path: p, why }); else out.dues.set(`${fu[1]}/${fu[2]}`, r.record); continue; }
    if (p.startsWith('crm/follow-up/')) { out.skipped.push({ path: p, why: 'A file among the due dates is not a due date' }); continue; }
    if (p.startsWith('crm/gatherings/')) { out.skipped.push({ path: p, why: 'A file among the event records is not an event record' }); continue; }
    const m = /^days\/([^/]+)\/people\/([^/]+)\/([^/]+)$/.exec(p);
    if (!m) { if (/^days\/[^/]+\/people\//.test(p)) out.skipped.push({ path: p, why: 'A file is nested deeper than a person\'s folder' }); continue; }
    if (!realDay(m[1])) { out.skipped.push({ path: p, folder: `days/${m[1]}/`, why: 'A folder is not a date' }); continue; }
    if (!SLUG.test(m[2])) { out.skipped.push({ path: p, folder: `days/${m[1]}/people/${m[2]}/`, why: 'A folder is not named like a person (lower case letters, digits and -)' }); continue; }
    const k = `${m[1]}/${m[2]}`, d = days.get(k) || { day: m[1], slug: m[2], record: null, files: [] };
    d.files.push(m[3]);
    if (m[3] === 'record.json') { const r = parse(files[p]); if (r.error) d.error = r.error; else d.record = r.record; }
    days.set(k, d);
  }
  out.days = [...days.values()];
  READ.set(v, out);
  return out;
}

// An event record, crm/gatherings/<id>.json, schema crm.gathering/1 (crm.event/1 is the page's observability event):
// { schema, id, name, starts, ends (YYYY-MM-DD, inclusive), where?, added_by, added_at }. Its people are the day folders
// days/<date>/people/<slug>/ whose date falls in starts..ends (the event agents' layout: record.json, notes.md, draft.md).
// Each line leads with plain words and ends with the path (ux gen 5, 9 Dec 14:54 UTC); no error names (they go to the
// console). A folder the reader skips is said once, not once per file in it.
export function gatheringWarnings(v) {
  const w = [], dd = dayData(v);
  for (const u of dd.unreadable) w.push(`An event record could not be read: ${u.path}`);
  for (const g of dd.records) {
    const why = [];
    if (g.schema !== 'crm.gathering/1') why.push('its schema is not crm.gathering/1');
    if (!ID.test(g.id || '')) why.push('its id is not letters, digits, - or _');
    if (!String(g.name || '').trim()) why.push('it has no name');
    if (!DAY.test(g.starts || '') || !DAY.test(g.ends || '')) why.push('its dates are not YYYY-MM-DD');
    else if (g.ends < g.starts) why.push('it ends before it starts');
    if (!String(g.added_by || '').trim()) why.push('it does not say who added it');
    if (!ISO.test(g.added_at || '')) why.push('its time added is not an ISO time');
    if (why.length) w.push(`An event record ${usable(g) ? 'is incomplete' : 'is not used'} (${why.join('; ')}): ${g.__path}`);
  }
  for (const b of dd.badDues) w.push(`A due date is not used (${b.why}): ${b.path}`);
  // crm.security gen 4 (7): a due date for an event the vault does not hold, or for someone not met at it, is said, not used.
  const gs = gatherings(v);
  for (const k of dd.dues.keys()) { const [e, slug] = k.split('/'), g = gs.find((x) => x.id === e);
    if (!g) w.push(`A due date is for an event this vault does not hold: crm/follow-up/${k}.json`);
    else if (!gatheringPeople(v, e).some((m) => m.slug === slug)) w.push(`A due date is for someone not met at this event: crm/follow-up/${k}.json`); }
  const fu = v.manifest?.follow_up;
  if (fu != null && !followUpGap(v)) w.push('The follow-up gap in the vault settings is not used (it needs due_after, a whole number of days from 0 to 365, and unit "days" or "working days"): manifest.json');
  const seen = new Set();
  for (const s of dd.skipped) { const k = s.folder || s.path; if (!seen.has(k)) { seen.add(k); w.push(`${s.why}: ${k}`); } }
  return w;
}

const usable = (g) => g?.schema === 'crm.gathering/1' && ID.test(g.id || '') && DAY.test(g.starts || '') && DAY.test(g.ends || '') && g.ends >= g.starts;

// The events the vault holds. Day folders no event record covers make events of their own, read from the folders
// (named by their dates, ux gen 4: a vault's name means nothing in an event list) and holding only those days
// (ux gen 5 W4: nobody vanishes when an event record covers some days and not others). Dinis sees his people now, and
// the view asks for the record rather than inventing a name or dates.
export function gatherings(v) {
  const ok = dayData(v).records.filter(usable)
    .map((g) => ({ id: g.id, name: String(g.name || g.id), starts: g.starts, ends: g.ends, where: g.where ? String(g.where) : '', derived: false, source: { by: g.added_by || '', at: g.added_at || '' } }))
    .sort((a, b) => a.starts.localeCompare(b.starts) || a.name.localeCompare(b.name));
  const days = [...new Set(dayData(v).days.map((d) => d.day))].sort().filter((d) => !ok.some((g) => d >= g.starts && d <= g.ends));
  // qa Q16: one derived event per run of consecutive days, so a derived span never contains a real event. Its id comes
  // from its first day (days-YYYY-MM-DD), so it stays the same when other days come and go and Dinis's due dates
  // (crm/follow-up/<event-id>/) stay with it; '_' first if a record took that id (a record id may not start with '_').
  const runs = [];
  for (const d of days) { const r = runs.at(-1); if (r && plusDays(r.at(-1), 1) === d) r.push(d); else runs.push([d]); }
  return [...ok, ...runs.map((r) => { const id = `days-${r[0]}`;
    return { id: ok.some((g) => g.id === id) ? `_${id}` : id, name: derivedName(r[0], r.at(-1)), starts: r[0], ends: r.at(-1), days: r, where: '', derived: true, source: { by: 'the day folders', at: '' } }; })];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayWords = (d) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
// "Event on 9 Dec 2026 (no event record yet)", or "Event, 9 to 10 Dec 2026 (no event record yet)" across days.
export function derivedName(a, b) {
  if (a === b) return `Event on ${dayWords(a)} (no event record yet)`;
  const [da, db] = [dayWords(a), dayWords(b)], same = a.slice(0, 7) === b.slice(0, 7);
  return `Event, ${same ? Number(a.slice(8, 10)) : a.slice(0, 4) === b.slice(0, 4) ? da.slice(0, -5) : da} to ${db} (no event record yet)`;
}

// The people met at one event: one entry per slug (a person met on two days is one entry, their first day kept, every
// day listed; the first record.json that parses is kept). The shared record people/<slug>.json is joined by slug; record.json is the day agent's (bh.person/1).
export function gatheringPeople(v, id) {
  const g = gatherings(v).find((x) => x.id === id);
  if (!g) return [];
  const bySlug = new Map();
  for (const d of dayData(v).days.filter((x) => (g.days ? g.days.includes(x.day) : x.day >= g.starts && x.day <= g.ends)).sort((a, b) => a.day.localeCompare(b.day))) {
    const had = bySlug.get(d.slug), errors = d.error ? [`${d.day}: ${d.error}`] : [];
    if (had) { had.days.push(d.day); had.errors.push(...errors); had.record ||= d.record; for (const f of d.files) if (!had.files.includes(`${d.day}/${f}`)) had.files.push(`${d.day}/${f}`); continue; }
    bySlug.set(d.slug, { slug: d.slug, day: d.day, days: [d.day], record: d.record, errors, files: d.files.map((f) => `${d.day}/${f}`), person: (v.people || []).find((p) => p.id === d.slug) || null });
  }
  // The first record that parses is kept (qa Q13); errors stay per day, said only when no day's record could be read.
  return [...bySlug.values()].map((m) => ({ ...m, error: m.record ? '' : m.errors.join('; ') }));
}

// The five strands (ux gen 4, section 1) and their states. Labels are the view's words.
export const STRANDS = [
  { id: 'debrief', label: 'Debrief' },
  { id: 'articles', label: 'Articles' },
  { id: 'follow-up', label: 'Follow-up' },
  { id: 'materials', label: 'Materials' },
  { id: 'status', label: 'Status' },
];
export const STRAND_STATES = [
  { id: 'none', label: 'none yet' },
  { id: 'making', label: 'being made' },
  { id: 'waiting', label: 'waiting for you' },
  { id: 'ready', label: 'ready' },
  { id: 'sent', label: 'sent' },
  { id: 'unreadable', label: 'could not be read' },
];
const base = (f) => f.slice(f.lastIndexOf('/') + 1);
const isArticle = (f) => /^article-[^/]*\.md$/.test(base(f));
const isMaterial = (f) => /\.(svg|png|jpg|jpeg|pdf|pptx|html)$/i.test(base(f)) || /^(deck|page|infographic)-[^/]*\.md$/.test(base(f));
const isDraft = (f) => /^draft(-[^/]*)?\.md$/.test(base(f));
const stamp = (r) => ({ by: String(r?.added_by || ''), at: String(r?.added_at || '') });

// One person's strands at one event. Read only: nothing here is ticked or written. Until articles and materials are
// records (R38-5, R38-6), files the event agent left in the folder count as proposals waiting for Dinis.
export function strands(v, m) {
  const src = stamp(m.record), mine = m.person ? outbox(v).filter((o) => o.draft.crm?.person === m.person.id) : [];
  const has = (name) => m.files.some((f) => base(f) === name);
  const debrief = m.error ? { state: 'unreadable', why: 'The record could not be read. Ask the event agent to save it again.' }
    : has('notes.md') ? { state: 'ready', why: 'record and notes in the folder' }
    : m.record ? { state: 'making', why: 'record only, no notes yet' } : { state: 'none', why: 'no record yet' };
  const arts = m.files.filter(isArticle), mats = m.files.filter(isMaterial);
  const articles = arts.length ? { state: 'waiting', why: `${arts.length} found in the folder, waiting for you`, files: arts } : { state: 'none', why: 'none found yet', files: [] };
  const materials = mats.length ? { state: 'waiting', why: `${mats.length} found in the folder, waiting for you`, files: mats } : { state: 'none', why: 'none found yet', files: [] };
  const steps = m.person ? pathSteps(v, m.person.id) : [];
  const step = (id) => steps.find((s) => s.id === id);
  const sentAt = step('sent')?.done ? step('sent').at : null, replyAt = step('reply-received')?.done ? step('reply-received').at : null;
  const approved = mine.find((o) => o.approved && !o.sent), unapproved = mine.find((o) => !o.approved && !o.sent);
  const followUp = sentAt ? { state: 'sent', why: 'sent', at: sentAt }
    : approved ? { state: 'ready', why: 'approved; Dinis sends it himself', at: approved.approved.signed_at }
    : unapproved ? { state: 'waiting', why: 'a draft in the outbox waits for your approval', at: unapproved.draft.created_at || null }
    : m.files.some(isDraft) ? { state: 'waiting', why: 'a draft in the folder waits for you', at: null }
    : { state: 'none', why: 'no draft yet', at: null };
  const out = {
    debrief: { ...debrief, source: src },
    articles: { ...articles, source: src },
    'follow-up': { ...followUp, source: src },
    materials: { ...materials, source: src },
  };
  out.status = { ...nextStep(out, { sentAt, replyAt }), source: { by: 'worked out from the four strands', at: '' } };
  return out;
}

// One next step at a time, in ux gen 4's order: a debrief with no draft yet; a draft waiting for Dinis; ticks waiting for
// him; sent, wait for a reply; then the follow-up. who: 'you' (Dinis), 'agent' or 'them'. Due dates come with R38-3.
export function nextStep(s, { sentAt = null, replyAt = null } = {}) {
  const fu = s['follow-up'].state;
  if (s.debrief.state === 'none') return { state: 'making', step: 'Record a debrief', who: 'agent', why: 'nothing collected yet' };
  if (s.debrief.state === 'unreadable' && fu === 'none') return { state: 'making', step: 'Save the record again', who: 'agent', why: 'the record could not be read' };
  if (fu === 'none') return { state: 'making', step: 'Make the follow-up draft', who: 'agent', why: 'a debrief with no draft yet' };
  if (fu === 'waiting') return { state: 'waiting', step: 'Approve the follow-up', who: 'you', why: s['follow-up'].why };
  if (s.articles.state === 'waiting' || s.materials.state === 'waiting') return { state: 'waiting', step: 'Tick articles and materials', who: 'you', why: 'proposals not yet ticked' };
  if (fu === 'ready') return { state: 'waiting', step: 'Send the follow-up', who: 'you', why: 'approved; you send it yourself' };
  if (replyAt) return { state: 'waiting', step: 'Follow up on their reply', who: 'you', why: `they replied ${isoSeconds(replyAt).slice(0, 10)}` };
  return { state: 'sent', step: 'Wait for a reply', who: 'them', why: `sent ${isoSeconds(sentAt || '').slice(0, 10)}` };
}

// The batch view's rows for one event (S1): one row per person met, strand states and the next step. Sorted by who
// waits on whom (Dinis first), then name; filters: 'waiting' (for Dinis), 'not-started' (no draft and nothing proposed).
// R38-3: each row carries its due date (dueFor, null when none counts); filter 'overdue'; sort 'due' puts overdue first,
// then the soonest, rows with no due date last, ties by name (ux gen 5). now: the time "today" is read from (UTC days).
export function eventBatch(v, id, { filter = '', sort = '', now = Date.now() } = {}) {
  const order = { you: 0, agent: 1, them: 2 }, g = gatherings(v).find((x) => x.id === id);
  const rows = gatheringPeople(v, id).map((m) => {
    const s = strands(v, m);
    const name = String(m.person?.name || m.record?.name || m.slug), org = orgName(v, m);
    return { slug: m.slug, day: m.day, days: m.days, name, org, strands: s, next: s.status, due: dueFor(v, g, m, s, now) };
  });
  const keep = filter === 'waiting' ? (r) => r.next.who === 'you'
    : filter === 'not-started' ? (r) => ['articles', 'follow-up', 'materials'].every((k) => r.strands[k].state === 'none')
    : filter === 'overdue' ? (r) => r.due?.counts && r.due.state === 'overdue'
    : () => true;
  const byDue = (a, b) => { const x = a.due?.counts ? a.due.date : '9999', y = b.due?.counts ? b.due.date : '9999'; return x < y ? -1 : x > y ? 1 : 0; };
  return rows.filter(keep).sort((a, b) => (sort === 'due' ? byDue(a, b) : order[a.next.who] - order[b.next.who]) || a.name.localeCompare(b.name));
}

// R38-3, L6 due dates (Dinis, 9 Dec 2026 ~14:08 UTC: "Status and next step per contact, with due dates, so nothing
// drops"; ux gen 5 settled the file and the words, 9 Dec 15:03 UTC). Two sources, never a guess:
// 1. Dinis's own date, a sidecar crm/follow-up/<event-id>/<slug>.json, crm.due/1 { v: 1, event, person, due, by, at };
// 2. else the vault's follow-up gap, manifest.json follow_up { due_after, unit: 'days' | 'working days' }, counted from
//    the first day the person was met. The gap has NO built-in value (Dinis's open question): unset, no due date.
// A due date counts only before the follow-up is sent; after that it is kept and said as "was due" on the person page.
export const DUE_SCHEMA = 'crm.due/1';
const DUE_KEYS = ['v', 'event', 'person', 'due', 'by', 'at'];
const dueProblem = (r, event, person) => (!r || typeof r !== 'object' || Array.isArray(r) ? 'it is not a due date'
  : Object.keys(r).some((k) => !DUE_KEYS.includes(k)) ? 'it has fields a due date does not have'
  : r.v !== 1 ? 'v must be 1' : r.event !== event ? 'its event is not the one in its path' : r.person !== person ? 'its person is not the one in its path'
  : !realDay(r.due) ? 'due is not a date, YYYY-MM-DD' : !String(r.by || '').trim() ? 'it does not say who set it' : !ISO.test(r.at || '') ? 'its time set is not an ISO time' : '');
export function followUpGap(v) {
  const f = v.manifest?.follow_up;
  return f && Number.isInteger(f.due_after) && f.due_after >= 0 && f.due_after <= 365 && ['days', 'working days'].includes(f.unit) ? { due_after: f.due_after, unit: f.unit } : null;
}
// n working days after d (Monday to Friday; no holidays known): met on a Friday, 2 working days is the Tuesday.
export function addDays(d, n, working = false) {
  if (!working) return plusDays(d, n);
  let x = d;
  for (let k = 0; k < n;) { x = plusDays(x, 1); const wd = new Date(dayMs(x)).getUTCDay(); if (wd !== 0 && wd !== 6) k++; }
  return x;
}
export const utcDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
// The due date's state against today (UTC days): overdue (by N days), today, tomorrow or later.
export function dueState(date, now = Date.now()) {
  const n = Math.round((dayMs(date) - dayMs(utcDay(now))) / 864e5);
  return n < 0 ? { state: 'overdue', days: -n } : n === 0 ? { state: 'today', days: 0 } : n === 1 ? { state: 'tomorrow', days: 1 } : { state: 'later', days: n };
}
export function dueFor(v, g, m, s, now = Date.now()) {
  if (!g || !m) return null;
  const own = dayData(v).dues.get(`${g.id}/${m.slug}`), gap = followUpGap(v);
  const counts = s?.['follow-up']?.state !== 'sent';
  const d = own ? { date: own.due, from: 'set', by: String(own.by), at: String(own.at) }
    : gap ? { date: addDays(m.day, gap.due_after, gap.unit === 'working days'), from: 'gap', gap, met: m.day } : null;
  return d ? { ...d, counts, ...dueState(d.date, now) } : null;
}
// Dinis sets a due date: one sidecar file, nothing else touched. Throws in words when it cannot be written.
// crm.security gen 4 (1): the path is built only from an event id and a slug that pass the same checks as the routes and
// name an event the vault holds and a person met at it, so it cannot leave crm/follow-up/.
const EVENT_ID = /^_?[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export const duePath = (eventId, slug) => {
  if (!EVENT_ID.test(String(eventId ?? '')) || !SLUG.test(String(slug ?? ''))) throw new Error('This is not an event and a person this page can name.');
  return `crm/follow-up/${eventId}/${slug}.json`;
};
// The date Dinis set before, if any (the confirm step names it before it is replaced: security gen 4 (2)).
export const dueSet = (v, eventId, slug) => dayData(v).dues.get(`${eventId}/${slug}`) || null;
export function dueFile(v, eventId, slug, { due, by, at }) {
  const path = duePath(eventId, slug), g = gatherings(v).find((x) => x.id === eventId);
  if (!g) throw new Error('There is no such event in this vault.');
  if (!gatheringPeople(v, eventId).some((m) => m.slug === slug)) throw new Error('This person was not met at this event.');
  if (!realDay(due)) throw new Error('Give the due date as a date (YYYY-MM-DD).');
  if (!String(by || '').trim()) throw new Error('Say who sets the due date.');
  if (!ISO.test(at || '')) throw new Error('The time it is set must be an ISO time.');
  return { path, text: JSON.stringify({ v: 1, event: eventId, person: slug, due, by: String(by), at }, null, 2) + '\n' };
}
// Clear deletes the sidecar; the gap (if set) applies again.
export function clearDueFile(v, eventId, slug) {
  const path = duePath(eventId, slug);
  if (!dayData(v).dues.has(`${eventId}/${slug}`)) throw new Error('No due date was set here.');
  return { path, text: null };
}

// The agent view for #/events (R38-3; the drift check wanted one): every event, its counts and its rows as the batch view
// has them, plus what can be done there. No day file's text: the rows carry what the page shows.
export function eventsView(v, { now = Date.now() } = {}) {
  const gs = gatherings(v), today = utcDay(now);
  const data = gs.map((g) => { const rows = eventBatch(v, g.id, { now });
    return { id: g.id, name: g.name, starts: g.starts, ends: g.ends, derived: g.derived, people: rows.length, waiting_for_you: rows.filter((r) => r.next.who === 'you').length,
      overdue: rows.filter((r) => r.due?.counts && r.due.state === 'overdue').length,
      rows: rows.map((r) => ({ id: r.slug, name: r.name, company: r.org, next_step: r.next.step, waits_on: r.next.who, due: r.due?.counts ? r.due.date : '', due_state: r.due?.counts ? r.due.state : '', due_from: r.due?.counts ? r.due.from : '' })) }; });
  const n = (k) => data.reduce((a, x) => a + x[k], 0), first = data.find((x) => x.overdue) || data.find((x) => x.waiting_for_you) || data[0];
  const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  return { data, flows: [], human: '#/events',
    summary: { line: `${plural(data.length, 'event', 'events')}, ${n('people')} met, ${n('waiting_for_you')} waiting for you, ${n('overdue')} overdue (today ${today})`, counts: { events: data.length, met: n('people'), waiting: n('waiting_for_you'), overdue: n('overdue') }, next: first ? { label: first.name, id: first.id } : null },
    actions: [{ id: 'due', label: 'Set or clear a due date', who: 'Dinis', writes: 'crm/follow-up/<event-id>/<slug>.json (crm.due/1; clear deletes it)', via: 'dueFile, clearDueFile' }] };
}
registerPageView('events', eventsView);
function orgName(v, m) {
  const o = m.person?.org ? (v.orgs || []).find((x) => x.id === m.person.org) : null;
  return String(o?.name || m.record?.org || '');
}
