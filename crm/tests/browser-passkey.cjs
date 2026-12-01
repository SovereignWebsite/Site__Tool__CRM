// When the CRM site asks for the passkey (org-task0035, Dinis Cruz, 1 Dec 2026: "we can't ask for the passkey on all
// loads"; cl-1.crm.ontologist's spec 2026-12-01-org-task0035-passkey-once-per-session.md). Demo only: WebAuthn is faked and
// every prompt, in any tab, is counted. Cases: no prompt by itself on load; one prompt across two reloads; none in a second
// tab within the session; a step always prompts; after lock (log out) the next open prompts, in every tab; no passkey, no
// prompts; two calls at once share one prompt. Needs the built site at http://localhost:8765/.
// Use: node crm/scripts/build-site.mjs && (serve crm/_build/site on :8765) && node crm/tests/browser-passkey.cjs
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
const { chromium } = require('playwright');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';

function fakeWebAuthn() {
  try { if (!localStorage.getItem('test.nopasskey')) localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: {
    get: async () => { await window.__prompted(); await new Promise((r) => setTimeout(r, 30)); return {}; },
    create: async () => ({ rawId: new Uint8Array([1]) }),
  } });
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext();
  let prompts = 0;
  await ctx.exposeFunction('__prompted', () => { prompts++; });
  await ctx.addInitScript(fakeWebAuthn);
  const fails = [], errs = [];
  const want = (label, n) => { if (prompts !== n) fails.push(`${label}: ${prompts} prompts in all, want ${n}`); };
  const open = async () => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '#/me', { waitUntil: 'load' }); await p.waitForTimeout(400); return p; };
  const me = (p, fn, arg) => p.evaluate(async ([f, a]) => { const ME = await import('./me.js'); return ME[f](a); }, [fn, arg]);

  const a = await open();
  want('page load alone', 0);
  await me(a, 'unlock'); want('first unlock', 1);
  await me(a, 'vaultKey', 'nope').catch(() => {}); want('a session-level read after unlock', 1);
  for (let i = 1; i <= 2; i++) { await a.reload({ waitUntil: 'load' }); await me(a, 'unlock'); want(`after reload ${i}`, 1); }
  const t2 = await open();
  if (!(await me(t2, 'unlockedSession'))) fails.push('a second tab did not learn the session from the first');
  await me(t2, 'unlock'); want('a second tab within the session', 1);
  await me(a, 'unlock', { step: true }); want('a step', 2);
  await me(a, 'unlock', { step: true }); want('the same step again', 3);
  await Promise.all([me(a, 'unlock', { step: true }), me(a, 'unlock', { step: true })]); want('two steps at once share one prompt', 4);
  await me(a, 'lock'); await t2.waitForTimeout(100);
  if (await me(t2, 'isUnlocked')) fails.push('after lock, the other tab is still unlocked');
  await me(t2, 'unlock'); want('the next open after lock', 5);
  // no passkey on this device
  const n0 = prompts;
  await a.evaluate(() => { localStorage.removeItem('crm.passkey'); localStorage.setItem('test.nopasskey', '1'); sessionStorage.clear(); });
  await a.reload({ waitUntil: 'load' });
  await me(a, 'unlock'); await me(a, 'unlock', { step: true });
  if (!(await me(a, 'isUnlocked'))) fails.push('with no passkey, the session should count as unlocked');
  if (prompts !== n0) fails.push(`with no passkey: ${prompts - n0} prompts, want 0`);
  if (errs.length) fails.push('page errors: ' + errs.join(' | '));
  await b.close();
  console.log(fails.length ? 'FAILED\n' + fails.join('\n') : 'OK: once per browser session across reloads and tabs, steps every time, lock everywhere, nothing without a passkey');
  process.exit(fails.length ? 1 : 0);
})();
