// Browser check of the Ask panel on the public pages (org-task0059, step 3; crm/site/ask-public.js), against the keeper's
// four conditions and cl-1.crm.admin-dev's two asks (2 Dec 2026). Copies dev's site/, builds the admin pages over it
// (build-admin --offline), puts the built app under /app/, and serves it all on port 8768. Each page is loaded twice, without and with the one line
// build-admin will write (<script type="module" src="/app/ask-public.js"></script> before </body>), at 390 and 1440:
//   - before the press, the only extra request is the script itself; the layout does not move; no sideways scroll added
//     (a page that already scrolls sideways is noted, not blamed on the panel);
//     the focus order is the page's own until the button; axe finds nothing new;
//   - on the press: the panel opens, its stylesheet, its code and the page's index.json come from this site only;
//     with no model in the browser it says it is not a model; axe finds nothing in the open panel;
//   - with a scripted stand-in for Chrome's built-in model, a question sends the page's own text, and the answer is
//     labelled as the on-device model's.
//   node crm/scripts/build-site.mjs && NODE_PATH=<folder with @axe-core/playwright@4.10.1>/node_modules:<playwright's node_modules> node crm/tests/browser-ask-public.cjs
// By cl-1.crm.llm@SovereignWebsite.dinis, 2 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync, spawn } = require('child_process');

const BUILD = 'crm/_build/site';
const PORT = 8768, ORIGIN = `http://localhost:${PORT}`;
const PAGES = ['/admin/how/', '/join/'];
const LINE = '<script type="module" src="/app/ask-public.js"></script>';
if (!fs.existsSync(path.join(BUILD, 'ask-public.js'))) { console.log(`NOT RUN: no built site with ask-public.js at ${BUILD} (run node crm/scripts/build-site.mjs first)`); process.exit(2); }

// As the keeper deploys: dev's site/ (its stylesheets, /policy/policy.css among them), the admin pages built over it,
// and the built app under /app/.
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-ask-public-')), out = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-ask-admin-'));
fs.cpSync('site', root, { recursive: true });
execFileSync('node', ['crm/scripts/build-admin.mjs', '--offline', '--out', out], { stdio: 'ignore' });
fs.cpSync(out, root, { recursive: true }); fs.rmSync(out, { recursive: true, force: true });
fs.rmSync(path.join(root, 'app'), { recursive: true, force: true });
fs.cpSync(BUILD, path.join(root, 'app'), { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: root, stdio: 'ignore' });

let bad = 0;
const check = (tag, what, ok, more = '') => { console.log(tag, what, ok ? 'ok' : `FAIL ${more}`); if (!ok) bad++; };
const STAND_IN = () => {
  window.__prompts = [];
  window.LanguageModel = {
    availability: async () => 'available',
    create: async (o) => ({
      async prompt(q) { window.__prompts.push({ init: o?.initialPrompts, q }); return 'This page explains how a change reaches the live site.'; },
      async *promptStreaming(q) { yield await this.prompt(q); },
      destroy() {},
    }),
  };
};
const axeIds = async (page, include) => { const a = new AxeBuilder({ page }); if (include) a.include(include); return (await a.analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`); };

async function load(ctx, url, withScript, init) {
  const p = await ctx.newPage();
  const reqs = [], errs = [];
  p.on('request', (r) => reqs.push(r.url()));
  p.on('pageerror', (e) => errs.push(e.message));
  if (init) await p.addInitScript(init);
  // With: the page as built, plus the line if build-admin did not write it. Without: the page with the line taken out.
  await p.route(ORIGIN + url, async (route) => { const r = await route.fetch(); let html = (await r.text()).split(LINE).join('');
    if (withScript) html = html.replace('</body>', `${LINE}\n</body>`);
    await route.fulfill({ response: r, body: html, headers: { ...r.headers(), 'content-type': 'text/html; charset=utf-8' } }); });
  await p.goto(ORIGIN + url, { waitUntil: 'networkidle' });
  return { p, reqs, errs };
}
async function focusSeq(p, n) {
  const seq = [];
  await p.keyboard.press('Tab');
  for (let i = 0; i < n; i++) {
    seq.push(await p.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}#${a.id}|${(a.getAttribute('href') || '')}|${(a.textContent || '').trim().slice(0, 30)}` : ''; }));
    await p.keyboard.press('Tab');
  }
  return seq;
}
const box = (p) => p.evaluate(() => { const m = document.querySelector('main') || document.body; const r = m.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height), document.documentElement.scrollHeight]; });

(async () => {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(ORIGIN + PAGES[0])).ok) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  const b = await chromium.launch();
  try {
    for (const url of PAGES) for (const w of [390, 1440]) {
      const tag = `${w} ${url}`;
      const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
      // Without the line: the page as it is today.
      const A = await load(ctx, url, false);
      const axeA = await axeIds(A.p), boxA = await box(A.p);
      const swA = await A.p.evaluate(() => document.documentElement.scrollWidth);
      if (swA > w) console.log(tag, `note: the page scrolls sideways without the button too (${swA}px wide at ${w}): the page's own, not the panel's`);
      const nFocus = await A.p.evaluate(() => document.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])').length);
      const seqA = await focusSeq(A.p, nFocus);
      // With the line, before any press.
      const B = await load(ctx, url, true);
      await B.p.waitForSelector('#ask-toggle');
      const extra = B.reqs.filter((u) => !A.reqs.includes(u));
      check(tag, 'before the press, the only extra request is the script itself', extra.length === 1 && extra[0] === ORIGIN + '/app/ask-public.js', JSON.stringify(extra));
      check(tag, 'the script is on the page once', await B.p.evaluate(() => document.querySelectorAll('script[src="/app/ask-public.js"]').length === 1 && document.querySelectorAll('#ask-toggle').length === 1));
      check(tag, 'every request is to this site', B.reqs.every((u) => u.startsWith(ORIGIN) || u.startsWith('data:')), JSON.stringify(B.reqs.filter((u) => !u.startsWith(ORIGIN))));
      check(tag, 'the layout does not move', JSON.stringify(await box(B.p)) === JSON.stringify(boxA), `${JSON.stringify(boxA)} vs ${JSON.stringify(await box(B.p))}`);
      check(tag, 'no sideways scroll added (none at all where the page has none)', await B.p.evaluate((sw) => document.documentElement.scrollWidth <= Math.max(innerWidth, sw), swA));
      const seqB = await focusSeq(B.p, nFocus + 1);
      check(tag, 'the focus order is the page\'s own until the button, which comes last', JSON.stringify(seqB.slice(0, nFocus)) === JSON.stringify(seqA) && /^BUTTON#ask-toggle/.test(seqB[nFocus]), `${seqB[nFocus]}`);
      const axeB = await axeIds(B.p);
      check(tag, 'axe finds nothing new with the button', axeB.every((v) => axeA.includes(v)), `${JSON.stringify(axeA)} -> ${JSON.stringify(axeB)}`);
      if (axeA.length) console.log(tag, 'note: axe on the page without the button:', JSON.stringify(axeA));
      // The press, with no model in this browser.
      const before = B.reqs.length;
      await B.p.click('#ask-toggle');
      await B.p.waitForSelector('#ask:not([hidden]) #ask-status');
      await B.p.locator('#ask-status').filter({ hasText: /model/i }).first().waitFor({ state: 'attached' }); // a locator: no eval under the page's CSP (Playwright 1.49, CI)
      const after = B.reqs.slice(before);
      check(tag, 'the press loads the panel\'s stylesheet, code and the page\'s index.json, from this site only', after.includes(ORIGIN + '/app/ask-public.css') && after.includes(ORIGIN + '/app/ask.js') && after.includes(ORIGIN + url + 'index.json') && after.every((u) => u.startsWith(ORIGIN)), JSON.stringify(after.filter((u) => !u.startsWith(ORIGIN))));
      check(tag, 'with no model, the panel says so', /no model|not a model|built into/i.test(await B.p.textContent('#ask')));
      check(tag, 'no sideways scroll added with the panel open', await B.p.evaluate((sw) => document.documentElement.scrollWidth <= Math.max(innerWidth, sw), swA));
      check(tag, 'the open panel fits the screen', await B.p.evaluate(() => { const r = document.getElementById('ask').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; }));
      const axeOpen = await axeIds(B.p, '#ask');
      check(tag, 'axe finds nothing in the open panel', axeOpen.length === 0, JSON.stringify(axeOpen));
      check(tag, 'no page errors', !A.errs.length && !B.errs.length, JSON.stringify([...A.errs, ...B.errs]));
      // With a stand-in for Chrome's built-in model: a question sends the page's own text.
      const C = await load(ctx, url, true, STAND_IN);
      await C.p.click('#ask-toggle');
      await C.p.locator('#ask-status').filter({ hasText: /Nothing is sent until you press Ask/ }).first().waitFor({ state: 'attached' }); // S12's head line (was "Ready."); a locator: no eval under the CSP
      await C.p.fill('#ask-q', 'What is this page about?'); await C.p.click('#ask-go');
      await C.p.waitForSelector('.ask-answers li .ask-label');
      const sent = JSON.stringify(await C.p.evaluate(() => window.__prompts));
      const title = await C.p.evaluate(async (u) => (await (await fetch(u + 'index.json')).json()).title, url);
      check(tag, 'the question sends the page\'s own text (its index.json)', sent.includes(`Page: ${title}`) && sent.includes('[page]'));
      check(tag, 'the answer is labelled as the on-device model\'s', /this device/.test(await C.p.textContent('.ask-answers li .ask-label')));
      check(tag, 'every request is to this site', C.reqs.every((u) => u.startsWith(ORIGIN) || u.startsWith('data:')));
      await ctx.close();
    }
  } finally { await b.close(); server.kill(); fs.rmSync(root, { recursive: true, force: true }); }
  console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); server.kill(); process.exit(1); });
