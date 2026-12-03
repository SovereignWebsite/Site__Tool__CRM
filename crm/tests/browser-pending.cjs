// Browser check of a pending change left unanswered (cl-4.crm.sherpa, walk 19; cl-4.crm.design's ruling, 3 Dec 2026):
// after "Show what will be written", focus is on the panel's heading; leaving the company page drops the "Log this
// action?" panel (nothing follows the member, no id anywhere); coming back, the draft is in the form again.
// Demo mode, made-up data, no network.
//   node crm/tests/browser-pending.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-4.crm.admin-dev, 3 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go } = require('./lib/go.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } }); await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(20000);
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`)); p.on('dialog', (d) => d.accept('Ana Example'));
    const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    await p.goto(BASE + '#/company/o06'); await p.waitForSelector('#log-action');
    const company = await text('#main h1');
    await p.click('#me');
    await p.fill('#a-sum', 'Called about the follow-up (made up)');
    await p.click('#log-action button[type=submit]'); await p.waitForSelector('#pending');
    check(await p.evaluate(() => document.activeElement === document.querySelector('#pending h2')), `${width}: focus is not on the panel's heading after "Show what will be written"`);
    // Away from the company: no panel and no line about it, anywhere.
    await go(p, BASE + '#/today');
    check(!(await p.$('#pending')) && !(await p.$('#pending-away')), `${width}: the change follows the member to Today`);
    check(!/\bo06\b|Log this action/.test(await text('#main')), `${width}: Today mentions the dropped change`);
    // Coming back: no panel, and the draft is in the form again.
    await go(p, BASE + '#/company/o06'); await p.waitForSelector('#log-action');
    check(!(await p.$('#pending')), `${width}: the dropped change came back as a panel`);
    check(await p.$eval('#a-sum', (i) => i.value) === 'Called about the follow-up (made up)', `${width}: the draft is not in the form`);
    // Once refilled, it is used up: away and back again, the form is fresh.
    await go(p, BASE + '#/today'); await go(p, BASE + '#/company/o06'); await p.waitForSelector('#log-action');
    check(await p.$eval('#a-sum', (i) => i.value) === '', `${width}: the draft came back twice`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width}: ${sw} px wide`);
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-pending (focus on the panel heading; leaving drops the change; the draft back in the form once; 390 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
