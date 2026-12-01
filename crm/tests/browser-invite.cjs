// Browser check of the invitee path (cl-1.crm.sherpa recheck 01, org-task0033; org-task0026), at 390 and 320 px:
// an invite link says who invited you and the three steps; after Log in, which WhatsApp chat to pick, the one-device
// line, step 2 as "Open what comes back" with the other ways folded, the empty vaults line; a cut-short hand-over link
// and a code for another browser each get their own plain message. No sideways scroll, no page error.
//   node crm/tests/browser-invite.cjs   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const BASE = 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 320]) {
    const ctx = await b.newContext({ viewport: { width, height: 800 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const wide = async (where) => { const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} ${where}: page is ${sw} px wide`); };

    await p.goto(BASE + '#/me?invite=demo-0001&by=Sam%20Organiser'); await p.waitForSelector('#li-name');
    check(/^Sam Organiser invited you to the CRM team\. Three steps, all on this phone:/.test(await text(p, '.invited')), `${width} invite: no line on who invited you`);
    check((await p.$$('.invited li')).length === 3, `${width} invite: not three steps`);
    await wide('invite, logged out');

    await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    check(await text(p, '.wa-note') === 'WhatsApp opens: choose Sam Organiser and press send.', `${width} You: WhatsApp note "${await text(p, '.wa-note')}"`);
    check(/^Do this on the device you will use the CRM on/.test(await text(p, '.device-note')), `${width} You: no one-device line`);
    check(await text(p, '.take h2') === '2. Open what comes back', `${width} You: step 2 heading "${await text(p, '.take h2')}"`);
    check(/^Tap the link Sam Organiser sent you, on this phone\./.test(await text(p, '.take p')), `${width} You: step 2 does not lead with the link`);
    check(await p.$eval('details.other-ways', (d) => !d.open).catch(() => false), `${width} You: the other ways are not folded`);
    check(/None yet: send your key \(1\), then open the link that comes back \(2\)\./.test(await text(p, 'main')), `${width} You: empty vaults line`);
    await wide('You, logged in');

    await p.goto(BASE + '#/today'); await p.waitForSelector('h1');
    await p.goto(BASE + '#/me?open=m1.0123456789ab'); await p.waitForSelector('#rc-status');
    await p.waitForFunction(() => (document.querySelector('#rc-status')?.textContent || '').length > 0, null, { timeout: 10000 }).catch(() => {});
    check(/^This link did not open a vault: it may have been cut short\. Ask Sam Organiser to send it again/.test(await text(p, '#rc-status')), `${width} cut-short link: "${await text(p, '#rc-status')}"`);

    const other = JSON.stringify({ v: 1, kind: 'pki.sgit.ai/qr/sealed/v1', to: 'sha256:0123456789abcdef', code: 'm1.0123456789abcdef.AAAA.AAAA.AAAA' });
    await p.goto(BASE + '#/today'); await p.waitForSelector('h1');
    await p.goto(BASE + '#/me?open=' + encodeURIComponent(other)); await p.waitForSelector('#rc-status');
    await p.waitForFunction(() => /Not opened/.test(document.querySelector('#rc-status')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
    check(/This code was made for another browser's key \(sha256:0123456789abcdef\)/.test(await text(p, '#rc-status')), `${width} other-key link: "${await text(p, '#rc-status')}"`);
    await ctx.close();
  }
  await b.close();
  console.log('errors:', JSON.stringify(errors));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
