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
