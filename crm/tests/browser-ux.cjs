// Browser check of org-task0044 slice 1 (a person's CRM UX, read only; cl-1.crm.design's rules), on the demo at 390 and
// 1440 px. Owner with no file: the menu (Decisions, Today, Lead board, Hot list, Follow-ups, Contacts, People, Outbox, You; density, 8 Dec 2026), Import and Unlinked threads under More, "Built-in for owners" on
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
const MORE = 'Hot list,Follow-ups,Contacts,People,Outbox,Import,Unlinked threads,Decisions,Tasks board,Vault,Admin'; // F16 Tasks board and F15 Vault end More
const menuOf = (p) => p.$$eval('header.bar nav > a', (as) => as.map((a) => a.textContent.trim()));
const moreOf = (p) => p.$$eval('header.bar nav .nav-more-panel a:not(.nav-out)', (as) => as.map((a) => a.textContent.trim())); // the CRM's own pages; Email (a.nav-out, another site) is checked in browser-home-nav
const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
const opener = async (p, width) => { if (width < 641 && await p.isVisible('.menu-toggle')) await p.click('.menu-toggle'); };

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    // Owner, no file: nobody's menu changes.
    { const { ctx, p } = await context(b, width, null);
      await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]');
      check((await menuOf(p)).join(',') === 'Decisions,Today,Lead board,Hot list,Follow-ups,Contacts,People,Outbox,You', `${width} no file: menu ${(await menuOf(p)).join(', ')}`);
      // org-task0087: nothing the owner may use leaves the menu; the demo's other sections are under More.
      check((await moreOf(p)).join(',') === 'Import,Unlinked threads,Tasks board,Vault,Admin', `${width} no file: More ${(await moreOf(p)).join(', ')}`);
      // org-task0088 (b): Add your first contact's Add a company lands on the board with its form open and focused.
      await go(p, BASE + '#/board?add=1'); await settle(p, '#add-org');
      check(await p.$eval('#add-org', (f) => f.closest('details').open) && await p.evaluate(() => document.activeElement?.id) === 'o-name', `${width} #/board?add=1: the Add a company form is not open with focus in it`);
      // Add a person in one step (design, 13:11 UTC): #/contacts?add=1 opens the form, focused; a new company is made with them.
      await go(p, BASE + '#/contacts?add=1'); await settle(p, '#add-one-form');
      check(await p.$eval('#add-one', (d) => d.open) && await p.evaluate(() => document.activeElement?.id) === 'ap-name', `${width} #/contacts?add=1: the Add a person form is not open with focus in it`);
      await p.fill('#ap-name', 'Ana Example (made up)'); await p.fill('#ap-email', `ana.${width}@example.com`); await p.fill('#ap-company', 'Example Summit Co (made up)'); await p.fill('#ap-met', 'Web Summit, day one');
      await p.locator('#add-one-form [type=submit]').click(); await p.locator('#pending').waitFor();
      const pend = await text(p, '#pending');
      check(pend.includes('orgs/') && pend.includes('crm/leads/') && pend.includes('people/'), `${width} add a person: not the company, its lead and the person: "${pend.slice(0, 200)}"`);
      await p.click('#w-go'); await p.locator('#w-go').waitFor({ state: 'detached' });
      await go(p, BASE + '#/contacts'); await settle(p, 'main table');
      const tbl = await text(p, 'main table');
      check(tbl.includes('Ana Example (made up)') && tbl.includes('Example Summit Co (made up)'), `${width} add a person: not in Contacts with the new company`);
      await go(p, BASE + '#/me'); await settle(p, '.ux-line');
      check(await text(p, '.ux-line') === 'Built-in for owners', `${width} no file: You's line "${await text(p, '.ux-line')}"`);
      check(await p.evaluate(() => document.documentElement.dataset.design) === 'day' && !(await p.evaluate(() => document.documentElement.dataset.theme)), `${width} no file: design or theme changed`);
      await ctx.close(); }

    // Owner with a file.
    { const { ctx, p } = await context(b, width, UX);
      await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]', 'header.bar nav .nav-more-btn');
      check((await menuOf(p)).join(',') === 'Lead board,Today,You', `${width} file: menu ${(await menuOf(p)).join(', ')}`);
      check((await moreOf(p)).join(',') === MORE, `${width} file: More ${(await moreOf(p)).join(', ')}`);
      check(await p.getAttribute('.nav-more-btn', 'aria-expanded') === 'false' && await p.$eval('#nav-more-panel', (el) => el.hidden), `${width} file: More open on Today`);
      // The dropdown (org-task0087): opens over the page without moving it; Esc, a click outside and an item close it.
      if (width >= 641) {
        const barH = async () => p.$eval('header.bar', (el) => Math.round(el.getBoundingClientRect().height));
        const mainY = async () => p.$eval('main', (el) => Math.round(el.getBoundingClientRect().top));
        const [h0, y0] = [await barH(), await mainY()];
        await p.click('.nav-more-btn');
        check(await p.getAttribute('.nav-more-btn', 'aria-expanded') === 'true' && await p.isVisible('#nav-more-panel a[href="#/hot"]'), `${width} dropdown: does not open`);
        check(await p.evaluate(() => document.activeElement?.closest('#nav-more-panel') != null), `${width} dropdown: focus is not in the panel`);
        check(await barH() === h0 && await mainY() === y0, `${width} dropdown: opening it moved the bar (${h0} to ${await barH()}) or the page`);
        if (OUT) await p.screenshot({ path: path.join(OUT, `ux-dropdown-${width}.png`) });
        await p.keyboard.press('Escape');
        check(await p.getAttribute('.nav-more-btn', 'aria-expanded') === 'false' && !(await p.isVisible('#nav-more-panel')), `${width} dropdown: Esc did not close it`);
        check(await p.evaluate(() => document.activeElement?.classList.contains('nav-more-btn')), `${width} dropdown: focus did not go back to More`);
        await p.click('.nav-more-btn'); await p.click('main h1');
        check(!(await p.isVisible('#nav-more-panel')), `${width} dropdown: a click outside did not close it`);
      }
      check(await p.getAttribute('header.bar nav > a[href="#/today"]', 'aria-current') === 'page', `${width} file: Today not marked current`);
      check(!(await p.$('header.bar nav a[href*="calendar"]')), `${width} file: a link to a page this site does not have`);
      check(await p.evaluate(() => document.documentElement.dataset.design) === 'board', `${width} file: design is not the file's (board)`);
      check(!(await p.evaluate(() => document.documentElement.dataset.theme)), `${width} file: an unknown theme was applied`);
      await go(p, BASE + '#/decisions'); await settle(p, 'header.bar nav .nav-more.here');
      await opener(p, width);
      if (width >= 641) await p.click('.nav-more-btn');
      check(await p.getAttribute('#nav-more-panel a[href="#/decisions"]', 'aria-current') === 'page', `${width} file: Decisions under More not marked current`);
      check(await p.isVisible('#nav-more-panel a[href="#/decisions"]'), `${width} file: Decisions under More not visible`);
      // The phone drawer lists everything: the first row, then the rest under a "More" label, with no dropdown button.
      if (width < 641) check(await p.isVisible('.nav-more-h') && !(await p.isVisible('.nav-more-btn')), `${width} drawer: no More label, or the dropdown button shows`);
      if (width >= 641) { await p.click('#nav-more-panel a[href="#/hot"]'); await p.locator('main h1', { hasText: 'Hot list' }).waitFor(); check(!(await p.isVisible('#nav-more-panel')), `${width} dropdown: choosing an item did not close it`); }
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
      check((await menuOf(p)).length === 0 && !(await p.$('header.bar nav .nav-more')), `${width} invitee: menu ${(await menuOf(p)).join(', ')}`);
      await ctx.close(); }
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-ux (owner with and without a file, invitee; 390 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
