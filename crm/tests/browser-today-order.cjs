// Browser check of PR #3 item 2 (the ChatGPT team's design review, Site__Tool__CRM PR #3, 952a053): Today's reading order
// in the demo, at 1440 and 390 px, light and dark.
//   First visit: the yellow strip and the invitation (Open my invitation) are on screen without scrolling.
//   Returning (after leaving Today): the invitation is one quiet line; Decide is on screen without scrolling and is the
//   first filled button in the page; Next for you leads the main column; Needs you's heading names what it counts; the
//   demo band is one quiet line; axe.
//   node crm/tests/browser-today-order.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.dev@dinis gen 3, 17 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const onScreen = (p, sel) => p.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }).catch(() => false);

(async () => {
  const b = await chromium.launch();
  for (const [width, scheme] of [[1440, 'light'], [390, 'light'], [1440, 'dark'], [390, 'dark']]) {
    const ctx = await b.newContext({ viewport: { width, height: width > 600 ? 900 : 844 }, colorScheme: scheme }), p = await ctx.newPage(), at = `${width} ${scheme}`;
    p.on('pageerror', (e) => errors.push(`${at}: page error ${e.message}`));
    await go(p, BASE + '#/today'); await settle(p, '.next-for-you');
    check(await onScreen(p, '#banner'), `${at} first: the demo strip is not on screen`);
    check(await onScreen(p, '.welcome a[href="#/me"]'), `${at} first: the invitation is not on screen`);
    await go(p, BASE + '#/board'); await go(p, BASE + '#/today'); await settle(p, '.next-for-you', '.dash-you h2');
    check(!(await p.$('.welcome')) && /Invited\? Open my invitation/.test(await p.textContent('.welcome-line').catch(() => '')), `${at} returning: the invitation is not one line`);
    check(await onScreen(p, '.next-for-you .button, .next-for-you button'), `${at} returning: Decide is not on screen`);
    const first = await p.$eval('#main', (m) => { const x = [...m.querySelectorAll('a.button, button')].find((e) => e.offsetParent && !e.classList.contains('quiet') && getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)'); return x ? x.textContent.trim() : ''; });
    check(/^Decide/.test(first), `${at} returning: the first filled button is "${first}"`);
    check(await p.$eval('#main', (m) => m.querySelector('h1 + .next-for-you') !== null && !m.classList.contains('has-nfy')), `${at}: Next for you does not lead the main column`);
    const h = (await p.textContent('.dash-you h2')).replace(/\s+/g, ' ').trim();
    check(/^\d+ (follow-ups?|drafts? waiting|overdue steps?|steps? coming up)( and |, )?.* for \S/.test(h), `${at}: Needs you's heading is "${h}"`);
    check(await p.$eval('#vaulthead', (e) => e.classList.contains('vh-demo') && e.getBoundingClientRect().height < 60), `${at}: the demo band is not one quiet line`);
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at}: sideways scroll`);
    for (const v of (await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations) errors.push(`${at}: axe ${v.id} (${v.nodes.length})`);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-today-order (first visit: strip and invitation on screen; returning: one-line invitation, Decide on screen and the first filled button, Next for you leads, Needs you names its scope, quiet demo band; axe; 1440 and 390, light and dark)');
  process.exit(errors.length ? 1 : 0);
})();
