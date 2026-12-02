// Browser check of sharing a vault made here from #/create's Share it (org-task0088; cl-1.crm.vault-app's rule, asked by
// cl-1.conductor.crm): create.mjs shareOne, as the page calls it, with the real ME.sealVaultFor and the open vault v.
// A people-only vault (newVaultFiles' default access, owner_fp A): nothing says what B's key is, so the maker is asked;
// the maker says agent: refused, nothing sealed; the maker says person: sealed, and the holders file lists B as a person.
// No open vault: refused before anything is sealed. Keys are made up, built from parts; the vault service is never called.
//   node crm/tests/browser-share-maker.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.admin-dev, 2 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
(async () => {
  const b = await chromium.launch();
  const browser = async (name) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
      Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } }); });
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(`${name}: page error ${e.message}`));
    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name'); await p.fill('#li-name', name); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    return p;
  };
  const A = await browser('Pat Maker'), B = await browser('Sam Member');
  const bQr = await B.evaluate(async () => { const P = await import('./pki.js'); return P.publicQrText(await P.existingIdentity()); });
  const bFp = await B.evaluate(async () => (await (await import('./pki.js')).existingIdentity()).bundle.signing_fingerprint);
  const aFp = await A.evaluate(async () => (await (await import('./pki.js')).existingIdentity()).bundle.signing_fingerprint);
  await A.evaluate(async () => (await import('./me.js')).addVault(['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':wsfu0001', 'Web Summit follow-ups (made up)', 'crm', { created: true }));
  const share = (answer, { noV = false } = {}) => A.evaluate(async ({ q, aFp, answer, noV }) => {
    const M = await import('./crm.mjs'), ME = await import('./me.js'), CV = await import('./create.mjs');
    const v = noV ? null : M.readVault(Object.fromEntries(CV.peopleOnly(M.newVaultFiles({ owner: 'Pat Maker', at: '2026-12-02T12:00:00Z', name: 'Web Summit follow-ups (made up)', owner_fp: aFp, access: 'people' })).map((x) => [x.path, x.text])));
    let asked = 0;
    try {
      const r = await CV.shareOne({ seal: ME.sealVaultFor, code: q, vaultId: 'wsfu0001', name: 'Web Summit follow-ups (made up)', v, label: 'Sam Member', askKind: async () => { asked++; return answer; } });
      return { ok: !!r.qrText, kind: r.kind, path: r.holders?.[0]?.path, holder: r.holders?.[0]?.record?.holders?.find((h) => h.fp === r.to) || null, asked };
    } catch (e) { return { error: e.message, asked }; }
  }, { q: bQr, aFp, answer, noV });
  const agent = await share('agent');
  check(agent.asked === 1 && /for people only/.test(agent.error || '') && !agent.ok, `maker says agent: ${JSON.stringify(agent)}`);
  const none = await share(null);
  check(none.asked === 1 && /say whether they are a person or an agent/.test(none.error || '') && !none.ok, `no answer: ${JSON.stringify(none)}`);
  const person = await share('person');
  check(person.ok && person.kind === 'person' && person.path === 'crm/holders.json' && person.holder?.fp === bFp && person.holder?.kind === 'person' && person.holder?.name === 'Sam Member', `maker says person: ${JSON.stringify(person)}`);
  const noV = await share('person', { noV: true });
  check(/open the vault first/.test(noV.error || '') && noV.asked === 0, `no open vault: ${JSON.stringify(noV)}`);
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-share-maker (people-only: agent refused, no answer refused, person sealed and listed; no open vault refused)');
})().catch((e) => { console.error(e); process.exit(2); });
