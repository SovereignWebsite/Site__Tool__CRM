// F12: Today by event (Dinis, 15 Dec 2026: "this is not a bad view. This should be quite presented"). Made-up vault only.
// By cl-2.crm.dev@dinis gen 1, 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as CRM from '../model/crm.mjs';
import '../model/debriefs.mjs';
import * as EVV from '../site/events-view.mjs';

const j = (o) => JSON.stringify(o);
const rec = (slug, day) => j({ schema: 'bh.person/1', id: `person:${slug}`, day, name: `${slug} Example`, role: 'not listed', org: 'Example Org', source: { file: 'x' }, status: 'met', added_by: 'day-agent', added_at: `${day}T10:00:00Z` });
const files = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', name: 'Made-up Conference week' }),
  'crm/gatherings/conf-a.json': j({ schema: 'crm.gathering/1', id: 'conf-a', name: 'Made-up Conference', starts: '2026-12-08', ends: '2026-12-09', added_by: 'x', added_at: '2026-12-08T09:00:00Z' }),
  'days/2026-12-09/people/ana-a/record.json': rec('ana-a', '2026-12-09'),
  'days/2026-12-09/people/ana-a/notes.md': 'n',
  'days/2026-12-09/people/ana-a/draft.md': 'd',
  'days/2026-12-08/people/bo-b/record.json': rec('bo-b', '2026-12-08'),
  'days/2026-12-12/people/cy-c/record.json': rec('cy-c', '2026-12-12'),
  'days/2026-12-12/people/cy-c/notes.md': 'n',
  'days/2026-12-12/people/cy-c/draft.md': 'd',
});
const NOW = Date.parse('2026-12-16T09:00:00Z');

test('F12: events newest first, the first two open, counts per event, people waiting for you linked', () => {
  const v = CRM.readVault(files());
  const list = EVV.todayByEvent(v, { now: NOW });
  assert.deepEqual(list.map((e) => [e.id, e.open]), [['days-2026-12-12', true], ['conf-a', true]], 'the derived 12 Dec event first, then the conference');
  assert.equal(list[0].when, '12 Dec 2026'); assert.equal(list[1].when, '8 Dec 2026 to 9 Dec 2026');
  const conf = list.find((e) => e.id === 'conf-a');
  assert.equal(conf.met, 2); assert.equal(conf.sent, 0); assert.equal(conf.toSend, 2);
  assert.ok(conf.yours >= 1 && conf.people.some((p) => p.slug === 'ana-a'));
  const html = EVV.todayByEventHtml(list);
  assert.match(html, /<h2 id="tbe-h">By event<\/h2>/);
  assert.match(html, /href="#\/event\/conf-a">2 people met<\/a>/);
  assert.match(html, /href="#\/event\/conf-a\/ana-a">ana-a Example<\/a>/);
  assert.match(html, /follow-ups: 0 sent, 2 to send/);
  assert.equal((html.match(/<details class="tbe" open>/g) || []).length, 2);
});

test('F12: only `open` events start open; at most perEvent people, the rest as a link; names escaped', () => {
  const f = files();
  f['days/2026-12-12/people/dee-d/record.json'] = j({ ...JSON.parse(rec('dee-d', '2026-12-12')), name: '<b>Dee</b>' });
  f['days/2026-12-12/people/dee-d/draft.md'] = 'd';
  const v = CRM.readVault(f);
  const list = EVV.todayByEvent(v, { now: NOW, open: 1, perEvent: 1 });
  assert.deepEqual(list.map((e) => e.open), [true, false]);
  const html = EVV.todayByEventHtml(list);
  assert.equal((html.match(/<details class="tbe" open>/g) || []).length, 1);
  assert.match(html, /1 more waiting for you/);
  assert.doesNotMatch(html, /<b>Dee<\/b>/);
});

test('F12: a vault without events gives nothing, so Today keeps its old layout', () => {
  const v = CRM.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', name: 'T' }) });
  assert.deepEqual(EVV.todayByEvent(v, { now: NOW }), []);
  assert.equal(EVV.todayByEventHtml([]), '');
});
