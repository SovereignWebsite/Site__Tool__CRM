// Browser check of a pending change away from its page (cl-4.crm.sherpa, walk 19, 3 Dec 2026): the "Log this action?"
// panel shows only on the page it was asked on; elsewhere one plain line under the title names the company and links
// back; after "Show what will be written", focus is on the panel's heading. Demo mode, made-up data, no network.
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
    // Away from the company: no panel, one line under the title, with the company's name (not its id) and a link back.
    await go(p, BASE + '#/today');
    check(!(await p.$('#pending')), `${width}: the panel follows the member to Today`);
    const line = await text('#pending-away');
    check(line === `Not written yet: log this action for ${company}. Back to it` || line === `Not written yet: reached before: log this anyway for ${company}. Back to it`, `${width}: the line reads "${line}" (company "${company}")`);
    check(!/\bo06\b/.test(line), `${width}: the line names the company by its id`);
    check(await p.evaluate(() => { const h = document.querySelector('#main h1'), l = document.querySelector('#pending-away'); return !!h && !!l && (h.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; }), `${width}: the line is not under the page's title`);
    check(await p.getAttribute('#pending-away a', 'href') === '#/company/o06', `${width}: the link does not go back to the company`);
    // Back to it: the panel again, Cancel clears it, and the line is gone everywhere.
    await p.click('#pending-away a'); await p.waitForSelector('#pending');
    check(await p.$eval('#a-sum', (i) => i.value) === 'Called about the follow-up (made up)', `${width}: back at the company, the draft is not in the form`);
    check(await p.$eval('#pending pre', (e) => e.tabIndex) === 0, `${width}: the panel's file listing cannot be reached by keyboard`);
    await p.click('#w-cancel'); await p.waitForSelector('#pending', { state: 'detached' });
    await go(p, BASE + '#/today');
    check(!(await p.$('#pending-away')), `${width}: the line stays after Cancel`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width}: ${sw} px wide`);
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-pending (panel only where asked; elsewhere a line under the title with the company name and a link back; focus on the panel heading; the draft back in the form; 390 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
