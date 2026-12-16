// Browser check of C1 (Dinis, 15 Dec 2026: a reload must not read the whole vault again; a per-device key made with WebCrypto,
// never exposed). A made-up vault on the stand-in vault service (lib/fake-vault-service.cjs), opened with "Remember":
//   1. the first open reads in full and keeps a sealed copy; the device key in IndexedDB is AES-GCM and cannot be exported;
//      no file text and no vault key is in the clear in IndexedDB;
//   2. after a reload, "Open the vault this browser remembers" opens from the copy and says so in the footer;
//   3. after someone else writes, the next open reads the changes and the copy holds the new file;
//   4. "Read again from the vault" reads in full; a vault opened without "Remember" keeps no copy; "Forget it" removes every copy;
//   5. (C1a) a vault opened from You (ME.addVault, the daily path) keeps a copy and reopens from it after a reload; the footer
//      says how the copy is protected; "Do not keep a copy on this browser" removes it and the open page offers to keep again.
//   node crm/tests/browser-vault-cache.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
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
}
// The copy, opened as the page opens it: with the tags of the key and of this browser's identity (C1a).
const copyOf = (P, vid, key) => P.evaluate(async ({ vid, key }) => {
  const C = await import('./vault-cache.mjs'), K = await import('./pki.js'), id = await K.existingIdentity();
  if (!id) return null;
  const c = await C.load(C.idbStore(), vid, { keyTag: await C.tagOf(key), idTag: await C.tagOf(id.bundle.signing_fingerprint) });
  return c ? { head: c.head, paths: Object.keys(c.files) } : null;
}, { vid, key });
const hasCopy = (P, vid) => P.evaluate(async (vid) => { const C = await import('./vault-cache.mjs'); return (await C.idbStore().keys()).includes('vault:' + vid); }, vid);
const rawDb = (P) => P.evaluate(async () => {
  const C = await import('./vault-cache.mjs'), s = C.idbStore(), out = {};
  for (const k of await s.keys()) { const v = await s.get(k); out[k] = v instanceof CryptoKey ? { cryptoKey: true, extractable: v.extractable, alg: v.algorithm.name, exportable: await crypto.subtle.exportKey('raw', v).then(() => true, () => false) } : JSON.stringify(v, (_, x) => (x instanceof Uint8Array ? new TextDecoder('latin1').decode(x) : x)); }
  return out;
});
async function openForm(P, key, remember) {
  await P.goto(BASE + '#/open'); await P.waitForSelector('#k-crm');
  await P.fill('#k-crm', key); if (remember) await P.check('#remember');
  await P.click('#open [type=submit]');
  await waitFor(P, () => location.hash === '#/today' && /Read in this browser/.test(document.querySelector('#foot-vault')?.textContent || ''), null, { timeout: 30000 });
}
async function recallOpen(P) {
  await P.goto(BASE + '#/open'); await P.waitForSelector('#recall'); await P.click('#recall');
  await waitFor(P, () => location.hash === '#/today' && /Read in this browser/.test(document.querySelector('#foot-vault')?.textContent || ''), null, { timeout: 30000 });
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
  for (let i = 0; i < 40 && !(await hasCopy(P, made.vid)); i++) await P.waitForTimeout(250);
  const c1 = await copyOf(P, made.vid, made.key);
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
  check(/protected like this browser's profile/.test(foot2) && await P.locator('#copy-reread').count() === 1 && await P.locator('#copy-off').count() === 1, 'the footer says how the copy is protected, with Read again and the off switch');

  // 3. someone else writes: the next open reads the changes, and the copy follows
  await P.evaluate(async ({ key, token }) => {
    const V = await import('./vault.js'); const v = await V.openVault(key);
    await V.writeFiles(v, token, [{ path: 'crm/notes/cache-check.md', text: '# made up note' }]);
  }, { key: made.key, token: TOKEN });
  // VK (16 Dec): a vault opened with Remember is now this browser's last vault, so the reload itself reopens it and reads
  // the changes then; the open after it finds the copy current. Either open may be the one that read the changes.
  await P.reload(); await settle(P, 'main h1');
  const auto3 = await waitFor(P, () => (document.querySelector('#foot-vault')?.textContent || '').match(/Opened from this browser's copy[^.]*\./)?.[0] || '', null, { timeout: 30000 }).catch(() => '');
  const foot3 = await recallOpen(P);
  check(/Opened from this browser's copy and the changes since/.test(auto3 + ' ' + foot3), `after a write elsewhere the open read the changes (${auto3} / ${foot3})`);
  for (let i = 0; i < 40 && !((await copyOf(P, made.vid, made.key))?.paths || []).includes('crm/notes/cache-check.md'); i++) await P.waitForTimeout(250);
  const c3 = await copyOf(P, made.vid, made.key);
  check(!!c3 && c3.paths.includes('crm/notes/cache-check.md') && c3.head !== c1?.head, 'the copy holds the new file at the new head');

  // 4. Read again: a full read, the copy line gone
  await P.click('#copy-reread');
  await waitFor(P, () => /Read in this browser/.test(document.querySelector('#foot-vault')?.textContent || '') && !/browser's copy/.test(document.querySelector('#foot-vault')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
  check(!/Opened from this browser's copy/.test(await P.textContent('#foot-vault')), 'Read again from the vault reads in full');
  // Forget removes every copy; a vault opened without Remember keeps none
  await P.goto(BASE + '#/open'); await P.waitForSelector('#forget'); await P.click('#forget'); await P.waitForSelector('#recall', { state: 'detached' });
  check(Object.keys(await rawDb(P)).every((k) => !k.startsWith('vault:')), 'Forget it removes every vault copy');
  await openForm(P, made.key, false);
  await P.waitForTimeout(500);
  check(await copyOf(P, made.vid, made.key) === null, 'a vault opened without Remember keeps no copy');

  // 5. C1a: a vault from You (the daily path), after a reload, opens from its copy; then the off switch. A fresh browser
  // (another context on the same stand-in service), so the You login is its first.
  const ctx2 = await b.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx2.addInitScript(setup); await service.attach(ctx2);
  const P2 = await ctx2.newPage(); P2.setDefaultTimeout(20000);
  P2.on('pageerror', (e) => errors.push(`page error (2) ${e.message}`));
  await P2.goto(BASE + '#/me'); await P2.waitForSelector('#li-name'); await P2.fill('#li-name', 'Pat Maker'); await P2.click('#login [type=submit]'); await P2.waitForSelector('img.qr', { timeout: 30000 });
  await P2.evaluate(async ({ key }) => { const ME = await import('./me.js'); await ME.addVault(key, 'Cache check (made up)', 'crm', { created: true }); }, { key: made.key });
  const fromYou = async () => { await go(P2, BASE + '#/me'); await settle(P2, `[data-openv="${made.vid}"]`); await P2.click(`[data-openv="${made.vid}"]`); await waitFor(P2, () => /Read in this browser/.test(document.querySelector('#foot-vault')?.textContent || ''), null, { timeout: 30000 }); await P2.waitForTimeout(300); return P2.textContent('#foot-vault'); };
  await fromYou();
  await waitFor(P2, async (vid) => { const C = await import('./vault-cache.mjs'); return (await C.idbStore().keys()).includes('vault:' + vid); }, made.vid, { timeout: 10000 }).catch(() => {});
  // A reload reopens the last vault on its own (ME.setLastVault): the daily path; it must come from the copy.
  await P2.reload();
  await waitFor(P2, () => /Read in this browser/.test(document.querySelector('#foot-vault')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
  await P2.waitForTimeout(300);
  const foot5 = await P2.textContent('#foot-vault');
  check(/Opened from this browser's copy/.test(foot5), `the reload reopens the vault from its copy (${foot5})`);
  await P2.click('#copy-off'); await P2.waitForTimeout(300);
  check(/No copy is kept on this browser from now on/.test(await P2.textContent('#foot-vault')), 'the off switch says what it did');
  check(Object.keys(await rawDb(P2)).every((k) => !k.startsWith('vault:')), 'the off switch removes every copy');
  await P2.reload(); await waitFor(P2, () => /Read in this browser/.test(document.querySelector('#foot-vault')?.textContent || ''), null, { timeout: 30000 }).catch(() => {}); await P2.waitForTimeout(500);
  const foot6 = await P2.textContent('#foot-vault');
  check(!/browser's copy|profile/.test(foot6) && Object.keys(await rawDb(P2)).every((k) => !k.startsWith('vault:')), 'with the switch off, an open keeps no copy and says nothing of one');
  await P2.goto(BASE + '#/open'); await P2.waitForSelector('#copy-on');
  await P2.click('#copy-on'); await P2.waitForSelector('#copy-on', { state: 'detached' });

  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-vault-cache (remembered vault: sealed copy, non-extractable device key, nothing in the clear; reload opens from the copy and says so; changes read after a write elsewhere; Read again; Forget clears; no copy without Remember; C1a: from You after a reload, the protection line, the off switch and Keep again)');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message.replace(/sgit_\w+_[0-9a-z]{16,}/g, '[MASKED]')); process.exit(1); });
