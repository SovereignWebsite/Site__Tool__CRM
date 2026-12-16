// Browser check of Ask and Feedback on the Admin pages, owner only (patch Z; crm/site/admin-drawers.js). Copies dev's
// site/, builds the admin pages over it (build-admin --offline), puts the built app under /app/ and serves it on 8769.
// At 390, 900 and 1440, on /admin/requests/:
//   - without the owner flag: no button, and nothing loaded but the module and owner-here.mjs;
//   - with it (localStorage crm.owner-here): Ask and Feedback buttons, still nothing else loaded before a press;
//   - Ask opens in the drawer slot (push from 1100 px, over the page below, a sheet up to 640 px) and its "what is
//     sent" names "Admin, Requests (/admin/requests/)"; Feedback then takes the slot, its "Sent with it" names the
//     page; Escape closes each and focus goes back to its button; axe finds nothing in either open drawer;
//   - from 1100 px a kept width that would leave the page under 680 px lies over the page (ux gen 4);
//   - when the Feedback code cannot load, the page says so and links to the app's Feedback, which names the page.
//   node crm/scripts/build-site.mjs && NODE_PATH=<folder with @axe-core/playwright@4.10.1>/node_modules:<playwright's node_modules> node crm/tests/browser-admin-drawers.cjs
// By cl-2.crm.llm-dev@dinis, 9 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { waitFor } = require('./lib/go.cjs'); /* CSP-safe wait: Playwright 1.49's waitForFunction evals in the page */
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync, spawn } = require('child_process');

const BUILD = 'crm/_build/site';
const PORT = 8769, ORIGIN = `http://localhost:${PORT}`, URL_ = '/admin/requests/', LABEL = 'Admin, Requests (/admin/requests/)';
if (!fs.existsSync(path.join(BUILD, 'admin-drawers.js'))) { console.log(`NOT RUN: no built site with admin-drawers.js at ${BUILD} (run node crm/scripts/build-site.mjs first)`); process.exit(2); }
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-admin-drawers-')), out = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-admin-drawers-out-'));
fs.cpSync('site', root, { recursive: true });
execFileSync('node', ['crm/scripts/build-admin.mjs', '--offline', '--out', out], { stdio: 'ignore' });
fs.cpSync(out, root, { recursive: true }); fs.rmSync(out, { recursive: true, force: true });
// build-admin writes the module line only once the deployed app (site/app/) has the file; before the keeper's rebuild of
// site/app it does not, so the line is added here as it will be written then.
const LINE = '<script type="module" src="/app/admin-drawers.js"></script>', page_ = path.join(root, 'admin/requests/index.html');
{ const h = fs.readFileSync(page_, 'utf8'); if (!h.includes(LINE)) fs.writeFileSync(page_, h.replace('</head>', `${LINE}\n</head>`)); }
fs.rmSync(path.join(root, 'app'), { recursive: true, force: true });
fs.cpSync(BUILD, path.join(root, 'app'), { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: root, stdio: 'ignore' });

let bad = 0;
const check = (tag, what, ok, more = '') => { console.log(tag, what, ok ? 'ok' : `FAIL ${more}`); if (!ok) bad++; };
const axeIds = async (page, include) => (await new AxeBuilder({ page }).include(include).analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
const OWNER = () => localStorage.setItem('crm.owner-here', 'vault123');

async function load(browser, width, { owner = true, init = null, block = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  const p = await ctx.newPage();
  const reqs = [], errs = [];
  p.on('request', (r) => reqs.push(r.url())); p.on('pageerror', (e) => errs.push(e.message));
  if (owner) await p.addInitScript(OWNER);
  if (init) await p.addInitScript(init);
  if (block) await p.route(ORIGIN + block, (r) => r.fulfill({ status: 404, body: 'gone' }));
  await p.goto(ORIGIN + URL_, { waitUntil: 'networkidle' });
  return { ctx, p, reqs, errs, extra: () => reqs.filter((u) => /\/app\//.test(u)) };
}
const mode = (p) => p.evaluate(() => (document.body.classList.contains('drawer-sheet') ? 'sheet' : document.body.classList.contains('drawer-push') ? 'push' : document.body.classList.contains('drawer-open') ? 'overlay' : 'closed'));

(async () => {
  await new Promise((r) => setTimeout(r, 600));
  const browser = await chromium.launch();
  try {
    for (const width of [390, 900, 1440]) {
      const tag = `[${width}]`, want = width <= 640 ? 'sheet' : width >= 1100 ? 'push' : 'overlay';
      { const { ctx, p, extra } = await load(browser, width, { owner: false });
        check(tag, 'no owner flag: no buttons', await p.locator('#admin-drawers, #ask-toggle, #fb-open').count() === 0);
        check(tag, 'no owner flag: only the module and owner-here.mjs loaded from /app/', extra().every((u) => /admin-drawers\.js$|owner-here\.mjs$/.test(u)), JSON.stringify(extra()));
        await ctx.close(); }
      const { ctx, p, extra, errs } = await load(browser, width);
      check(tag, 'owner: Ask and Feedback shown', await p.locator('#ask-toggle').isVisible() && await p.locator('#fb-open').isVisible());
      check(tag, 'owner: nothing else loaded before a press', extra().every((u) => /admin-drawers\.js$|owner-here\.mjs$/.test(u)), JSON.stringify(extra()));
      check(tag, 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      // Ask
      await p.click('#ask-toggle'); await p.waitForSelector('#ask:not([hidden])');
      check(tag, `Ask opens as ${want}`, await mode(p) === want, await mode(p));
      if (want === 'push') check(tag, 'the page keeps 680 px or more beside it', await p.evaluate(() => document.querySelector('main').getBoundingClientRect().right <= innerWidth - document.getElementById('ask').getBoundingClientRect().width + 1 && innerWidth - document.getElementById('ask').getBoundingClientRect().width >= 680));
      const sent = await p.textContent('#ask-sent');
      check(tag, 'Ask says the page you are on and no vault records', sent.includes(`from the page you are on, ${LABEL}; no records from your vault`), sent);
      check(tag, `Ask's "what is sent" names ${LABEL}`, sent.includes(LABEL), sent);
      check(tag, 'loads came from this site only', extra().every((u) => u.startsWith(ORIGIN)));
      const a1 = await axeIds(p, '#ask'); check(tag, 'axe: nothing in the open Ask', !a1.length, a1.join(', '));
      await p.keyboard.press('Escape');
      check(tag, 'Escape closes Ask, focus back on Ask', await mode(p) === 'closed' && await p.evaluate(() => document.activeElement?.id === 'ask-toggle'));
      // Feedback
      await p.click('#fb-open'); await p.waitForSelector('#fb-dialog');
      check(tag, `Feedback opens as ${want}`, await mode(p) === want, await mode(p));
      const w = await p.textContent('#fb-with');
      check(tag, `Feedback's "Sent with it" names ${LABEL}`, w.startsWith(`Page ${LABEL} · `), w);
      check(tag, 'Feedback names the owner', w.includes(' · owner · '), w);
      const a2 = await axeIds(p, '#fb-dialog'); check(tag, 'axe: nothing in the open Feedback', !a2.length, a2.join(', '));
      // Pushed, the buttons sit beside the drawer; over the page or as a sheet, the drawer covers them (as in the app).
      if (want === 'push') {
        await p.click('#ask-toggle');
        check(tag, 'Ask takes the slot from Feedback (one at a time)', await p.locator('#fb-dialog').count() === 0 && await p.isVisible('#ask'));
        await p.keyboard.press('Escape'); await p.click('#fb-open'); await p.waitForSelector('#fb-dialog');
      }
      await p.keyboard.press('Escape');
      check(tag, 'Escape closes Feedback, focus back on Feedback', await p.locator('#fb-dialog').count() === 0 && await p.evaluate(() => document.activeElement?.id === 'fb-open'));
      check(tag, 'no page errors', !errs.length, errs.join(' | '));
      await ctx.close();
    }
    { const { ctx, p } = await load(browser, 1440, { init: () => localStorage.setItem('crm.drawer.ask.width', '800') });
      await p.click('#ask-toggle'); await p.waitForSelector('#ask:not([hidden])');
      check('[1440]', 'a kept 800 px width leaves the page under 680 px: over the page, not pushed', await mode(p) === 'overlay', await mode(p));
      await ctx.close(); }
    { const { ctx, p } = await load(browser, 1440, { block: '/app/feedback-drawer.js' });
      await p.click('#fb-open'); await waitFor(p, () => /could not load/.test(document.getElementById('admin-drawers-live')?.textContent || ''));
      const t = await p.textContent('#admin-drawers-live');
      const href = await p.getAttribute('#admin-drawers-live a', 'href');
      check('[1440]', 'Feedback that cannot load says so and links to the app', t === 'Feedback could not load here. Open it in the app; it will say you came from Admin, Requests.' && href.startsWith('/app/#/today?feedback=open&from='), t);
      await ctx.close();
      // Followed where the app's code loads (this context blocked feedback-drawer.js for the whole origin).
      const c2 = await browser.newContext({ viewport: { width: 1440, height: 800 } }), p2 = await c2.newPage();
      await p2.goto(ORIGIN + href); await p2.waitForSelector('#fb-dialog');
      const w = await p2.textContent('#fb-with');
      check('[1440]', `the app's Feedback, opened from that link, names ${LABEL}`, w.startsWith(`Page ${LABEL} · `), w);
      check('[1440]', 'the link\'s from= leaves the address', !/from=|feedback=/.test(await p2.evaluate(() => location.hash)), await p2.evaluate(() => location.hash));
      // A crafted link: a name in the address is ignored, an unknown path names nothing, a path off /admin/ is refused.
      for (const [q, ok] of [['from=/admin/requests/&fromname=Pay%20here', (w) => w.startsWith(`Page ${LABEL} · `)], ['from=/admin/nothing-here/', (w) => w.startsWith('Page #/today · ')], ['from=https://example.com/admin/', (w) => w.startsWith('Page #/today · ')]]) {
        const p3 = await c2.newPage(); await p3.goto(`${ORIGIN}/app/#/today?feedback=open&${q}`); await p3.waitForSelector('#fb-dialog');
        const w3 = await p3.textContent('#fb-with'); check('[1440]', `crafted link ${q}: Sent with it as expected`, ok(w3), w3); await p3.close();
      }
      await c2.close(); }
  } finally { await browser.close(); server.kill(); fs.rmSync(root, { recursive: true, force: true }); }
  console.log(bad ? `${bad} FAILED` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
