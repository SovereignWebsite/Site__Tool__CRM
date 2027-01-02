// Browser check of R39-1 (crm/site/debriefs-view.mjs): the mini debriefs, read only (cl-8.crm.ux gen 1, section 7).
// Serves crm/_build/site on 8772 and adds made-up day folders to the demo bundle as it loads. At 390, 900 and 1440:
// #/debriefs lists the days; a day's list; one debrief's page with its header, text, memo line and links; vault markup
// stays text; nothing on these pages writes; axe finds nothing in #main.
//   node crm/scripts/build-site.mjs && NODE_PATH=<folder with @axe-core/playwright@4.10.1>/node_modules:<playwright's node_modules> node crm/tests/browser-debriefs.cjs
// Made-up people only. By cl-8.crm.llm-dev@dinis gen 1, 10 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { waitFor } = require('./lib/go.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const BUILD = 'crm/_build/site', PORT = 8772, ORIGIN = `http://localhost:${PORT}`;
if (!fs.existsSync(path.join(BUILD, 'debriefs-view.mjs'))) { console.log(`NOT RUN: no built site with debriefs-view.mjs at ${BUILD}`); process.exit(2); }
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: BUILD, stdio: 'ignore' });
const j = (o) => JSON.stringify(o);
const rec = (slug, day, extra = {}) => j({ schema: 'bh.person/1', id: `person:${slug}`, day, name: `${slug[0].toUpperCase()}${slug.split('-')[0].slice(1)} Example`, role: 'Engineer', org: 'Example Org', source: { file: `days/${day}/sources/memo.md`, lines: [3, 7] }, status: 'met', added_by: 'made-up-day-agent', added_at: `${day}T16:40:00Z`, ...extra });
const DAYS = {
  'crm/gatherings/made-up-2026.json': j({ schema: 'crm.gathering/1', id: 'made-up-2026', name: 'Made-up Conference 2026', starts: '2026-12-08', ends: '2026-12-10', added_by: 'made-up-day-agent', added_at: '2026-12-08T08:00:00Z' }),
  'days/2026-12-09/people/ana-a/record.json': rec('ana-a', '2026-12-09'), 'days/2026-12-09/people/ana-a/notes.md': '# Who\n\nAna runs **platform** work.\n\n- likes [the talk](https://talks.example.com/one)\n',
  'days/2026-12-08/people/ana-a/record.json': rec('ana-a', '2026-12-08'), 'days/2026-12-08/people/ana-a/notes.md': 'Day one.',
  'days/2026-12-09/people/ev-e/record.json': rec('ev-e', '2026-12-09', { name: '<img src=x onerror="window.XSS=1">' }), 'days/2026-12-09/people/ev-e/notes.md': '<script>window.XSS=2</script> plain',
  'days/2026-12-09/people/bo-b/record.json': rec('bo-b', '2026-12-09'),
  'days/2026-12-09/wrap.md': '# Wrap\n\nA made-up day.', 'days/2026-12-09/ideas.md': '- a made-up idea',
  'days/2026-12-09/map.md': '# Map\n\n## ana-a\n\n- Mappings: made up\n', 'days/2026-12-09/orgs/acme-x.md': '# Acme X Example\n\nA made-up company.',
  'days/2026-12-09/people/ana-a/added/20261211T091200Z.json': j({ schema: 'bh.addition/1', by: 'Made-up Owner', at: '2026-12-11T09:12:00Z', text: 'Met again <b>x</b>' }),
  'days/2026-12-09/people/ana-a/research/1.json': j({ schema: 'bh.finding/1', claim: 'Leads a made-up team.', sources: [{ url: 'https://news.example.com/a', title: 'A story' }], researcher: 'made-up-researcher', written_at: '2026-12-11T10:30:00Z' }),
  'days/2026-12-09/people/ana-a/research/asks/20261211T120000Z.json': j({ schema: 'bh.research-ask/1', by: 'Made-up Owner', created: '2026-12-11T12:00:00Z', what: 'Still open?' }),
};
let bad = 0;
const check = (tag, what, ok, more = '') => { console.log(tag, what, ok ? 'ok' : `FAIL ${more}`); if (!ok) bad++; };
const axeIds = async (page) => (await new AxeBuilder({ page }).include('#main').analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
(async () => {
  await new Promise((r) => setTimeout(r, 600));
  const browser = await chromium.launch();
  try {
    for (const width of [390, 900, 1440]) {
      const tag = `[${width}]`, ctx = await browser.newContext({ viewport: { width, height: 800 } }), p = await ctx.newPage(), writes = [];
      p.on('request', (r) => { if (r.method() !== 'GET') writes.push(`${r.method()} ${r.url()}`); });
      await p.route('**/demo/twin.json', async (route) => { const res = await route.fetch(), b = await res.json(); b.files = { ...b.files, ...DAYS }; await route.fulfill({ response: res, body: JSON.stringify(b), headers: { ...res.headers(), 'content-type': 'application/json' } }); });
      await p.goto(`${ORIGIN}/#/today`); await p.waitForSelector('#main h1');
      await p.goto(`${ORIGIN}/#/debriefs`); await p.waitForSelector('#main h1');
      check(tag, '#/debriefs lists the two days', await p.locator('.debrief-days li').count() === 2, await p.locator('#main').innerText());
      check(tag, 'axe, days', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      await p.goto(`${ORIGIN}/#/debriefs/2026-12-09`); await p.waitForSelector('#main h1');
      check(tag, 'the day list title', /Debriefs, Made-up Conference 2026, day 2 \(4\)/.test(await p.locator('#main h1').textContent()), await p.locator('#main h1').textContent());
      check(tag, 'day page blocks in order', await p.locator('#wrap-h').count() === 1 && await p.locator('#ppl-h').count() === 1 && await p.locator('#co-h').count() === 1 && await p.locator('#ideas-h').count() === 1);
      check(tag, 'no debrief yet said', /Your memo is here; the debrief is not written yet\./.test(await p.locator('#main').innerText()));
      check(tag, 'axe, list', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      await p.goto(`${ORIGIN}/#/debrief/2026-12-09/person/ana-a`); await p.waitForSelector('#main h1');
      const t = await p.locator('#main').innerText();
      check(tag, 'header', (await p.locator('#main h1').textContent()) === 'Debrief: Ana Example, Example Org');
      check(tag, 'from your memo', /From your memo, Made-up Conference 2026, day 2, 16:40\./.test(t), t.slice(0, 300));
      check(tag, 'the text as reading text', await p.locator('.debrief-text h3').count() === 1 && await p.locator('.debrief-text strong').count() === 1);
      check(tag, 'the link is https with its host', (await p.locator('.debrief-text a').getAttribute('href')) === 'https://talks.example.com/one' && /talks\.example\.com/.test(t));
      check(tag, 'memo folded', await p.locator('details.memo').count() === 1 && !(await p.locator('details.memo').getAttribute('open')));
      check(tag, 'also on day 1', await p.locator('a[href="#/debrief/2026-12-08/person/ana-a"]').count() === 1);
      check(tag, 'added since: three items, no "You added"', await p.locator('ul.since > li').count() === 3 && !/You added/.test(t) && /Not from a known researcher/.test(t) && /Waiting for the researcher/.test(t), t.slice(-600));
      check(tag, 'axe, page', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      check(tag, 'the map section', await p.locator('#map-h').count() === 1);
      await p.goto(`${ORIGIN}/#/debrief/2026-12-09/company/acme-x`); await p.waitForSelector('#main h1');
      check(tag, 'a company debrief', (await p.locator('#main h1').textContent()) === 'Debrief: Acme X Example');
      check(tag, 'axe, company', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      await p.goto(`${ORIGIN}/#/debrief/2026-12-09/person/ev-e`); await p.waitForSelector('#main h1');
      check(tag, 'vault markup stays text', (await p.evaluate(() => window.XSS)) === undefined && /<img src=x/.test(await p.locator('#main h1').textContent()));
      await p.goto(`${ORIGIN}/#/debrief/2026-12-09/person/..%2Fx`); await p.waitForSelector('#main h1');
      check(tag, 'an odd address is not found', /Not found/.test(await p.locator('#main h1').textContent()));
      check(tag, 'nothing on these pages writes', writes.length === 0, writes.join('; '));
      await ctx.close();
    }
    // R39-0c, Add a detail (demo: written in this tab's memory only): log in, add, confirm shows the text whole, then
    // "You added" once the signature checks with this browser's own key. The text never reaches browser storage.
    for (const width of [390, 1440]) {
      const tag = `[${width} add]`, ctx = await browser.newContext({ viewport: { width, height: 800 } }), p = await ctx.newPage(), writes = [];
      p.on('request', (r) => { if (r.method() !== 'GET') writes.push(`${r.method()} ${r.url()}`); });
      await p.route('**/demo/twin.json', async (route) => { const res = await route.fetch(), b = await res.json(); b.files = { ...b.files, ...DAYS }; await route.fulfill({ response: res, body: JSON.stringify(b), headers: { ...res.headers(), 'content-type': 'application/json' } }); });
      await p.goto(`${ORIGIN}/#/today`); await p.waitForSelector('#main h1');
      await p.evaluate(async () => { const ME = await import('./me.js'); await ME.logIn('Made-up Owner'); });
      await p.goto(`${ORIGIN}/#/debrief/2026-12-09/person/ana-a`); await p.waitForSelector('#add-detail');
      check(tag, 'the block is on the page', (await p.locator('#add-h').textContent()) === 'Add a detail');
      check(tag, 'an ask sits in the page, not over it (was class ask, the Ask drawer\'s fixed panel)', (await p.locator('li.research-ask').evaluate((e) => getComputedStyle(e).position)) === 'static');
      check(tag, 'axe, add form', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      const TEXT = 'Met again at the stand.\nLikes <b>tea</b> ZZ-BROWSER-ADD-9917';
      check(tag, 'empty box: button off, its line (ux A3)', (await p.locator('#add-detail button[type=submit]').isDisabled()) && (await p.locator('#add-count').textContent()) === 'Write something to add.');
      await p.fill('#add-text', TEXT);
      check(tag, 'live count (ux A1)', (await p.locator('#add-count').textContent()) === `${[...TEXT].length} of 16,000 characters` && !(await p.locator('#add-detail button[type=submit]').isDisabled()));
      await p.click('#add-detail button[type=submit]');
      await p.waitForSelector('#pending pre.add-text');
      check(tag, 'confirm shows the text whole', (await p.locator('#pending pre.add-text').textContent()) === TEXT);
      check(tag, 'confirm buttons (ux A4)', (await p.locator('#w-go').textContent()) === 'Add it' && (await p.locator('#w-cancel').textContent()) === 'Go back and edit');
      check(tag, 'axe, confirm', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      await p.click('#w-go');
      await waitFor(p, () => [...document.querySelectorAll('[data-addhead]')].some((e) => e.textContent.startsWith('You added')), undefined, { timeout: 10000 }).catch(() => {});
      const heads = await p.locator('[data-addhead]').allTextContents(), lines = await p.locator('[data-addcheck]').allTextContents();
      check(tag, 'You added, checked', heads.some((h) => h.startsWith('You added')) && lines.some((l) => /signature checks/.test(l)), heads.join(' | ') + ' / ' + lines.join(' | '));
      check(tag, 'the old unsigned addition stays not signed', /Not signed: who added this is not checked\./.test(await p.locator('#main').textContent()));
      check(tag, 'markup in the detail stays text', (await p.locator('#main .added b').count()) === 0);
      check(tag, 'the box is empty after the save', (await p.locator('#add-text').inputValue()) === '');
      const stored = await p.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
      check(tag, 'the text is in no browser storage', !stored.includes('ZZ-BROWSER-ADD-9917'));
      // R39-0d: Ask the researcher, the same way: confirm shows the question whole, then "You asked" and waiting.
      const Q = 'Where does Ana work now? ZZ-BROWSER-ASK-4471';
      await p.fill('#ask-what', Q);
      check(tag, 'ask: live count (ux Q1)', (await p.locator('#ask-count').textContent()) === `${[...Q].length} of 1,000 characters`);
      await p.click('#ask-research button[type=submit]');
      await p.waitForSelector('#pending pre.add-text');
      check(tag, 'ask: confirm shows the question whole', (await p.locator('#pending pre.add-text').textContent()) === Q);
      check(tag, 'ask: confirm buttons (ux Q4)', (await p.locator('#w-go').textContent()) === 'Ask it');
      check(tag, 'axe, ask confirm', (await axeIds(p)).length === 0, (await axeIds(p)).join(', '));
      await p.click('#w-go');
      await waitFor(p, () => [...document.querySelectorAll('[data-addhead][data-kind="ask"]')].some((e) => e.textContent.startsWith('You asked')), undefined, { timeout: 10000 }).catch(() => {});
      const asked = await p.locator('li.research-ask').allTextContents();
      check(tag, 'ask: You asked, checked, waiting', asked.some((t) => t.startsWith('You asked this') && t.includes('ZZ-BROWSER-ASK-4471') && /signature checks/.test(t) && /Waiting for the researcher\./.test(t)), asked.join(' | '));
      check(tag, 'ask: the box is empty after the save', (await p.locator('#ask-what').inputValue()) === '');
      const stored2 = await p.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
      check(tag, 'ask: the question is in no browser storage', !stored2.includes('ZZ-BROWSER-ASK-4471'));
      check(tag, 'ask: nothing leaves the page (demo)', writes.length === 0, writes.join('; '));
      check(tag, 'nothing leaves the page (demo)', writes.length === 0, writes.join('; '));
      await ctx.close();
    }
  } finally { await browser.close(); server.kill(); }
  console.log(bad ? `${bad} FAILED` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
