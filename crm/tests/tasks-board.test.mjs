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
  assert.match(html, /Next: Call them<br><span class="kb-due kb-overdue">Overdue · 2026-12-01/);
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

test('F17 list: open first, newest change first; filters by stage, owner and words; escaped; the route keeps only what is set', () => {
  const tasks = [T('a', 'working', { d: 1, owner: 'Ada (made up)', next_step: 'Call the printer' }), T('b', 'asked', { d: 3, owner: 'Bo (made up)' }), T('c', 'done', { d: 5 }), T('e', 'waiting', { d: 2, title: 'Fix <i>it</i>', waiting_on: 'Venue' })];
  assert.deepEqual(KB.sortTasks(tasks).map((t) => t.id), ['b', 'e', 'a', 'c']);
  assert.deepEqual(KB.filterTasks(tasks, { stage: 'open' }).map((t) => t.id).sort(), ['a', 'b', 'e']);
  assert.deepEqual(KB.filterTasks(tasks, { stage: 'closed' }).map((t) => t.id), ['c']);
  assert.equal(KB.filterTasks(tasks, { stage: 'all' }).length, 4);
  assert.deepEqual(KB.filterTasks(tasks, { owner: 'Bo (made up)' }).map((t) => t.id), ['b']);
  assert.deepEqual(KB.filterTasks(tasks, { q: 'printer CALL' }).map((t) => t.id), ['a']);
  assert.deepEqual(KB.filterTasks(tasks, { q: 'venue' }).map((t) => t.id), ['e']);
  const h = KB.listPage(tasks, TASK_STAGES, { esc, filters: {} });
  assert.match(h, /4 tasks: 3 open, 1 closed/);
  assert.match(h, /Showing 3 of 4/);
  assert.match(h, /Fix &lt;i&gt;it&lt;\/i&gt;/);
  assert.match(h, /aria-current="page" class="kb-tab here">List/);
  assert.doesNotMatch(h, /href="#\/task\/c"/, 'done is not in the open list');
  assert.match(KB.listPage(tasks, TASK_STAGES, { esc, filters: { q: 'nothing like it' } }), /No task matches/);
  assert.equal(KB.listHref({}), '#/tasks?show=list');
  assert.equal(KB.listHref({ stage: 'done', owner: 'Bo (made up)', q: ' x ' }), '#/tasks?show=list&stage=done&owner=Bo+%28made+up%29&q=x');
  assert.match(KB.boardPage(tasks, TASK_STAGES, { esc }), /class="kb-tab here">Board/);
});

test('open cards rank calendar days before missing and invalid dates, keeping title ties', () => {
  const tasks = ['2025-02-29', '9999-12-31', undefined, '2028-02-29', '0000-01-01', '2028-02-29']
    .map((next_step_due, i) => T(String(i), 'waiting', { next_step_due, title: 'FEDCBA'[i] }));
  const before = structuredClone(tasks);
  const waiting = KB.columns(tasks, TASK_STAGES).find((c) => c.id === 'waiting');
  assert.deepEqual(waiting.tasks.map((t) => t.id), ['5', '3', '1', '4', '2', '0']);
  assert.deepEqual(tasks, before);
});

test('unusable dates ask for review without formatting a fictional deadline', () => {
  const opts = { esc, today: '2027-01-02', shortDay: () => assert.fail('invalid date reached the formatter') };
  for (const next_step_due of ['2025-02-29', '0000-01-01', '2026-04-31', '2027-1-2', '<bad>', 0]) {
    const html = KB.card(T('sample', 'waiting', { next_step_due }), TASK_STAGES, opts);
    assert.match(html, /aria-describedby="kb-next-sample"/);
    assert.match(html, /id="kb-next-sample".*Check due date/);
    assert.doesNotMatch(html, /overdue|<bad>/);
  }
  for (const next_step_due of [null, undefined, '']) {
    assert.doesNotMatch(KB.card(T('sample', 'working', { next_step_due }), TASK_STAGES, opts), /kb-due|Check due date/);
  }
});

test('only an earlier day on an open card is overdue', () => {
  const render = (stage, next_step_due) => KB.card(T('sample', stage, { next_step_due }), TASK_STAGES, { esc, today: '2027-01-02' });
  assert.match(render('working', '0001-01-01'), /kb-overdue/);
  assert.match(render('working', '2024-02-29'), /kb-overdue/);
  assert.doesNotMatch(render('waiting', '2027-01-02'), /overdue/);
  for (const stage of ['done', 'parked']) assert.doesNotMatch(render(stage, '2027-01-01'), /overdue/);
});
