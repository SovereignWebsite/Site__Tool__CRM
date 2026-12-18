// Browser check of V1 (Dinis, 16 Dec 2026: "the ability to ... open the vault in the UI. I want to see the Black Hat
// vault"): the header's vault button opens a menu of the vaults this browser keeps; one press opens another. Two made-up
// vaults on the stand-in vault service (lib/fake-vault-service.cjs), at 390 and 1440: the menu names both, marks the open
// one, opens the other in one press (the header then names it), closes on Escape, links to You; no key or id in the page;
// axe on the menu; no sideways scroll.
//   node crm/tests/browser-vault-menu.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.dev@dinis gen 1, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const { fakeVaultService } = require('./lib/fake-vault-service.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const TOKEN = 'made-up-token-of-pat';
function setup() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); localStorage.setItem('crm.name', 'Pat Maker'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } });
}

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const service = fakeVaultService({ tokens: [TOKEN] });
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(setup); await service.attach(ctx);
    const P = await ctx.newPage(); P.setDefaultTimeout(20000);
    P.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    await go(P, BASE + '#/me'); await P.waitForSelector('#li-name'); await P.fill('#li-name', 'Pat Maker'); await P.click('#login [type=submit]'); await P.waitForSelector('img.qr', { timeout: 30000 });
    const made = await P.evaluate(async ({ token }) => {
      const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js'), K = await import('./pki.js');
      const fp = (await K.existingIdentity()).bundle.signing_fingerprint, at = '2026-12-16T02:00:00Z', out = [];
      for (const name of ['Week one (made up)', 'Conference contacts (made up)']) {
        const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at, name, owner_fp: fp, access: 'people' }), { name });
        await ME.addVault(key, name, 'crm', { created: true });
        out.push({ vid: key.split(':').pop(), secret: key.split(':')[0].slice(-16) });
      }
      return out;
    }, { token: TOKEN });
    await go(P, BASE + '#/me'); await settle(P, `[data-openv="${made[0].vid}"]`);
    await P.click(`[data-openv="${made[0].vid}"]`); await P.locator('main h1', { hasText: 'Welcome' }).waitFor({ timeout: 30000 });
    check(/Week one/.test(await P.textContent('#mode')), `${width}: the header names the open vault`);

    await P.click('#mode'); await P.waitForSelector('#vault-menu .vault-list');
    check((await P.getAttribute('#mode', 'aria-expanded')) === 'true', `${width}: the button says the menu is open`);
    const txt = await P.textContent('#vault-menu');
    check(/Week one \(made up\) \(open now\)/.test(txt) && /Open Conference contacts \(made up\)/.test(txt), `${width}: the menu names both vaults and marks the open one (${txt})`);
    check(await P.locator('#vault-menu a[href="#/me"]').count() === 1, `${width}: the menu links to You`);
    const html = await P.content();
    check(!made.some((m) => html.includes(m.secret)), `${width}: no vault key in the page`);
    const ax = (await new AxeBuilder({ page: P }).include('#vault-menu').include('header.bar').analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
    check(!ax.length, `${width}: axe finds nothing in the header and menu (${ax.join(', ')})`);
    const wide = await P.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, `${width}: the open menu does not make the page scroll sideways (${wide} px over)`);
    await P.keyboard.press('Escape');
    check(await P.locator('#vault-menu').count() === 0 && (await P.getAttribute('#mode', 'aria-expanded')) === 'false', `${width}: Escape closes it`);

    await P.click('#mode'); await P.click(`[data-menuv="${made[1].vid}"]`);
    await P.locator('#mode', { hasText: 'Conference contacts' }).waitFor({ timeout: 30000 });
    // The name can change before the menu is taken away (both happen as the vault opens): wait for both, not one (flaked once, 18 Dec).
    await P.locator('#vault-menu').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
    check(/Conference contacts/.test(await P.textContent('#mode')) && await P.locator('#vault-menu').count() === 0, `${width}: one press opened the other vault and closed the menu`);
    await P.click('#mode'); await P.waitForSelector('#vault-menu .vault-list');
    check(/Conference contacts \(made up\) \(open now\)/.test(await P.textContent('#vault-menu')), `${width}: the menu now marks the other one`);
    await P.click('main'); check(await P.locator('#vault-menu').count() === 0, `${width}: a press outside closes it`);
    await ctx.close();
  }
  // The demo: the menu says none are kept yet and links to You.
  const ctx = await b.newContext(); const P = await ctx.newPage();
  await go(P, BASE + '#/today'); await settle(P, 'main h1'); await P.click('#mode'); await P.waitForSelector('#vault-menu');
  await P.waitForFunction(() => /None yet|keeps/.test(document.querySelector('#vault-menu')?.textContent || ''));
  check(await P.locator('#vault-menu a[href="#/me"]').count() === 1, 'demo: the menu links to You');
  await ctx.close(); await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-vault-menu (both vaults named, open one marked, one press opens the other, Escape and outside close, You link, no key, axe, no sideways scroll, demo)');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message.replace(/sgit_\w+_[0-9a-z]{16,}/g, '[MASKED]')); process.exit(1); });
