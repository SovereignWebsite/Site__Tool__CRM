// Browser check of the lead follow-up screens in the demo (org-task0025), at 390 and 1440 px: a company's Comments with
// an open blocker, Mark resolved, Book the call on an asked call, a new blocker with a tag; Initiatives (the list, starting one,
// a lead joining and leaving, the initiative's page). Every write goes through the panel's plain summary and Write it.
//   node crm/tests/browser-followup.cjs [out-folder]   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const BASE = 'http://localhost:8765/';
const OUT = process.argv[2] || null;
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    const p = await ctx.newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    p.on('dialog', (d) => { errors.push(`${width}: unexpected dialog "${d.message()}"`); d.dismiss(); });
    const wide = async (where) => { const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} ${where}: page is ${sw} px wide`); };
    const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    const shot = async (name) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, `${name}-${width}.png`), fullPage: true }); } };
    const write = async (where) => {
      await p.waitForSelector('#pending');
      check(await p.$eval('#pending details.pending-files', (d) => !d.open).catch(() => false), `${width} ${where}: the files are not folded under a summary`);
      await p.click('#w-go'); await p.locator('#pending').waitFor({ state: 'detached' }); // a locator, not waitForFunction: CI's Playwright 1.49 polls that with eval, which the CSP refuses
    };

    // An open blocker on a company, marked resolved.
    await p.goto(BASE + '#/company/o02'); await p.waitForSelector('section.comments');
    check(/1 open blocker/.test(await text('section.comments')), `${width} o02: no "1 open blocker"`);
    check(/^Open blocker Owner B/.test(await text('#c-c-demo01 .c-head')), `${width} o02: the badge does not come first as "Open blocker"`);
    await wide('company comments'); await shot('company-comments');
    await p.click('#c-c-demo01 [data-c-as="resolved"]');
    check(await p.$eval('#c-add', (d) => d.open), `${width} Mark resolved: the form does not open`);
    check(/^Replying to Owner B/.test(await text('#c-replying')), `${width} Mark resolved: no "Replying to Owner B"`);
    check(await p.$eval('#c-kind', (s) => s.value) === 'resolved', `${width} Mark resolved: the kind is not resolved`);
    await p.fill('#c-text', 'Review passed (made up).');
    await p.click('#c-form button[type=submit]');
    await p.waitForSelector('#pending');
    check(/Marks it resolved, by Owner A/.test(await text('#pending .pending-summary')), `${width} resolve: the summary says "${await text('#pending .pending-summary')}"`);
    await write('resolve');
    await p.waitForSelector('section.comments');
    check(!/open blocker/.test(await text('section.comments > p.warn')), `${width} o02: the blocker is still open after Mark resolved`);
    check(/^Blocker Owner B/.test(await text('#c-c-demo01 > .c-head')), `${width} o02: the blocker's badge did not change`);
    check(/Review passed/.test(await text('#c-c-demo01 .replies')), `${width} o02: the resolution is not under the blocker`);

    // A new blocker with a tag (the demo has no team members, so everyone is listed).
    await p.click('#c-add summary');
    check(/everyone is listed/.test(await text('fieldset[data-ticks="c-tag"] legend')), `${width} tags: the legend does not say everyone is listed`);
    await p.selectOption('#c-kind', 'blocker');
    await p.fill('#c-text', 'Their budget closes in December (made up).');
    await p.check('fieldset[data-ticks="c-tag"] input[value="p02"]');
    await p.click('#c-form button[type=submit]');
    await p.waitForSelector('#pending');
    check(/A blocker, open until someone marks it resolved/.test(await text('#pending .pending-summary')), `${width} new blocker: summary "${await text('#pending .pending-summary')}"`);
    check(/Tagged: Inês Haddad/.test(await text('#pending .pending-summary')), `${width} new blocker: the tag is not in the summary`);
    await write('new blocker');
    await p.waitForSelector('section.comments');
    check(/1 open blocker/.test(await text('section.comments > p.warn')), `${width} o02: the new blocker is not open`);

    // An asked call, booked.
    await p.goto(BASE + '#/company/o03'); await p.waitForSelector('section.comments');
    check(/1 call to book/.test(await text('section.comments')), `${width} o03: no "1 call to book"`);
    check(/^Call asked Owner A/.test(await text('#c-c-demo02 .c-head')), `${width} o03: the badge does not say "Call asked" first`);
    check(/^Book the call$/.test(await text('#c-c-demo02 [data-c-as="book"]')), `${width} o03: the button does not say "Book the call"`);
    await p.click('#c-c-demo02 [data-c-as="book"]');
    check(await p.isVisible('#c-booked'), `${width} Book the call: no date and time`);
    await p.fill('#c-text', 'Booked (made up).');
    await p.click('#c-form button[type=submit]');
    check(/Give the day and time/.test(await text('#c-form .warn')), `${width} Book the call: no error without a time`);
    await p.fill('#c-booked', '2026-11-25T15:00');
    await p.click('#c-form button[type=submit]');
    await p.waitForSelector('#pending');
    check(/Books the call for 25 Nov, 15:00 UTC/.test(await text('#pending .pending-summary')), `${width} book: summary "${await text('#pending .pending-summary')}"`);
    await write('book');
    await p.waitForSelector('section.comments');
    check(/Call booked: 25 Nov, 15:00 UTC/.test(await text('#c-c-demo02 .replies')), `${width} o03: the booking is not shown`);
    check(!/call to book/.test(await text('section.comments')), `${width} o03: the call is still to book`);
    check(/Pilot sites \(demo\)/.test(await text('dl.facts')), `${width} o03: the initiative is not in the facts`);

    // Initiatives: the list, a new one, a lead joining and leaving.
    await p.goto(BASE + '#/initiatives'); await p.waitForSelector('h1');
    const row = await text('table.grid tbody tr');
    check(/Pilot sites \(demo\).*Open.*Owner A.*2.*0/.test(row), `${width} initiatives: the row says "${row}"`);
    await wide('initiatives'); await shot('initiatives');
    await p.click('details.add summary');
    await p.fill('#ini-title', 'Winter events (made up)');
    await p.click('#ini-new button[type=submit]');
    await write('new initiative');
    await p.waitForSelector('table.grid');
    check(/Winter events \(made up\)/.test(await text('table.grid tbody')), `${width} initiatives: the new one is not listed`);
    await p.goto(BASE + '#/company/o02'); await p.waitForSelector('dl.facts');
    await p.click('dl.facts details summary');
    await p.selectOption('#ini-pick', { label: 'Pilot sites (demo)' });
    await p.click('#ini-join button[type=submit]');
    await write('join');
    await p.waitForSelector('dl.facts');
    check(/Pilot sites \(demo\)/.test(await text('dl.facts')), `${width} o02: did not join`);
    await p.goto(BASE + '#/initiative/i-demo01'); await p.waitForSelector('h1');
    check(/Example Summit \(demo\)/.test(await text('main')), `${width} initiative: o02 is not among its leads`);
    check(/a third may join/.test(await text('section.comments')), `${width} initiative: its comment is not shown`);
    await wide('initiative'); await shot('initiative');
    await p.goto(BASE + '#/company/o02'); await p.waitForSelector('dl.facts');
    await p.click('[data-ini-leave="i-demo01"]');
    await write('leave');
    await p.waitForSelector('dl.facts');
    check(!/Pilot sites \(demo\)/.test((await text('dl.facts')).replace(/Join an initiative.*$/, '')), `${width} o02: did not leave`);
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.error('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS followup: comments, resolve, book, tag, initiatives at 390 and 1440');
})().catch((e) => { console.error(e); process.exit(1); });
