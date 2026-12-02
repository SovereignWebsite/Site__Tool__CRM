// Browser check of the first visit (org-task0064; cl-1.crm.design's ledger crm-ux-030 to 035), on the demo at 390 and
// 1440 px: the owner's menu (Decisions, Today, Board, People, You), the vault's name only in the header, the demo band,
// no trail on top pages, the theme on You and not in the top bar, the welcome page, and Next for you: drawn from the
// vault's tasks for this person, each item finishing by its done_when (a visit, or Mark done and Write it), and the pane
// gone when nothing actionable is left; one queue on Today and the welcome (org-task0076); People's way to Contacts when it has no one of its own (org-task0068). The demo bundle is served with a made-up person named Owner A and two tasks.
//   node crm/tests/browser-firstvisit.cjs [out-folder]   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go } = require('./lib/go.cjs'); // waits for the page asked for, not the previous page's heading
const path = require('path');
const fs = require('fs');
const BASE = 'http://localhost:8765/';
const OUT = process.argv[2] || null;
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
// Text of an element as a reader sees it (with any components' shadow roots, for when they come).
const deepText = (p, sel) => p.evaluate((sel) => { const walk = (n) => { let t = ''; for (const c of n.childNodes) t += c.nodeType === 3 ? c.textContent + ' ' : c.nodeType === 1 && !['STYLE', 'SCRIPT', 'TEMPLATE'].includes(c.tagName) ? walk(c) + ' ' : ''; if (n.shadowRoot) t += walk(n.shadowRoot); return t; }; const el = document.querySelector(sel); return el ? walk(el).replace(/\s+/g, ' ').trim() : ''; }, sel);
const at = '2026-11-20T12:00:00Z';
const task = (id, title, done_when) => JSON.stringify({ schema: 'crm.task/1', id, title, stage: 'working', owner: 'Owner A', owner_id: 'pa01', done_when, created_at: at, updated_at: at, synthetic: true });

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    await p.route('**/demo/twin.json', async (r) => {
      const res = await r.fetch(); const bundle = await res.json(), f = bundle.files;
      f['people/pa01.json'] = JSON.stringify({ schema: 'demo.person/1', synthetic: true, id: 'pa01', name: 'Owner A', first: 'Owner', emails: ['owner.a@example.com'], org: 'o01', role: 'Owner (made up)' });
      f['crm/tasks/task0951.json'] = task('task0951', 'Look at the lead board (demo)', { kind: 'visited', target: '#/board' });
      f['crm/tasks/task0952.json'] = task('task0952', 'Read the four rules (demo)', { kind: 'mark_done' });
      f['crm/tasks/task0953.json'] = JSON.stringify({ ...JSON.parse(task('task0953', 'A task that cannot finish (demo)')), done_when: undefined });
      // A decision whose question carries ids (no title yet), and an answered one with an open challenge (made up).
      f['crm/tasks/task0961.json'] = JSON.stringify({ ...JSON.parse(task('task0961', 'Keys (demo)', { kind: 'mark_done' })), owner_id: undefined });
      f['crm/decisions/task0961.json'] = JSON.stringify({ schema: 'crm.decision/1', synthetic: true, task: 'task0961', question: 'Rotate the key of m330f3fd for org-task0063 (demo)?', options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }], asked_by: 'Owner B', asked_at: at });
      f['crm/tasks/task0962.json'] = JSON.stringify({ ...JSON.parse(task('task0962', 'Digest day (demo)', { kind: 'mark_done' })), owner_id: undefined });
      f['crm/decisions/task0962.json'] = JSON.stringify({ schema: 'crm.decision/1', synthetic: true, task: 'task0962', title: 'Send the digest on Mondays (demo)', question: 'Mondays (demo)?', options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }], asked_by: 'Owner B', asked_at: at, answer: { option: 'yes', by: 'Owner A', at } });
      f['crm/comments/c-901.json'] = JSON.stringify({ schema: 'crm.comment/1', id: 'c-901', on: { type: 'decision', id: 'task0962' }, kind: 'challenge', text: 'Mondays clash with the invite run (made up).', by: 'Owner B', at: '2026-11-21T12:00:00Z' });
      await r.fulfill({ response: res, body: JSON.stringify(bundle) });
    });
    const wide = async (where) => { const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} ${where}: page is ${sw} px wide`); };

    await p.goto(BASE + '#/today'); await p.waitForSelector('.next-for-you', { timeout: 15000 });
    const menu = await p.$$eval('header.bar nav > a', (as) => as.map((a) => a.textContent.trim())); // the first row; the rest is under More (org-task0087)
    check(menu.join(',') === 'Decisions,Today,Lead board,People,You', `${width} menu: ${menu.join(', ')}`);
    check(!(await p.$('header.bar #theme')), `${width} the theme is still in the top bar`);
    check((await p.textContent('#vaulthead')).trim() === 'Demo CRM', `${width} header: "${(await p.textContent('#vaulthead')).trim()}"`);
    check(await p.isVisible('#banner'), `${width} demo: the band is not shown`);
    check(!(await p.isVisible('#trail')), `${width} Today: a trail shows on a top page`);
    check(!(await p.$('.decisions-waiting')), `${width} Today: lists decisions`);
    // One queue (org-task0076): the waiting decision first, then the tasks that can finish, then what needs Owner A.
    let nfy = await deepText(p, '.next-for-you');
    check(/^Next for you Offer Example Security \(demo\) a four-week pilot\?/.test(nfy), `${width} Next for you: the decision is not first: ${nfy.slice(0, 160)}`);
    check(/After that Rotate the key of the vault \(demo\)\? Look at the lead board \(demo\)/.test(nfy), `${width} Next for you: "After that" is not the queue: ${nfy.slice(0, 260)}`);
    check(!/cannot finish/.test(nfy), `${width} Next for you: shows a task with no done_when`);
    // The company cards: at most 5, overdue or due within 7 days, then All companies (N) on the Board (design, 19:51 UTC).
    check((await p.locator('ul.cards > li.card').count()) <= 5, `${width} Today: more than 5 company cards`);
    check(/^All companies \(\d+\) on the Board$/.test(((await p.textContent('.all-companies a[href="#/board"]').catch(() => '')) || '').trim()), `${width} Today: no "All companies (N) on the Board"`);
    // No decisions line: the decision is in Next for you (cl-1.crm.design, walk 09); Needs you does not repeat the queue.
    check(!(await p.$('.decisions-line')), `${width} Today: still has the decisions line`);
    const shown = await p.$$eval('.next-for-you .t, .next-for-you .nfy-after li', (els) => els.map((e) => e.textContent.trim()));
    const needs = await p.$$eval('.dash-you .need li', (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    check(!needs.some((n) => shown.some((t) => t.includes(n.split(' · ')[0].replace(/^\S+ /, '')) && t.startsWith(n.split(' · ')[0].replace(/^\S+ /, '')))), `${width} Today: Needs you repeats Next for you: ${needs.join(' | ')}`);
    await wide('Today');
    if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, `today-${width}.png`) }); }
    // The welcome shows the same queue: never "Nothing needs you right now" while Today has something.
    await p.goto(BASE + '#/welcome'); await p.waitForSelector('.welcome-head h1');
    const wq = await deepText(p, 'main');
    check(/Your next step Offer Example Security \(demo\) a four-week pilot\?/.test(wq) && !/Next for you/.test(wq) && !/Nothing needs you/.test(wq), // one heading, not two (walk 09)
      `${width} welcome: not the same queue: ${wq.slice(0, 200)}`);
    check((await p.textContent('.welcome-head h1')).trim() === 'Welcome to the demo', `${width} welcome: "${(await p.textContent('.welcome-head h1')).trim()}"`);
    if (OUT) await p.screenshot({ path: path.join(OUT, `welcome-${width}.png`), fullPage: true });

    // A visit finishes a task: the board item leaves the queue.
    await p.goto(BASE + '#/board'); await p.waitForSelector('table.grid, .columns', { timeout: 15000 });
    check(!(await p.isVisible('#trail')), `${width} Board: a trail shows on a top page`);
    await go(p, BASE + '#/company/o01');
    check(await p.isVisible('#trail'), `${width} company: no trail below a top page`);
    // The decision's button goes to the decision.
    await p.goto(BASE + '#/today'); await p.waitForSelector('.next-for-you');
    nfy = await deepText(p, '.next-for-you');
    check(!/Look at the lead board/.test(nfy) && /Read the four rules/.test(nfy), `${width} Next for you: the visited item did not finish: ${nfy.slice(0, 260)}`);
    await p.click('.next-for-you [data-next-act]');
    await p.waitForFunction(() => location.hash.startsWith('#/company/'), null, { timeout: 5000 }).catch(() => {});
    check(/#\/company\/o03$/.test(p.url()), `${width} Next for you: Decide went to ${p.url()}`);

    // Decisions: cards with plain titles, ids turned into words; the challenged slot only when there is one.
    await p.goto(BASE + '#/decisions'); await p.waitForSelector('.decisions-waiting .d-card-wrap');
    const wait = await p.$$eval('.decisions-waiting .d-q', (h) => h.map((x) => x.textContent).join(' | '));
    check(/Rotate the key of the vault \(demo\)\?/.test(wait) && !/m330f3fd|org-task0063/.test(wait), `${width} Decisions: titles "${wait}"`);
    check(/needed by/.test(await p.textContent('.decisions-waiting')), `${width} Decisions: no date line above the card`);
    const ch = ((await p.textContent('.challenged').catch(() => '')) || '').replace(/\s+/g, ' ');
    check(/Challenged since you answered 1/.test(ch) && /Send the digest on Mondays \(demo\)/.test(ch) && /Challenged by Owner B: Mondays clash/.test(ch), `${width} Decisions: challenged slot: "${ch.slice(0, 160)}"`);
    const order = await p.evaluate(() => { const w = document.querySelector('.decisions-waiting'), c = document.querySelector('.challenged'); return !!(w && c && (w.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    check(order, `${width} Decisions: the challenged slot is not after Waiting for you`);
    await wide('Decisions');
    if (OUT) await p.screenshot({ path: path.join(OUT, `decisions-${width}.png`), fullPage: true });

    // Mark done prepares the task's stage, Write it records it.
    await p.goto(BASE + '#/decisions'); await p.waitForSelector('.decisions-waiting [data-answer-dec]');
    // Answering the two waiting decisions from their cards empties the decisions from the queue.
    for (let i = 0; i < 2; i++) {
      await p.click('.decisions-waiting [data-answer-dec]');
      await p.waitForSelector('#pending'); check(/You answered: /.test(await p.textContent('#pending')), `${width} card answer: no plain summary`);
      await p.click('#w-go'); await p.waitForTimeout(400);
    }
    await p.goto(BASE + '#/today'); await p.waitForSelector('.next-for-you');
    nfy = await deepText(p, '.next-for-you');
    check(/^Next for you Read the four rules \(demo\) Mark done/.test(nfy), `${width} Next for you: after the answers: ${nfy.slice(0, 160)}`);
    await p.click('.next-for-you [data-next-act]');
    await p.waitForSelector('#pending');
    check(/Marked done: Read the four rules \(demo\)\./.test(await p.textContent('#pending')), `${width} Mark done: no plain summary`);
    await p.click('#w-go'); await p.waitForTimeout(500);
    nfy = await deepText(p, '.next-for-you');
    check(!/Read the four rules/.test(nfy), `${width} Next for you: still shows the task marked done`);

    // People with no team, agents or synthetic users (org-task0068): one line and a full-size button to Contacts.
    await go(p, BASE + '#/people');
    const pe = ((await p.textContent('main').catch(() => '')) || '').replace(/\s+/g, ' ');
    check(/Your \d+ contacts are on Contacts\./.test(pe) && !/None yet\./.test(pe) && !/Email Cell/.test(pe), `${width} People: "${pe.slice(0, 160)}"`);
    const bh = await p.$eval('.people-empty a.button', (a) => a.getBoundingClientRect().height).catch(() => 0);
    check(bh >= 44, `${width} People: Open Contacts is ${bh} px tall`);
    await p.click('.people-empty a.button'); await p.waitForFunction(() => document.querySelector('main h1')?.textContent.trim() === 'Contacts', null, { timeout: 10000 }).catch(() => {});
    check(p.url().endsWith('#/contacts') && (await p.textContent('main h1')).trim() === 'Contacts', `${width} People: Open Contacts went to ${p.url()}`);
    // What Contacts is, beside People, in one line (cl-1.crm.design, 21:45 UTC).
    check(/^Everyone in this vault, with their company, email threads and when we were last in touch\. People shows the team, our agents and synthetic users\.$/.test(((await p.textContent('main h1 + p.muted').catch(() => '')) || '').trim()), `${width} Contacts: no line on what it is`);

    // The theme lives on You.
    await go(p, BASE + '#/me');
    check(!!(await p.$('main select#theme')), `${width} You: no theme`);
    if (await p.$('main select#theme')) { await p.selectOption('main select#theme', 'night'); check(await p.evaluate(() => document.documentElement.dataset.theme) === 'night', `${width} You: the theme does not apply`); }
    check(!!(await p.$('main a[href="send/"]')), `${width} You: no link to Requests`);
    await wide('You');
    await ctx.close();
  }
  await b.close();
  console.log('errors:', JSON.stringify(errors));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
