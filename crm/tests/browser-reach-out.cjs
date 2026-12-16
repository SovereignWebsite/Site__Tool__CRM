// Browser check of F9, one reach-out decision per lead (crm/site/reach-out.mjs), in demo mode, at 1440 and 390 px: the
// Lead board leads with "Decide who to reach out to" (the first five, then all on #/board?decide=1), the consequences said
// before the choice; Later asks for a day and, once written, the lead leaves the list; Not now parks it; Reach out now opens
// Write to them on the person's page (a draft only); Today carries the same decisions. Axe, no sideways scroll.
//   node crm/tests/browser-reach-out.cjs   (built site at http://localhost:8765)
// By cl-2.crm.dev@dinis gen 2, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle, waitFor } = require('./lib/go.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const BASE = 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();

(async () => {
  const b = await chromium.launch();
  for (const width of [1440, 390]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const wide = async (where) => { const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} ${where}: page is ${sw} px wide`); };
    const axe = async (where) => { const ax = (await new AxeBuilder({ page: p }).analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`); check(!ax.length, `${width} ${where}: axe finds ${ax.join(', ')}`); };
    const rows = () => p.$$eval('#reach-out .ro-row', (r) => r.map((x) => x.dataset.org));
    const total = async () => Number(await text(p, '#reach-out-head .count')) || 0;

    // The board: the strip under the heading, the first five, the consequences, three choices each.
    await go(p, BASE + '#/board'); await settle(p, '#reach-out');
    const n = await total(), first = await rows();
    check(n >= 2, `${width} board: ${n} to decide`);
    check(first.length === Math.min(n, 5), `${width} board: ${first.length} rows shown of ${n}`);
    const lead = await text(p, '#reach-out > p.small');
    check(/makes a draft only, and you send it from Gmail/.test(lead) && /stays under Parked/.test(lead), `${width} board: consequences "${lead}"`);
    check(await p.$$eval('#reach-out .ro-row', (r) => r.every((x) => x.querySelector('[data-ronot]') && x.querySelector('.ro-later-form') && x.querySelector('.ro-actions a.button'))), `${width} board: a row lacks one of its three choices`);
    check(await p.$eval('#main h1 + #reach-out', () => true).catch(() => false), `${width} board: the strip is not right under the heading`);
    await wide('board'); await axe('board');
    if (n > 5) {
      check(await text(p, '#reach-out a[href="#/board?decide=1"]') === `All ${n} to decide`, `${width} board: no "All ${n} to decide" link`);
      await go(p, BASE + '#/board?decide=1'); await settle(p, '#reach-out');
      check((await rows()).length === n, `${width} decide=1: ${(await rows()).length} rows, not ${n}`);
    }

    // Later on the first row: a day a week on, what will be written, then the lead leaves the list.
    const a = first[0];
    await p.click(`.ro-row[data-org="${a}"] .ro-later > summary`);
    await p.click(`.ro-row[data-org="${a}"] .ro-later-form button[type=submit]`);
    await p.waitForSelector('#pending');
    check(/^Decide about .+ again later\?$/.test(await text(p, '#pending h2')), `${width} Later: question "${await text(p, '#pending h2')}"`);
    await wide('Later confirm');
    await p.click('#w-go');
    await waitFor(p, (o) => !document.querySelector('#pending') && !document.querySelector(`#reach-out .ro-row[data-org="${o}"]`), a, { timeout: 15000 }).catch(() => errors.push(`${width} Later: ${a} still on the list`));

    // Not now on the next row: parked, and gone from the list.
    await go(p, BASE + '#/board'); await settle(p, '#reach-out');
    const c = (await rows())[0];
    await p.click(`.ro-row[data-org="${c}"] [data-ronot]`);
    await p.waitForSelector('#pending');
    check(/^Not now: park .+\?$/.test(await text(p, '#pending h2')), `${width} Not now: question "${await text(p, '#pending h2')}"`);
    check(/stays under Parked/.test(await text(p, '#pending')), `${width} Not now: the consequence is not said before writing`);
    await p.click('#w-go');
    await waitFor(p, (o) => !document.querySelector('#pending') && !document.querySelector(`#reach-out .ro-row[data-org="${o}"]`), c, { timeout: 15000 }).catch(() => errors.push(`${width} Not now: ${c} still on the list`));
    await go(p, BASE + `#/company/${c}`); await settle(p, '#main h1');
    check(/Parked/.test(await text(p, '#main')), `${width} Not now: ${c} does not show Parked on its page`);

    // Reach out now: the person's page, Write to them open; nothing is sent from here.
    await go(p, BASE + '#/board'); await settle(p, '#reach-out');
    const href = await p.$eval('#reach-out .ro-row a.button[href*="?write=1"]', (x) => x.getAttribute('href')).catch(() => '');
    check(/^#\/person\/[^?]+\?write=1$/.test(href), `${width} Reach out now: link "${href}"`);
    if (href) {
      await go(p, BASE + href); await settle(p, '#main h1');
      const open = await p.$eval('#write-email', (f) => f.closest('details').open).catch(() => null);
      if (open === null) check(await p.$('#write-email-none') || /no email address|give them a company|add them to Contacts/i.test(await text(p, '#main')), `${width} Reach out now: no Write to them and no reason why`);
      else { check(open, `${width} Reach out now: Write to them is not open`); check(/Nothing is sent from here/.test(await text(p, '#write-email')), `${width} Reach out now: the draft-only line is missing`); }
      await wide('Reach out now');
    }

    // Today: the same decisions under Needs you, or Next for you pointing to them.
    await go(p, BASE + '#/today'); await settle(p, '#main h1');
    const today = await p.$$eval('#reach-out .ro-row', (r) => r.length), decide = await p.$('.next-for-you [data-next-act]') ? await text(p, '.next-for-you [data-next-act]') : '';
    check(today > 0 || /Decide/.test(decide), `${width} Today: no reach-out decision (${today} rows, next "${decide}")`);
    await wide('Today'); await axe('Today');
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-reach-out (board strip, five then all, consequences, Later, Not now, Reach out now opens a draft, Today, axe, no sideways scroll)');
  process.exit(errors.length ? 1 : 0);
})();
