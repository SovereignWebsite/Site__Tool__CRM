// Browser check of the fixes from cl-1.crm.sherpa's cold walk 01 (org-task0020), in demo mode, at 390, 375 and 320 px:
// no sideways scroll on Today, You and Open with a vault key (and, at 320 px with a wider font, on every page); the invite button's label and wrapping; no copy failure
// straight after Log in; Open with a vault key off the menu, linked from You, with the line for invitees; the paste box.
//   node crm/tests/browser-coldwalk.cjs <out-folder>   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go } = require('./lib/go.cjs'); // waits for the page asked for, not the previous page's heading
const path = require('path');
const fs = require('fs');
const BASE = 'http://localhost:8765/';
const OUT = process.argv[2] || null;
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 375, 320]) {
    const ctx = await b.newContext({ viewport: { width, height: 800 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const wide = async (where) => { const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} ${where}: page is ${sw} px wide`); };

    await p.goto(BASE + '#/today'); await p.waitForSelector('.welcome-ways a.button', { timeout: 15000 });
    const label = (await p.textContent('.welcome-ways a.button')).trim();
    check(label === 'Open my invitation', `${width} Today: invite button says "${label}"`);
    check(await p.evaluate(() => getComputedStyle(document.querySelector('.welcome-ways a.button')).whiteSpace) === 'normal', `${width} Today: invite button does not wrap`);
    await wide('Today');
    if (OUT && width === 320) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, 'today-320.png') }); }

    const menu = await p.$$eval('header.bar nav a', (as) => as.map((a) => a.textContent.trim()));
    // Open with a vault key is a quiet link on You, not in the menu (org-task0038).
    check(!menu.includes('Open with a vault key') && !menu.includes('Open your vault') && menu.includes('You'), `${width} menu: ${menu.join(', ')}`);

    await go(p, BASE + '#/open');
    check((await p.textContent('h1')).trim() === 'Open with a vault key', `${width} open page title`);
    check(/Invited by someone\?/.test(await p.textContent('main')), `${width} open page: no line for invitees`);
    await wide('Open with a vault key');

    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name');
    await p.fill('#li-name', 'Sam Sample'); await p.click('#login button[type=submit], #login [type=submit]');
    await p.waitForSelector('img.qr', { timeout: 30000 }); await p.waitForTimeout(800);
    const status = ((await p.textContent('#copy-status').catch(() => '')) || '').trim();
    check(status === '', `${width} You: after Log in the copy status says "${status}"`);
    check(/^Do this in the browser you will use the CRM in: Dinis sends back a link that opens only in this browser\.$/.test(((await p.textContent('.device-note').catch(() => '')) || '').trim()), `${width} You: the same-device line`);
    check((await p.$$('.device-note')).length === 1, `${width} You: not exactly one same-device line`);
    check(!!(await p.$('.open-link a[href="#/open"]')), `${width} You: no quiet link to Open with a vault key`);
    // A code sealed to another browser's key: a plain reason with both fingerprints (org-task0026).
    const other = JSON.stringify({ v: 1, kind: 'pki.sgit.ai/qr/sealed/v1', to: 'sha256:0123456789abcdef', code: 'm1.0123456789abcdef.AAAA.AAAA.AAAA' });
    // Step 3 is folded until the key is sent (org-task0032): open it to paste.
    if (!(await p.$eval('details.step3', (d) => d.open))) await p.click('details.step3 > summary');
    await p.fill('#rc-text', other); await p.click('#receive [type=submit]');
    await p.locator('#rc-status').filter({ hasText: /Not opened/ }).first().waitFor({ state: 'attached', timeout: 15000 }).catch(() => {}); // a locator: CI's Playwright 1.49 polls waitForFunction with eval, which the CSP refuses
    const why = ((await p.textContent('#rc-status')) || '').trim();
    check(/^Not opened: This code was made for another browser's key \(sha256:0123456789abcdef\), not this browser's \(sha256:[0-9a-f]{16}\)\./.test(why), `${width} other key: "${why}"`);
    await wide('You, logged in');
    if (OUT && width === 320) await p.screenshot({ path: path.join(OUT, 'you-320.png'), fullPage: true });

    await p.fill('#rc-text', ''); await p.click('#receive [type=submit]');
    check(/^Paste the link Dinis sent you first\.$/.test(((await p.textContent('#rc-status')) || '').trim()), `${width} paste box: empty input message`);
    await p.fill('#rc-text', 'hello, here is the thing'); await p.click('#receive [type=submit]');
    check(/^That is not a link or code from Dinis\. Copy the whole link from their message and paste it again\.$/.test(((await p.textContent('#rc-status')) || '').trim()), `${width} paste box: not-a-code message`);
    await ctx.close();
  }
  // The same at 320 px with a wider font, as on CI's runner, where the page falls back to DejaVu Sans: a label that cannot
  // wrap shows up only there (the footer's report button made every page 328 px wide, 1 Dec 2026). bypassCSP lets the
  // test add the font rule; the page's own CSP is unchanged.
  {
    const ctx = await b.newContext({ viewport: { width: 320, height: 800 }, bypassCSP: true });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`wide font: page error ${e.message}`));
    await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'html body, html body * { font-family: "DejaVu Sans", Verdana, sans-serif !important; }'; document.head.append(s); }));
    for (const h of ['#/today', '#/open', '#/me', '#/board', '#/hot', '#/follow-ups', '#/contacts', '#/people', '#/outbox', '#/threads', '#/company/o01', '#/for', '#/import', '?design=board#/board']) {
      await go(p, BASE + h); await p.waitForTimeout(300);
      const sw = await p.evaluate(() => document.documentElement.scrollWidth);
      check(sw <= 320, `320 wide font ${h}: page is ${sw} px wide`);
    }
    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name'); await p.fill('#li-name', 'Sam Sample'); await p.click('#login [type=submit]');
    await p.waitForSelector('img.qr', { timeout: 30000 }); await p.waitForTimeout(500);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    check(sw <= 320, `320 wide font You, logged in: page is ${sw} px wide`);
    await ctx.close();
  }
  await b.close();
  console.log('errors:', JSON.stringify(errors));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
