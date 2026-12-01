// Browser check of the observability lane (crm/site/observe.js; Dinis Cruz's observability note, 1 Dec 2026; org-task0055).
// In the demo: each event is a crm.event/1 the model's checkEvent passes; page views carry the page's path only (no record
// id, no query); on You, an invitee's steps (login, key-shown, copy-qr, paste, open-fail with a reason) carry this browser's
// fingerprint and the invite's case id. With the lane unset (observe/lane.json is {}) nothing is sealed or sent. With a
// lane set (a test key made here, never kept), the batch is sealed ahead and sent on pagehide to the append endpoint; the
// test opens it with its private key. In vault mode (a real user's vault) nothing is recorded or sent.
//   node crm/tests/browser-observe.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go } = require('./lib/go.cjs'); // waits for the page asked for, not the previous page's heading
const crypto = require('crypto');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

(async () => {
  const b = await chromium.launch();
  const obs = (p, fn, arg) => p.evaluate(async ([f, a]) => { const O = await import('./observe.js'); return O[f](a); }, [fn, arg]);
  // The first visit loads the page; later ones change the hash in it, as a person's clicks do.
  // Poll a check with evaluate (sent over the debugger, so no eval in the page). A wait-for-function under CI's
  // Playwright 1.49.1 polls with eval, which the site's CSP refuses (crm/tests/BROWSER-TESTS.md).
  const until = async (p, fn, arg, ms = 10000) => { for (const end = Date.now() + ms; Date.now() < end; await p.waitForTimeout(100)) if (await p.evaluate(fn, arg).catch(() => false)) return true; return false; };
  const visit = async (p, hash) => {
    if (!p.url().startsWith(BASE)) { await go(p, BASE + hash); await p.evaluate(async () => { window.__obs = await import('./observe.js'); }); return; }
    const want = hash.slice(2).split(/[/?]/)[0] || 'today';
    await p.evaluate((h) => { location.hash = h; }, hash);
    if (!(await until(p, (w) => window.__obs.pending().some((e) => e.page === '/#/' + w), want))) throw new Error(`no event for ${hash}`);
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
    check(ev.some((e) => e.event === 'view' && e.page === '/#/today' && e.kind === 'app') && ev.some((e) => e.page === '/#/hot'), `views: ${JSON.stringify(ev)}`);
    if (org) check(ev.some((e) => e.page === '/#/company'), 'no company view');
    const bad = await p.evaluate(async (list) => { const M = await import('./crm.mjs'); return list.flatMap((e) => M.checkEvent(e)); }, ev);
    check(bad.length === 0, 'checkEvent: ' + bad.join('; '));
    check(ev.every((e) => e.fp === 'none' && /^[0-9a-z._-]+$/.test(e.v) && !('reason' in e)), `not logged in: ${JSON.stringify(ev[0])}`);
    const id = org ? org.split('/').pop() : 'zzz';
    check(!JSON.stringify(ev).includes(id) && !JSON.stringify(ev).includes('log=1'), 'a record id or a query was recorded');
    check(await obs(p, 'ready') === false, 'with no lane set, a batch was sealed');
    // the invitee's steps on You
    await visit(p, '#/me?invite=demo-0001&by=Sam%20Organiser'); await p.waitForSelector('#li-name');
    await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    await p.click('#copyqr').catch(() => {});
    // step 2: send the key (WhatsApp opens in a new tab; closed here), which brings step 3, the paste box
    const [pop] = await Promise.all([p.context().waitForEvent('page', { timeout: 5000 }).catch(() => null), p.click('.send-key a')]);
    if (pop) await pop.close().catch(() => {});
    await p.waitForSelector('#rc-text', { state: 'visible', timeout: 10000 }).catch(() => {});
    if (!(await p.isVisible('#rc-text'))) await p.evaluate(() => { const d = document.querySelector('#rc-text')?.closest('details'); if (d) d.open = true; });
    await p.fill('#rc-text', 'not a code'); await p.click('#receive [type=submit]');
    await until(p, () => window.__obs.pending().some((e) => e.event === 'open-fail'));
    const steps = await obs(p, 'pending'), fp = await p.evaluate(async () => (await (await import('./me.js')).myKey()).fp);
    for (const n of ['login', 'key-shown', 'copy-qr', 'share-opened', 'paste', 'open-fail']) check(steps.some((e) => e.event === n), `no ${n} step: ${steps.map((e) => e.event).join(', ')}`);
    const fail = steps.find((e) => e.event === 'open-fail');
    check(fail?.reason === 'not-a-code' && fail.kind === 'onboarding' && fail.page === '/#/me', `open-fail: ${JSON.stringify(fail)}`);
    check(steps.filter((e) => e.event !== 'view' || e.page === '/#/me').every((e) => e.invite === 'demo-0001'), 'the invite case id is missing on the invitee steps');
    check(steps.some((e) => e.event === 'key-shown' && e.fp === fp), 'key-shown does not carry this browser\'s fingerprint');
    const bad2 = await p.evaluate(async (list) => { const M = await import('./crm.mjs'); return list.flatMap((e) => M.checkEvent(e)); }, steps);
    check(bad2.length === 0, 'checkEvent on the steps: ' + bad2.join('; '));
    check(!JSON.stringify(steps).includes('Pat Example') && !JSON.stringify(steps).includes('not a code') && !JSON.stringify(steps).includes('Sam'), 'a name or free text was recorded');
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
    p.on('pageerror', (e) => { if (!/must not be kept/.test(e.message)) errors.push('page error ' + e.message); }); // the test throws one on purpose
    await visit(p, '#/today'); await visit(p, '#/hot');
    await obs(p, 'record', 'open-fail'); // no reason given: the model's 'unknown'
    await p.evaluate(() => { setTimeout(() => { throw new TypeError('a message that must not be kept'); }); }); await p.waitForTimeout(200);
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
      check(batch.events.some((e) => e.event === 'view' && e.page === '/#/hot') && batch.events.some((e) => e.event === 'open-fail' && e.reason === 'unknown'), `batch events: ${JSON.stringify(batch.events)}`);
      check(batch.events.every((e) => e.schema === 'crm.event/1'), 'batch: not crm.event/1 records');
      check(Object.keys(batch).join() === 'schema,v,mode,events' && batch.schema === 'crm.event-batch/1' && batch.mode === 'demo', `batch keys: ${Object.keys(batch)}`);
      const be = await p.evaluate(async (x) => (await import('./crm.mjs')).checkEventBatch(x), batch).catch((e) => ['page gone: ' + e.message]);
      check(be.length === 0 || /page gone/.test(be[0]), 'checkEventBatch: ' + be.join('; '));
      check(batch.events.some((e) => e.event === 'error' && e.error === 'TypeError') && !JSON.stringify(batch).includes('must not be kept'), 'the page error: not recorded by name, or its message was kept');
      check(batch.events.every((e) => /^[0-9a-f]{16}$/.test(e.tab) && e.tab === batch.events[0].tab), 'tab ids');
    }
    await ctx.close();
  }

  // 3. vault mode: off for real users
  {
    const ctx = await b.newContext(); const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push('page error ' + e.message));
    await visit(p, '#/today');
    const r = await p.evaluate(async () => { const O = await import('./observe.js'); O.setMode('vault'); O.record('view', { page: 'today' }); O.record('login', { page: 'me' }); return { on: O.isOn(), n: O.pending().length }; });
    check(r.on === false && r.n === 0, `vault mode: ${JSON.stringify(r)}`);
    await ctx.close();
  }
  // 4. served under /app/ as on the live site (cl-1.crm.sherpa, walk v0.1.122): the build is read from /version.json, so
  // events carry it; /app/version.json does not exist there, as on the live site.
  {
    const ctx = await b.newContext(); const p = await ctx.newPage(); const notFound = [];
    const ROOT = new URL(BASE).origin;
    await ctx.route(new RegExp('^' + ROOT.replace(/[.]/g, '\\.') + '/app/'), async (r) => {
      const u = new URL(r.request().url());
      if (u.pathname === '/app/version.json') { notFound.push(u.pathname); return r.fulfill({ status: 404, body: '' }); }
      const res = await ctx.request.get(ROOT + u.pathname.replace(/^\/app\//, '/') + u.search);
      return r.fulfill({ status: res.status(), headers: res.headers(), body: await res.body() });
    });
    p.on('pageerror', (e) => errors.push('page error ' + e.message));
    await go(p, ROOT + '/app/#/today'); await p.waitForTimeout(500);
    const commit = (await (await fetch(ROOT + '/version.json')).json()).commit;
    await p.evaluate(async () => (await import('./observe.js')).record('view', { page: 'hot' }));
    const ev = await p.evaluate(async () => (await import('./observe.js')).pending());
    check(notFound.length === 0, `under /app/: fetched ${notFound.join(', ')} (404 on the live site)`);
    check(ev.length && ev[ev.length - 1].v === commit, `under /app/: an event's v is ${ev[ev.length - 1]?.v}, want the build ${commit}`);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: observe: crm.event/1 views and invitee steps (checkEvent clean, fp and case id, no names), nothing sent without a lane, sealed batch on pagehide opens with the keeper key, off in vault mode');
  process.exit(errors.length ? 1 : 0);
})();
