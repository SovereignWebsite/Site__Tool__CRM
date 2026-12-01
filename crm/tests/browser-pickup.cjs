// Browser check of the hand-over pickup at for/<fp>/ (org-task0063, the self-serve join; cl-1.crm.onboarding's spec). The
// site's for/ files are served by the test: this browser is listed, and its for/<fp>/index.json holds a hand-over item
// { id, kind: 'handover', sealed }. You shows "Your vault is ready" with one Open button, found without opening anything
// (no passkey prompt until the press); the decisions list ("For you") ignores the item. The test's hand-over is sealed by a
// key the page does not trust, so Open refuses it plainly, the item is not marked opened, and the button can be pressed
// again. An item marked opened is not offered again. Not listed: nothing shown.
//   node crm/tests/browser-pickup.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { textIs } = require('./lib/go.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
function fakeWebAuthn() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => { await window.__prompted(); return {}; }, create: async () => ({ rawId: new Uint8Array([1]) }) } });
}
(async () => {
  const b = await chromium.launch();
  const login = async (ctx) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push('page error ' + e.message)); await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name'); await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 }); return p; };
  const ctxA = await b.newContext({ viewport: { width: 390, height: 800 } });
  let prompts = 0; await ctxA.exposeFunction('__prompted', () => { prompts++; }); await ctxA.addInitScript(fakeWebAuthn);
  const A = await login(ctxA);
  const aBundle = await A.evaluate(async () => (await (await import('./pki.js')).existingIdentity()).bundle);
  const fp = aBundle.signing_fingerprint.replace(':', '-');
  // a second browser seals a made-up hand-over to A, unsigned (so: not a trusted sender)
  const ctxB = await b.newContext(); const B = await ctxB.newPage(); await B.goto(BASE + '#/today');
  const sealed = await B.evaluate(async (to) => {
    const K = await import('./vendor/pki/v0.2.28/keys.js'), M = await import('./vendor/pki/v0.2.28/message.js');
    const msg = await M.compose({ to, text: 'made up: ' + ['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':team0001' });
    const enc = await K.seal(to, JSON.stringify(msg));
    return M.qrSealed({ to: to.signing_fingerprint, code: M.codeOf(enc, to.signing_fingerprint) });
  }, aBundle);
  let listed = true, itemName = 'CRM team';
  await ctxA.route(/\/for\/index\.json/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ schema: 'crm.for-you.index/1', fingerprints: listed ? [fp] : [] }) }));
  await ctxA.route(new RegExp(`/for/${fp}/index\\.json`), (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [{ id: 'case-0a1b2c', kind: 'handover', sealed, ...(itemName ? { name: itemName } : {}) }] }) }));
  const p0 = prompts;
  await A.goto(BASE + '#/today'); await A.goto(BASE + '#/me'); await A.waitForSelector('#pickup:not([hidden])', { timeout: 10000 }).catch(() => {});
  const text = async (sel) => ((await A.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  check(/^Your vault is ready/.test(await text('#pickup')) && !!(await A.$('#pickup-open')), `pickup: "${await text('#pickup')}"`);
  check(prompts === p0, `finding the hand-over asked the passkey ${prompts - p0} times`);
  // the optional display name (crm.for-you/1, patch AJ): a plain label comes through; markup or an address is dropped
  const hw = async () => A.evaluate(async () => (await (await import('./me.js')).handoverWaiting()));
  check((await hw())?.name === 'CRM team', `handoverWaiting name: ${JSON.stringify((await hw())?.name)}`);
  for (const bad of ['<b>x</b>', 'someone@example.org', 'https://x.example', 'x'.repeat(61)]) { itemName = bad; check(!('name' in ((await hw()) || {})), `handoverWaiting kept the name "${bad}"`); }
  itemName = 'CRM team';
  const fy = await A.evaluate(async () => (await (await import('./me.js')).forYou()).items);
  check(Array.isArray(fy) && fy.length === 0, `For you should skip the hand-over: ${JSON.stringify(fy)}`);
  await A.click('#pickup-open');
  await textIs(A, '#rc-status', /^Not opened: /, { timeout: 15000 });
  check(/^Not opened: .*does not know/.test(await text('#rc-status')), `untrusted hand-over: "${await text('#rc-status')}"`);
  check(await A.evaluate(() => localStorage.getItem('crm.picked')) === null, 'a refused hand-over was marked opened');
  check(await A.$eval('#pickup-open', (x) => !x.disabled).catch(() => false), 'Open stays disabled after a refusal');
  // marked opened: not offered again; not listed: nothing
  await A.evaluate(async () => (await import('./me.js')).markPicked('case-0a1b2c'));
  await A.goto(BASE + '#/today'); await A.goto(BASE + '#/me'); await A.waitForSelector('#logout'); await A.waitForTimeout(800);
  check(await A.$eval('#pickup', (x) => x.hidden), 'an opened hand-over is offered again');
  await A.evaluate(() => localStorage.removeItem('crm.picked')); listed = false;
  await A.goto(BASE + '#/today'); await A.goto(BASE + '#/me'); await A.waitForSelector('#logout'); await A.waitForTimeout(800);
  check(await A.$eval('#pickup', (x) => x.hidden), 'not listed, yet a hand-over is offered');
  const sw = await A.evaluate(() => document.documentElement.scrollWidth); check(sw <= 390, `page is ${sw} px wide`);
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: pickup: a waiting hand-over offers Open with no prompt, For you skips it, an untrusted one is refused and not marked, an opened one is not offered again');
  process.exit(errors.length ? 1 : 0);
})();
