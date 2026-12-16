// Browser check of P2a, in demo mode with a made-up /data/pages.json, at 390 and 1440: the header's "About this page"
// opens a drawer for the page now open (Today, the Lead board, a person), not live first, his words as text, markup shown
// as text; it follows the page when the route changes and closes with Close; Admin lists the pages with their counts; a
// build without pages.json says so. Axe, no sideways scroll.   node crm/tests/browser-about-page.cjs
// By cl-2.crm.dev@dinis gen 2, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle, waitFor } = require('./lib/go.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const BASE = 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const it = (id, page, x) => ({ schema: 'crm.page-item/1', id, page, kind: 'story', title: `Made-up ${id}`, text: 'As the owner I should see this (made up).', scope: 'all', status: 'asked', source: { by: 'Dinis Cruz', at: '2026-12-15T14:57Z', where: 'a made-up session', words: 'made-up words' }, links: [{ kind: 'task', ref: 'F0' }], ...x });
const pg = (id, title, route, items) => ({ schema: 'crm.page/1', id, title, route, purpose: `What ${title} is for (made up).`, reads: [], owner: 'cl-2.crm.dev@dinis', counts: {}, items });
const DATA = { schema: 'crm.pages/1', pages: [
  pg('today', 'Today', '#/today', [it('today-0001', 'today'), it('today-0002', 'today', { status: 'live' })]),
  pg('board', 'Lead board', '#/board', [it('board-0001', 'board', { kind: 'bug', title: '<b>made-up</b> bug' })]),
  pg('person', 'A person', '#/person/:id', [it('person-0001', 'person', { kind: 'risk' })]),
  pg('admin', 'Admin', '#/admin', []),
] };

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.route('**/data/pages.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DATA) }));
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const wide = async (w) => { const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} ${w}: ${sw} px wide`); };
    const axe = async (w) => { const v = (await new AxeBuilder({ page: p }).analyze()).violations.map((x) => `${x.id} (${x.nodes.length})`); check(!v.length, `${width} ${w}: axe ${v.join(', ')}`); };
    const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();

    await go(p, BASE + '#/today'); await settle(p, '#about-toggle');
    check(await p.$eval('#about-toggle', (x) => x.getAttribute('aria-expanded') === 'false' && /About this page/.test(x.textContent)), `${width}: no About this page button`);
    await p.click('#about-toggle'); await p.waitForSelector('#about:not([hidden]) #about-h');
    check(/About this page: Today/.test(await text('#about-h')), `${width} today: heading "${await text('#about-h')}"`);
    check(/Not live yet 1/.test(await text('#about')) && /Made-up today-0001/.test(await text('#about')), `${width} today: not live first`);
    check(await p.$eval('#about-toggle', (x) => x.getAttribute('aria-expanded') === 'true'), `${width}: aria-expanded not true when open`);
    await wide('about today'); await axe('about today');

    await go(p, BASE + '#/board'); await waitFor(p, () => /Lead board/.test(document.querySelector('#about-h')?.textContent || ''), null, { timeout: 10000 }).catch(() => errors.push(`${width}: the drawer does not follow to the board`));
    check(/<b>made-up<\/b> bug/.test(await text('#about')) && !(await p.$('#about b')), `${width} board: markup not shown as text`);

    const person = await p.$eval('main a[href^="#/person/"]', (a) => a.getAttribute('href')).catch(() => null);
    if (person) { await go(p, BASE + person); await waitFor(p, () => /A person/.test(document.querySelector('#about-h')?.textContent || ''), null, { timeout: 10000 }).catch(() => errors.push(`${width}: the drawer does not follow to a person`)); }
    await p.click('#about-close'); await p.waitForSelector('#about', { state: 'hidden' });
    check(await p.evaluate(() => document.activeElement?.id === 'about-toggle'), `${width}: focus does not go back to the button on Close`);

    await go(p, BASE + '#/admin'); await settle(p, '#admin-pages');
    check(/3 not live yet of 4/.test(await text('#admin-pages')) && /Nothing recorded yet: Admin\./.test(await text('#admin-pages')), `${width} admin: ${(await text('#admin-pages')).slice(0, 160)}`);
    check(await p.$('#admin-pages a[href="#/board"]') !== null && await p.$('#admin-pages a[href="#/person/:id"]') === null, `${width} admin: links to plain routes only`);
    await wide('admin pages'); await axe('admin pages');
    await ctx.close();

    // A build with no pages.json.
    const c2 = await b.newContext({ viewport: { width, height: 900 } });
    await c2.route('**/data/pages.json', (r) => r.fulfill({ status: 404, body: '' }));
    const q = await c2.newPage();
    await go(q, BASE + '#/today'); await settle(q, '#about-toggle'); await q.click('#about-toggle'); await q.waitForSelector('#about:not([hidden])');
    check(/not in this build/.test((await q.textContent('#about')) || ''), `${width}: no pages.json is not said`);
    await c2.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-about-page (About this page on Today, board and a person, follows the route, text only, Close returns focus; Admin Pages counts and links; no pages.json said; axe; 390 and 1440)');
  process.exit(errors.length ? 1 : 0);
})();
