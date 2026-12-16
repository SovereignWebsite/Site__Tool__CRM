// Browser check of H1 (Dinis Cruz, ~02:07 UTC 8 Dec 2026: icon navigation at the top, more on the main view, a denser
// layout; R18 S3: Today's people count went to a stub), in demo mode: every menu link is an icon with its name as text in
// the page; from 960 px the bar is one row; the owner's bar carries Hot list, Follow-ups, Contacts and Outbox; decision
// buttons are 56 px, not 96; Today's people tile opens Contacts and People leads with Contacts. Axe, no sideways scroll,
// light and dark.   node crm/tests/browser-home-nav.cjs   (built site at http://localhost:8765)
// By cl-2.crm.dev@dinis gen 2, 16 Dec 2026, after cl-2.crm.designer's patch C and cl-2.crm.ux's density patch. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const BASE = 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

(async () => {
  const b = await chromium.launch();
  for (const [width, scheme] of [[1440, 'light'], [1000, 'dark'], [960, 'light'], [700, 'light'], [390, 'dark']]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const at = `${width} ${scheme}`;
    await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]');
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${at}: page is ${sw} px wide`);

    // Every menu link: an icon from the sprite and its name as text; the icon's symbol exists.
    const links = await p.$$eval('header.bar nav a', (as) => as.map((a) => ({ href: a.getAttribute('href'), use: a.querySelector('svg.i use')?.getAttribute('href') || '', lbl: (a.querySelector('.lbl')?.textContent || '').trim() })));
    for (const l of links) {
      check(l.use && l.lbl, `${at}: ${l.href} lacks its icon or name (${l.use}, "${l.lbl}")`);
      if (l.use) check(await p.$(`svg.sprite symbol${l.use}`) !== null, `${at}: no symbol ${l.use}`);
    }
    const names = links.map((l) => l.lbl);
    for (const n of ['Hot list', 'Follow-ups', 'Contacts', 'Outbox']) check(names.includes(n), `${at}: the owner's bar has no ${n} (${names.join(', ')})`);
    check(/Ask/.test(await p.textContent('#ask-toggle')) && await p.$('#ask-toggle svg.i'), `${at}: Ask lost its name or icon`);
    if (width >= 960) {
      const h = await p.evaluate(() => document.querySelector('header.bar').getBoundingClientRect().height);
      check(h < 80, `${at}: the bar is ${Math.round(h)} px high, not one row`);
      // The current page keeps its label in view; another's shows on keyboard focus (a tip, never display:none).
      check(await p.$eval('header.bar nav a[aria-current="page"] .lbl', (s) => getComputedStyle(s).opacity === '1').catch(() => false), `${at}: the current page's name is not shown`);
      const other = await p.$('header.bar nav a:not([aria-current="page"])');
      await other.focus(); await p.waitForTimeout(250);
      check(await other.$eval('.lbl', (s) => getComputedStyle(s).opacity === '1' && getComputedStyle(s).display !== 'none'), `${at}: a link's name does not show on focus`);
    }

    // S3: Today's people tile opens Contacts; People leads with Contacts (one h1), the team after it.
    const tile = await p.$eval('.tile a[href="#/contacts"]', () => true).catch(() => false) || await p.$eval('.dash-quiet a[href="#/contacts"]', () => true).catch(() => false);
    check(tile, `${at}: Today's people count does not open Contacts`);
    check(!(await p.$('.tile a[href="#/people"]')), `${at}: a Today tile still goes to #/people`);
    await go(p, BASE + '#/people'); await settle(p, 'main h1');
    check((await p.$$eval('main h1', (h) => h.map((x) => x.textContent.trim()))).join() === 'Contacts', `${at}: People's heading is not Contacts alone`);
    check(!/contacts? (is|are) on Contacts/.test(await p.textContent('main')), `${at}: People still has the "on Contacts" stub`);
    const sw2 = await p.evaluate(() => document.documentElement.scrollWidth); check(sw2 <= width, `${at} People: page is ${sw2} px wide`);

    // E: the owner's More ends with Email (Sovereign Mail's site, new tab, no opener or referrer). The person page's link is
    // checked in browser-person, where a contact has a recorded basis for email.
    const mail = await p.$eval('#nav-more-panel a.nav-out', (a) => ({ href: a.getAttribute('href'), target: a.target, rel: a.rel })).catch(() => null);
    check(mail && mail.href === 'https://gmail.google.tool.sovereignweb.site/app/mailbox/' && mail.target === '_blank' && mail.rel === 'noopener noreferrer', `${at}: More has no Email link as asked (${JSON.stringify(mail)})`);

    // Decision buttons: 56 px high, not 96.
    await go(p, BASE + '#/decisions'); await settle(p, 'main h1');
    const d = await p.$('.decisions-waiting a');
    if (d) {
      await go(p, BASE + await d.getAttribute('href')); await settle(p, '#decide .d-opt');
      const hs = await p.$$eval('.d-opt', (o) => o.map((x) => Math.round(x.getBoundingClientRect().height)));
      check(hs.length && Math.min(...hs) >= 56 && Math.min(...hs) < 96, `${at}: decision buttons ${hs.join(', ')} px`);
    } else errors.push(`${at}: no decision in the demo to check`);

    await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]');
    const ax = (await new AxeBuilder({ page: p }).analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
    check(!ax.length, `${at}: axe finds ${ax.join(', ')}`);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-home-nav (icons with names, one row from 960 px, the owner\'s bar, 56 px decisions, people count to Contacts, axe, light and dark, 390 to 1440)');
  process.exit(errors.length ? 1 : 0);
})();
