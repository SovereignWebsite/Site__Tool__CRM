// Navigate and wait for the page that was asked for (cl-1.crm.qa, 1 Dec 2026). A hash-only goto does not reload the
// page, so waiting for 'h1' can return the previous page's heading while route() is still drawing the new one: tests
// then check the wrong page (browser-firstvisit's "You: no theme", reproduced 4 of 6 at 4x CPU). go() marks the current
// heading stale, navigates (reloading when the address is already the one asked for, as nothing would re-render), and
// waits for a fresh heading; on a timeout it says which heading is still showing. Apache-2.0.
async function go(page, url, { timeout = 15000 } = {}) {
  await page.evaluate(() => { const h = document.querySelector('main h1'); if (h) h.dataset.qaStale = '1'; }).catch(() => {});
  if (page.url() === url) await page.reload(); else await page.goto(url);
  // A locator, not waitForFunction: Playwright 1.49 (CI's) polls a waitForFunction predicate with eval inside the page,
  // which the site's CSP (script-src 'self') refuses; locators are matched without eval.
  // On a fresh page the heading can be index.html's static placeholder (<h1>Today</h1><p class="muted">Loading…</p>),
  // there before app.js has run: wait for the placeholder to go too (browser-agent-view's "390 today: no link to its
  // agent view", reproduced 1 of 3 with app.js held back 800 ms; cl-1.crm.qa, 1 Dec 2026).
  const fresh = page.locator('main h1:not([data-qa-stale])').first().waitFor({ state: 'attached', timeout });
  const booted = page.locator('main#main > h1 + p.muted:text-is("Loading…")').first().waitFor({ state: 'detached', timeout });
  const ok = await Promise.all([fresh, booted]).then(() => true, () => false);
  if (!ok) throw new Error(`${url}: the page did not render (heading still "${((await page.textContent('main h1').catch(() => '')) || '').trim()}")`);
}
// After go(): wait until every element a check needs is on the page, then let the last render settle and look again (a
// page that renders more than once on arrival, such as You with its first visit and design chooser, can be checked between
// renders otherwise). Elements inside a closed <details> count: they are attached, not visible. By cl-1.crm.vault-app,
// 1 Dec 2026, beside cl-1.crm.qa's go().
async function settle(page, ...selectors) {
  // Locators, not waitForFunction: CI's Playwright 1.49 polls a waitForFunction predicate with eval inside the page, which
  // the site's CSP refuses, and the .catch() then hid it, so settle() did not wait at all there (browser-invite failed on
  // 1.49.1 only). Locators are matched without eval. (cl-1.crm.qa)
  const all = () => Promise.all(selectors.map((x) => page.locator(x).first().waitFor({ state: 'attached', timeout: 15000 }))).catch(() => {});
  await all();
  await page.waitForTimeout(400);
  await all();
}
// Wait until an element's text matches, by locator (no eval under the CSP). Returns whether it did; the caller checks.
// By cl-1.crm.vault-app, 1 Dec 2026.
async function textIs(page, selector, re, { timeout = 20000 } = {}) {
  return page.locator(selector).filter({ hasText: re }).first().waitFor({ state: 'attached', timeout }).then(() => true, () => false);
}
// waitFor(page, fn, arg, { timeout }): waitForFunction's shape without its in-page eval, which CI's Playwright 1.49 uses
// and the site's CSP refuses (newer Playwright gets round the CSP, so a test can pass locally and fail on CI). Polls with
// page.evaluate, which the CSP allows; rejects on timeout as waitForFunction does. By cl-2.crm.dev@dinis, 16 Dec 2026.
async function waitFor(page, fn, arg = undefined, { timeout = 30000, polling = 100 } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    const v = await page.evaluate(fn, arg).catch(() => false);
    if (v) return v;
    if (Date.now() > end) throw new Error(`waitFor: timed out after ${timeout} ms`);
    await new Promise((r) => setTimeout(r, polling));
  }
}
module.exports = { go, settle, textIs, waitFor };
