// Browser check of the first visit (org-task0064; cl-1.crm.design's ledger crm-ux-030 to 035), on the demo at 390 and
// 1440 px: the owner's menu (Decisions, Today, Board, People, You), the vault's name only in the header, the demo band,
// no trail on top pages, the theme on You and not in the top bar, the welcome page, and Next for you: drawn from the
// vault's tasks for this person, each item finishing by its done_when (a visit, or Mark done and Write it), and the pane
// gone when nothing actionable is left; People's way to Contacts when it has no one of its own (org-task0068). The demo bundle is served with a made-up person named Owner A and two tasks.
//   node crm/tests/browser-firstvisit.cjs [out-folder]   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const BASE = 'http://localhost:8765/';
const OUT = process.argv[2] || null;
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
// Text of an element with the text of the components inside it (their shadow roots), as a reader sees it.
const deepText = (p, sel) => p.evaluate((sel) => { const walk = (n) => { let t = ''; for (const c of n.childNodes) t += c.nodeType === 3 ? c.textContent + ' ' : c.nodeType === 1 && !['STYLE', 'SCRIPT', 'TEMPLATE'].includes(c.tagName) ? walk(c) + ' ' : ''; if (n.shadowRoot) t += walk(n.shadowRoot); return t; }; const el = document.querySelector(sel); return el ? walk(el).replace(/\s+/g, ' ').trim() : ''; }, sel);
// Wait until a component has drawn (it fetches its own markup first).
const drawn = (p, sel) => p.waitForFunction((sel) => !!document.querySelector(sel)?.shadowRoot?.querySelector('[data-role]'), sel, { timeout: 15000 });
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

    await p.goto(BASE + '#/today'); await p.waitForSelector('.next-for-you crm-next-for-you', { timeout: 15000 }); await drawn(p, 'crm-next-for-you');
    const menu = await p.$$eval('header.bar nav a', (as) => as.map((a) => a.textContent.trim()));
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
    const top = await p.evaluate(() => { const n = document.querySelector('.next-for-you'), l = document.querySelector('.decisions-line'); return !!(n && l && (n.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    check(top, `${width} Next for you: not above the decisions line`);
    await wide('Today');
    if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, `today-${width}.png`) }); }
    // The welcome shows the same queue: never "Nothing needs you right now" while Today has something.
    await p.goto(BASE + '#/welcome'); await p.waitForSelector('.welcome-head h1'); await drawn(p, 'crm-next-for-you');
    const wq = await deepText(p, 'main');
    check(/Your next step Next for you Offer Example Security \(demo\) a four-week pilot\?/.test(wq) && !/Nothing needs you/.test(wq), `${width} welcome: not the same queue: ${wq.slice(0, 200)}`);
    check((await p.textContent('.welcome-head h1')).trim() === 'Welcome to the demo', `${width} welcome: "${(await p.textContent('.welcome-head h1')).trim()}"`);
    if (OUT) await p.screenshot({ path: path.join(OUT, `welcome-${width}.png`), fullPage: true });

    // A visit finishes a task: the board item leaves the queue.
    await p.goto(BASE + '#/board'); await p.waitForSelector('table.grid, .columns', { timeout: 15000 });
    check(!(await p.isVisible('#trail')), `${width} Board: a trail shows on a top page`);
    await p.goto(BASE + '#/company/o01'); await p.waitForSelector('h1');
    check(await p.isVisible('#trail'), `${width} company: no trail below a top page`);
    // The decision's button goes to the decision.
    await p.goto(BASE + '#/today'); await drawn(p, 'crm-next-for-you');
    nfy = await deepText(p, '.next-for-you');
    check(!/Look at the lead board/.test(nfy) && /Read the four rules/.test(nfy), `${width} Next for you: the visited item did not finish: ${nfy.slice(0, 260)}`);
    await p.evaluate(() => document.querySelector('crm-next-for-you').shadowRoot.querySelector('[data-action="do"]').click());
    await p.waitForFunction(() => location.hash.startsWith('#/company/'), null, { timeout: 5000 }).catch(() => {});
    check(/#\/company\/o03$/.test(p.url()), `${width} Next for you: Decide went to ${p.url()}`);

    // Decisions: cards (crm-decision-card) with plain titles, ids turned into words; the challenged slot only when there is one.
    await p.goto(BASE + '#/decisions'); await p.waitForSelector('.decisions-waiting crm-decision-card'); await drawn(p, '.decisions-waiting crm-decision-card:last-of-type');
    await p.waitForFunction(() => [...document.querySelectorAll('.decisions-waiting crm-decision-card')].every((c) => c.shadowRoot?.querySelector('[data-role="title"]')?.textContent), null, { timeout: 15000 });
    const wait = await p.evaluate(() => [...document.querySelectorAll('.decisions-waiting crm-decision-card')].map((c) => c.shadowRoot.querySelector('[data-role="title"]').textContent).join(' | '));
    check(/Rotate the key of the vault \(demo\)\?/.test(wait) && !/m330f3fd|org-task0063/.test(wait), `${width} Decisions: titles "${wait}"`);
    check(/needed by/.test(await p.textContent('.decisions-waiting')), `${width} Decisions: no date line above the card`);
    const ch = ((await p.textContent('.challenged').catch(() => '')) || '').replace(/\s+/g, ' ');
    check(/Challenged since you answered 1/.test(ch) && /Send the digest on Mondays \(demo\)/.test(ch) && /Challenged by Owner B: Mondays clash/.test(ch), `${width} Decisions: challenged slot: "${ch.slice(0, 160)}"`);
    const order = await p.evaluate(() => { const w = document.querySelector('.decisions-waiting'), c = document.querySelector('.challenged'); return !!(w && c && (w.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    check(order, `${width} Decisions: the challenged slot is not after Waiting for you`);
    await wide('Decisions');
    if (OUT) await p.screenshot({ path: path.join(OUT, `decisions-${width}.png`), fullPage: true });

    // Mark done prepares the task's stage, Write it records it.
    await p.goto(BASE + '#/decisions'); await p.waitForSelector('crm-decision-card'); await drawn(p, 'crm-decision-card');
    // Answering the two waiting decisions from their cards empties the decisions from the queue.
    for (let i = 0; i < 2; i++) {
      await drawn(p, '.decisions-waiting crm-decision-card');
      await p.evaluate(() => document.querySelector('.decisions-waiting crm-decision-card').shadowRoot.querySelector('[data-answer]').click());
      await p.waitForSelector('#pending'); check(/You answered: /.test(await p.textContent('#pending')), `${width} card answer: no plain summary`);
      await p.click('#w-go'); await p.waitForTimeout(400);
    }
    await p.goto(BASE + '#/today'); await drawn(p, 'crm-next-for-you');
    nfy = await deepText(p, '.next-for-you');
    check(/^Next for you Read the four rules \(demo\) Mark done/.test(nfy), `${width} Next for you: after the answers: ${nfy.slice(0, 160)}`);
    await p.evaluate(() => document.querySelector('crm-next-for-you').shadowRoot.querySelector('[data-action="do"]').click());
    await p.waitForSelector('#pending');
    check(/Marked done: Read the four rules \(demo\)\./.test(await p.textContent('#pending')), `${width} Mark done: no plain summary`);
    await p.click('#w-go'); await p.waitForTimeout(500);
    nfy = await deepText(p, '.next-for-you');
    check(!/Read the four rules/.test(nfy), `${width} Next for you: still shows the task marked done`);

    // About this page: a button opens the side panel over the page; Esc closes it.
    await p.goto(BASE + '#/decisions'); await drawn(p, 'crm-about-page');
    await p.evaluate(() => document.querySelector('crm-about-page').shadowRoot.querySelector('[data-action="toggle"]').click());
    const about = await deepText(p, 'crm-about-page');
    check(/× Decisions Not written yet: this page has no record\. Page id decisions/.test(about), `${width} About: "${about.slice(0, 160)}"`);
    await p.keyboard.press('Escape');
    check(await p.evaluate(() => document.querySelector('crm-about-page').shadowRoot.querySelector('.panel').hidden), `${width} About: Esc does not close it`);

    // People with no team, agents or synthetic users (org-task0068): one line and a full-size button to Contacts.
    await p.goto(BASE + '#/people'); await p.waitForSelector('h1');
    const pe = ((await p.textContent('main').catch(() => '')) || '').replace(/\s+/g, ' ');
    check(/Your \d+ contacts are on Contacts\./.test(pe) && !/None yet\./.test(pe) && !/Email Cell/.test(pe), `${width} People: "${pe.slice(0, 160)}"`);
    const bh = await p.$eval('.people-empty a.button', (a) => a.getBoundingClientRect().height).catch(() => 0);
    check(bh >= 44, `${width} People: Open Contacts is ${bh} px tall`);
    await p.click('.people-empty a.button'); await p.waitForFunction(() => document.querySelector('main h1')?.textContent.trim() === 'Contacts', null, { timeout: 10000 }).catch(() => {});
    check(p.url().endsWith('#/contacts') && (await p.textContent('main h1')).trim() === 'Contacts', `${width} People: Open Contacts went to ${p.url()}`);

    // The theme lives on You.
    await p.goto(BASE + '#/me'); await p.waitForSelector('h1');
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
