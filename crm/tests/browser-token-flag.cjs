// Browser check of the token-from-hand-over flag (org-dec00045/46; Dinis Cruz, about 16:57 UTC 1 Dec 2026: the access token
// "you should had received already from the other QR code"). OFF (the default until Dinis says yes): the open page keeps its
// token fields. ON (localStorage crm.flag.token-from-handover = '1', for testing): no token field on the open page or in
// Set up your vault; with no token kept, Create and Set up say to ask for a new QR picture; with one kept (as a hand-over
// brings it), Set up goes on without asking. The vault service is blocked: nothing is made. The token is made up.
//   node crm/tests/browser-token-flag.cjs   (built site at http://localhost:8765, or CRM_BASE)
// Also checks the create form's handler runs: the heading above it had the same id (#create), so it never did.
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const NO_TOKEN = 'This browser has no access token yet. It comes with the QR picture you were sent: ask for a new one.';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
(async () => {
  const b = await chromium.launch();
  const page = async (flag) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
    if (flag) await ctx.addInitScript(() => { try { localStorage.setItem('crm.flag.token-from-handover', '1'); } catch {} });
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(`${flag ? 'on' : 'off'}: page error ${e.message}`)); return p;
  };
  const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  // OFF
  const off = await page(false);
  await go(off, BASE + '#/open'); await settle(off, '#open', '#create');
  check(!!(await off.$('#k-token')) && !!(await off.$('#c-token')), 'off: the token fields should still be there');
  // the create form's own handler runs (the heading once shared its id, so the form posted natively and nothing was made)
  await off.fill('#c-owner', 'Pat Example'); await off.fill('#c-token', 'made-up-' + 'token'); await off.click('#create [type=submit]');
  await off.waitForFunction(() => /^Not made: /.test(document.querySelector('#c-status')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
  check(/^Not made: /.test(await text(off, '#c-status')), `off, create with the service blocked: "${await text(off, '#c-status')}"`);
  // ON: the open page
  const on = await page(true);
  await go(on, BASE + '#/open'); await settle(on, '#open', '#create');
  check(!(await on.$('#k-token')) && !(await on.$('#c-token')), 'on: a token field on the open page');
  await on.fill('#c-owner', 'Pat Example'); await on.click('#create [type=submit]');
  await on.waitForFunction((t) => (document.querySelector('#c-status')?.textContent || '') === t, NO_TOKEN, { timeout: 10000 }).catch(() => {});
  check(await text(on, '#c-status') === NO_TOKEN, `on, create with no token: "${await text(on, '#c-status')}"`);
  // ON: Set up your vault, a member with a vault and no token
  await go(on, BASE + '#/me'); await on.waitForSelector('#li-name'); await on.fill('#li-name', 'Pat Example'); await on.click('#login [type=submit]'); await on.waitForSelector('img.qr', { timeout: 30000 });
  await on.evaluate(async () => (await import('./me.js')).addVault(['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':team0001', 'Team', null));
  await go(on, BASE + '#/me'); await settle(on, '#pv-fold', '#pv-setup');
  await on.evaluate(() => { const m = document.querySelector('details.you-more'); if (m) m.open = true; }); /* You keeps these under More once a vault is held (org-task0080) */ await on.click('#pv-fold > summary'); await on.click('#pv-setup [type=submit]');
  await on.waitForFunction((t) => (document.querySelector('#pv-status')?.textContent || '') === t, NO_TOKEN, { timeout: 10000 }).catch(() => {});
  check(await text(on, '#pv-status') === NO_TOKEN && !(await on.$('#pv-token')), `on, set up with no token: "${await text(on, '#pv-status')}", field: ${!!(await on.$('#pv-token'))}`);
  // ON: a token kept, as a hand-over brings it: Set up goes on, still no field (the blocked service then says Not set up)
  await on.evaluate(async () => { const P = await import('./pki.js'); await P.keep(await P.existingIdentity(), 'token:sg-send', 'made-up-' + 'token'); });
  await go(on, BASE + '#/me'); await settle(on, '#pv-fold', '#pv-setup');
  await on.evaluate(() => { const m = document.querySelector('details.you-more'); if (m) m.open = true; }); /* You keeps these under More once a vault is held (org-task0080) */ await on.click('#pv-fold > summary'); await on.click('#pv-setup [type=submit]');
  await on.waitForFunction(() => /^Not set up: /.test(document.querySelector('#pv-status')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
  check(/^Not set up: /.test(await text(on, '#pv-status')) && !(await on.$('#pv-token')), `on, set up with a kept token: "${await text(on, '#pv-status')}"`);
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: token flag: off keeps the fields; on, no token field anywhere, no token kept says ask for a new QR picture, a kept token is used');
  process.exit(errors.length ? 1 : 0);
})();
