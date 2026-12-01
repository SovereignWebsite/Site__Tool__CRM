// crm.join/1 (self-serve join) and crm.for-you/1 with hand-overs (cl-1.crm.ontologist for cl-1.crm.vault-app, 1 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const pem = (b) => ['-----BEGIN', ' PUBLIC KEY-----\n', b, '\n-----END', ' PUBLIC KEY-----\n'].join('');
const join = () => ({ kind: 'crm.join/1', at: '2026-12-01T15:30:00Z', by: 'Dinis', name: 'Pat Example (made up)', site_version: 'v0.1.110',
  bundle: { v: 1, encrypt: pem('QUJD'), sign: pem('REVG'), label: 'Pat, iPad', fingerprint: 'sha256:' + 'a'.repeat(16), signing_fingerprint: 'sha256:a1b2c3d4e5f60718' } });

test('a join entry is the keys, the typed name and who invited, nothing else', () => {
  assert.deepEqual(crm.checkJoin(join()), []);
  const bad = (f, re) => { const x = join(); f(x); assert.match(crm.checkJoin(x).join('\n'), re); };
  bad((x) => { x.email = 'pat@example.com'; }, /field email is not allowed/);
  bad((x) => { x.name = '<script>'; }, /name is not plain text/);
  bad((x) => { x.name = 'x'.repeat(81); }, /name is not plain text of 1 to 80/);
  bad((x) => { x.by = ''; }, /by is not plain text/);
  bad((x) => { x.bundle.sign = x.bundle.sign.replace(/PUBLIC/g, 'PRIVATE'); }, /bundle.sign is not a public key[\s\S]*private part/);
  bad((x) => { x.bundle.extra = 1; }, /bundle field extra is not allowed/);
  bad((x) => { x.kind = 'crm.join/2'; }, /kind is not crm.join\/1/);
});

test('the code to send Dinis is the signing fingerprint in four groups, and matches however it is typed', () => {
  assert.equal(crm.joinCode('sha256:a1b2c3d4e5f60718'), 'A1B2 C3D4 E5F6 0718');
  assert.equal(crm.joinCode('nope'), null);
  assert.ok(crm.joinMatches(join(), 'A1B2 C3D4 E5F6 0718'));
  assert.ok(crm.joinMatches(join(), 'a1b2-c3d4-e5f6-0718'));
  assert.ok(!crm.joinMatches(join(), 'A1B2 C3D4 E5F6 0719'));
});

test('For you lists decision requests and hand-overs, by kind, sealed only', () => {
  const list = { schema: 'crm.for-you/1', about: 'x', items: [
    { id: 'org-dec00001', sealed_at: '2026-12-01T15:00:00Z', needed_by: '2026-12-05', sealed: 'sealed-code-made-up' },
    { id: 'handover-m330', sealed_at: '2026-12-01T15:31:00Z', needed_by: null, sealed: 'sealed-code-made-up', kind: 'handover' }] };
  assert.deepEqual(crm.checkForYou(list), []);
  assert.match(crm.checkForYou({ ...list, items: [{ ...list.items[1], kind: 'key' }] }).join(), /kind is not decision or handover/);
  assert.match(crm.checkForYou({ ...list, items: [{ ...list.items[1], label: 'x' }] }).join(), /field label is not allowed/);
  // A hand-over's name: the vault's display name for state R, a generic team label only (cl-1.crm.onboarding and
  // cl-1.crm.vault-app, 1 Dec 2026). The file is public, so nothing that looks like an address, link or markup.
  assert.deepEqual(crm.checkForYou({ ...list, items: [{ ...list.items[1], name: 'CRM team' }] }), []);
  assert.match(crm.checkForYou({ ...list, items: [{ ...list.items[0], name: 'CRM team' }] }).join(), /name is only for a hand-over/);
  for (const bad of ['', 'x'.repeat(61), 'pat@example.org', 'https://example.org', '<b>CRM</b>', ' CRM team', 'CRM\nteam'])
    assert.match(crm.checkForYou({ ...list, items: [{ ...list.items[1], name: bad }] }).join(), /name is not plain text/, JSON.stringify(bad));
  assert.match(crm.checkForYou({ ...list, items: [list.items[0], list.items[0]] }).join(), /listed twice/);
});
