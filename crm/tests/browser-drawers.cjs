// Ask and Feedback as one right-hand drawer slot (patch Y; Dinis Cruz, 8 Dec 2026 23:51 UTC, "push"; ux gen 4 section 15):
// from 1100 px the open drawer pushes the page aside by its width while the page keeps 680 px, and a wider one lies over it (patch Z); 641 to 1099 px it lies over it; one open at a time; the grip sets the width by keys (and is a separator);
// the width is kept per drawer in this browser; Escape closes and focus goes back to the button; on a phone a
// full-width sheet with the page's scroll locked.
//   node crm/tests/browser-drawers.cjs   (built site at http://localhost:8765, or CRM_BASE)
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

(async () => {
  const b = await chromium.launch();
  for (const width of [900, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]');
    // How far the page is pushed: the open drawer's width, once the page's main column ends left of the drawer (0 when closed).
    const pushed = () => p.evaluate(() => { const d = [...document.querySelectorAll('.drawer')].find((x) => x.isConnected && !x.hidden); if (!d || !document.body.classList.contains('drawer-open')) return 0;
      const w = Math.round(d.getBoundingClientRect().width), right = document.querySelector('main').getBoundingClientRect().right; return document.body.classList.contains('drawer-push') && right <= innerWidth - w + 0.5 ? w : -w; });
    const push = width >= 1100, wide = 420, E = (w) => (push ? w : -w); // pushed by w, or lying over the page (-w)
    // Ask opens and pushes the page by its width.
    await p.click('#ask-toggle'); await p.locator('#ask:not([hidden])').waitFor();
    check(await pushed() === E(wide), `${width}: Ask did not open at ${wide} px, ${push ? 'pushing' : 'over'} the page (${await pushed()})`);
    check(await p.getAttribute('#ask-toggle', 'aria-expanded') === 'true', `${width}: Ask's button not expanded`);
    // The grip: a separator; Left widens by 20, Home is the least, End the most (60% of the window).
    const grip = '#ask > .drawer-grip';
    check(await p.getAttribute(grip, 'role') === 'separator' && await p.getAttribute(grip, 'aria-orientation') === 'vertical', `${width}: the grip is not a vertical separator`);
    await p.focus(grip); await p.keyboard.press('ArrowLeft');
    check(await pushed() === E(wide + 20) && await p.getAttribute(grip, 'aria-valuenow') === String(wide + 20), `${width}: Left did not widen by 20 px`);
    await p.keyboard.press('Home'); check(await pushed() === E(320), `${width}: Home is not 320 px`);
    await p.keyboard.press('End'); check(await pushed() === -Math.floor(width * 0.6), `${width}: End is not the most, over the page (${await pushed()})`); // 60%: from 1100 px a width that leaves the page under 680 px lies over it (ux gen 4, patch Z)
    if (push) { for (let i = 0; i < 6 && await pushed() < 0; i++) await p.keyboard.press('ArrowRight'); const n = await pushed(); check(n > 0 && n <= width - 680, `${width}: narrowed to leave the page 680 px, it does not push again (${n})`); }
    await p.keyboard.press('Home');
    // Feedback opens in the same slot: Ask closes, the page is pushed by Feedback's own width.
    await p.click('#fb-open'); await p.locator('#fb-dialog.drawer').waitFor();
    check(await p.isHidden('#ask') && await p.getAttribute('#ask-toggle', 'aria-expanded') === 'false', `${width}: Ask stayed open beside Feedback`);
    check(await p.getAttribute('#fb-open', 'aria-expanded') === 'true' && await pushed() === E(wide), `${width}: Feedback did not open at its own width`);
    check(await p.evaluate(() => document.activeElement?.id) === 'fb-text', `${width}: focus not in Feedback's words`);
    await p.fill('#fb-text', 'a draft');
    // Escape closes; the page takes its width back; focus goes back to the button; the draft is kept.
    await p.keyboard.press('Escape'); await p.locator('#fb-dialog').waitFor({ state: 'detached' });
    check(await pushed() === 0 && await p.evaluate(() => document.activeElement?.id) === 'fb-open', `${width}: after Escape the page is still pushed or focus is not on Feedback`);
    // Ask again: the width dragged (here by keys) is kept, also after a reload.
    await p.reload(); await settle(p, 'header.bar nav a[href="#/me"]');
    await p.click('#ask-toggle'); await p.locator('#ask:not([hidden])').waitFor();
    check(await pushed() === E(320), `${width}: Ask's width was not kept (${await pushed()})`);
    await p.keyboard.press('Escape');
    check(await p.isHidden('#ask') && await pushed() === 0 && await p.evaluate(() => document.activeElement?.id) === 'ask-toggle', `${width}: Escape did not close Ask and give focus back`);
    await p.click('#fb-open'); await p.locator('#fb-dialog.drawer').waitFor();
    check(await p.inputValue('#fb-text') === 'a draft', `${width}: Feedback's draft was lost`);
    await ctx.close();
  }
  // Phone: a full-width sheet, no grip, the page's scroll locked behind it.
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.route(/sgraph\.ai/, (r) => r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => errors.push(`390: page error ${e.message}`));
  await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]');
  await p.click('#ask-toggle'); await p.locator('#ask:not([hidden])').waitFor();
  check(await p.$eval('#ask', (a) => Math.round(a.getBoundingClientRect().width)) === 390 && await p.isHidden('#ask > .drawer-grip'), '390: Ask is not a full-width sheet without a grip');
  check(await p.$eval('body', (x) => getComputedStyle(x).overflow) === 'hidden' && await p.$eval('body', (x) => x.classList.contains('drawer-sheet')), '390: the page behind the sheet scrolls or is pushed');
  await ctx.close(); await b.close();
  if (errors.length) { console.error('FAIL: browser-drawers\n- ' + errors.join('\n- ')); process.exit(1); }
  console.log('PASS: browser-drawers (over the page at 900, push at 1440 with 680 px kept, one at a time, grip keys and limits, width kept, Escape and focus, draft kept; phone sheet)');
})().catch((e) => { console.error(e); process.exit(1); });
