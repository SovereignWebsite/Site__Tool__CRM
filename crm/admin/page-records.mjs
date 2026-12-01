// The page records as pages (org-task0057; org-task0067 for the levels list): /admin/pages/ lists every page record in
// crm/admin/page-workflows/ (crm.page-workflow/1) with its question, UX level, version and next step, then the pages by
// level; /admin/pages/<page>/ shows one record in cl-1.crm.design's layout (mock-up of /admin/pages/you-invitee/, 1 Dec
// 2026): the question, at a glance, the workflow, the states, who sees what, the versions, the evidence, the record's own
// words (its .md) and where it came from. Comments on a page live in a vault (crm.comment/1 on { type: 'page', id }), so
// the page says where they go rather than showing them. Static HTML, no script. Built by crm/scripts/build-admin.mjs.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { UX_LEVELS } from '../model/crm.mjs';
import { mdToHtml } from './articles.mjs';

const SITE = 'https://crm.tool.sovereignweb.site';
const GH = 'https://github.com';
const SRC = `${GH}/SovereignWebsite/Site__Tool__CRM/blob/dev/crm/admin/page-workflows`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (iso) => { const d = new Date(iso || ''); return Number.isNaN(+d) ? esc(iso || 'not recorded') : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`; };
const short = (name) => String(name || '').split('@')[0];
export const levelOf = (n) => UX_LEVELS.find((l) => l.id === n) || null;
const levelText = (n) => { const l = levelOf(n); return l ? `${l.label} ${l.name}` : 'Not measured yet'; };
// Where a page's route opens: the app's hash routes under /app/, the site's own paths as they are.
export const routeHref = (route) => (String(route || '').startsWith('#/') ? `${SITE}/app/${route}` : `${SITE}${route || '/'}`);
// A ref as a link where it can be one (gh: to GitHub, git: to the commit); others as text.
// The CRM moved from AgentiCCells__Cell__Email (crm/) to Site__Tool__CRM on 1 Dec 2026: a ref to the old place points here
// when the file is here (localRefs, at build), and is plain text otherwise, never a link that 404s.
export const LEGACY = 'gh:AgentiCCells/AgentiCCells__Cell__Email/';
export function localRefs(rec, exists) {
  const fix = (x) => (x?.ref && x.ref.startsWith(LEGACY) ? { ...x, ref: exists(x.ref.slice(LEGACY.length).split('#')[0]) ? 'gh:SovereignWebsite/Site__Tool__CRM/' + x.ref.slice(LEGACY.length) : 'legacy:' + x.ref.slice(LEGACY.length) } : x);
  return { ...rec, versions: (rec.versions || []).map(fix), evidence: (rec.evidence || []).map(fix) };
}
function refLink(ref) {
  const r = String(ref || ''); let m;
  if (r.startsWith(LEGACY) || r.startsWith('legacy:')) return `<code>${esc(r.replace(/^legacy:/, ''))}</code> <span class="pr-muted">(in the legacy Email Cell, not here)</span>`;
  if ((m = r.match(/^gh:([^/]+)\/([^/]+)\/([^#]+?)(?:#(.+))?$/))) return `<a href="${GH}/${esc(m[1])}/${esc(m[2])}/tree/dev/${esc(m[3])}${m[4] ? '#' + esc(m[4]) : ''}">${esc(m[3].split('/').pop())}</a>`;
  if ((m = r.match(/^git:([^/]+)\/([^@]+)@([0-9a-f]{7,40})$/))) return `<a href="${GH}/${esc(m[1])}/${esc(m[2])}/commit/${esc(m[3])}"><code>${esc(m[3].slice(0, 7))}</code></a>`;
  return r ? `<code>${esc(r)}</code>` : '';
}
const latest = (rec) => (rec.versions || [])[0] || null;

// One record's page: { path, title, description, mark, h1, next, body, wide, css } for pages.mjs's page().
export function recordPage(rec, md = '') {
  const v = latest(rec), states = rec.states || [], tr = rec.transitions || [], ev = rec.evidence || [], prof = rec.profiles || {};
  const stateName = (id) => states.find((s) => s.id === id)?.title || id;
  const mock = (s) => {
    const shot = (kind, src) => (src ? `<figure><img src="${esc(src)}" alt="${esc(`${s.title}, ${kind}`)}" loading="lazy"><figcaption>${kind}</figcaption></figure>` : '');
    const both = shot('Phone', s.mock?.phone) + shot('Desktop', s.mock?.desktop);
    return `<article class="pr-state" id="s-${esc(s.id)}"><h3><b>${esc(s.id)}</b> ${esc(s.title)}${s.version ? ` <span class="pr-v">${esc(s.version)}</span>` : ''}</h3>${both || '<p class="pr-muted">No mock-up yet.</p>'}</article>`;
  };
  const own = String(md || '').replace(/^# [^\n]*\n/, '').replace(/^(#{2,3}) /gm, (x, h) => `${h}# `);
  return {
    path: `/admin/pages/${rec.page}/`, title: `${rec.name}: page record`, mark: 'Admin · Pages', h1: rec.name, wide: true, css: '/admin/pages.css',
    description: `The page record for ${rec.name} (${rec.route}): the question it answers, its UX level, workflow, states, versions and evidence.`,
    next: rec.design_next ? esc(rec.design_next) : 'No next step is recorded yet.',
    body: `<p class="pr-question"><small>The question it answers</small>${esc(rec.question)}</p>
<p class="pr-head"><span>Owner: ${esc(short(rec.owner))}</span> <span>Route: <code>${esc(rec.route)}</code></span> <a class="pr-btn" href="${esc(routeHref(rec.route))}">Open the page</a></p>

<h2 id="h-glance">At a glance</h2>
<ul class="pr-tiles">
<li><b>${esc(levelOf(rec.ux_level)?.label || 'none')}</b><span>${esc(levelOf(rec.ux_level)?.name || 'UX level not measured yet')}</span></li>
<li><b>${esc(v?.v || 'none')}</b><span>record version${v ? `, ${when(v.at)}` : ''}</span></li>
<li><b>${states.length}</b><span>state${states.length === 1 ? '' : 's'}</span></li>
<li><b>${ev.length}</b><span>piece${ev.length === 1 ? '' : 's'} of evidence</span></li>
<li><b>${Object.keys(prof).length || 'all'}</b><span>${Object.keys(prof).length ? 'profiles with their own view' : 'profiles see the same page'}</span></li>
</ul>

<h2 id="h-flow">The workflow</h2>
<ol class="pr-flow">${states.map((s) => `<li><a class="pr-node" href="#s-${esc(s.id)}"><b>${esc(s.id)}</b><span>${esc(s.title)}</span></a></li>`).join('')}</ol>
${tr.length ? `<div class="pr-scroll"><table><thead><tr><th>From</th><th>To</th><th>On</th></tr></thead><tbody>${tr.map((t) => `<tr><td>${esc(t.from)} ${esc(stateName(t.from))}</td><td>${esc(t.to)} ${esc(stateName(t.to))}</td><td>${esc(t.on || t.when || t.event || '')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="pr-muted">No transitions recorded: one state, as live today.</p>'}

<h2 id="h-states">The states</h2>
<div class="pr-states">${states.map(mock).join('')}</div>

<h2 id="h-who">Who sees what</h2>
${Object.keys(prof).length ? `<div class="pr-scroll"><table><thead><tr><th>Profile</th><th>Sees</th></tr></thead><tbody>${Object.entries(prof).map(([k, x]) => `<tr><td>${esc(k)}</td><td>${esc(typeof x === 'string' ? x : Array.isArray(x) ? x.join(', ') : Object.entries(x || {}).map(([a, b]) => `${a}: ${Array.isArray(b) ? b.join(', ') : b}`).join('; '))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="pr-muted">Every profile sees the same page.</p>'}
${(rec.principles || []).length ? `<p class="pr-chips">${rec.principles.map((p) => `<span class="pr-chip">${esc(p)}</span>`).join(' ')}</p>` : ''}

<h2 id="h-ver">Versions, newest first</h2>
<div class="pr-scroll"><table><thead><tr><th>Version</th><th>When</th><th>What changed</th><th>Why</th><th>By</th></tr></thead><tbody>
${(rec.versions || []).map((x) => `<tr><td>${esc(x.v)}</td><td>${when(x.at)}</td><td>${esc(x.what)}</td><td>${esc(x.why || '')}${x.ref ? ` ${refLink(x.ref)}` : ''}</td><td>${esc(short(x.by))}</td></tr>`).join('') || '<tr><td colspan="5">None recorded.</td></tr>'}
</tbody></table></div>

<h2 id="h-ev">Evidence</h2>
<ul class="plain">${ev.map((e) => `<li><strong>${esc(e.kind)}</strong>, ${when(e.at)}, ${esc(short(e.by))}: ${esc(e.what)}${e.ref ? ` ${refLink(e.ref)}` : ''}</li>`).join('') || '<li>None yet.</li>'}</ul>

${(rec.components || []).length ? `<h2 id="h-comp">Components</h2><p>${rec.components.map((c) => `<code>${esc(c)}</code>`).join(', ')}</p>` : ''}

${own.trim() ? `<h2 id="h-words">In its own words</h2>\n<div class="pr-words">${mdToHtml(own)}</div>` : ''}

<h2 id="h-prov">Where this came from, and where comments go</h2>
<p>The record is <a href="${SRC}/${esc(rec.page)}.json"><code>crm/admin/page-workflows/${esc(rec.page)}.json</code></a>${own.trim() ? `, with its words in <a href="${SRC}/${esc(rec.page)}.md"><code>${esc(rec.page)}.md</code></a>` : ''}. Every change to this page lands here first, as a new version.</p>
<p>A comment, a bug or a challenge on this page is a comment in the team's vault on page <code>${esc(rec.page)}</code> (crm.comment/1, on: { type: 'page', id: '${esc(rec.page)}' }); tell cl-1.conductor.crm.</p>`,
  };
}

// The index: every record, then the pages by UX level (org-task0067).
// The table, lowest UX level first, then by name within a level; pages not measured yet last (cl-1.crm.design, 19:30 UTC).
const byName = (a, b) => String(a.name).localeCompare(String(b.name));
const rank = (r) => (levelOf(r.ux_level) ? r.ux_level : Infinity);
export const sortRecords = (records) => [...records].sort((a, b) => rank(a) - rank(b) || byName(a, b));
// The counts line: "13 pages: 1 at U0, 9 at U2, 3 at U3", and one bar segment per level, sized by its count (CSS only;
// the bar is hidden from screen readers, the line is its text).
export function levelCounts(records) {
  const levels = UX_LEVELS.map((l) => ({ id: l.label, name: l.name, n: records.filter((r) => r.ux_level === l.id).length })).filter((x) => x.n);
  const none = records.filter((r) => !levelOf(r.ux_level)).length;
  const parts = [...levels.map((x) => `${x.n} at ${x.id}`), ...(none ? [`${none} not measured yet`] : [])];
  return { total: records.length, levels, none, text: `${records.length} page${records.length === 1 ? '' : 's'}${parts.length ? ': ' + parts.join(', ') : ''}` };
}
function countsHtml(c) {
  const seg = (cls, n, title) => `<span class="pr-seg ${cls} pr-n${Math.min(n, 99)}" title="${esc(title)}"></span>`;
  return `<p class="pr-counts">${esc(c.text)}</p>
<div class="pr-bar" aria-hidden="true">${c.levels.map((x) => seg(`pr-${x.id.toLowerCase()}`, x.n, `${x.n} at ${x.id} ${x.name}`)).join('')}${c.none ? seg('pr-none', c.none, `${c.none} not measured yet`) : ''}</div>`;
}
export function recordsIndex(records) {
  const list = sortRecords(records);
  const byLevel = UX_LEVELS.slice().reverse().map((l) => ({ l, pages: list.filter((r) => r.ux_level === l.id) })).filter((x) => x.pages.length);
  const none = list.filter((r) => !levelOf(r.ux_level));
  return {
    path: '/admin/pages/', title: 'Pages', mark: 'Admin · Pages', h1: 'Every page and the question it answers', wide: true, css: '/admin/pages.css',
    description: 'Each page of the CRM as a record: the question it answers, its UX level, its version and its next step.',
    next: none.length ? `${none.length} page${none.length === 1 ? ' has' : 's have'} no UX level yet: measure ${none.length === 1 ? 'it' : 'them'} (see the list by level below).` : 'Open a page to see its workflow, versions and evidence.',
    body: `${countsHtml(levelCounts(list))}
<div class="pr-scroll"><table><thead><tr><th>Page</th><th>The question it answers</th><th>Level</th><th>Version</th><th>Next</th></tr></thead><tbody>
${list.map((r) => `<tr><td><a href="/admin/pages/${esc(r.page)}/">${esc(r.name)}</a><div class="pr-muted"><code>${esc(r.route)}</code></div></td><td>${esc(r.question)}</td><td>${esc(levelOf(r.ux_level)?.label || 'none')}</td><td>${esc(latest(r)?.v || 'none')}</td><td>${esc(r.design_next || '')}</td></tr>`).join('\n')}
</tbody></table></div>

<h2 id="h-levels">By UX level</h2>
<p class="pr-muted">U0 Broken, U1 Works, U2 Clean, U3 Answers its question, U4 Proven, U5 Exemplary.</p>
<ul class="plain">${byLevel.map(({ l, pages }) => `<li><strong>${esc(l.label)} ${esc(l.name)}</strong> (${pages.length}): ${pages.map((r) => `<a href="/admin/pages/${esc(r.page)}/">${esc(r.name)}</a>`).join(', ')}</li>`).join('')}${none.length ? `<li><strong>Not measured yet</strong> (${none.length}): ${none.map((r) => `<a href="/admin/pages/${esc(r.page)}/">${esc(r.name)}</a>`).join(', ')}</li>` : ''}</ul>`,
  };
}
// The data behind the index, for its agent view.
export const recordsData = (records) => ({ counts: levelCounts(records).text, pages: sortRecords(records).map((r) => ({ page: r.page, name: r.name, route: r.route, question: r.question, ux_level: r.ux_level ?? null, level: levelText(r.ux_level), version: latest(r)?.v || null, design_next: r.design_next || null, human: `/admin/pages/${r.page}/` })) });

export const PAGES_CSS = `/* The page records (crm/admin/page-records.mjs), after cl-1.crm.design's mock-up. Colours from /policy/policy.css. */
.pr-question { font-size: 1.15rem; font-weight: 600; max-width: 60ch; margin: 0 0 8px; }
.pr-question small { display: block; font-size: 0.75rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
.pr-head { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; }
.pr-btn { display: inline-flex; align-items: center; min-height: 40px; padding: 8px 14px; border: 1.5px solid currentColor; border-radius: 8px; font-weight: 600; text-decoration: none; }
.pr-tiles { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.pr-tiles li { border: 1px solid; border-color: color-mix(in srgb, currentColor 20%, transparent); border-radius: 10px; padding: 10px 12px; }
.pr-tiles b { display: block; font-size: 1.5rem; font-variant-numeric: tabular-nums; }
.pr-tiles span, .pr-muted { font-size: 0.875rem; }
.pr-flow { list-style: none; margin: 0 0 10px; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.pr-node { display: grid; gap: 2px; min-width: 120px; padding: 8px 12px; border: 1.5px solid currentColor; border-radius: 10px; text-decoration: none; }
.pr-node b, .pr-state h3 b { font-family: ui-monospace, Menlo, Consolas, monospace; }
.pr-states { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
.pr-state { border: 1px solid; border-color: color-mix(in srgb, currentColor 20%, transparent); border-radius: 10px; padding: 10px 12px; min-width: 0; }
.pr-state h3 { margin: 0 0 6px; font-size: 1rem; }
.pr-state img { max-width: 100%; height: auto; border-radius: 6px; }
.pr-v { font-size: 0.75rem; font-weight: 500; opacity: 0.75; }
.pr-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.pr-chip { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 0.75rem; padding: 4px 8px; border-radius: 99px; border: 1px solid currentColor; }
.pr-words { max-width: 70ch; }
.pr-scroll { overflow-x: auto; }
.pr-counts { font-weight: 600; margin: 0 0 6px; }
.pr-bar { display: flex; height: 12px; border-radius: 99px; overflow: hidden; gap: 2px; margin: 0 0 16px; max-width: 44rem; }
.pr-seg { display: block; min-width: 4px; }
/* One token per level, light and dark, each at least 3:1 against the page background (cl-1.crm.design, 20:05 UTC). */
:root { --pr-u0: #a3341f; --pr-u1: #b8652a; --pr-u2: #5d5c57; --pr-u3: #2f6b4f; --pr-u4: #1d5a85; --pr-u5: #7a5a12; --pr-none: #8a877e; }
@media (prefers-color-scheme: dark) { :root { --pr-u0: #f0866f; --pr-u1: #e7a26a; --pr-u2: #b4b2aa; --pr-u3: #7fc3a0; --pr-u4: #8cc4ec; --pr-u5: #e7b84a; } }
.pr-u0 { background: var(--pr-u0); } .pr-u1 { background: var(--pr-u1); } .pr-u2 { background: var(--pr-u2); } .pr-u3 { background: var(--pr-u3); } .pr-u4 { background: var(--pr-u4); } .pr-u5 { background: var(--pr-u5); } .pr-none { background: repeating-linear-gradient(45deg, var(--pr-none) 0 4px, transparent 4px 8px); }
${Array.from({ length: 99 }, (_, i) => `.pr-n${i + 1}{flex-grow:${i + 1}}`).join('')}
`;
