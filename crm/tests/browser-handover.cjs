// Browser check of the two-halves You page: log in (the QR copied by itself), seal a TEST vault key to it as a QR
// picture (crm/tools/seal-for.mjs --qr), drop the picture, and open the vault; the chip then names it.
//   node crm/tests/browser-handover.cjs <folder with .testcrm-vault and .sign.pkcs8>   (built site at :8765)   By crm.dev.a@AgentiCCells.dinis, 2026-11-24. Apache-2.0.
// Runs: LOCAL ONLY, not in CI (org-task0065, cl-1.crm.qa). Needs <folder>/.testcrm-vault and <folder>/.sign.pkcs8 (an agent key on the trusted list), and network to dev.send.sgraph.ai to open the vault.
// Without them it prints NOT RUN and what is missing, and exits 2 (not 0: a skipped check is not a pass).
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process'); const S = process.argv[2];
const { go } = require('./lib/go.cjs'); // waits for the page asked for, not the previous page's heading
{ const miss = []; const need = (ok, what) => (ok || miss.push(what), true); need(S && fs.existsSync(S + '/.testcrm-vault'), '<folder>/.testcrm-vault') && need(S && fs.existsSync(S + '/.sign.pkcs8'), '<folder>/.sign.pkcs8 (a key on the trusted list)') && need(process.env.HTTPS_PROXY, 'HTTPS_PROXY set (network to dev.send.sgraph.ai)'); if (miss.length) { console.log('NOT RUN (local only): needs ' + miss.join('; ')); process.exit(2); } }
(async () => {
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2 }); await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:8765' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text())); p.on('dialog', (d) => d.accept());
  const T = 'http://localhost:8765/';
  await go(p, T); console.log('first page:', await p.textContent('h1'), '| chip:', await p.textContent('#mode'));
  await p.goto(T + '#/me'); await p.fill('#li-name', 'Test Person'); await p.click('#login button[type=submit]'); await p.waitForSelector('#drop', { timeout: 60000 });
  await p.waitForTimeout(800); console.log('auto copy:', await p.textContent('#copy-status'));
  await p.screenshot({ path: S + '/shots/16-you-two-halves.png' });
  const keyText = await p.inputValue('#mykey'); fs.writeFileSync(S + '/.tp-key.txt', keyText);
  const sealed = execFileSync('node', ['crm/tools/seal-for.mjs', '--to', S + '/.tp-key.txt', '--vault-key-file', S + '/.testcrm-vault', '--sign-key', S + '/.sign.pkcs8', '--from-bundle', 'crm/team/keys/crm-dev-a-agenticcells.json', '--for', 'Test Person', '--vault-name', 'Test CRM', '--qr', S + '/.sealed-qr.png'], { encoding: 'utf8' }).trim();
  await p.setInputFiles('#qrfile', S + '/.sealed-qr.png');
  await p.waitForFunction(() => /From|Not opened/.test(document.querySelector('#rc-status').textContent), null, { timeout: 120000 });
  console.log('from picture:', (await p.textContent('#rc-status')).slice(0, 90));
  await p.waitForSelector('[data-openv]', { timeout: 10000 }); console.log('vaults:', (await p.textContent('#main ul.list')).replace(/\s+/g, ' ').trim());
  await p.click('[data-openv]'); await p.waitForFunction(() => /Vault: (?!Demo)/.test(document.querySelector('#mode').textContent), null, { timeout: 120000 });
  console.log('chip after open:', await p.textContent('#mode'), '| page:', await p.textContent('h1'));
  console.log('errors:', errs); await b.close();
})().catch((e) => { console.log('FAILED', String(e.message).slice(0, 300)); process.exit(1); });
