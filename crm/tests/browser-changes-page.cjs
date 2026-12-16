// Browser check of the What changed page, /changes/ (Dinis, 16 Dec 2026, of changes.json: "can you also add a page to see
// this in a consumable way"). Serves site/changes/ with a made-up changes.json; at 390 and 1440: grouped by version newest
// first, the area tag, the commit linked to GitHub, the note folded under More, search filters, a script in the data is
// only text; axe; no sideways scroll. A missing list says so.
//   node crm/tests/browser-changes-page.cjs
// By cl-2.crm.dev@dinis gen 1, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const DIR = path.join(__dirname, '..', '..', 'site', 'changes');
const PORT = 8783, BASE = `http://localhost:${PORT}/`;
const DATA = { version: 'v0.1.2', commit: 'abc1234', date: '2026-12-16', repository: 'https://github.com/SovereignWebsite/Site__Tool__CRM', changes: [
  { version: 'v0.1.2', commit: 'abc1234', date: '2026-12-16', what: 'crm: the inbox, read only', detail: 'A longer note about the inbox <script>window.__pwned=1</script>' },
  { version: 'v0.1.2', commit: 'def5678', date: '2026-12-15', what: 'ci: more browser tests' },
  { version: 'v0.1.1', commit: '0123abc', date: '2026-12-14', what: 'A change with no area', detail: 'Its note' },
] };
let serveData = true;
const srv = http.createServer((req, res) => {
  const p = new URL(req.url, BASE).pathname;
  if (p === '/changes.json') { if (!serveData) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(DATA)); }
  const f = p === '/changes/' ? 'index.html' : p.replace(/^\/changes\//, '');
  const file = path.join(DIR, f); if (!file.startsWith(DIR) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); fs.createReadStream(file).pipe(res);
});
const errors = []; const check = (ok, what) => { if (!ok) errors.push(what); };
(async () => {
  await new Promise((r) => srv.listen(PORT, r));
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } }); const P = await ctx.newPage();
    P.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    P.on('console', (m) => { if (/Content Security Policy/.test(m.text())) errors.push(`${width}: CSP refused something: ${m.text()}`); });
    await P.goto(BASE + 'changes/'); await P.waitForSelector('.ch-list li');
    check(/script-src 'self'/.test(await P.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content') || '') && (await P.evaluate(() => getComputedStyle(document.querySelector('.ch-list>li')).borderTopStyle)) === 'solid', `${width}: strict CSP, styles from changes.css (CH1-1)`);
    const heads = await P.$$eval('h2.ch-version', (h) => h.map((x) => x.textContent));
    check(heads.length === 2 && /^v0\.1\.2 /.test(heads[0]) && /2 changes/.test(heads[0]) && /^v0\.1\.1 /.test(heads[1]), `${width}: grouped by version, newest first (${heads.join(' | ')})`);
    const first = await P.textContent('.ch-list li');
    check(/crm/.test(await P.textContent('.ch-list li .ch-area')) && /the inbox, read only/.test(first) && /16 Dec 2026/.test(first), `${width}: area, what and date (${first})`);
    check((await P.getAttribute('.ch-list li .ch-meta a', 'href')) === 'https://github.com/SovereignWebsite/Site__Tool__CRM/commit/abc1234', `${width}: the commit links to GitHub`);
    await P.click('.ch-list li summary');
    check(/<script>/.test(await P.textContent('.ch-list li .ch-detail')) && await P.evaluate(() => !window.__pwned), `${width}: the note is shown as text only`);
    check(/Live: v0\.1\.2/.test(await P.textContent('#ch-status')), `${width}: says what is live`);
    await P.fill('#ch-q', 'browser tests');
    check(/1 of 3 changes match/.test(await P.textContent('#ch-status')) && (await P.locator('.ch-list>li').count()) === 1, `${width}: search filters`);
    await P.fill('#ch-q', '');
    const ax = (await new AxeBuilder({ page: P }).analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
    check(!ax.length, `${width}: axe finds nothing (${ax.join(', ')})`);
    const wide = await P.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, `${width}: no sideways scroll (${wide} px over)`);
    await ctx.close();
  }
  serveData = false;
  const ctx = await b.newContext(); const P = await ctx.newPage(); await P.goto(BASE + 'changes/');
  await P.locator('#ch-status', { hasText: 'could not be read' }).waitFor({ timeout: 10000 }).catch(() => {});
  check(/could not be read/.test(await P.textContent('#ch-status')), 'a missing list says so');
  await ctx.close(); await b.close(); srv.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-changes-page (by version, area, date, commit link, note as text, search, axe, no sideways scroll, missing list)');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
