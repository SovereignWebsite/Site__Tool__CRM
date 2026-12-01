// Browser check of the self-serve join on You (org-task0063, join.mjs; the you-invitee record's states S, F, W, R), at 390
// and 1440 px. An invite with to=onboarding: after Make my key, S "Send my key". Without a sign-up lane, nothing is sent,
// the page says so and shows the usual way (your QR to the inviter). With a lane (answered here; the vault service is never
// called), Send my key goes to F: a small QR of this browser's fingerprint, "Share this with Sam Organiser", and the short
// code to read out. Share (here, Copy) goes to W, "Waiting ...". A hand-over at for/<fp>/ (answered here) shows R, "Sam
// Organiser confirmed it's you" with one "Open your vault" button, and hides W. Nothing is opened: the code is made up.
//   node crm/tests/browser-selfserve.cjs [out-folder]   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const OUT = process.argv[2] || null;
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const onboarding = JSON.parse(fs.readFileSync(path.join(__dirname, '../../site/data/recipients/cl-1.crm.onboarding.json'), 'utf8'));

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin });
    const p = await ctx.newPage(); p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    let lane = null, handover = null, fp = '';
    const posts = [];
    await ctx.route(/\/send\/onboarding\.json/, (r) => (lane ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(lane) }) : r.fulfill({ status: 404, body: '' })));
    await ctx.route(/api\/vault\/append\/write\//, (r) => { posts.push(r.request().url()); r.fulfill({ status: 200, body: '{}' }); });
    await ctx.route(/\/for\/index\.json/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ fingerprints: handover ? [fp.replace(':', '-')] : [] }) }));
    await ctx.route(/\/for\/sha256-[0-9a-f]+\/index\.json/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: handover ? [handover] : [] }) }));
    const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    const wide = async (where) => { const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} ${where}: page is ${sw} px wide`); };
    const shot = async (name) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, `${name}-${width}.png`), fullPage: true }); } };

    await p.goto(BASE + '#/me?invite=demo-0001&by=Sam%20Organiser&to=onboarding'); await p.waitForSelector('#li-name');
    await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]');
    await p.waitForSelector('#join-send', { timeout: 30000 });
    fp = await p.evaluate(async () => (await (await import('./me.js')).myKey()).fp);
    const code = fp.slice(7).toUpperCase().match(/.{4}/g).join(' ');
    // S: one big button; no QR yet, no hand-over steps.
    check(/^Send my key$/.test(await text('#join-send')), `${width} S: the button says "${await text('#join-send')}"`);
    check(/Sam Organiser's onboarding assistant, sealed so only it can read it/.test(await text('#join')), `${width} S: the line is "${await text('#join')}"`);
    check(!(await p.$('.handover')), `${width} S: the QR hand-over shows too`);
    await wide('S'); await shot('s');

    // No lane: nothing sent, said plainly, and the usual way shown.
    await p.click('#join-send');
    await p.waitForSelector('.handover');
    check(/Not sent: the sign-up route is not open yet\. Send your QR code to Sam Organiser instead\./.test(await text('main')), `${width} no lane: not said plainly`);
    check(posts.length === 0, `${width} no lane: something was sent`);

    // With a lane: S to F.
    lane = { vault_id: 'abcd1234', append_token: 'made-up-token-for-the-test', endpoint: 'https://dev.send.sgraph.ai', recipient: { encrypt: onboarding.encrypt } };
    await p.evaluate(() => localStorage.removeItem('crm.join.step')); await p.reload(); await p.waitForSelector('#join-send');
    await p.click('#join-send');
    await p.waitForSelector('#join-share', { timeout: 15000 });
    check(posts.length === 1, `${width} lane: ${posts.length} sends`);
    check(/^Show Sam Organiser it is you$/.test(await text('#h-join')), `${width} F: heading "${await text('#h-join')}"`);
    check(/^Share this with Sam Organiser/.test(await text('#join-share')), `${width} F: button "${await text('#join-share')}"`);
    check(await text('.join-code') === code, `${width} F: the code is "${await text('.join-code')}", not ${code}`);
    const mini = await p.$eval('img.qr-mini', (i) => i.getBoundingClientRect().width);
    check(mini === (width < 700 ? 160 : 140), `${width} F: the QR is ${mini} px`);
    check(/None yet: your vault arrives here once Sam Organiser confirms it's you\./.test(await text('ul.vaults')), `${width} F: Your vaults says "${await text('ul.vaults')}"`);
    await wide('F'); await shot('f');

    // F to W on Share (Copy in a browser without a share sheet).
    await p.click('#join-share');
    await p.waitForSelector('.join-wait', { timeout: 10000 }).catch(async (e) => { console.log('STATUS', await text('#join-status')); throw e; });
    check(/Waiting for Sam Organiser to confirm it's you/.test(await text('#h-join')), `${width} W: heading "${await text('#h-join')}"`);
    check(/You can close this page/.test(await text('#join')), `${width} W: no "You can close this page"`);
    await wide('W'); await shot('w');

    // W to R when the hand-over arrives; one button, W hidden.
    handover = { id: 'h-test-1', kind: 'handover', sealed: 'made-up' };
    await p.reload(); await p.waitForSelector('#pickup:not([hidden])', { timeout: 10000 });
    check(/Sam Organiser confirmed it's you/.test(await text('#pickup')), `${width} R: "${await text('#pickup')}"`);
    check(/^Open your vault$/.test(await text('#pickup-open')), `${width} R: button "${await text('#pickup-open')}"`);
    check(await p.$eval('#join', (j) => j.hidden).catch(() => true), `${width} R: Waiting still shows`);
    check(await p.title() === 'Ready: your vault', `${width} R: tab title "${await p.title()}"`);
    await wide('R'); await shot('r');
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.error('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS selfserve: S, no lane, F, W, R at 390 and 1440');
})().catch((e) => { console.error(e); process.exit(1); });
