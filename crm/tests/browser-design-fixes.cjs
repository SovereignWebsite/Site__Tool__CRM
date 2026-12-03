// Browser check of three fixes from cl-4.crm.design's live check of Share it (3 Dec 2026, v0.1.256):
// - at 390 there is no floating Feedback button (design, 3 Dec: it is in the phone Menu); at 620 it never sits on text
//   once the page is scrolled to the end (footer included);
// - in dark mode with no theme chosen, the "Find someone" box takes the page's colours, not white;
// - the footer names the role ("the CRM team's conductor"), not a cl-1 agent.
// Made-up people; the vault service is never called.
//   node crm/tests/browser-design-fixes.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-4.crm.admin-dev, 3 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) for (const width of [390, 620, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 844 }, colorScheme: scheme });
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => errors.push(`${scheme} ${width}: page error ${e.message}`));
    await p.goto(BASE + '#/today'); await p.waitForSelector('#vaulthead .vh-name');
    // Share it's step 2 with seven made-up people (a search box past six), drawn by the page's own shareScreen.
    await p.evaluate(async () => {
      const CV = await import('./create.mjs');
      const code = (n) => `k1.${'A'.repeat(100 + n)}.${'B'.repeat(60)}.${'C'.repeat(4)}`, fp = (n) => `sha256:${String(n).repeat(16).slice(0, 16)}`;
      const known = CV.offerList(CV.mergeKnown(Array.from({ length: 7 }, (_, i) => ({ fp: fp(i + 1), code: code(i), name: `Person ${i + 1} (made up)`, kind: 'person', from: ['in a made-up vault'] }))), { peopleOnly: true });
      document.querySelector('main').innerHTML = CV.shareScreen({ vault: { id: 'v', name: 'Made-up vault', created: true }, known, shareFrom: true });
    });
    const at = `${scheme} ${width}`;
    const bg = await p.$eval('#cv-search', (e) => getComputedStyle(e).backgroundColor);
    const pageBg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    check(bg === pageBg, `${at}: "Find someone" is ${bg}, the page ${pageBg}`);
    const foot = await p.$eval('footer.foot', (e) => e.textContent.replace(/\s+/g, ' '));
    check(/work in progress by the CRM team's conductor/.test(foot) && !/cl-\d+\.conductor/.test(foot), `${at}: footer "${foot.slice(0, 120)}"`);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const covered = await p.evaluate(() => {
      const f = document.querySelector('.fb-fab'); if (!f || !f.getClientRects().length) return null;
      const r = f.getBoundingClientRect(), hits = [];
      for (const el of document.querySelectorAll('main *, footer, footer *')) {
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        for (const q of el.getClientRects()) if (q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) hits.push(el.textContent.trim().slice(0, 40));
      }
      return hits;
    });
    // Under 600 px no floating button at all (design, 3 Dec 2026): Feedback is in the phone Menu; the footer keeps its button.
    if (width === 390) {
      check(covered === null, `${at}: a floating Feedback button is shown`);
      check(await p.isVisible('#report-open'), `${at}: the footer's "Something wrong?" button is gone`);
      await p.click('#menu-toggle');
      check(await p.isVisible('header.bar nav .fb-nav'), `${at}: Feedback is not in the phone Menu`);
    }
    if (width === 620) check(Array.isArray(covered) && covered.length === 0, `${at}: the Feedback button covers ${JSON.stringify(covered)}`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${at}: ${sw} px wide`);
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-design-fixes (no floating Feedback under 600 px, Feedback in the Menu, clear at the end at 620; dark search box; footer names the role; light and dark, 390, 620 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
