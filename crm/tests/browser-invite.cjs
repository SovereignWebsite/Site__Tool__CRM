// Browser check of the invitee path, at 390 and 320 px (cl-1.crm.sherpa recheck 01, org-task0033; org-task0026;
// cl-1.crm.design's cold walk, org-task0032): an invite link says who invited you; no demo frame on You until you have a
// vault of your own; one three-step stepper with the current step marked; "Make my key"; which WhatsApp chat to pick; one
// same-device line; step 3 quiet until you send, then "Waiting for ..."; the other ways folded; the empty vaults line; a
// cut-short hand-over link and a code for another browser each get their own plain message. No sideways scroll.
//   node crm/tests/browser-invite.cjs   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go } = require('./lib/go.cjs'); // waits for the page asked for, not the previous page's heading
const BASE = 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
const step = async (p) => text(p, 'ol.stepper li[aria-current="step"]');

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 320]) {
    const ctx = await b.newContext({ viewport: { width, height: 800 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    await p.addInitScript(() => { window.open = () => null; }); // the Send links open WhatsApp or mail: not in this test
    const wide = async (where) => { const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} ${where}: page is ${sw} px wide`); };

    await p.goto(BASE + '#/me?invite=demo-0001&by=Sam%20Organiser'); await p.waitForSelector('#li-name');
    check(await text(p, 'h1') === 'Open the vault you were invited to', `${width} invite: heading "${await text(p, 'h1')}"`);
    check(/^Sam Organiser invited you to the CRM team\./.test(await text(p, '.invited')), `${width} invite: no line on who invited you`);
    check((await p.$$('ol.stepper li')).length === 3 && /^1 Make your key$/.test(await step(p)), `${width} invite: stepper at "${await step(p)}"`);
    check(!(await p.isVisible('#banner')) && !(await p.isVisible('#vaulthead')) && !(await p.isVisible('#me')), `${width} invite: the demo frame or Set your name shows`);
    check(await text(p, '#login [type=submit]') === 'Make my key', `${width} invite: the button says "${await text(p, '#login [type=submit]')}"`);
    check(/^Your full name \(so Sam Organiser knows who sent it\)/.test(await text(p, "#login label")), `${width} invite: the name field does not ask for the full name and say why`);
    await wide('invite, no key yet');

    await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    check(/^2 Send it to Sam Organiser$/.test(await step(p)), `${width} You: stepper at "${await step(p)}"`);
    // What joining lists, one line above the key's picture (Dinis, 2 Dec: "Joining is the yes"; onboarding's words).
    check(await p.$eval('img.qr', (i) => !!i.previousElementSibling?.classList.contains('join-listing')) && /^Joining lists you on the team page: your full name, your role/.test(await text(p, '.join-listing')), `${width} You: no listing line above the key's picture`);
    // An invitee with no vault yet sees only the steps (cl-1.crm.onboarding, 16:37 UTC; sherpa walk 07).
    check(!(await p.$('section.how-it-looks')), `${width} You: How it looks shows before a vault is open`);
    check(!(await p.$('a[href="send/"]')), `${width} You: Requests shows before a vault is open`);
    check(await text(p, '.wa-note') === 'WhatsApp opens: choose Sam Organiser and press send.', `${width} You: WhatsApp note "${await text(p, '.wa-note')}"`);
    check((await p.$$('.device-note')).length === 1, `${width} You: not one same-device line`);
    check(await text(p, '.take h2') === 'Step 3 of 3: open what comes back', `${width} You: step 3 heading "${await text(p, '.take h2')}"`);
    check(/^When Sam Organiser sends your link back/.test(await text(p, '.sent-state')), `${width} You: step 3 before sending "${await text(p, '.sent-state')}"`);
    check(await p.$eval('details.step3', (d) => !d.open).catch(() => false), `${width} You: step 3 is not quiet before sending`);
    check(/None yet: send your key \(step 2\), then open the link Sam Organiser sends back \(step 3\)\./.test(await text(p, 'main')), `${width} You: empty vaults line`);
    // "Paste the link or code" once (the fold), the box says "Or paste it here" (walk 03, crm-ux-026).
    check((await text(p, 'main')).split('aste the link or code').length - 1 === 1, `${width} You: "paste the link or code" is not said once`);
    check(/^Or paste it here/.test(await text(p, '#receive label')), `${width} You: the box label is "${await text(p, '#receive label')}"`);
    await wide('You, key made');

    await p.click('.send-key a.button:not(.quiet)'); await p.waitForTimeout(800);
    check(/^3 Open what comes back$/.test(await step(p)), `${width} after Send: stepper at "${await step(p)}"`);
    check(/^Waiting for Sam Organiser\. This can take a few hours; you can close this page\.$/.test(await text(p, '.sent-state')), `${width} after Send: "${await text(p, '.sent-state')}"`);
    check(await p.$eval('details.step3', (d) => d.open).catch(() => false), `${width} after Send: step 3 is not open`);
    check(await p.$eval('details.other-ways', (d) => !d.open).catch(() => false), `${width} after Send: the other ways are not folded`);

    await go(p, BASE + '#/today');
    await p.goto(BASE + '#/me?open=m1.0123456789ab'); await p.waitForSelector('#rc-status');
    await p.locator('#rc-status').filter({ hasText: /\S/ }).first().waitFor({ state: 'attached', timeout: 10000 }).catch(() => {}); // a locator: CI's Playwright 1.49 polls waitForFunction with eval, which the CSP refuses
    check(/^This link did not open a vault: it may have been cut short\. Ask Sam Organiser for a new link \(step 3\)\.$/.test(await text(p, '#rc-status')), `${width} cut-short link: "${await text(p, '#rc-status')}"`);

    const other = JSON.stringify({ v: 1, kind: 'pki.sgit.ai/qr/sealed/v1', to: 'sha256:0123456789abcdef', code: 'm1.0123456789abcdef.AAAA.AAAA.AAAA' });
    await go(p, BASE + '#/today');
    await p.goto(BASE + '#/me?open=' + encodeURIComponent(other)); await p.waitForSelector('#rc-status');
    await p.locator('#rc-status').filter({ hasText: /Not opened/ }).first().waitFor({ state: 'attached', timeout: 15000 }).catch(() => {});
    check(/This code was made for another browser's key \(sha256:0123456789abcdef\)/.test(await text(p, '#rc-status')), `${width} other-key link: "${await text(p, '#rc-status')}"`);
    await ctx.close();
  }
  await b.close();
  console.log('errors:', JSON.stringify(errors));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
