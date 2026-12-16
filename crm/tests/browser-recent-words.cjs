// Browser check of the S2 fix (conductor 01:16 UTC 16 Dec: Today stayed on "Loading…" in CI, Chromium 131): Today's and
// Home's What changed lists say how long ago in words (today, yesterday, N days ago), with no page error; in a newer
// Chromium the old code reached the browser's own global when() and printed "[object Observable]". The demo has changes.
//   node crm/tests/browser-recent-words.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
(async () => {
  const b = await chromium.launch();
  const P = await (await b.newContext({ viewport: { width: 1200, height: 900 } })).newPage(); P.setDefaultTimeout(20000);
  P.on('pageerror', (e) => errors.push(`page error ${e.message}`));
  for (const route of ['#/today', '#/home']) {
    await go(P, BASE + route); await settle(P, 'main h1');
    await P.waitForSelector('ol.recent li', { timeout: 10000 }).catch(() => {});
    const words = await P.$$eval('ol.recent li > span.small.muted:first-child', (s) => s.map((x) => x.textContent));
    check(words.length > 0, `${route}: What changed is not empty in the demo`);
    check(words.every((w) => /^(today|yesterday|\d+ days ago)$/.test(w)), `${route}: each change says how long ago in words (${words.slice(0, 3).join(', ')})`);
    check(!/Loading…/.test(await P.textContent('main')), `${route}: the page is drawn, not left on Loading`);
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-recent-words (Today and Home: What changed says today, yesterday or N days ago; no page error)');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
