// Browser check of I1, the inbox read only on the Gmail page (Dinis, 16 Dec 2026: "the ability to access the inbox"). The
// page is built to a temp folder and served here; Google is a stand-in (Playwright routes): its consent screen answers
// at once with a made-up read-only token, tokeninfo and Gmail answer with made-up mail at example domains. The built
// config gets a test client id in the route only. At 390 and 1440: Read my inbox, the list, search, Older, a thread shown
// as plain text (a script and a remote picture in its HTML do nothing), Find in the CRM, Disconnect revokes; axe.
//   node crm/tests/browser-gmail-inbox.cjs [shots-dir]
// By cl-2.crm.dev@dinis gen 1, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }

const ROOT = path.join(__dirname, '..', '..');
const PORT = 8781, BASE = `http://localhost:${PORT}/`;
const READ = 'https://www.googleapis.com/auth/gmail.readonly';
const TOKEN = 'test-read-token-not-real';
const b64u = (s) => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hdrs = (o) => Object.entries(o).map(([name, value]) => ({ name, value }));
const THREADS = Array.from({ length: 30 }, (_, i) => ({ id: (0x18c00000 + i).toString(16), from: i === 0 ? 'Ana Example <ana@example.com>' : `Person ${i} <p${i}@example.net>`, subject: i === 0 ? 'The plan for Thursday' : `Note ${i}` }));
const thread = (t, full) => ({ id: t.id, snippet: `About ${t.subject} &amp; more`, messages: [{ id: t.id + 'a', labelIds: t.id === THREADS[0].id ? ['UNREAD'] : [], payload: { mimeType: 'multipart/alternative', headers: hdrs({ From: t.from, To: 'me@example.org', Subject: t.subject, Date: 'Tue, 15 Dec 2026 10:00:00 +0000' }), parts: full ? [{ mimeType: 'text/html', body: { data: b64u('<p>Hello Dinis,</p><script>window.__pwned=1</script><img src="https://tracker.example.com/p.gif"><p>Thursday at 10?</p>') } }, { mimeType: 'application/pdf', filename: 'agenda.pdf', body: { size: 4096 } }] : [] } }] });

const out = path.join(os.tmpdir(), 'gmail-inbox-site-' + process.pid);
require('node:child_process').execFileSync('node', [path.join(ROOT, 'crm/scripts/build-gmail.mjs'), out]);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, BASE).pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(out, p); if (!f.startsWith(out) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });

let failed = 0;
// Polls from Node: Playwright 1.49's waitForFunction evaluates a string, which this page's CSP (no unsafe-eval) refuses.
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 100)); } throw new Error('timed out waiting'); };
const check = (ok, what, extra = '') => { console.log(`${what} ${ok ? 'ok' : 'FAIL ' + extra}`); if (!ok) failed++; };

(async () => {
  await new Promise((r) => srv.listen(PORT, r));
  const browser = await chromium.launch();
  for (const width of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    const google = { revoked: 0, queries: [], pageTokens: [], tracker: 0 };
    await page.route(`${BASE}config.mjs`, async (r) => { const t = fs.readFileSync(path.join(out, 'config.mjs'), 'utf8').replace("export const CLIENT_ID = '';", "export const CLIENT_ID = '123-test.apps.googleusercontent.com';").replace("origin: 'https://gmail.crm.tool.sovereignweb.site', path: '/'", `origin: 'http://localhost:${PORT}', path: '/'`); r.fulfill({ contentType: 'text/javascript', body: t }); });
    await page.route('https://accounts.google.com/**', (r) => { const u = new URL(r.request().url()); check(u.searchParams.get('scope') === READ, `[${width}] asks Google for gmail.readonly only`, u.searchParams.get('scope')); r.fulfill({ status: 302, headers: { location: `${u.searchParams.get('redirect_uri')}#access_token=${TOKEN}&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(READ)}&state=${u.searchParams.get('state')}` } }); });
    await page.route('https://oauth2.googleapis.com/tokeninfo', (r) => r.fulfill({ json: { aud: '123-test.apps.googleusercontent.com', scope: READ, expires_in: '3500' } }));
    await page.route('https://oauth2.googleapis.com/revoke', (r) => { google.revoked++; r.fulfill({ status: 200, body: '' }); });
    await page.route('https://tracker.example.com/**', (r) => { google.tracker++; r.abort(); });
    await page.route('https://gmail.googleapis.com/**', (r) => {
      const u = new URL(r.request().url()); const auth = r.request().headers().authorization;
      if (auth !== `Bearer ${TOKEN}` || r.request().method() !== 'GET') return r.fulfill({ status: 403, json: { error: { message: 'stand-in refused' } } });
      if (u.pathname.endsWith('/profile')) return r.fulfill({ json: { emailAddress: 'dinis@riskmandate.ai' } });
      if (u.pathname.endsWith('/threads')) { google.queries.push(u.searchParams.get('q') || ''); google.pageTokens.push(u.searchParams.get('pageToken') || ''); const q = u.searchParams.get('q'); const list = q ? THREADS.filter((t) => t.subject.includes('plan')) : u.searchParams.get('pageToken') ? THREADS.slice(25) : THREADS.slice(0, 25); return r.fulfill({ json: { threads: list.map((t) => ({ id: t.id })), nextPageToken: !q && !u.searchParams.get('pageToken') ? 'page2' : undefined } }); }
      const m = u.pathname.match(/\/threads\/([0-9a-f]+)$/); const t = m && THREADS.find((x) => x.id === m[1]);
      if (!t) return r.fulfill({ status: 404, json: { error: { message: 'no such thread' } } });
      return r.fulfill({ json: thread(t, u.searchParams.get('format') === 'full') });
    });
    await page.goto(BASE);
    await page.click('#i-connect');
    await page.waitForSelector('#i-list li', { timeout: 15000 });
    check((await page.textContent('#i-status')).includes('read only'), `[${width}] connected, read only`);
    check(!(await page.url()).includes(TOKEN), `[${width}] the token is out of the address bar`);
    check(await page.locator('#i-list li').count() === 25, `[${width}] 25 conversations listed`, String(await page.locator('#i-list li').count()));
    check((await page.textContent('#i-list li:first-child')).includes('The plan for Thursday') && (await page.textContent('#i-list li:first-child')).includes('& more'), `[${width}] subject, sender and snippet as text`);
    await page.click('#i-more'); await until(async () => (await page.locator('#i-list li').count()) === 30);
    check(google.pageTokens.includes('page2'), `[${width}] Older reads the next page`);
    check(await page.locator('#i-more').isHidden(), `[${width}] no Older after the last page`);
    await page.fill('#i-q', 'plan'); await page.press('#i-q', 'Enter');
    await until(async () => (await page.locator('#i-list li').count()) === 1);
    check(google.queries.includes('plan'), `[${width}] search goes to Gmail as its own words`);
    await page.click('#i-list button.thread');
    await page.waitForSelector('#i-thread article pre.mail');
    const txt = await page.textContent('#i-thread pre.mail');
    check(/Hello Dinis,\s+Thursday at 10\?/.test(txt) && !/[<>]/.test(txt), `[${width}] the message as plain text`, txt);
    check(await page.evaluate(() => !window.__pwned && !document.querySelector('#i-thread script, #i-thread img')), `[${width}] its script and picture do nothing`);
    check(google.tracker === 0, `[${width}] the remote picture was never fetched`);
    check((await page.textContent('#i-thread')).includes('agenda.pdf (4 KB)'), `[${width}] attachment by name and size only`);
    const find = await page.getAttribute('#i-thread a[href*="#/search"]', 'href');
    check(find === 'https://crm.tool.sovereignweb.site/app/#/search?q=ana%40example.com', `[${width}] Find in the CRM, the address after #`, find);
    const res = await new AxeBuilder({ page }).analyze();
    check(!res.violations.length, `[${width}] axe finds nothing`, res.violations.map((v) => v.id).join(' '));
    const sw = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    check(sw, `[${width}] no sideways scroll`);
    if (process.argv[2]) { fs.mkdirSync(process.argv[2], { recursive: true }); await page.screenshot({ path: path.join(process.argv[2], `inbox-${width}.png`), fullPage: true }); }
    check(await page.evaluate(() => !JSON.stringify({ ...sessionStorage }).includes('test-read') && !JSON.stringify({ ...localStorage }).includes('test-read')), `[${width}] the token is in no storage`);
    const dbs = await page.evaluate(async () => (indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : []));
    check(!dbs.includes('crm-vault-cache'), `[${width}] no crm-vault-cache store on the Gmail origin (I1-3)`, dbs.join(' '));
    await page.click('#i-disconnect'); await until(async () => /Disconnected/.test(await page.textContent('#i-status')));
    check(google.revoked === 1 && await page.locator('#i-box').isHidden() && !(await page.textContent('body')).includes('Thursday at 10'), `[${width}] Disconnect revokes and clears the mail`);
    check(!errors.length, `[${width}] no page errors`, errors.join(' | '));
    await ctx.close();
  }
  // Not set up: no client id, so nothing goes to Google.
  const ctx = await browser.newContext(); const page = await ctx.newPage(); let went = 0;
  await page.route('https://accounts.google.com/**', (r) => { went++; r.abort(); });
  await page.goto(BASE); await page.click('#i-connect');
  check(/Not set up yet/.test(await page.textContent('#i-status')) && went === 0, 'without a client id it says so and never goes to Google');
  await browser.close(); srv.close(); fs.rmSync(out, { recursive: true, force: true });
  console.log(failed ? `${failed} FAILED` : 'all passed'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
