// Rotating a personal vault (org-task0036; for cl-1.crm.vault-app): the new vault's files, the old vault marked
// moved_to and stripped of its key files, and what stays exposed. Made-up keys built from parts. By cl-1.crm.ontologist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../model/crm.mjs';

const AT = '2026-12-01T15:00:00Z', fp = (c) => 'sha256:' + c.repeat(16), key = (c) => ['made', 'up', 'vault', 'key', c.repeat(20)].join('-');
const start = () => {
  const files = Object.fromEntries(C.personalVaultFiles({ owner: 'Pat Example', person: 'p-pat', at: AT, browser: { fp: fp('1'), enc_fp: fp('2'), label: 'Laptop (made up)' },
    vaults: [{ id: 'abcd1234', role: 'team', key: key('a') }], token: key('t'), settings: { theme: 'dark' } }).map((f) => [f.path, f.text]));
  let p = C.readPersonal(files);
  files['me/browsers.json'] = C.browserFile(p, { add: { fp: fp('3'), enc_fp: fp('4'), label: 'Phone (made up)' }, by_fp: fp('1'), at: AT }).text; p = C.readPersonal(files);
  files['me/browsers.json'] = C.browserFile(p, { add: { fp: fp('5'), enc_fp: fp('6'), label: 'Lost tablet (made up)' }, by_fp: fp('1'), at: AT }).text; p = C.readPersonal(files);
  files['me/browsers.json'] = C.browserFile(p, { revoke: fp('5'), by_fp: fp('1'), at: AT }).text;
  return files;
};

test('rotation: a new vault with the keychain and the active browsers, the old one marked moved', () => {
  const files = start(), p = C.readPersonal(files);
  const r = C.rotatePersonalFiles(p, { at: AT, by_fp: fp('1') });
  const next = Object.fromEntries(r.files.map((f) => [f.path, f.text])), q = C.readPersonal(next);
  assert.deepEqual(C.checkPersonal(next), []);
  assert.deepEqual(q.browsers.browsers.map((b) => b.label), ['Laptop (made up)', 'Phone (made up)'], 'the revoked browser is not carried');
  assert.deepEqual(q.keychain.vaults.map((v) => v.id), ['abcd1234']);
  assert.equal(q.settings.theme, 'dark'); assert.equal(q.manifest.person, 'p-pat');
  assert.deepEqual(r.seal_to.map((b) => b.fp), [fp('3')]);
  assert.deepEqual(r.exposed, { team_vaults: ['abcd1234'], token: true });
  assert.equal(C.rotatePersonalFiles(p, { at: AT, by_fp: fp('1'), token: key('n') }).exposed.token, false, 'a new token is not exposed');
  // The old vault: manifest moved_to, key files removed.
  const old = C.movedFiles(p, { to: 'efgh5678', at: AT, by_fp: fp('1') });
  assert.deepEqual(old.map((f) => [f.path, f.text === null]), [['manifest.json', false], ['keys/vaults.json', true], ['keys/tokens.json', true]]);
  const after = { ...files }; for (const f of old) if (f.text === null) delete after[f.path]; else after[f.path] = f.text;
  assert.deepEqual(C.checkPersonal(after), []);
  assert.equal(C.readPersonal(after).manifest.moved_to, 'efgh5678');
  assert.throws(() => C.rotatePersonalFiles(C.readPersonal(after), { at: AT, by_fp: fp('1') }), /already moved to efgh5678/);
});

test('only a listed, active browser rotates or moves; a bad target is refused', () => {
  const p = C.readPersonal(start());
  assert.throws(() => C.rotatePersonalFiles(p, { at: AT, by_fp: fp('5') }), /only a browser on this vault's list/, 'the revoked one cannot');
  assert.throws(() => C.movedFiles(p, { to: 'NOPE', at: AT, by_fp: fp('1') }), /not a vault id/);
  assert.throws(() => C.movedFiles(p, { to: 'efgh5678', at: AT, by_fp: fp('9') }), /only a browser/);
});
