// Browser check of org-task0044 slice 1 (a person's CRM UX, read only; cl-1.crm.design's rules), on the demo at 390 and
// 1440 px. Owner with no file: today's menu (Decisions, Today, Lead board, People, You), no More, "Built-in for owners" on
// You. Owner with a made-up ux/pa01.json: its sections first, Today kept, You last, the rest under More (Decisions among them), which opens with
// aria-current on its page; an unknown theme leaves the browser's own; its design applies unless this browser chose one;
// a hostile why is shown as text; the agent view's menu is the one on the page. Invitee (an invite link): no menu.
//   node crm/tests/browser-ux.cjs [out-folder]   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev, 1 Dec 2026. Made-up data only. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const path = require('path');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const OUT = process.argv[2] || null;
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const AT = '2026-11-20T12:00:00Z';
const UX = { schema: 'crm.ux/1', person: 'pa01', profile: 'owner', design: 'board', theme: 'neon', home: 'board', sections: ['board', 'calendar'],
  why: '<img src=x id=pwned> Deals first (made up).', updated_at: AT, updated_by: 'pa01' };

async function context(b, width, ux) {
  const ctx = await b.newContext({ viewport: { width, height: 900 } });
  await ctx.route(/sgraph\.ai/, (r) => r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
  await p.route('**/demo/twin.json', async (r) => {
    const res = await r.fetch(); const bundle = await res.json(), f = bundle.files;
    f['people/pa01.json'] = JSON.stringify({ schema: 'demo.person/1', synthetic: true, id: 'pa01', name: 'Owner A', org: 'o01', role: 'Owner (made up)' });
    if (ux) f['ux/pa01.json'] = JSON.stringify(ux);
    await r.fulfill({ response: res, body: JSON.stringify(bundle) });
  });
  return { ctx, p };
}
// The demo's menu without the file's sections, in its order; then Decisions, which an owner always keeps.
const MORE = 'Hot list,Follow-ups,Contacts,People,Outbox,Import,Unlinked threads,Decisions';
const menuOf = (p) => p.$$eval('header.bar nav > a', (as) => as.map((a) => a.textContent.trim()));
const moreOf = (p) => p.$$eval('header.bar nav details.nav-more > a', (as) => as.map((a) => a.textContent.trim()));
const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
const opener = async (p, width) => { if (width < 641 && await p.isVisible('.menu-toggle')) await p.click('.menu-toggle'); };

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    // Owner, no file: nobody's menu changes.
    { const { ctx, p } = await context(b, width, null);
      await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]');
      check((await menuOf(p)).join(',') === 'Decisions,Today,Lead board,People,You', `${width} no file: menu ${(await menuOf(p)).join(', ')}`);
      check(!(await p.$('header.bar nav details.nav-more')), `${width} no file: a More fold is drawn`);
      await go(p, BASE + '#/me'); await settle(p, '.ux-line');
      check(await text(p, '.ux-line') === 'Built-in for owners', `${width} no file: You's line "${await text(p, '.ux-line')}"`);
      check(await p.evaluate(() => document.documentElement.dataset.design) === 'day' && !(await p.evaluate(() => document.documentElement.dataset.theme)), `${width} no file: design or theme changed`);
      await ctx.close(); }

    // Owner with a file.
    { const { ctx, p } = await context(b, width, UX);
      await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]', 'header.bar nav details.nav-more');
      check((await menuOf(p)).join(',') === 'Lead board,Today,You', `${width} file: menu ${(await menuOf(p)).join(', ')}`);
      check((await moreOf(p)).join(',') === MORE, `${width} file: More ${(await moreOf(p)).join(', ')}`);
      check(!(await p.$eval('header.bar nav details.nav-more', (d) => d.open)), `${width} file: More open on Today`);
      check(await p.getAttribute('header.bar nav > a[href="#/today"]', 'aria-current') === 'page', `${width} file: Today not marked current`);
      check(!(await p.$('header.bar nav a[href*="calendar"]')), `${width} file: a link to a page this site does not have`);
      check(await p.evaluate(() => document.documentElement.dataset.design) === 'board', `${width} file: design is not the file's (board)`);
      check(!(await p.evaluate(() => document.documentElement.dataset.theme)), `${width} file: an unknown theme was applied`);
      await go(p, BASE + '#/decisions'); await settle(p, 'header.bar nav details.nav-more[open]');
      await opener(p, width);
      check(await p.getAttribute('header.bar nav details.nav-more > a[href="#/decisions"]', 'aria-current') === 'page', `${width} file: Decisions under More not marked current`);
      check(await p.isVisible('header.bar nav details.nav-more > a[href="#/decisions"]'), `${width} file: Decisions under More not visible`);
      if (OUT) await p.screenshot({ path: path.join(OUT, `ux-more-${width}.png`) });
      await go(p, BASE + '#/me'); await settle(p, '.ux-line');
      check(await text(p, '.ux-line') === 'How it looks for you: The Board. <img src=x id=pwned> Deals first (made up).', `${width} file: You's line "${await text(p, '.ux-line')}"`);
      check(!(await p.$('#pwned')), `${width} file: the why was drawn as HTML`);
      // This browser's own choice comes first.
      await p.check('.designs input[value=day]'); await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]');
      check(await p.evaluate(() => document.documentElement.dataset.design) === 'day', `${width} file: this browser's design did not win`);
      // The agent view lists the same menu.
      await go(p, BASE + '#/today?view=agent'); await settle(p, 'main pre');
      const doc = JSON.parse(await p.textContent('main pre'));
      check(doc.menu && doc.menu.items.map((x) => x.title).join(',') === 'Lead board,Today,You' && doc.menu.more.map((x) => x.title).join(',') === MORE, `${width} agent view: menu ${JSON.stringify(doc.menu)}`);
      await ctx.close(); }

    // Invitee (an invite link in the demo): no menu.
    { const { ctx, p } = await context(b, width, null);
      await go(p, BASE + '#/me?invite=demo-0001&by=Sam%20Organiser'); await settle(p, '#li-name');
      check((await menuOf(p)).length === 0 && !(await p.$('header.bar nav details')), `${width} invitee: menu ${(await menuOf(p)).join(', ')}`);
      await ctx.close(); }
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-ux (owner with and without a file, invitee; 390 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
