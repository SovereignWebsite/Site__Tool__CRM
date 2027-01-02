// No silent overwrite with a second writer (R17 S4; cl-2.crm.llm-dev's patch M), in a made-up vault on the stand-in vault
// service (lib/fake-vault-service.cjs). The page opens the vault; then a second writer (a separate handle on the same vault,
// standing in for the note-taking agent) publishes a change, and the page writes:
//   1. the second writer changed the SAME task the page is editing: the page's write stops with "Not saved: ... was
//      changed by <who> ... Nothing of yours was written", shown once (role=alert); the vault keeps the second writer's
//      version; the page now shows it; nothing of the page's change is in the vault.
//   2. the page makes its change again: it is written, and the second writer's other fields stay.
//   3. the second writer changed a DIFFERENT file: the page's write goes through, and the second writer's change is
//      still in the vault (no silent loss either way).
// All data is made up. At 390 and 1440. No network beyond the local site.
//   node crm/tests/browser-freshen-fails.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.qa@dinis, 8 Dec 2026 (Site__Agent__QA 633e7af); the note's wording updated to patch O by cl-2.crm.llm-dev.
// Apache-2.0.
const { chromium } = require('playwright');
const { go, settle, waitFor } = require('./lib/go.cjs');
const { fakeVaultService } = require('./lib/fake-vault-service.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const TOKEN = 'made-up-token-of-pat';
function fakeWebAuthn() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } });
}
const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const service = fakeVaultService({ tokens: [TOKEN] });
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(fakeWebAuthn); await service.attach(ctx);
    const P = await ctx.newPage(); P.setDefaultTimeout(20000);
    P.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    P.on('dialog', (d) => d.accept());
    await P.goto(BASE + '#/me'); await P.waitForSelector('#li-name'); await P.fill('#li-name', 'Pat Maker'); await P.click('#login [type=submit]'); await P.waitForSelector('img.qr', { timeout: 30000 });
    const vid = await P.evaluate(async ({ token }) => {
      const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js'), K = await import('./pki.js');
      const fp = (await K.existingIdentity()).bundle.signing_fingerprint, at = '2026-12-08T06:00:00Z';
      const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at, name: 'Two writers (made up)', owner_fp: fp, access: 'people' }), { name: 'Two writers (made up)' });
      await ME.addVault(key, 'Two writers (made up)', 'crm', { created: true });
      await K.keep(await K.existingIdentity(), 'token:sg-send', token);
      const vault = await V.openVault(key); const files = await V.readAll(vault); let v = M.readVault(files); const out = [];
      const put = (fs) => { for (const f of [].concat(fs)) files[f.path] = f.text; v = M.readVault(files); out.push(...[].concat(fs)); };
      put(M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at }));
      put(M.taskFile(v, { id: 'task0001', title: 'Call the made-up lead', owner: 'Pat Maker', at }));
      await V.writeFiles(vault, token, out.map(({ path, text }) => ({ path, text })));
      return key.split(':').pop();
    }, { token: TOKEN });
    await go(P, BASE + '#/me'); await settle(P, `[data-openv="${vid}"]`);
    await P.click(`[data-openv="${vid}"]`); await P.locator('main h1', { hasText: 'Welcome' }).waitFor({ timeout: 30000 }); await settle(P, 'main h1');
    const files = () => P.evaluate(async ({ vid }) => { const V = await import('./vault.js'), ME = await import('./me.js'); return V.readAll(await V.openVault(await ME.vaultKey(vid))); }, { vid });
    // The second writer: its own handle on the vault, publishing as the note-taking agent would.
    const agentWrites = (path, change) => P.evaluate(async ({ vid, token, path, change }) => {
      const V = await import('./vault.js'), ME = await import('./me.js'); const vault = await V.openVault(await ME.vaultKey(vid)); const f = await V.readAll(vault);
      const r = f[path] ? JSON.parse(f[path]) : {}; Object.assign(r, change);
      await V.writeFiles(vault, token, [{ path, text: JSON.stringify(r, null, 2) + '\n' }]);
    }, { vid, token: TOKEN, path, change });
    const tpath = (await P.evaluate(async () => (await import('./crm.mjs')).taskPath({}, 'task0001')));
    const editTitle = async (title) => {
      await go(P, BASE + '#/task/task0001'); await settle(P, '#t-edit');
      await P.$eval('#t-edit-box', (d) => { d.open = true; });
      await P.fill('#te-title', title); await P.click('#t-edit [type=submit]'); await P.locator('#pending #w-go').waitFor();
    };

    // R32 (cl-2.crm.qa): when the pre-write check (freshen) fails, the write stops and says so; nothing is written.
    // Variant a: the service answers 500 to everything. Variant b: only its writes answer 401 (the pull moving the
    // clone ref is a write, so this is R32's original fault: the pull without its token). Variant c: only the check's
    // first request is refused and the write itself would go through, so a check failure read as "nothing changed"
    // overwrites the second writer (R32 as found).
    let n = 0;
    for (const variant of ['a', 'b', 'c']) {
      n += 1;
      await go(P, BASE + '#/task/task0001'); await settle(P, '#t-edit');
      await agentWrites(tpath, { title: `Agent title ${variant}`, updated_by: 'note-taker (made up)', updated_at: `2026-12-08T21:0${n}:00Z` });
      await P.$eval('#t-edit-box', (d) => { d.open = true; });
      await P.fill('#te-title', `Page title ${variant}`); await P.click('#t-edit [type=submit]'); await P.locator('#pending #w-go').waitFor();
      let first = '';
      const fail = (route) => {
        const r = route.request();
        if (r.method() === 'OPTIONS') return route.fallback();
        if (variant === 'c') { if (first) return route.fallback(); first = `${r.method()} ${new URL(r.url()).pathname}`; return route.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"detail":"an access token is needed to write"}' }); }
        if (variant === 'a') return route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"detail":"made-up outage"}' });
        if (r.method() === 'GET' || (r.method() === 'POST' && !/"op":"(write|delete|cas)/.test(r.postData() || ''))) return route.fallback();
        return route.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"detail":"an access token is needed to write"}' });
      };
      await ctx.route(/^https:\/\/dev\.send\.sgraph\.ai\//, fail);
      await P.click('#w-go');
      await waitFor(P, () => /^(Not saved|Saved)/.test((document.querySelector('#w-status')?.textContent || '').trim()), undefined, { timeout: 30000 }).catch(() => {});
      const status = await text(P, '#w-status');
      await ctx.unroute(/^https:\/\/dev\.send\.sgraph\.ai\//, fail);
      if (variant === 'c') console.log(`${width} c. the request refused: ${first}`);
      check(/^Not saved: the vault could not be checked for newer changes \(.+\)\. Nothing was written; your change is kept here, so you can try again\./.test(status), `${width} ${variant}. status: "${status}"`.slice(0, 400));
      const rec = JSON.parse((await files())[tpath] || 'null');
      check(rec?.title === `Agent title ${variant}`, `${width} ${variant}. the vault changed: ${JSON.stringify(rec)}`.slice(0, 300));
      check(!(await P.$('#stale-note')), `${width} ${variant}. a stale note was shown for a failed check`);
      check(!(await P.$eval('#w-go', (b) => b.disabled).catch(() => true)), `${width} ${variant}. Write is not offered again after the failure`);
    }
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-freshen-fails (the pre-write check fails: service down, or its pull refused 401, or only the first request of the check refused; the write stops, says "Not saved: the vault could not be checked", nothing written, Write offered again; at 390 and 1440)');
})().catch((e) => { console.error(e.message.split('\n')[0]); if (errors.length) console.log('FAIL before the error\n' + errors.join('\n')); process.exit(2); });
