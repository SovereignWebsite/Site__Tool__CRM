// Browser check of P2b, the feedback box in "About this page" (crm/site/page-feedback.mjs), under crm.security's Q1 to
// Q3, F-1 and B-1 to B-5 (Site__Agent__Security 47423cf, 5f1ab67). Made-up vaults on the stand-in vault service
// (lib/fake-vault-service.cjs). The vault library takes a vault's id from its key, so the one config module
// (feedback-vault.mjs) is answered here with page.route() and the test vault's id; the shipped module is unchanged
// (page-feedback.test.mjs checks the built one holds the reviewed id).
//   1. no feedback vault key here: no box, the reason, the Feedback drawer offered;
//   2. the key, but another key owns the vault: no box;
//   3. the key and the owner, with a token: one press writes one signed file at crm/feedback/board/<id>.json in the
//      feedback vault only (none in the vault open on the page), read back; the record has the listed fields, by "the
//      owner", no route; its signature checks with this browser's key; a second press on Send writes nothing more;
//   4. on #/person/<slug> the record says page "person" and carries nothing of the address.
//   node crm/tests/browser-page-feedback.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.dev@dinis gen 3, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { settle, waitFor } = require('./lib/go.cjs');
const { fakeVaultService } = require('./lib/fake-vault-service.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const TOKEN = 'made-up-token-of-pat';
const FIELDS = ['schema', 'id', 'page', 'text', 'by', 'at', 'site_version', 'signer', 'sig'];
function setup() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } });
}
const make = (P, name, ownerFp) => P.evaluate(async ({ token, name, ownerFp }) => {
  const V = await import('./vault.js'), M = await import('./crm.mjs');
  const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at: '2026-12-16T00:00:00Z', name, owner_fp: ownerFp }), { name });
  return { key, vid: key.split(':').pop() };
}, { token: TOKEN, name, ownerFp });
const filesOf = (P, key) => P.evaluate(async (key) => { const V = await import('./vault.js'); return V.readAll(await V.openVault(key)); }, key);

// One browser (its own key, logged in, a token kept). FB.id is what the stand-in config module answers; set it, then load.
async function context(b, service) {
  const ctx = await b.newContext({ viewport: { width: 1200, height: 900 } }), FB = { id: 'nokey000' };
  await ctx.addInitScript(setup); await service.attach(ctx);
  // Q1 test stand-in: the config module only; everything else is the built site as shipped.
  await ctx.route(/\/feedback-vault\.mjs(\?.*)?$/, (r) => r.fulfill({ status: 200, headers: { 'content-type': 'text/javascript' }, body: `export const FEEDBACK_VAULT_ID = ${JSON.stringify(FB.id)};\n` }));
  const P = await ctx.newPage(); P.setDefaultTimeout(20000);
  P.on('pageerror', (e) => errors.push(`page error ${e.message}`));
  await P.goto(BASE + '#/today'); await settle(P, 'main h1');
  const fp = await P.evaluate(async () => { const ME = await import('./me.js'); await ME.logIn('Made-up Owner'); return (await ME.mySigner()).fp; });
  await P.evaluate(async (t) => { const PKI = await import('./pki.js'); await PKI.keep(await PKI.existingIdentity(), 'token:sg-send', t); }, TOKEN);
  return { ctx, P, fp, FB };
}
const hold = (P, v, name) => P.evaluate(async ({ key, name }) => (await import('./me.js')).addVault(key, name, 'crm'), { key: v.key, name });
async function aboutCheck(P, hash) {
  await P.goto(BASE + 'index.html?x=' + Date.now() + hash); await settle(P, 'main h1');
  await P.click('#about-toggle'); await P.waitForSelector('#pf-check');
  await P.click('#pf-check');
  await P.waitForSelector('#pf-why, #pf-form', { timeout: 30000 });
}
async function send(P, text, { twice = false } = {}) {
  await P.fill('#pf-text', text); await P.click('#pf-form button[type=submit]');
  await P.waitForSelector('#pf-send', { timeout: 20000 });
  check(/sent as you wrote it/.test(await P.textContent('#pf-confirm')) && (await P.textContent('#pf-confirm pre')) === text, 'the confirm step does not show the words whole');
  if (twice) await P.dblclick('#pf-send'); else await P.click('#pf-send');
  await waitFor(P, () => /^(Sent at|Not sent)/.test(document.querySelector('#pf-status')?.textContent || ''), null, { timeout: 30000 });
  return P.textContent('#pf-status');
}
const feedbackFiles = (files, page) => Object.keys(files).filter((p) => p.startsWith(`crm/feedback/${page}/`));

(async () => {
  const b = await chromium.launch();
  const service = fakeVaultService({ tokens: [TOKEN] });

  // 1. No key for the feedback vault here: no box, the reason, the Feedback drawer.
  {
    const { ctx, P } = await context(b, service);
    await aboutCheck(P, '#/board');
    check(/does not keep the feedback vault's key/.test(await P.textContent('#pf-why')), 'without the key the reason is not said');
    check(!(await P.$('#pf-form')), 'without the key the box is offered');
    check(!!(await P.$('#about [data-fb-open]')), 'the Feedback drawer is not offered');
    await ctx.close();
  }
  // 2. The key, but another key owns the vault: no box.
  {
    const { ctx, P, FB } = await context(b, service);
    const v = await make(P, 'Owned elsewhere (made up)', 'sha256:00000000000000aa'); await hold(P, v, 'Owned elsewhere (made up)'); FB.id = v.vid;
    await aboutCheck(P, '#/board');
    check(/not the feedback vault's owner/.test((await P.$('#pf-why')) ? await P.textContent('#pf-why') : ''), 'a browser that is not the owner is offered the box');
    await ctx.close();
  }
  // 3 and 4. Key, owner and token: one signed file per press, in the feedback vault only.
  {
    const { ctx, P, fp, FB } = await context(b, service);
    const fb = await make(P, 'Feedback (made up)', fp), open = await make(P, 'Open here (made up)', fp);
    await hold(P, fb, 'Feedback (made up)'); await hold(P, open, 'Open here (made up)'); FB.id = fb.vid;
    // The vault open on the page is the other one.
    await P.evaluate((vid) => localStorage.setItem('crm.last', vid), open.vid);
    const openBefore = service.fileCount(open.vid);
    await aboutCheck(P, '#/board');
    check(!!(await P.$('#pf-form')), `the owner with key and token is not offered the box: ${(await P.$('#pf-why')) ? await P.textContent('#pf-why') : ''}`);
    const words = 'The board should say who waits.\nSecond line, kept.';
    const said = await send(P, words, { twice: true });
    check(/^Sent at \d\d:\d\d UTC and read back/.test(said), `the send says: ${said}`);
    let files = await filesOf(P, fb.key), got = feedbackFiles(files, 'board');
    check(got.length === 1, `one press wrote ${got.length} files: ${got.join(', ')}`);
    check(got.every((p) => /^crm\/feedback\/board\/\d{4}-\d{2}-\d{2}-[0-9a-f]{12}\.json$/.test(p)), `the path is ${got.join(', ')}`);
    const rec = got[0] ? JSON.parse(files[got[0]]) : {};
    check(JSON.stringify(Object.keys(rec)) === JSON.stringify(FIELDS), `the record's fields are ${Object.keys(rec).join(', ')}`);
    check(rec.by === 'the owner' && rec.page === 'board' && rec.text === words && rec.signer === fp && rec.schema === 'crm.page-feedback/1', `the record is ${JSON.stringify(rec).slice(0, 300)}`);
    const ok = await P.evaluate(async (rec) => { const ME = await import('./me.js'); return ME.verifyRecord(rec, (await ME.mySigner()).sign); }, rec);
    check(ok === true, 'the signature does not check with this browser\'s key');
    check(service.fileCount(open.vid) === openBefore, 'something was written to the vault open on the page');
    check(!Object.keys(await filesOf(P, open.key)).some((p) => p.startsWith('crm/feedback')), 'the open vault has a feedback file');
    // 4. On a person's page: page "person", nothing of the address.
    await aboutCheck(P, '#/person/made-up-slug-p9');
    const said2 = await send(P, 'This page should show their notes first.');
    check(/^Sent at/.test(said2), `the person send says: ${said2}`);
    files = await filesOf(P, fb.key); got = feedbackFiles(files, 'person');
    check(got.length === 1, `person: ${got.length} files`);
    check(got[0] && !/made-up-slug-p9/.test(got[0] + files[got[0]]) && JSON.parse(files[got[0]]).page === 'person', 'the person\'s id reached the record or its path');
    await ctx.close();
  }

  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-page-feedback (no key or not the owner: no box, the reason, Feedback offered; owner with key and token: one signed file per press at crm/feedback/<page>/<id>.json in the feedback vault only, read back, listed fields, no route, signature checks; a person page sends page "person" only)');
  process.exit(errors.length ? 1 : 0);
})();
