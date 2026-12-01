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
