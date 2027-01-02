// Adapted from Dev round 207. Both edit forms use the same filtered directory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taskEditSection, initiativeEditSection, tagDelta, changeSummary } from '../site/crud.mjs';
import { editTaskFiles, editInitiativeFiles, taggedIn } from '../model/crm.mjs';

const member = 'p-00000001', team = 'p-00000002', agent = 'p-00000003';
const people = [
  { id: member, type: 'member', name: 'Outside list' },
  { id: team, type: 'team', name: 'Team & Co' },
  { id: agent, type: 'agent', name: 'Sample agent' },
];
const common = { title: 'Review agenda', owner: 'Sample', tagged: [member, team], updated_at: '2027-01-01T12:00:00Z' };
const task = { ...common, id: 't-0043', schema: 'crm.task/1', stage: 'waiting', x_evidence: { revision: 'r2' } };
const initiative = { ...common, id: 'i-madeup01', schema: 'crm.initiative/1', stage: 'open' };
const v = { people, tasks: [task], initiatives: [initiative] };
const who = { at: '2027-01-02T12:00:00Z', by: 'Sample' };
const box = (value, defaultChecked, checked) => ({ value, defaultChecked, checked });
const remove = box(team, true, false), add = box(agent, false, true);

for (const [record, render, edit, name] of [
  [task, taskEditSection, editTaskFiles, 'te-tag'],
  [initiative, initiativeEditSection, editInitiativeFiles, 'ie-tag'],
]) {
  test(record.schema + ' explains retained tags without adding options or naming the member', () => {
    const html = render(v, record);
    assert.ok(html.includes(`aria-describedby="${name}-note"`));
    assert.ok(html.includes(`id="${name}-note">1 tag outside this list will stay.`));
    assert.ok(!html.includes(member) && !html.includes('Outside list'));
    for (const id of [team, agent]) assert.ok(html.includes(id));
    const before = render({ people: [people[0]] }, { ...record, tagged: [member] });
    assert.ok(before.includes(member) && !before.includes('outside this list'));
  });

  test(record.schema + ' untouched or toggled back gives no preview', () => {
    for (const boxes of [[], [box(team, true, true), box(agent, false, false)]]) {
      const tagged = tagDelta(record.tagged, boxes);
      assert.equal(tagged, undefined);
      assert.throws(() => edit(v, record.id, { tagged }, who), /nothing changed/);
    }
  });

  for (const [label, boxes, expected] of [
    ['add', [add], [member, team, agent]],
    ['remove', [remove], [member]],
    ['swap', [remove, add], [member, agent]],
  ]) {
    test(record.schema + ' ' + label + ' affects only visible tags', () => {
      const copy = structuredClone(v);
      const [file] = edit(v, record.id, { tagged: tagDelta(record.tagged, boxes) }, who);
      const row = JSON.parse(file.text);
      assert.deepEqual(row.tagged, expected);
      assert.deepEqual(row.history.at(-1).fields, ['tagged']);
      const summary = changeSummary(v, [file], 'edit');
      assert.match(summary, /1 tag outside this list will stay/);
      assert.doesNotMatch(summary, /Outside list|p-00000001|All tags will be removed/);
      assert.equal(summary.includes('Team &amp; Co'), expected.includes(team));
      if (record === task) {
        assert.deepEqual(row.x_evidence, task.x_evidence);
        for (const { id } of people) assert.equal(taggedIn({ tasks: [row] }, id).length, Number(expected.includes(id)));
      }
      assert.deepEqual(v, copy);
    });
  }
}

test('removing the only tag is explicit in the summary', () => {
  const tasks = [{ ...task, tagged: [team] }];
  const [file] = editTaskFiles({ ...v, tasks }, task.id, { tagged: tagDelta([team], [remove]) }, who);
  assert.ok(!Object.hasOwn(JSON.parse(file.text), 'tagged'));
  assert.match(changeSummary(v, [file], 'edit'), /All tags will be removed/);
});

test('a first tag needs no previous list and multiple retained tags are counted', () => {
  assert.deepEqual(tagDelta(undefined, [add]), [agent]);
  const row = { ...task, tagged: [member, 'p-00000004'] };
  assert.match(taskEditSection(v, row), /2 tags outside this list will stay/);
  assert.match(changeSummary(v, [{ record: row }], 'edit'), /2 tags outside this list will stay/);
});
