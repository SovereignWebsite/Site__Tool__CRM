// Edit, delete and restore for comments, blockers and call requests (slice 2b; signed record
// 2026-12-04__crm-feature-requests-final, item 2): the author only; history keeps who, when and which fields; delete is a
// tombstone; replies to a deleted comment still check; call data stays in the record. Made-up data.
// By cl-8.crm.vault-share@dinis, 4 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../model/crm.mjs';

const AT = (h) => `2026-12-04T${String(h).padStart(2, '0')}:00:00Z`;
const PAT = 'p-pat00001', SAM = 'p-sam00001';
function vault() {
  const files = Object.fromEntries(M.newVaultFiles({ owner: 'Pat Maker', at: AT(6), name: 'Made up' }).map((f) => [f.path, f.text]));
  let v = M.readVault(files);
  const put = (fs) => { for (const f of fs) files[f.path] = f.text; v = M.readVault(files); return fs; };
  put(M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at: AT(6) }));
  for (const [id, name] of [[PAT, 'Pat Maker'], [SAM, 'Sam Member']]) put(M.personFile(v, { id, name, email: '', org: 'o-madeup01', by: 'Pat Maker', at: AT(6) }));
  put(M.initiativeFile(v, { id: 'i-madeup01', title: 'Made-up outreach', owner: 'Pat Maker', stage: 'open', at: AT(6) }));
  const on = { type: 'initiative', id: 'i-madeup01' };
  put(M.commentFile(v, { id: 'c-made0001', on, kind: 'blocker', text: 'A made-up blocker', by: 'Pat Maker', by_id: PAT, at: AT(7) }));
  put(M.commentFile(v, { id: 'c-made0002', on, kind: 'call', text: 'A made-up call request', by: 'Pat Maker', by_id: PAT, at: AT(8), call: { with: [SAM], slots: [AT(12)] } }));
  put(M.commentFile(v, { id: 'c-made0003', on, kind: 'comment', text: 'A made-up reply', by: 'Sam Member', by_id: SAM, at: AT(9), reply_to: 'c-made0001' }));
  return { get v() { return v; }, put };
}

test('the author edits text, tags and a call request\'s people and slots; history names the fields; others cannot', () => {
  const x = vault();
  const [b] = x.put(M.editCommentFiles(x.v, 'c-made0001', { text: 'A made-up blocker, clearer', tagged: [SAM] }, { by: 'Pat Maker', by_id: PAT, at: AT(10) }));
  assert.equal(b.record.text, 'A made-up blocker, clearer'); assert.deepEqual(b.record.tagged, [SAM]); assert.equal(b.record.kind, 'blocker'); assert.equal(b.record.at, AT(7));
  assert.deepEqual(b.record.history, [{ at: AT(10), by: 'Pat Maker', change: 'edit', fields: ['text', 'tagged'] }]);
  const [c] = x.put(M.editCommentFiles(x.v, 'c-made0002', { call_with: [SAM, PAT], call_slots: [AT(13), AT(14)] }, { by: 'Pat Maker', by_id: PAT, at: AT(11) }));
  assert.deepEqual(c.record.call, { with: [SAM, PAT], slots: [AT(13), AT(14)] });
  assert.deepEqual(c.record.history.at(-1).fields, ['call.with', 'call.slots']);
  assert.throws(() => M.editCommentFiles(x.v, 'c-made0001', { text: 'not mine' }, { by: 'Sam Member', by_id: SAM, at: AT(12) }), /only the person who wrote a comment/);
  assert.throws(() => M.editCommentFiles(x.v, 'c-made0001', { text: 'A made-up blocker, clearer' }, { by: 'Pat Maker', by_id: PAT, at: AT(12) }), /nothing changed/);
  assert.throws(() => M.editCommentFiles(x.v, 'c-made0001', { text: '' }, { by: 'Pat Maker', by_id: PAT, at: AT(12) }), /text must be 1 to 2000/);
  assert.deepEqual(M.checkCrm(x.v), []);
});

test('delete is a tombstone: a deleted blocker is no longer open, its reply still checks, and the author restores it', () => {
  const x = vault();
  assert.equal(M.openBlockers(x.v, 'initiative', 'i-madeup01').length, 1);
  assert.throws(() => M.deleteRecordFiles(x.v, 'comment', 'c-made0001', { by: 'Sam Member', by_id: SAM, at: AT(10) }), /only the person who wrote/);
  const [d] = x.put(M.deleteRecordFiles(x.v, 'comment', 'c-made0001', { by: 'Pat Maker', by_id: PAT, at: AT(10) }));
  assert.deepEqual(d.record.deleted, { at: AT(10), by: 'Pat Maker' }); assert.equal(d.record.text, 'A made-up blocker');
  assert.equal(M.openBlockers(x.v, 'initiative', 'i-madeup01').length, 0);
  assert.ok(!x.v.comments.some((c) => c.id === 'c-made0001') && M.goneRecord(x.v, 'comment', 'c-made0001'));
  assert.deepEqual(M.checkCrm(x.v), []); // c-made0003 replies to it and still checks
  assert.throws(() => M.editCommentFiles(x.v, 'c-made0001', { text: 'x' }, { by: 'Pat Maker', by_id: PAT, at: AT(11) }), /deleted: restore it first/);
  const [r] = x.put(M.restoreRecordFiles(x.v, 'comment', 'c-made0001', { by: 'Pat Maker', by_id: PAT, at: AT(12) }));
  assert.equal(r.record.deleted, undefined); assert.equal(r.record.updated_at, undefined);
  assert.deepEqual(r.record.history.map((h) => h.change), ['deleted', 'restored']);
  assert.equal(M.openBlockers(x.v, 'initiative', 'i-madeup01').length, 1);
  assert.deepEqual(M.checkCrm(x.v), []);
});

test('a call request deleted and restored keeps its people and slots in the record', () => {
  const x = vault();
  x.put(M.deleteRecordFiles(x.v, 'comment', 'c-made0002', { by: 'Pat Maker', by_id: PAT, at: AT(10) }));
  assert.deepEqual(M.goneRecord(x.v, 'comment', 'c-made0002').call, { with: [SAM], slots: [AT(12)] });
  assert.equal(M.openCalls(x.v, 'initiative', 'i-madeup01').length, 0);
  x.put(M.restoreRecordFiles(x.v, 'comment', 'c-made0002', { by: 'Pat Maker', by_id: PAT, at: AT(11) }));
  assert.deepEqual(x.v.comments.find((c) => c.id === 'c-made0002').call, { with: [SAM], slots: [AT(12)] });
});
