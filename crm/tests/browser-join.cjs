// Browser check of the self-serve join's sender (org-task0063; ME.sendJoin; cl-1.crm.onboarding's spec, crm.join/1 by
// cl-1.crm.ontologist). With no lane set: nothing is sent, the code is still given, and the reason is plain. A lane whose
// key is not cl-1.crm.onboarding's published key is refused (the page pins it). With the real published key (read here from
// site/data/recipients): one sealed entry is appended to the lane's endpoint, nothing readable in it, and the code is the
// browser's fingerprint in four groups. A second send within a minute is held back. A by with < > is refused by checkJoin.
// The vault service is never called. The name is made up.
//   node crm/tests/browser-join.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const onboarding = JSON.parse(fs.readFileSync(path.join(__dirname, '../../site/data/recipients/cl-1.crm.onboarding.json'), 'utf8'));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(); const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('page error ' + e.message));
  let lane = null; const posts = [];
  await ctx.route(/\/send\/onboarding\.json/, (r) => (lane ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(lane) }) : r.fulfill({ status: 404, body: '' })));
  await ctx.route(/api\/vault\/append\/write\//, (r) => { posts.push({ url: r.request().url(), body: r.request().postData() }); r.fulfill({ status: 200, body: '{}' }); });
  await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name');
  await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
  const join = (arg) => p.evaluate(async (a) => (await import('./me.js')).sendJoin(a).then((r) => r, (e) => ({ error: e.message })), arg);
  const fp = await p.evaluate(async () => (await (await import('./me.js')).myKey()).fp);
  const code = fp.slice(7).toUpperCase().match(/.{4}/g).join(' ');

  const r0 = await join({ by: 'Dinis', name: 'Pat Example' });
  check(r0.sent === false && r0.code === code && r0.why === 'the sign-up lane is not set up yet', `no lane: ${JSON.stringify(r0)}`);
  const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey.export({ type: 'spki', format: 'pem' });
  lane = { vault_id: 'join0001', append_token: 'made-up-' + 'append', endpoint: 'https://dev.send.sgraph.ai', recipient: { encrypt: other } };
  const r1 = await join({ by: 'Dinis', name: 'Pat Example' });
  check(r1.error === "the sign-up lane's key is not the onboarding agent's: refused" && posts.length === 0, `another key: ${JSON.stringify(r1)}`);
  lane.recipient.encrypt = onboarding.encrypt;
  const r2 = await join({ by: 'Dinis <b>', name: 'Pat Example' });
  check(/by is not plain text/.test(r2.error || '') && posts.length === 0, `a by with < >: ${JSON.stringify(r2)}`);
  const r3 = await join({ by: 'Dinis', name: 'Pat Example' });
  check(r3.sent === true && r3.code === code, `send: ${JSON.stringify(r3)}`);
  check(posts.length === 1 && posts[0].url === 'https://dev.send.sgraph.ai/api/vault/append/write/join0001', `posts: ${JSON.stringify(posts.map((x) => x.url))}`);
  if (posts[0]) {
    const body = JSON.parse(posts[0].body), env = JSON.parse(Buffer.from(Buffer.from(body.payload, 'base64').toString(), 'base64').toString());
    check(body.append_token === lane.append_token && Object.keys(body).sort().join() === 'append_token,payload', 'the append body');
    check(['c', 'i', 'v', 'w'].every((k) => k in env) && !('s' in env), `the envelope: ${Object.keys(env)}`);
    check(!/Pat Example|Dinis|crm\.join/.test(posts[0].body + Buffer.from(body.payload, 'base64').toString()), 'something readable in what was sent');
  }
  const r4 = await join({ by: 'Dinis', name: 'Pat Example' });
  check(r4.sent === false && /less than a minute/.test(r4.why || '') && posts.length === 1, `again at once: ${JSON.stringify(r4)}`);
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: join: no lane says so, another key refused, a bad by refused, one sealed entry sent to the onboarding key, nothing readable, held back within a minute');
  process.exit(errors.length ? 1 : 0);
})();
