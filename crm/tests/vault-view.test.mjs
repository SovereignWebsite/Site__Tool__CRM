// F15: the Vault page's markup (crm/site/vault-view.mjs). By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vaultPage } from '../site/vault-view.mjs';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const M = { schema: 'crm.vault/1', name: 'Made <up>', owner: 'Pat Maker', owner_fp: 'sha256:0123456789abcdef', access: 'people', created_at: '2026-12-15T22:00:00Z', created_by: 'CRM tool site', twin: null };

test('the details: name escaped, id, owner and you, made, access, twin, marks, counts, read line; no key anywhere', () => {
  const h = vaultPage({ esc, name: 'Made <up>', vaultId: 'abcd1234', manifest: M, owns: 'owner', counts: { People: 3, Tasks: 2 }, files: 9, readLine: "Opened from this browser's copy, checked against the vault at 00:30 UTC.", canWrite: true, appButton: true,
    holders: { schema: 'crm.holders/1', holders: [{ fp: 'sha256:1111111111111111', kind: 'person', name: 'Bo (made up)', added_at: '2026-12-15T23:00:00Z' }, { fp: 'sha256:2222222222222222', kind: 'agent', name: 'note-taker (made up)' }] } });
  assert.match(h, /<h1>Vault: Made &lt;up&gt;<\/h1>/);
  assert.match(h, /abcd1234/);
  assert.match(h, /Pat Maker <span class="small muted">\(you are its owner\)/);
  assert.match(h, /People only, no agents/);
  assert.match(h, /<dt>Mail twin<\/dt><dd>None/);
  assert.match(h, /You can write to it from this browser/);
  assert.match(h, /<dt>People<\/dt><dd>3<\/dd><dt>Tasks<\/dt><dd>2<\/dd><dt>Files read<\/dt><dd>9<\/dd>/);
  assert.match(h, /Bo \(made up\) <span class="small muted">person, since 2026-12-15T23:00:00Z/);
  assert.match(h, /note-taker \(made up\) <span class="small muted">agent/);
  assert.match(h, /Opened from this browser&#39;s copy/);
  assert.match(h, /id="vp-app"/); assert.match(h, /id="vp-reread"/);
  assert.doesNotMatch(h, /sgit_|sha256:/, 'no key and no fingerprint on the page');
});

test('no holders file, a read-only vault, warnings, and the demo', () => {
  const h = vaultPage({ esc, name: 'X', vaultId: 'x', manifest: { ...M, confidential: true, synthetic: true, access: undefined }, warnings: ['a <b>warning</b>'] });
  assert.match(h, /keeps no list of who it was shared with/);
  assert.match(h, /Read only from this browser/);
  assert.match(h, /confidential \(asks for the passkey every time\), synthetic \(made up\)/);
  assert.match(h, /Not said/);
  assert.match(h, /a &lt;b&gt;warning&lt;\/b&gt;/);
  assert.doesNotMatch(h, /id="vp-app"/);
  const d = vaultPage({ esc, demo: true, counts: { People: 5 }, files: 3 });
  assert.match(d, /Vault: Demo CRM/); assert.match(d, /made-up vault/); assert.doesNotMatch(d, /vp-reread/);
});
