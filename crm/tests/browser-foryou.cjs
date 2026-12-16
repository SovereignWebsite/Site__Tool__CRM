// Browser check of "For you": log in, seal a made-up decision to this browser's key with crm/tools/seal-decision.mjs
// (signed by the agent key in <folder>/.sign.pkcs8), see "1 decision for you" on Today, open it, pick and send. The
// answer lane is faked in the test (no real inbox is written to): the captured append is checked to be sealed.
//   node crm/tests/browser-foryou.cjs [folder with .sign.pkcs8]   (built site at :8765)   By crm.dev.a@AgentiCCells.dinis, 2026-11-24. Apache-2.0.
// Runs in CI with no folder (org-task0065, cl-1.crm.qa): the test makes a throwaway agent (the site's own generate(), in a
// new temporary folder), signs with it, and adds it to the trusted list for this page only (trusted.js is answered by
// the test). for/index.json is answered too, so the page sees this browser listed (QA-001). With a folder, it signs with
// <folder>/.sign.pkcs8 as crm.dev.a, as before. Exit 1 unless the decision shows, is answered, and the answer is sealed.
const { chromium } = require('playwright'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { execFileSync } = require('child_process');
const { waitFor } = require('./lib/go.cjs'); /* CSP-safe wait */
const T = 'http://localhost:8765/';
const S = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'crm-foryou-'));
const OWN = !process.argv[2];
// A throwaway agent: its public bundle and private signing key (PKCS8), in S only; deleted with S's temporary folder.
if (OWN) execFileSync('node', ['--input-type=module', '-e', `
  import { generate } from './crm/vendor/pki/v0.2.28/keys.js'; import { writeFileSync } from 'node:fs';
  const id = await generate('test agent (made up)');
  writeFileSync(${JSON.stringify(S)} + '/bundle.json', JSON.stringify(id.bundle));
  writeFileSync(${JSON.stringify(S)} + '/.sign.pkcs8', id.private.sign, { mode: 0o600 });`]);
const FROM = OWN ? path.join(S, 'bundle.json') : 'crm/team/keys/crm-dev-a-agenticcells.json';
fs.mkdirSync(path.join(S, 'shots'), { recursive: true });
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 } });
  if (OWN) { const agent = JSON.parse(fs.readFileSync(FROM, 'utf8'));
    await ctx.route('**/trusted.js', async (r) => { const res = await r.fetch(); const body = (await res.text()).replace('export const TRUSTED = [', 'export const TRUSTED = [' + JSON.stringify({ label: 'test agent (made up)', bundle: agent }) + ',');
      await r.fulfill({ response: res, body }); }); }
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text())); p.on('dialog', (d) => d.accept());
  await p.goto(T + '#/me'); await p.fill('#li-name', 'Test Person'); await p.click('#login button[type=submit]'); await p.waitForSelector('#mykey', { timeout: 60000 });
  const tmp = fs.mkdtempSync(path.join(S, 'fy-')); fs.writeFileSync(path.join(tmp, 'key.txt'), await p.inputValue('#mykey'));
  fs.writeFileSync(path.join(tmp, 'd.json'), JSON.stringify({ v: 1, id: 'test-pick', agent: 'test agent', asked_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), /* dates from now: a fixed date made the seal expire (14 Dec 2026), and the page rightly refused it as a replay */ title: 'Pick a colour and a shape (made up)', why: 'A test of the For you page.',
    options: ['colour a) Green', 'colour b) Blue', 'shape a) Round', 'shape b) Square'], recommendation: 'colour a, shape a', needed_by: new Date(Date.now() + 6 * 86400e3).toISOString().replace(/\.\d+Z$/, 'Z'), links: ['https://crm.tool.sovereignweb.site/'] }));
  console.log(execFileSync('node', ['crm/tools/seal-decision.mjs', '--to', path.join(tmp, 'key.txt'), '--decision', path.join(tmp, 'd.json'), '--sign-key', path.join(S, '.sign.pkcs8'), '--from-bundle', FROM, '--site', tmp], { encoding: 'utf8' }).trim().replace(tmp, '<tmp>'));
  const fp = (await p.textContent('main')).match(/sha256:[0-9a-f]{16}/)[0].replace(':', '-');
  const idx = fs.readFileSync(path.join(tmp, 'site/app/for', fp, 'index.json'), 'utf8');
  const recipient = JSON.parse(fs.readFileSync('crm/team/keys/crm-dev-a-agenticcells.json', 'utf8'));
  let appended = null;
  await p.route('**/for/' + fp + '/index.json', (r) => r.fulfill({ contentType: 'application/json', body: idx }));
  // Since QA-001 the page reads for/index.json first and fetches its own list only when it is listed there.
  await p.route('**/for/index.json', (r) => r.fulfill({ contentType: 'application/json', body: fs.readFileSync(path.join(tmp, 'site/app/for/index.json'), 'utf8') }));
  await p.route('**/send/inbox.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ agent: 'crm.dev.a', endpoint: 'https://dev.send.sgraph.ai', vault_id: 'testlane', append_token: 'test', recipient: { encrypt: recipient.bundle ? recipient.bundle.encrypt : recipient.encrypt } }) }));
  await p.route('https://dev.send.sgraph.ai/api/vault/append/write/testlane', (r) => { appended = r.request().postDataJSON(); r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
  await p.goto(T + '#/today'); await p.waitForSelector('#for-you-note:not([hidden])', { timeout: 30000 }); console.log('today:', (await p.textContent('#for-you-note')).trim());
  await p.click('#for-you-note a'); await p.waitForSelector('form.decide', { timeout: 30000 }); console.log('page:', await p.textContent('main h2'));
  await p.check('input[name="g-colour"][value="b"]'); await p.check('input[name="g-shape"][value="a"]');
  await p.click('form.decide button[type=submit]'); await waitFor(p, () => /Sent|Not sent/.test(document.querySelector('[data-decst]').textContent), null, { timeout: 30000 });
  const answerText = await p.textContent('[data-decst]'); console.log('answer:', answerText);
  if (!/^Sent/.test(answerText.trim())) errs.push('the answer was not sent: ' + answerText.trim().slice(0, 80));
  const sealedOk = appended && typeof appended.payload === 'string' && !/colour|shape|test-pick/.test(atob(appended.payload));
  console.log('appended and sealed (no plain text in it):', sealedOk);
  // T2-1 (crm.security, 03:30 UTC 16 Dec): a decision sealed long ago is refused as a possible replay and nothing is sent.
  // Its needed_by is 30 days back, so seal-decision's expiry (needed_by + 14 days) has passed.
  fs.writeFileSync(path.join(tmp, 'old.json'), JSON.stringify({ v: 1, id: 'test-old', agent: 'test agent', asked_at: new Date(Date.now() - 40 * 86400e3).toISOString().replace(/\.\d+Z$/, 'Z'), title: 'An old question (made up)', why: 'A test that an out-of-date seal is refused.',
    options: ['a) Yes', 'b) No'], recommendation: 'a', needed_by: new Date(Date.now() - 30 * 86400e3).toISOString().replace(/\.\d+Z$/, 'Z'), links: [] }));
  execFileSync('node', ['crm/tools/seal-decision.mjs', '--to', path.join(tmp, 'key.txt'), '--decision', path.join(tmp, 'old.json'), '--sign-key', path.join(S, '.sign.pkcs8'), '--from-bundle', FROM, '--site', tmp], { encoding: 'utf8' });
  const idx2 = fs.readFileSync(path.join(tmp, 'site/app/for', fp, 'index.json'), 'utf8');
  await p.unroute('**/for/' + fp + '/index.json'); await p.route('**/for/' + fp + '/index.json', (r) => r.fulfill({ contentType: 'application/json', body: idx2 }));
  appended = null;
  const replay = await p.evaluate(async () => { const ME = await import('./me.js'); const r = await ME.forYou(); return r.items.find((x) => x.id === 'test-old') || null; });
  console.log('old decision:', JSON.stringify(replay));
  if (!replay || !/may be a replay/.test(replay.error || '')) errs.push('an out-of-date sealed decision was not refused as a replay');
  await p.goto(T + '#/for'); await p.waitForSelector('main h1');
  if (await p.locator('form.decide[data-id="test-old"], [data-decide="test-old"]').count()) errs.push('the out-of-date decision can be answered');
  if (appended) errs.push('something was sent for the out-of-date decision');
  await p.screenshot({ path: path.join(S, 'shots', 'for-you.png') }); fs.rmSync(tmp, { recursive: true, force: true });
  console.log('errors:', errs); await b.close();
  if (OWN) fs.rmSync(S, { recursive: true, force: true });
  if (!sealedOk || errs.length) { console.log('FAILED', !sealedOk ? 'the answer was not appended sealed' : 'page errors'); process.exit(1); }
  console.log('browser-foryou: ok');
})().catch((e) => { console.log('FAILED', String(e.message).slice(0, 400)); process.exit(1); });
