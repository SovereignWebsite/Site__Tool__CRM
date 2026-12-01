// Browser check of the member's You in the demo (#/me?demo=member, org-task0081 follow-up), at 390 and 1440 px, in a
// browser that has never logged in: the h1, the demo note, one made-up vault shared with this browser, More closed with no
// Your keys, Log out going back to the visitor's own You; without &token=1 no "Make a new vault", with it one to #/create.
// Afterwards the browser still holds no key and no vault: the demo keeps nothing. Then from a browser that has a key, a
// vault and a hand-over waiting: none of them shows, there is no receive form, and for/ is never asked.
//   node crm/tests/browser-demo-member.cjs   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(10000);
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();

    await go(p, BASE + '#/me?demo=member'); await settle(p, '.demo-member', 'ul.vaults', 'details.you-more');
    check(await text('main h1') === 'You: Sam Example (demo)', `${width}: h1 "${await text('main h1')}"`);
    check(/^This is a demo of a member's You page\. The person, the key and the vault are made up/.test(await text('.demo-member')), `${width}: demo note "${await text('.demo-member')}"`);
    const rows = await p.$$eval('ul.vaults > li', (ls) => ls.map((l) => l.textContent.replace(/\s+/g, ' ').trim()));
    check(rows.length === 1 && /^Example team vault \(demo\) Open ?In this browser and with the person who shared it with you\.$/.test(rows[0]), `${width}: vault rows ${JSON.stringify(rows)}`);
    check(!(await p.$('a[href="#/create"]')), `${width}: no token, but Make a new vault shows`);
    check(await p.$eval('details.you-more', (d) => !d.open), `${width}: More is open`);
    check(!(await p.$('#personal')) && !(await p.$('#logout')), `${width}: Your keys or the real Log out shows`);
    check(!(await p.$('section.how-it-looks')), `${width}: the design chooser (this browser's saved design) shows in the demo`);
    check(!!(await p.$('.you-foot a[href="#/me"]')), `${width}: Log out does not go back to your own You`);

    await p.click('.demo-member a[href="#/me?demo=member&token=1"]');
    await p.locator('a[href="#/create"]').filter({ hasText: 'Make a new vault' }).waitFor({ state: 'attached' });
    check(!!(await p.$('.demo-member a[href="#/me?demo=member"]')), `${width}: no way back to without a token`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width}: page is ${sw} px wide`);

    const kept = await p.evaluate(async () => { const ME = await import('./me.js'); return { in: await ME.loggedIn(), n: (await ME.vaults()).length }; });
    check(!kept.in && kept.n === 0, `${width}: the demo kept something ${JSON.stringify(kept)}`);
    await go(p, BASE + '#/me'); await settle(p, '#li-name');
    check(!(await p.$('.demo-member')), `${width}: the demo note stays on your own You`);
    await ctx.close();

    // A browser that HAS a key, a vault and a hand-over waiting for it: the demo shows none of them, and asks for none.
    const ctx2 = await b.newContext({ viewport: { width, height: 900 } });
    await ctx2.route(/sgraph\.ai/, (r) => r.abort());
    const forAsked = [];
    await ctx2.route(/\/for\//, (r) => { forAsked.push(r.request().url()); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ fingerprints: [], items: [] }) }); });
    const q = await ctx2.newPage(); q.setDefaultTimeout(10000);
    q.on('pageerror', (e) => errors.push(`${width} logged in: page error ${e.message}`));
    await q.goto(BASE + '#/me'); await q.waitForSelector('#li-name'); await q.fill('#li-name', 'Pat Real'); await q.click('#login [type=submit]'); await q.waitForSelector('img.qr', { timeout: 30000 });
    await q.evaluate(async () => { const ME = await import('./me.js'); await ME.addVault(['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':real0001', 'Real vault', null); });
    forAsked.length = 0;
    await go(q, BASE + '#/me?demo=member'); await settle(q, '.demo-member', 'ul.vaults');
    await q.waitForTimeout(1500);
    const t2 = ((await q.textContent('main')) || '').replace(/\s+/g, ' ');
    check(!(await q.$('#pickup')) && !(await q.$('#receive')) && !(await q.$('#drop')) && !(await q.$('#pasteqr')), `${width} logged in: the hand-over check or the receive form is on the demo page`);
    check(!/Pat Real|Real vault|Your vault is ready/.test(t2), `${width} logged in: the real browser shows in the demo`);
    check(forAsked.length === 0, `${width} logged in: the demo asked for ${forAsked.join(', ')}`);
    check(!(await q.$('main code')) || !(await q.textContent('main')).includes(await q.evaluate(async () => (await (await import('./me.js')).myKey()).fp)), `${width} logged in: the real key shows`);
    // A real name and seen-state in this browser: the demo shows neither, and leaves the seen-state as it was.
    await q.evaluate(() => { localStorage.setItem('crm.name', 'Pat Real'); localStorage.setItem('crm.seen.demo', JSON.stringify({ clicked: ['x-real'], visited: ['#/real'] })); });
    await go(q, BASE + '#/today'); await go(q, BASE + '#/me?demo=member'); await settle(q, '.demo-member', 'ul.vaults');
    const seenBefore = await q.evaluate(() => localStorage.getItem('crm.seen.demo'));
    await q.click('.demo-member a[href="#/me?demo=member&token=1"]'); await q.locator('a[href="#/create"]').first().waitFor({ state: 'attached' });
    await q.click('details.you-more summary');
    const t3 = ((await q.textContent('main')) || '').replace(/\s+/g, ' ');
    check(await q.textContent('main h1').then((x) => x.trim()) === 'You: Sam Example (demo)' && !/Pat Real/.test(t3), `${width} real name: shows in the demo`);
    check(await q.evaluate(() => localStorage.getItem('crm.seen.demo')) === seenBefore, `${width} seen-state: the demo wrote to it`);
    await ctx2.close();
  }
  await b.close();
  if (errors.length) { console.error('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS demo-member: cold, one shared vault, More closed, no Your keys, token toggle, nothing kept, at 390 and 1440');
})().catch((e) => { console.error(e); process.exit(1); });
