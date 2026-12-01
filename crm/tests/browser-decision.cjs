// Browser check of answering a decision in the demo (cl-1.crm.sherpa, walk 02; org-task0024), at 390 and 320 px:
// Today has one decisions line, the Decisions page lists the decision with its date, the board row has a "Question for you" badge, the note comes before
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

    // Today never lists decisions (org-task0064): the owner gets one line linking to the Decisions page.
    await p.goto(BASE + '#/today'); await p.waitForSelector('h1');
    check(!(await p.$('.decisions-waiting')), `${width} Today: still lists decisions`);
    const line = ((await p.textContent('.decisions-line').catch(() => '')) || '').trim();
    check(/^1 decision waits for you\. Review$/.test(line), `${width} Today: the decisions line says "${line}"`);
    check(!!(await p.$('.decisions-line a[href="#/decisions"]')), `${width} Today: Review does not link to #/decisions`);
    await wide('Today');
    await p.goto(BASE + '#/decisions'); await p.waitForSelector('h1');
    const waiting = await p.$('.decisions-waiting');
    check(!!waiting, `${width} Decisions: no "Waiting for you"`);
    const href = waiting ? await waiting.$eval('a', (a) => a.getAttribute('href')) : null;
    const org = href ? href.split('/').pop() : null;
    // The demo runs on its own clock (the twin's generated_at), so its decision is due but not yet overdue there.
    check(waiting && /needed by/.test(await waiting.textContent()), `${width} Decisions: the decision's date is not shown`);
    check(waiting && !/\bo0\d\b/.test((await waiting.textContent()).replace(/Show the record[\s\S]*$/, '')), `${width} Decisions: an id shows outside Show the record`);
    await wide('Decisions');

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
    await p.goto(BASE + '#/decisions'); await p.waitForSelector('.decisions-waiting');
    check(/overdue/.test(await p.textContent('.decisions-waiting')), 'overdue: Decisions does not say overdue');
    const href = await p.$eval('.decisions-waiting a', (a) => a.getAttribute('href'));
    await p.goto(BASE + '#/board'); await p.waitForSelector('table.grid');
    check(!!(await p.$('a.badge.q-overdue')), 'overdue: no overdue badge on the board');
    await p.goto(BASE + href); await p.waitForSelector('.decision');
    check(/^Overdue/.test(((await p.textContent('.decision .q-overdue').catch(() => '')) || '').trim()), 'overdue: the decision has no Overdue tag');
    await ctx.close();
  }
  // cl-1.crm.decisions, 1 Dec 2026: a decision about a task is on Today and has its own page; the one-way mark and
  // "if you wait" are shown; a decision closed as merged is off Today, shows "Not an answer" and has no buttons.
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`task decision: page error ${e.message}`));
    await p.route('**/demo/twin.json', async (r) => {
      const res = await r.fetch(); const bundle = await res.json(), f = bundle.files, at = '2026-11-20T12:00:00Z';
      const k = Object.keys(f).find((x) => x.startsWith('crm/decisions/')), d = JSON.parse(f[k]);
      f[k] = JSON.stringify({ ...d, one_way: true, if_you_wait: 'the pilot offer lapses (made up for the demo)', checked_on: '2026-11-20', due: '2099-12-02T01:51:00Z' });
      f['crm/tasks/task0901.json'] = JSON.stringify({ schema: 'crm.task/1', id: 'task0901', title: 'Pick the glossary words (demo)', stage: 'waiting', owner: 'Owner B', created_at: at, updated_at: at, synthetic: true });
      f['crm/decisions/task0901.json'] = JSON.stringify({ schema: 'crm.decision/1', synthetic: true, task: 'task0901', question: 'Parked or Paused (demo)?', options: [{ id: 'parked', label: 'Parked' }, { id: 'paused', label: 'Paused' }], asked_by: 'Owner B', asked_at: at });
      f['crm/tasks/task0902.json'] = JSON.stringify({ schema: 'crm.task/1', id: 'task0902', title: 'An older question (demo)', stage: 'waiting', owner: 'Owner B', created_at: at, updated_at: at, synthetic: true });
      f['crm/decisions/task0902.json'] = JSON.stringify({ schema: 'crm.decision/1', synthetic: true, task: 'task0902', question: 'The merged one (demo)?', options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }], asked_by: 'Owner B', asked_at: at, closed: { reason: 'merged', into: 'task0901', by: 'Owner B', at } });
      await r.fulfill({ response: res, body: JSON.stringify(bundle) });
    });
    await p.goto(BASE + '#/decisions'); await p.waitForSelector('.decisions-waiting');
    // The cards are crm-decision-card components: their titles are in their shadow roots.
    await p.waitForFunction(() => [...document.querySelectorAll('.decisions-waiting crm-decision-card')].every((c) => c.shadowRoot?.querySelector('[data-role="title"]')?.textContent), null, { timeout: 15000 });
    const list = (await p.textContent('.decisions-waiting')) + ' ' + await p.evaluate(() => [...document.querySelectorAll('.decisions-waiting crm-decision-card')].map((c) => c.shadowRoot.querySelector('[data-role="title"]').textContent).join(' | '));
    check(/Parked or Paused \(demo\)\?/.test(list), 'task decision: not on Decisions');
    check(!/The merged one/.test(list), 'closed decision: still on Decisions');
    check(/One way/.test(list), 'one way: no mark on Decisions');
    check(/(Now|This week|Later)/.test(list), 'tier: not shown on Decisions');
    check(!!(await p.$('.decisions-waiting a[href="#/decision/task0901"]')), 'task decision: Decisions does not link to #/decision/task0901');
    await p.goto(BASE + '#/decision/task0901'); await p.waitForSelector('#decide');
    check(/Pick the glossary words \(demo\)/.test(await p.textContent('h1')), 'task decision page: not named after the task');
    await p.click('#decide button[value="parked"]'); await p.waitForSelector('#pending');
    check(/You answered: Parked/.test(await p.textContent('#pending')), 'task decision page: answering does not prepare the answer');
    await p.goto(BASE + '#/decision/task0902'); await p.waitForSelector('.decision');
    check(/Merged/.test(await p.textContent('.decision')) && /Not an answer/.test(await p.textContent('.decision')), 'closed decision: not shown as merged, not an answer');
    check(!(await p.$('#decide')), 'closed decision: still has answer buttons');
    await p.goto(BASE + '#/decisions'); await p.waitForSelector('.decisions-waiting');
    const href = await p.$eval('.decisions-waiting a[href^="#/company/"]', (a) => a.getAttribute('href'));
    await p.goto(BASE + href); await p.waitForSelector('.decision');
    const text = await p.textContent('.decision');
    check(/One way/.test(text) && /If you wait: the pilot offer lapses/.test(text), 'company decision: no one-way mark or "If you wait"');
    check(/Facts last checked/.test(text), 'company decision: checked_on not shown');
    check(/Needed by 2 Dec 2099, 01:51 UTC/.test(text), 'company decision: a due with a time does not show its hour');
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= 390, `task decision: page is ${sw} px wide`);
    await ctx.close();
  }
  await b.close();
  console.log('errors:', JSON.stringify(errors));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
