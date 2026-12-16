// Browser check of VK (Dinis, 16 Dec 2026: "I was able to add the vault via the vault key, but ... the vault is not added
// to the list of vaults"). Made-up vaults on the stand-in vault service (lib/fake-vault-service.cjs):
//   1. opened by key on #/open with Remember: it joins this browser's vaults (role 'opened'), is the last vault, and the
//      header's vault menu and You list it; a reload opens it again;
//   2. opened by key without Remember: it is not added to the list;
//   3. Forget it on #/open drops that entry and the last vault.
//   node crm/tests/browser-vault-kept.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.dev@dinis gen 2, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { settle, waitFor } = require('./lib/go.cjs');
const { fakeVaultService } = require('./lib/fake-vault-service.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const TOKEN = 'made-up-token-of-pat';
function setup() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } });
}
const make = (P, name) => P.evaluate(async ({ token, name }) => {
  const V = await import('./vault.js'), M = await import('./crm.mjs');
  const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at: '2026-12-16T00:00:00Z', name }), { name });
  return { key, vid: key.split(':').pop() };
}, { token: TOKEN, name });
const listed = (P) => P.evaluate(async () => (await (await import('./me.js')).vaults()).map((v) => ({ id: v.id, name: v.name, role: v.role })));
async function openForm(P, key, remember) {
  await P.goto(BASE + '#/open'); await P.waitForSelector('#k-crm');
  await P.fill('#k-crm', key); if (remember) await P.check('#remember'); else await P.uncheck('#remember');
  await P.click('#open [type=submit]');
  await waitFor(P, () => location.hash === '#/today' && /Read in this browser/.test(document.querySelector('#foot-vault')?.textContent || ''), null, { timeout: 30000 });
}

(async () => {
  const b = await chromium.launch();
  const service = fakeVaultService({ tokens: [TOKEN] });
  const ctx = await b.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.addInitScript(setup); await service.attach(ctx);
  const P = await ctx.newPage(); P.setDefaultTimeout(20000);
  P.on('pageerror', (e) => errors.push(`page error ${e.message}`));
  await P.goto(BASE + '#/today'); await settle(P, 'main h1');
  const a = await make(P, 'Kept by key (made up)'), c = await make(P, 'Not kept (made up)');

  // 1. Remember ticked: in the list as 'opened', the last vault, in the header menu; a reload opens it again.
  await openForm(P, a.key, true);
  let l = [];
  for (let i = 0; i < 40 && !(l = await listed(P)).some((x) => x.id === a.vid); i++) await P.waitForTimeout(250);
  const e = l.find((x) => x.id === a.vid);
  check(!!e, `a vault opened by key with Remember is not in this browser's vaults (${JSON.stringify(l)})`);
  check(e && e.role === 'opened' && e.name === 'Kept by key (made up)', `its entry is ${JSON.stringify(e)}`);
  const last = await P.evaluate(() => Object.entries(localStorage).filter(([k]) => /last/i.test(k)).map(([, v]) => v));
  check(last.includes(a.vid), `it is not the last vault (${last.join(', ')})`);
  await P.click('#mode'); await P.waitForSelector('#vault-menu');
  await waitFor(P, () => /Kept by key \(made up\)/.test(document.querySelector('#vault-menu')?.textContent || ''), null, { timeout: 10000 }).catch(async () => errors.push(`the header's vault menu does not list it: ${(await P.textContent('#vault-menu')).replace(/\s+/g, ' ').slice(0, 200)}`));
  await P.keyboard.press('Escape');
  await P.goto(BASE + '#/me'); await settle(P, 'main h1');
  check(/Kept by key \(made up\)/.test(await P.textContent('main')), 'You does not list it');
  await P.reload();
  await waitFor(P, () => /Kept by key/.test(document.querySelector('#vaulthead')?.textContent || ''), null, { timeout: 30000 }).catch(() => errors.push('a reload does not open the kept vault again'));

  // 2. Remember not ticked: nothing added.
  await openForm(P, c.key, false);
  await P.waitForTimeout(1000);
  check(!(await listed(P)).some((x) => x.id === c.vid), 'a vault opened without Remember was added to the list');

  // 3. Forget it on #/open drops the entry the open by key added, and the last vault.
  await P.goto(BASE + '#/open'); await P.waitForSelector('#forget'); await P.click('#forget'); await P.waitForSelector('#recall', { state: 'detached' });
  check(!(await listed(P)).some((x) => x.id === a.vid), 'Forget it leaves the vault opened by key in the list');
  check(!(await P.evaluate(() => Object.entries(localStorage).filter(([k]) => /last/i.test(k)).map(([, v]) => v))).includes(a.vid), 'Forget it leaves it as the last vault');

  await b.close(); await service.close?.();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-vault-kept (opened by key with Remember: listed as opened, last vault, header menu, You, reopened on reload; without Remember: not listed; Forget drops it)');
  process.exit(errors.length ? 1 : 0);
})();
