// F16: the Tasks board's markup (crm/site/tasks-board.mjs). By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as KB from '../site/tasks-board.mjs';
import { TASK_STAGES } from '../model/crm.mjs';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const T = (id, stage, x = {}) => ({ schema: 'crm.task/1', id, title: 'Task ' + id, stage, owner: 'Ada (made up)', updated_at: '2026-12-1' + (x.d || 0) + 'T00:00:00Z', ...x });

test('one column per stage, in the model order, with counts; open columns by due day, done newest first and cut', () => {
  const tasks = [T('a', 'working', { next_step_due: '2026-12-20' }), T('b', 'working', { next_step_due: '2026-12-10' }), T('c', 'asked'),
    ...Array.from({ length: 14 }, (_, i) => T('d' + i, 'done', { updated_at: `2026-12-${String(i + 1).padStart(2, '0')}T00:00:00Z` }))];
  const cols = KB.columns(tasks, TASK_STAGES);
  assert.deepEqual(cols.map((c) => c.id), ['asked', 'accepted', 'working', 'waiting', 'done', 'parked']);
  assert.deepEqual(cols.map((c) => c.total), [1, 0, 2, 0, 14, 0]);
  assert.deepEqual(cols[2].tasks.map((t) => t.id), ['b', 'a']);
  assert.equal(cols[4].tasks.length, KB.DONE_SHOWN); assert.equal(cols[4].more, 2); assert.equal(cols[4].tasks[0].id, 'd13');
  assert.equal(KB.columns(tasks, TASK_STAGES, { all: true })[4].more, 0);
});

test('a card: link, owner, next step with due (overdue marked), waiting on; Move only when movable; text escaped', () => {
  const t = T('x1', 'waiting', { title: 'Ship <b>it</b>', next_step: 'Call them', next_step_due: '2026-12-01', waiting_on: 'Bo (made up)' });
  const html = KB.card(t, TASK_STAGES, { esc, today: '2026-12-16' });
  assert.match(html, /href="#\/task\/x1"/);
  assert.match(html, /Ship &lt;b&gt;it&lt;\/b&gt;/);
  assert.match(html, /Next: Call them <span class="kb-due kb-overdue">overdue, due 2026-12-01/);
  assert.match(html, /Waiting on Bo \(made up\)/);
  assert.doesNotMatch(html, /kb-move|draggable/);
  const m = KB.card(t, TASK_STAGES, { esc, today: '2026-12-16', movable: true });
  assert.match(m, /draggable="true" data-kb-drag="x1"/);
  assert.match(m, /<form class="kb-move" data-kb-task="x1">/);
  assert.match(m, /<option value="waiting" selected>Waiting \(now\)<\/option>/);
  assert.equal((m.match(/<option /g) || []).length, TASK_STAGES.length);
});

test('the page: read-only says so; an empty vault says so; no Move without canMove', () => {
  const ro = KB.boardPage([T('a', 'asked')], TASK_STAGES, { esc, writable: false });
  assert.match(ro, /Read only/); assert.doesNotMatch(ro, /kb-move/);
  assert.match(KB.boardPage([], TASK_STAGES, { esc }), /No tasks in this vault yet/);
  const rw = KB.boardPage([T('a', 'asked'), T('b', 'done')], TASK_STAGES, { esc, writable: true, canMove: (t) => t.id === 'a' });
  assert.match(rw, /2 tasks, 1 open/);
  assert.equal((rw.match(/class="kb-move"/g) || []).length, 1);
});
