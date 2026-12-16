// R39-1, the mini debriefs (Dinis, 10 Dec 2026 ~15:09 UTC, via cl-8.crm.conductor gen 7: "the mini debriefs written for each
// of his memos ... read only, to the web and the app"; page shape by cl-8.crm.ux gen 1, Site__Agent__UX aaac47a, section 7).
// One debrief per person per day: the event agent's days/<date>/people/<slug>/record.json (bh.person/1) for the header and
// its notes.md (readVault's v.day_text) for the text. Read only: nothing here writes, reads the page or the network.
// Runs the same in Node and the browser (build-site copies it next to crm.mjs). By cl-8.crm.llm-dev@dinis gen 1. Apache-2.0.
import { VAULT_READERS } from './crm.mjs';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
// qa Q29: a date that is real (not 2026-13-45, not 2026-02-30), as R38's Q14.
export const realDay = (x) => { if (!DAY.test(String(x || ''))) return false; const t = Date.parse(`${x}T00:00:00Z`); return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === x; };
// R39-1, moved here from crm.mjs (cl-8.crm.conductor, 15:36 UTC: the notes reader lives with the debriefs, iOS reuses it;
// crm.mjs keeps its line baseline). readVault keeps, as text in v.day_text, the person's notes.md, the day's map.md,
// wrap.md and ideas.md and a company's days/<date>/orgs/<slug>.md: 256 KB at most, no NUL (else "\u0000" and why).
// Registered on load through crm.mjs VAULT_READERS, so a vault read before this module loads has no day_text.
export const NOTES_RE = /^days\/\d{4}-\d{2}-\d{2}\/(people\/[a-z0-9][a-z0-9-]{0,63}\/notes|map|wrap|ideas|orgs\/[a-z0-9][a-z0-9-]{0,63})\.md$/;
export const NOTES_MAX = 262144;
const notesText = (t) => { t = typeof t === 'string' ? t : ''; return new TextEncoder().encode(t).length > NOTES_MAX ? '\u0000too long' : t.includes('\u0000') ? '\u0000unreadable' : t; };
export function readNotes(files) {
  const ps = Object.keys(files || {}).filter((p) => NOTES_RE.test(p)).sort();
  return ps.length ? { day_text: Object.fromEntries(ps.map((p) => [p, notesText(files[p])])) } : {};
}
if (!VAULT_READERS.includes(readNotes)) VAULT_READERS.push(readNotes);
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/; // also the shared people/<slug>.json id
const REC = /^days\/(\d{4}-\d{2}-\d{2})\/people\/([a-z0-9][a-z0-9-]{0,63})\/record\.json$/;
const NOTES = /^days\/(\d{4}-\d{2}-\d{2})\/people\/([a-z0-9][a-z0-9-]{0,63})\/notes\.md$/;
const ORG = /^days\/(\d{4}-\d{2}-\d{2})\/orgs\/([a-z0-9][a-z0-9-]{0,63})\.md$/;
// Characters that do not show (as R38-4b): said, never hidden.
export const HIDDEN = /[​-‏‪-‮⁠⁦-⁩﻿]/g;
const str = (x, n = 300) => (typeof x === 'string' ? x.slice(0, n) : '');
const READ = new WeakMap();
// Ontology 0.4.0 (cl-8.crm.ontologist, Site__Agent__Ontologist b1d238a): an optional status_state next to the free-text status.
export const STATES = ['new', 'captured', 'met', 'drafted', 'approved', 'sent', 'replied', 'agreed', 'on-hold', 'handed-over'];
// The person's other files that day (linkedin.md, journalist.md, card.json, slides, a carousel...): names and kinds only,
// never their text (ux gen 1, 15:19 UTC). record.json and notes.md are the debrief itself.
const KIND = [[/\.md$/, 'text'], [/\.json$/, 'data'], [/\.pdf$/, 'PDF'], [/\.(png|jpe?g|gif|webp|svg)$/i, 'picture']];
function otherFiles(v, d) {
  const pre = `days/${d.date}/people/${d.slug}/`;
  return Object.keys(v.day_files || {}).filter((p) => p.startsWith(pre)).map((p) => p.slice(pre.length)).filter((n) => n !== 'record.json' && n !== 'notes.md' && !/^(added|research)\//.test(n)).sort()
    .map((name) => ({ name: name.slice(0, 200), kind: (KIND.find(([re]) => re.test(name)) || [null, 'file'])[1] }));
}
// notes.md split for the page (ux gen 1, 15:19 UTC): its "Open questions for Dinis" section shows as its own block; the
// rest is the debrief, whole (ontology 0.3.0: never split into entries).
export function splitQuestions(t) {
  const lines = String(t || '').split('\n'), out = [], q = [];
  let inQ = 0;
  for (const l of lines) {
    const h = /^(#{1,6})\s+(.*)$/.exec(l);
    if (h && /^open questions\b/i.test(h[2].trim())) { inQ = h[1].length; continue; }
    if (inQ && h && h[1].length <= inQ) inQ = 0;
    (inQ ? q : out).push(l);
  }
  return { debrief: out.join('\n').trim(), questions: q.join('\n').trim() };
}

// Every debrief in the vault, by day and slug. A record that cannot be read, or one that is not bh.person/1, is kept
// with its error so the page says so (never dropped); a notes.md without a record is a debrief with no header.
export function allDebriefs(v) {
  if (!v || typeof v !== 'object') return [];
  if (READ.has(v)) return READ.get(v);
  const by = new Map(), files = v.day_files || {}, text = v.day_text || {};
  const at = (date, slug, kind = 'person') => { const k = `${kind}/${date}/${slug}`; if (!by.has(k)) by.set(k, { date, slug, kind, record: null, error: '', text: null, textError: '' }); return by.get(k); };
  for (const p of Object.keys(files)) {
    const m = REC.exec(p); if (!m || !realDay(m[1])) continue;
    const d = at(m[1], m[2]);
    let r = null; try { r = JSON.parse(files[p]); } catch { d.error = 'it is not valid JSON'; continue; }
    if (!r || typeof r !== 'object' || Array.isArray(r)) d.error = 'it is not a record';
    else if (r.schema !== 'bh.person/1') d.error = `its schema is ${str(String(r.schema ?? 'missing'), 40)}, not bh.person/1`;
    else d.record = r;
  }
  for (const [p, t] of Object.entries(text)) {
    const m = NOTES.exec(p) || ORG.exec(p); if (!m || !realDay(m[1])) continue;
    const d = at(m[1], m[2], NOTES.test(p) ? 'person' : 'company');
    if (typeof t === 'string' && t.startsWith('\u0000')) d.textError = t === '\u0000too long' ? 'It is too long to show here (over 256 KB).' : 'It could not be read.';
    else d.text = String(t ?? '');
  }
  const out = [...by.values()].map((d) => row(v, d));
  READ.set(v, out);
  return out;
}

function row(v, d) {
  const r = d.record || {}, src = r.source && typeof r.source === 'object' ? r.source : {};
  const lines = Array.isArray(src.lines) ? src.lines.filter((n) => Number.isInteger(n) && n > 0).slice(0, 2) : [];
  const memo = typeof src.file === 'string' && /^days\/\d{4}-\d{2}-\d{2}\/sources\/[^/]{1,200}$/.test(src.file) ? { file: src.file, lines } : null;
  const hold = ['publish', 'confidential'].filter((k) => typeof r[k] === 'string' && r[k].trim()).map((k) => str(r[k], 500));
  if (d.kind === 'company') return companyRow(v, d);
  const person = (v.people || []).find((p) => p.id === d.slug) || null;
  const orgId = person?.org || '', org = orgId ? (v.orgs || []).find((o) => o.id === orgId) || null : null;
  const lead = orgId ? (v.leads || []).find((l) => l.org === orgId) || null : null;
  return {
    date: d.date, slug: d.slug, kind: 'person', map: mapSection(v, d.date, d.slug),
    name: str(r.name, 200) || str(person?.name, 200) || d.slug, role: str(r.role, 200), org_text: str(r.org, 200),
    status: str(r.status, 300), by: str(r.added_by, 100), at: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str(r.added_at, 40)) ? str(r.added_at, 40) : '',
    memo, hold, error: d.error, text: d.text, textError: d.textError,
    status_state: STATES.includes(r.status_state) ? r.status_state : '',
    links: { person: person ? { id: person.id, name: str(person.name, 200) || person.id } : null, org: org ? { id: org.id, name: str(org.name, 200) || org.id } : null, lead: lead ? { org: lead.org, stage: str(String(lead.stage ?? ''), 60), next_step: str(lead.next_step, 300), next_step_due: DAY.test(str(lead.next_step_due, 10)) ? str(lead.next_step_due, 10) : '' } : null },
    other: otherFiles(v, d),
    since: addedSince(v, d),
  };
}

// The days that hold debriefs, oldest first.
export const debriefDays = (v) => [...new Set([...allDebriefs(v).map((d) => d.date), ...Object.keys(v?.day_text || {}).map((p) => (/^days\/(\d{4}-\d{2}-\d{2})\/(wrap|ideas|map)\.md$/.exec(p) || [])[1]).filter(realDay)])].sort();
// One day's debriefs, newest memo first (by the record's added_at), then by name (ux section 7: no "New" mark yet).
export function debriefsOn(v, date, kind = 'person') {
  if (!realDay(date)) return [];
  return allDebriefs(v).filter((d) => d.date === date && d.kind === kind).sort((a, b) => (b.at || '').localeCompare(a.at || '') || a.name.localeCompare(b.name));
}
export function debrief(v, date, slug, kind = 'person') {
  if (!realDay(date) || !SLUG.test(String(slug || ''))) return null;
  return allDebriefs(v).find((d) => d.date === date && d.slug === slug && d.kind === kind) || null;
}
// The other days this person (or company) has a debrief on (same slug and kind), for "Also met on".
export const otherDays = (v, d) => allDebriefs(v).filter((x) => x.slug === d.slug && x.kind === d.kind && x.date !== d.date).map((x) => x.date).sort();
// R39-2: a company's debrief, days/<date>/orgs/<slug>.md (no record file): the company by slug when the vault has it.
function companyRow(v, d) {
  const org = (v.orgs || []).find((o) => o.id === d.slug) || null, lead = org ? (v.leads || []).find((l) => l.org === org.id) || null : null;
  const h = /^#\s+(.+)$/m.exec(d.text || '');
  return { date: d.date, slug: d.slug, kind: 'company', name: str(org?.name, 200) || str(h?.[1], 200) || d.slug, role: '', org_text: '', status: '', by: '', at: '', memo: null, hold: [], error: '', text: d.text, textError: d.textError, status_state: '', map: '',
    links: { person: null, org: org ? { id: org.id, name: str(org.name, 200) || org.id } : null, lead: lead ? { org: lead.org, stage: str(String(lead.stage ?? ''), 60), next_step: str(lead.next_step, 300), next_step_due: DAY.test(str(lead.next_step_due, 10)) ? str(lead.next_step_due, 10) : '' } : null },
    other: [], since: { items: [], bad: [] } };
}
// R39-2: the day's own texts (wrap.md, ideas.md, map.md), each as kept by readVault: text, or null, or { error }.
export function dayTexts(v, date) {
  const t = v?.day_text || {}, one = (n) => { const x = t[`days/${date}/${n}.md`]; return x === undefined ? null : String(x).startsWith('\u0000') ? { error: x === '\u0000too long' ? 'too long' : 'unreadable' } : String(x); };
  return realDay(date) ? { wrap: one('wrap'), ideas: one('ideas'), map: one('map') } : { wrap: null, ideas: null, map: null };
}
// R39-2: this person's own section of the day's map.md (ux gen 1, 15:19 UTC): the "## " section whose heading is their
// slug, or names their folder (people/<slug>/); '' when the day has no map or no section for them.
// ux gen 1 (15:38 UTC): whether the day's map has any per-person section (a "## " heading that is a slug of that day, or
// a section naming a person folder), so page D can say once that it has none.
export function mapHasPeople(v, date) {
  const m = dayTexts(v, date).map;
  return typeof m === 'string' && allDebriefs(v).some((d) => d.kind === 'person' && d.date === date && mapSection(v, date, d.slug));
}
export function mapSection(v, date, slug) {
  const m = dayTexts(v, date).map;
  if (typeof m !== 'string') return '';
  // crm.security R39-2-1: a section headed by the slug first; a section that only mentions people/<slug>/ is the fallback.
  const secs = m.split(/\n(?=## )/).filter((sec) => sec.startsWith('## ')), body = (sec) => sec.replace(/^## .*\n?/, '').trim();
  const byHead = secs.find((sec) => ((/^## +(.*)$/m.exec(sec) || [])[1] || '').trim() === slug);
  if (byHead) return body(byHead);
  // qa Q37: the fallback only for a section whose heading names no other person mapped that day (a section headed by
  // another person's slug, or naming it, is theirs even when it mentions this folder first).
  const others = new Set(Object.keys({ ...(v?.day_files || {}), ...(v?.day_text || {}) }).map((p) => (new RegExp(`^days/${date}/people/([a-z0-9][a-z0-9-]{0,63})/`).exec(p) || [])[1]).filter((x) => x && x !== slug));
  const theirs = (sec) => { const h = ((/^## +(.*)$/m.exec(sec) || [])[1] || '').toLowerCase(); return [...others].some((o) => new RegExp(`(^|[^a-z0-9-])${o}($|[^a-z0-9-])`).test(h)); };
  const byPath = secs.find((sec) => sec.includes(`people/${slug}/`) && !theirs(sec));
  return byPath ? body(byPath) : '';
}
// How many characters that do not show, and on which lines (1-based, first ten).
export function hiddenChars(t) {
  const lines = String(t || '').split('\n'), at = [];
  let n = 0; lines.forEach((l, i) => { const k = (l.match(HIDDEN) || []).length; if (k) { n += k; if (at.length < 10) at.push(i + 1); } });
  return { count: n, lines: at };
}

// R39-0b (read only): block 4, "Added since" (ux section 7; crm.security A4 to A6, B3 to B5; ontology 0.4.4). Paths:
// additions days/<date>/people/<slug>/added/<UTC>.json (bh.addition/1: by, at, text; cl-8.crm.conductor, 15:26 UTC 10 Dec),
// findings research/<n>.json (bh.finding/1), asks research/asks/<UTC>.json (bh.research-ask/1) with <UTC>.reply.json.
// Nothing here checks a signature yet, so nothing is shown as "You added" or as from a known researcher (crm.security A6,
// B3): an addition shows who it says added it and its signer fingerprint, or "not signed"; every finding says "Not from a
// known researcher". Anything that cannot be used is said under the block, never dropped.
export const ADDITION_MAX = 16384, ASK_MAX = 1024, CLAIM_MAX = 4096;
const ISO_SHAPE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?Z$/;
// qa Q35: the shape and a real time (2026-99-99T99:99Z is no time): Date.parse must give back the same date, hour and minute.
const ISO = { test: (x) => { const t = String(x); if (!ISO_SHAPE.test(t)) return false; const d = Date.parse(t.replace(/(\.\d{3})\d+Z$/, '$1Z')); return Number.isFinite(d) && new Date(d).toISOString().slice(0, 16) === t.slice(0, 16); } };
// R39-0d: also the page's own lower-case stem (crm.security addendum 3, Q1), e.g. 20261211t120000z-1a2b3c4d.
const UTC = /^\d{8}T\d{6}Z$|^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}(-\d{2})?Z$|^\d{8}t\d{6}z-[0-9a-f]{8}$/;
const FP = /^sha256:[0-9a-f]{16,64}$/;
const bytes = (t) => new TextEncoder().encode(String(t)).length;
function addedSince(v, d) {
  const pre = `days/${d.date}/people/${d.slug}/`, ref = `days/${d.date}/people/${d.slug}`, files = v.day_files || {}, items = [], bad = [];
  const read = (p) => { try { const r = JSON.parse(files[p]); return r && typeof r === 'object' && !Array.isArray(r) ? r : null; } catch { return null; } };
  const refOk = (r) => r.debrief === undefined || r.debrief === ref; // crm.security addendum 1: a ref in the body must match the folder
  const paths = Object.keys(files).filter((p) => p.startsWith(pre + 'added/') || p.startsWith(pre + 'research/')).sort();
  const asks = new Map(), replies = new Map();
  for (const p of paths) {
    const rel = p.slice(pre.length);
    let m;
    if ((m = /^added\/([^/]+)\.json$/.exec(rel))) {
      // R39-0c (crm.security C2, C6): an id in the body must be the file's own name; a signed addition must carry debrief,
      // id and signer inside what was signed. The signature itself is checked by the page (crm/site/debrief-add.mjs).
      const r = read(p), signed = !!r && r.sig !== undefined;
      const why = !r ? 'it could not be read' : r.schema !== 'bh.addition/1' ? 'it is not bh.addition/1' : !refOk(r) ? 'it names another debrief' : r.id !== undefined && r.id !== m[1] ? 'its id is not its file name' : signed && (typeof r.sig !== 'string' || r.debrief !== ref || r.id !== m[1] || !FP.test(String(r.signer || ''))) ? 'it is signed, but what was signed does not name this debrief, its file and its signer' : !ISO.test(String(r.at || '')) ? 'its time is not an ISO time' : typeof r.text !== 'string' || !r.text.trim() ? 'it has no text' : r.text.includes('\u0000') ? 'it has a NUL character' : bytes(r.text) > ADDITION_MAX ? 'its text is over 16 KB' : '';
      if (why) { bad.push({ path: p, why }); continue; }
      items.push({ kind: 'addition', at: r.at, by: str(r.by, 100) || 'someone not named', signer: FP.test(String(r.signer || '')) ? r.signer : '', signed, text: r.text, path: p });
    } else if ((m = /^research\/asks\/([^/]+?)(\.reply)?\.json$/.exec(rel)) && UTC.test(m[1])) {
      const r = read(p);
      if (!r) { bad.push({ path: p, why: 'it could not be read' }); continue; }
      (m[2] ? replies : asks).set(m[1], { r, path: p });
    } else if ((m = /^research\/([^/]+)\.json$/.exec(rel))) {
      const r = read(p), all = Array.isArray(r?.sources) ? r.sources : [], srcs = all.slice(0, 20);
      const why = !r ? 'it could not be read' : r.schema !== 'bh.finding/1' ? 'it is not bh.finding/1' : !refOk(r) ? 'it names another debrief' : typeof r.claim !== 'string' || !r.claim.trim() ? 'it has no claim' : bytes(r.claim) > CLAIM_MAX ? 'its claim is over 4 KB' : !ISO.test(String(r.written_at || '')) ? 'its time is not an ISO time' : '';
      if (why) { bad.push({ path: p, why }); continue; }
      items.push({ kind: 'finding', at: r.written_at, by: str(r.researcher, 100) || 'a researcher not named', field: str(r.field, 100), claim: r.claim, confidence: ['confirmed', 'single-source'].includes(r.confidence) ? r.confidence : '',
        sources: srcs.map((x) => ({ url: str(x?.url, 2048), title: str(x?.title, 200) })), sources_over: Math.max(0, all.length - 20), ask: typeof r.ask === 'string' ? r.ask.slice(0, 40) : '', known: false, path: p });
    } else if (rel !== 'research/summary.md') bad.push({ path: p, why: 'it is not an addition, a finding or an ask' });
  }
  for (const [stem, { r, path }] of asks) {
    // R39-0d (C2, C6 as for additions): an id must be the file's own name; a signed ask carries debrief, id and signer.
    const signed = r.sig !== undefined;
    const no = r.schema !== 'bh.research-ask/1' ? 'it is not bh.research-ask/1' : !refOk(r) ? 'it names another debrief' : r.id !== undefined && r.id !== stem ? 'its id is not its file name'
      : signed && (typeof r.sig !== 'string' || r.debrief !== ref || r.id !== stem || !FP.test(String(r.signer || ''))) ? 'it is signed, but what was signed does not name this debrief, its file and its signer' : '';
    if (no) { bad.push({ path, why: no }); continue; }
    const what = typeof r.what === 'string' ? r.what : '';
    if (!what.trim() || bytes(what) > ASK_MAX || what.includes('\u0000')) { bad.push({ path, why: !what.trim() ? 'it has no question' : what.includes('\u0000') ? 'it has a NUL character' : 'its question is over 1 KB' }); continue; } // qa Q40
    // crm.security D2: "answered" counts only findings in this folder that name the ask; a reply alone means "taken".
    const rep = replies.get(stem)?.r, mine = items.filter((i) => i.kind === 'finding' && i.ask === stem), answers = mine.length, answered = answers > 0, latest = mine.map((i) => String(i.at || '')).sort().pop() || '';
    items.push({ kind: 'ask', answers, latest, at: ISO.test(String(r.created || r.at || '')) ? String(r.created || r.at) : '', by: str(r.by, 100), what, state: answered ? 'answered' : rep ? 'taken' : 'waiting', stem, path, signed, signer: FP.test(String(r.signer || '')) ? r.signer : '' });
  }
  for (const [stem, { path }] of replies) if (!asks.has(stem)) bad.push({ path, why: 'there is no ask beside it' });
  items.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { items, bad };
}
