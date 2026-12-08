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
//   node crm/tests/browser-two-writers.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.qa@dinis, 8 Dec 2026 (Site__Agent__QA 633e7af); the note's wording updated to patch O by cl-2.crm.llm-dev.
// Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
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

    // 1. Same file changed by the second writer while the page has it open.
    await go(P, BASE + '#/task/task0001'); await settle(P, '#t-edit');
    await agentWrites(tpath, { title: 'Call the made-up lead (agent note)', next_step: 'agent: they asked for Tuesday', updated_by: 'note-taker (made up)', updated_at: '2026-12-08T21:00:00Z' });
    await P.$eval('#t-edit-box', (d) => { d.open = true; });
    await P.fill('#te-title', 'Call the made-up lead, Pat'); await P.click('#t-edit [type=submit]'); await P.locator('#pending #w-go').waitFor();
    await P.click('#w-go');
    await P.locator('#stale-note').waitFor({ timeout: 30000 }).catch(() => {});
    const note = await text(P, '#stale-note');
    check(/^Not saved: .* was changed by .* after you opened it\. Nothing was written over it\./.test(note) && (await P.getAttribute('#stale-note', 'role')) === 'alert', `${width} 1. stale note: "${note}" status: "${await text(P, '#w-status')}"`.slice(0, 400));
    let rec = JSON.parse((await files())[tpath] || 'null');
    check(rec?.title === 'Call the made-up lead (agent note)' && rec.next_step === 'agent: they asked for Tuesday', `${width} 1. the vault lost the second writer's change: ${JSON.stringify(rec)}`.slice(0, 300));
    check(!(JSON.stringify(rec) || '').includes('Call the made-up lead, Pat'), `${width} 1. the page's change was written over the newer version`);
    await go(P, BASE + '#/task/task0001'); await settle(P, 'main h1');
    check((await text(P, 'main h1')) === 'Call the made-up lead (agent note)', `${width} 1. the page does not show the newer version: ${await text(P, 'main h1')}`);

    // 2. Made again, it is written; the second writer's next step stays.
    await editTitle('Call the made-up lead, Pat'); await P.click('#w-go'); await P.locator('#pending').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
    rec = JSON.parse((await files())[tpath] || 'null');
    check(rec?.title === 'Call the made-up lead, Pat' && rec.next_step === 'agent: they asked for Tuesday', `${width} 2. after making it again: ${JSON.stringify(rec)} status: "${await text(P, '#w-status')}"`.slice(0, 400));

    // 3. A different file changed by the second writer: the page's write goes through, and both changes are kept.
    await go(P, BASE + '#/task/task0001'); await settle(P, '#t-edit');
    await agentWrites('crm/orgs/o-madeup01.json', { note_by_agent: 'met at the made-up stand' });
    await P.$eval('#t-edit-box', (d) => { d.open = true; });
    await P.fill('#te-title', 'Call the made-up lead, Pat, Monday'); await P.click('#t-edit [type=submit]'); await P.locator('#pending #w-go').waitFor();
    await P.click('#w-go'); await P.locator('#pending').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
    const f3 = await files(); rec = JSON.parse(f3[tpath] || 'null'); const org = JSON.parse(f3['crm/orgs/o-madeup01.json'] || 'null');
    check(rec?.title === 'Call the made-up lead, Pat, Monday' && !(await P.$('#stale-note')), `${width} 3. the page's write did not go through: ${JSON.stringify(rec)} status: "${await text(P, '#w-status')}"`.slice(0, 400));
    check(org?.note_by_agent === 'met at the made-up stand', `${width} 3. the second writer's change to another file was lost: ${JSON.stringify(org)}`.slice(0, 300));
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-two-writers (a second writer changed the same task: the write stops, says so once, nothing lost, the newer version shown; made again it is written; a change to another file does not stop the write and is kept; at 390 and 1440)');
})().catch((e) => { console.error(e.message.split('\n')[0]); if (errors.length) console.log('FAIL before the error\n' + errors.join('\n')); process.exit(2); });
