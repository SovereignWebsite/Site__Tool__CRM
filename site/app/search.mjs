// S1 (F3, Dinis 15 Dec 2026: "I want to find somebody, a name ... I want to find a company"): one search across what the CRM
// already shows: people (Contacts and the people only the day folders know), companies, the days captured and leads. Read only,
// from the vault already in memory; it searches names, roles, companies, email addresses, domains and next steps, never notes
// or mail text. Runs the same in Node and the browser (build-site copies it next to crm.mjs).
// By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026. Apache-2.0.
import { allDebriefs, debriefDays } from './debriefs.mjs';

export const SEARCH_MAX = 8;
// Lower case, accents off (Tomás finds tomas), spaces squeezed.
export const fold = (s) => String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
// How well one text matches: 3 the whole text starts with it, 2 a word starts with it, 1 it is inside, 0 not at all.
function score(text, q) {
  const t = fold(text);
  if (!t || !q) return 0;
  if (t.startsWith(q)) return 3;
  if (t.split(/[\s@.,()/-]+/).some((w) => w.startsWith(q))) return 2;
  return t.includes(q) ? 1 : 0;
}
const best = (fields, q) => Math.max(0, ...fields.map((f, i) => score(f, q) * (i === 0 ? 10 : 1))); // the name counts most
const rank = (rows, q) => rows.map((r) => ({ ...r, s: best(r.fields, q) })).filter((r) => r.s > 0)
  .sort((a, b) => b.s - a.s || a.label.localeCompare(b.label)).map(({ fields, s, ...r }) => r);

// { q, people, companies, days, leads, more: { people, ... } }: at most `max` of each, best first; `more` counts the rest.
export function searchVault(v, query, { max = SEARCH_MAX, dayName = (d) => d } = {}) {
  const q = fold(query).slice(0, 100), out = { q, people: [], companies: [], days: [], leads: [], more: { people: 0, companies: 0, days: 0, leads: 0 } };
  if (!v || q.length < 1) return out;
  const orgName = new Map((v.orgs || []).map((o) => [o.id, String(o.name || o.id)]));
  const people = new Map((v.people || []).map((p) => [p.id, { href: `#/person/${encodeURIComponent(p.id)}`, label: String(p.name || p.id), sub: [p.role, orgName.get(p.org)].filter(Boolean).join(', '), fields: [p.name, p.role, orgName.get(p.org), ...(p.emails || [])] }]));
  for (const d of allDebriefs(v).filter((x) => x.kind === 'person' && !people.has(x.slug))) people.set(d.slug, { href: `#/person/${encodeURIComponent(d.slug)}`, label: d.name, sub: [d.role, d.org_text, 'from the day folders'].filter(Boolean).join(', '), fields: [d.name, d.role, d.org_text] });
  const companies = (v.orgs || []).map((o) => ({ href: `#/company/${encodeURIComponent(o.id)}`, label: String(o.name || o.id), sub: String(o.domain || ''), fields: [o.name, o.domain] }));
  const days = debriefDays(v).map((d) => ({ href: `#/debriefs/${encodeURIComponent(d)}`, label: dayName(d), sub: d, fields: [dayName(d), d] }));
  const leads = (v.leads || []).filter((l) => orgName.has(l.org)).map((l) => ({ href: `#/company/${encodeURIComponent(l.org)}`, label: orgName.get(l.org), sub: [l.stage, l.next_step].filter(Boolean).join(': '), fields: [orgName.get(l.org), l.next_step, l.owner] }));
  for (const [k, rows] of [['people', [...people.values()]], ['companies', companies], ['days', days], ['leads', leads]]) {
    const r = rank(rows, q);
    out[k] = r.slice(0, max); out.more[k] = Math.max(0, r.length - max);
  }
  return out;
}
