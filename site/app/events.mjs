// R38, follow-up at scale (Dinis, 9 Dec 2026 ~14:08 UTC, day 2 of Black Hat Europe, via cl-2.crm.blackhat-eu.day2:
// "This is all about communication flow now"; flows by cl-2.crm.ux gen 4, Site__Agent__UX 8ba86a5). An event as a thing
// (L1), the people met at it, and five strands per person (L2), all read only: every state comes from data, never guessed.
// Kept out of crm.mjs to hold its size; runs the same in Node and the browser (build-site copies it next to crm.mjs).
// By cl-2.crm.llm-dev@dinis gen 6, 9 Dec 2026. Apache-2.0.
import { outbox, isoSeconds, registerPageView, outboxDraftFile, emailBasis, checkLink as readerLink } from './crm.mjs';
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
  const out = { records: [], unreadable: [], days: [], skipped: [], dues: new Map(), badDues: [], picks: new Map(), badPicks: [], requests: [], delivered: [] }, days = new Map(), files = v.day_files || {};
  for (const p of Object.keys(files).sort()) {
    const g = /^crm\/gatherings\/([^/]+)\.json$/.exec(p);
    if (g) { const r = parse(files[p]); r.error ? out.unreadable.push({ path: p, error: r.error }) : out.records.push({ ...(r.record && typeof r.record === 'object' ? r.record : {}), __path: p }); continue; }
    const pk = /^crm\/follow-up\/([^/]+)\/([^/.]+)\.picks\.json$/.exec(p);
    if (pk) { const r = parse(files[p]); r.error ? out.badPicks.push({ path: p, why: 'it could not be read' }) : out.picks.set(`${pk[1]}/${pk[2]}`, { record: r.record, path: p }); continue; }
    const fu = /^crm\/follow-up\/([^/]+)\/([^/.]+)\.json$/.exec(p);
    if (fu) { const r = parse(files[p]), why = r.error ? 'it could not be read' : dueProblem(r.record, fu[1], fu[2]);
      if (why) out.badDues.push({ path: p, why }); else out.dues.set(`${fu[1]}/${fu[2]}`, r.record); continue; }
    const mr = /^crm\/materials\/([^/]+)\/([^/]+)\/([^/]+?)(\.delivered)?\.json$/.exec(p);
    if (mr) { const r = parse(files[p]); (mr[4] ? out.delivered : out.requests).push({ event: mr[1], slug: mr[2], id: mr[3], path: p, record: r.error ? null : r.record, error: !!r.error }); continue; }
    if (p.startsWith('crm/materials/')) { out.skipped.push({ path: p, why: 'Not a materials request (wrong name), so it was left out' }); continue; }
    if (p.startsWith('crm/follow-up/')) { out.skipped.push({ path: p, why: 'A file among the due dates is not a due date' }); continue; }
    if (p.startsWith('crm/gatherings/')) { out.skipped.push({ path: p, why: 'A file among the event records is not an event record' }); continue; }
    const m = /^days\/([^/]+)\/people\/([^/]+)\/([^/]+)$/.exec(p);
    // R39-0b: a person's added/ and research/ folders are read by the debrief page (crm/model/debriefs.mjs), which says
    // what it could not use; they are not called nested here.
    if (!m && /^days\/[^/]+\/people\/[^/]+\/(added|research)\//.test(p)) continue;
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
  // crm.security R38-4-2's words.
  for (const [p, t] of Object.entries(v.day_files || {})) if (typeof t === 'string' && t.startsWith('\u0000')) w.push(`${t === '\u0000too long' ? 'The draft is too long to use' : 'The draft could not be read'}: ${p}`);
  for (const b of dd.badPicks) w.push(`Ticks are not used (${b.why}): ${b.path}`);
  const carriedPicks = new Set(gatherings(v).flatMap((g) => gatheringPeople(v, g.id).filter((m) => !dd.picks.has(`${g.id}/${m.slug}`)).map((m) => carried(v, g, m, dd.picks)?.key).filter(Boolean)));
  for (const [k, { record, path }] of dd.picks) { if (carriedPicks.has(k)) continue; const [e, slug] = k.split('/'), m = gatheringPeople(v, e).find((x) => x.slug === slug);
    const kept = m ? keepFound(record, itemFiles(m)) : { record, gone: [] };
    const why = !m ? 'they are for someone not met at an event this vault holds' : picksProblem(kept.record, e, slug, itemFiles(m));
    if (why) w.push(`Ticks are not used (${why}): ${path}`);
    else for (const f of kept.gone) w.push(`A tick is not used (it names a file not among their articles and materials, ${f}); the other ticks are kept: ${path}`); }
  for (const w2 of materialWarnings(v)) w.push(w2);
  // crm.security gen 4 (7): a due date for an event the vault does not hold, or for someone not met at it, is said, not used.
  const gs = gatherings(v);
  const carriedDues = new Set(gs.flatMap((g) => gatheringPeople(v, g.id).filter((m) => !dd.dues.has(`${g.id}/${m.slug}`)).map((m) => carriedDue(v, g, m)?.key).filter(Boolean)));
  for (const k of dd.dues.keys()) { const [e, slug] = k.split('/'), g = gs.find((x) => x.id === e);
    if (carriedDues.has(k)) continue;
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
// draft-second.md is the event agent's second text (R38-4c): never the first follow-up's draft.
const isDraft = (f) => /^draft(-[^/]*)?\.md$/.test(base(f)) && base(f) !== 'draft-second.md';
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
  const pk = validPicks(v, m);
  const articles = tickState(arts, pk), materials = tickState(mats, pk);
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
    materials: { ...materialsWithAsks(v, m, materials), source: src },
  };
  const placement = pk?.placement || '', sendCount = (pk?.items || []).filter((i) => i.choice === 'send').length;
  const second = placement === 'second' && sendCount > 0 && sentAt && !mine.some((o) => String(o.draft.created_at || '') > String(sentAt));
  out.status = { ...nextStep(out, { sentAt, replyAt, placement, second }), source: { by: 'worked out from the four strands', at: '' } };
  return out;
}

// One next step at a time, in ux gen 4's order: a debrief with no draft yet; a draft waiting for Dinis; ticks waiting for
// him; sent, wait for a reply; then the follow-up. who: 'you' (Dinis), 'agent' or 'them'. Due dates come with R38-3.
// R38-4, W3 (ux gen 5): with "In this follow-up" the ticks come before Approve; with "In a second message" (or not yet
// asked) Approve stays first, and once the first is sent, "Make the second message" is the next step.
export function nextStep(s, { sentAt = null, replyAt = null, placement = '', second = false } = {}) {
  const fu = s['follow-up'].state, ticks = s.articles.state === 'waiting' || s.materials.state === 'waiting';
  if (s.debrief.state === 'none') return { state: 'making', step: 'Record a debrief', who: 'agent', why: 'nothing collected yet' };
  if (s.debrief.state === 'unreadable' && fu === 'none') return { state: 'making', step: 'Save the record again', who: 'agent', why: 'the record could not be read' };
  if (fu === 'none') return { state: 'making', step: 'Make the follow-up draft', who: 'agent', why: 'a debrief with no draft yet' };
  if (fu === 'waiting' && placement === 'first' && ticks) return { state: 'waiting', step: 'Tick articles and materials', who: 'you', why: 'Tick the articles and materials first' };
  if (fu === 'waiting') return { state: 'waiting', step: 'Approve the follow-up', who: 'you', why: s['follow-up'].why };
  if (s.articles.state === 'waiting' || s.materials.state === 'waiting') return { state: 'waiting', step: 'Tick articles and materials', who: 'you', why: 'proposals not yet ticked' };
  if (fu === 'ready') return { state: 'waiting', step: 'Send the follow-up', who: 'you', why: 'approved; you send it yourself' };
  if (second) return { state: 'waiting', step: 'Make the second message', who: 'you', why: 'the ticked links go in a second message' };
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
// qa Q17: what Dinis set (a due date, his ticks) under a derived event id stays his when that id moves: a record takes
// those days, or a person is filed a day earlier so the run's first day moves (qa probes 11, 12). Read from the derived
// id whose run held the person's first day (days-<X> or _days-<X>, X on or before it, a day folder on every day from X to
// it), only while no event of that id holds the person. The file is not moved or rewritten; a newer one under the
// event's own id wins.
function carried(v, g, m, map) {
  if (!g || !m) return null;
  for (const id of runIds(v, g.id, m)) { const r = map.get(`${id}/${m.slug}`); if (r) return { key: `${id}/${m.slug}`, from_event: id, record: r }; }
  return null;
}
// qa Q27 (cl-8.crm.qa gen 1, 10 Dec 2026, the Q17 class): a person can gain an earlier day after work was made under the
// later derived id (day 1's folder arriving after days-<day 2>). So the derived ids to read are those of every held day in
// the person's run, nearest first: back from their first day while a day folder is held, then forward from it while held,
// up to their last day here. Never the event's own id, never an id whose event holds the person.
function runIds(v, eventId, m) {
  const held = new Set(dayData(v).days.map((d) => d.day)), gs = gatherings(v), out = [], last = [...(m.days || [m.day])].sort().at(-1);
  const add = (x) => { for (const id of [`days-${x}`, `_days-${x}`]) if (id !== eventId && !out.includes(id) && !gs.some((e) => e.id === id && gatheringPeople(v, id).some((p) => p.slug === m.slug))) out.push(id); };
  for (let x = m.day; held.has(x); x = plusDays(x, -1)) add(x);
  for (let x = plusDays(m.day, 1); x <= last && held.has(x); x = plusDays(x, 1)) add(x);
  return out;
}
export const carriedDue = (v, g, m) => carried(v, g, m, dayData(v).dues);
export function dueFor(v, g, m, s, now = Date.now()) {
  if (!g || !m) return null;
  const c = dayData(v).dues.get(`${g.id}/${m.slug}`) ? null : carriedDue(v, g, m);
  const own = dayData(v).dues.get(`${g.id}/${m.slug}`) || c?.record, gap = followUpGap(v);
  const counts = s?.['follow-up']?.state !== 'sent';
  const d = own ? { date: own.due, from: 'set', by: String(own.by), at: String(own.at), ...(c ? { carried_from: c.from_event } : {}) }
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
// crm.security gen 4, R38-3-1: a file at that path that is not a due date is named too, before it is replaced.
export const dueBad = (v, eventId, slug) => dayData(v).badDues.find((b) => b.path === `crm/follow-up/${eventId}/${slug}.json`) || null;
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
    actions: [{ id: 'due', label: 'Set or clear a due date', who: 'Dinis', writes: 'crm/follow-up/<event-id>/<slug>.json (crm.due/1; clear deletes it)', via: 'dueFile, clearDueFile' }, { id: 'materials', label: 'Ask for, or cancel, an infographic, a deck or a page', who: 'Dinis', writes: 'crm/materials/<event-id>/<slug>/<id>.json (crm.material-request/1; cancel deletes it)', via: 'materialRequestFile, cancelMaterialFile' }] };
}
registerPageView('events', eventsView);
function orgName(v, m) {
  const o = m.person?.org ? (v.orgs || []).find((x) => x.id === m.person.org) : null;
  return String(o?.name || m.record?.org || '');
}

// R38-4, L5: Dinis's send or skip ticks on what the event agent left in a person's folder, the links they carry, and a
// new follow-up draft that puts the ticked links after the agent's text (conductor gen 10 and ux gen 5, 9 Dec 15:19 UTC;
// crm.security gen 4's rules, 15:20 UTC). Nothing is sent here: the draft is approved through the existing sign-off.
// Ticks: crm/follow-up/<event-id>/<slug>.picks.json, crm.picks/1 { v: 1, event, person, placement?, items, by, at }.
export const PICKS_SCHEMA = 'crm.picks/1';
const PICK_KEYS = ['v', 'event', 'person', 'placement', 'items', 'by', 'at'], ITEM_KEYS = ['file', 'choice', 'order'];
// The files a person's ticks may name: exactly the reader's own list ("<day>/<name>"), never joined from a file's text.
export const itemFiles = (m) => (m?.files || []).filter((f) => isArticle(f) || isMaterial(f));
export function picksProblem(r, event, person, allowed) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return 'it is not a ticks file';
  if (Object.keys(r).some((k) => !PICK_KEYS.includes(k))) return 'it has fields a ticks file does not have';
  if (r.v !== 1) return 'v must be 1';
  if (r.event !== event || r.person !== person) return 'its event or person is not the one in its path';
  if (r.placement != null && !['first', 'second'].includes(r.placement)) return 'placement must be first or second';
  if (!Array.isArray(r.items) || r.items.length > 50) return 'items must be a list of at most 50';
  const files = new Set(), orders = new Set();
  for (const i of r.items) {
    if (!i || typeof i !== 'object' || Array.isArray(i) || Object.keys(i).some((k) => !ITEM_KEYS.includes(k))) return 'an item is not { file, choice, order }';
    if (typeof i.file !== 'string' || !allowed.includes(i.file)) return 'an item names a file not found in their folder';
    if (files.has(i.file)) return 'a file is named twice'; files.add(i.file);
    if (!['send', 'skip'].includes(i.choice)) return 'a choice must be send or skip';
    if (!Number.isInteger(i.order) || i.order < 0 || i.order > 999) return 'an order must be a whole number from 0 to 999';
    if (orders.has(i.order)) return 'two items have the same order'; orders.add(i.order);
  }
  if (!String(r.by || '').trim()) return 'it does not say who ticked';
  if (!ISO.test(r.at || '')) return 'its time is not an ISO time';
  return '';
}
// qa Q20: a tick for a file not (or no longer) among their articles and materials is dropped alone; the rest are kept, and the warnings say which.
function keepFound(r, allowed) {
  if (!r || typeof r !== 'object' || !Array.isArray(r.items)) return { record: r, gone: [] };
  const gone = r.items.filter((i) => i && typeof i === 'object' && typeof i.file === 'string' && !allowed.includes(i.file)).map((i) => i.file);
  return { record: gone.length ? { ...r, items: r.items.filter((i) => !gone.includes(i?.file)) } : r, gone };
}
function validPicks(v, m) {
  const g = gatherings(v).find((x) => gatheringPeople(v, x.id).some((y) => y.slug === m.slug && y.day === m.day)), e = g?.id;
  const own = e && dayData(v).picks.get(`${e}/${m.slug}`), c = own ? null : carried(v, g, m, dayData(v).picks);
  const k = own || c?.record, at = own ? e : c?.from_event, r = k && keepFound(k.record, itemFiles(m)).record;
  return r && !picksProblem(r, at, m.slug, itemFiles(m)) ? r : null;
}
// The strand words (ux gen 5): "2 of 5 decided (1 to send, 1 to skip); 3 waiting for you"; "Decided: 2 to send, 3 skipped".
function tickState(files, pk) {
  if (!files.length) return { state: 'none', why: 'none found yet', files: [] };
  const got = files.map((f) => (pk?.items || []).find((i) => i.file === f)).filter(Boolean), send = got.filter((i) => i.choice === 'send').length, skip = got.length - send;
  if (got.length === files.length) return { state: 'ready', why: `Decided: ${send} to send, ${skip} skipped`, files };
  if (!got.length) return { state: 'waiting', why: `${files.length} found in the folder, waiting for you`, files };
  return { state: 'waiting', why: `${got.length} of ${files.length} decided (${send} to send, ${skip} to skip); ${files.length - got.length} waiting for you`, files };
}
// A link only from the item's own front matter url, and only one Dinis can see the end of (crm.security gen 4, 2):
// https, no user or password, an ASCII host that is not punycode, no spaces or control characters, 2048 at most.
const NO_LINK = 'No link yet. Ask the newsroom agent for its link.';
// The checks live in readVault's reader (crm.mjs checkLink, R38-4a), which keeps only url.href or an error; they run
// again here on what it kept.
export function checkLink(raw) { const c = readerLink(raw); return c.error ? c : { href: c.url, host: c.host }; }
const linkTitle = (t) => (typeof t === 'string' && t.length <= 200 && !/[\u0000-\u001f\u007f-\u009f]/.test(t) && !hiddenChars(t) ? t : '');
// m: a person met (gatheringPeople); file: "<day>/<name>" from their own list.
export function linkFor(v, m, file) {
  if (!itemFiles(m).includes(file) || !/\.md$/.test(file)) return { error: NO_LINK };
  const [day, name] = file.split('/'), t = (v.day_files || {})[`days/${day}/people/${m.slug}/${name}`];
  const r = parse(t || '').record;
  if (r && typeof r.error === 'string') return { error: /no url/.test(r.error) ? NO_LINK : `${NO_LINK} (${r.error})` };
  if (!r || typeof r.url !== 'string') return { error: NO_LINK };
  const c = checkLink(r.url);
  return c.error ? { error: `${NO_LINK} (${c.error})` } : { ...c, ...(linkTitle(r.title) ? { title: r.title } : {}), ...(linkTitle(r.why) ? { why: r.why } : {}) };
}
// The items on one person's page: each found file, its tick, its order and its link.
export function pickItems(v, m) {
  const pk = validPicks(v, m);
  return itemFiles(m).map((file) => { const i = (pk?.items || []).find((x) => x.file === file);
    return { file, title: file.slice(file.indexOf('/') + 1), kind: isArticle(file) ? 'article' : 'material', choice: i?.choice || '', order: i ? i.order : null, link: linkFor(v, m, file) }; })
    .sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.file.localeCompare(b.file));
}
export const picksFor = (v, m) => validPicks(v, m);
// R38-5 (L3, ux S3): the articles at one event, each once (identified by its checked link), with who it is for, why and
// each person's tick. Articles with no usable link are listed by person, since they cannot be told apart.
export function eventArticles(v, eventId) {
  const by = new Map(), unlinked = [];
  for (const m of gatheringPeople(v, eventId)) for (const i of pickItems(v, m).filter((x) => x.kind === 'article')) {
    const who = { slug: m.slug, name: String(m.person?.name || m.record?.name || m.slug), file: i.file, why: i.link.why || '', choice: i.choice };
    if (i.link.error) { unlinked.push({ ...who, title: i.title, error: i.link.error }); continue; }
    const a = by.get(i.link.href) || { href: i.link.href, host: i.link.host, title: i.link.title || '', files: new Set(), people: [] };
    a.title ||= i.link.title || ''; a.files.add(i.title); a.people.push(who); by.set(i.link.href, a);
  }
  const articles = [...by.values()].map((a) => ({ ...a, name: a.title || [...a.files][0], files: [...a.files] })).sort((x, y) => y.people.length - x.people.length || x.name.localeCompare(y.name));
  return { articles, unlinked };
}
// One tick from the articles page (crm.security gen 4, R38-5): the person's ticks file as it stands (their own, or the
// one carried over), with only this file's item changed or added; every other item and the placement kept.
export function articleTickFile(v, eventId, slug, file, choice, { by, at }) {
  const m = gatheringPeople(v, eventId).find((x) => x.slug === slug);
  if (!m) throw new Error('This person was not met at this event.');
  if (!['send', 'skip'].includes(choice)) throw new Error('Choose Send or Skip.');
  const pk = validPicks(v, m), items = (pk?.items || []).map((i) => ({ ...i })), had = items.find((i) => i.file === file);
  if (had) had.choice = choice; else items.push({ file, choice, order: items.reduce((n, i) => Math.max(n, i.order + 1), 0) });
  return picksFile(v, eventId, slug, { items, placement: pk?.placement || '', by, at });
}
// Dinis's ticks: one sidecar, checked as it is read. items: [{ file, choice, order }]; placement: 'first' | 'second' | ''.
export function picksFile(v, eventId, slug, { items, placement = '', by, at }) {
  const path = duePath(eventId, slug).replace(/\.json$/, '.picks.json'), m = gatheringPeople(v, eventId).find((x) => x.slug === slug);
  if (!m) throw new Error('This person was not met at this event.');
  const r = { v: 1, event: eventId, person: slug, ...(placement ? { placement } : {}), items, by: String(by || ''), at };
  const why = picksProblem(r, eventId, slug, itemFiles(m));
  if (why) throw new Error(`These ticks cannot be saved: ${why}.`);
  return { path, text: JSON.stringify(r, null, 2) + '\n' };
}
// crm.security gen 4 (R38-4-1): characters that do not show but can reorder or hide text (bidi controls and marks U+200E,
// U+200F, U+202A to U+202E, U+2066 to U+2069, as crm/site/unzip.mjs; zero width U+200B to U+200D, U+2060, U+FEFF). They
// stop the follow-up, said with how many and on which lines, until the event agent removes them; never removed here.
export const HIDDEN = /[\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;
export const hiddenChars = (t) => (String(t || '').match(HIDDEN) || []).length;
export const markHidden = (t) => String(t || '').replace(HIDDEN, (c) => `[U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}]`);
export const hiddenLines = (t) => String(t || '').split('\n').flatMap((l, i) => (l.match(HIDDEN) ? [i + 1] : []));
// The agent's draft (draft.md, else the first draft-*.md): its "Subject:" first line and the rest as the body.
export function agentDraft(v, m, { second = false } = {}) {
  const f = second ? m.files.find((x) => base(x) === 'draft-second.md')
    : m.files.filter((x) => /\/draft\.md$/.test(x)).concat(m.files.filter((x) => isDraft(x) && /\/draft-[^/]*\.md$/.test(x)).sort())[0];
  if (!f) return null;
  const [day, name] = f.split('/'), t = String((v.day_files || {})[`days/${day}/people/${m.slug}/${name}`] || '');
  if (t.startsWith('\u0000')) return { file: f, refused: t.slice(1), subject: '', body: '' };
  const n = hiddenChars(t), lines = hiddenLines(t);
  // crm.security (second message, 2): the address comes from the person's record, never from the agent's file.
  const heads = t.split('\n').flatMap((l, i) => (/^\s*(to|cc|bcc|reply-to)\s*:/i.test(l) ? [i + 1] : []));
  const s = /^Subject:[ \t]*(.*)\r?\n/.exec(t);
  return { file: f, subject: s ? s[1].trim() : '', body: (s ? t.slice(s[0].length) : t).replace(/^\s*\n/, ''), hidden: n, hidden_lines: lines, address_lines: heads };
}
// R38-4c, the second message (conductor gen 11's word 15:43 UTC; crm.security gen 4's five rules 15:44 UTC 9 Dec). Its
// gates come from real state only: the first follow-up sent is an approved outbox draft for this person with its sent
// record (never anything in a day folder); "second" is Dinis's valid crm.picks/1 placement.
const isSecond = (d) => /^fu2-/.test(String(d?.id || ''));
// crm.security R38-4c-1: for this event only. A draft the CRM made carries crm.event; one made elsewhere (no crm.event)
// counts only when made on or after the day the person was met here.
// qa Q25: a draft made while the event had no record carries the derived id; it still counts for this event once a record
// takes those days (the same walk as Q17: the derived id whose run held the person's first day, no longer an event holding them).
const derivedIds = (v, eventId, m) => new Set(runIds(v, eventId, m)); // qa Q27: the person's whole held run
const forEvent = (d, eventId, m, v) => (d.crm?.event ? d.crm.event === eventId || (!!v && derivedIds(v, eventId, m).has(d.crm.event)) : String(d.created_at || '').slice(0, 10) >= m.day);
export const firstSent = (v, m, eventId) => (m?.person ? outbox(v).filter((r) => r.draft.crm?.person === m.person.id && !isSecond(r.draft) && forEvent(r.draft, eventId, m, v) && r.state === 'sent' && r.approved?.draft_id === r.draft.id)
  .sort((a, b) => String(b.sent.sent_at || '').localeCompare(String(a.sent.sent_at || '')))[0] || null : null);
// Only "sent" closes an open second message: the outbox has no withdrawn state, and the CRM does not delete drafts.
export const openSecond = (v, m, eventId) => (m?.person ? outbox(v).find((r) => r.draft.crm?.person === m.person.id && isSecond(r.draft) && forEvent(r.draft, eventId, m, v) && r.state !== 'sent') || null : null);
export const WAIT_SECOND = 'Second message: waiting for the event agent\'s text';
export function assembleFollowUp(v, eventId, slug, { second = false } = {}) {
  const m = gatheringPeople(v, eventId).find((x) => x.slug === slug);
  if (!m) return { problems: ['This person was not met at this event.'] };
  const items = pickItems(v, m), send = items.filter((i) => i.choice === 'send'), d = agentDraft(v, m, { second }), problems = [];
  if (second) {
    const pl = picksFor(v, m)?.placement;
    if (pl !== 'second') problems.push(pl === 'first' ? 'You chose to put the links in the first follow-up.' : 'Choose "In a second message" for these links first.');
    if (!firstSent(v, m, eventId)) problems.push('The first follow-up is not sent yet.');
    if (openSecond(v, m, eventId)) problems.push('A second message for them is already in the outbox. Approve and send it first.');
    if (!d) problems.push(WAIT_SECOND);
  }
  // qa Q23: with "In a second message" chosen, the first follow-up never carries the links.
  else if (picksFor(v, m)?.placement === 'second') problems.push('You chose to keep the links for a second message.');
  if (!send.length) problems.push('Tick at least one to send, or skip them all.');
  for (const i of send) if (i.link.error) problems.push(`${i.title}: ${i.link.error}`);
  if (!d) { if (!second) problems.push('There is no draft from the event agent yet.'); }
  else if (d.refused === 'too long') problems.push('The event agent\'s draft is not used (it is larger than 64 KB). Ask the event agent for a shorter one.');
  else if (d.refused) problems.push('The event agent\'s draft could not be read. Ask the event agent to save it again.');
  else if (d.hidden) problems.push(`The draft has ${d.hidden === 1 ? '1 character' : `${d.hidden} characters`} you cannot see, which can change how the text reads (${d.hidden_lines.length === 1 ? 'line' : 'lines'} ${d.hidden_lines.join(', ')} of ${d.file.slice(d.file.indexOf('/') + 1)}). Ask the event agent for a clean one.`);
  else if (d.address_lines.length) problems.push(`The event agent's draft names an email address (${d.address_lines.length === 1 ? 'line' : 'lines'} ${d.address_lines.join(', ')} of ${d.file.slice(d.file.indexOf('/') + 1)}); the address comes from their record. Ask the event agent to remove it.`);
  else if (!d.subject) problems.push('The agent\'s draft has no "Subject:" line. Ask the event agent to add one.');
  if (!m.person) problems.push('They have no shared record (people/<slug>.json) with a company and an email address yet.');
  // qa Q21: what the write would refuse, said before the button.
  else if (!(m.person.emails || []).length) problems.push(`${m.person.name || m.slug} has no email address in their shared record yet.`);
  else if (!emailBasis(m.person)) problems.push(`${m.person.name || m.slug} has no recorded basis for email: record one first (People, on the company's page).`);
  // qa Q18: each link labelled with the article's own title, or alone; never the file name.
  const links = send.filter((i) => !i.link.error).map((i) => ({ title: i.title, label: i.link.title || '', href: i.link.href, host: i.link.host }));
  const text = d && !d.refused ? `${d.body.replace(/\s+$/, '')}\n\n${links.map((l) => (l.label ? `${l.label}: ${l.href}` : l.href)).join('\n')}\n` : '';
  return { problems, links, subject: d?.subject || '', text, person: m.person, placement: picksFor(v, m)?.placement || '' };
}
// The new outbox draft (never the agent's draft.md, an existing draft or a signed one): id made by the page, refused if
// it exists; approved only through the existing sign-off, which binds these bytes.
export function followUpDraftFiles(v, eventId, slug, { id, at, by, second = false }) {
  const a = assembleFollowUp(v, eventId, slug, { second });
  if (a.problems.length) throw new Error(a.problems[0]);
  if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(String(id || '')) || isSecond({ id }) !== second) throw new Error('The new draft needs an id made by the page.');
  if ((v.outbox || []).some((d) => d.id === id) || (v.drafts || []).some((d) => d?.id === id)) throw new Error('A draft with this id is already there; nothing is overwritten.');
  return outboxDraftFile(v, { id, org: a.person.org, person: a.person.id, event: eventId, subject: a.subject, text: a.text, created_at: at, created_by: by });
}

// R38-6, L4 materials requests (ux S4; conductor gen 11's word 15:53 UTC; crm.security gen 4's rules, Site__Agent__Security
// 3ee7bfb). Dinis asks for an infographic, a short deck or a page for one person met at an event; the request is one file,
// crm/materials/<event-id>/<slug>/<id>.json (crm.material-request/1, new schema), read by the designer agent. Delivery is
// the agent's sidecar <id>.delivered.json { v, file, by, at }, naming a file already in the person's day folder; it never
// changes the request. Nothing paid runs from here: the spend line is fixed.
export const MATERIAL_KINDS = [{ id: 'infographic', label: 'An infographic' }, { id: 'deck', label: 'A short deck' }, { id: 'page', label: 'A page made for them' }];
export const SPEND = 'none without Dinis\'s quote and yes';
const REQ_KEYS = ['v', 'id', 'event', 'person', 'kind', 'what', 'why', 'spend', 'by', 'at'], DEL_KEYS = ['v', 'file', 'by', 'at'];
const REQ_ID = /^mr-[0-9a-f]{8}$/;
const plain = (t, name) => (typeof t !== 'string' || !t.trim() ? `${name} is empty` : t.length > 500 ? `${name} is longer than 500 characters`
  : /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/.test(t) ? `${name} has control characters` : hiddenChars(t) ? `${name} has characters you cannot see` : '');
export function requestProblem(r, event, person, id) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return 'it is not a materials request';
  if (Object.keys(r).some((k) => !REQ_KEYS.includes(k))) return 'it has fields a materials request does not have';
  if (r.v !== 1) return 'v must be 1';
  if (r.id !== id || !REQ_ID.test(String(r.id))) return 'its id is not the one in its path';
  if (r.event !== event) return 'its event is not the one in its path';
  if (r.person !== person) return 'its person is not the one in its path';
  if (!MATERIAL_KINDS.some((k) => k.id === r.kind)) return 'its kind is not infographic, deck or page';
  const p = plain(r.what, 'what') || plain(r.why, 'why'); if (p) return p;
  if (r.spend !== SPEND) return 'its spend line is not the fixed one';
  if (!String(r.by || '').trim()) return 'it does not say who asked';
  if (!ISO.test(r.at || '')) return 'its time asked is not an ISO time';
  return '';
}
const materialFiles = (m) => (m?.files || []).filter(isMaterial);
function deliveredProblem(d, m) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return 'it is not a delivery';
  if (Object.keys(d).some((k) => !DEL_KEYS.includes(k))) return 'it has fields a delivery does not have';
  if (d.v !== 1) return 'v must be 1';
  if (typeof d.file !== 'string' || !materialFiles(m).includes(d.file)) return 'its file is not among their materials';
  if (!String(d.by || '').trim()) return 'it does not say who delivered it';
  if (!ISO.test(d.at || '')) return 'its time delivered is not an ISO time';
  return '';
}
// Every request file read once: usable ones per event/person, with their delivery when it checks; the rest as warnings.
const MAT = new WeakMap();
function materialData(v) {
  if (MAT.has(v)) return MAT.get(v);
  const dd = dayData(v), ok = new Map(), warn = [], own = new Map(), at = (e, s) => (gatherings(v).some((g) => g.id === e) ? gatheringPeople(v, e).find((x) => x.slug === s) : null);
  // qa Q26 (the Q17 class): a request made under a derived event id stays used once a record takes those days. It is
  // read for the event that now holds the person when its id is a derived id whose run held their first day (derivedIds);
  // the file keeps its own path, and its delivery follows it.
  const host = (e, s) => { for (const g of gatherings(v)) { const m = gatheringPeople(v, g.id).find((x) => x.slug === s); if (m && derivedIds(v, g.id, m).has(e)) return { g, m }; } return null; };
  for (const q of dd.requests) {
    const h = at(q.event, q.slug) ? null : host(q.event, q.slug), m = at(q.event, q.slug) || h?.m;
    const why = q.error ? 'it could not be read' : !m ? 'it is for someone not met at an event this vault holds' : requestProblem(q.record, q.event, q.slug, q.id);
    if (why) { warn.push(`A materials request is not used (${why}): ${q.path}`); continue; }
    const k = `${h ? h.g.id : q.event}/${q.slug}`, r = { ...q.record, path: q.path, delivered: null };
    ok.set(k, [...(ok.get(k) || []), r]); own.set(`${q.event}/${q.slug}/${q.id}`, { r, m });
  }
  for (const d of dd.delivered) {
    const o = own.get(`${d.event}/${d.slug}/${d.id}`), req = o?.r;
    const why = !req ? 'there is no request beside it' : d.error ? 'it could not be read' : deliveredProblem(d.record, o.m);
    if (why) warn.push(`A delivery is not used (${why}): ${d.path}`); else req.delivered = { file: d.record.file, by: String(d.record.by), at: d.record.at };
  }
  for (const l of ok.values()) l.sort((a, b) => String(a.at).localeCompare(String(b.at)) || a.id.localeCompare(b.id));
  const out = { ok, warn }; MAT.set(v, out); return out;
}
export const materialWarnings = (v) => materialData(v).warn;
export const materialRequests = (v, eventId, slug) => materialData(v).ok.get(`${eventId}/${slug}`) || [];
// The Materials strand counts what was asked: an open request is "being made" by the designer agent until delivered.
function materialsWithAsks(v, m, t) {
  const e = gatherings(v).find((g) => gatheringPeople(v, g.id).some((y) => y.slug === m.slug && y.day === m.day))?.id;
  const rs = e ? materialRequests(v, e, m.slug) : [], open = rs.filter((r) => !r.delivered).length;
  if (!open) return t;
  const asked = `${open} asked for, the designer agent makes ${open === 1 ? 'it' : 'them'}`;
  return t.state === 'none' ? { state: 'making', why: asked, files: [] } : { ...t, why: `${t.why}; ${asked}` };
}
export const materialPath = (eventId, slug, id) => {
  if (!EVENT_ID.test(String(eventId ?? '')) || !SLUG.test(String(slug ?? '')) || !REQ_ID.test(String(id ?? ''))) throw new Error('This link does not name an event, a person and a request. Open it again from the event page. Nothing changed.');
  return `crm/materials/${eventId}/${slug}/${id}.json`;
};
export function materialRequestFile(v, eventId, slug, { id, kind, what, why, by, at }) {
  const path = materialPath(eventId, slug, id);
  if (!gatherings(v).some((g) => g.id === eventId)) throw new Error('There is no such event in this vault.');
  if (!gatheringPeople(v, eventId).some((m) => m.slug === slug)) throw new Error('This person was not met at this event.');
  const files = v.day_files || {};
  if (path in files || path.replace(/\.json$/, '.delivered.json') in files) throw new Error('A request with this id is already there; nothing is overwritten.');
  // qa Q28: an id already read for this person here (from a derived event's path) is refused too, so one id is one item.
  if (materialRequests(v, eventId, slug).some((x) => x.id === id)) throw new Error('A request with this id is already there; nothing is overwritten.');
  const r = { v: 1, id, event: eventId, person: slug, kind, what: String(what ?? '').trim(), why: String(why ?? '').trim(), spend: SPEND, by: String(by || ''), at };
  const p = requestProblem(r, eventId, slug, id);
  if (p) throw new Error(`This request cannot be saved: ${p}.`);
  return { path, text: JSON.stringify(r, null, 2) + '\n' };
}
// Cancel deletes the one request file: only Dinis's own (asked by the name this page has for him), never once delivered.
export function cancelMaterialFile(v, eventId, slug, id, { by }) {
  materialPath(eventId, slug, id); // checked ids only
  const r = materialRequests(v, eventId, slug).find((x) => x.id === id);
  if (!r) throw new Error('There is no such request here.');
  const path = r.path; // qa Q26: its own path, which may be under the derived event id it was made with
  if (r.delivered || `${path.slice(0, -5)}.delivered.json` in (v.day_files || {})) throw new Error(DELIVERED_STOP);
  if (!String(by || '').trim() || r.by !== String(by)) throw new Error('Only the person who asked can cancel it. Nothing changed.');
  return { path, text: null, watch: [`${path.slice(0, -5)}.delivered.json`] };
}
// crm.security R38-6-1: the check before the write also reads the files in watch; a delivery that arrived after the page
// read the vault stops the cancel (nothing is written).
export const DELIVERED_STOP = 'It is already delivered, so it cannot be cancelled. Nothing changed.';
export const watchStop = (files, now) => ((files || []).some((f) => (f.watch || []).some((w) => now?.[w] != null)) ? DELIVERED_STOP : '');
// ux gen 5 (R38-5 addition 1): a tick changed after the person's follow-up draft is already in the outbox does not change it.
export const followUpMade = (v, eventId, slug) => { const m = gatheringPeople(v, eventId).find((x) => x.slug === slug);
  return !!m?.person && outbox(v).some((r) => r.draft.crm?.person === m.person.id && !isSecond(r.draft) && forEvent(r.draft, eventId, m, v)); };
export const MADE_NOTE = 'Their follow-up is already made with the earlier ticks; it does not change. Make it again from their page if you want this in it.';
