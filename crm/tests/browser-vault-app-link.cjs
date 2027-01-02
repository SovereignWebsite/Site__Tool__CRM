// Browser check of F6 (Dinis, 15 Dec 2026: "I want to open the vault directly"): with a vault this browser keeps open, the
// vault header shows "Open in the vault app"; pressing it opens the SG/Send vault app in a new tab, without an opener, with
// the key only after '#' (never in the path or query, which a browser sends); in the demo there is no such button. A made-up
// vault on the stand-in vault service (lib/fake-vault-service.cjs); window.open is recorded, not followed. At 390 and 1440.
//   node crm/tests/browser-vault-app-link.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle, waitFor } = require('./lib/go.cjs');
const { fakeVaultService } = require('./lib/fake-vault-service.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const TOKEN = 'made-up-token-of-pat';
function setup() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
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
    await P.goto(BASE + '#/today'); await settle(P, 'main h1');
    check(await P.locator('#vh-app').count() === 0, `${width}: the demo shows no vault app button`);
    await P.goto(BASE + '#/me'); await P.waitForSelector('#li-name'); await P.fill('#li-name', 'Pat Maker'); await P.click('#login [type=submit]'); await P.waitForSelector('img.qr', { timeout: 30000 });
    const vid = await P.evaluate(async ({ token }) => {
      const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js'), K = await import('./pki.js');
      const fp = (await K.existingIdentity()).bundle.signing_fingerprint, at = '2026-12-15T22:00:00Z';
      const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at, name: 'Vault app link (made up)', owner_fp: fp, access: 'people' }), { name: 'Vault app link (made up)' });
      await ME.addVault(key, 'Vault app link (made up)', 'crm', { created: true });
      return key.split(':').pop();
    }, { token: TOKEN });
    await go(P, BASE + '#/me'); await settle(P, `[data-openv="${vid}"]`);
    await P.click(`[data-openv="${vid}"]`); await P.waitForSelector('#vh-app', { timeout: 30000 });
    check(await P.locator('#vh-app').isVisible(), `${width}: the vault header shows "Open in the vault app"`);
    await P.click('#vh-app'); await waitFor(P, () => window.__opened.length > 0, undefined, { timeout: 10000 }).catch(() => {});
    const o = (await P.evaluate(() => window.__opened))[0] || {};
    const u = (() => { try { return new URL(o.url); } catch { return null; } })();
    check(!!u && u.origin === 'https://dev.vault.sgraph.ai' && u.pathname === '/en-gb/' && !u.search, `${width}: opens the vault app's page (${o.url ? o.url.split('#')[0] : 'nothing'})`);
    check(!!u && u.hash.length > 10 && u.hash.endsWith(':' + vid) && !/sgit_private_vault_/.test(o.url), `${width}: the key goes only after '#', ending with the vault id`);
    check(o.target === '_blank' && /noopener/.test(o.features || ''), `${width}: a new tab without an opener`);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-vault-app-link (header button in a kept vault, none in the demo; key only after #; new tab, noopener; 390 and 1440)');
  process.exit(errors.length ? 1 : 0);
})();
