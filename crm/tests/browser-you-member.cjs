// Browser check of You once a vault is held (org-task0080; the me record's states M and MM; cl-1.crm.design crm-ux-037 to
// 039), at 390 and 1440 px: the h1, Your vaults with one Open each, More closed and holding the rest, Log out at the foot.
// "Make a new vault" is always the primary button (org-task0088); no "Start a personal CRM vault"; with a token, "Make a new vault"
// shows. #/open#create opens on its create part, never the Lead board. Vault keys and the token are made up; the vault
// service is never called.
//   node crm/tests/browser-you-member.cjs   (built site at http://localhost:8765)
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
    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name');
    await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    await p.evaluate(async () => {
      const ME = await import('./me.js');
      const k = (id) => ['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':' + id;
      await ME.addVault(k('team0001'), 'CRM team', null);
      await ME.addVault(k('mine0001'), 'Our leads', 'crm');
    });
    await go(p, BASE + '#/me'); await settle(p, 'ul.vaults', '#logout', 'details.you-more');

    // M: one primary list, the rest folded.
    check(await text('main h1') === 'You: Pat Example', `${width} M: h1 "${await text('main h1')}"`);
    const rows = await p.$$eval('ul.vaults > li', (ls) => ls.map((l) => l.textContent.replace(/\s+/g, ' ').trim()));
    check(rows.length === 2 && rows.every((r) => /^(CRM team|Our leads) Open/.test(r)), `${width} M: vault rows ${JSON.stringify(rows)}`);
    // Where each vault lives (org-task0081): a vault that came from someone is held by them too; one made here and not shared is amber.
    check(/^CRM team Open ?Share it ?In this browser and with the person who shared it with you\.$/.test(rows[0]), `${width} M: CRM team's line "${rows[0]}"`);
    check(/^Our leads Open ?Only in this browser\. Share it with someone, or it is lost if this browser is cleared\. ?Share it$/.test(rows[1]), `${width} M: Our leads' line "${rows[1]}"`);
    // Every vault this browser holds has a Share it (cl-1.conductor.crm, 2 Dec): a given vault a quiet one beside Open.
    check(!!(await p.$('ul.vaults a.share-it[href="#/create?share=team0001"]')), `${width} M: CRM team, given to this browser, has no Share it`);
    check(await p.$eval('details.you-more', (d) => !d.open), `${width} M: More is open`);
    for (const sel of ['section.how-it-looks', '#personal', 'a[href="#/open"]', 'a[href="send/"]', '[data-forgetv]', '[data-vaultapp]'])
      check(await p.$eval(sel, (x) => !!x.closest('details.you-more')).catch(() => false), `${width} M: ${sel} is not inside More`);
    check(!(await p.$('a[href="#/open#create"]')) && !/Start a personal CRM vault/.test(await text('main')), `${width} M: "Start a personal CRM vault" still shows`);
    // Make a new vault is the primary button for every real browser (org-task0088); #/create asks for a token if needed.
    check(await text('a.you-primary[href="#/create"]') === 'Make a new vault', `${width} M: no primary "Make a new vault"`);
    check(await p.$eval('#logout', (x) => !x.closest('details') && x.closest('.you-foot') && x.textContent.trim() === 'Log out').catch(() => false), `${width} M: Log out is not a link at the foot`);
    const visible = await p.$$eval('main button, main a.button', (xs) => xs.filter((x) => x.checkVisibility()).map((x) => x.textContent.trim()));
    check(JSON.stringify(visible) === JSON.stringify(['Decide →', 'Open', 'Share it', 'Open', 'Share it', 'Make a new vault', 'Log out']), `${width} M: visible choices ${JSON.stringify(visible)}`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} M: page is ${sw} px wide`);

    // MM: More opens on a press.
    await p.click('details.you-more > summary');
    check(await p.isVisible('section.how-it-looks'), `${width} MM: How it looks is not shown in More`);

    // With an access token: Make a new vault.
    await p.evaluate(async () => { const PKI = await import('./pki.js'); await PKI.keep(await PKI.existingIdentity(), 'token:sg-send', 'made-up-' + 'token'); });
    await go(p, BASE + '#/me'); await settle(p, 'ul.vaults', '#logout');
    check(await text('a[href="#/create"]') === 'Make a new vault', `${width} token: no "Make a new vault"`);

    // #/open#create opens the open page on its create part, not the Lead board.
    await go(p, BASE + '#/open#create'); await settle(p, '#create-head');
    check(/^Open with a vault key$/.test(await text('main h1')), `${width} #/open#create: h1 "${await text('main h1')}"`);
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.error('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS you-member: M, MM, token, #/open#create at 390 and 1440');
})().catch((e) => { console.error(e); process.exit(1); });
