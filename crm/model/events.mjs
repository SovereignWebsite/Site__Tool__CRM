// R38, follow-up at scale (Dinis, 9 Dec 2026 ~14:08 UTC, day 2 of Black Hat Europe, via cl-2.crm.blackhat-eu.day2:
// "This is all about communication flow now"; flows by cl-2.crm.ux gen 4, Site__Agent__UX 8ba86a5). An event as a thing
// (L1), the people met at it, and five strands per person (L2), all read only: every state comes from data, never guessed.
// Kept out of crm.mjs to hold its size; runs the same in Node and the browser (build-site copies it next to crm.mjs).
// By cl-2.crm.llm-dev@dinis gen 6, 9 Dec 2026. Apache-2.0.
import { outbox, isoSeconds } from './crm.mjs';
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
export function dayData(v) {
  if (READ.has(v)) return READ.get(v);
  const out = { records: [], unreadable: [], days: [], skipped: [] }, days = new Map(), files = v.day_files || {};
  for (const p of Object.keys(files).sort()) {
    const g = /^crm\/gatherings\/([^/]+)\.json$/.exec(p);
    if (g) { const r = parse(files[p]); r.error ? out.unreadable.push({ path: p, error: r.error }) : out.records.push(r.record); continue; }
    if (p.startsWith('crm/gatherings/')) { out.skipped.push({ path: p, why: 'not an event record (crm/gatherings/<id>.json)' }); continue; }
    const m = /^days\/([^/]+)\/people\/([^/]+)\/([^/]+)$/.exec(p);
    if (!m) { if (/^days\/[^/]+\/people\//.test(p)) out.skipped.push({ path: p, why: 'nested deeper than days/<date>/people/<slug>/<file>' }); continue; }
    if (!realDay(m[1])) { out.skipped.push({ path: p, why: `${m[1]} is not a date` }); continue; }
    if (!SLUG.test(m[2])) { out.skipped.push({ path: p, why: `${m[2]} is not a slug (lower-case letters, digits and -)` }); continue; }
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
export function gatheringWarnings(v) {
  const w = [], dd = dayData(v);
  for (const u of dd.unreadable) w.push(`${u.path}: could not be read (${u.error}); it is not used`);
  for (const [i, g] of dd.records.entries()) {
    const who = `gathering ${g?.id || i + 1}`;
    if (g?.schema !== 'crm.gathering/1') w.push(`${who}: schema must be crm.gathering/1`);
    if (!ID.test(g?.id || '')) w.push(`${who}: id must be letters, digits, - or _`);
    if (!String(g?.name || '').trim()) w.push(`${who}: name is missing`);
    if (!DAY.test(g?.starts || '') || !DAY.test(g?.ends || '')) w.push(`${who}: starts and ends must be dates, YYYY-MM-DD`);
    else if (g.ends < g.starts) w.push(`${who}: ends is before starts`);
    if (!String(g?.added_by || '').trim()) w.push(`${who}: added_by is missing`);
    if (!ISO.test(g?.added_at || '')) w.push(`${who}: added_at must be an ISO time`);
  }
  for (const s of dd.skipped) w.push(`${s.path}: skipped, ${s.why}`);
  const gs = gatherings(v).filter((g) => !g.derived);
  if (gs.length) for (const day of [...new Set(dd.days.map((d) => d.day))].sort()) {
    if (!gs.some((g) => day >= g.starts && day <= g.ends)) { const n = dd.days.filter((d) => d.day === day).length; w.push(`days/${day}/: ${n} ${n === 1 ? 'person' : 'people'} in no event (no event record covers ${day})`); }
  }
  return w;
}

// The events the vault holds. With no event record but day folders, one event is read from the folders themselves
// (named by its dates, ux gen 4: a vault's name means nothing in an event list) and says so: Dinis sees his people now, and the view asks
// for the record rather than inventing a name or dates.
export function gatherings(v) {
  const ok = dayData(v).records.filter((g) => g?.schema === 'crm.gathering/1' && ID.test(g.id || '') && DAY.test(g.starts || '') && DAY.test(g.ends || '') && g.ends >= g.starts)
    .map((g) => ({ id: g.id, name: String(g.name || g.id), starts: g.starts, ends: g.ends, where: g.where ? String(g.where) : '', derived: false, source: { by: g.added_by || '', at: g.added_at || '' } }))
    .sort((a, b) => a.starts.localeCompare(b.starts) || a.name.localeCompare(b.name));
  if (ok.length) return ok;
  const days = [...new Set(dayData(v).days.map((d) => d.day))].sort();
  if (!days.length) return [];
  return [{ id: 'days', name: derivedName(days[0], days.at(-1)), starts: days[0], ends: days.at(-1), where: '', derived: true, source: { by: 'the day folders', at: '' } }];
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
  for (const d of dayData(v).days.filter((x) => x.day >= g.starts && x.day <= g.ends).sort((a, b) => a.day.localeCompare(b.day))) {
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
  const debrief = m.error ? { state: 'making', why: `record.json could not be read: ${m.error}` }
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
  if (fu === 'none') return { state: 'making', step: 'Make the follow-up draft', who: 'agent', why: 'a debrief with no draft yet' };
  if (fu === 'waiting') return { state: 'waiting', step: 'Approve the follow-up', who: 'you', why: s['follow-up'].why };
  if (s.articles.state === 'waiting' || s.materials.state === 'waiting') return { state: 'waiting', step: 'Tick articles and materials', who: 'you', why: 'proposals not yet ticked' };
  if (fu === 'ready') return { state: 'waiting', step: 'Send the follow-up', who: 'you', why: 'approved; you send it yourself' };
  if (replyAt) return { state: 'waiting', step: 'Follow up on their reply', who: 'you', why: `they replied ${isoSeconds(replyAt).slice(0, 10)}` };
  return { state: 'sent', step: 'Wait for a reply', who: 'them', why: `sent ${isoSeconds(sentAt || '').slice(0, 10)}` };
}

// The batch view's rows for one event (S1): one row per person met, strand states and the next step. Sorted by who
// waits on whom (Dinis first), then name; filters: 'waiting' (for Dinis), 'not-started' (no draft and nothing proposed).
export function eventBatch(v, id, { filter = '' } = {}) {
  const order = { you: 0, agent: 1, them: 2 };
  const rows = gatheringPeople(v, id).map((m) => {
    const s = strands(v, m);
    const name = String(m.person?.name || m.record?.name || m.slug), org = orgName(v, m);
    return { slug: m.slug, day: m.day, days: m.days, name, org, strands: s, next: s.status };
  });
  const keep = filter === 'waiting' ? (r) => r.next.who === 'you'
    : filter === 'not-started' ? (r) => ['articles', 'follow-up', 'materials'].every((k) => r.strands[k].state === 'none')
    : () => true;
  return rows.filter(keep).sort((a, b) => order[a.next.who] - order[b.next.who] || a.name.localeCompare(b.name));
}
function orgName(v, m) {
  const o = m.person?.org ? (v.orgs || []).find((x) => x.id === m.person.org) : null;
  return String(o?.name || m.record?.org || '');
}
