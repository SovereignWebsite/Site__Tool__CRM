// Browser check of C1 (Dinis, 15 Dec 2026: a reload must not read the whole vault again; a per-device key made with WebCrypto,
// never exposed). A made-up vault on the stand-in vault service (lib/fake-vault-service.cjs), opened with "Remember":
//   1. the first open reads in full and keeps a sealed copy; the device key in IndexedDB is AES-GCM and cannot be exported;
//      no file text and no vault key is in the clear in IndexedDB;
//   2. after a reload, "Open the vault this browser remembers" opens from the copy and says so in the footer;
//   3. after someone else writes, the next open reads the changes and the copy holds the new file;
//   4. a vault opened without "Remember" keeps no copy; "Forget it" removes every copy.
//   node crm/tests/browser-vault-cache.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { settle } = require('./lib/go.cjs');
const { fakeVaultService } = require('./lib/fake-vault-service.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const TOKEN = 'made-up-token-of-pat';
function setup() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } });
}
const copyOf = (P, vid) => P.evaluate(async (vid) => { const C = await import('./vault-cache.mjs'); const c = await C.load(C.idbStore(), vid); return c ? { head: c.head, paths: Object.keys(c.files) } : null; }, vid);
const rawDb = (P) => P.evaluate(async () => {
  const C = await import('./vault-cache.mjs'), s = C.idbStore(), out = {};
  for (const k of await s.keys()) { const v = await s.get(k); out[k] = v instanceof CryptoKey ? { cryptoKey: true, extractable: v.extractable, alg: v.algorithm.name, exportable: await crypto.subtle.exportKey('raw', v).then(() => true, () => false) } : JSON.stringify(v, (_, x) => (x instanceof Uint8Array ? new TextDecoder('latin1').decode(x) : x)); }
  return out;
});
async function openForm(P, key, remember) {
  await P.goto(BASE + '#/open'); await P.waitForSelector('#k-crm');
  await P.fill('#k-crm', key); if (remember) await P.check('#remember');
  await P.click('#open [type=submit]');
  await P.waitForFunction(() => location.hash === '#/today' && /Read in this browser/.test(document.querySelector('#foot-vault')?.textContent || ''), null, { timeout: 30000 });
}
async function recallOpen(P) {
  await P.goto(BASE + '#/open'); await P.waitForSelector('#recall'); await P.click('#recall');
  await P.waitForFunction(() => location.hash === '#/today' && /Read in this browser/.test(document.querySelector('#foot-vault')?.textContent || ''), null, { timeout: 30000 });
  return P.textContent('#foot-vault');
}

(async () => {
  const b = await chromium.launch();
  const service = fakeVaultService({ tokens: [TOKEN] });
  const ctx = await b.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.addInitScript(setup); await service.attach(ctx);
  const P = await ctx.newPage(); P.setDefaultTimeout(20000);
  P.on('pageerror', (e) => errors.push(`page error ${e.message}`));
  await P.goto(BASE + '#/today'); await settle(P, 'main h1');
  const made = await P.evaluate(async ({ token }) => {
    const V = await import('./vault.js'), M = await import('./crm.mjs');
    const at = '2026-12-16T00:00:00Z';
    const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at, name: 'Cache check (made up)' }), { name: 'Cache check (made up)' });
    return { key, vid: key.split(':').pop() };
  }, { token: TOKEN });

  // 1. first open, remembered: full read, a sealed copy kept
  await openForm(P, made.key, true);
  check(!/browser's copy/.test(await P.textContent('#foot-vault')), 'the first open says nothing about a copy (it read the vault)');
  await P.waitForFunction(async (vid) => { const C = await import('./vault-cache.mjs'); return !!(await C.load(C.idbStore(), vid)); }, made.vid, { timeout: 10000 }).catch(() => {});
  const c1 = await copyOf(P, made.vid);
  check(!!c1 && c1.paths.includes('manifest.json'), 'a copy is kept after a remembered open');
  const db = await rawDb(P);
  const dk = db['device-key'];
  check(!!dk && dk.cryptoKey && dk.extractable === false && dk.alg === 'AES-GCM' && dk.exportable === false, 'the device key is a non-extractable AES-GCM CryptoKey');
  const sealed = db['vault:' + made.vid] || '';
  check(sealed && !sealed.includes('Cache check (made up)') && !sealed.includes('crm.vault') && !sealed.includes(made.key.split(':')[0].slice(-20)), 'no file text and no vault key in the clear in IndexedDB');

  // 2. reload, open the remembered vault: from the copy
  await P.reload(); await settle(P, 'main h1');
  const foot2 = await recallOpen(P);
  check(/Opened from this browser's copy, checked against the vault at \d\d:\d\d UTC\./.test(foot2), `after a reload the open says it used the copy (${foot2})`);

  // 3. someone else writes: the next open reads the changes, and the copy follows
  await P.evaluate(async ({ key, token }) => {
    const V = await import('./vault.js'); const v = await V.openVault(key);
    await V.writeFiles(v, token, [{ path: 'crm/notes/cache-check.md', text: '# made up note' }]);
  }, { key: made.key, token: TOKEN });
  await P.reload(); await settle(P, 'main h1');
  const foot3 = await recallOpen(P);
  check(/Opened from this browser's copy and the changes since/.test(foot3), `after a write elsewhere the open read the changes (${foot3})`);
  await P.waitForFunction(async (vid) => { const C = await import('./vault-cache.mjs'); const c = await C.load(C.idbStore(), vid); return !!c && 'crm/notes/cache-check.md' in c.files; }, made.vid, { timeout: 10000 }).catch(() => {});
  const c3 = await copyOf(P, made.vid);
  check(!!c3 && c3.paths.includes('crm/notes/cache-check.md') && c3.head !== c1?.head, 'the copy holds the new file at the new head');

  // 4. Forget removes every copy; a vault opened without Remember keeps none
  await P.goto(BASE + '#/open'); await P.waitForSelector('#forget'); await P.click('#forget'); await P.waitForSelector('#recall', { state: 'detached' });
  check(Object.keys(await rawDb(P)).every((k) => !k.startsWith('vault:')), 'Forget it removes every vault copy');
  await openForm(P, made.key, false);
  await P.waitForTimeout(500);
  check(await copyOf(P, made.vid) === null, 'a vault opened without Remember keeps no copy');

  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-vault-cache (remembered vault: sealed copy, non-extractable device key, nothing in the clear; reload opens from the copy and says so; changes read after a write elsewhere; Forget clears; no copy without Remember)');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message.replace(/sgit_\w+_[0-9a-z]{16,}/g, '[MASKED]')); process.exit(1); });
