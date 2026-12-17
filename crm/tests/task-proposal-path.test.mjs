// Synthetic in-memory regression for the shared web and vault Ask tool.
// Based on the t-0004 round 15 Restore study by cg-2.crm.dev.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';
import { nextTaskId, proposeTask } from '../llm/tools.mjs';

const stamp = (minute) => ({ by: 'Dev', at: `2026-12-17T08:0${minute}:00Z` });
const manifest = (layout) => JSON.stringify({
  schema: 'crm.vault/1', synthetic: true, layout: layout === 'board' ? 'board/1' : undefined,
});

for (const stored of ['crm', 'board']) {
  for (const current of ['crm', 'board']) {
    test(`Ask preserves a restorable ${stored} file when proposing in ${current}`, () => {
      const files = { 'manifest.json': manifest(stored) };
      const read = () => crm.readVault(files);
      const put = ([file]) => { files[file.path] = file.text; };
      const id = 'org-task0001';
      const path = `${stored}/tasks/${id}.json`;
      put(crm.taskFile(read(), { id, title: 'Original', owner: 'Dev', ...stamp(0) }));
      put(crm.deleteRecordFiles(read(), 'task', id, stamp(1)));
      const retained = files[path];
      files['manifest.json'] = manifest(current);
      const vault = read();
      assert.equal(vault.tasks.length, 0);
      assert.equal(vault.gone.task[0].id, id);

      const { proposal } = proposeTask(vault, { title: 'Review pilot dates', owner: 'Dev' },
        { crm, now: Date.parse(stamp(2).at) });
      assert.equal(proposal.path, `${current}/tasks/org-task0002.json`);
      assert.equal(proposal.after.id, 'org-task0002');
      assert.equal(Object.hasOwn(files, proposal.path), false);
      assert.match(proposal.words, /Confirm shows text to copy/);
      assert.match(proposal.words, /does not save the task or reserve the ID/);
      assert.doesNotMatch(proposal.words, /Original|next free number/);

      // Simulate a person adding the proposed record to a disposable copy.
      files[proposal.path] = JSON.stringify(proposal.after);
      assert.equal(files[path], retained);
      put(crm.restoreRecordFiles(read(), 'task', id, stamp(3)));
      const restored = read();
      assert.equal(restored.tasks.length, 2);
      const original = restored.tasks.find(t => t.id === id);
      assert.equal(original.title, 'Original');
      assert.deepEqual(original.history.slice(-2).map(h => h.change), ['deleted', 'restored']);
      assert.equal(nextTaskId(restored), 'org-task0003');
    });
  }
}

test('Ask considers active and deleted IDs and direct filenames independently', () => {
  assert.equal(nextTaskId({ tasks: [{ id: 't-0043' }] }), 'org-task0001');
  const vault = { tasks: [{ id: 'org-task0004' }], gone: { task: [{ id: 'org-task0008' }] } };
  assert.equal(nextTaskId(vault), 'org-task0009');
  vault.board_paths = { tasks: new Map([['org-task9999', 'board/tasks/org-task9999.json']]) };
  assert.equal(nextTaskId(vault), 'org-task10000');
  vault.tasks.push({ id: 'org-task9007199254740992' });
  assert.equal(nextTaskId(vault), 'org-task9007199254740993');
});

for (const folder of ['crm', 'board']) {
  test(`A free ${folder} path can still have a competing task ID`, () => {
    const files = { 'manifest.json': manifest(folder) };
    const ask = (title) => proposeTask(crm.readVault(files), { title, owner: 'Dev' },
      { crm, now: Date.parse(stamp(2).at) }).proposal;
    const draft = ask('Check the agenda');
    files['manifest.json'] = manifest(folder === 'crm' ? 'board' : 'crm');
    const other = ask('Review dates');
    files[other.path] = JSON.stringify(other.after);
    assert.equal(Object.hasOwn(files, draft.path), false);
    assert.equal(other.after.id, draft.after.id);
    assert.match(draft.words, /Check the ID in crm\/tasks and board\/tasks/);
    const fresh = ask(draft.after.title);
    assert.equal(fresh.after.id, 'org-task0002');
    assert.equal(fresh.after.title, draft.after.title);
    assert.equal(files[other.path], JSON.stringify(other.after));
  });
}
