// R39-1, the mini debriefs (Dinis, 10 Dec 2026 ~15:09 UTC, via cl-8.crm.conductor gen 7: "the mini debriefs written for each
// of his memos ... read only, to the web and the app"; page shape by cl-8.crm.ux gen 1, Site__Agent__UX aaac47a, section 7).
// One debrief per person per day: the event agent's days/<date>/people/<slug>/record.json (bh.person/1) for the header and
// its notes.md (readVault's v.day_text) for the text. Read only: nothing here writes, reads the page or the network.
// Runs the same in Node and the browser (build-site copies it next to crm.mjs). By cl-8.crm.llm-dev@dinis gen 1. Apache-2.0.
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/; // also the shared people/<slug>.json id
const REC = /^days\/(\d{4}-\d{2}-\d{2})\/people\/([a-z0-9][a-z0-9-]{0,63})\/record\.json$/;
const NOTES = /^days\/(\d{4}-\d{2}-\d{2})\/people\/([a-z0-9][a-z0-9-]{0,63})\/notes\.md$/;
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
  return Object.keys(v.day_files || {}).filter((p) => p.startsWith(pre)).map((p) => p.slice(pre.length)).filter((n) => n !== 'record.json' && n !== 'notes.md').sort()
    .map((name) => ({ name, kind: (KIND.find(([re]) => re.test(name)) || [null, 'file'])[1] }));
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
  const at = (date, slug) => { const k = `${date}/${slug}`; if (!by.has(k)) by.set(k, { date, slug, record: null, error: '', text: null, textError: '' }); return by.get(k); };
  for (const p of Object.keys(files)) {
    const m = REC.exec(p); if (!m) continue;
    const d = at(m[1], m[2]);
    let r = null; try { r = JSON.parse(files[p]); } catch { d.error = 'it is not valid JSON'; continue; }
    if (!r || typeof r !== 'object' || Array.isArray(r)) d.error = 'it is not a record';
    else if (r.schema !== 'bh.person/1') d.error = `its schema is ${str(String(r.schema ?? 'missing'), 40)}, not bh.person/1`;
    else d.record = r;
  }
  for (const [p, t] of Object.entries(text)) {
    const m = NOTES.exec(p); if (!m) continue;
    const d = at(m[1], m[2]);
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
  const person = (v.people || []).find((p) => p.id === d.slug) || null;
  const orgId = person?.org || '', org = orgId ? (v.orgs || []).find((o) => o.id === orgId) || null : null;
  const lead = orgId ? (v.leads || []).find((l) => l.org === orgId) || null : null;
  return {
    date: d.date, slug: d.slug, kind: 'person',
    name: str(r.name, 200) || str(person?.name, 200) || d.slug, role: str(r.role, 200), org_text: str(r.org, 200),
    status: str(r.status, 300), by: str(r.added_by, 100), at: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str(r.added_at, 40)) ? str(r.added_at, 40) : '',
    memo, hold, error: d.error, text: d.text, textError: d.textError,
    status_state: STATES.includes(r.status_state) ? r.status_state : '',
    links: { person: person ? { id: person.id, name: str(person.name, 200) || person.id } : null, org: org ? { id: org.id, name: str(org.name, 200) || org.id } : null, lead: lead ? { org: lead.org, stage: str(String(lead.stage ?? ''), 60), next_step: str(lead.next_step, 300), next_step_due: DAY.test(str(lead.next_step_due, 10)) ? str(lead.next_step_due, 10) : '' } : null },
    other: otherFiles(v, d),
  };
}

// The days that hold debriefs, oldest first.
export const debriefDays = (v) => [...new Set(allDebriefs(v).map((d) => d.date))].sort();
// One day's debriefs, newest memo first (by the record's added_at), then by name (ux section 7: no "New" mark yet).
export function debriefsOn(v, date) {
  if (!DAY.test(String(date || ''))) return [];
  return allDebriefs(v).filter((d) => d.date === date).sort((a, b) => (b.at || '').localeCompare(a.at || '') || a.name.localeCompare(b.name));
}
export function debrief(v, date, slug) {
  if (!DAY.test(String(date || '')) || !SLUG.test(String(slug || ''))) return null;
  return allDebriefs(v).find((d) => d.date === date && d.slug === slug) || null;
}
// The other days this person has a debrief on (same slug), for "Also on".
export const otherDays = (v, d) => allDebriefs(v).filter((x) => x.slug === d.slug && x.date !== d.date).map((x) => x.date).sort();
// How many characters that do not show, and on which lines (1-based, first ten).
export function hiddenChars(t) {
  const lines = String(t || '').split('\n'), at = [];
  let n = 0; lines.forEach((l, i) => { const k = (l.match(HIDDEN) || []).length; if (k) { n += k; if (at.length < 10) at.push(i + 1); } });
  return { count: n, lines: at };
}
