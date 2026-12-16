// Browser check of the member's You in the demo (#/me?demo=member, org-task0081 follow-up), at 390 and 1440 px, in a
// browser that has never logged in: the h1, the demo note, one made-up vault shared with this browser, More closed with no
// Your keys, Log out going back to the visitor's own You; without &token=1 no "Make a new vault", with it one to #/create?demo=member, switched off.
// Next for you after the h1 (one made-up item), the vault's id and key only under Show the record (walk 12).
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
    check(!(await p.$('a[href^="#/create"]')), `${width}: no token, but Make a new vault shows`);
    // Next for you right after the h1, with one made-up item (cl-1.crm.design, walk 12).
    check(await p.evaluate(() => document.querySelector('main h1')?.nextElementSibling?.matches('section.next-for-you')), `${width}: Next for you is not right after the h1`);
    check(/^Next for you Read the welcome ?Two minutes: who's here and what the team is doing Read the welcome/.test(await text('.next-for-you')), `${width}: Next for you reads "${await text('.next-for-you')}"`);
    // Your vaults in detail: the name and where it lives; the id and the key only under Show the record.
    const detail = await p.$eval('section[aria-labelledby="h-vdetail"]', (s) => { const c = s.cloneNode(true); c.querySelector('details.record')?.remove(); return c.textContent.replace(/\s+/g, ' '); });
    check(/Example team vault \(demo\)/.test(detail) && /In this browser and with the person who shared it with you/.test(detail) && !/demo0001|sha256:/.test(detail), `${width}: Your vaults in detail shows ids outside Show the record: ${detail}`);
    check(/demo0001/.test(await text('section[aria-labelledby="h-vdetail"] details.record')) && /sha256:/.test(await text('section[aria-labelledby="h-vdetail"] details.record')), `${width}: Show the record does not hold the id and the key`);
    check(await p.$eval('details.you-more', (d) => !d.open), `${width}: More is open`);
    check(!(await p.$('#personal')) && !(await p.$('#logout')), `${width}: Your keys or the real Log out shows`);
    check(!(await p.$('section.how-it-looks')), `${width}: the design chooser (this browser's saved design) shows in the demo`);
    // org-task0044 (cl-1.crm.design, 21:28 UTC): the demo member sees why its menu looks as it does, in More.
    check(((await p.textContent('details.you-more .ux-line').catch(() => '')) || '').trim() === 'Built-in for members', `${width}: no "Built-in for members" line in More`);
    check(!!(await p.$('.you-foot a[href="#/me?demo=owner"]')), `${width}: Log out does not go back to your own You`);

    await p.click('.demo-member a[href="#/me?demo=member&token=1"]');
    await p.locator('a[href="#/create?demo=member"]').filter({ hasText: 'Make a new vault' }).waitFor({ state: 'attached' });
    check(!!(await p.$('.demo-member a[href="#/me?demo=member"]')), `${width}: no way back to without a token`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width}: page is ${sw} px wide`);
    // Make a new vault in the demo: the form, switched off, and "In the demo nothing is made."
    await p.click('a[href="#/create?demo=member"]'); await p.locator('#cv-demo').waitFor({ state: 'attached' });
    check(await text('#cv-demo') === 'In the demo nothing is made.' && await p.locator('#cv-name').isDisabled() && await p.locator('#cv-make').isDisabled(), `${width}: #/create in the demo is not switched off with "In the demo nothing is made."`);
    check(!/First make your key/.test(await text('main')), `${width}: #/create in the demo says First make your key`);
    // It stays in the demo with share= too, and a submit with the switch forced on makes nothing (cl-1.conductor.crm).
    await go(p, BASE + '#/create?demo=member&share=demo0001'); await p.locator('#cv-demo').waitFor({ state: 'attached' });
    check(await text('main h1') === 'Name your vault', `${width}: #/create?demo=member&share= leaves the demo ("${await text('main h1')}")`);
    await p.evaluate(() => { document.querySelector('#cv-form fieldset').disabled = false; document.querySelector('#cv-name').value = 'Not made'; document.querySelector('#cv-form').requestSubmit(); });
    await p.waitForTimeout(500);
    check(await p.evaluate(async () => (await (await import('./me.js')).vaults()).length) === 0 && !!(await p.$('#cv-demo')), `${width}: a forced submit in the demo made something`);

    // The whole app as a member (org-task0085; cl-1.crm.design, 21:32 UTC): the member built-in on the demo's sections,
    // Today first, Import and Unlinked threads under More (walk 16: no Hot list; no People, the demo has no team to show); the band says so, with a way back to the owner's view.
    await go(p, BASE + '#/today'); await p.locator('header.bar nav a[href="#/me"]').waitFor({ state: 'attached' });
    const items = await p.$$eval('header.bar nav > a', (as) => as.map((a) => a.textContent.trim()));
    const more = await p.$$eval('header.bar nav .nav-more-panel a', (as) => as.map((a) => a.textContent.trim()));
    check(items.join(',') === 'Today,Lead board,Follow-ups,Contacts,Outbox,You', `${width} member: menu ${items.join(', ')}`);
    check(more.join(',') === 'Import,Unlinked threads', `${width} member: More ${more.join(', ')}`);
    check(/You are seeing it as a member, Sam Example \(demo\)\. See it as the owner$/.test(await text('#banner')), `${width} member: the band reads "${await text('#banner')}"`);
    // Walk 16: one queue (Today's Next for you is You's), no visitor box, no zero badge, the header names the demo member.
    check(/^Next for you Read the welcome/.test(await text('.next-for-you')), `${width} member: Today's Next for you is "${(await text('.next-for-you')).slice(0, 80)}"`);
    check(!(await p.$('section.welcome')), `${width} member: Today shows the visitor box`);
    check(!(await p.$('.dash-you .count')) || await text('.dash-you .count') !== '0', `${width} member: a zero badge on Needs you`);
    check(await text('#me') === 'You: Sam Example (demo)', `${width} member: the header reads "${await text('#me')}"`);
    // Walk 17: Read the welcome finishes once the welcome is opened, so Today and the welcome never send the member round.
    // Today before the welcome: After that lists the next two steps; Needs you shows Sam's draft lead, not the queued one.
    check(/After that ?Look at the Lead board ?Answer your first follow-up/.test(await text('.next-for-you')), `${width} member: After that is "${await text('.next-for-you .nfy-after')}"`);
    check(/Example Bank \(demo\)/.test(await text('.dash-you')) && !/Example Ventures \(demo\)/.test(await text('.dash-you')), `${width} member: Needs you is "${(await text('.dash-you')).slice(0, 160)}"`);
    await p.click('.next-for-you [data-next-act="demo:welcome"]'); await p.locator('main h1', { hasText: 'Welcome' }).waitFor();
    // The member's welcome (design after walk 17), and the step done on opening it.
    check(await text('main h1') === 'Welcome to Example team vault (demo), Sam', `${width} member: the welcome's h1 is "${await text('main h1')}"`);
    check(!/Read the welcome/.test(await text('main')) && /Your next step Look at the Lead board/.test(await text('main')), `${width} member: the welcome's next step is wrong: ${(await text('main')).slice(0, 200)}`);
    // Graduated in part (design and the conductor, 22:47 UTC): below the next step everything starts folded.
    check(await p.$$eval('main details.wl-more', (ds) => ds.length === 4 && ds.every((d) => !d.open)), `${width} member: the welcome's folds are not four closed disclosures`);
    check(/The rest is in the menu; your other vaults are under You\./.test(await text('main')), `${width} member: the welcome does not say where the rest is`);
    await go(p, BASE + '#/today'); await p.locator('header.bar nav a[href="#/me"]').waitFor({ state: 'attached' });
    check(!/Read the welcome/.test(await text('main')) && /^Next for you Look at the Lead board/.test(await text('.next-for-you')), `${width} member: Today did not move on after the welcome`);
    // Walk 18: the follow-up step finishes when one is logged, not when its form opens; Sam's leads stay Sam's after the write.
    await go(p, BASE + '#/board'); await go(p, BASE + '#/today'); await p.locator('.next-for-you').waitFor();
    check(/^Next for you Answer your first follow-up/.test(await text('.next-for-you')), `${width} member: Today's third step is "${(await text('.next-for-you')).slice(0, 80)}"`);
    await go(p, BASE + '#/company/o06?log=1'); await p.locator('#a-sum').waitFor();
    await go(p, BASE + '#/today'); await p.locator('.next-for-you').waitFor();
    check(/^Next for you Answer your first follow-up/.test(await text('.next-for-you')), `${width} member: opening the form finished the follow-up step`);
    await go(p, BASE + '#/company/o06?log=1'); await p.locator('#a-sum').waitFor();
    await p.fill('#a-sum', 'Rang them after the summit (demo)'); await p.locator('#log-action').evaluate((f) => f.requestSubmit());
    await p.locator('#w-go').click(); await p.locator('#w-go').waitFor({ state: 'detached' });
    // Design, on sherpa's walk 19: the lead's next step was overdue, so the note says so and offers to set it.
    const note = await text('main .done-note');
    check(/^Done\. Its next step(, .+,)? was due \d{1,2} [A-Z][a-z]{2}( \d{4})?\. Set the next step Not now$/.test(note), `${width} member: the note after logging reads "${note}"`);
    check(await p.evaluate(() => { const h = document.querySelector('main h1'), n = document.querySelector('main .done-note'); return !!h && !!n && (h.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; }), `${width} member: the note is not under the title`);
    if (width < 641) {
      // Set the next step: the lead's form opens on this page, due a week from the demo's today, focus in the date.
      const before = await p.$eval('#l-due', (i) => i.value);
      await p.click('#dn-set');
      const due = await p.$eval('#l-due', (i) => i.value);
      check(await p.$eval('#edit-lead', (f) => f.closest('details').open) && await p.evaluate(() => { const a = document.activeElement; return a?.id === 'l-next' && a.value.length > 0 && a.selectionStart === 0 && a.selectionEnd === a.value.length; }), `${width} member: Set the next step did not open the form with Next step focused and its text selected`);
      check(/^\d{4}-\d{2}-\d{2}$/.test(due) && due > before && !(await p.$('#done-next')), `${width} member: the due date is "${due}" (was "${before}"), or the note stays`);
      await p.locator('#edit-lead').evaluate((f) => f.requestSubmit()); await p.locator('#w-go').click(); await p.locator('#w-go').waitFor({ state: 'detached' });
      await go(p, BASE + '#/today'); await p.locator('header.bar nav a[href="#/me"]').waitFor({ state: 'attached' });
      check(!/Example Ventures \(demo\)[^.]*overdue|overdue[^.]*Example Ventures \(demo\)/i.test(await text('.dash-you')), `${width} member: Needs you still has Example Ventures overdue: ${(await text('.dash-you')).slice(0, 200)}`);
      check(!/Answer your first follow-up/.test(await text('main')), `${width} member: the follow-up step stays after one was logged`);
    } else {
      await p.click('#dn-not'); check(!(await p.$('#done-next')), `${width} member: Not now does not close the note`);
    }
    if (width >= 641) { // at 390 the Set path above already went to Today (a second visit to the same address reloads, and the demo keeps nothing)
      await go(p, BASE + '#/today'); await p.locator('header.bar nav a[href="#/me"]').waitFor({ state: 'attached' });
      { const m = await text("main"); check(!/Answer your first follow-up/.test(m), `${width} member: the follow-up step stays after one was logged: ${m.slice(0, 300)}`); }
      check(/Example Ventures \(demo\)/.test(await text('.dash-you')), `${width} member: Example Ventures is no longer Sam's after the write: ${(await text('.dash-you')).slice(0, 160)}`);
    }
    // The role decides routes too: #/hot by address is not here for a member.
    await go(p, BASE + '#/hot'); check(await text('main h1') === 'That page is not here', `${width} member: #/hot shows "${await text('main h1')}"`);
    await go(p, BASE + '#/me'); await settle(p, '.demo-member');
    check(await text('main h1') === 'You: Sam Example (demo)', `${width} member: You from the menu is not the demo member's ("${await text('main h1')}")`);
    await go(p, BASE + '#/board'); await p.locator('#banner a[href="#/today?demo=owner"]').waitFor({ state: 'visible' });
    await p.click('#banner a[href="#/today?demo=owner"]'); await p.locator('header.bar nav a[href="#/decisions"]').waitFor({ state: 'attached' });
    check((await p.$$eval('header.bar nav > a', (as) => as.map((a) => a.textContent.trim()))).join(',') === 'Decisions,Today,Lead board,Hot list,Follow-ups,Contacts,People,Outbox,You', `${width} member: See it as the owner does not give the owner's menu back`);
    check(!/as a member/.test(await text('#banner')), `${width} member: the band still says member`);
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
    await q.click('.demo-member a[href="#/me?demo=member&token=1"]'); await q.locator('a[href="#/create?demo=member"]').first().waitFor({ state: 'attached' });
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
