// Browser check of R38-2 and R38-3 (crm/site/events-view.mjs): the event batch view, one person's Communication block and
// due dates (R38-3: a made-up due date of Dinis's, the Overdue filter, sort by due, the Due form up to its confirm step).
// Serves crm/_build/site on 8771 and adds made-up day folders (days/<date>/people/<slug>/) to the demo bundle as it loads.
// At 390, 900 and 1440: Today names the event; #/events opens the one event's batch view (table from 641 px, cards below);
// Dinis's waits come first; the filters keep the right rows; a person's page shows the five strands folded, the next step
// and who it waits on; nothing on these pages writes; axe finds nothing in #main.
//   node crm/scripts/build-site.mjs && NODE_PATH=<folder with @axe-core/playwright@4.10.1>/node_modules:<playwright's node_modules> node crm/tests/browser-events.cjs
// Made-up people only. By cl-2.crm.llm-dev@dinis gen 6, 9 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');

const BUILD = 'crm/_build/site', PORT = 8771, ORIGIN = `http://localhost:${PORT}`;
if (!fs.existsSync(path.join(BUILD, 'events-view.mjs'))) { console.log(`NOT RUN: no built site with events-view.mjs at ${BUILD} (run node crm/scripts/build-site.mjs first)`); process.exit(2); }
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: BUILD, stdio: 'ignore' });

const j = (o) => JSON.stringify(o);
const rec = (slug, day) => j({ schema: 'bh.person/1', id: `person:${slug}`, day, name: `${slug.split('-')[0]} Example`, role: 'not listed', org: 'Example Org', source: { file: 'x' }, status: 'met', added_by: 'made-up-day-agent', added_at: `${day}T12:00:00Z` });
const DAYS = {
  'days/2026-12-09/people/ana-a/record.json': rec('ana-a', '2026-12-09'), 'days/2026-12-09/people/ana-a/notes.md': 'n',
  'days/2026-12-10/people/dee-d/record.json': rec('dee-d', '2026-12-10'), 'days/2026-12-10/people/dee-d/notes.md': 'n', 'days/2026-12-10/people/dee-d/article-talk.md': '---\nurl: https://news.example.com/talk\n---\nmade up', 'days/2026-12-10/people/dee-d/deck-x.svg': '<svg/>',
  'days/2026-12-09/people/bo-b/record.json': rec('bo-b', '2026-12-09'), 'days/2026-12-09/people/bo-b/notes.md': 'n', 'days/2026-12-09/people/bo-b/draft.md': 'd',
  'crm/follow-up/days-2026-12-08/cy-c.json': j({ v: 1, event: 'days-2026-12-08', person: 'cy-c', due: '2026-11-20', by: 'Made-up Owner', at: '2026-11-19T10:00:00Z' }), // the demo's today is 23 Nov 2026
  'days/2026-12-08/people/cy-c/record.json': rec('cy-c', '2026-12-08'), 'days/2026-12-08/people/cy-c/notes.md': 'n', 'days/2026-12-08/people/cy-c/draft.md': 'd', 'days/2026-12-08/people/cy-c/article-x.md': 'a',
};

let bad = 0;
const check = (tag, what, ok, more = '') => { console.log(tag, what, ok ? 'ok' : `FAIL ${more}`); if (!ok) bad++; };
const axeIds = async (page) => (await new AxeBuilder({ page }).include('#main').analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);

async function open(browser, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  const p = await ctx.newPage();
  const writes = [];
  p.on('request', (r) => { if (r.method() !== 'GET') writes.push(`${r.method()} ${r.url()}`); });
  await p.route('**/demo/twin.json', async (route) => {
    const res = await route.fetch(), b = await res.json();
    b.files = { ...b.files, ...DAYS };
    await route.fulfill({ response: res, body: JSON.stringify(b), headers: { ...res.headers(), 'content-type': 'application/json' } });
  });
  return { ctx, p, writes };
}

(async () => {
  await new Promise((r) => setTimeout(r, 600));
  const browser = await chromium.launch();
  try {
    for (const width of [390, 900, 1440]) {
      const tag = `[${width}]`, { ctx, p, writes } = await open(browser, width);
      await p.goto(`${ORIGIN}/#/today`); await p.waitForSelector('#main h1');
      // F12: Today shows the event as a By event block (it was one line, .today-events).
      const line = ((await p.locator('.today-by-event .tbe-counts').first().textContent().catch(() => '')) || '').replace(/\s+/g, ' ');
      check(tag, 'Today names the event with its counts', /4 people met · 2 waiting for you · ! 1 overdue/.test(line), line);
      check(tag, 'F12: the people waiting for you link to their row at the event', await p.locator('.today-by-event .tbe-people a[href^="#/event/"]').count() === 2);
      check(tag, 'F12: axe on Today with events', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      check(tag, 'F12: Today does not scroll sideways', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      check(tag, 'F12: the numbers are one quiet line, no tiles', await p.locator('.dash-quiet').count() === 1 && await p.locator('.dash .tiles').count() === 0);
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/today-${width}.png`, fullPage: true });
      await p.goto(`${ORIGIN}/#/events`); await p.waitForSelector('#main h1');
      check(tag, 'one event opens straight into its batch view', await p.locator('#event-derived').count() === 1);
      const table = await p.locator('.event-table').isVisible(), cards = await p.locator('.event-cards').isVisible();
      check(tag, width <= 640 ? 'cards on a phone' : 'a table from 641 px', width <= 640 ? cards && !table : table && !cards);
      const sel = width <= 640 ? '.event-card > a' : '.event-table tbody td:first-child a';
      const names = await p.locator(sel).allTextContents();
      check(tag, 'Dinis\'s waits first, then by name', JSON.stringify(names) === JSON.stringify(['bo Example', 'cy Example', 'ana Example', 'dee Example']), JSON.stringify(names));
      check(tag, 'each mark says its strand and state in words', (await p.locator('.strand-mark .sr-only').first().textContent()) === 'Debrief: ready');
      check(tag, 'axe: batch view clean', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      await p.goto(`${ORIGIN}/#/event/days-2026-12-08?show=waiting`); await p.waitForSelector('#main h1');
      check(tag, 'Waiting for me keeps the two drafts', (await p.locator(sel).allTextContents()).length === 2);
      check(tag, 'the chosen filter is marked current', (await p.locator('.filters[aria-label="Show"] a[aria-current="true"]').textContent()) === 'Waiting for me');
      await p.goto(`${ORIGIN}/#/event/days-2026-12-08?show=overdue`); await p.waitForSelector('#main h1');
      check(tag, 'Overdue keeps the one past its date', JSON.stringify(await p.locator(sel).allTextContents()) === JSON.stringify(['cy Example']));
      const due = await p.locator('.due-overdue').first().textContent();
      check(tag, 'overdue said in words, with a mark', /20 Nov 2026, overdue by 3 days/.test(due || '') && await p.locator('.due-overdue .due-mark').count() > 0, due);
      await p.goto(`${ORIGIN}/#/event/days-2026-12-08?sort=due`); await p.waitForSelector('#main h1');
      check(tag, 'sort by due puts the dated one first', (await p.locator(sel).first().textContent()) === 'cy Example');
      check(tag, 'axe: sorted view clean', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      await p.goto(`${ORIGIN}/#/event/days-2026-12-08?show=not-started`); await p.waitForSelector('#main h1');
      check(tag, 'Not started keeps the one with nothing made', JSON.stringify(await p.locator(sel).allTextContents()) === JSON.stringify(['ana Example']), JSON.stringify(await p.locator(sel).allTextContents()));
      await p.goto(`${ORIGIN}/#/event/%E0`); await p.waitForSelector('#main h1');
      check(tag, 'a malformed address says No such event (security R38-a)', (await p.locator('#main h1').textContent()) === 'No such event');
      await p.goto(`${ORIGIN}/#/event/days-2026-12-08/%E0`); await p.waitForSelector('#main h1');
      check(tag, 'a malformed person address says Not found', (await p.locator('#main h1').textContent()) === 'Not found');
      await p.goto(`${ORIGIN}/#/event/days-2026-12-08/cy-c`); await p.waitForSelector('#main h1');
      check(tag, 'the person page names them', (await p.locator('#main h1').textContent()) === 'cy Example');
      check(tag, 'five strands, folded', await p.locator('details.strand').count() === 5 && await p.locator('details.strand[open]').count() === 0);
      check(tag, 'the next step and who it waits on', /Next: Approve the follow-up/.test(await p.locator('.next-step').textContent()) && /waits on you/.test(await p.locator('.next-step').textContent()));
      await p.locator('details.strand').nth(1).locator('summary').click();
      check(tag, 'opening Articles lists the proposal and its source', /article-x\.md/.test(await p.locator('details.strand').nth(1).textContent()) && /made-up-day-agent/.test(await p.locator('details.strand').nth(1).textContent()));
      check(tag, 'his own date and who set it', /set by Made-up Owner, 19 Nov 2026/.test(await p.locator('#due-line').textContent()) && await p.locator('#due-clear').count() === 1);
      check(tag, 'axe: person page clean', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      await p.goto(`${ORIGIN}/#/event/days-2026-12-08/ana-a`); await p.waitForSelector('#due-form');
      check(tag, 'no due date yet, in words', /No due date yet\. Set one here/.test(await p.locator('#due-line').textContent()));
      await p.fill('#due-date', '2026-11-30'); await p.click('#due-form button[type="submit"]');
      await p.waitForSelector('#pending');
      const pend = await p.locator('#pending').textContent();
      check(tag, 'Save asks first, naming the one file it writes', /crm\/follow-up\/days-2026-12-08\/ana-a\.json/.test(pend) && /"due": "2026-11-30"/.test(pend), pend.slice(0, 200));
      // R38-4: ticks on what the agent left, named for screen readers; the question; Save goes to the confirm step.
      await p.goto(`${ORIGIN}/#/event/days-2026-12-08/dee-d`); await p.waitForSelector('#picks-form');
      check(tag, 'one group per item, named by its title', await p.locator('fieldset.pick[aria-label="article-talk.md"]').count() === 1 && await p.locator('fieldset.pick').count() === 2);
      check(tag, 'a link shows where it goes; none says why', /goes to: news\.example\.com/.test(await p.locator('fieldset.pick').first().textContent()) && /No link yet\. Ask the newsroom agent for its link\./.test(await p.locator('fieldset.pick').nth(1).textContent()));
      check(tag, 'the first-or-second question is asked', await p.locator('[data-place="first"]').count() === 1 && /Asked once for this person/.test(await p.locator('.picks-place').textContent()));
      check(tag, 'axe: ticks clean', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      await p.locator('fieldset.pick').first().getByLabel('Send').check(); await p.locator('fieldset.pick').nth(1).getByLabel('Skip').check();
      await p.click('#picks-form button[type="submit"]'); await p.waitForSelector('#pending');
      const tk = await p.locator('#pending').textContent();
      check(tag, 'Save asks first, naming the ticks file', /crm\/follow-up\/days-2026-12-08\/dee-d\.picks\.json/.test(tk) && /1 to send, 1 to skip/.test(tk), tk.slice(0, 200));
      // R38-6: a materials request from their page, up to its confirm step, which shows the whole new file.
      await p.goto(`${ORIGIN}/#/events`); await p.waitForSelector('#main h1');
      await p.goto(`${ORIGIN}/#/event/days-2026-12-08/dee-d`); await p.waitForSelector('#mat-form', { state: 'attached' });
      await p.click('.mat-ask summary'); await p.getByLabel('A short deck').check();
      await p.fill('#mat-what', 'Made-up: their three roles on one page'); await p.fill('#mat-why', 'Made-up: they asked');
      check(tag, 'axe: materials form clean', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      await p.click('#mat-form button[type="submit"]'); await p.waitForFunction(() => /Ask for this\?/.test(document.querySelector('#pending')?.textContent || ''));
      const mt = await p.locator('#pending').textContent();
      check(tag, 'materials: Ask asks first and shows the whole request file', /crm\/materials\/days-2026-12-08\/dee-d\/mr-[0-9a-f]{8}\.json/.test(mt) && /"kind": "deck"/.test(mt) && /Anything paid is quoted to Dinis first/.test(mt) && /"spend": "none without Dinis's quote and yes"/.test(mt), mt.slice(0, 300));
      // R38-5: the articles at the event, each once, with who it is for; a tick asks first and shows the whole file.
      await p.goto(`${ORIGIN}/#/event/days-2026-12-08`); await p.waitForSelector('#main h1');
      await p.click('a[href="#/event/days-2026-12-08/_articles"]'); await p.waitForSelector('.article-row');
      check(tag, 'articles page: one row per linked article, who and where', /^Articles at /.test(await p.locator('#main h1').textContent()) && /goes to: news\.example\.com; for 1 person/.test(await p.locator('.article-row').first().textContent()));
      check(tag, 'articles page: one with no link is listed by person', /Articles with no link yet/.test(await p.locator('#main').textContent()));
      check(tag, 'axe: articles page clean', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      await p.locator('.article-row [data-tick="send"]').first().click(); await p.waitForSelector('#pending');
      const at = await p.locator('#pending').textContent();
      check(tag, 'articles page: a tick asks first and shows the whole ticks file', /crm\/follow-up\/days-2026-12-08\/dee-d\.picks\.json/.test(at) && /"choice": "send"/.test(at) && /every other tick/.test(at), at.slice(0, 200));
      check(tag, 'nothing sent over the network', writes.length === 0, writes.join(', '));
      const sideways = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      check(tag, 'no sideways scroll', !sideways);
      await ctx.close();
    }
  } finally { await browser.close(); server.kill(); }
  console.log(bad ? `${bad} FAILED` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
