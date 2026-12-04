// Notifications, slice 1, in the app (crm/site/notify.mjs; signed record 2026-12-04__crm-feature-requests-final, item 1).
// Two browsers and the stand-in vault service (lib/fake-vault-service.cjs). Pat makes a vault holding made-up records
// that name Sam: a comment tagging Sam, a task given to Sam, a blocker on it and a call request. Pat shares the vault
// with Sam's browser. Sam opens it: Today says how many are new and links to For you; For you lists them with New marks,
// fixed labels and links, and none of the records' text; after that visit nothing is new. Nothing is fetched from any
// host but this site and the vault service. All names and records are made up. At 390 and 1440.
//   node crm/tests/browser-notify.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-8.crm.vault-share@dinis, 4 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const { fakeVaultService } = require('./lib/fake-vault-service.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const TOKEN = 'made-up-token-of-pat', SECRET = 'MADE-UP TEXT THAT MUST NOT SHOW IN A NOTIFICATION';
function fakeWebAuthn() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } });
}
const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const service = fakeVaultService({ tokens: [TOKEN] });
    const hosts = new Set();
    const browser = async (name) => {
      const ctx = await b.newContext({ viewport: { width, height: 900 } });
      await ctx.addInitScript(fakeWebAuthn); await service.attach(ctx);
      const p = await ctx.newPage(); p.setDefaultTimeout(20000);
      p.on('pageerror', (e) => errors.push(`${width} ${name}: page error ${e.message}`));
      p.on('request', (r) => hosts.add(new URL(r.url()).host));
      await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name'); await p.fill('#li-name', name); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
      return p;
    };
    const A = await browser('Pat Maker'), B = await browser('Sam Member');
    const fpOf = (p) => p.evaluate(async () => (await (await import('./pki.js')).existingIdentity()).bundle.signing_fingerprint);
    const aFp = await fpOf(A), bFp = await fpOf(B);
    const bQr = await B.evaluate(async () => { const P = await import('./pki.js'); return P.publicQrText(await P.existingIdentity()); });

    // Pat makes the vault and writes made-up records naming Sam, through the vault library, then seals it to Sam.
    const sealed = await A.evaluate(async ({ token, aFp, bFp, bQr, SECRET }) => {
      const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js');
      const at = (h) => `2026-12-04T${String(h).padStart(2, '0')}:00:00Z`;
      const files0 = M.newVaultFiles({ owner: 'Pat Maker', at: at(6), name: 'Notify test (made up)', owner_fp: aFp, access: 'people' });
      const { key } = await V.createCrmVault(token, files0, { name: 'Notify test (made up)' });
      await ME.addVault(key, 'Notify test (made up)', 'crm', { created: true });
      const vid = key.split(':').pop(), vault = await V.openVault(key);
      let files = await V.readAll(vault), v = M.readVault(files);
      const put = (fs) => { for (const f of fs) files[f.path] = f.text; v = M.readVault(files); return fs; };
      const out = [];
      out.push(...put(M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at: at(6) })));
      for (const [id, name, fp] of [['p-pat00001', 'Pat Maker', aFp], ['p-sam00001', 'Sam Member', bFp]]) {
        const [f] = M.personFile(v, { id, name, email: '', org: 'o-madeup01', by: 'Pat Maker', at: at(6) });
        const rec = { ...f.record, keys: [{ fp, kind: 'browser', added_at: at(6) }] };
        out.push(...put([{ path: f.path, text: JSON.stringify(rec, null, 2) + '\n' }]));
      }
      out.push(...put(M.taskFile(v, { id: 't-madeup01', title: SECRET, stage: 'accepted', owner: 'Sam Member', owner_id: 'p-sam00001', at: at(7), by: 'Pat Maker' })));
      out.push(...put(M.commentFile(v, { id: 'c-madeup01', on: { type: 'task', id: 't-madeup01' }, kind: 'comment', text: SECRET, by: 'Pat Maker', by_id: 'p-pat00001', at: at(8), tagged: ['p-sam00001'] })));
      out.push(...put(M.commentFile(v, { id: 'c-madeup02', on: { type: 'task', id: 't-madeup01' }, kind: 'blocker', text: SECRET, by: 'Pat Maker', by_id: 'p-pat00001', at: at(9) })));
      out.push(...put(M.commentFile(v, { id: 'c-madeup03', on: { type: 'task', id: 't-madeup01' }, kind: 'call', text: SECRET, by: 'Pat Maker', by_id: 'p-pat00001', at: at(10), call: { with: ['p-sam00001'] } })));
      const errs = M.checkCrm(v); if (errs.length) return { error: errs.join('; ') };
      await V.writeFiles(vault, token, out.map(({ path, text }) => ({ path, text })));
      const s = await ME.sealVaultFor(bQr, vid, 'Notify test (made up)', { v, maker: 'person' });
      return { vid, qrText: s.qrText };
    }, { token: TOKEN, aFp, bFp, bQr, SECRET });
    check(!sealed.error && sealed.qrText, `${width} Pat could not make or share the vault: ${sealed.error || 'no code'}`);
    if (sealed.error) break;

    // Sam opens the code on You (comparing Pat's key), then the vault.
    await go(B, BASE + '#/me'); await settle(B, '#rc-text');
    await B.$eval('#rc-text', (t) => { for (let d = t.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; });
    await B.fill('#rc-text', sealed.qrText); await B.locator('#receive [type=submit]').click();
    await B.locator('.check-sender [data-sender="yes"]').click();
    await B.locator(`section.added [data-openv="${sealed.vid}"]`).click();
    await B.locator('main h1', { hasText: 'Welcome' }).waitFor({ timeout: 30000 }); await settle(B, 'main h1');

    // Today: how many are new, linking to For you.
    await go(B, BASE + '#/today'); await settle(B, 'main h1');
    const note = await text(B, '#notify-note');
    check(note === '4 new notifications for you →', `${width} Today's line: "${note}"`);
    // For you: the list, New marks, fixed labels and links, none of the records' text.
    await B.click('#notify-note'); await B.locator('section.notifications').waitFor(); await settle(B, 'section.notifications');
    const sec = await text(B, 'section.notifications');
    const items = await B.$$eval('.notify-list li', (ls) => ls.map((l) => ({ kind: l.className, href: l.querySelector('a')?.getAttribute('href'), text: l.textContent.replace(/\s+/g, ' ').trim() })));
    check(items.length === 4 && items.every((i) => i.text.startsWith('New ')), `${width} For you items: ${JSON.stringify(items)}`);
    check(JSON.stringify(items.map((i) => i.kind.replace('notify notify-', ''))) === JSON.stringify(['call', 'blocker', 'tag', 'assigned']), `${width} kinds: ${items.map((i) => i.kind).join(',')}`);
    check(items.every((i) => i.href === '#/task/t-madeup01'), `${width} links: ${items.map((i) => i.href).join(',')}`);
    check(!sec.includes(SECRET) && !sec.includes('Pat Maker'), `${width} a notification shows a record's text or a name`);
    check(/4 new since you last looked\./.test(sec), `${width} For you head: "${sec.slice(0, 120)}"`);
    // Seen: back on Today nothing is new; For you says so.
    await go(B, BASE + '#/today'); await settle(B, 'main h1');
    check(!(await B.$('#notify-note')), `${width} Today still says new after For you was opened`);
    await go(B, BASE + '#/for'); await settle(B, 'section.notifications');
    check((await text(B, 'section.notifications')).includes('Nothing new since you last looked.'), `${width} For you after a visit: "${(await text(B, 'section.notifications')).slice(0, 120)}"`);
    // The task's page opens from the link and shows the record there.
    await B.click('.notify-list li a'); await B.waitForURL(/#\/task\/t-madeup01$/);
    const stray = [...hosts].filter((h) => h !== new URL(BASE).host && h !== 'dev.send.sgraph.ai');
    check(!stray.length, `${width} fetched from other hosts: ${stray.join(', ')}`);
    await A.context().close(); await B.context().close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-notify (Today counts the new ones and links to For you; For you lists a call, a blocker, a tag and a task given, with New marks, fixed labels, links and no record text; seen after a visit; no other host; at 390 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
