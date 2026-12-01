// Browser check of Your devices on You (org-task0066, devices.mjs), at 390 and 1440 px, in the demo: log in as a demo
// person, choose the picture of a made-up iPhone device key (crm/device-key/v1, a P-256 key made here), see its label and
// code in a plain confirm, Write it, and see it listed. Refused in plain words: a picture that is not a device key, one
// whose key does not match its code, and the same device twice. Every key here is made up and thrown away.
//   node crm/tests/browser-devices.cjs [out-folder]   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const OUT = process.argv[2] || null;
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function deviceKey(label, { wrongFp = false } = {}) {
  const der = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).publicKey.export({ type: 'spki', format: 'der' });
  const fp = 'sha256:' + crypto.createHash('sha256').update(der).digest('hex').slice(0, 16);
  return { json: JSON.stringify({ v: 1, kind: 'crm/device-key/v1', fp: wrongFp ? 'sha256:0123456789abcdef' : fp, label, sign: b64url(der) }), fp };
}

(async () => {
  const b = await chromium.launch();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-devices-'));
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    const p = await ctx.newPage(); p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    const picture = async (name, content) => { const src = await p.evaluate(async (t) => (await import('./me.js')).qrImage(t), content); const f = path.join(tmp, `${name}-${width}.gif`); fs.writeFileSync(f, Buffer.from(src.split(',')[1], 'base64')); return f; };
    const choose = async (file) => { await p.evaluate(() => { const m = document.querySelector('details.you-more'); if (m) m.open = true; }); await p.click('#dev-add summary').catch(() => {}); if (!(await p.$eval('#dev-add', (d) => d.open))) await p.click('#dev-add summary'); await p.setInputFiles('#dev-file', file); };

    // A demo person (Tomás Quinn is p01 in the demo) logs in; You then lists their devices.
    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name');
    await p.fill('#li-name', 'Tomás Quinn'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    // Your devices sits under More once this browser holds a vault (org-task0080); the vault key is made up.
    await p.evaluate(async () => { const ME = await import('./me.js'); await ME.addVault(['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':team0001', 'CRM team', null); });
    await p.reload(); await p.waitForSelector('details.you-more', { timeout: 30000 });
    await p.click('details.you-more > summary');
    await p.waitForSelector('section.devices', { timeout: 30000 });
    check(/None listed yet/.test(await text('section.devices ul')), `${width}: the list is "${await text('section.devices ul')}"`);

    // Not a device key.
    await choose(await picture('other', '{"hello":"world"}'));
    await p.locator('#dev-status').filter({ hasText: /./ }).waitFor({ state: 'attached' });
    await p.locator('#dev-status').filter({ hasText: /device key picture|key does not match/ }).first().waitFor({ state: 'attached' });
    check(await text('#dev-status') === 'That is not a device key picture from the CRM app.', `${width} not a key: "${await text('#dev-status')}"`);
    // A key that does not match its code.
    await choose(await picture('wrong', deviceKey('Made-up iPhone', { wrongFp: true }).json));
    await p.locator('#dev-status').filter({ hasText: /does not match/ }).waitFor({ state: 'attached' });
    check(/^This picture's key does not match its code: not added\.$/.test(await text('#dev-status')), `${width} mismatch: "${await text('#dev-status')}"`);

    // The real thing: confirm, Write it, listed.
    const k = deviceKey("Pat's iPhone (made up)");
    await choose(await picture('ok', k.json));
    await p.waitForSelector('#pending').catch(async (e) => { console.log('STATUS', await text('#dev-status')); throw e; });
    const code = k.fp.slice(7).toUpperCase().match(/.{4}/g).join(' ');
    check(new RegExp(`Pat's iPhone \\(made up\\), key ${code}\\.`).test(await text('#pending .pending-summary')), `${width} confirm: "${await text('#pending .pending-summary')}"`);
    check(await p.$eval('#pending details.pending-files', (d) => !d.open), `${width} confirm: the file is not folded`);
    await p.click('#w-go'); await p.locator('#pending').waitFor({ state: 'detached' });
    await p.waitForSelector('section.devices', { state: 'attached' });
    check(new RegExp(`iPhone: Pat's iPhone \\(made up\\) ${code}`).test(await text('section.devices ul')), `${width} listed: "${await text('section.devices ul')}"`);
    if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, `devices-${width}.png`), fullPage: true }); }
    // The same device again.
    await choose(await picture('again', k.json));
    await p.locator('#dev-status').filter({ hasText: /already/ }).waitFor({ state: 'attached' });
    check(await text('#dev-status') === 'This device is already on your list.', `${width} twice: "${await text('#dev-status')}"`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width}: page is ${sw} px wide`);
    await ctx.close();
  }
  await b.close(); fs.rmSync(tmp, { recursive: true, force: true });
  if (errors.length) { console.error('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS devices: not a key, mismatch, add with confirm, listed, twice refused, at 390 and 1440');
})().catch((e) => { console.error(e); process.exit(1); });
