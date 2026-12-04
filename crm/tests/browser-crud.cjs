// Create, edit, delete and restore on the initiative and task pages (slice 2 of the outside team's requests; signed record
// 2026-12-04__crm-feature-requests-final, item 2), in a real vault on the stand-in vault service (lib/fake-vault-service.cjs).
// Pat makes a vault with one made-up initiative, opens it, and on the pages: adds a task to the initiative, edits the
// task (title, booked day, tags), deletes it (it leaves the initiative's list; its page says who deleted it and offers
// Restore; the file stays in the vault, marked deleted), restores it, edits and then deletes the initiative (it leaves the
// Initiatives list and shows under Deleted). Each write goes through "Show what will be written" and Write it. The
// history on the record names who and when. All data is made up. At 390 and 1440.
//   node crm/tests/browser-crud.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-8.crm.vault-share@dinis, 4 Dec 2026. Apache-2.0.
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
    // A made-up vault with one initiative and one teammate to tag; Pat's token kept, as making a vault on #/create keeps it.
    const vid = await P.evaluate(async ({ token }) => {
      const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js'), K = await import('./pki.js');
      const fp = (await K.existingIdentity()).bundle.signing_fingerprint, at = '2026-12-04T06:00:00Z';
      const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at, name: 'CRUD test (made up)', owner_fp: fp, access: 'people' }), { name: 'CRUD test (made up)' });
      await ME.addVault(key, 'CRUD test (made up)', 'crm', { created: true });
      await K.keep(await K.existingIdentity(), 'token:sg-send', token);
      const vault = await V.openVault(key); const files = await V.readAll(vault); let v = M.readVault(files); const out = [];
      const put = (fs) => { for (const f of fs) files[f.path] = f.text; v = M.readVault(files); out.push(...fs); };
      put(M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at }));
      put(M.personFile(v, { id: 'p-sam00001', name: 'Sam Member', email: '', org: 'o-madeup01', type: 'team', by: 'Pat Maker', at }));
      put(M.initiativeFile(v, { id: 'i-madeup01', title: 'Made-up outreach', owner: 'Pat Maker', stage: 'open', at }));
      await V.writeFiles(vault, token, out.map(({ path, text }) => ({ path, text })));
      return key.split(':').pop();
    }, { token: TOKEN });
    await go(P, BASE + '#/me'); await settle(P, `[data-openv="${vid}"]`);
    await P.click(`[data-openv="${vid}"]`); await P.locator('main h1', { hasText: 'Welcome' }).waitFor({ timeout: 30000 }); await settle(P, 'main h1');
    const write = async () => { await P.locator('#pending #w-go').waitFor(); await P.click('#w-go'); await P.locator('#pending').waitFor({ state: 'detached', timeout: 30000 }); await settle(P, 'main h1'); };
    const vaultRec = (path) => P.evaluate(async ({ vid, path }) => { const V = await import('./vault.js'), ME = await import('./me.js'); const f = await V.readAll(await V.openVault(await ME.vaultKey(vid))); return f[path] ? JSON.parse(f[path]) : null; }, { vid, path });

    // 1. Add a task to the initiative.
    await go(P, BASE + '#/initiative/i-madeup01'); await settle(P, '#i-task');
    await P.$eval('#i-task-box', (d) => { d.open = true; });
    await P.fill('#it-title', 'Call the made-up lead'); await P.check('#i-task input[name="it-tag"][value="p-sam00001"]');
    await P.click('#i-task [type=submit]'); check(/Call the made-up lead.*A new task/.test(await text(P, '#pending')), `${width} 1. the panel: ${await text(P, '#pending')}`);
    await write();
    const tasks = await P.$$eval('main .list a[href^="#/task/"]', (as) => as.map((a) => ({ href: a.getAttribute('href'), t: a.textContent })));
    const task = tasks.find((x) => x.t === 'Call the made-up lead');
    check(!!task, `${width} 1. the new task is not on the initiative: ${JSON.stringify(tasks)}`);
    if (!task) { await ctx.close(); continue; }
    const tid = task.href.split('/').pop(), tpath = `crm/tasks/${tid}.json`;

    // 2. Edit it: title, booked day, untag.
    await go(P, BASE + `#/task/${tid}`); await settle(P, '#t-edit');
    await P.$eval('#t-edit-box', (d) => { d.open = true; });
    await P.fill('#te-title', 'Call the made-up lead, Monday'); await P.fill('#te-booked', '2026-12-07'); await P.uncheck('#t-edit input[name="te-tag"][value="p-sam00001"]');
    await P.click('#t-edit [type=submit]'); check(/Edited \(title, booked, tags\)/.test(await text(P, '#pending')), `${width} 2. the panel: ${await text(P, '#pending')}`);
    await write();
    check((await text(P, 'main h1')) === 'Call the made-up lead, Monday', `${width} 2. title: ${await text(P, 'main h1')}`);
    let rec = await vaultRec(tpath);
    check(rec?.scheduled_for === '2026-12-07' && !rec.tagged && rec.history.at(-1).change === 'edit' && rec.history.at(-1).by === 'Pat Maker', `${width} 2. in the vault: ${JSON.stringify(rec)}`);

    // 3. Delete it: off the initiative, a tombstone page with Restore; the file stays, marked deleted.
    await P.$eval('.delete-box', (d) => { d.open = true; }); await P.click('[data-delete="task"]');
    check(/Deleted, kept in the vault: it can be restored/.test(await text(P, '#pending')), `${width} 3. the panel: ${await text(P, '#pending')}`);
    await write();
    check(/This task was deleted by Pat Maker on 20\d\d-\d\d-\d\d\. It is kept in the vault and can be restored\./.test(await text(P, '#gone-line')), `${width} 3. tombstone page: ${await text(P, 'main')}`.slice(0, 300));
    rec = await vaultRec(tpath);
    check(rec?.deleted?.by === 'Pat Maker' && rec.title === 'Call the made-up lead, Monday', `${width} 3. in the vault: ${JSON.stringify(rec)}`);
    await go(P, BASE + '#/initiative/i-madeup01'); await settle(P, 'main h1');
    check(!(await text(P, 'main')).includes('Call the made-up lead'), `${width} 3. the deleted task is still listed on the initiative`);

    // 4. Restore it from its page.
    await go(P, BASE + `#/task/${tid}`); await settle(P, '[data-restore]');
    await P.click('[data-restore="task"]'); await write();
    check(!!(await P.$('#t-edit')) && !(await P.$('#gone-line')), `${width} 4. not restored on the page`);
    rec = await vaultRec(tpath);
    check(rec && !rec.deleted && JSON.stringify(rec.history.slice(-3).map((h) => h.change)) === JSON.stringify(['edit', 'deleted', 'restored']), `${width} 4. history: ${JSON.stringify(rec?.history)}`);
    await P.click('.history summary'); check(/Restored Pat Maker/.test(await text(P, '.history')), `${width} 4. history on the page: ${await text(P, '.history')}`);

    // 5. Edit the initiative, then delete it: off the Initiatives list, listed under Deleted.
    await go(P, BASE + '#/initiative/i-madeup01'); await settle(P, '#i-edit');
    await P.$eval('#i-edit-box', (d) => { d.open = true; });
    await P.fill('#ie-about', 'one made-up line'); await P.click('#i-edit [type=submit]'); await write();
    check((await text(P, 'main')).includes('one made-up line'), `${width} 5. about not shown`);
    await P.$eval('.delete-box', (d) => { d.open = true; }); await P.click('[data-delete="initiative"]'); await write();
    await go(P, BASE + '#/initiatives'); await settle(P, 'main h1');
    const table = await text(P, 'main table'), del = await text(P, '.deleted-list');
    check(!table.includes('Made-up outreach') && del.includes('Made-up outreach'), `${width} 5. list: "${table.slice(0, 120)}" deleted: "${del}"`);
    rec = await vaultRec('crm/initiatives/i-madeup01.json');
    check(rec?.deleted?.by === 'Pat Maker' && JSON.stringify(rec.history.map((h) => h.change)) === JSON.stringify(['edit', 'deleted']), `${width} 5. in the vault: ${JSON.stringify(rec)}`);
    // The task that serves the deleted initiative still opens (its reference is to a kept record).
    await go(P, BASE + `#/task/${tid}`); await settle(P, 'main h1');
    check((await text(P, 'main h1')) === 'Call the made-up lead, Monday', `${width} 5. the task no longer opens: ${await text(P, 'main')}`.slice(0, 200));
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-crud (add a task to an initiative, edit it, delete it as a tombstone with Restore, restore it, edit and delete the initiative; history in the vault names who and when; at 390 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
