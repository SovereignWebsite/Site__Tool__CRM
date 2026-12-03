// Browser check from cl-4.crm.sherpa's walk 20 (part 1) and cl-4.crm.design's calls (3 Dec 2026): a fresh browser
// with a key and no vault is offered, quietly, to start its own team ("Starting your own team instead? Make a new
// vault", under the three steps, to #/create); and step 3 says "open it in this browser", not "on this phone", at
// every width. Made-up name; the vault service is never called.
//   node crm/tests/browser-you-newteam.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-4.crm.admin-dev, 3 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
      Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } }); });
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name');
    check(!/on this phone|on the device/i.test(await text('main')) && /Three steps, all in this browser\./.test(await text('main')), `${width}: the logged-out You does not say "Three steps, all in this browser."`); await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]');
    await p.waitForSelector('img.qr', { timeout: 30000 });
    const line = await text('.new-team');
    check(line === 'Starting your own team instead? Make a new vault', `${width}: the line reads "${line}"`);
    check(await p.getAttribute('.new-team a', 'href') === '#/create', `${width}: the line does not link to #/create`);
    check(await p.evaluate(() => { const t = document.querySelector('section.take'), l = document.querySelector('.new-team'); return !!t && !!l && (t.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; }), `${width}: the line is not under the three steps`);
    check(await p.$eval('.new-team', (e) => e.classList.contains('muted') && e.classList.contains('small') && !e.querySelector('.button')), `${width}: the line is not quiet`);
    check(await text('.device-note') === 'Do this in the browser you will use the CRM in: Dinis sends back a link that opens only in this browser.', `${width}: step 2 note reads "${await text('.device-note')}"`);
    const take = await p.$eval('section.take', (s) => s.textContent.replace(/\s+/g, ' '));
    check(!/on this phone/i.test(take) && /open it in this browser/.test(take) && /Open the link .+ sent you in this browser\./.test(take), `${width}: step 3 reads "${take.slice(0, 220)}"`);
    await p.click('.new-team a'); await p.locator('h1', { hasText: 'Name your vault' }).waitFor();
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width}: ${sw} px wide`);
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-you-newteam (the quiet Make a new vault line under the steps, to #/create; "open it in this browser"; 390 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
