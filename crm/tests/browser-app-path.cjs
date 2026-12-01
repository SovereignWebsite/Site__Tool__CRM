// Browser check that the app works where it is deployed: under /app/, with version.json only at the site root (as the
// Pages workflow lays it out). The other browser tests serve the build at the root, where a relative fetch of a root
// file also works, so they cannot see a path that only fails live (QA-007: observe.js and the join sender fetched
// 'version.json' relative, and every app page got a 404 on v0.1.123). This test lays the build out as the live site,
// serves it itself on port 8766, visits the main pages on a phone and a desktop, and fails on any 4xx or 5xx from the
// local site and on any page error. No network beyond the local site; made-up data only.
//   node crm/scripts/build-site.mjs && node crm/tests/browser-app-path.cjs [built site folder]
// Runs in CI with no arguments (the build folder defaults to crm/_build/site). The app folder is laid out as a deploy
// makes it: the committed site/app/ (which also holds data the build does not make, such as for/index.json and
// send/inbox.json), with the fresh build copied over it. By cl-1.crm.qa@SovereignWebsite.dinis,
// 1 Dec 2026 (QA-007, asked for by cl-1.conductor.crm). Apache-2.0.
const { chromium, devices } = require('playwright');
const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawn } = require('child_process');
const BUILD = process.argv[2] || 'crm/_build/site';
const PORT = 8766, ORIGIN = `http://localhost:${PORT}`;
const PAGES = ['#/today', '#/board', '#/company/o03', '#/draft/p04', '#/me', '#/for', '#/open'];

if (!fs.existsSync(path.join(BUILD, 'index.html'))) { console.log(`NOT RUN: no built site at ${BUILD} (run node crm/scripts/build-site.mjs first)`); process.exit(2); }
// The live layout: <root>/app/ is the build, without its own version.json; <root>/version.json is the deploy's.
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-app-path-'));
if (fs.existsSync('site/app')) fs.cpSync('site/app', path.join(root, 'app'), { recursive: true });
fs.cpSync(BUILD, path.join(root, 'app'), { recursive: true });
fs.rmSync(path.join(root, 'app', 'version.json'), { force: true });
fs.writeFileSync(path.join(root, 'version.json'), JSON.stringify({ version: 'v0.0.0-test', commit: 'test000', date: '2026-12-01' }));
fs.writeFileSync(path.join(root, 'index.html'), '<!doctype html><title>root</title>');

const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: root, stdio: 'ignore' });
const errors = [];
// Known 404s: filed findings, reported but not failed; remove an entry once its fix is live.
const KNOWN = [
  { id: 'QA-009', path: /^\/app\/send\/answers\/sha256-[0-9a-f]{16}\.json$/ }, // the Requests page asks for answers a new browser does not have
];
const known = new Set();
(async () => {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(ORIGIN + '/version.json')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  const b = await chromium.launch();
  for (const [name, opts] of [['phone', devices['iPhone 13']], ['desktop', { viewport: { width: 1280, height: 800 } }]]) {
    const ctx = await b.newContext(opts);
    const p = await ctx.newPage();
    p.on('response', (r) => { if (r.status() < 400 || !r.url().startsWith(ORIGIN)) return; const u = r.url().slice(ORIGIN.length).split('?')[0];
      const k = r.status() === 404 && KNOWN.find((x) => x.path.test(u)); if (k) { known.add(k.id); return; } errors.push(`${name}: ${r.status()} ${u}`); });
    p.on('pageerror', (e) => errors.push(`${name}: page error: ${e.message}`));
    await p.goto(ORIGIN + '/app/#/me', { waitUntil: 'networkidle' });
    await p.fill('#li-name', 'Test Person (made up)'); await p.click('#login button[type=submit]');
    await p.waitForSelector('img.qr', { timeout: 30000 });
    for (const h of PAGES) { await p.goto(ORIGIN + '/app/' + h); await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(300); }
    await p.goto(ORIGIN + '/app/send/', { waitUntil: 'networkidle' });
    // The report button reads the root version.json: the live layout must give it the deploy's version.
    await p.goto(ORIGIN + '/app/#/today', { waitUntil: 'networkidle' });
    if (await p.locator('#report-open').count()) {
      await p.click('#report-open'); await p.waitForTimeout(500);
      if (!/v0\.0\.0-test \(test000\)/.test(await p.inputValue('#rp-text'))) errors.push(`${name}: the report does not carry the root version.json`);
    }
    await ctx.close();
  }
  await b.close();
})().catch((e) => errors.push('test: ' + e.message)).finally(() => {
  server.kill(); fs.rmSync(root, { recursive: true, force: true });
  const uniq = [...new Set(errors)];
  if (uniq.length) { console.log('FAIL: under /app/, as deployed\n  ' + uniq.join('\n  ')); process.exit(1); }
  console.log(`browser-app-path: ok (${PAGES.length + 1} pages under /app/, phone and desktop, no 4xx${known.size ? '; known: ' + [...known].join(', ') : ''})`);
});
