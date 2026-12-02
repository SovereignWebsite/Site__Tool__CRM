// The passkey escape valve (Dinis Cruz, 2 Dec 2026, about 11:05 UTC: "shove the escape valve so that it doesn't get stuck
// in that loop"; case-906d6e, Windows and Chrome). WebAuthn is faked so that every passkey prompt fails, as when Windows
// Hello cannot find the stored credential. Cases: declining the offer keeps the passkey and the unlock fails; accepting it
// forgets only the passkey (the browser key stays) and later unlocks ask nothing; on Windows, Log in makes no passkey; on
// another system it still does. Needs the built site at http://localhost:8765/.
// Use: node crm/scripts/build-site.mjs && (serve crm/_build/site on :8765) && node crm/tests/browser-passkey-escape.cjs
// By cl-1.conductor.crm@SovereignWebsite.dinis, 2026-12-02. Apache-2.0.
const { chromium } = require('playwright');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';

function fakeWebAuthn() {
  window.__gets = 0; window.__creates = 0;
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: {
    get: async () => { window.__gets++; const e = new Error('The operation either timed out or was not allowed.'); e.name = 'NotAllowedError'; throw e; },
    create: async () => { window.__creates++; return { rawId: new Uint8Array([7, 7]) }; },
  } });
  window.PublicKeyCredential = window.PublicKeyCredential || function () {};
  window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async () => true;
}

async function page(b, ua) {
  const ctx = await b.newContext(ua ? { userAgent: ua } : {});
  await ctx.addInitScript(fakeWebAuthn);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE + '#/me', { waitUntil: 'load' });
  await p.locator('h1').first().waitFor();
  return { ctx, p, errs };
}
const me = (p, fn, arg) => p.evaluate(async ([f, a]) => { const ME = await import('./me.js'); try { return { ok: await ME[f](a) }; } catch (e) { return { err: e.name || e.message }; } }, [fn, arg]);
const get = (p, k) => p.evaluate((key) => localStorage.getItem(key), k);

(async () => {
  const b = await chromium.launch();
  const fails = [];
  const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

  // 1. A stored passkey this device cannot find; the person declines the offer: the unlock fails and the passkey stays.
  {
    const { ctx, p, errs } = await page(b, WIN);
    await p.evaluate(() => localStorage.setItem('crm.passkey', 'AAAA'));
    let offered = '';
    p.once('dialog', (d) => { offered = d.message(); d.dismiss(); });
    const r = await me(p, 'unlock', { step: true });
    if (!r.err) fails.push('declined: the unlock went through');
    if (!/can't find your passkey/.test(offered)) fails.push(`declined: no escape offered (dialog: ${JSON.stringify(offered)})`);
    if ((await get(p, 'crm.passkey')) !== 'AAAA') fails.push('declined: the passkey was forgotten');

    // 2. The same, and the person accepts: only the passkey is forgotten; no more prompts afterwards.
    p.once('dialog', (d) => d.accept());
    const r2 = await me(p, 'unlock', { step: true });
    if (!r2.ok) fails.push(`accepted: the unlock failed (${r2.err})`);
    if ((await get(p, 'crm.passkey')) !== null) fails.push('accepted: the passkey is still stored');
    const before = await p.evaluate(() => window.__gets);
    const r3 = await me(p, 'unlock', { step: true });
    const after = await p.evaluate(() => window.__gets);
    if (!r3.ok || after !== before) fails.push('after the escape: a later unlock still prompted');
    if (errs.length) fails.push('page errors: ' + errs.join('; '));
    await ctx.close();
  }

  // 3. Log in on Windows makes no passkey; on another system it still does.
  for (const [label, ua, want] of [['Windows', WIN, 0], ['macOS', MAC, 1]]) {
    const { ctx, p } = await page(b, ua);
    await p.evaluate(() => localStorage.removeItem('crm.passkey'));
    const r = await me(p, 'logIn', 'Test Person');
    const creates = await p.evaluate(() => window.__creates);
    if (r.err) fails.push(`${label}: Log in failed (${r.err})`);
    if (creates !== want) fails.push(`${label}: Log in made ${creates} passkey(s), want ${want}`);
    await ctx.close();
  }

  await b.close();
  if (fails.length) { console.log('FAIL\n' + fails.join('\n')); process.exit(1); }
  console.log('PASS: browser-passkey-escape (decline keeps the passkey, accept forgets only it, no passkey made at Log in on Windows)');
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
