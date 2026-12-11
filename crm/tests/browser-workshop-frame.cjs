// Browser check of the workshop frames under the site build's top bar (cl-4.crm.conductor, 10 Dec 2026). Since 1e6e293,
// .github/ci/build.mjs puts nav.sws-top "Version and source" on every page, the frames included, so a workshop page
// showed two landmarks of that name (axe landmark-unique on /workshop/<id>/). crm/workshop/frame.js now drops the
// frame's copy when it runs inside an iframe; opened on its own, the frame keeps it.
// The test builds the site the way the deploy does (site/ with this branch's crm/workshop/frame.js, then
// .github/ci/build.mjs, in a temporary folder; nothing in the checkout changes), serves it, and checks each workshop
// page and its frame in light and dark at 390 and 1440: one "Version and source" nav in the page and its frame together,
// the frame on its own still has its nav, the piece loads, no page error, no sideways scroll.
//   node crm/tests/browser-workshop-frame.cjs
// By cl-4.crm.admin-dev, 10 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { mkdtempSync, cpSync, rmSync, readFileSync, existsSync, statSync } = require('node:fs');
const { join, extname, normalize } = require('node:path');
const { tmpdir } = require('node:os');
const { execFileSync } = require('node:child_process');
const http = require('node:http');

const ROOT = join(__dirname, '..', '..');
const IDS = ['decisions', 'the-board', 'welcome-next'];
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };

(async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'ws-frame-'));
  cpSync(join(ROOT, 'site'), join(tmp, 'site'), { recursive: true });
  cpSync(join(ROOT, 'crm/workshop/frame.js'), join(tmp, 'site/workshop/frame.js'));
  execFileSync('node', [join(ROOT, '.github/ci/build.mjs')], { cwd: tmp, stdio: 'ignore', env: { ...process.env, GITHUB_REPOSITORY: 'SovereignWebsite/Site__Tool__CRM' } });
  const site = join(tmp, '_site');
  const server = http.createServer((req, res) => {
    let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
    let f = join(site, p);
    if (!f.startsWith(site)) { res.writeHead(403); return res.end(); }
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const b = await chromium.launch();
  try {
    for (const scheme of ['light', 'dark']) for (const width of [390, 1440]) for (const id of IDS) {
      const at = `${scheme} ${width} ${id}`;
      const ctx = await b.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
      const p = await ctx.newPage(); p.setDefaultTimeout(20000);
      p.on('pageerror', (e) => errors.push(`${at}: page error ${e.message}`));
      await p.goto(`${base}/workshop/${id}/`); await p.waitForLoadState('load');
      const frame = p.frames().find((f) => /\/frame\.html/.test(f.url()));
      check(!!frame, `${at}: no frame`);
      if (frame) {
        await frame.waitForFunction(() => !/Loading/.test(document.querySelector('main')?.textContent || ''));
        const inPage = await p.$$eval('nav[aria-label="Version and source"]', (n) => n.length);
        const inFrame = await frame.$$eval('nav[aria-label="Version and source"]', (n) => n.length);
        check(inPage === 1 && inFrame === 0, `${at}: "Version and source" navs: ${inPage} in the page, ${inFrame} in its frame`);
      }
      const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${at}: ${sw} px wide`);
      await p.goto(`${base}/workshop/${id}/frame.html`); await p.waitForLoadState('load');
      const alone = await p.$$eval('nav[aria-label="Version and source"]', (n) => n.length);
      check(alone === 1, `${at}: the frame on its own has ${alone} top bar(s)`);
      await ctx.close();
    }
  } finally { await b.close(); server.close(); rmSync(tmp, { recursive: true, force: true }); }
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log(`PASS: browser-workshop-frame (${IDS.length} workshop pages: one top bar with its frame, the frame alone keeps its own; light and dark, 390 and 1440)`);
})().catch((e) => { console.error(e); process.exit(2); });
