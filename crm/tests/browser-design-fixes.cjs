// Browser check of three fixes from cl-4.crm.design's live check of Share it (3 Dec 2026, v0.1.256):
// - no floating Feedback button (design, 3 Dec: up to 640 px it is the Menu's last item), so nothing sits on the page's text;
//   the footer keeps "Something wrong?";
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
      const CV = await import('./create.mjs'), TT = await import('./tt.mjs'); // the page's own Trusted Types policy (K): a bare innerHTML is refused
      const code = (n) => `k1.${'A'.repeat(100 + n)}.${'B'.repeat(60)}.${'C'.repeat(4)}`, fp = (n) => `sha256:${String(n).repeat(16).slice(0, 16)}`;
      const known = CV.offerList(CV.mergeKnown(Array.from({ length: 7 }, (_, i) => ({ fp: fp(i + 1), code: code(i), name: `Person ${i + 1} (made up)`, kind: 'person', from: ['in a made-up vault'] }))), { peopleOnly: true });
      TT.setHTML(document.querySelector('main'), CV.shareScreen({ vault: { id: 'v', name: 'Made-up vault', created: true }, known, shareFrom: true }));
    });
    const at = `${scheme} ${width}`;
    const bg = await p.$eval('#cv-search', (e) => getComputedStyle(e).backgroundColor);
    const pageBg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    check(bg === pageBg, `${at}: "Find someone" is ${bg}, the page ${pageBg}`);
    // The search box's edge against the page: 3:1 at least (WCAG 1.4.11; design, 3 Dec 2026), here and in every theme.
    const edges = await p.evaluate(() => {
      const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
      const h = document.documentElement, was = h.dataset.theme, out = {};
      for (const t of [null, 'day', 'board', 'ledger', 'map', 'night']) {
        if (t) h.dataset.theme = t; else delete h.dataset.theme;
        out[t || 'system'] = ratio(getComputedStyle(document.querySelector('#cv-search')).borderTopColor, getComputedStyle(document.body).backgroundColor);
      }
      if (was) h.dataset.theme = was; else delete h.dataset.theme;
      return out;
    });
    for (const [t, r] of Object.entries(edges)) check(r >= 3, `${at} ${t}: the search box's edge is ${r.toFixed(2)}:1 against the page, under 3:1`);
    // No box round the people (design, 3 Dec 2026): no border, the legend a small heading, the agents line inside, last.
    const box = await p.evaluate(() => {
      const f = document.querySelector('fieldset.cv-people'), cs = getComputedStyle(f), lg = getComputedStyle(f.querySelector('legend'));
      const last = [...f.children].pop(), rows = f.querySelectorAll('.cv-row');
      return { border: ['Top', 'Right', 'Bottom', 'Left'].map((s) => cs[`border${s}Width`]).join(' '), legend: lg.fontWeight, lastIsLine: /Agents can't be added/.test(last.textContent),
        lineAfterRows: rows.length > 0 && (rows[rows.length - 1].compareDocumentPosition(last) & Node.DOCUMENT_POSITION_FOLLOWING) > 0 };
    });
    check(box.border === '0px 0px 0px 0px', `${at}: the people fieldset has a border (${box.border})`);
    check(Number(box.legend) >= 600, `${at}: the legend is not a small heading (weight ${box.legend})`);
    check(box.lastIsLine && box.lineAfterRows, `${at}: the agents line is not inside the fieldset under the last row`);
    check(await p.$eval('.cv-row', (r) => getComputedStyle(r).display) === 'grid', `${at}: Share it's rows lost their grid`);
    const foot = await p.$eval('footer.foot', (e) => e.textContent.replace(/\s+/g, ' '));
    check(/work in progress by the CRM team's conductor/.test(foot) && !/cl-\d+\.conductor/.test(foot), `${at}: footer "${foot.slice(0, 120)}"`);
    check(!(await p.$('.fb-fab')), `${at}: a floating Feedback button is there`);
    check(await p.isVisible('#report-open'), `${at}: the footer's "Something wrong?" button is gone`);
    if (width < 641) { await p.click('#menu-toggle'); check(await p.isVisible('header.bar nav .fb-nav'), `${at}: Feedback is not in the phone Menu`); }
    else check(await p.isVisible('#fb-open'), `${at}: the header Feedback button is not shown`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${at}: ${sw} px wide`);
    // The follow-up form's tick list (design, 3 Dec 2026): the same look, no box, one person per row, 44 px each.
    await p.goto(BASE + '#/company/o02'); await p.waitForSelector('section.comments'); await p.click('#c-add summary');
    const tl = await p.$eval('fieldset[data-ticks="c-tag"]', (f) => {
      const cs = getComputedStyle(f), rows = [...f.querySelectorAll('label.tick')].map((l) => l.getBoundingClientRect());
      return { border: ['Top', 'Right', 'Bottom', 'Left'].map((s) => cs[`border${s}Width`]).join(' '), legend: getComputedStyle(f.querySelector('legend')).fontWeight,
        box: [...f.querySelectorAll('label.tick input[type=checkbox]')].every((i) => { const r = i.getBoundingClientRect(); return Math.round(r.width) === 20 && Math.round(r.height) === 20; }),
        n: rows.length, oneEach: rows.every((r, i) => i === 0 || r.top >= rows[i - 1].bottom - 0.5), minH: Math.min(...rows.map((r) => r.height)) };
    });
    check(tl.border === '0px 0px 0px 0px' && Number(tl.legend) >= 600, `${at} follow-up: boxed (${tl.border}) or the legend not a heading (${tl.legend})`);
    check(tl.box, `${at} follow-up: a checkbox is not 20 px, as Share it's`);
    check(tl.n > 1 && tl.oneEach && tl.minH >= 44, `${at} follow-up: ${tl.n} people, one per row ${tl.oneEach}, smallest row ${tl.minH} px`);
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-design-fixes (no floating Feedback, in the Menu up to 640 px, footer button kept; dark search box with a 3:1 edge in every theme; no box round a tick list, one person per row; footer names the role; light and dark, 390, 620 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
