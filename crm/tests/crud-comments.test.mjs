// Edit, delete and restore for comments, blockers and call requests (slice 2b; signed record
// 2026-12-04__crm-feature-requests-final, item 2): the author only; history keeps who, when and which fields; delete is a
// tombstone; replies to a deleted comment still check; call data stays in the record. Author by person id only: an old
// comment with no by_id is read-only until the vault's owner (owner_fp) says whose it is. Made-up data.
// By cl-8.crm.vault-share@dinis, 4 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../model/crm.mjs';

const AT = (h) => `2026-12-04T${String(h).padStart(2, '0')}:00:00Z`;
const PAT = 'p-pat00001', SAM = 'p-sam00001', OWNER_FP = 'sha256:0123456789abcdef', OTHER_FP = 'sha256:fedcba9876543210';
function vault() {
  const files = Object.fromEntries(M.newVaultFiles({ owner: 'Pat Maker', at: AT(6), name: 'Made up', owner_fp: OWNER_FP }).map((f) => [f.path, f.text]));
  let v = M.readVault(files);
  const put = (fs) => { for (const f of fs) files[f.path] = f.text; v = M.readVault(files); return fs; };
  put(M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at: AT(6) }));
  for (const [id, name] of [[PAT, 'Pat Maker'], [SAM, 'Sam Member']]) put(M.personFile(v, { id, name, email: '', org: 'o-madeup01', by: 'Pat Maker', at: AT(6) }));
  put(M.initiativeFile(v, { id: 'i-madeup01', title: 'Made-up outreach', owner: 'Pat Maker', stage: 'open', at: AT(6) }));
  const on = { type: 'initiative', id: 'i-madeup01' };
  put(M.commentFile(v, { id: 'c-made0001', on, kind: 'blocker', text: 'A made-up blocker', by: 'Pat Maker', by_id: PAT, at: AT(7) }));
  put(M.commentFile(v, { id: 'c-made0002', on, kind: 'call', text: 'A made-up call request', by: 'Pat Maker', by_id: PAT, at: AT(8), call: { with: [SAM], slots: [AT(12)] } }));
  put(M.commentFile(v, { id: 'c-made0003', on, kind: 'comment', text: 'A made-up reply', by: 'Sam Member', by_id: SAM, at: AT(9), reply_to: 'c-made0001' }));
  put(M.commentFile(v, { id: 'c-made0004', on, kind: 'comment', text: 'An old made-up comment, no person id', by: 'Sam Member', at: AT(9) }));
  return { get v() { return v; }, put };
}

test('the author edits text, tags and a call request\'s people and slots; history names the fields; others cannot', () => {
  const x = vault();
  const [b] = x.put(M.editCommentFiles(x.v, 'c-made0001', { text: 'A made-up blocker, clearer', tagged: [SAM] }, { by: 'Pat Maker', by_id: PAT, at: AT(10) }));
  assert.equal(b.record.text, 'A made-up blocker, clearer'); assert.deepEqual(b.record.tagged, [SAM]); assert.equal(b.record.kind, 'blocker'); assert.equal(b.record.at, AT(7));
  assert.deepEqual(b.record.history, [{ at: AT(10), by: 'Pat Maker', by_id: 'p-pat00001', change: 'edit', fields: ['text', 'tagged'] }]);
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
  assert.deepEqual(d.record.deleted, { at: AT(10), by: 'Pat Maker', by_id: PAT }); assert.equal(d.record.text, 'A made-up blocker');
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

test('a display name is not an identity: a comment with no by_id is read-only, whatever name is typed', () => {
  const x = vault();
  for (const w of [{ by: 'Sam Member', by_id: '' }, { by: 'Sam Member', by_id: SAM }, { by: 'Pat Maker', by_id: PAT }]) {
    assert.throws(() => M.editCommentFiles(x.v, 'c-made0004', { text: 'changed' }, { ...w, at: AT(10) }), /before comments kept a person id/);
    assert.throws(() => M.deleteRecordFiles(x.v, 'comment', 'c-made0004', { ...w, at: AT(10) }), /before comments kept a person id/);
  }
  // A by_id comment: the same name with no id, or another id, is refused.
  assert.throws(() => M.editCommentFiles(x.v, 'c-made0001', { text: 'x' }, { by: 'Pat Maker', by_id: '', at: AT(10) }), /only the person who wrote/);
  assert.throws(() => M.editCommentFiles(x.v, 'c-made0001', { text: 'x' }, { by: 'Pat Maker', by_id: SAM, at: AT(10) }), /only the person who wrote/);
});

test('the vault\'s owner says whose an old comment is, once, kept in its history; then only that person can change it', () => {
  const x = vault();
  assert.throws(() => M.claimCommentFiles(x.v, 'c-made0004', { person: SAM }, { by: 'Sam Member', at: AT(10), fp: OTHER_FP }), /only the vault's owner/);
  assert.throws(() => M.claimCommentFiles(x.v, 'c-made0004', { person: SAM }, { by: 'Pat Maker', at: AT(10), fp: null }), /only the vault's owner/);
  assert.throws(() => M.claimCommentFiles(x.v, 'c-made0004', { person: 'p-nobody01' }, { by: 'Pat Maker', at: AT(10), fp: OWNER_FP }), /no such person/);
  assert.throws(() => M.claimCommentFiles(x.v, 'c-made0001', { person: SAM }, { by: 'Pat Maker', at: AT(10), fp: OWNER_FP }), /already says whose/);
  const [f] = x.put(M.claimCommentFiles(x.v, 'c-made0004', { person: SAM }, { by: 'Pat Maker', at: AT(10), fp: OWNER_FP }));
  assert.equal(f.record.by_id, SAM); assert.equal(f.record.text, 'An old made-up comment, no person id'); assert.equal(f.record.at, AT(9));
  assert.deepEqual(f.record.history, [{ at: AT(10), by: 'Pat Maker', by_fp: 'sha256:0123456789abcdef', change: 'claimed', fields: ['by_id'] }]);
  assert.deepEqual(M.checkCrm(x.v), []);
  assert.throws(() => M.editCommentFiles(x.v, 'c-made0004', { text: 'x' }, { by: 'Pat Maker', by_id: PAT, at: AT(11) }), /only the person who wrote/);
  x.put(M.editCommentFiles(x.v, 'c-made0004', { text: 'An old made-up comment, now Sam\'s' }, { by: 'Sam Member', by_id: SAM, at: AT(11) }));
  x.put(M.deleteRecordFiles(x.v, 'comment', 'c-made0004', { by: 'Sam Member', by_id: SAM, at: AT(12) }));
  assert.deepEqual(M.goneRecord(x.v, 'comment', 'c-made0004').history.map((h) => h.change), ['claimed', 'edit', 'deleted']);
});

test('a vault with no owner_fp has no owner who can claim, even by the owner\'s name; a deleted old comment can be claimed', () => {
  const files = Object.fromEntries(M.newVaultFiles({ owner: 'Pat Maker', at: AT(6), name: 'Made up' }).map((f) => [f.path, f.text]));
  let v = M.readVault(files); const put = (fs) => { for (const f of fs) files[f.path] = f.text; v = M.readVault(files); };
  put(M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at: AT(6) }));
  put(M.personFile(v, { id: SAM, name: 'Sam Member', email: '', org: 'o-madeup01', by: 'Pat Maker', at: AT(6) }));
  put(M.commentFile(v, { id: 'c-made0009', on: { type: 'lead', id: 'o-madeup01' }, kind: 'comment', text: 'made up', by: 'Sam Member', at: AT(7) }));
  assert.throws(() => M.claimCommentFiles(v, 'c-made0009', { person: SAM }, { by: 'Pat Maker', at: AT(8), fp: OWNER_FP }), /only the vault's owner/);
  const x = vault();
  // Deleted under the earlier name rule: the owner can still say whose it is, and its author then restores it.
  const c = x.v.comments.find((q) => q.id === 'c-made0004');
  x.put([{ path: 'crm/comments/c-made0004.json', text: JSON.stringify({ ...c, deleted: { at: AT(10), by: 'Sam Member' }, history: [{ at: AT(10), by: 'Sam Member', change: 'deleted' }] }, null, 2) + '\n' }]);
  x.put(M.claimCommentFiles(x.v, 'c-made0004', { person: SAM }, { by: 'Pat Maker', at: AT(11), fp: OWNER_FP }));
  x.put(M.restoreRecordFiles(x.v, 'comment', 'c-made0004', { by: 'Sam Member', by_id: SAM, at: AT(12) }));
  assert.ok(x.v.comments.some((q) => q.id === 'c-made0004' && q.by_id === SAM));
});

test('the page: no Edit or Delete on an old comment, even for the same name; a plain line says why; the owner sees Say whose it is', async () => {
  const FU = await import('../site/followup.mjs');
  const x = vault();
  const html = (who) => FU.commentsSection(x.v, 'initiative', 'i-madeup01', { canEdit: true, who });
  const item = (h, id) => h.slice(h.indexOf(`id="c-${id}"`), h.indexOf('</li>', h.indexOf(`id="c-${id}"`)));
  const sam = html({ pid: SAM, name: 'Sam Member', owner: false });
  assert.ok(!/data-c-edit|data-delete/.test(item(sam, 'c-made0004')), 'no Edit or Delete for the same name');
  assert.match(item(sam, 'c-made0004'), /Written before comments kept a person id, so nobody can edit or delete it here\./);
  assert.ok(!/data-c-claim/.test(sam), 'a member who is not the owner cannot claim');
  assert.match(item(sam, 'c-made0003'), /data-c-edit="c-made0003"/);
  const pat = html({ pid: PAT, name: 'Pat Maker', owner: true });
  assert.match(item(pat, 'c-made0004'), /data-c-claim="c-made0004"/);
  assert.ok(!/data-c-claim/.test(item(pat, 'c-made0001')), 'no claim on a comment that has a by_id');
  assert.match(item(pat, 'c-made0004'), /<option value="p-sam00001">Sam Member<\/option>/); // the same name is listed first
  assert.ok(item(pat, 'c-made0004').indexOf('Sam Member</option>') < item(pat, 'c-made0004').indexOf('Pat Maker</option>'));
  assert.ok(!/no-author-id/.test(FU.commentsSection(x.v, 'initiative', 'i-madeup01', { canEdit: false, who: null })), 'a read-only vault shows no actions at all');
});
