// The workshop (org-task0061; Dinis Cruz, 1 Dec 2026: "mini UIs with mini tools that allows me to try different
// components, and even have a section where we workflow and workshop components, and then we figure out what we add to the
// main one"). cl-1.crm.design's shape (1 Dec 2026, 19:20 and 19:24 UTC), agreed with cl-1.conductor.crm (19:24 UTC):
// - /workshop/: one card per experiment (name, question, status chip, owner, "Try it"), a "Show" filter, Trying first;
//   a Moved card says where it went, a Dropped card why.
// - /workshop/<id>/: the question, a control bar (Width; Try it as: design, theme, light or dark), the piece live in an
//   iframe of /workshop/<id>/frame.html on made-up data, "What we learned", and "Ready to move" (four checks; all four
//   ticked and the chip reads Ready to move).
// Source: crm/workshop/<id>/experiment.json (crm.workshop.experiment/1) beside the piece's own code. The outer pages load
// one same-origin script, /workshop/workshop.js (no network, no storage); the frame loads /workshop/frame.js and the
// piece's module. No inline script, so the site's CSP (script-src 'self') needs nothing new. Built by build-admin.mjs.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.

const SITE = 'https://crm.tool.sovereignweb.site';
const SRC = 'https://github.com/SovereignWebsite/Site__Tool__CRM/tree/dev/crm/workshop';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = (name) => String(name || '').split('@')[0];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const date = (iso) => { const d = new Date(iso || ''); return Number.isNaN(+d) ? esc(iso || '') : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

export const STATUSES = [
  { id: 'trying', name: 'Trying' },
  { id: 'ready', name: 'Ready to move' },
  { id: 'moved', name: 'Moved' },
  { id: 'dropped', name: 'Dropped' },
];
export const CHECKS = [
  { id: 'axe', name: 'Axe clean at 390 and 1440' },
  { id: 'sherpa', name: 'Walked cold by the sherpa' },
  { id: 'record', name: 'Page record written (crm/admin/page-workflows)' },
  { id: 'agreed', name: 'Owner and conductor agree' },
];
// The controls. frame.js holds the same lists and checks every query value against them.
export const WIDTHS = [390, 820, 1440]; // after Fit, the default: the frame as wide as the stage (sherpa walk 13)
export const DESIGNS = [{ id: 'day', name: 'The Day' }, { id: 'board', name: 'The Board' }];
export const THEMES = [{ id: 'auto', name: 'Auto' }, { id: 'day', name: 'Day' }, { id: 'board', name: 'Board' }, { id: 'ledger', name: 'Ledger' }, { id: 'map', name: 'Map' }, { id: 'night', name: 'Night' }];
export const MODES = [{ id: 'light', name: 'Light' }, { id: 'dark', name: 'Dark' }];

const ID = /^[a-z0-9][a-z0-9-]{0,40}$/;
// An experiment as written, checked; throws with the file's id on anything the pages cannot show.
export function checkExperiment(x, dirName) {
  const bad = (m) => { throw new Error(`crm/workshop/${dirName}/experiment.json: ${m}`); };
  if (!x || x.schema !== 'crm.workshop.experiment/1') bad('schema must be crm.workshop.experiment/1');
  if (!ID.test(x.id || '') || x.id !== dirName) bad('id must match its folder');
  for (const k of ['name', 'question', 'owner']) if (typeof x[k] !== 'string' || !x[k].trim()) bad(`${k} is missing`);
  if (!STATUSES.some((s) => s.id === x.status)) bad(`status must be one of ${STATUSES.map((s) => s.id).join(', ')}`);
  if (x.status === 'moved' && !(x.moved_to?.page && x.moved_to?.version)) bad('a moved experiment says where it went (moved_to.page and .version)');
  if (x.status === 'dropped' && !String(x.dropped_because || '').trim()) bad('a dropped experiment says why (dropped_because)');
  if (x.css != null && !/^[a-z0-9-]+\.css$/.test(x.css)) bad('css is a file name in its folder, like piece.css');
  if (x.design != null && !DESIGNS.some((d) => d.id === x.design)) bad(`design must be one of ${DESIGNS.map((d) => d.id).join(', ')}`);
  if (x.note != null && typeof x.note !== 'string') bad('note is text');
  if (!Array.isArray(x.findings)) bad('findings must be a list');
  for (const f of x.findings) if (!f?.at || !f?.text) bad('each finding has at and text');
  return x;
}
// Trying with all four checks ticked reads Ready to move.
export function statusOf(x) {
  if (x.status === 'trying' && CHECKS.every((c) => x.checklist?.[c.id] === true)) return 'ready';
  return x.status;
}
const statusName = (id) => STATUSES.find((s) => s.id === id)?.name || id;
const order = (id) => STATUSES.findIndex((s) => s.id === id);
export const sortExperiments = (xs) => [...xs].sort((a, b) => order(statusOf(a)) - order(statusOf(b)) || a.name.localeCompare(b.name));
const chip = (st) => `<span class="ws-chip ws-${esc(st)}">${esc(statusName(st))}</span>`;
const outcome = (x) => (x.status === 'moved' ? `<p class="ws-out">Moved to <a href="${esc(x.moved_to.page)}">${esc(x.moved_to.page)}</a>, version ${esc(x.moved_to.version)}.</p>`
  : x.status === 'dropped' ? `<p class="ws-out">Dropped: ${esc(x.dropped_because)}</p>` : '');
const radios = (name, legend, items, checked, cls) => `<fieldset class="${cls}"><legend>${esc(legend)}</legend>${items.map((it) => `<label><input type="radio" name="${name}" value="${esc(it.id)}"${it.id === checked ? ' checked' : ''}> ${esc(it.name)}</label>`).join('')}</fieldset>`;
const select = (id, label, items, value) => `<label for="${id}">${esc(label)}</label> <select id="${id}" name="${id}">${items.map((it) => `<option value="${esc(it.id)}"${it.id === value ? ' selected' : ''}>${esc(it.name)}</option>`).join('')}</select>`;

// The index: { path, title, ... } for pages.mjs's page().
export function workshopIndex(xs) {
  const sorted = sortExperiments(xs);
  const cards = sorted.map((x) => { const st = statusOf(x); return `<li class="card ws-card" data-status="${esc(st)}">
<h2><a href="/workshop/${esc(x.id)}/">${esc(x.name)}</a></h2> ${chip(st)}
<p>${esc(x.question)}</p>
<p class="ws-owner">Owner: ${esc(short(x.owner))}</p>${outcome(x)}
<p><a class="ws-try" href="/workshop/${esc(x.id)}/">Try it<span class="visually-hidden">: ${esc(x.name)}</span></a></p>
</li>`; }).join('\n');
  return {
    path: '/workshop/', title: 'Workshop', mark: 'Admin · Workshop', h1: 'Workshop', wide: true, css: '/workshop/workshop.css', script: '/workshop/workshop.js',
    description: 'Where small pieces of the CRM are tried before they move into the main site.',
    next: 'Pick an experiment and press Try it: it runs on made-up data only.',
    body: `<p>Where small pieces of the CRM are tried before they move into the main site.</p>
${radios('show', 'Show', [...STATUSES, { id: 'all', name: 'All' }], 'all', 'ws-show')}
<p class="ws-count" role="status" aria-live="polite"></p>
<ul class="cards ws-cards">
${cards || '<li class="card">No experiments yet.</li>'}
</ul>
<p>Each experiment is a folder in <a href="${SRC}">crm/workshop/</a>: its experiment.json and the piece's own code. Made-up data only.</p>`,
  };
}

// One experiment's page.
export function experimentPage(x) {
  const st = statusOf(x);
  const findings = [...x.findings].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const learned = findings.length ? `<ul class="ws-learned">${findings.map((f) => `<li><time datetime="${esc(f.at)}">${date(f.at)}</time>${f.by ? `, ${esc(short(f.by))}` : ''}: ${esc(f.text)}${f.walk ? ` <a href="${esc(f.walk)}">The walk</a>` : ''}</li>`).join('')}</ul>`
    : '<p>Nothing yet: the sherpa has not walked it.</p>';
  const ticks = `<ul class="ws-checks">${CHECKS.map((c) => { const on = x.checklist?.[c.id] === true; return `<li class="${on ? 'ws-on' : 'ws-off'}"><span aria-hidden="true">${on ? '✓' : '○'}</span> ${esc(c.name)}<span class="visually-hidden">: ${on ? 'done' : 'not yet'}</span></li>`; }).join('')}</ul>`;
  // The piece opens in its own design when it is about one (The Board: walk 13).
  const design = x.design || 'day';
  const src = `/workshop/${x.id}/frame.html?design=${design}&theme=auto&mode=light`;
  return {
    path: `/workshop/${x.id}/`, title: `${x.name}: workshop`, mark: 'Admin · Workshop', h1: x.name, wide: true, css: '/workshop/workshop.css', script: '/workshop/workshop.js',
    description: `A workshop experiment: ${x.question}`,
    next: st === 'ready' ? 'All four checks are done: cl-1.conductor.crm lands it in the main site.' : st === 'trying' ? 'Try it below at each width and theme, then tell its owner what you found.' : 'This experiment is closed; it stays here as a record.',
    body: `<p class="ws-question">${esc(x.question)}</p>${x.note ? `\n<p class="ws-note">${esc(x.note)}</p>` : ''}
<p class="ws-head">${chip(st)} <span>Owner: ${esc(short(x.owner))}</span> <a href="/workshop/">All experiments</a></p>${outcome(x)}
<div class="ws-bar" data-frame="ws-frame">
${radios('width', 'Width', [{ id: 'fit', name: 'Fit' }, ...WIDTHS.map((w) => ({ id: String(w), name: String(w) }))], 'fit', 'ws-width')}
<fieldset class="ws-as"><legend>Try it as:</legend>
<span>${select('design', 'Design', DESIGNS, design)}</span>
<span>${select('theme', 'Theme', THEMES, 'auto')}</span>
<span>${select('mode', 'Light or dark', MODES, 'light')}</span>
</fieldset>
</div>
<p class="ws-wider" id="ws-wider" hidden>Wider than your screen: scroll sideways to see it all.</p>
<div class="ws-stage" tabindex="0" role="region" aria-label="The live experiment" aria-describedby="ws-wider"><iframe id="ws-frame" class="ws-frame" src="${esc(src)}" title="Live experiment: ${esc(x.name)}" height="760"></iframe></div>
<h2>What we learned</h2>
${learned}
<h2>Ready to move</h2>
<p>When all four are done the chip reads Ready to move and cl-1.conductor.crm lands it.</p>
${ticks}
<p>Source: <a href="${SRC}/${esc(x.id)}">crm/workshop/${esc(x.id)}/</a>. Made-up data only.</p>`,
  };
}

// The frame the piece runs in: the app's stylesheet and CSP, frame.js, and the piece's module named at build time
// (data-experiment), never from the address. Not for search engines; its own page is /workshop/<id>/.
export function frameHtml(x) {
  const t = `${x.name}: workshop frame: CRM`;
  const url = `${SITE}/workshop/${x.id}/frame.html`;
  const d = `The live piece for the workshop experiment ${x.name}, on made-up data.`;
  return `<!doctype html>
<html lang="en-GB" data-experiment="${esc(x.id)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex">
<title>${esc(t)}</title>
<meta name="description" content="${esc(d)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="CRM">
<meta property="og:locale" content="en_GB">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(t)}">
<meta property="og:description" content="${esc(d)}">
<meta property="og:image" content="${SITE}/assets/share/card-1200x630.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="CRM">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(t)}">
<meta name="twitter:description" content="${esc(d)}">
<meta name="twitter:image" content="${SITE}/assets/share/card-1200x630.jpg">
<link rel="canonical" href="${SITE}/workshop/${x.id}/">
<link rel="stylesheet" href="/app/style.css">
<link rel="stylesheet" href="/workshop/frame.css">${x.css ? `\n<link rel="stylesheet" href="/workshop/${esc(x.id)}/${esc(x.css)}">` : ''}
<script type="module" src="/workshop/frame.js"></script>
</head>
<body>
<main id="main" class="ws-piece" aria-label="The piece being tried"><h1>${esc(x.name)}</h1><p class="muted">Loading…</p></main>
<footer class="ws-frame-foot" aria-label="About this frame"><p>Made-up data only. <a href="/workshop/${esc(x.id)}/" target="_top">Back to ${esc(x.name.split(',')[0])} in the workshop</a></p></footer>
</body>
</html>
`;
}

// The data each page's agent view carries (views.mjs): the experiments as written, with the status they read as.
export const workshopData = (xs) => ({ experiments: sortExperiments(xs).map((x) => ({ ...x, reads_as: statusOf(x), human: `/workshop/${x.id}/` })), statuses: STATUSES, checks: CHECKS });

// Every file under site/workshop/: pages go through page() (passed in, from pages.mjs); files are crm/workshop's own
// static files ({ 'workshop.js': text, 'decisions/piece.js': text, ... }), copied as they are.
export function workshopFiles(xs, files, page) {
  const out = { 'workshop/index.html': page(workshopIndex(xs)) };
  for (const x of xs) { out[`workshop/${x.id}/index.html`] = page(experimentPage(x)); out[`workshop/${x.id}/frame.html`] = frameHtml(x); }
  for (const [p, s] of Object.entries(files)) out[`workshop/${p}`] = s;
  return out;
}
