// Browser check of a vault's "who can open it" in me.js (org-task0088; cl-1.crm.design's shape, cl-1.crm.ontologist's
// owner_fp, access and crm.holders/1, patch AR). A browser A makes a vault (newVaultFiles with owner_fp) and shares it
// with B (sealVaultFor with the open vault v):
// - ownsVault reads owner_fp: A is 'owner', B is not, and a vault A only made here but naming another owner_fp is not A's;
// - access 'people' (the default): nothing says what B is, so it throws with ask and seals nothing (no passkey asked);
//   the maker says person: sealed, and holders is a crm.holders/1 file that checks (kind person, the name given, by A);
//   the maker says agent, or the register says agent while the maker says person: refused, nothing sealed;
// - access 'people-and-agents': an agent is sealed and listed as an agent;
// - without v: refused before any passkey prompt, nothing sealed.
// Keys are made up, built from parts; the vault service is never called.
//   node crm/tests/browser-share-holders.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 2 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
(async () => {
  const b = await chromium.launch();
  const browser = async (name) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
    let prompts = 0; await ctx.exposeFunction('__prompted', () => { prompts++; });
    await ctx.addInitScript(() => { try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
      Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => { await window.__prompted(); return {}; }, create: async () => ({ rawId: new Uint8Array([1]) }) } }); });
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(`${name}: page error ${e.message}`));
    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name'); await p.fill('#li-name', name); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    return { p, prompts: () => prompts };
  };
  const A = await browser('Pat Maker'), B = await browser('Sam Member');
  const bQr = await B.p.evaluate(async () => { const P = await import('./pki.js'); return P.publicQrText(await P.existingIdentity()); });
  const bFp = await B.p.evaluate(async () => (await (await import('./pki.js')).existingIdentity()).bundle.signing_fingerprint);
  const aFp = await A.p.evaluate(async () => (await (await import('./pki.js')).existingIdentity()).bundle.signing_fingerprint);
  // A's vault, made here, naming A as owner_fp
  const mk = (who, access) => ({ owner: 'Pat Maker', at: '2026-12-02T12:00:00Z', name: 'Web Summit follow-ups', owner_fp: who, ...(access ? { access } : {}) });
  await A.p.evaluate(async () => (await import('./me.js')).addVault(['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':wsfu0001', 'Web Summit follow-ups', 'personal', { created: true }));
  const owns = async (X, files) => X.p.evaluate(async (f) => { const M = await import('./crm.mjs'); const v = M.readVault(Object.fromEntries(M.newVaultFiles(f).map((x) => [x.path, x.text]))); return (await import('./me.js')).ownsVault(v.manifest, 'wsfu0001'); }, files);
  check(await owns(A, mk(aFp)) === 'owner', 'A is not read as owner by owner_fp');
  check(await owns(B, mk(aFp)) === null, 'B is read as owner');
  check(await owns(A, mk('sha256:0000000000000000')) === null, 'a vault naming another owner_fp is read as A\'s because A made it here');
  // seal with v
  const seal = (opts, files) => A.p.evaluate(async ({ q, opts, files }) => {
    const M = await import('./crm.mjs'), ME = await import('./me.js');
    const v = M.readVault(Object.fromEntries(M.newVaultFiles(files).map((x) => [x.path, x.text])));
    try { const r = await ME.sealVaultFor(q, 'wsfu0001', 'Web Summit follow-ups', { v, ...opts }); return { ok: !!r.qrText, kind: r.kind, holders: r.holders?.[0]?.record || null, path: r.holders?.[0]?.path, problems: r.holders ? M.checkHolders(v, r.holders[0].record) : null }; }
    catch (e) { return { error: e.message, ask: e.ask === true }; }
  }, { q: bQr, opts, files });
  const p0 = A.prompts();
  const asked = await seal({}, mk(aFp));
  check(asked.ask === true && /person or an agent/.test(asked.error || '') && !asked.ok, `nothing says what B is: ${JSON.stringify(asked)}`);
  check(A.prompts() === p0, 'asking the maker asked the passkey first');
  const person = await seal({ maker: 'person', holderName: 'Sam Member' }, mk(aFp));
  const h = person.holders?.holders?.[0];
  check(person.ok && person.kind === 'person' && person.path === 'crm/holders.json' && person.problems?.length === 0 && h?.fp === bFp && h?.kind === 'person' && h?.name === 'Sam Member' && h?.added_by_fp === aFp, `maker says person: ${JSON.stringify(person).slice(0, 300)}`);
  const agent = await seal({ maker: 'agent' }, mk(aFp));
  check(/for people only/.test(agent.error || '') && !agent.ok, `people only, maker says agent: ${JSON.stringify(agent)}`);
  const reg = [{ fp: bFp, statements: [{ type: 'identity', body: { kind: 'agent' } }] }];
  const regAgent = await seal({ maker: 'person', register: reg }, mk(aFp));
  check(/for people only/.test(regAgent.error || '') && /register/.test(regAgent.error || ''), `register says agent, maker says person: ${JSON.stringify(regAgent)}`);
  const both = await seal({ maker: 'agent', holderName: 'an <b>agent' }, mk(aFp, 'people-and-agents'));
  check(both.ok && both.kind === 'agent' && both.holders?.holders?.[0]?.kind === 'agent' && both.holders.holders[0].name === 'an agent' && both.problems?.length === 0, `people and agents, an agent: ${JSON.stringify(both).slice(0, 300)}`);
  // without v: refused, nothing sealed (no path may skip the "no agents" check)
  const p1 = A.prompts();
  const plain = await A.p.evaluate(async (q) => { try { const r = await (await import('./me.js')).sealVaultFor(q, 'wsfu0001', 'Web Summit follow-ups'); return { ok: !!r.qrText }; } catch (e) { return { error: e.message }; } }, bQr);
  check(/open the vault first/.test(plain.error || '') && !plain.ok && A.prompts() === p1, `without v: ${JSON.stringify(plain)}`);
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: share holders: owner by owner_fp, people-only asks then seals a person and lists them, refuses an agent (maker or register), people-and-agents lists an agent, without v refused');
  process.exit(errors.length ? 1 : 0);
})();
