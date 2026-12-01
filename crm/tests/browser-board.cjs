// Browser check of The Board (cl-1.crm.design's design, Site__Agent__Design c58a9af), in demo mode, at 1440 and 390 px:
// ?design=board shows a column per stage with the one-line answer; Move on a card asks in a sentence, with the file
// folded, and Write it moves the card; "Show as a table" goes back to The Day's table and is kept; no sideways scroll.
//   node crm/tests/browser-board.cjs   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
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

    await p.goto(BASE + '?design=board#/board'); await p.waitForSelector('.columns');
    check(await p.evaluate(() => document.documentElement.dataset.design) === 'board', `${width}: data-design is not board`);
    const stages = await p.$$eval('.columns section.col', (s) => s.length);
    check(stages >= 5, `${width}: ${stages} columns`);
    check(/^\d+ open deals?; \d+ (looks|look) stuck/.test(await text(p, '.board-answer')), `${width}: answer line "${await text(p, '.board-answer')}"`);
    await wide('The Board');

    // Move the first card of the first column with cards to the next stage.
    const sel = await p.$('select[data-move]');
    check(!!sel, `${width}: no Move select`);
    const org = await sel.getAttribute('data-move');
    const from = await p.$eval(`li.bcard[data-org="${org}"]`, (li) => li.closest('section.col').getAttribute('aria-labelledby'));
    const to = await sel.$$eval('option', (os) => os.find((o) => !o.selected).value);
    await sel.selectOption(to); await p.waitForSelector('#pending');
    const title = await text(p, '#pending h2'), summary = await text(p, '#pending .pending-summary');
    check(/^Move .+ from .+ to .+\?$/.test(title), `${width} Move: the question is "${title}"`);
    check(/^(Owner stays .+\.|It has no owner, so you become its owner \(.+\)\.)$/.test(summary), `${width} Move: the owner line is "${summary}"`);
    check(await text(p, '#pending details.pending-files > summary') === 'Show the file', `${width} Move: the file is not under "Show the file"`);
    check(await p.$eval('#pending details.pending-files', (d) => !d.open).catch(() => false), `${width} Move: the file is not folded`);
    check(!(await p.isVisible('#pending pre')), `${width} Move: raw file text is visible`);
    await wide('Move confirm');
    await p.click('#w-go'); await p.waitForSelector('.columns');
    const now = await p.$eval(`li.bcard[data-org="${org}"]`, (li) => li.closest('section.col').getAttribute('aria-labelledby')).catch(() => null);
    check(now === `col-${to}` && now !== from, `${width} Move: ${org} is in ${now}, not col-${to}`);

    await p.click('a.as-table'); await p.waitForSelector('table.grid');
    check(await p.evaluate(() => document.documentElement.dataset.design) === 'day', `${width}: Show as a table did not switch to The Day`);
    await p.goto(BASE + '#/board'); await p.waitForSelector('table.grid');
    check(!(await p.$('.columns')), `${width}: The Day's choice is not kept`);
    await wide('the table');
    await ctx.close();
  }
  await b.close();
  console.log('errors:', JSON.stringify(errors));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
