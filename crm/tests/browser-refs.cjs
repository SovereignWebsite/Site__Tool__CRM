// Plain https links in refs (slice 3; signed record 2026-12-04__crm-feature-requests-final, item 3), on the task, initiative
// and lead pages in a real vault on the stand-in vault service. Pat types a javascript: link (refused, named, nothing
// written), then an https link with & in it: the page shows it as an escaped text link with rel="noopener noreferrer" and
// no referrer, the vault keeps it in refs, and the history says "links". The same on an initiative and a lead. No request
// ever goes to the linked host (never fetched: no previews, no unfurls). All data and hosts are made up. At 390 and 1440.
//   node crm/tests/browser-refs.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-8.crm.vault-share@dinis, 4 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const { fakeVaultService } = require('./lib/fake-vault-service.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const TOKEN = 'made-up-token-of-pat';
const LINK = 'https://example.org/made-up-brief?a=1&b=2';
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
    const hosts = new Set(); ctx.on('request', (r) => hosts.add(new URL(r.url()).hostname));
    const P = await ctx.newPage(); P.setDefaultTimeout(20000);
    P.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    await P.goto(BASE + '#/me'); await P.waitForSelector('#li-name'); await P.fill('#li-name', 'Pat Maker'); await P.click('#login [type=submit]'); await P.waitForSelector('img.qr', { timeout: 30000 });
    const vid = await P.evaluate(async ({ token }) => {
      const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js'), K = await import('./pki.js');
      const fp = (await K.existingIdentity()).bundle.signing_fingerprint, at = (h) => `2026-12-04T${String(h).padStart(2, '0')}:00:00Z`;
      const { key } = await V.createCrmVault(token, M.newVaultFiles({ owner: 'Pat Maker', at: at(6), name: 'Links test (made up)', owner_fp: fp, access: 'people' }), { name: 'Links test (made up)' });
      await ME.addVault(key, 'Links test (made up)', 'crm', { created: true });
      await K.keep(await K.existingIdentity(), 'token:sg-send', token);
      const vault = await V.openVault(key); const files = await V.readAll(vault); let v = M.readVault(files); const out = [];
      const put = (fs) => { for (const f of fs) files[f.path] = f.text; v = M.readVault(files); out.push(...fs); };
      put(M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at: at(6) }));
      const [f] = M.personFile(v, { id: 'p-pat00001', name: 'Pat Maker', email: '', org: 'o-madeup01', type: 'team', by: 'Pat Maker', at: at(6) });
      put([{ path: f.path, text: JSON.stringify({ ...f.record, keys: [{ fp, kind: 'browser', added_at: at(6) }] }, null, 2) + '\n' }]);
      put(M.initiativeFile(v, { id: 'i-madeup01', title: 'Made-up outreach', owner: 'Pat Maker', stage: 'open', at: at(6) }));
      put(M.newTaskFiles(v, { title: 'A made-up task', initiative: 'i-madeup01', newId: () => 't-madeup01', by: 'Pat Maker', at: at(7) }));
      await V.writeFiles(vault, token, out.map(({ path, text }) => ({ path, text })));
      return key.split(':').pop();
    }, { token: TOKEN });
    await go(P, BASE + '#/me'); await settle(P, `[data-openv="${vid}"]`);
    await P.click(`[data-openv="${vid}"]`); await P.locator('main h1', { hasText: 'Welcome' }).waitFor({ timeout: 30000 }); await settle(P, 'main h1');
    const write = async () => { await P.locator('#pending #w-go').waitFor(); await P.click('#w-go'); await P.locator('#pending').waitFor({ state: 'detached', timeout: 30000 }); await settle(P, 'main h1'); };
    const rec = (path) => P.evaluate(async ({ vid, path }) => { const V = await import('./vault.js'), ME = await import('./me.js'); const f = await V.readAll(await V.openVault(await ME.vaultKey(vid))); return JSON.parse(f[path] || 'null'); }, { vid, path });
    const linkOk = async (where) => {
      const a = P.locator('section.links a'); check((await a.count()) === 1, `${width} ${where}: ${await a.count()} links`);
      const attrs = await a.first().evaluate((x) => ({ href: x.getAttribute('href'), rel: x.getAttribute('rel'), ref: x.getAttribute('referrerpolicy'), text: x.textContent, target: x.getAttribute('target'), host: x.previousElementSibling?.matches('strong.link-host') ? x.previousElementSibling.textContent : null })).catch(() => ({}));
      check(attrs.href === LINK && attrs.text === LINK && attrs.rel === 'noopener noreferrer nofollow' && attrs.ref === 'no-referrer' && !attrs.target && attrs.host === new URL(LINK).hostname, `${width} ${where}: ${JSON.stringify(attrs)}`);
      check(await P.locator('section.links [data-for-agents]').count() === 1, `${width} ${where}: no line for agents`);
    };

    // 1. The task: a javascript: link is refused and named; nothing is written.
    await go(P, BASE + '#/task/t-madeup01'); await settle(P, 'main h1');
    check(!(await P.$('section.links')), `${width} 1. links section with no refs`);
    await P.$eval('#t-edit-box', (d) => { d.open = true; });
    await P.fill('#te-links', 'javascript:alert(1)'); await P.click('#t-edit [type=submit]');
    check(/"javascript:alert\(1\)" is not a plain https link/.test(await text(P, '#form-error')) && !(await P.$('#pending')), `${width} 1. not refused: ${await text(P, '#form-error')}`);
    // 2. An https link with & in it: shown first, written, then a plain escaped link.
    await P.fill('#te-links', LINK); await P.click('#t-edit [type=submit]');
    check(/A made-up task: Edited \(links\)/.test(await text(P, '#pending')), `${width} 2. panel: ${await text(P, '#pending')}`);
    await write(); await go(P, BASE + '#/task/t-madeup01'); await settle(P, 'section.links');
    await linkOk('2. task');
    let r = await rec('crm/tasks/t-madeup01.json') || await rec('crm/board/tasks/t-madeup01.json');
    check(JSON.stringify(r?.refs) === JSON.stringify([LINK]) && JSON.stringify(r.history.at(-1).fields) === '["refs"]', `${width} 2. vault: ${JSON.stringify(r)}`);

    // 3. The initiative and the lead take a link the same way.
    await go(P, BASE + '#/initiative/i-madeup01'); await settle(P, 'main h1');
    await P.$eval('#i-edit-box', (d) => { d.open = true; }); await P.fill('#ie-links', LINK); await P.click('#i-edit [type=submit]'); await write();
    await go(P, BASE + '#/initiative/i-madeup01'); await settle(P, 'section.links'); await linkOk('3. initiative');
    await go(P, BASE + '#/company/o-madeup01'); await settle(P, 'main h1');
    await P.$eval('#edit-lead', (f) => { f.closest('details').open = true; }); await P.fill('#l-links', LINK); await P.click('#edit-lead [type=submit]'); await write();
    await go(P, BASE + '#/company/o-madeup01'); await settle(P, 'section.links'); await linkOk('3. lead');
    r = await rec('crm/leads/o-madeup01.json');
    check(JSON.stringify(r?.refs) === JSON.stringify([LINK]), `${width} 3. lead vault: ${JSON.stringify(r)}`);

    // Never fetched: no request went to the linked host.
    check(![...hosts].some((h) => h.endsWith('example.org')), `${width} a request went to the linked host: ${[...hosts].join(', ')}`);
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-refs (a javascript: link refused and named; an https link with & shown first, written, then an escaped text link, its host first in bold, with rel="noopener noreferrer nofollow", no referrer and a line for agents, on the task, initiative and lead pages; refs in the vault; history "links"; nothing fetched from the linked host; at 390 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
