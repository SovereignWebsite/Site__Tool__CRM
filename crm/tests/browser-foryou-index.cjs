// Browser check for QA-001 (cl-1.crm.qa): "For you" and the Today note fetch a browser's own question list only when
// for/index.json lists that browser, so a browser with no questions makes no request that 404s and logs no error.
//   node crm/tests/browser-foryou-index.cjs   (built site at http://localhost:8765)
// for/index.json and for/<fp>/index.json are answered by the test (page.route); nothing else leaves the page.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026 (org-task0022). Apache-2.0.
const { chromium } = require('playwright');
const BASE = 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

async function run(b, listMe) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  const p = await ctx.newPage();
  const consoleErrors = [], ownFetches = [];
  p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  p.on('pageerror', (e) => consoleErrors.push(e.message));
  let fp = null;
  await p.route('**/for/index.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ schema: 'crm.for-you.index/1', fingerprints: listMe && fp ? [fp] : [] }) }));
  await p.route('**/for/sha256-*/index.json', (r) => { ownFetches.push(r.request().url()); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ schema: 'crm.for-you/1', items: [] }) }); });
  await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name');
  await p.fill('#li-name', 'Sam Sample'); await p.click('#login [type=submit]');
  await p.waitForSelector('img.qr', { timeout: 30000 });
  fp = await p.evaluate(async () => (await import('/me.js')).forYou().then((r) => r.fp.replace(':', '-')));
  ownFetches.length = 0; consoleErrors.length = 0;
  const label = listMe ? 'listed' : 'not listed';
  await p.goto(BASE + '#/for'); await p.waitForTimeout(1200);
  if (!listMe) check(/Nothing waiting/i.test(await p.textContent('main')), `${label}: #/for does not say nothing is waiting`);
  await p.goto(BASE + '#/today'); await p.waitForTimeout(1200);
  check(consoleErrors.length === 0, `${label}: console errors: ${consoleErrors.join(' | ')}`);
  if (listMe) check(ownFetches.length > 0, `${label}: its own list was not fetched`);
  else check(ownFetches.length === 0, `${label}: its own list was fetched ${ownFetches.length} times`);
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  await run(b, false);
  await run(b, true);
  await b.close();
  console.log('errors:', JSON.stringify(errors));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
