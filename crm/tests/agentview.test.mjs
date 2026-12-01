// Each page's agent view in the order an agent reads it (crm/site/agentview.mjs, org-task0079): page, answer, next,
// actions, data, record. On the made-up demo bundle only.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readVault } from '../model/crm.mjs';
import * as AV from '../site/agentview.mjs';
import { buildSite } from '../scripts/build-site.mjs';

const b = JSON.parse(readFileSync(new URL('../site/demo/twin.json', import.meta.url), 'utf8'));
const v = readVault(b.files), now = Date.parse(v.manifest.generated_at);
const records = { today: { route: '#/today', name: 'Today', question: 'What should I do first today?', ux_level: 2 } };
const ID = /\b(o0\d|p\d\d|demo-\d{4})\b/;

test('Today: the answer first, in one line without ids; next is the one queue with links to act; then data and record', () => {
  const d = AV.agentDoc(v, 'today', { now, files: b.files, me: 'Owner A', records });
  assert.deepEqual(Object.keys(d).slice(0, 8), ['schema', 'page', 'title', 'route', 'name', 'question', 'answer', 'next']);
  assert.equal(d.schema, 'crm.view/1'); assert.equal(d.question, 'What should I do first today?');
  assert.match(d.answer, /^1 decision waits for you; \d+ items need Owner A; next: .+/);
  assert.doesNotMatch(d.answer, ID);
  const q = AV.queueFor(v, { now, me: 'Owner A', bv: null });
  assert.deepEqual(d.next.map((x) => x.title), q.map((x) => x.title), 'the same items as Next for you');
  for (const x of d.next) { assert.match(x.link, /^https:\/\/crm\.tool\.sovereignweb\.site\/app\/#\//); assert.doesNotMatch(x.title, /\bo0\d\b/); }
  assert.deepEqual(d.record, { path: 'crm/admin/page-workflows/today.json', ux_level: 2 });
  assert.ok(d.data.day && d.data.dashboard);
});

test('Markdown: heading, the answer as the first paragraph, then Next, Data, Record', () => {
  const md = AV.agentMarkdown(AV.agentDoc(v, 'today', { now, files: b.files, me: 'Owner A', records }));
  const lines = md.split('\n');
  assert.equal(lines[0], '# Today'); assert.match(lines[2], /^1 decision waits for you/);
  assert.ok(md.indexOf('## Next') < md.indexOf('## Data') && md.indexOf('## Data') < md.indexOf('## Record'));
  assert.match(md, /^1\. .+ Open: https:\/\/crm\.tool\.sovereignweb\.site\/app\/#\//m);
});

test('People, Welcome and You have views that say what their pages say', () => {
  assert.match(AV.agentDoc(v, 'people', { now }).answer, /^Your \d+ contacts are on Contacts\.$/);
  const w = AV.agentDoc(v, 'welcome', { now, files: b.files, me: 'Owner A' });
  assert.equal(w.data.next_for_you.length, w.next.length);
  const me = AV.agentDoc(v, 'me', { now });
  assert.equal(me.data.steps.length, 3); assert.doesNotMatch(JSON.stringify(me), /k1\.|m1\.|open=/);
});

test('the build writes agent/<page>.json and .md for every agent page, and the page records', () => {
  const out = buildSite(mkdtempSync(join(tmpdir(), 'crm-agent-')));
  for (const p of AV.AGENT_PAGES) { assert.ok(existsSync(join(out, `agent/${p}.json`)), p); assert.ok(existsSync(join(out, `agent/${p}.md`)), p); }
  const recs = JSON.parse(readFileSync(join(out, 'agent/records.json'), 'utf8'));
  assert.equal(recs.today.question, 'What should I do first today?');
  const today = JSON.parse(readFileSync(join(out, 'agent/today.json'), 'utf8'));
  assert.equal(today.record.path, 'crm/admin/page-workflows/today.json');
});

// sherpa's walk 08 (via cl-1.conductor.crm, 1 Dec 2026, 17:07 UTC): actions were [] on all seven static views, and
// decisions.md put a decision as JSON in a table cell, cut off. By cl-1.crm.ontologist@SovereignWebsite.dinis.
test('Every static agent view says what an agent may do there, who may, and where it is written; no JSON in a cell', () => {
  for (const p of AV.AGENT_PAGES) {
    const d = AV.agentDoc(v, p, { now, files: b.files, me: 'Owner A', records });
    assert.ok(d.actions.length, `${p}: actions`);
    for (const a of d.actions) { assert.ok(a.label && a.who && a.writes, `${p}: ${a.id}`); assert.doesNotMatch(a.writes, /\.\.\.|undefined/); }
    const md = AV.agentMarkdown(d);
    assert.match(md, /## What an agent may do here/, p);
    for (const row of md.split('\n').filter((l) => l.startsWith('|'))) assert.doesNotMatch(row, /[{[]"/, `${p}: ${row.slice(0, 80)}`);
  }
  assert.deepEqual(AV.agentDoc(v, 'me', { now }).actions.map((a) => a.id), ['key', 'member']);
});

// Sherpa walk 08, the rest: Follow-ups and the Lead board give their own next steps; every record in records.json has a
// name and a UX level key; You's steps send no link, only the QR picture. By cl-1.crm.admin-dev@SovereignWebsite.dinis.
test('Follow-ups and the Lead board give their own next steps, each with a link to act', () => {
  const f = AV.agentDoc(v, 'follow-ups', { now, files: b.files, me: 'Owner A', records });
  assert.ok(f.data.length && f.next.length === Math.min(5, f.data.length), `follow-ups next ${f.next.length} of ${f.data.length}`);
  assert.match(f.next[0].title, /^Follow up with .+ \(demo\): /);
  assert.match(f.next[0].why, /^No reply for \d+ days, since \d+ \w{3}\.$/);
  for (const x of f.next) { assert.match(x.link, /^https:\/\/crm\.tool\.sovereignweb\.site\/app\/#\/company\/o\d+$/); assert.equal(x.action, 'Reply'); assert.doesNotMatch(x.title, ID); }
  const days = f.next.map((x) => +x.why.match(/\d+/)[0]); assert.deepEqual(days, [...days].sort((a, b2) => b2 - a), 'oldest first');
  const bd = AV.agentDoc(v, 'board', { now, files: b.files, me: 'Owner A', records });
  assert.ok(bd.next.length > 0 && bd.next.length <= 5);
  for (const x of bd.next) { assert.match(x.title, /^.+ \(demo\): .+/); assert.match(x.why, /^(Overdue, was due|Due) .+\.$/); assert.match(x.link, /^https:\/\/crm\.tool\.sovereignweb\.site\/app\/#\/company\/o\d+/); }
  const over = bd.next.map((x) => /^Overdue/.test(x.why)); assert.deepEqual(over, [...over].sort((a, b2) => b2 - a), 'overdue (oldest due) first');
  assert.match(AV.agentMarkdown(bd), /## Next\n\n1\. .+ Open: https:\/\/crm\.tool\.sovereignweb\.site\/app\/#\/company\//);
});

test('records.json: every record has a name and a ux_level key; You asks for the QR picture, never a link', () => {
  const out = buildSite(mkdtempSync(join(tmpdir(), 'crm-agent-')));
  const recs = JSON.parse(readFileSync(join(out, 'agent/records.json'), 'utf8'));
  for (const [id, r] of Object.entries(recs)) { assert.ok(typeof r.name === 'string' && r.name, `${id}: no name`); assert.ok('ux_level' in r, `${id}: no ux_level key`); }
  const md = readFileSync(join(out, 'agent/me.md'), 'utf8');
  assert.match(md, /Paste or drop here the QR picture they send back\./);
  assert.doesNotMatch(md, /\blink they send|tap the link/i);
});
