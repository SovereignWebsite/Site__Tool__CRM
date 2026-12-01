// Browser check of answering a decision in the demo (cl-1.crm.sherpa, walk 02; org-task0024), at 390 and 320 px:
// Today lists the decision waiting with its date, the board row has a "Question for you" badge, the note comes before
// the answer buttons, the confirm step is a plain summary with the files folded, and Write it records the answer.
//   node crm/tests/browser-decision.cjs [out-folder]   (built site at http://localhost:8765)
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
  for (const width of [390, 320]) {
    const ctx = await b.newContext({ viewport: { width, height: 800 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const wide = async (where) => { const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} ${where}: page is ${sw} px wide`); };

    await p.goto(BASE + '#/today'); await p.waitForSelector('h1');
    const waiting = await p.$('.decisions-waiting');
    check(!!waiting, `${width} Today: no "Decisions waiting"`);
    const href = waiting ? await waiting.$eval('a', (a) => a.getAttribute('href')) : null;
    const org = href ? href.split('/').pop() : null;
    // The demo runs on its own clock (the twin's generated_at), so its decision is due but not yet overdue there.
    check(waiting && /needed by/.test(await waiting.textContent()), `${width} Today: the decision's date is not shown`);
    await wide('Today');

    await p.goto(BASE + '#/board'); await p.waitForSelector('table.grid');
    check(await p.$(`a.badge.q-wait[href="#/company/${org}"]`) !== null, `${width} board: no "Question for you" badge for ${org}`);
    await wide('board');

    await p.goto(BASE + `#/company/${org}`); await p.waitForSelector('#decide');
    const order = await p.evaluate(() => { const f = document.querySelector('#decide'); const n = f.querySelector('#d-note'); const btn = f.querySelector('button'); return n && btn ? !!(n.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING) : null; });
    check(order === true, `${width} company: the note does not come before the answer buttons`);
    await p.fill('#d-note', 'only after the rotation');
    await p.click('#decide button.recommended, #decide button[type=submit]');
    await p.waitForSelector('#pending');
    const summary = (await p.textContent('#pending .pending-summary').catch(() => '')) || '';
    check(/^You answered: /.test(summary.trim()), `${width} confirm: no plain "You answered" line`);
    check(/Your note: only after the rotation/.test(summary), `${width} confirm: the note is not shown`);
    check(await p.$eval('#pending details.pending-files', (d) => !d.open).catch(() => false), `${width} confirm: the files are not folded`);
    check(!(await p.isVisible('#pending pre')), `${width} confirm: raw file text is visible`);
    check(/Recorded as yours \(Owner A in the demo\)\./.test(summary), `${width} confirm: not "Recorded as yours (Owner A in the demo)"`);
    await wide('confirm');
    if (OUT && width === 320) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, 'confirm-320.png'), fullPage: true }); }
    await p.click('#w-go'); await p.waitForTimeout(800);
    await p.goto(BASE + `#/company/${org}`); await p.waitForSelector('.decision');
    check(/Decided:/.test(await p.textContent('.decision')), `${width} company: the answer is not shown after Write it`);
    await ctx.close();
  }
  // A decision past its needed-by date (the demo's own is not, on the demo's clock): the demo bundle is served with its
  // date moved earlier, and the decision, Today and the board each mark it overdue (org-task0038).
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
    const p = await ctx.newPage();
    await p.route('**/demo/twin.json', async (r) => {
      const res = await r.fetch(); const bundle = await res.json();
      for (const k of Object.keys(bundle.files)) if (k.startsWith('crm/decisions/')) { const d = JSON.parse(bundle.files[k]); d.due = '2026-11-01'; bundle.files[k] = JSON.stringify(d); }
      await r.fulfill({ response: res, body: JSON.stringify(bundle) });
    });
    await p.goto(BASE + '#/today'); await p.waitForSelector('.decisions-waiting');
    check(/overdue/.test(await p.textContent('.decisions-waiting')), 'overdue: Today does not say overdue');
    const href = await p.$eval('.decisions-waiting a', (a) => a.getAttribute('href'));
    await p.goto(BASE + '#/board'); await p.waitForSelector('table.grid');
    check(!!(await p.$('a.badge.q-overdue')), 'overdue: no overdue badge on the board');
    await p.goto(BASE + href); await p.waitForSelector('.decision');
    check(/^Overdue/.test(((await p.textContent('.decision .q-overdue').catch(() => '')) || '').trim()), 'overdue: the decision has no Overdue tag');
    await ctx.close();
  }
  await b.close();
  console.log('errors:', JSON.stringify(errors));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
