// Browser check of S1 (F3, F13): the header search, live, at 390, 900 and 1440 on the demo. Typing shows grouped results as
// a listbox; arrows and Enter open one; Escape closes; Enter with no pick opens #/search?q=; the Lead board's search updates as
// you type and keeps the caret; nothing writes; no page scrolls sideways; axe finds nothing in the header and #main.
//   node crm/scripts/build-site.mjs && NODE_PATH=<folder with @axe-core/playwright@4.10.1>/node_modules:<playwright's node_modules> node crm/tests/browser-search.cjs
// Made-up data only. By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { waitFor } = require('./lib/go.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');

const BUILD = 'crm/_build/site', PORT = 8775, ORIGIN = `http://localhost:${PORT}`;
if (!fs.existsSync(path.join(BUILD, 'search-view.mjs'))) { console.log(`NOT RUN: no built site with search-view.mjs at ${BUILD} (run node crm/scripts/build-site.mjs first)`); process.exit(2); }
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: BUILD, stdio: 'ignore' });

let bad = 0;
const check = (tag, what, ok, more = '') => { console.log(tag, what, ok ? 'ok' : `FAIL ${more}`); if (!ok) bad++; };
const axeIds = async (page, sel) => (await new AxeBuilder({ page }).include(sel).analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);

(async () => {
  await new Promise((r) => setTimeout(r, 600));
  const browser = await chromium.launch();
  try {
    for (const width of [390, 900, 1440]) {
      const tag = `[${width}]`, ctx = await browser.newContext({ viewport: { width, height: 800 } }), p = await ctx.newPage(), writes = [], errors = [];
      p.on('request', (r) => { if (r.method() !== 'GET') writes.push(`${r.method()} ${r.url()}`); });
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(`${ORIGIN}/#/today`); await p.waitForSelector('#main h1');
      const menu = async () => { if (width < 641 && !(await p.locator('#tq').isVisible())) await p.click('.menu-toggle'); };
      if (width < 641) check(tag, 'on a phone the box waits in the Menu', !(await p.locator('#tq').isVisible()));
      await menu();
      check(tag, 'the header holds the search box', await p.locator('header #tq').isVisible());
      await p.fill('#tq', 'tom'); await p.waitForSelector('#tq-list:not([hidden]) [role=option]');
      const opts = await p.locator('#tq-list [role=option]').allTextContents();
      check(tag, 'typing shows results, a person first', /Tomás Quinn/.test(opts[0] || ''), JSON.stringify(opts.slice(0, 3)));
      check(tag, 'the box says it is open', (await p.getAttribute('#tq', 'aria-expanded')) === 'true');
      const ax = await axeIds(p, 'header'); check(tag, 'axe: nothing in the header with results open', !ax.length, ax.join(', '));
      await p.keyboard.press('ArrowDown');
      check(tag, 'an arrow marks the first result', (await p.getAttribute('#tq', 'aria-activedescendant')) === 'tq-o0');
      await p.keyboard.press('Enter'); await waitFor(p, () => location.hash.startsWith('#/person/') && /Tomás Quinn/.test(document.querySelector('#main h1')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
      check(tag, 'Enter opens their page', /^#\/person\//.test(await p.evaluate(() => location.hash)) && /Tomás Quinn/.test(await p.locator('#main h1').textContent()));
      await menu(); await p.fill('#tq', 'example'); await p.waitForSelector('#tq-list:not([hidden])');
      await p.keyboard.press('Escape');
      check(tag, 'Escape closes the results', await p.locator('#tq-list').isHidden());
      await p.fill('#tq', 'exam'); await p.waitForSelector('#tq-list:not([hidden])');
      // Type again and dismiss in the same turn, before the delayed redraw.
      await p.locator('#tq').evaluate(input => {
        input.value += 's';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      });
      check(tag, 'Escape leaves focus in search', await p.evaluate(() => document.activeElement.id === 'tq'));
      await p.waitForTimeout(250);
      check(tag, 'pending search stays collapsed', (await p.getAttribute('#tq', 'aria-expanded')) === 'false');
      check(tag, 'results stay hidden after the delay', await p.locator('#tq-list').isHidden());
      await menu(); await p.fill('#tq', 'example'); await p.waitForTimeout(250); await p.locator('#tq').press('Enter');
      await waitFor(p, () => location.hash.startsWith('#/search') && document.querySelector('#main h1')?.textContent === 'Search', null, { timeout: 5000 }).catch(() => {}); // the heading too: it is drawn just after the hash moves
      check(tag, 'Enter with no pick opens the results page', /^#\/search\?q=example$/.test(await p.evaluate(() => location.hash)) && (await p.locator('#main h1').textContent()) === 'Search');
      const a2 = await axeIds(p, '#main'); check(tag, 'axe: nothing on the results page', !a2.length, a2.join(', '));
      check(tag, 'no page scrolls sideways', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      // S2: the CRM mark goes home; home shows the vault's numbers, links and the search.
      await p.goto(`${ORIGIN}/#/today`); await p.waitForSelector('#main h1');
      await p.click('header .home-mark'); await waitFor(p, () => location.hash === '#/home' && document.querySelector('#main .home-tiles'), null, { timeout: 5000 }).catch(() => {});
      check(tag, 'S2: the CRM mark opens home', (await p.evaluate(() => location.hash)) === '#/home' && await p.locator('#main .home-tile').count() === 6);
      check(tag, 'S2: home links to Contacts and the Outbox', await p.locator('#main a.home-tile[href="#/contacts"]').count() === 1 && await p.locator('#main a.home-tile[href="#/outbox"]').count() === 1);
      const a3 = await axeIds(p, '#main'); check(tag, 'S2: axe on home', !a3.length, a3.join(', '));
      check(tag, 'S2: home does not scroll sideways', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      await p.fill('#sq', 'tom'); await p.click('#page-search button[type=submit]');
      await waitFor(p, () => location.hash === '#/search?q=tom', null, { timeout: 5000 }).catch(() => {});
      check(tag, 'S2: home\'s search opens the results', (await p.evaluate(() => location.hash)) === '#/search?q=tom');
      // F13: the Lead board's search as you type.
      await p.goto(`${ORIGIN}/#/board`); await p.waitForSelector('#bq');
      await p.click('#bq'); await p.keyboard.type('acm', { delay: 30 });
      await waitFor(p, () => /q=acm/.test(location.hash), null, { timeout: 5000 }).catch(() => {});
      check(tag, 'F13: the board filters as you type, and typing goes on', /q=acm/.test(await p.evaluate(() => location.hash)) && await p.evaluate(() => document.activeElement?.id === 'bq' && document.activeElement.selectionStart === 3));
      check(tag, 'nothing writes', !writes.length, writes.join(', '));
      check(tag, 'no page errors', !errors.length, errors.join(' | '));
      await ctx.close();
    }
  } finally { await browser.close(); server.kill(); }
  console.log(bad ? `${bad} FAILED` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
