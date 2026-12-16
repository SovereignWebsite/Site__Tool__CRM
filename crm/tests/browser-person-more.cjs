// Browser check of F8 (Dinis, 15 Dec 2026: "on a person: add details, add research, connect the dots, see who they are"): a
// made-up vault on the stand-in vault service (lib/fake-vault-service.cjs) with one company and two people at it. On the
// first person's page: "Details and research", a note added through the comment form, the confirm step and a write, shown
// after; "Ask for research" makes a task "Research <name>" for cl-2.crm.workflow@dinis (stage Asked) through the confirm
// step, and the page then names it instead of a second button; "Connected" names the colleague (same company). axe finds
// nothing in #main; no sideways scroll. At 390 and 1440.
//   node crm/tests/browser-person-more.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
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
const writeIt = async (P) => { await P.locator('#pending #w-go').waitFor(); await P.click('#pending #w-go'); await P.locator('#pending').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {}); };

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const service = fakeVaultService({ tokens: [TOKEN] });
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(setup); await service.attach(ctx);
    const P = await ctx.newPage(); P.setDefaultTimeout(20000);
    P.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    P.on('dialog', (d) => d.accept());
    await go(P, BASE + '#/me'); await P.waitForSelector('#li-name'); await P.fill('#li-name', 'Pat Maker'); await P.click('#login [type=submit]'); await P.waitForSelector('img.qr', { timeout: 30000 });
    const vid = await P.evaluate(async ({ token }) => {
      const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js'), K = await import('./pki.js');
      const fp = (await K.existingIdentity()).bundle.signing_fingerprint, at = '2026-12-15T22:00:00Z';
      const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at, name: 'Person more (made up)', owner_fp: fp, access: 'people' }), { name: 'Person more (made up)' });
      await ME.addVault(key, 'Person more (made up)', 'crm', { created: true });
      await K.keep(await K.existingIdentity(), 'token:sg-send', token);
      const vault = await V.openVault(key); const files = await V.readAll(vault); let v = M.readVault(files); const out = [];
      const put = (fs) => { for (const f of [].concat(fs)) files[f.path] = f.text; v = M.readVault(files); out.push(...[].concat(fs)); };
      put(M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at }));
      put(M.personFile(v, { id: 'p-0000aaa1', name: 'Ada Example', email: 'ada@example.com', org: 'o-madeup01', role: 'Made-up role', by: 'Pat Maker', at }));
      put(M.personFile(v, { id: 'p-0000aaa2', name: 'Bo Example', email: 'bo@example.com', org: 'o-madeup01', by: 'Pat Maker', at }));
      await V.writeFiles(vault, token, out.map(({ path, text }) => ({ path, text })));
      return key.split(':').pop();
    }, { token: TOKEN });
    await go(P, BASE + '#/me'); await settle(P, `[data-openv="${vid}"]`);
    await P.click(`[data-openv="${vid}"]`); await P.locator('main h1', { hasText: 'Welcome' }).waitFor({ timeout: 30000 });

    await go(P, BASE + '#/person/p-0000aaa1'); await settle(P, '#notes-h');
    check(await P.locator('#conn-h').count() === 1 && await P.locator('section:has(#conn-h) a[href="#/person/p-0000aaa2"]').count() === 1 && /same company/.test(await P.textContent('section:has(#conn-h)')), `${width}: Connected names the colleague at the same company`);
    // a note
    await P.$eval('#c-add', (d) => { d.open = true; });
    await P.fill('#c-text', 'Made-up detail: prefers mornings.'); await P.click('#c-form [type=submit]');
    await writeIt(P);
    await go(P, BASE + '#/person/p-0000aaa1'); await settle(P, '#notes-h');
    check(/Made-up detail: prefers mornings\./.test(await P.textContent('.comments')), `${width}: the note is written and shown on their page`);
    // research
    await P.click('#person-ask-research');
    await P.locator('#pending #w-go').waitFor();
    check(/Ask for research on Ada Example\?/.test(await P.textContent('#pending')) && /cl-2\.crm\.workflow@dinis/.test(await P.textContent('#pending')), `${width}: Ask for research asks first, naming who does it`);
    await writeIt(P);
    await go(P, BASE + '#/person/p-0000aaa1'); await settle(P, '#notes-h');
    check(await P.locator('#person-ask-research').count() === 0 && /Research asked: Research Ada Example/.test((await P.textContent('section.person-notes')).replace(/\s+/g, ' ')), `${width}: the page then names the research task instead of a second button`);
    const t = await P.evaluate(async ({ vid }) => { const V = await import('./vault.js'), ME = await import('./me.js'), M = await import('./crm.mjs'); const f = await V.readAll(await V.openVault(await ME.vaultKey(vid))); return M.readVault(f).tasks.find((x) => x.title === 'Research Ada Example') || null; }, { vid });
    check(!!t && t.owner === 'cl-2.crm.workflow@dinis' && t.stage === 'asked' && /#\/person\/p-0000aaa1/.test(t.next_step || '') && (t.refs || []).some((r) => r.endsWith('/person/p-0000aaa1')), `${width}: the vault holds the research task for crm.workflow, asked, pointing at the person`);
    const ax = (await new AxeBuilder({ page: P }).include('#main').analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
    check(!ax.length, `${width}: axe finds nothing in #main (${ax.join(', ')})`);
    const wide = await P.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, `${width}: no sideways scroll (${wide} px over)`);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-person-more (a note written and shown; Ask for research asks, writes a task for crm.workflow and is then named; Connected names the colleague; axe, 390 and 1440)');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
