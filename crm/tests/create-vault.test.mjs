// Make a vault, then share it (crm/site/create.mjs, org-task0081): where a vault lives, the shared-with list, the screens'
// words. By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as CV from '../site/create.mjs';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };

test('where a vault lives, from what is true', () => {
  assert.deepEqual(CV.whereItLives({ id: 'a', role: 'crm' }), { tone: 'warn', text: 'Only in this browser. Share it with someone, or it is lost if this browser is cleared.' });
  assert.equal(CV.whereItLives({ id: 'a', role: 'crm' }, [{ fp: 'sha256:1111222233334444', label: 'Dinis' }]).text, "In this browser and Dinis's.");
  assert.equal(CV.whereItLives({ id: 'a', role: 'crm' }, [{ label: 'Ana' }, { label: 'Bo' }, { label: 'Cy' }]).text, "In this browser and Ana, Bo and Cy's.");
  assert.equal(CV.whereItLives({ id: 'a', role: null }).tone, 'ok');
  assert.match(CV.whereItLives({ id: 'a', role: 'crm' }, [], { inKeys: true }).text, /Also in Your keys, for any browser you add\.$/);
  assert.match(CV.whereHtml(CV.whereItLives({ id: 'a', role: 'crm' }), 'a'), /href="#\/create\?share=a">Share it</);
  assert.doesNotMatch(CV.whereHtml(CV.whereItLives({ id: 'a', role: null }), 'a'), /Share it/);
});

test('the shared-with list keeps fingerprints and names once each', () => {
  const s = mem();
  assert.deepEqual(CV.sharedWith(s, 'v1'), []);
  CV.noteShared(s, 'v1', [{ fp: 'sha256:1111222233334444', label: 'Bo' }], '2026-12-01T17:45:00Z');
  CV.noteShared(s, 'v1', [{ fp: 'sha256:1111222233334444', label: 'Bo' }, { fp: 'nope', label: 'X' }]);
  assert.deepEqual(CV.sharedWith(s, 'v1'), [{ fp: 'sha256:1111222233334444', label: 'Bo', at: '2026-12-01T17:45:00Z' }]);
});

test('the three screens: one action each, no token field, the short link on each picture', () => {
  assert.match(CV.nameScreen({ hasToken: true, loggedIn: true }), /<h1>Name your vault<\/h1>[\s\S]*id="cv-make">Make it</);
  assert.doesNotMatch(CV.nameScreen({ hasToken: true, loggedIn: true }), /token|password/i);
  assert.match(CV.nameScreen({ hasToken: false, loggedIn: true, noToken: 'No token here.' }), /No token here\./);
  const v = { id: 'v1', name: 'Our leads' };
  assert.match(CV.shareScreen({ vault: v, known: [{ label: 'Dinis' }], added: [{ label: 'Bo' }], shareFrom: true }), /Share with 2 people/);
  assert.match(CV.shareScreen({ vault: v, codes: [{ label: 'Bo', src: 'data:image/gif;base64,R0lG' }], shareFrom: true }), /<h2>For Bo<\/h2>[\s\S]*Open: https:\/\/crm\.tool\.sovereignweb\.site\/app\/#\/me/);
  assert.match(CV.whereScreen({ vault: v, where: CV.whereItLives({ id: 'v1', role: 'crm' }) }), /<h1>Where it lives<\/h1>[\s\S]*Open Our leads/);
});

test('share-from is off by default: step 2 names who to ask Dinis for, and seals nothing', () => {
  const s = mem(), v = { id: 'v1', name: 'Our leads' };
  assert.equal(CV.shareFromOn(s), false);
  assert.equal(CV.shareFromOn(null), false);
  assert.equal(CV.shareFromOn({ getItem: () => { throw new Error('blocked'); } }), false);
  s.setItem(CV.SHARE_FLAG, '1'); assert.equal(CV.shareFromOn(s), true);
  assert.equal(CV.SHARE_FLAG, 'crm.flag.share-from');
  const off = CV.shareScreen({ vault: v, known: [{ label: 'Ana Example' }, { label: 'Bo <b>' }] });
  assert.match(off, /Ask Dinis to share this vault with them:<\/p>\s*<ul class="cv-who"><li>Ana Example<\/li><li>Bo &lt;b&gt;<\/li><\/ul>/);
  assert.doesNotMatch(off, /id="cv-share"|id="cv-file"|QR picture/);
  assert.match(off, /id="cv-skip">Next: where it lives</);
  assert.match(CV.shareScreen({ vault: v }), /Ask Dinis to share this vault with them\. Nobody else has a key in it yet/);
});
