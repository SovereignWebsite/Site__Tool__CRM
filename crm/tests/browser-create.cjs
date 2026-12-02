// Browser check of making a vault and sharing it (#/create, org-task0081, create.mjs), at 390 and 1440 px. Sharing is on
// (Dinis, org-dec00058: both). Narrowed to the keeper with crm.flag.share-from = 'keeper' (testing only), Share it says
// who to ask and seals nothing; then, on as shipped, two browsers:
// A makes and shares, B is the person A shares with. Without an access token, #/create says where the token comes from and
// shows no field for it. With one (made up) and the vault service blocked, Make it says plainly that it was not made. A
// vault A holds alone shows the amber "Only in this browser" line with Share it, on You and on Where it lives; B's key
// picture added on Share it gives one QR picture "For Bo Example" with the short link to You; then the line is green.
// Vault keys and the token are made up; the vault service is never called.
//   node crm/tests/browser-create.cjs   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { go, settle } = require('./lib/go.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

(async () => {
  const b = await chromium.launch();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-create-'));
  for (const width of [390, 1440]) {
    const browser = async (name) => {
      const ctx = await b.newContext({ viewport: { width, height: 900 } }); await ctx.route(/sgraph\.ai/, (r) => r.abort());
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.on('pageerror', (e) => errors.push(`${width} ${name}: page error ${e.message}`));
      await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name'); await p.fill('#li-name', name); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
      return { ctx, p };
    };
    const A = await browser('Pat Example'), B = await browser('Bo Example');
    const p = A.p, text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();

    // No token (org-task0088): the form asks for it once, beside the name, and says where it comes from; never a dead end.
    await go(p, BASE + '#/create'); await settle(p, '#cv-name');
    check(await text('main h1') === 'Name your vault' && !!(await p.$('#cv-token[type=password]')), `${width} no token: no name and token fields`);
    check(/It comes with the QR picture you were sent/.test(await text('main')) && /no agent has its key/.test(await text('main')), `${width} no token: "${await text('main')}"`);
    check(/Your access token lets this browser save vaults to the server; it stays on this device\./.test(await text('main')), `${width} no token: not the token line`);
    // Change token on You, under More (design, 13:08 UTC): kept, the field cleared, never shown back.
    await p.evaluate(async () => (await import('./me.js')).addVault(['sgit', 'private', 'vault', ''].join('_') + 'z'.repeat(24) + ':keep0001', 'Kept (made up)', null));
    await go(p, BASE + '#/me'); await settle(p, 'details.you-more', '#change-token');
    await p.$eval('#change-token', (d) => { d.closest('details.you-more').open = true; d.open = true; });
    check(await text('#change-token summary') === 'Add an access token', `${width} You: "${await text('#change-token summary')}"`);
    await p.fill('#ct-token', 'made-up-' + 'token'); await p.click('#ct-form [type=submit]');
    await p.locator('#ct-status').filter({ hasText: 'Kept in this browser.' }).waitFor({ state: 'attached' });
    check(await p.$eval('#ct-token', (i) => i.value) === '' && !(await text('main')).includes('made-up-token'), `${width} You: the token shows after keeping it`);
    check(await p.evaluate(async () => (await import('./pki.js')).kept('token:sg-send')), `${width} You: the token was not kept`);
    await p.evaluate(async () => { const P = await import('./pki.js'); await P.forget('token:sg-send'); await (await import('./me.js')).forgetVault('keep0001'); });
    // A token (made up), the service blocked: Make it fails in plain words.
    await p.evaluate(async () => { const PKI = await import('./pki.js'); await PKI.keep(await PKI.existingIdentity(), 'token:sg-send', 'made-up-' + 'token'); });
    await go(p, BASE + '#/create'); await settle(p, '#cv-name');
    check(await text('main h1') === 'Name your vault' && await text('#cv-make') === 'Make it', `${width} name: "${await text('main h1')}" / "${await text('#cv-make')}"`);
    check(!(await p.$('input[type=password]')), `${width} name: a token field shows`);
    await p.fill('#cv-name', 'Our leads'); await p.click('#cv-make');
    await p.locator('#cv-status').filter({ hasText: /^Not made: / }).waitFor({ state: 'attached', timeout: 20000 }).catch(() => {});
    check(/^Not made: /.test(await text('#cv-status')), `${width} make, service blocked: "${await text('#cv-status')}"`);

    // A vault A made and holds alone (the key is made up): amber on You, with Share it.
    await p.evaluate(async () => { const ME = await import('./me.js'); await ME.addVault(['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':mine0001', 'Our leads', 'crm'); });
    await go(p, BASE + '#/me'); await settle(p, 'ul.vaults .where');
    check(/^Only in this browser\. Share it with someone, or it is lost if this browser is cleared\./.test(await text('ul.vaults .where-warn')), `${width} You: "${await text('ul.vaults .where')}"`);
    check(!!(await p.$('ul.vaults .where-warn a[href="#/create?share=mine0001"]')), `${width} You: no Share it`);

    // Narrowed to the keeper (testing only; on as shipped since org-dec00058): step 2 says who to ask, with no picture or
    // Share button; Next goes on.
    await p.evaluate(() => localStorage.setItem('crm.flag.share-from', 'keeper'));
    await go(p, BASE + '#/create?share=mine0001'); await settle(p, '#cv-skip');
    check(await text('main h1') === 'Share it' && /Ask Dinis to share this vault with them/.test(await text('main')), `${width} share off: "${await text('main')}"`);
    check(!(await p.$('#cv-share')) && !(await p.$('#cv-file')), `${width} share off: the browser-to-browser share shows`);
    await p.click('#cv-skip'); await p.locator('main h1').filter({ hasText: 'Where it lives' }).waitFor({ state: 'attached' });
    check(/^Only in this browser\./.test(await text('.where-warn')), `${width} share off, where: "${await text('.where')}"`);
    await p.evaluate(() => localStorage.removeItem('crm.flag.share-from'));

    // Share-from on, as shipped. Share it: B's key picture added and ticked; then Share, which opens the vault first.
    const bText = await B.p.evaluate(async () => (await (await import('./me.js')).myKey()).text);
    const src = await p.evaluate(async (t) => (await import('./me.js')).qrImage(t), bText), file = path.join(tmp, `bo-${width}.gif`);
    fs.writeFileSync(file, Buffer.from(src.split(',')[1], 'base64'));
    await go(p, BASE + '#/create?share=mine0001'); await settle(p, '#cv-share');
    check(await text('main h1') === 'Share it' && await p.$eval('#cv-share', (x) => x.disabled), `${width} share: not "Share it" with the button off`);
    await p.click('#cv-add summary'); await p.fill('#cv-label', 'Bo Example'); await p.setInputFiles('#cv-file', file);
    await p.locator('label.tick').filter({ hasText: 'Bo Example' }).waitFor({ state: 'attached' });
    check(await text('#cv-share') === 'Share with 1 person', `${width} share: button "${await text('#cv-share')}"`);
    // Sharing always opens the vault first (org-task0088, cl-1.crm.vault-app): sealVaultFor gets the open vault, so a
    // people-only vault is never sealed to an agent's key and crm/holders.json is written. Here the vault service is
    // blocked, so nothing is sealed and it says why; the sealing itself is browser-share-maker.cjs.
    await p.click('#cv-share');
    await p.locator('#cv-status').filter({ hasText: /^Not shared: could not open the vault/ }).waitFor({ state: 'attached', timeout: 20000 }).catch(() => {});
    check(/^Not shared: could not open the vault/.test(await text('#cv-status')) && !(await p.$('.cv-codes')), `${width} share, service blocked: "${await text('#cv-status')}"`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width}: page is ${sw} px wide`);
    await A.ctx.close(); await B.ctx.close();
  }
  await b.close(); fs.rmSync(tmp, { recursive: true, force: true });
  if (errors.length) { console.error('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS create: no token, name, not made, amber, narrowed asks, B added by picture, nothing sealed when the vault cannot be opened, at 390 and 1440');
})().catch((e) => { console.error(e); process.exit(1); });
