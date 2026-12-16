// "The CRM of the CRM" (R9): every request Dinis Cruz has made of the CRM tool, to follow up (asked about 02:11 UTC
// 8 Dec 2026, relayed by cl-2.crm.conductor). The data side: the requests table a conductor keeps as markdown
// (Site__Agent__Conductor site/factory/dinis-cruz/cl-2/crm/requests.md, columns # | Asked | Request | With | State) read
// into crm.admin.requests/1 for /data/requests.json, which Admin and Ask read. Requests only: no people data, no vault
// content, no session links or addresses (scrub). By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.

export const REQUESTS_FILE = 'site/factory/dinis-cruz/cl-2/crm/requests.md';
export const MAX_REQUESTS = 200;
const MAX_TEXT = 400;

const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const clip = (s) => (s.length > MAX_TEXT ? s.slice(0, MAX_TEXT - 1) + '…' : s);

// A state in words to one of open, in progress, done; the words themselves are kept as they are.
export function stateOf(words) {
  const w = String(words || '').toLowerCase();
  if (/^\W*(done|landed|live|closed|merged)\b/.test(w)) return 'done'; // only when the state starts so: "a live check is due" is not done
  if (/\b(patch|plan|mock-?up|building|built|sent|outbox|routed|in progress)\b/.test(w)) return 'in progress';
  return 'open';
}

// md: the markdown; scrub: the build's own scrub (session links and addresses out); source: where it was read.
export function parseRequests(md, { scrub = (s) => s, source = '', account = 'cl-2' } = {}) {
  const rows = [];
  let head = null;
  for (const line of String(md || '').split('\n')) {
    if (!line.trim().startsWith('|')) { head = null; continue; }
    const c = cells(line);
    if (!head) { head = c.map((h) => h.toLowerCase()); continue; }
    if (c.every((x) => /^:?-{3,}:?$/.test(x))) continue;
    const get = (name) => { const i = head.findIndex((h) => h.startsWith(name)); return i < 0 ? '' : clip(scrub(c[i] || '')); };
    const id = get('#');
    if (!/^R\d+[a-z]?$/i.test(id)) continue;
    const state_words = get('state');
    const row = { id, account, asked: get('asked'), request: get('request'), with: get('with'), state: stateOf(state_words), state_words };
    // Two optional columns (cl-2.crm.ux's R9 flows): Kind (request or issue; empty is a request) and Updated (when
    // the state last changed). Each is carried only when the table has it, so the schema stays the same without them.
    if (head.some((h) => h.startsWith('kind'))) row.kind = /^issue$/i.test(get('kind')) ? 'issue' : 'request';
    if (head.some((h) => h.startsWith('updated'))) row.updated = get('updated');
    rows.push(row);
    if (rows.length >= MAX_REQUESTS) break;
  }
  return { schema: 'crm.admin.requests/1', source, about: 'Every request Dinis Cruz has made of the CRM tool, with who holds it and its state. Requests only: no people data or vault content.', requests: rows };
}

// The page: /admin/requests/ (R9; cl-2.crm.ux gen 2's flows, Site__Agent__UX 1b2f364). Static HTML that works without
// script: every open and in progress row shown, Done folded. One same-origin script, /admin/requests.js, adds the three
// filter chips (aria-pressed; ?show=open,progress,done keeps them in the address). Nothing in the data becomes a link:
// every field is escaped text. By cl-2.crm.llm-dev@dinis, 8 Dec 2026.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (id) => parseInt(String(id).slice(1), 10) || 0;
const STALE_DAYS = 7;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const at = (iso) => { const d = new Date(iso || ''); return Number.isNaN(+d) ? esc(iso || 'an unrecorded time') : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`; };

export function requestCounts(reqs) {
  const list = reqs?.requests || [];
  const n = (st) => list.filter((r) => r.state === st).length;
  return { open: n('open'), progress: n('in progress'), done: n('done'), all: list.length };
}

// Open first, then in progress, each oldest asked first (the R number is the order they were asked in); done newest first
// (by Updated when the table has it, else the highest R number).
export function requestOrder(reqs) {
  const list = reqs?.requests || [];
  const by = (st) => list.filter((r) => r.state === st).sort((a, b) => num(a.id) - num(b.id));
  const t = (r) => { const d = Date.parse(r.updated || ''); return Number.isNaN(d) ? null : d; };
  const done = list.filter((r) => r.state === 'done').sort((a, b) => ((t(b) ?? 0) - (t(a) ?? 0)) || (num(b.id) - num(a.id)));
  return { live: [...by('open'), ...by('in progress')], done };
}

// "no change for N days" when Updated is more than a week before the build read the table; null otherwise.
export function staleDays(r, read) {
  const u = Date.parse(r.updated || ''), at = Date.parse(read || '');
  if (Number.isNaN(u) || Number.isNaN(at) || r.state === 'done') return null;
  const d = Math.floor((at - u) / 86400000);
  return d > STALE_DAYS ? d : null;
}

const STATE_CLASS = { open: 'open', 'in progress': 'progress', done: 'done' };
// f19 Slice B (PR #6: "The page shows commands and file paths before the user sees the outcome"): where it stands first,
// then the request's first sentence; the rest (commands, paths) folded under "The details". A QA run's finding says so.
export function splitRequest(text) {
  const t = String(text || '').trim();
  const m = t.match(/^(.{20,160}?[.:;])(\s|$)/);
  const head = m ? m[1] : t.length > 160 ? t.slice(0, 159) + '…' : t;
  const rest = m ? t.slice(m[0].length).trim() : t.length > 160 ? t : '';
  return { head, rest };
}
function rowHtml(r, read) {
  const stale = staleDays(r, read), { head, rest } = splitRequest(r.request), qa = /\bqa\b/i.test(`${r.asked} ${r.with}`);
  return `<li class="rq" data-state="${STATE_CLASS[r.state] || 'open'}"><span class="rq-id">${esc(r.id)}</span>${r.kind === 'issue' ? ' <span class="rq-kind">issue</span>' : ''}${qa ? ' <span class="rq-kind">from a QA run</span>' : ''}
<p class="rq-state"><span class="rq-st rq-st-${STATE_CLASS[r.state] || 'open'}">${esc(r.state)}</span> ${esc(r.state_words)}${stale ? ` <span class="rq-stale">no change for ${stale} days</span>` : ''}</p>
<p class="rq-text">${esc(head)}</p>
${rest ? `<details class="rq-more"><summary>The details</summary><p class="rq-text">${esc(rest)}</p></details>` : ''}
<p class="rq-meta">${r.with ? `with ${esc(r.with)}` : 'with nobody yet'}${r.asked ? ` · asked ${esc(r.asked)}` : ''}</p></li>`;
}

// The page as page() arguments (pages.mjs), and the one line for the Admin index.
export function requestsPageArgs(reqs) {
  const c = requestCounts(reqs), { live, done } = requestOrder(reqs), read = reqs?.read || '';
  const where = reqs?.source ? `Read from <code>${esc(reqs.source)}</code> at ${at(read)}.` : `No requests table was given to this build (read ${at(read)}).`;
  return {
    path: '/admin/requests/', title: 'Your requests', mark: 'Admin · Requests', h1: 'Your requests', css: '/admin/requests.css', script: '/admin/requests.js',
    description: 'Every request and issue raised about the CRM tool, who holds it and where it stands: the CRM of the CRM.',
    next: c.all ? `${c.open} open and ${c.progress} in progress. Ask about them in Ask with "Include the requests".` : 'Nothing is listed yet: raise a request with Feedback.',
    body: `<p class="rq-lead">Every request and issue you have raised about the CRM tool, who holds it and where it stands. ${c.all} in all. ${where}</p>
<div class="rq-chips" role="group" aria-label="Show" hidden>
<button type="button" data-show="open" aria-pressed="true">Open ${c.open}</button>
<button type="button" data-show="progress" aria-pressed="true">In progress ${c.progress}</button>
<button type="button" data-show="done" aria-pressed="false">Done ${c.done}</button>
</div>
<h2 id="live">Open and in progress (${live.length})</h2>
${live.length ? `<ul class="rq-list">\n${live.map((r) => rowHtml(r, read)).join('\n')}\n</ul>` : '<p>None open or in progress.</p>'}
<details class="rq-done" id="done"><summary>Done (${done.length})</summary>
${done.length ? `<ul class="rq-list">\n${done.map((r) => rowHtml(r, read)).join('\n')}\n</ul>` : '<p>None done yet.</p>'}
</details>
<h2 id="missing">Something missing?</h2>
<p>Tell us with Feedback (top right); it is added here once the CRM team has it.</p>`,
  };
}

export function requestsIndexLine(reqs) {
  const c = requestCounts(reqs);
  return reqs?.source ? `<a href="/admin/requests/">Your requests: ${c.open} open, ${c.progress} in progress, ${c.done} done →</a>` : `<a href="/admin/requests/">Your requests</a>: no requests table was given to this build.`;
}

export const REQUESTS_CSS = `/* /admin/requests/ (crm/admin/requests.mjs). Colours come from /policy/policy.css. */
.rq-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
.rq-chips button { font: inherit; color: var(--fg); padding: 6px 12px; border-radius: 99px; border: 1px solid currentColor; background: transparent; cursor: pointer; min-height: 32px; }
.rq-chips button[aria-pressed="true"] { background: var(--fg); color: var(--bg); border-color: var(--fg); }
.rq-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
.rq { border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; overflow-wrap: anywhere; }
.rq p { margin: 4px 0; }
.rq-id { font-family: ui-monospace, Menlo, Consolas, monospace; font-weight: 700; padding: 2px 6px; border-radius: 4px; border: 1px solid currentColor; }
.rq-kind { font-size: 0.8rem; padding: 1px 6px; border-radius: 99px; border: 1px dashed currentColor; }
.rq-meta { font-size: 0.9rem; }
.rq-st { font-size: 0.8rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; }
.rq-stale { font-size: 0.85rem; font-style: italic; }
.rq-done { margin-top: 16px; }
.rq-done summary { cursor: pointer; font-weight: 700; padding: 6px 0; }
`;

export const REQUESTS_JS = `// /admin/requests/ only: the three filter chips (crm/admin/requests.mjs). No network, no storage; the address keeps
// the choice (?show=open,progress,done) so a link can be shared. Without this script every row is shown, Done folded.
(function () {
  'use strict';
  var chips = document.querySelector('.rq-chips');
  if (!chips) return;
  var KINDS = ['open', 'progress', 'done'];
  var q = new URLSearchParams(location.search).get('show');
  var on = q === null ? { open: true, progress: true, done: false } : {};
  if (q !== null) q.split(',').forEach(function (k) { if (KINDS.indexOf(k) >= 0) on[k] = true; });
  var done = document.querySelector('.rq-done');
  function apply() {
    var rows = document.querySelectorAll('.rq');
    for (var i = 0; i < rows.length; i++) rows[i].hidden = !on[rows[i].getAttribute('data-state')];
    var bs = chips.querySelectorAll('button');
    for (var j = 0; j < bs.length; j++) bs[j].setAttribute('aria-pressed', on[bs[j].getAttribute('data-show')] ? 'true' : 'false');
    if (done) done.open = !!on.done;
  }
  chips.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var k = b.getAttribute('data-show'); on[k] = !on[k]; apply();
    var show = KINDS.filter(function (x) { return on[x]; }).join(',');
    history.replaceState(null, '', location.pathname + '?show=' + show + location.hash); // commas kept plain, so the link reads as it is shared
  });
  if (done) done.addEventListener('toggle', function () { if (on.done !== done.open) { on.done = done.open; apply(); } });
  chips.hidden = false;
  apply();
})();
`;
