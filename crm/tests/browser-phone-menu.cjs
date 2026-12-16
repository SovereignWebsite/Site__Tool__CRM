// Browser check of row 28, the ChatGPT team's Site__Tool__CRM PRs #10 and #11 folded onto the stack (demo mode):
//   390 px: the Menu toggle's aria-expanded and its name (its text) follow the menu; aria-controls names the links and the
//   search, which exist; Escape closes it and focus is back on the toggle; going to a page closes it; the search shows
//   before the links; result rows are at least 44 px; the list is at most half the screen; no sideways scroll; axe.
//   1440 px: no toggle shown, Escape in the bar changes nothing, axe.
//   node crm/tests/browser-phone-menu.cjs   (built site at http://localhost:8765)
// By cl-2.crm.dev@dinis gen 3, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle, waitFor } = require('./lib/go.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const BASE = 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const axe = async (p, at) => { const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa']).analyze(); for (const v of r.violations) errors.push(`${at}: axe ${v.id} (${v.nodes.length})`); };
const toggle = (p) => p.$eval('#menu-toggle', (t) => ({ expanded: t.getAttribute('aria-expanded'), name: t.textContent.trim(), label: t.getAttribute('aria-label'), controls: (t.getAttribute('aria-controls') || '').split(/\s+/).filter(Boolean).map((id) => !!document.getElementById(id)) }));

(async () => {
  const b = await chromium.launch();
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), at = '390';
    p.on('pageerror', (e) => errors.push(`${at}: page error ${e.message}`));
    await go(p, BASE + '#/today'); await settle(p, 'main h1');
    let t = await toggle(p);
    check(t.expanded === 'false' && t.name === 'Menu' && t.label === null, `${at}: closed toggle reads ${JSON.stringify(t)}`);
    check(t.controls.length === 2 && t.controls.every(Boolean), `${at}: aria-controls names ${JSON.stringify(t.controls)}`);
    await p.click('#menu-toggle');
    t = await toggle(p);
    check(t.expanded === 'true' && t.name === 'Close menu', `${at}: open toggle reads ${JSON.stringify(t)}`);
    const y = await p.evaluate(() => ({ search: document.querySelector('#top-search').getBoundingClientRect().top, nav: document.querySelector('header.bar nav').getBoundingClientRect().top }));
    check(y.search < y.nav, `${at}: the search (${y.search}) is not above the links (${y.nav})`);
    await axe(p, `${at} menu open`);
    // Results: 44 px rows, the list at most half the screen.
    await p.fill('#tq', 'a');
    await waitFor(p, () => document.querySelectorAll('#tq-list [role="option"]').length > 0, null, { timeout: 10000 }).catch(() => errors.push(`${at}: no search results for "a"`));
    const rows = await p.$$eval('#tq-list [role="option"]', (xs) => xs.map((x) => x.getBoundingClientRect().height));
    check(rows.length && rows.every((h) => h >= 44), `${at}: result rows ${rows.map(Math.round).join(', ')} px`);
    const list = await p.$eval('#tq-list', (l) => l.getBoundingClientRect().height);
    check(list <= 844 / 2 + 1, `${at}: the list is ${Math.round(list)} px tall`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= 390, `${at}: page is ${sw} px wide`);
    await p.fill('#tq', '');
    // Escape closes the menu and focus goes back to the toggle.
    await p.focus('header.bar nav a[href="#/board"]'); await p.keyboard.press('Escape');
    t = await toggle(p);
    check(t.expanded === 'false' && t.name === 'Menu', `${at}: after Escape the toggle reads ${JSON.stringify(t)}`);
    check(!(await p.evaluate(() => document.body.classList.contains('menu-open'))), `${at}: Escape left the menu open`);
    check(await p.evaluate(() => document.activeElement?.id === 'menu-toggle'), `${at}: after Escape focus is on ${await p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName)}`);
    // Going to a page closes it, and the toggle says so.
    await p.click('#menu-toggle'); await p.click('header.bar nav a[href="#/board"]'); await settle(p, 'main h1');
    t = await toggle(p);
    check(t.expanded === 'false' && t.name === 'Menu', `${at}: after choosing a page the toggle reads ${JSON.stringify(t)}`);
    await axe(p, `${at} menu closed`);
    await ctx.close();
  }
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage(), at = '1440';
    p.on('pageerror', (e) => errors.push(`${at}: page error ${e.message}`));
    await go(p, BASE + '#/today'); await settle(p, 'main h1');
    check(!(await p.isVisible('#menu-toggle')), `${at}: the Menu toggle shows`);
    await p.focus('header.bar nav a[href="#/board"]'); await p.keyboard.press('Escape');
    check(await p.evaluate(() => document.activeElement?.getAttribute('href') === '#/board'), `${at}: Escape moved focus off the link`);
    await axe(p, at);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-phone-menu (390: aria-expanded and name follow the menu, aria-controls real, Escape closes and returns focus, a page closes it, search above the links, 44 px results, list at most half the screen, axe; 1440: no toggle, axe)');
  process.exit(errors.length ? 1 : 0);
})();
