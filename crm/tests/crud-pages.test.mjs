// Create, edit, delete and restore for tasks and initiatives (slice 2 of the outside team's requests; signed record
// 2026-12-04__crm-feature-requests-final, item 2): history keeps who and when; delete is a tombstone, never an erase.
// All data is made up. By cl-8.crm.vault-share@dinis, 4 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../model/crm.mjs';

const AT = (h) => `2026-12-04T${String(h).padStart(2, '0')}:00:00Z`;
function vault() {
  const files = Object.fromEntries(M.newVaultFiles({ owner: 'Pat Maker', at: AT(6), name: 'Made up' }).map((f) => [f.path, f.text]));
  let v = M.readVault(files);
  const put = (fs) => { for (const f of fs) files[f.path] = f.text; v = M.readVault(files); return fs; };
  put(M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at: AT(6) }));
  put(M.personFile(v, { id: 'p-sam00001', name: 'Sam Member', email: '', org: 'o-madeup01', by: 'Pat Maker', at: AT(6) }));
  put(M.initiativeFile(v, { id: 'i-madeup01', title: 'Made-up outreach', owner: 'Pat Maker', stage: 'open', at: AT(6) }));
  return { files, get v() { return v; }, put };
}
let n = 0; const newId = (p) => `${p}-made${String(++n).padStart(4, '0')}`;

test('a new task serves an initiative and starts as asked, with who and when', () => {
  const x = vault();
  const [f] = x.put(M.newTaskFiles(x.v, { title: 'Call the made-up lead', initiative: 'i-madeup01', tagged: ['p-sam00001'], newId, by: 'Pat Maker', at: AT(7) }));
  assert.equal(f.record.stage, 'asked'); assert.equal(f.record.initiative, 'i-madeup01'); assert.deepEqual(f.record.tagged, ['p-sam00001']);
  assert.deepEqual(f.record.history.at(-1), { stage: 'asked', owner: 'Pat Maker', at: AT(7), by: 'Pat Maker' });
  assert.deepEqual(M.checkCrm(x.v), []);
  assert.throws(() => M.newTaskFiles(x.v, { title: ' ', newId, by: 'Pat Maker', at: AT(7) }), /needs a title/);
  assert.throws(() => M.newTaskFiles(x.v, { title: 'x', newId, by: '', at: AT(7) }), /say who you are/);
  assert.throws(() => M.newTaskFiles(x.v, { title: 'x', initiative: 'i-nothere1', newId, by: 'Pat Maker', at: AT(7) }), /no such initiative/);
});

test('editing a task keeps a history line naming the fields, by and at; a stage change keeps its own line', () => {
  const x = vault();
  const [t] = x.put(M.newTaskFiles(x.v, { title: 'Draft the made-up offer', newId, by: 'Pat Maker', at: AT(7) }));
  const [e] = x.put(M.editTaskFiles(x.v, t.record.id, { title: 'Draft the made-up offer, v2', scheduled_for: '2026-12-10', tagged: ['p-sam00001'] }, { by: 'Sam Member', at: AT(8) }));
  assert.equal(e.record.title, 'Draft the made-up offer, v2'); assert.equal(e.record.scheduled_for, '2026-12-10');
  assert.deepEqual(e.record.history.at(-1), { stage: 'asked', owner: 'Pat Maker', at: AT(8), by: 'Sam Member', change: 'edit', fields: ['title', 'scheduled_for', 'tagged'] });
  const [s] = x.put(M.editTaskFiles(x.v, t.record.id, { stage: 'working' }, { by: 'Sam Member', at: AT(9) }));
  assert.equal(s.record.stage, 'working');
  assert.deepEqual(s.record.history.at(-1), { stage: 'working', owner: 'Pat Maker', at: AT(9), by: 'Sam Member' });
  const [c] = x.put(M.editTaskFiles(x.v, t.record.id, { scheduled_for: '' }, { by: 'Sam Member', at: AT(10) }));
  assert.equal(c.record.scheduled_for, undefined);
  assert.throws(() => M.editTaskFiles(x.v, t.record.id, { title: 'Draft the made-up offer, v2' }, { by: 'Sam Member', at: AT(11) }), /nothing changed/);
  assert.deepEqual(M.checkCrm(x.v), []);
});

test('deleting a task is a tombstone: it leaves every list, its file stays, and restore brings it back', () => {
  const x = vault();
  const [t] = x.put(M.newTaskFiles(x.v, { title: 'A made-up task to delete', initiative: 'i-madeup01', newId, by: 'Pat Maker', at: AT(7) }));
  x.put(M.commentFile(x.v, { id: 'c-made0001', on: { type: 'task', id: t.record.id }, kind: 'comment', text: 'made up', by: 'Pat Maker', at: AT(7) }));
  const [d] = x.put(M.deleteRecordFiles(x.v, 'task', t.record.id, { by: 'Pat Maker', at: AT(8) }));
  assert.equal(d.path, t.path); assert.deepEqual(d.record.deleted, { at: AT(8), by: 'Pat Maker' }); assert.notEqual(d.text, null);
  assert.ok(!x.v.tasks.some((r) => r.id === t.record.id));
  assert.equal(M.goneRecord(x.v, 'task', t.record.id).title, 'A made-up task to delete');
  assert.deepEqual(M.checkCrm(x.v), []); // the comment on it still checks: a deleted task is still known
  assert.throws(() => M.editTaskFiles(x.v, t.record.id, { title: 'x' }, { by: 'Pat Maker', at: AT(9) }), /deleted: restore it first/);
  assert.throws(() => M.deleteRecordFiles(x.v, 'task', t.record.id, { by: 'Pat Maker', at: AT(9) }), /already deleted/);
  const [r] = x.put(M.restoreRecordFiles(x.v, 'task', t.record.id, { by: 'Sam Member', at: AT(10) }));
  assert.equal(r.record.deleted, undefined);
  assert.deepEqual(r.record.history.slice(-2).map((h) => [h.change, h.by]), [['deleted', 'Pat Maker'], ['restored', 'Sam Member']]);
  assert.ok(x.v.tasks.some((q) => q.id === t.record.id));
  assert.throws(() => M.restoreRecordFiles(x.v, 'task', t.record.id, { by: 'Sam Member', at: AT(11) }), /not deleted/);
  assert.deepEqual(M.checkCrm(x.v), []);
});

test('initiatives: edit keeps history (and a stage change keeps it too); delete and restore; a task serving a deleted one still checks', () => {
  const x = vault();
  x.put(M.newTaskFiles(x.v, { title: 'Serves the initiative', initiative: 'i-madeup01', newId, by: 'Pat Maker', at: AT(7) }));
  const [e] = x.put(M.editInitiativeFiles(x.v, 'i-madeup01', { title: 'Made-up outreach, renamed', about: 'one made-up line', tagged: ['p-sam00001'] }, { by: 'Sam Member', at: AT(8) }));
  assert.deepEqual(e.record.history, [{ at: AT(8), by: 'Sam Member', change: 'edit', fields: ['title', 'about', 'tagged'] }]);
  const i = x.v.initiatives.find((q) => q.id === 'i-madeup01');
  const [st] = x.put(M.initiativeFile(x.v, { ...i, stage: 'parked', at: AT(9) }));
  assert.equal(st.record.history.length, 1, 'a stage change keeps the earlier history');
  const [d] = x.put(M.deleteRecordFiles(x.v, 'initiative', 'i-madeup01', { by: 'Pat Maker', at: AT(10) }));
  assert.deepEqual(d.record.deleted, { at: AT(10), by: 'Pat Maker' });
  assert.ok(!x.v.initiatives.length);
  assert.deepEqual(M.checkCrm(x.v), []);
  assert.throws(() => M.newTaskFiles(x.v, { title: 'x', initiative: 'i-madeup01', newId, by: 'Pat Maker', at: AT(11) }), /no such initiative/);
  x.put(M.restoreRecordFiles(x.v, 'initiative', 'i-madeup01', { by: 'Pat Maker', at: AT(12) }));
  assert.deepEqual(x.v.initiatives.find((q) => q.id === 'i-madeup01').history.map((h) => h.change), ['edit', 'deleted', 'restored']);
  assert.throws(() => M.deleteRecordFiles(x.v, 'lead', 'o-madeup01', { by: 'Pat Maker', at: AT(12) }), /only a task, an initiative or a comment/);
});
