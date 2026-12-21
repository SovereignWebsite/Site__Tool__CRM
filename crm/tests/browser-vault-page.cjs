// Browser check of F15 (Dinis, 15 Dec 2026, pointing at the More menu: "can you add a vault option there? Because I want to
// see the details of the vault."). The demo's Vault page says it is made up; a made-up vault on the stand-in vault service
// (lib/fake-vault-service.cjs), opened from You: More has "Vault"; #/vault shows its name, id, owner (you), who may hold its
// key, what is in it; the vault key is nowhere in the page; "Open in the vault app" there uses F6's button (key only after
// '#', new tab, noopener); "Read again from the vault" reads it again; axe finds nothing in #main. At 390 and 1440.
//   node crm/tests/browser-vault-page.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle, waitFor } = require('./lib/go.cjs');
const { fakeVaultService } = require('./lib/fake-vault-service.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const TOKEN = 'made-up-token-of-pat';
function setup() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); localStorage.setItem('crm.name', 'Pat Maker'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } });
  window.__opened = []; window.open = (url, target, features) => { window.__opened.push({ url: String(url), target, features }); return null; };
}

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const service = fakeVaultService({ tokens: [TOKEN] });
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(setup); await service.attach(ctx);
    const P = await ctx.newPage(); P.setDefaultTimeout(20000);
    P.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    await go(P, BASE + '#/vault'); await settle(P, 'main h1');
    check(/Vault: Demo CRM/.test(await P.textContent('main h1')) && /made-up vault/.test(await P.textContent('#main')), `${width}: the demo's Vault page says it is made up`);

    await go(P, BASE + '#/me'); await P.waitForSelector('#li-name'); await P.fill('#li-name', 'Pat Maker'); await P.click('#login [type=submit]'); await P.waitForSelector('img.qr', { timeout: 30000 });
    const made = await P.evaluate(async ({ token }) => {
      const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js'), K = await import('./pki.js');
      const fp = (await K.existingIdentity()).bundle.signing_fingerprint, at = '2026-12-15T22:00:00Z';
      const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at, name: 'Vault page (made up)', owner_fp: fp, access: 'people' }), { name: 'Vault page (made up)' });
      await ME.addVault(key, 'Vault page (made up)', 'crm', { created: true });
      return { vid: key.split(':').pop(), secret: key.split(':')[0].slice(-16) };
    }, { token: TOKEN });
    await go(P, BASE + '#/me'); await settle(P, `[data-openv="${made.vid}"]`);
    await P.click(`[data-openv="${made.vid}"]`); await P.locator('main h1', { hasText: 'Welcome' }).waitFor({ timeout: 30000 });

    const menu = await P.$$eval('header.bar nav a', (as) => as.map((a) => [a.textContent.trim(), a.getAttribute('href')]));
    check(menu.some(([t, h]) => t === 'Vault' && h === '#/vault'), `${width}: More has Vault (${menu.map((x) => x[0]).join(', ')})`);
    await go(P, BASE + '#/vault'); await settle(P, '#vp-what');
    const main = await P.textContent('#main');
    check(/Vault: Vault page \(made up\)/.test(await P.textContent('main h1')), `${width}: the heading names the vault`);
    check(main.includes(made.vid) && /Pat Maker\s*\(you are its owner\)/.test(main) && /People only, no agents/.test(main) && /Files read/.test(main), `${width}: id, owner (you), who may hold its key, what is in it`);
    check(!(await P.content()).includes(made.secret), `${width}: the vault key is nowhere in the page`);
    const ax = (await new AxeBuilder({ page: P }).include('#main').analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
    check(!ax.length, `${width}: axe finds nothing in #main (${ax.join(', ')})`);
    const wide = await P.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, `${width}: the page does not scroll sideways (${wide} px over)`);

    check(/enter your SG\/Send access token in its access key banner/.test((await P.textContent('#vp-share').catch(() => '')) || ''), 'F6: the Vault page says how to share from the vault app');
    await P.click('#vp-app'); await waitFor(P, () => window.__opened.length > 0, undefined, { timeout: 10000 }).catch(() => {});
    const o = (await P.evaluate(() => window.__opened))[0] || {};
    const u = (() => { try { return new URL(o.url); } catch { return null; } })();
    check(!!u && u.origin === 'https://dev.vault.sgraph.ai' && !u.search && u.hash.endsWith(':' + made.vid) && o.target === '_blank' && /noopener/.test(o.features || ''), `${width}: Open in the vault app goes the F6 way (${o.url ? o.url.split('#')[0] : 'nothing'})`);

    await P.click('#vp-reread');
    await waitFor(P, () => /Read in this browser/.test(document.querySelector('#foot-vault')?.textContent || ''), undefined, { timeout: 30000 }).catch(() => {});
    check(/Vault: Vault page \(made up\)/.test(await P.textContent('main h1')), `${width}: Read again stays on the Vault page`);
    // F1(a): the Admin page, from More
    check(menu.some(([tx, h]) => tx === 'Admin' && h === '#/admin'), `${width}: More has Admin`);
    await go(P, BASE + '#/admin'); await settle(P, '#ad-where');
    const adm = await P.textContent('#main');
    check(/Vault page \(made up\)\s*/.test(adm) && /open now/.test(adm) && /manifest\.json|\(top\)/.test(adm) && /the vault manifest/.test(adm), `${width}: Admin lists this browser's vaults (open one marked) and where files live`);
    check(!(await P.content()).includes(made.secret), `${width}: no vault key on the Admin page`);
    const axA = (await new AxeBuilder({ page: P }).include('#main').analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
    check(!axA.length, `${width}: axe finds nothing on Admin (${axA.join(', ')})`);
    const wideA = await P.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wideA <= 0, `${width}: Admin does not scroll sideways (${wideA} px over)`);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-vault-page (demo says made up; More has Vault; name, id, owner, access, counts; no key in the page; Open in the vault app the F6 way; Read again; axe, no sideways scroll; F1(a) Admin: vaults, open one marked, where files live, no key, axe; 390 and 1440)');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message.replace(/sgit_\w+_[0-9a-z]{16,}/g, '[MASKED]')); process.exit(1); });
