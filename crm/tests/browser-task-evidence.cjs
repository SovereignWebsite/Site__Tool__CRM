// Browser check of F17a (Dinis, 16 Dec 2026: "like GitHub issues ... including screenshots and emailing"): a made-up vault on
// the stand-in vault service (lib/fake-vault-service.cjs) whose task task0001 has, in crm/tasks/task0001/evidence/, a
// screenshot (a tiny made-up PNG), a README.md captioning it, a note, a file that only claims to be a picture, and a ref to a
// mail thread. #/task/task0001 shows the screenshot with its caption as alt text, the false picture refused in words, the note
// as plain text, the thread link; the vault writes nothing; axe finds nothing in #main; leaving the page revokes the blob: URL.
// At 390 and 1440. The demo's task page has no evidence section (its tasks have none).
//   node crm/tests/browser-task-evidence.cjs   (built site at http://localhost:8765, or CRM_BASE)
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
  const real = URL.revokeObjectURL.bind(URL); window.__revoked = []; URL.revokeObjectURL = (u) => { window.__revoked.push(u); real(u); };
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
    const vid = await P.evaluate(async ({ token }) => {
      const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js'), K = await import('./pki.js');
      const fp = (await K.existingIdentity()).bundle.signing_fingerprint, at = '2026-12-15T22:00:00Z';
      const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at, name: 'Task evidence (made up)', owner_fp: fp, access: 'people' }), { name: 'Task evidence (made up)' });
      await ME.addVault(key, 'Task evidence (made up)', 'crm', { created: true });
      const vault = await V.openVault(key); const files = await V.readAll(vault); const v = M.readVault(files);
      const [t] = M.taskFile(v, { id: 'task0001', title: 'F15 Vault: show the made-up vault details', owner: 'Pat Maker', at, refs: ['crm:thread/t-made-up-1'] });
      const dir = 'crm/tasks/task0001/evidence/';
      await V.writeFiles(vault, token, [{ path: t.path, text: t.text }, { path: dir + 'README.md', text: '# Evidence\n- 2026-12-15-more-menu.png: The More menu, made up\n' }]);
      // A made-up 1x1 picture, drawn here (no picture bytes in the test file).
      const cv = document.createElement('canvas'); cv.width = 1; cv.height = 1; cv.getContext('2d').fillRect(0, 0, 1, 1);
      const bytes = new Uint8Array(await (await new Promise((r) => cv.toBlob(r, 'image/png'))).arrayBuffer());
      vault._sgSend.token = token; // addFiles writes at once; writeFiles sets and clears the token itself
      await vault.addFiles([{ folderPath: '/' + dir.slice(0, -1), fileName: '2026-12-15-more-menu.png', fileData: bytes }, { folderPath: '/' + dir.slice(0, -1), fileName: '2026-12-15-not-a-picture.png', fileData: new TextEncoder().encode('<svg onload=alert(1)>') }]);
      vault._sgSend.token = '';
      await V.writeFiles(vault, token, [{ path: dir + 'note.md', text: 'Dinis said <b>this</b>, made up.' }]);
      return key.split(':').pop();
    }, { token: TOKEN });
    await go(P, BASE + '#/me'); await settle(P, `[data-openv="${vid}"]`);
    await P.click(`[data-openv="${vid}"]`); await P.locator('main h1', { hasText: 'Welcome' }).waitFor({ timeout: 30000 });
    const writesBefore = service.log.length;

    await go(P, BASE + '#/task/task0001'); await settle(P, '#task-evidence');
    await waitFor(P, () => /shown/.test(document.querySelector('.evidence-status')?.textContent || ''), undefined, { timeout: 20000 }).catch(() => {});
    const status = await P.textContent('.evidence-status');
    check(/1 of 2 screenshots shown/.test(status), `${width}: one screenshot shown, one refused (${status})`);
    const img = await P.$eval('#task-evidence img', (i) => ({ alt: i.alt, src: i.src, ok: i.complete && i.naturalWidth === 1 })).catch(() => null);
    check(!!img && img.alt === 'The More menu, made up' && img.src.startsWith('blob:') && img.ok, `${width}: the screenshot shows, its caption as alt (${JSON.stringify(img)})`);
    check(/It is not a picture we show/.test(await P.textContent('#task-evidence')), `${width}: a file that only claims to be a picture is refused in words`);
    check(await P.locator('#task-evidence a[href="#/thread/t-made-up-1"]').count() === 1, `${width}: the mail thread is linked`);
    check(/Dinis said <b>this<\/b>, made up\./.test(await P.textContent('#task-evidence .ev-text')) && await P.locator('#task-evidence .ev-text b').count() === 0, `${width}: the note shows as plain text`);
    check(!/README/.test(await P.textContent('#task-evidence')), `${width}: the README is read for captions, not shown as a note`);
    check(service.log.length === writesBefore, `${width}: opening the task writes nothing`);
    const ax = (await new AxeBuilder({ page: P }).include('#main').analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
    check(!ax.length, `${width}: axe finds nothing in #main (${ax.join(', ')})`);
    const wide = await P.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, `${width}: no sideways scroll (${wide} px over)`);
    await go(P, BASE + '#/tasks'); await settle(P, 'main h1');
    check((await P.evaluate(() => window.__revoked)).includes(img?.src), `${width}: leaving the page revokes the screenshot's blob: URL`);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-task-evidence (screenshot with its caption, a false picture refused, note as text, thread link, no writes, URL revoked, axe, 390 and 1440)');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
