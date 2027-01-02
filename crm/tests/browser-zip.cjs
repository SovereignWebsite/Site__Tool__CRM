// Browser check of several vaults at once on the You page: two TEST vault keys sealed as QR pictures, put in one zip and
// chosen together; then the Paste QR code button with a QR picture on the clipboard.
//   node crm/tests/browser-zip.cjs <folder with .testcrm-vault, .crm-vault and .sign.pkcs8>   (built site at :8765)
// By crm.dev.a@AgentiCCells.dinis, 2026-11-25. Apache-2.0.
const { chromium } = require('playwright'); const { waitFor } = require('./lib/go.cjs'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
if (!process.argv[2] || !require('fs').existsSync(process.argv[2])) { console.log('NOT RUN (local only): needs a folder with test vault keys'); process.exit(2); }
const S = process.argv[2], T = 'http://localhost:8765/', TMP = fs.mkdtempSync(path.join(S, 'zip-'));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:8765' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text())); p.on('dialog', (d) => d.accept());
  await p.goto(T + '#/me'); await p.fill('#li-name', 'Test Person'); await p.click('#login button[type=submit]'); await p.waitForSelector('#drop', { timeout: 60000 });
  fs.writeFileSync(path.join(TMP, 'key.txt'), await p.inputValue('#mykey'));
  const seal = (vault, name, png) => execFileSync('node', ['crm/tools/seal-for.mjs', '--to', path.join(TMP, 'key.txt'), '--vault-key-file', path.join(S, vault), '--sign-key', path.join(S, '.sign.pkcs8'), '--from-bundle', 'crm/team/keys/crm-dev-a-agenticcells.json', '--for', 'Test Person', '--vault-name', name, '--qr', path.join(TMP, png)], { cwd: path.join(__dirname, '../..') });
  seal('.testcrm-vault', 'Test CRM', 'one.png'); seal('.crm-vault', 'Demo CRM', 'two.png');
  execFileSync('python3', ['-c', 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_DEFLATED)\nfor f in sys.argv[2:]: z.write(f, "codes/"+f.split("/")[-1])\nz.close()', path.join(TMP, 'codes.zip'), path.join(TMP, 'one.png'), path.join(TMP, 'two.png')]);
  await p.setInputFiles('#qrfile', path.join(TMP, 'codes.zip'));
  await p.waitForSelector('section.added', { timeout: 180000 }).catch(() => {});
  console.log('zip:', ((await p.textContent('section.added').catch(() => '')) || (await p.textContent('#rc-status'))).replace(/\s+/g, ' ').trim().slice(0, 200));
  console.log('vaults listed:', (await p.$$('[data-forgetv]')).length);
  // The Paste button: put the first QR picture on the clipboard, then click.
  const png = fs.readFileSync(path.join(TMP, 'one.png')).toString('base64');
  await p.evaluate(async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Blob([u], { type: 'image/png' }) })]); }, png);
  await p.click('details.add summary'); await p.click('#pasteqr'); await waitFor(p, () => document.querySelector('section.added') && /Test CRM added/.test(document.querySelector('section.added h2').textContent), undefined, { timeout: 120000 }).catch(() => {});
  console.log('paste:', ((await p.textContent('section.added h2').catch(() => '')) || (await p.textContent('#rc-status'))).trim());
  // A picture pasted into the text box (press and hold, Paste on an iPad) goes through as a picture.
  await p.click('details.add summary').catch(() => {}); await p.evaluate(async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const dt = new DataTransfer(); dt.items.add(new File([u], 'image.png', { type: 'image/png' })); const ta = document.querySelector('#rc-text'); ta.focus();
    ta.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); document.querySelector('section.added')?.remove(); }, fs.readFileSync(path.join(TMP, 'two.png')).toString('base64'));
  await p.waitForSelector('section.added', { timeout: 120000 }).catch(() => {});
  console.log('paste in the box:', ((await p.textContent('section.added h2').catch(() => '')) || (await p.textContent('#rc-status'))).trim());
  // A zip inside a zip is refused (security.b review 036, M2).
  execFileSync('python3', ['-c', 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1],"w")\nz.write(sys.argv[2],"inner.zip")\nz.close()', path.join(TMP, 'nested.zip'), path.join(TMP, 'codes.zip')]);
  await p.setInputFiles('#qrfile', path.join(TMP, 'nested.zip')); await waitFor(p, () => /Not opened/.test(document.querySelector('#rc-status')?.textContent || ''), undefined, { timeout: 30000 }).catch(() => {});
  console.log('nested:', (await p.textContent('#rc-status')).trim());
  await p.screenshot({ path: path.join(S, 'shots', 'you-zip.png') }).catch(() => {});
  console.log('errors:', errs); await b.close(); fs.rmSync(TMP, { recursive: true, force: true });
})().catch((e) => { console.log('FAILED', String(e.message).slice(0, 300)); fs.rmSync(TMP, { recursive: true, force: true }); process.exit(1); });
