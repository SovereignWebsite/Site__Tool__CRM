// The CRM of the CRM (R9): the requests table read into crm.admin.requests/1, and Ask's "Include the requests".
// Made-up rows. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRequests, stateOf } from '../admin/requests.mjs';
import { scrub } from '../scripts/build-admin.mjs';
import * as L from '../llm/llm.mjs';

const MD = `# Requests

Some words before the table.

| # | Asked (UTC, 8 Dec) | Request | With | State |
|---|---|---|---|---|
| R1 | ~00:48 | In-page model: a proper chat | llm-dev | plan; patch not yet sent |
| R2 | ~02:07 | Keep the token | llm-dev | patch A sent to the keeper, see https://claude.ai/code/session_01AbcdefghijklmnOPQ |
| R3 | ~02:11 | Contacts click through | ux | routed |
| R4 | ~02:20 | Dark mode | designer | done, live |
| note | not a request | x | y | z |

| Other | table |
|---|---|
| R9 | ignored: no # column |
`;

test('the table becomes rows: id, asked, request, with, state; other lines and tables are skipped', () => {
  const r = parseRequests(MD, { scrub, source: 'fixture' });
  assert.equal(r.schema, 'crm.admin.requests/1');
  assert.deepEqual(r.requests.map((x) => x.id), ['R1', 'R2', 'R3', 'R4']);
  assert.equal(r.requests[0].request, 'In-page model: a proper chat');
  assert.equal(r.requests[3].state, 'done');
  assert.equal(r.requests[2].state, 'in progress');
  // the second table has no # column: none of its rows is taken for a request
});

test('session links and addresses never reach the file', () => {
  const r = parseRequests(MD + '| R5 | ~03:00 | Mail a.person@example.com | ux | open |\n', { scrub });
  const all = JSON.stringify(r);
  assert.ok(!all.includes('claude.ai/code/session_'));
  assert.ok(!all.includes('@example.com'));
});

test('states from words', () => {
  assert.equal(stateOf('done'), 'done');
  assert.equal(stateOf('patch B sent'), 'in progress');
  assert.equal(stateOf(''), 'open');
  assert.equal(stateOf('patch B sent; a live write check is due after landing'), 'in progress');
});

test('Ask: "Include the requests" counts them, sends listed fields only, and is ticked by its words', () => {
  const j = parseRequests(MD, { scrub });
  const s = L.dataSource('requests');
  assert.equal(s.count(j), 4);
  assert.match(s.label(4), /^Include the requests \(4:/);
  const recs = s.records(j);
  assert.equal(recs[0].kind, 'request');
  assert.deepEqual(Object.keys(recs[0].data).sort(), ['asked', 'id', 'request', 'state', 'state_words', 'with']);
  assert.ok(s.words.test('What of mine is still open?'));
  assert.ok(!s.words.test('Summarise this company'));
  const text = L.dataSearchText(s, L.searchData(s, j, 'which requests are still open?'));
  assert.match(text, /R1/);
  assert.ok(!/R4 /.test(text.split('\n')[0]));
});

// The page, /admin/requests/ (cl-2.crm.ux gen 2's flows, Site__Agent__UX 1b2f364).
import { requestsPageArgs, requestCounts, requestOrder, staleDays, requestsIndexLine, REQUESTS_JS } from '../admin/requests.mjs';
import { renderPages } from '../admin/pages.mjs';

const PAGE_MD = `| # | Asked | Request | With | State | Kind | Updated |
|---|---|---|---|---|---|---|
| R1 | ~00:48 | A proper chat <b>now</b> | llm-dev | plan | | 2026-12-08 |
| R2 | ~02:07 | Keep the token, see https://example.com/x | llm-dev | patch A sent | issue | 2026-11-20 |
| R3 | ~02:11 | Contacts click through | ux | open | | |
| R4 | ~02:20 | Dark mode | designer | done, live | | 2026-12-07 |
| R5 | ~02:21 | Bigger buttons | designer | landed | | 2026-12-08 |
`;
const reqs = () => ({ ...parseRequests(PAGE_MD, { scrub, source: 'Site__Agent__Conductor abc1234 requests.md' }), read: '2026-12-08T02:45:00Z' });

test('optional Kind and Updated columns are read only when the table has them', () => {
  const r = reqs().requests;
  assert.equal(r[1].kind, 'issue'); assert.equal(r[0].kind, 'request'); assert.equal(r[0].updated, '2026-12-08');
  const plain = parseRequests(MD, { scrub }).requests;
  assert.ok(!('kind' in plain[0]) && !('updated' in plain[0]));
});

test('counts and order: open first, then in progress, oldest first; done newest first', () => {
  assert.deepEqual(requestCounts(reqs()), { open: 1, progress: 2, done: 2, all: 5 });
  const o = requestOrder(reqs());
  assert.deepEqual(o.live.map((x) => x.id), ['R3', 'R1', 'R2']);
  assert.deepEqual(o.done.map((x) => x.id), ['R5', 'R4']);
});

test('a row with no change for over a week says so; done rows never do', () => {
  const r = reqs();
  assert.equal(staleDays(r.requests[1], r.read), 18);
  assert.equal(staleDays(r.requests[0], r.read), null);
  assert.equal(staleDays({ ...r.requests[3], updated: '2026-11-01' }, r.read), null);
});

test('every row of the table appears on the page, and nothing in it becomes a link', () => {
  const a = requestsPageArgs(reqs());
  for (const x of reqs().requests) assert.ok(a.body.includes(`<span class="rq-id">${x.id}</span>`), x.id);
  assert.ok(!/<a\b/.test(a.body), 'no link in the body');
  assert.ok(a.body.includes('&lt;b&gt;now&lt;/b&gt;'), 'markup is escaped');
  assert.ok(a.body.includes('see https://example.com/x'), 'an address in a request stays plain text, not a link');
  assert.ok(a.body.includes('no change for 18 days'));
  assert.match(a.body, /<details class="rq-done" id="done"><summary>Done \(2\)<\/summary>/);
  assert.ok(a.body.indexOf('rq-done') > a.body.indexOf('>R2<'), 'Done comes after the live rows');
});

test('chips are buttons with aria-pressed, hidden until the script runs; Done off by default', () => {
  const b = requestsPageArgs(reqs()).body;
  assert.match(b, /<div class="rq-chips" role="group" aria-label="Show" hidden>/);
  assert.match(b, /<button type="button" data-show="open" aria-pressed="true">Open 1<\/button>/);
  assert.match(b, /<button type="button" data-show="done" aria-pressed="false">Done 2<\/button>/);
  assert.ok(!/fetch|localStorage|XMLHttpRequest|innerHTML/.test(REQUESTS_JS), 'no network, storage or HTML writes');
});

test('the build writes the page, its script and styles, the Admin index line and the agent view', () => {
  const data = { team: { agents: [], read: '2026-12-08T02:45:00Z' }, repos: { repos: [], vaults: [], active_days: 7 }, decisions: { decisions: [] }, map: { cleanup: [] }, requests: reqs(), at: '2026-12-08T02:45:00Z' };
  const out = renderPages(data);
  for (const p of ['admin/requests/index.html', 'admin/requests.js', 'admin/requests.css', 'admin/requests/index.json', 'admin/requests/index.md']) assert.ok(out[p], p);
  assert.ok(out['admin/index.html'].includes('Your requests: 1 open, 2 in progress, 2 done →'));
  const v = JSON.parse(out['admin/requests/index.json']);
  assert.equal(v.page, 'admin/requests'); assert.equal(v.data.requests.length, 5);
  const html = out['admin/requests/index.html'];
  for (const t of ['og:title', 'og:description', 'og:image', 'twitter:card', 'twitter:title']) assert.ok(html.includes(t), t);
  assert.ok(html.includes('<script defer src="/admin/requests.js"></script>'));
  assert.ok(!/<script>/.test(html), 'no inline script');
});

test('with no requests table, the page and the index line say so', () => {
  const none = { schema: 'crm.admin.requests/1', read: '2026-12-08T02:45:00Z', source: null, requests: [] };
  assert.match(requestsPageArgs(none).body, /No requests table was given to this build/);
  assert.match(requestsIndexLine(none), /no requests table was given/);
});

test('the read time is shown in words, UTC', () => {
  assert.match(requestsPageArgs(reqs()).body, /at 8 Dec 2026, 02:45 UTC\./);
});
