// Browser check of the observability lane (crm/site/observe.js; Dinis Cruz's observability note, 1 Dec 2026). In the demo:
// page views are recorded with the page's name only (no record id, no query), and nothing but the allowed fields; with the
// lane unset (observe/lane.json is {}) nothing is sealed or sent. With a lane set (a test key made here, never kept), the
// batch is sealed ahead and sent on pagehide to the append endpoint; the test opens it with its private key and checks it.
// In vault mode (a real user's vault) nothing is recorded or sent while ON_FOR_REAL_USERS is off.
//   node crm/tests/browser-observe.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const crypto = require('crypto');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const ALLOWED = new Set(['kind', 'at', 'page', 'ms', 'name']);

(async () => {
  const b = await chromium.launch();
  const obs = (p, fn, arg) => p.evaluate(async ([f, a]) => { const O = await import('./observe.js'); return O[f](a); }, [fn, arg]);
  // The first visit loads the page; later ones change the hash in it, as a person's clicks do.
  const visit = async (p, hash) => {
    if (!p.url().startsWith(BASE)) { await p.goto(BASE + hash); await p.waitForSelector('main h1'); await p.evaluate(async () => { window.__obs = await import('./observe.js'); }); return; }
    const want = hash.slice(2).split(/[/?]/)[0] || 'today';
    await p.evaluate((h) => { location.hash = h; }, hash);
    // a synchronous check (an async one returns a promise, which is always truthy)
    await p.waitForFunction((w) => window.__obs.pending().some((e) => e.page === w), want, { timeout: 10000 });
  };
  const pagehide = (p) => p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));

  // 1. the lane unset: views recorded, allowed fields only, nothing sealed
  {
    const ctx = await b.newContext(); const p = await ctx.newPage(); const posts = [];
    await ctx.route(/api\/vault\/append/, (r) => { posts.push(r.request().url()); r.fulfill({ status: 200, body: '{}' }); });
    p.on('pageerror', (e) => errors.push('page error ' + e.message));
    await visit(p, '#/today'); await visit(p, '#/hot');
    const org = await p.evaluate(() => document.querySelector('a[href^="#/company/"]')?.getAttribute('href'));
    if (org) await visit(p, org + '?log=1');
    const ev = await obs(p, 'pending');
    check(ev.some((e) => e.kind === 'view' && e.page === 'today') && ev.some((e) => e.page === 'hot'), `views: ${JSON.stringify(ev)}`);
    if (org) check(ev.some((e) => e.page === 'company'), 'no company view');
    check(ev.every((e) => Object.keys(e).every((k) => ALLOWED.has(k))), `fields outside the list: ${JSON.stringify(ev)}`);
    const id = org ? org.split('/').pop() : 'zzz';
    check(!JSON.stringify(ev).includes(id) && !JSON.stringify(ev).includes('log=1'), 'a record id or a query was recorded');
    check(await obs(p, 'ready') === false, 'with no lane set, a batch was sealed');
    await pagehide(p); await p.waitForTimeout(300);
    check(posts.length === 0, `with no lane set, ${posts.length} posts`);
    await ctx.close();
  }

  // 2. a lane set: sealed ahead, sent on pagehide, opens with the keeper's key
  {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const lane = { vault_id: 'obsv0001', append_token: 'made-up-' + 'append', endpoint: 'https://dev.send.sgraph.ai', recipient: { encrypt: publicKey.export({ type: 'spki', format: 'pem' }) } };
    const ctx = await b.newContext(); const p = await ctx.newPage(); const posts = [];
    await ctx.route(/observe\/lane\.json$/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(lane) }));
    await ctx.route(/api\/vault\/append\/write\//, (r) => { posts.push({ url: r.request().url(), body: r.request().postData() }); r.fulfill({ status: 200, body: '{}' }); });
    p.on('pageerror', (e) => errors.push('page error ' + e.message));
    await visit(p, '#/today'); await visit(p, '#/hot');
    await obs(p, 'record', 'error'); // no fields: the name becomes "Error"
    check(await obs(p, 'ready') === true, 'with a lane set, the batch was not sealed ahead');
    await pagehide(p); await p.waitForTimeout(800);
    check(posts.length === 1 && posts[0]?.url === 'https://dev.send.sgraph.ai/api/vault/append/write/obsv0001', `posts: ${JSON.stringify(posts.map((x) => x.url))}`);
    if (posts[0]) {
      const body = JSON.parse(posts[0].body);
      check(body.append_token === lane.append_token, 'the append token was not sent');
      const env = JSON.parse(Buffer.from(Buffer.from(body.payload, 'base64').toString(), 'base64').toString());
      const aes = crypto.privateDecrypt({ key: privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(env.w, 'base64'));
      const c = Buffer.from(env.c, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', aes, Buffer.from(env.i, 'base64'));
      d.setAuthTag(c.subarray(c.length - 16));
      const batch = JSON.parse(Buffer.concat([d.update(c.subarray(0, c.length - 16)), d.final()]).toString());
      check(batch.mode === 'demo' && /^[0-9a-f]{16}$/.test(batch.tab) && Array.isArray(batch.events), `batch: ${JSON.stringify({ ...batch, events: batch.events?.length })}`);
      check(batch.events.some((e) => e.kind === 'view' && e.page === 'hot') && batch.events.some((e) => e.kind === 'error' && e.name === 'Error'), `batch events: ${JSON.stringify(batch.events)}`);
      check(batch.events.every((e) => Object.keys(e).every((k) => ALLOWED.has(k))), 'batch: fields outside the list');
      check(Object.keys(batch).sort().join() === 'build,events,mode,sent_at,site,tab', `batch keys: ${Object.keys(batch)}`);
    }
    await ctx.close();
  }

  // 3. vault mode: off for real users
  {
    const ctx = await b.newContext(); const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push('page error ' + e.message));
    await visit(p, '#/today');
    const r = await p.evaluate(async () => { const O = await import('./observe.js'); O.setMode('vault'); O.record('view', { page: 'today' }); return { on: O.isOn(), n: O.pending().length }; });
    check(r.on === false && r.n === 0, `vault mode: ${JSON.stringify(r)}`);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: observe: demo views by page name only, nothing sent without a lane, sealed batch on pagehide opens with the keeper key, off in vault mode');
  process.exit(errors.length ? 1 : 0);
})();
