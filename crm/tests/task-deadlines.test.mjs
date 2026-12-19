// Synthetic, in-memory checks for the task board and Ask. No model provider or writer.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';
import { proposeTask } from '../llm/tools.mjs';

const at = '2028-02-01T12:00:00Z';
const task = { schema: 'crm.task/1', id: 't-0043', title: 'Check agenda', stage: 'working',
  owner: 'Dev', next_step: 'Confirm the review slot', next_step_due: '2028-02-29', updated_at: at };

test('Ask accepts leap days and rejects impossible task deadlines before review', () => {
  const v = { orgs: [], people: [], tasks: [] };
  const draft = next_step_due => proposeTask(v, { title: task.title, next_step: task.next_step, next_step_due },
    { crm, owner: task.owner, by: 'Design', now: Date.parse(at) });
  for (const day of ['2000-02-29', '2028-02-29', '2028-12-31']) {
    assert.equal(draft(day).proposal.after.next_step_due, day);
  }
  for (const day of ['0000-01-01', '1900-02-29', '2027-02-29', '2028-02-30', '2028-04-31', '2028-13-01', '2028-00-10']) {
    const result = draft(day);
    assert.match(result.error, /real calendar day/);
    assert.ok(!result.proposal);
  }
  assert.deepEqual(v.tasks, []);
});

test('a task stays due through the last millisecond of its UTC day', () => {
  const midnight = Date.parse('2028-03-01T00:00:00Z');
  const overdue = (item, now) => crm.taskBoard({ tasks: [item] }, now)[0].overdue;
  assert.equal(overdue(task, midnight - 1), false);
  assert.equal(overdue(task, midnight), true);
  for (const stage of ['done', 'parked']) assert.equal(overdue({ ...task, stage }, midnight), false);
});

test('an invalid legacy date stays readable and correctable without a false overdue flag', () => {
  const legacy = { ...task, next_step_due: '2028-02-30' };
  const v = { orgs: [], people: [], tasks: [legacy] };
  const edit = next_step_due => crm.taskFile(v, { ...legacy, next_step_due, title: 'Review agenda', at })[0].record;
  assert.equal(crm.taskBoard(v, Date.parse('2028-03-03T00:00:00Z'))[0].overdue, false);
  assert.equal(edit(legacy.next_step_due).next_step_due, legacy.next_step_due);
  assert.equal(edit('2028-03-01').next_step_due, '2028-03-01');
  assert.throws(() => edit('2028-02-31'), /real calendar day/);
  assert.equal(edit('').next_step_due, undefined);
});

test('real deadlines come before invalid or missing dates within the same stage', () => {
  const row = (id, next_step_due) => ({ ...task, id, next_step_due, rank: 'recorded' });
  const tasks = [
    row('a', undefined), row('b', '2028-02-30'), row('c', '2028-03-01'),
    row('d', '2028-02-29'), row('e', '9999-12-31'), row('f', '0000-01-01'),
    row('g', '2028-03-01'), { ...row('h', '2028-02-28'), stage: 'done' },
  ];
  const before = structuredClone(tasks);
  for (const input of [tasks, [...tasks].reverse()]) {
    const board = crm.taskBoard({ tasks: input }, Date.parse('2028-03-01T00:00:00Z'));
    assert.deepEqual(board.map(t => t.id), ['d', 'c', 'g', 'e', 'a', 'b', 'f', 'h']);
    assert.deepEqual(board.filter(t => t.overdue).map(t => t.id), ['d']);
    assert.ok(board.every(t => t.rank === 'recorded'));
  }
  assert.deepEqual(tasks, before);
});
