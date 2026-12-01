// Your devices (crm/site/devices.mjs, org-task0066): reading a device-key picture's text, checking its key against its
// code, and the person's file. Made-up keys and people only. By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createHash, webcrypto } from 'node:crypto';
import * as crm from '../model/crm.mjs';
import * as DV from '../site/devices.mjs';

const AT = '2026-12-01T17:30:00Z', j = (x) => JSON.stringify(x);
const files = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'orgs/o-0a0b0c0d/org.json': j({ schema: 'crm.org/1', id: 'o-0a0b0c0d', name: 'Example Ltd', domain: 'example.com', kind: 'prospect', added_by: 'Owner A', added_at: AT }),
  'people/p-ada/person.json': j({ schema: 'crm.person/1', id: 'p-ada', name: 'Ada Example', emails: ['ada@example.com'], org: 'o-0a0b0c0d', type: 'team', keys: [{ fp: 'sha256:1111222233334444', kind: 'browser', label: 'Chrome' }], added_by: 'Owner A', added_at: AT }),
});
const key = (label, wrong = false) => {
  const der = generateKeyPairSync('ec', { namedCurve: 'P-256' }).publicKey.export({ type: 'spki', format: 'der' });
  const fp = 'sha256:' + createHash('sha256').update(der).digest('hex').slice(0, 16);
  return { fp, text: j({ v: 1, kind: 'crm/device-key/v1', fp: wrong ? 'sha256:0123456789abcdef' : fp, label, sign: der.toString('base64url') }) };
};

test('a device key picture is read, checked against its code, and added once', async () => {
  const f = files(); let v = crm.readVault(f);
  assert.deepEqual(await DV.readDeviceKey('{"a":1}', webcrypto.subtle).then((r) => [r.ok, r.why]), [false, 'That is not a device key picture from the CRM app.']);
  assert.match((await DV.readDeviceKey(key('X', true).text, webcrypto.subtle)).why, /does not match its code: not added/);
  const k = key("Ada's iPhone"), r = await DV.readDeviceKey(k.text, webcrypto.subtle);
  assert.equal(r.ok, true); assert.equal(r.computed_fp, k.fp);
  const out = DV.addDeviceFiles(v, 'p-ada', r, AT);
  assert.equal(out[0].path, 'people/p-ada/person.json');
  assert.deepEqual(out[0].record.keys.at(-1), { fp: k.fp, kind: 'ios', label: "Ada's iPhone", added_at: AT });
  assert.match(DV.addDeviceSummary(r), new RegExp(`Ada&#39;s iPhone</strong>, key <span class="mono">${crm.joinCode(k.fp)}`));
  f[out[0].path] = out[0].text; v = crm.readVault(f);
  assert.throws(() => DV.addDeviceFiles(v, 'p-ada', r, AT), /already on your list/);
});

test('the list marks this browser and names an iPhone; nothing for no person', () => {
  const p = { keys: [{ fp: 'sha256:1111222233334444', kind: 'browser', label: 'Chrome' }, { fp: 'sha256:aaaabbbbccccdddd', kind: 'ios', label: 'Work phone' }] };
  const html = DV.devicesSection(p, 'sha256:1111222233334444');
  assert.match(html, /<strong>This browser<\/strong> <span class="small muted mono">1111 2222 3333 4444/);
  assert.match(html, /iPhone: Work phone <span class="small muted mono">AAAA BBBB CCCC DDDD/);
  assert.equal(DV.devicesSection(null), '');
});
