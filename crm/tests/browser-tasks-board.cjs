// Browser check of F16 (Dinis, 15 Dec 2026: "Now we need a nice Kanban board with this"; 16 Dec: "ok, keep going with the
// Kanban board"). A made-up vault with five tasks on the stand-in vault service (lib/fake-vault-service.cjs), at 390, 900 and
// 1440: More has "Tasks board"; #/tasks has six columns in the model's stage order with counts; cards link to #/task/<id>;
// the page never scrolls sideways; axe finds nothing in #main; the Lead board's Tasks list links to it. At 1440 a card moved
// with its Move to goes through the confirm step, is written, and stands in its new column with nothing else changed; a card
// dragged to another column asks the same. The demo (no tasks) says so.
//   node crm/tests/browser-tasks-board.cjs   (built site at http://localhost:8765, or CRM_BASE)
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
}

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 900, 1440]) {
    const service = fakeVaultService({ tokens: [TOKEN] });
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(setup); await service.attach(ctx);
    const P = await ctx.newPage(); P.setDefaultTimeout(20000);
    P.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    P.on('dialog', (d) => d.accept());
    await go(P, BASE + '#/tasks'); await settle(P, '.kb');
    check(/No tasks in this vault yet/.test(await P.textContent('#main')), `${width}: the demo board says it has no tasks`);

    await go(P, BASE + '#/me'); await P.waitForSelector('#li-name'); await P.fill('#li-name', 'Pat Maker'); await P.click('#login [type=submit]'); await P.waitForSelector('img.qr', { timeout: 30000 });
    const vid = await P.evaluate(async ({ token }) => {
      const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js'), K = await import('./pki.js');
      const fp = (await K.existingIdentity()).bundle.signing_fingerprint, at = '2026-12-15T22:00:00Z';
      const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at, name: 'Tasks board (made up)', owner_fp: fp, access: 'people' }), { name: 'Tasks board (made up)' });
      await ME.addVault(key, 'Tasks board (made up)', 'crm', { created: true });
      await K.keep(await K.existingIdentity(), 'token:sg-send', token);
      const vault = await V.openVault(key); const files = await V.readAll(vault); let v = M.readVault(files); const out = [];
      const put = (fs) => { for (const f of [].concat(fs)) files[f.path] = f.text; v = M.readVault(files); out.push(...[].concat(fs)); };
      put(M.taskFile(v, { id: 'task0001', title: 'Ask the made-up printer for a quote', owner: 'Pat Maker', at }));
      put(M.taskFile(v, { id: 'task0002', title: 'Draft the made-up agenda', stage: 'working', owner: 'Pat Maker', next_step: 'Send it round', next_step_due: '2026-12-01', at }));
      put(M.taskFile(v, { id: 'task0003', title: 'Book the made-up room', stage: 'waiting', owner: 'Pat Maker', waiting_on: 'Venue (made up)', at }));
      put(M.taskFile(v, { id: 'task0004', title: 'Old made-up task', stage: 'done', owner: 'Pat Maker', at }));
      put(M.taskFile(v, { id: 'task0005', title: 'Accept the made-up brief', stage: 'accepted', owner: 'Pat Maker', at }));
      await V.writeFiles(vault, token, out.map(({ path, text }) => ({ path, text })));
      return key.split(':').pop();
    }, { token: TOKEN });
    await go(P, BASE + '#/me'); await settle(P, `[data-openv="${vid}"]`);
    await P.click(`[data-openv="${vid}"]`); await P.locator('main h1', { hasText: 'Welcome' }).waitFor({ timeout: 30000 }); await settle(P, 'main h1');

    const more = await P.$$eval('header.bar nav a', (as) => as.map((a) => [a.textContent.trim(), a.getAttribute('href')]));
    check(more.some(([t, h]) => t === 'Tasks board' && h === '#/tasks'), `${width}: the menu has Tasks board (${more.map((x) => x[0]).join(', ')})`);
    await go(P, BASE + '#/board'); await settle(P, 'main h1');
    check(await P.locator('a[href="#/tasks"]', { hasText: 'See them on the Tasks board' }).count() === 1, `${width}: the Lead board's Tasks list links to the board`);

    await go(P, BASE + '#/tasks'); await settle(P, '.kb');
    const cols = await P.$$eval('.kb-col h2', (hs) => hs.map((h) => h.textContent.replace(/\s+/g, ' ').trim()));
    check(JSON.stringify(cols) === JSON.stringify(['Asked 1', 'Accepted 1', 'Working 1', 'Waiting 1', 'Done 1', 'Parked 0']), `${width}: six columns in stage order with counts (${cols.join(' | ')})`);
    check(await P.locator('.kb-card a[href="#/task/task0003"]').count() === 1 && /Waiting on Venue \(made up\)/.test(await P.textContent('[data-kb-stage="waiting"]')), `${width}: cards link to the task and say who it waits on`);
    check(/overdue, due/.test(await P.textContent('[data-kb-stage="working"]')), `${width}: an overdue next step is marked`);
    check(await P.locator('form.kb-move').count() === 5, `${width}: every card can be moved in a writable vault`);
    const wide = await P.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, `${width}: the page does not scroll sideways (${wide} px over)`);
    const ax = (await new AxeBuilder({ page: P }).include('#main').analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
    check(!ax.length, `${width}: axe finds nothing in #main (${ax.join(', ')})`);

    // F17: the List view
    await P.click('a.kb-tab:has-text("List")'); await settle(P, '#kb-filter');
    check(/#\/tasks\?show=list$/.test(await P.evaluate(() => location.hash)), `${width}: the List tab opens ?show=list`);
    check(await P.locator('.kb-list tbody tr').count() === 4 && /Showing 4 of 5/.test(await P.textContent('#main')), `${width}: the list shows the 4 open tasks of 5`);
    await P.fill('#kb-filter input[name=q]', 'agenda'); await P.click('#kb-filter button[type=submit]');
    await waitFor(P, () => /q=agenda/.test(location.hash), undefined, { timeout: 5000 }).catch(() => {}); await settle(P, '#kb-filter');
    check(await P.locator('.kb-list tbody tr').count() === 1 && await P.locator('.kb-list a[href="#/task/task0002"]').count() === 1, `${width}: a search finds the one task`);
    await go(P, BASE + '#/tasks?show=list'); await settle(P, '#kb-filter');
    await P.selectOption('#kb-filter select[name=stage]', 'done');
    await waitFor(P, () => /stage=done/.test(location.hash), undefined, { timeout: 5000 }).catch(() => {}); await settle(P, '#kb-filter');
    check(await P.locator('.kb-list tbody tr').count() === 1 && await P.locator('.kb-list a[href="#/task/task0004"]').count() === 1, `${width}: choosing a stage filters at once`);
    const wideL = await P.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wideL <= 0, `${width}: the list does not scroll sideways (${wideL} px over)`);
    const axL = (await new AxeBuilder({ page: P }).include('#main').analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
    check(!axL.length, `${width}: axe finds nothing in the list (${axL.join(', ')})`);
    await go(P, BASE + '#/tasks'); await settle(P, '.kb');

    if (width === 1440) {
      // Move to: Asked -> Working, through the confirm step, written and read back
      await P.selectOption('form[data-kb-task="task0001"] select', 'working');
      await P.click('form[data-kb-task="task0001"] button[type=submit]');
      await P.locator('#pending #w-go').waitFor();
      check(/Move this task to Working\?/.test(await P.textContent('#pending')) && /Asked to Working\. Nothing else on the task changes/.test(await P.textContent('#pending')), 'Move to asks first, naming both stages');
      await P.click('#pending #w-go'); await P.locator('#pending').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
      await go(P, BASE + '#/tasks'); await settle(P, '.kb');
      check(await P.locator('[data-kb-stage="working"] a[href="#/task/task0001"]').count() === 1, 'the moved card stands in Working');
      const rec = await P.evaluate(async ({ vid }) => { const V = await import('./vault.js'), ME = await import('./me.js'), M = await import('./crm.mjs'); const f = await V.readAll(await V.openVault(await ME.vaultKey(vid))); return JSON.parse(f[M.taskPath({}, 'task0001')]); }, { vid });
      check(rec.stage === 'working' && rec.title === 'Ask the made-up printer for a quote' && rec.history.at(-1).stage === 'working' && rec.history.at(-1).by === 'Pat Maker', 'the vault holds the new stage, the same title, and a history line by the mover');
      // Drag: Waiting -> Done asks the same
      await P.dragAndDrop('[data-kb-drag="task0003"]', '[data-kb-stage="done"]');
      await P.locator('#pending #w-go').waitFor({ timeout: 5000 }).catch(() => {});
      check(/Move this task to Done\?/.test((await P.textContent('#pending').catch(() => '')) || ''), 'dragging a card to another column asks to move it');
    }
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-tasks-board (menu entry, six columns with counts, cards link and say waits and overdue, Lead board link, no sideways scroll, axe clean at 390, 900, 1440; Move to and drag ask first, the move is written with only the stage changed; F17 List: tab, open rows, search, stage filter, axe, no sideways scroll)');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
