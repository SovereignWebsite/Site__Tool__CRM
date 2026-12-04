// Edit, delete and restore for comments, blockers and call requests (slice 2b; signed record
// 2026-12-04__crm-feature-requests-final, item 2) on an initiative page, in a real vault on the stand-in vault service.
// Pat (who wrote a blocker and a call request) edits the blocker's text and tags Sam, moves the call request's time,
// deletes the blocker (no longer open; listed under Deleted comments with Restore; the file stays, marked deleted) and
// restores it. Sam's comment shows Pat no Edit or Delete. Each write goes through Show what will be written. The vault
// keeps who and when on each record's history. Author by person id only (cl-8.security: a display name is not an identity):
// an old comment with Pat's name but no person id shows Pat no Edit or Delete, with a line saying why; Pat, as the vault's
// owner (owner_fp), says whose it is, and then Edit appears. All data is made up. At 390 and 1440.
//   node crm/tests/browser-crud-comments.cjs   (built site at http://localhost:8765, or CRM_BASE)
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
    await P.goto(BASE + '#/me'); await P.waitForSelector('#li-name'); await P.fill('#li-name', 'Pat Maker'); await P.click('#login [type=submit]'); await P.waitForSelector('img.qr', { timeout: 30000 });
    const vid = await P.evaluate(async ({ token }) => {
      const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js'), K = await import('./pki.js');
      const fp = (await K.existingIdentity()).bundle.signing_fingerprint, at = (h) => `2026-12-04T${String(h).padStart(2, '0')}:00:00Z`;
      const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at: at(6), name: 'Comments test (made up)', owner_fp: fp, access: 'people' }), { name: 'Comments test (made up)' });
      await ME.addVault(key, 'Comments test (made up)', 'crm', { created: true });
      await K.keep(await K.existingIdentity(), 'token:sg-send', token);
      const vault = await V.openVault(key); const files = await V.readAll(vault); let v = M.readVault(files); const out = [];
      const put = (fs) => { for (const f of fs) files[f.path] = f.text; v = M.readVault(files); out.push(...fs); };
      put(M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at: at(6) }));
      for (const [id, name, keys] of [['p-pat00001', 'Pat Maker', [{ fp, kind: 'browser', added_at: at(6) }]], ['p-sam00001', 'Sam Member', null]]) {
        const [f] = M.personFile(v, { id, name, email: '', org: 'o-madeup01', type: 'team', by: 'Pat Maker', at: at(6) });
        put([{ path: f.path, text: JSON.stringify(keys ? { ...f.record, keys } : f.record, null, 2) + '\n' }]);
      }
      put(M.initiativeFile(v, { id: 'i-madeup01', title: 'Made-up outreach', owner: 'Pat Maker', stage: 'open', at: at(6) }));
      const on = { type: 'initiative', id: 'i-madeup01' };
      put(M.commentFile(v, { id: 'c-made0001', on, kind: 'blocker', text: 'A made-up blocker', by: 'Pat Maker', by_id: 'p-pat00001', at: at(7) }));
      put(M.commentFile(v, { id: 'c-made0002', on, kind: 'call', text: 'A made-up call request', by: 'Pat Maker', by_id: 'p-pat00001', at: at(8), call: { with: ['p-sam00001'], slots: [at(12)] } }));
      put(M.commentFile(v, { id: 'c-made0003', on, kind: 'comment', text: 'Sam made this up', by: 'Sam Member', by_id: 'p-sam00001', at: at(9) }));
      put(M.commentFile(v, { id: 'c-made0004', on, kind: 'comment', text: 'An old made-up note, no person id', by: 'Pat Maker', at: at(9) }));
      await V.writeFiles(vault, token, out.map(({ path, text }) => ({ path, text })));
      return key.split(':').pop();
    }, { token: TOKEN });
    await go(P, BASE + '#/me'); await settle(P, `[data-openv="${vid}"]`);
    await P.click(`[data-openv="${vid}"]`); await P.locator('main h1', { hasText: 'Welcome' }).waitFor({ timeout: 30000 }); await settle(P, 'main h1');
    const write = async () => { await P.locator('#pending #w-go').waitFor(); await P.click('#w-go'); await P.locator('#pending').waitFor({ state: 'detached', timeout: 30000 }); await settle(P, 'main h1'); };
    const rec = (id) => P.evaluate(async ({ vid, id }) => { const V = await import('./vault.js'), ME = await import('./me.js'); const f = await V.readAll(await V.openVault(await ME.vaultKey(vid))); return JSON.parse(f[`crm/comments/${id}.json`] || 'null'); }, { vid, id });
    const page = async () => { await go(P, BASE + '#/initiative/i-madeup01'); await settle(P, '.comment-list'); };

    // Only the author gets Edit and Delete.
    await page();
    check(!!(await P.$('#c-c-made0001 [data-delete="comment"]')) && !!(await P.$('#c-c-made0001 form[data-c-edit]')), `${width} no Edit/Delete on Pat's own blocker`);
    check(!(await P.$('#c-c-made0003 [data-delete="comment"]')) && !(await P.$('#c-c-made0003 form[data-c-edit]')), `${width} Edit/Delete offered on Sam's comment`);
    check((await text(P, '.comments .warn')).includes('1 open blocker'), `${width} open blocker line: ${await text(P, '.comments .warn')}`);

    // 1. Edit the blocker: text, tag Sam.
    await P.$eval('#c-c-made0001 details.c-edit', (d) => { d.open = true; });
    await P.fill('#c-c-made0001 [name="ce-text"]', 'A made-up blocker, clearer');
    await P.check('#c-c-made0001 input[name="ce-tag-c-made0001"][value="p-sam00001"]');
    await P.click('#c-c-made0001 form[data-c-edit] [type=submit]');
    check(/Blocker by Pat Maker: Edited \(text, tags\)/.test(await text(P, '#pending')), `${width} 1. panel: ${await text(P, '#pending')}`);
    await write(); await page();
    check((await text(P, '#c-c-made0001 .c-text')) === 'A made-up blocker, clearer', `${width} 1. text: ${await text(P, '#c-c-made0001 .c-text')}`);
    let r = await rec('c-made0001');
    check(JSON.stringify(r?.tagged) === '["p-sam00001"]' && r.history?.at(-1)?.by === 'Pat Maker' && r.at === '2026-12-04T07:00:00Z', `${width} 1. vault: ${JSON.stringify(r)}`);

    // 2. Move the call request's time.
    await P.$eval('#c-c-made0002 details.c-edit', (d) => { d.open = true; });
    await P.fill('#c-c-made0002 [name="ce-slot"]', '2026-12-05T15:30');
    await P.click('#c-c-made0002 form[data-c-edit] [type=submit]'); await write();
    r = await rec('c-made0002');
    check(JSON.stringify(r?.call) === JSON.stringify({ with: ['p-sam00001'], slots: ['2026-12-05T15:30:00Z'] }) && JSON.stringify(r.history.at(-1).fields) === '["call.slots"]', `${width} 2. vault: ${JSON.stringify(r)}`);

    // 3. Delete the blocker: not open any more, listed under Deleted comments, file kept and marked.
    await page(); await P.click('#c-c-made0001 [data-delete="comment"]');
    check(/Deleted, kept in the vault: it can be restored/.test(await text(P, '#pending')), `${width} 3. panel: ${await text(P, '#pending')}`);
    await write(); await page();
    check(!(await P.$('#c-c-made0001')) && !(await text(P, '.comments')).includes('open blocker'), `${width} 3. still shown or still open`);
    check((await text(P, '.deleted-comments')).includes('blocker by Pat Maker'), `${width} 3. Deleted comments: ${await text(P, '.deleted-comments')}`);
    r = await rec('c-made0001');
    check(r?.deleted?.by === 'Pat Maker' && r.text === 'A made-up blocker, clearer', `${width} 3. vault: ${JSON.stringify(r)}`);

    // 4. Restore it.
    await P.$eval('.deleted-comments', (d) => { d.open = true; }); await P.click('.deleted-comments [data-restore="comment"]'); await write(); await page();
    check(!!(await P.$('#c-c-made0001')) && (await text(P, '.comments .warn')).includes('1 open blocker'), `${width} 4. not restored`);
    r = await rec('c-made0001');
    check(r && !r.deleted && JSON.stringify(r.history.map((h) => h.change)) === JSON.stringify(['edit', 'deleted', 'restored']), `${width} 4. history: ${JSON.stringify(r?.history)}`);
    // 5. An old comment with Pat's name but no person id: read-only, with the line; Pat (the owner) says whose it is.
    await page();
    check(!(await P.$('#c-c-made0004 [data-delete="comment"]')) && !(await P.$('#c-c-made0004 form[data-c-edit]')), `${width} 5. Edit/Delete on an old comment by name`);
    check((await text(P, '#c-c-made0004 .no-author-id')).startsWith('Written before comments kept a person id, so nobody can edit or delete it here.'), `${width} 5. line: ${await text(P, '#c-c-made0004 .no-author-id')}`);
    await P.$eval('#c-c-made0004 details.c-claim', (d) => { d.open = true; });
    await P.selectOption('#c-c-made0004 [name="cc-person"]', 'p-pat00001');
    await P.click('#c-c-made0004 form[data-c-claim] [type=submit]');
    check(/Written by Pat Maker, as the vault's owner says/.test(await text(P, '#pending')), `${width} 5. panel: ${await text(P, '#pending')}`);
    await write(); await page();
    r = await rec('c-made0004');
    check(r?.by_id === 'p-pat00001' && JSON.stringify(r.history) === JSON.stringify([{ at: r.history[0].at, by: 'Pat Maker', by_id: 'p-pat00001', by_fp: r.history[0].by_fp, change: 'claimed', fields: ['by_id'] }]) && /^sha256:[0-9a-f]{16}$/.test(r.history[0].by_fp || ''), `${width} 5. vault: ${JSON.stringify(r)}`);
    check(!!(await P.$('#c-c-made0004 form[data-c-edit]')) && !(await P.$('#c-c-made0004 .no-author-id')), `${width} 5. no Edit after the claim`);
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-crud-comments (author-only Edit and Delete; a blocker edited and tagged, a call request moved, the blocker deleted as a tombstone and restored; history in the vault; an old comment read-only by name until the owner says whose it is; at 390 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
