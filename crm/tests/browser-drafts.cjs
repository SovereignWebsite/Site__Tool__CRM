// Browser check for QA-004 and QA-003 (cl-1.crm.qa; org-task0027), in demo mode, at 390 and 320 px: every "Review the
// draft" button, draft badge and company draft link opens the draft here (#/draft/<person>), each shows its subject and
// text, no link leads to the Email Cell's old send.html, the invite button on Today fits a 320 px screen, no page error.
//   node crm/tests/browser-drafts.cjs   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go } = require('./lib/go.cjs'); // waits for the page asked for, not the previous page's heading
const BASE = 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 320]) {
    const ctx = await b.newContext({ viewport: { width, height: 800 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const links = new Set();
    const collect = async (where) => {
      const hrefs = await p.$$eval('a', (as) => as.map((a) => a.getAttribute('href') || ''));
      for (const h of hrefs) { if (/email-cell\.agenticcells\.site\/app\/send/.test(h)) errors.push(`${width} ${where}: a link to the old send.html (${h})`); if (h.startsWith('#/draft/')) links.add(h); }
    };
    await go(p, BASE + '#/today');
    const btn = await p.$('.welcome-ways a.button');
    if (btn) { const r = await btn.boundingBox(); check(r && r.x >= 0 && r.x + r.width <= width, `${width} Today: the invite button runs off the screen (QA-003)`); }
    check(await p.evaluate(() => document.documentElement.scrollWidth) <= width, `${width} Today: sideways scroll`);
    await collect('Today');
    check(await p.$$eval('.card-actions a.button', (as) => as.some((a) => a.textContent.trim() === 'Review the draft')), `${width} Today: no "Review the draft" button`);
    await p.goto(BASE + '#/board'); await p.waitForSelector('table.grid'); await collect('board');
    const orgs = await p.$$eval('table.grid td:first-child > a', (as) => as.map((a) => a.getAttribute('href')));
    for (const o of orgs) { await go(p, BASE + o); await collect(o); }
    check(links.size >= 7, `${width}: only ${links.size} draft links found (the demo has 7 drafts with a person)`);
    for (const l of links) {
      await go(p, BASE + l);
      check((await p.textContent('h1')).trim() === 'Review the draft', `${width} ${l}: not the draft page`);
      check(((await p.textContent('pre.draft-text').catch(() => '')) || '').trim().length > 20, `${width} ${l}: no draft text`);
      check(await p.evaluate(() => document.documentElement.scrollWidth) <= width, `${width} ${l}: sideways scroll`);
    }
    await ctx.close();
  }
  await b.close();
  console.log('errors:', JSON.stringify(errors));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
