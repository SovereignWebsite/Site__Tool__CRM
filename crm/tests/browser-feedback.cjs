// Browser check of Feedback with pasted screenshots (org-task0089; cl-1.crm.design's spec), on the demo at 390 and 1440:
// the Feedback button (header at 1440; the drawer's last item and a fixed button at 390) opens the dialog "Send feedback"
// with focus in the words; Dinis's note sits above the screenshot area; a large picture (made up, drawn in the page) is
// shrunk to at most 1600 px, shown as a thumbnail with its alt text, counted and announced; Remove takes it away; Send
// with no words says so; Send with words says plainly that nothing was sent while the transport is not set up, and keeps
// the words; the draft survives closing; Esc closes and focus goes back to the button.
//   node crm/tests/browser-feedback.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.admin-dev, 2 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const os = require('os'), fs = require('fs'), path = require('path');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

(async () => {
  const b = await chromium.launch();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-fb-'));
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]');
    // A made-up picture, 3000 x 2000, drawn in the page and saved as a PNG file.
    const png = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const x = c.getContext('2d'); x.fillStyle = '#3a6'; x.fillRect(0, 0, 3000, 2000); x.fillStyle = '#fff'; x.font = '200px sans-serif'; x.fillText('made up', 300, 1000);
      const b = await new Promise((r) => c.toBlob(r, 'image/png')); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); });
    const file = path.join(tmp, `big-${width}.png`); fs.writeFileSync(file, Buffer.from(png, 'base64'));
    let opener;
    if (width < 641) {
      check(!(await p.isVisible('.fb-fab')) && !(await p.isVisible('#fb-open')), `${width}: a floating or header Feedback button is shown on a phone (design, 3 Dec: the Menu has it)`);
      await p.click('#menu-toggle');
      check(await p.isVisible('header.bar nav .fb-nav') && await p.$eval('header.bar nav', (n) => n.lastElementChild?.classList.contains('fb-nav')), `${width}: Feedback is not the drawer's last item`);
      await p.click('header.bar nav .fb-nav'); opener = '#menu-toggle'; // the drawer closes, so focus goes back to the menu button
    } else {
      check(await p.isVisible('#fb-open') && !(await p.isVisible('.fb-fab')), `${width}: the header Feedback button is not shown, or the fixed one is`);
      await p.click('#fb-open'); opener = '#fb-open';
    }
    await p.locator('#fb-dialog[open]').waitFor();
    check(await text('#fb-h') === 'Send feedback' && await p.evaluate(() => document.activeElement?.id) === 'fb-text', `${width}: no heading, or focus not in the words`);
    const order = await p.evaluate(() => { const n = document.querySelector('.fb-note'), z = document.querySelector('#fb-zone'); return !!(n.compareDocumentPosition(z) & Node.DOCUMENT_POSITION_FOLLOWING); });
    check(order && (await text('.fb-note')).startsWith("Please don't share data in screenshots: no contacts, emails or other private details."), `${width}: the note is not above the screenshot area`);
    check(/^Sent with it: Page #\/today · version .* · screen \d+x\d+ · (light|dark) · owner · \d{4}-\d\d-\d\d \d\d:\d\d UTC$/.test(await text('.fb-with')), `${width}: Sent with it "${await text('.fb-with')}"`);
    // A picture: shrunk, shown, counted, announced.
    await p.setInputFiles('#fb-file', file);
    await p.locator('#fb-thumbs img').waitFor();
    const dims = await p.$eval('#fb-thumbs img', (i) => new Promise((r) => { const im = new Image(); im.onload = () => r([im.naturalWidth, im.naturalHeight]); im.src = i.src; }));
    check(Math.max(...dims) === 1280, `${width}: the picture was not shrunk to 1280 px (${dims})`);
    check(await text('#fb-count') === '1 of 3' && await text('#fb-live') === 'Screenshot added (1 of 3)' && await p.getAttribute('#fb-thumbs img', 'alt') === 'Screenshot 1', `${width}: count "${await text('#fb-count')}", live "${await text('#fb-live')}"`);
    await p.click('[data-fb-remove="0"]');
    check((await p.$$('#fb-thumbs li')).length === 0 && await text('#fb-count') === '0 of 3', `${width}: Remove did not take the picture away`);
    // Send with no words, then with words (no transport yet: nothing is sent, and it says so).
    await p.fill('#fb-text', ''); await p.click('#fb-send');
    check(/^Write what happened, or what would help\./.test(await text('#fb-live')), `${width}: empty Send says "${await text('#fb-live')}"`);
    await p.fill('#fb-text', 'The board is slow on my phone (made up).'); await p.click('#fb-send');
    check(/^Not sent: feedback is still being set up\./.test(await text('#fb-live')) && await p.$eval('#fb-text', (t) => t.value) === 'The board is slow on my phone (made up).', `${width}: Send without a transport says "${await text('#fb-live')}"`);
    // Esc closes; focus goes back to the button; the draft is kept for this tab.
    await p.keyboard.press('Escape'); await p.locator('#fb-dialog').waitFor({ state: 'detached' });
    check(await p.evaluate((sel) => document.activeElement === document.querySelector(sel), opener), `${width}: focus did not go back to the Feedback button`);
    if (width < 641) { await p.click('#menu-toggle'); await p.click('header.bar nav .fb-nav'); } else await p.click('#fb-open');
    await p.locator('#fb-dialog[open]').waitFor();
    check(await p.$eval('#fb-text', (t) => t.value) === 'The board is slow on my phone (made up).', `${width}: the draft was not kept`);
    await p.click('#fb-cancel'); await p.locator('#fb-dialog').waitFor({ state: 'detached' });
    await ctx.close();
  }
  // Sending (vault-app's envelope v3): with no key it says so; with a key it signs, seals once to every recipient in
  // feedback/recipients.json and appends to the lane in send/inbox.json (made up here: vault and token; the append is answered in the test, so nothing leaves).
  { const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    await ctx.route('**/send/inbox.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ endpoint: 'https://dev.send.sgraph.ai', vault_id: 'madeup01', append_token: 'made-up-append-token', recipient: { encrypt: 'NOT USED' } }) }));
    let posted = null, status = 200;
    await ctx.route('https://dev.send.sgraph.ai/api/vault/append/write/**', async (r) => { posted = { url: r.request().url(), body: JSON.parse(r.request().postData() || '{}') }; await r.fulfill({ status, contentType: 'application/json', body: '{}' }); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', (e) => errors.push(`send: page error ${e.message}`));
    const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    const recipients = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '_build', 'site', 'feedback', 'recipients.json'), 'utf8')).recipients;
    await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]');
    await p.click('#fb-open'); await p.locator('#fb-dialog[open]').waitFor();
    await p.locator('#fb-to', { hasText: 'Goes to:' }).waitFor();
    check(await text('#fb-to') === 'Goes to: Dinis Cruz, cl-1.conductor.crm, cl-1.crm.pm.', `send: who it goes to "${await text('#fb-to')}"`);
    await p.fill('#fb-text', 'Made-up feedback, no key yet.'); await p.click('#fb-send');
    await p.locator('#fb-live', { hasText: 'Not sent' }).waitFor();
    check(/^Not sent: make your key on You first/.test(await text('#fb-live')) && posted === null, `send, no key: "${await text('#fb-live')}"`);
    await p.click('#fb-cancel'); await p.locator('#fb-dialog').waitFor({ state: 'detached' });
    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name'); await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    await go(p, BASE + '#/today'); await settle(p, 'header.bar nav a[href="#/me"]');
    // The inbox refuses once: everything is kept and it says why.
    status = 500;
    await p.click('#fb-open'); await p.locator('#fb-dialog[open]').waitFor();
    await p.fill('#fb-text', 'The board is slow on my phone (made up).');
    await p.setInputFiles('#fb-file', path.join(tmp, 'big-1440.png')); await p.locator('#fb-thumbs img').waitFor();
    await p.click('#fb-send'); await p.locator('#fb-live', { hasText: 'Not sent' }).waitFor();
    check(/^Not sent: the inbox answered 500\. Everything is kept; press Send to try again\.$/.test(await text('#fb-live')) && (await p.$$('#fb-thumbs img')).length === 1, `send, refused: "${await text('#fb-live')}"`);
    status = 200; posted = null;
    await p.click('#fb-send'); await p.locator('.fb-sent').waitFor().catch(async () => errors.push('send: live says ' + await text('#fb-live')));
    check(await text('.fb-sent') === "Sent to Dinis and the team's agents. Replies appear on You under Replies." && await p.evaluate(() => document.activeElement?.id) === 'fb-close', `send: after sending "${await text('.fb-sent')}"`);
    check(posted?.url === 'https://dev.send.sgraph.ai/api/vault/append/write/madeup01' && posted.body.append_token === 'made-up-append-token', `send: posted to ${posted?.url}`);
    const env = posted ? JSON.parse(Buffer.from(posted.body.payload, 'base64').toString()) : {};
    check(env.v === 3 && env.to?.map((x) => x.fp).join(',') === recipients.map((r) => r.enc_fp).join(',') && !JSON.stringify(env).includes('slow on my phone'), `send: not a v3 envelope to every recipient (${JSON.stringify(env.to?.map((x) => x.fp))})`);
    await p.click('#fb-close'); await p.locator('#fb-dialog').waitFor({ state: 'detached' });
    await p.click('#fb-open'); await p.locator('#fb-dialog[open]').waitFor();
    check(await p.$eval('#fb-text', (t) => t.value) === '', 'send: the draft was not cleared');
    await p.click('#fb-cancel');
    await go(p, BASE + '#/me'); await settle(p, '.your-feedback');
    check(/^Your feedback ?The board is slow on my phone \(made up\)\. · \d{4}-\d\d-\d\d · 1 picture/.test(await text('.your-feedback')), `send: You says "${await text('.your-feedback')}"`);
    await ctx.close(); }
  await b.close(); fs.rmSync(tmp, { recursive: true, force: true });
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-feedback (button, dialog, note, shrink, count, remove, no words, Esc and focus, draft at 390 and 1440; sending: no key, refused, sealed v3 to every recipient, Your feedback)');
})().catch((e) => { console.error(e); process.exit(2); });
