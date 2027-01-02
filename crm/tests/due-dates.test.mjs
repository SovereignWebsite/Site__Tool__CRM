// A due day that does not exist (2025-02-29) is never overdue or due soon: Date.parse rolls it over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dueEnd, taskBoard, leadBoard } from '../model/crm.mjs';

const NOW = Date.parse('2026-12-21T12:00:00Z');

test('dueEnd: the end of a real day, NaN for an impossible or malformed one', () => {
  assert.equal(dueEnd('2024-02-29'), Date.parse('2024-02-29T23:59:59Z'));
  for (const bad of ['2025-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-1-1', '', null, undefined, 20261221]) assert.ok(Number.isNaN(dueEnd(bad)), String(bad));
});

test('taskBoard: an impossible due day is not overdue and does not sort first', () => {
  const t = (id, due) => ({ schema: 'crm.task/1', id, title: id, stage: 'working', owner: 'Dev', next_step_due: due });
  const rows = taskBoard({ tasks: [t('t-real', '2026-12-01'), t('t-rolled', '2025-02-29')] }, NOW);
  assert.deepEqual(rows.map((r) => [r.id, r.overdue]), [['t-real', true], ['t-rolled', false]]);
});

test('leadBoard: an impossible due day is not overdue', () => {
  const v = { stages: [{ id: 'new', name: 'New' }], orgs: [{ id: 'o1', name: 'Made-up Ltd' }], people: [], actions: [], outbox: [], links: [], threads: [], messages: [], drafts: [],
    leads: [{ org: 'o1', stage: 'new', next_step_due: '2025-02-29' }] };
  const r = leadBoard(v, NOW).find((x) => x.org === 'o1');
  assert.equal(r.overdue, false);
});
