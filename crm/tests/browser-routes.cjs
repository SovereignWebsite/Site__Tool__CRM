// Browser check of moving between pages, at 390 and 1440 px, on the demo: an unknown route says "That page is not here"
// with links to Today and You (never the Lead board); each move to another page starts at its top with the focus on its
// h1; a redraw of the same page keeps the focus where it was; on Today the h1 comes first, before Next for you.
//   node crm/tests/browser-routes.cjs   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 700 } });
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(10000);
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();

    await go(p, BASE + '#/today'); await settle(p, 'ul.cards');
    const first = await p.$eval('#main', (m) => { const k = [...m.children].find((c) => !c.matches('#pending, .new-key, [hidden]')); return k ? k.tagName : ''; });
    check(first === 'H1', `${width} Today: the first thing in main is ${first}, not the h1`);

    await go(p, BASE + '#/' + 'x'.repeat(300)); await settle(p, 'main h1');
    check((await text('main code')).length <= 42 && /…$/.test(await text('main code')), `${width} long route: shown as "${(await text('main code')).slice(0, 60)}"`);
    check(await p.evaluate(() => document.documentElement.scrollWidth) <= width, `${width} long route: the page is wider than the screen`);
    for (const bad of ['#/nowhere', '#/board-old/x', '#/me2']) {
      await go(p, BASE + bad); await settle(p, 'main h1');
      check(await text('main h1') === 'That page is not here', `${width} ${bad}: h1 "${await text('main h1')}"`);
      check(!!(await p.$('main a.button[href="#/today"]')) && !!(await p.$('main a[href="#/me"]:not(.button)')), `${width} ${bad}: not Today as the button and You as a link`);
      check(!(await p.$('main .columns, main table.board')), `${width} ${bad}: the Lead board shows`);
    }

    // A long page, scrolled down, then a link to another page: the new page starts at the top, its h1 focused.
    await go(p, BASE + '#/contacts'); await settle(p, 'main table, main ul');
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.evaluate(() => { location.hash = '#/board'; });
    await p.locator('main h1').filter({ hasText: /Lead board|Board/ }).first().waitFor({ state: 'attached' });
    await p.waitForTimeout(300);
    check(await p.evaluate(() => window.scrollY) === 0, `${width} contacts to board: scrollY ${await p.evaluate(() => window.scrollY)}`);
    check(await p.evaluate(() => document.activeElement?.tagName === 'H1'), `${width} contacts to board: focus on ${await p.evaluate(() => document.activeElement?.tagName)}`);
    // The same page drawn again (a filter in the query) is a move too only if its path changes: a query alone keeps it.
    await p.evaluate(() => { window.scrollTo(0, 200); document.activeElement?.blur(); location.hash = '#/board?owner=x'; });
    await p.waitForTimeout(500);
    check(await p.evaluate(() => document.activeElement?.tagName !== 'H1'), `${width} board filter: the focus jumped to the h1`);
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.error('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS routes: h1 first on Today, unknown routes not here, top and focus on a move, a filter keeps its place, at 390 and 1440');
})().catch((e) => { console.error(e); process.exit(1); });
