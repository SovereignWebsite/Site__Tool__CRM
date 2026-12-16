// PR #3 item 4 (the ChatGPT team's design review): the board's urgency filters cut across the stages, so Overdue and a
// stage give their intersection and Due soon never counts an overdue lead. crm.mjs filterBoard, made-up rows.
// By cl-2.crm.dev@dinis gen 3, 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterBoard } from '../model/crm.mjs';

const NOW = Date.parse('2026-11-23T12:00:00Z');
const row = (id, stage, due, overdue) => ({ org: id, name: `Example ${id}`, stage, owner: 'Owner A', next_step: 'x', next_step_due: due, overdue, draft: { state: 'none' }, waiting: null });
const ROWS = [row('a', 'new', '2026-11-01', true), row('b', 'talking', '2026-11-02', true), row('c', 'talking', '2026-11-25', false), row('d', 'new', '2026-12-30', false), row('e', 'talking', '', false)];

test('Overdue with a stage is the intersection; Due soon leaves overdue out; no filter is the total', () => {
  assert.deepEqual(filterBoard(ROWS, { due: 'overdue' }, NOW).map((r) => r.org), ['a', 'b']);
  assert.deepEqual(filterBoard(ROWS, { due: 'overdue', stage: 'talking' }, NOW).map((r) => r.org), ['b']);
  assert.deepEqual(filterBoard(ROWS, { due: 'soon' }, NOW).map((r) => r.org), ['c']);
  assert.equal(filterBoard(ROWS, {}, NOW).length, ROWS.length);
  const byStage = ['new', 'talking'].reduce((n, s) => n + filterBoard(ROWS, { stage: s }, NOW).length, 0);
  assert.equal(byStage, ROWS.length, 'the stage counts add up to the total; urgency is apart');
});
