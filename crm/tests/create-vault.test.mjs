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

test('share-from narrowed to the keeper (testing only; on as shipped, org-dec00058): step 2 names who to ask, and seals nothing', () => {
  const v = { id: 'v1', name: 'Our leads' };
  assert.equal(CV.canShare(['keeper']), false); assert.equal(CV.canShare([]), false); assert.equal(CV.canShare(null), false);
  assert.equal(CV.canShare(['keeper', 'known']), true); assert.equal(CV.canShare(['confirm']), true);
  const off = CV.shareScreen({ vault: v, known: [{ label: 'Ana Example' }, { label: 'Bo <b>' }] });
  assert.match(off, /Ask Dinis to share this vault with them:<\/p>\s*<ul class="cv-who"><li>Ana Example<\/li><li>Bo &lt;b&gt;<\/li><\/ul>/);
  assert.doesNotMatch(off, /id="cv-share"|id="cv-file"|QR picture/);
  assert.match(off, /id="cv-skip">Next: where it lives</);
  assert.match(CV.shareScreen({ vault: v }), /Ask Dinis to share this vault with them\. Nobody else has a key in it yet/);
});

test('org-task0088: a vault made here is for people only, its row says who holds it, and no token means a field, not a dead end', () => {
  const files = CV.peopleOnly([{ path: 'manifest.json', text: JSON.stringify({ schema: 'crm.vault/1', name: 'Web Summit follow-ups (made up)' }) }, { path: 'crm/stages.json', text: '{}' }]);
  assert.equal(JSON.parse(files[0].text).confidential, true);
  assert.equal(files[1].text, '{}', 'only the manifest changes');
  assert.equal(CV.holdersLine([]), 'Only you · no agents');
  assert.equal(CV.holdersLine([{ fp: 'sha256:1111222233334444', label: 'Bo' }]), 'You and 1 person · no agents');
  assert.equal(CV.holdersLine([{}, {}]), 'You and 2 people · no agents');
  const noTok = CV.nameScreen({ hasToken: false, loggedIn: true, noToken: 'This browser has no access token yet. It comes with the QR picture you were sent: ask for a new one.' });
  assert.match(noTok, /id="cv-name"/); assert.match(noTok, /id="cv-token" type="password"/); assert.match(noTok, /It comes with the QR picture you were sent/);
  assert.doesNotMatch(CV.nameScreen({ hasToken: true, loggedIn: true, noToken: 'x' }), /cv-token/);
  assert.match(CV.whereScreen({ vault: { id: 'w1', name: 'W', created: true }, where: CV.whereItLives({ id: 'w1', role: 'crm' }) }), /No agent has its key\./);
  assert.doesNotMatch(CV.whereScreen({ vault: { id: 'w1', name: 'W' }, where: CV.whereItLives({ id: 'w1', role: 'crm' }) }), /No agent has its key/);
});

test('org-task0088 (b): Add your first contact, in Next for you\'s place: Add a person first, then Add a company and Import a CSV', () => {
  const c = CV.firstContactCard();
  assert.match(c, /class="next-for-you first-contact"/);
  assert.match(c, /<p class="t">Add your first contact<\/p>/);
  assert.match(c, /<a class="button you-primary" href="#\/contacts\?add=1">Add a person/);
  assert.match(c, /<a class="button" href="#\/board\?add=1">Add a company<\/a>/);
  assert.match(c, /<a class="button" href="#\/import">Import a CSV<\/a>/);
});

test('Add a person in one step: an existing company by name, or a new one made with them; escaped options', async () => {
  const M = await import('../model/crm.mjs');
  const j = JSON.stringify, at = '2026-12-02T12:00:00Z';
  const v = M.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }), 'crm/stages.json': j({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'New' }] }),
    'orgs/o-1.json': j({ schema: 'crm.org/1', id: 'o-1', name: 'Example Bank (made up)', kind: 'prospect' }) });
  let n = 0; const ids = { companyFiles: M.companyFiles, personFile: M.personFile, newId: (p) => `${p}-${++n}`, owner: 'Owner A', at };
  const known = CV.personWithCompany(v, { name: 'Ana Example', email: 'ana@example.com', company: 'example bank (MADE UP)', met: 'Web Summit, day one' }, ids);
  assert.deepEqual(known.map((f) => f.path), ['people/p-1.json']);
  assert.equal(known[0].record.org, 'o-1'); assert.equal(known[0].record.met, 'Web Summit, day one');
  const fresh = CV.personWithCompany(v, { name: 'Bo Example', email: 'bo@example.com', company: 'Example Summit Co (made up)' }, ids);
  assert.deepEqual(fresh.map((f) => f.path.replace(/\d+/g, 'N')), ['orgs/o-N.json', 'crm/leads/o-N.json', 'people/p-N.json']);
  assert.equal(fresh[2].record.org, fresh[0].record.id);
  assert.throws(() => CV.personWithCompany(v, { name: 'Cy', email: 'cy@example.com', company: ' ' }, ids), /type the company/);
  assert.throws(() => CV.personWithCompany(v, { name: 'Cy', email: 'not an email', company: 'Example Bank (made up)' }, ids), /not an email/);
  // No email (7b9de7f): a name, a company and a profile link are enough.
  const noMail = CV.personWithCompany(v, { name: 'Di Example', company: 'Example Bank (made up)', link: 'https://www.example.com/in/di-example' }, ids);
  assert.equal(noMail[0].record.link, 'https://www.example.com/in/di-example'); assert.deepEqual(noMail[0].record.emails, []);
  assert.throws(() => CV.personWithCompany(v, { name: 'Ed', company: 'Example Bank (made up)', link: 'http://example.com' }, ids), /not an https address/);
  assert.doesNotMatch(CV.personForm([]), /id="ap-email" type="email" required/);
  assert.doesNotMatch(CV.personForm(['<img src=x>']), /<img/);
});

test('the token line and Change token: one plain line, a masked field, never the token itself', () => {
  assert.equal(CV.TOKEN_LINE, 'Your access token lets this browser save vaults to the server; it stays on this device.');
  const add = CV.changeTokenSection(false), chg = CV.changeTokenSection(true);
  assert.match(add, /<summary>Add an access token<\/summary>/); assert.match(chg, /<summary>Change token<\/summary>/);
  assert.match(chg, /id="ct-token" type="password"/); assert.doesNotMatch(chg, /value=/);
  assert.match(CV.nameScreen({ hasToken: false, loggedIn: true, noToken: 'x' }), /Your access token lets this browser save vaults to the server/);
});
