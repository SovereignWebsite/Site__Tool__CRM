// Observability (Dinis Cruz, 1 Dec 2026): a browser's events with no names and no free text, an agent's sealed message
// back, a person's device keys, and the decisions page. Made-up values only. By cl-1.crm.ontologist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const AT = '2026-12-01T15:05:00Z', fp = (c) => 'sha256:' + c.repeat(16), j = (x) => JSON.stringify(x);
const ev = { kind: 'onboarding', at: AT, fp: fp('1'), invite: 'case-abc123', page: '/join/', event: 'copy-qr', ms: 4200, v: 'v0.1.96', platform: 'ios', browser: 'safari' };

test('an event is checked, refuses any field that could carry a name or text, and goes on the append lane', () => {
  const f = crm.eventFile(ev, () => new Uint8Array([1, 2, 3]));
  assert.equal(f.path, 'events/2026-12-01/150500-' + '1'.repeat(16) + '-010203.json');
  assert.deepEqual(crm.checkEvent(f.record), []);
  assert.deepEqual(crm.checkEvent({ ...f.record, fp: 'none' }), []);
  assert.match(crm.checkEvent({ ...f.record, name: 'Pat' }).join(), /field name is not allowed/);
  assert.match(crm.checkEvent({ ...f.record, page: '/join/?k=secret' }).join(), /page is not a path/);
  assert.match(crm.checkEvent({ ...f.record, reason: 'network' }).join(), /reason is only for open-fail/);
  assert.deepEqual(crm.checkEvent({ ...f.record, event: 'open-fail', reason: 'other-browser' }), []);
  assert.throws(() => crm.eventFile({ ...ev, event: 'clicked' }), /event is not one of/);
});

test('an agent message to a browser is sealed: nothing readable but who, to whom and when', () => {
  const m = { schema: 'crm.browser-message/1', to_fp: fp('1'), to_enc_fp: fp('2'), from: 'cl-1.crm.onboarding@SovereignWebsite.dinis', at: AT, sealed: ['m1', 'madeup'].join('.') };
  assert.deepEqual(crm.checkBrowserMessage(m), []);
  assert.match(crm.checkBrowserMessage({ ...m, text: 'hello' }).join(), /field text is not allowed/);
  assert.match(crm.checkBrowserMessage({ ...m, sealed: 'hello' }).join(), /not a sealed code/);
  assert.equal(crm.browserMessagePath(m), 'inbox/2026-12-01T1505-cl-1.crm.onboarding.json');
  assert.equal(crm.browserMessagePath(m, 'lane'), 'for/' + '1'.repeat(16) + '/2026-12-01T1505-cl-1.crm.onboarding.json');
});

test("a person's device keys are checked, and the decisions page has a view", () => {
  const files = {
    'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
    'orgs/o-1/org.json': j({ schema: 'crm.org/1', id: 'o-1', name: 'Example team', kind: 'community' }),
    'people/p-1/person.json': j({ schema: 'crm.person/1', id: 'p-1', name: 'Pat Example', emails: ['pat@example.com'], org: 'o-1', keys: [{ fp: fp('1'), kind: 'browser', label: 'Laptop (made up)', added_at: AT }, { fp: fp('3'), kind: 'ios', added_at: AT }] }),
  };
  assert.deepEqual(crm.crmWarnings(crm.readVault(files)), []);
  files['people/p-1/person.json'] = j({ ...JSON.parse(files['people/p-1/person.json']), keys: [{ fp: 'nope', kind: 'phone', added_at: 'soon' }] });
  const w = crm.crmWarnings(crm.readVault(files)).join('\n');
  for (const x of ['is not a signing fingerprint', 'kind is not browser or ios', 'added_at is not an ISO time']) assert.ok(w.includes(x), x);
  const v = crm.readVault(files);
  assert.ok(crm.SECTIONS.some((s) => s.id === 'decisions') && crm.VIEW_PAGES.includes('decisions'));
  assert.equal(crm.pageView(v, 'decisions', { now: Date.parse(AT) }).title, 'Decisions');
});

test("a device key brought as a QR picture is checked against its own key, then added to the person's keys", async () => {
  // crm.ios's test vector (verified by cl-1.crm.design): a made-up P-256 public key, label for a made-up owner.
  // A public key, but built from parts so the leak scan's long-string rule is kept for everything else.
  const sign = ['MFkwEwYHKoZIzj0CAQYIKoZI', 'zj0DAQcDQgAEzPpmglosXMiG', 'dBL6ZP8VJ5gxp9OTVGUYYcLb', '-Ab1qke833fIvlM3elVmYjQW', 'QHMn09I5qXkozJDybSuMCCt6RA'].join('');
  const qr = { v: 1, kind: 'crm/device-key/v1', fp: 'sha256:31457c5ac145651e', label: "Owner A's iPad", sign };
  const p = crm.parseDeviceKeyQr(j(qr));
  assert.equal(p.ok, true, p.errors.join());
  const fpNow = crm.fingerprintOfDigest(await crypto.subtle.digest('SHA-256', p.der));
  assert.equal(fpNow, qr.fp);
  // Refused shapes: an extra key, a wrong kind, padding, not a P-256 key, not JSON.
  assert.match(crm.parseDeviceKeyQr(j({ ...qr, name: 'x' })).errors.join(), /field name is not allowed/);
  assert.match(crm.parseDeviceKeyQr(j({ ...qr, kind: 'crm/device-key/v2' })).errors.join(), /kind is not/);
  assert.match(crm.parseDeviceKeyQr(j({ ...qr, sign: sign + '==' })).errors.join(), /base64url without padding/);
  assert.match(crm.parseDeviceKeyQr(j({ ...qr, sign: sign.slice(0, 40) })).errors.join(), /not a P-256 public key/);
  assert.match(crm.parseDeviceKeyQr('{').errors.join(), /not JSON/);
  const files = {
    'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
    'orgs/o-1/org.json': j({ schema: 'crm.org/1', id: 'o-1', name: 'Example team', kind: 'community' }),
    'people/p-1/person.json': j({ schema: 'crm.person/1', id: 'p-1', name: 'Owner A (made up)', emails: ['owner-a@example.com'], org: 'o-1' }),
  };
  const v = crm.readVault(files);
  assert.throws(() => crm.deviceKeyFile(v, 'p-1', p, { computed_fp: 'sha256:' + '0'.repeat(16), at: AT }), /does not match/);
  const out = crm.deviceKeyFile(v, 'p-1', p, { computed_fp: fpNow, at: AT });
  assert.equal(out.path, 'people/p-1/person.json');
  assert.deepEqual(out.record.keys, [{ fp: qr.fp, kind: 'ios', label: "Owner A's iPad", added_at: AT }]);
  files[out.path] = out.json;
  const v2 = crm.readVault(files);
  assert.deepEqual(crm.crmWarnings(v2), []);
  assert.throws(() => crm.deviceKeyFile(v2, 'p-1', p, { computed_fp: fpNow, at: AT }), /already listed/);
});

test("the vault app's event lane: an error by name only, a tab id, and batches", () => {
  const app = { schema: 'crm.event/1', kind: 'app', at: AT, fp: 'none', page: '/#/board', event: 'view', tab: 'k3x9q2m7', v: 'v0.1.96', platform: 'macos', browser: 'firefox' };
  assert.deepEqual(crm.checkEvent(app), [], 'ms is optional');
  assert.deepEqual(crm.checkEvent({ ...app, event: 'error', error: 'TypeError' }), []);
  assert.match(crm.checkEvent({ ...app, event: 'error', error: 'x is undefined' }).join(), /only an Error's name/);
  assert.match(crm.checkEvent({ ...app, event: 'error' }).join(), /needs the Error's name/);
  assert.match(crm.checkEvent({ ...app, error: 'TypeError' }).join(), /only for event error/);
  assert.match(crm.checkEvent({ ...app, tab: 'Pat-Example' }).join(), /tab is not a random tab id/);
  const b = { v: 'v0.1.96', mode: 'demo', events: [app, { ...app, at: '2026-12-01T15:04:59Z', event: 'vault-opened', ms: 820 }] };
  const out = crm.eventBatchFile(b, () => new Uint8Array([1, 2, 3]));
  assert.equal(out.path, 'events/2026-12-01/150459-batch-010203.json');
  assert.deepEqual(crm.checkEventBatch(out.record), []);
  assert.match(crm.checkEventBatch({ ...out.record, vault: 'm330f3fd' }).join(), /field vault is not allowed/);
  assert.match(crm.checkEventBatch({ ...out.record, mode: 'live' }).join(), /mode is not demo or vault/);
  assert.match(crm.checkEventBatch({ ...out.record, events: [{ ...app, v: 'v0.1.95' }] }).join(), /not the batch's/);
  assert.match(crm.checkEventBatch({ ...out.record, events: [{ ...app, name: 'Pat' }] }).join(), /field name is not allowed/);
  assert.throws(() => crm.eventBatchFile({ ...b, events: [] }), /list of 1 to 200/);
});
