// When the CRM site asks for the passkey (org-task0035, Dinis Cruz, 1 Dec 2026: "we can't ask for the passkey on all
// loads"): once per tab for reading, kept across reloads; afresh for sensitive steps unless checked in the last 5 minutes.
// The passkey prompt (navigator.credentials.get) is stubbed and counted. Needs the built site at http://localhost:8765/.
// Use: node crm/scripts/build-site.mjs && (serve crm/_build/site on :8765) && node crm/tests/browser-passkey.cjs
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
const { chromium } = require('playwright');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';

function stub() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  const n = Number(sessionStorage.getItem('test.prompts') || 0);
  window.__prompts = n;
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => { window.__prompts++; sessionStorage.setItem('test.prompts', String(window.__prompts)); return {}; }, create: async () => ({ rawId: new Uint8Array([1]) }) } });
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext();
  await ctx.addInitScript(stub);
  const fails = [];
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE + '#/me', { waitUntil: 'load' });
  const call = (fresh) => p.evaluate(async (f) => { const ME = await import('./me.js'); await ME.unlock(f ? { fresh: true } : undefined); return window.__prompts; }, fresh);
  let n = await call(false); if (n !== 1) fails.push(`first read: ${n} prompts, want 1`);
  n = await call(false); if (n !== 1) fails.push(`second read: ${n} prompts, want 1`);
  n = await call(true); if (n !== 1) fails.push(`sensitive step just after a check: ${n} prompts, want 1`);
  await p.reload({ waitUntil: 'load' });
  n = await call(false); if (n !== 1) fails.push(`read after a reload: ${n} prompts, want 1 (no new prompt)`);
  n = await call(true); if (n !== 2) fails.push(`sensitive step after a reload (no recent check): ${n} prompts, want 2`);
  n = await call(true); if (n !== 2) fails.push(`sensitive step right after: ${n} prompts, want 2`);
  const p2 = await ctx.newPage();
  await p2.goto(BASE + '#/me', { waitUntil: 'load' });
  const n2 = await p2.evaluate(async () => { const ME = await import('./me.js'); await ME.unlock(); return window.__prompts; });
  if (n2 !== 1) fails.push(`a new tab: ${n2} prompts in that tab, want 1`);
  if (errs.length) fails.push('page errors: ' + errs.join(' | '));
  await b.close();
  console.log(fails.length ? 'FAILED\n' + fails.join('\n') : 'OK: one prompt per tab for reading, kept across reloads; sensitive steps ask afresh');
  process.exit(fails.length ? 1 : 0);
})();
