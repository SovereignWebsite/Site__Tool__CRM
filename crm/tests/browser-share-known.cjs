// Browser check of Share it after Dinis's use (about 15:35 UTC 2 Dec 2026, on v0.1.244: a new vault's step 2 said
// "Nobody yet" while his browser knew Angelo's key in the CRM team vault; the breadcrumb read "Make a vault > You > Make a
// vault > Make a vault"; the header still named the previous vault). cl-1.crm.design's spec, 15:45 UTC:
// - step 2 offers every key this browser knows: from vaults it has opened (kept as known-keys, as the app does when a
//   vault opens) and the public team page (/team/keys.json), each with where it is known from and the start of its
//   fingerprint; nobody ticked; for a people-only vault no agent at all, and one line saying so;
// - the breadcrumb is "You > Make a vault", then "You > <vault name> > Share it";
// - the header names the vault the screen is about, or no vault on #/create.
// Made-up people and keys (each made in its own browser); the vault service is never called.
//   node crm/tests/browser-share-known.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.admin-dev, 2 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
(async () => {
  const b = await chromium.launch();
  const browser = async (name, width = 390) => {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
      Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } }); });
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => errors.push(`${name}: page error ${e.message}`));
    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name'); await p.fill('#li-name', name); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    return { p, ctx };
  };
  const keyOf = async (p) => p.evaluate(async () => { const P = await import('./pki.js'), id = await P.existingIdentity(); return { fp: id.bundle.signing_fingerprint, code: JSON.parse(P.publicQrText(id)).code }; });
  // Three other browsers: Angelo (a person in the CRM team vault), a person and an agent on the team page.
  const others = [];
  for (const n of ['Angelo Example', 'Tea Person', 'Bot Agent']) { const o = await browser(n); others.push(await keyOf(o.p)); await o.ctx.close(); }
  const [angelo, teaP, bot] = others;
  for (const width of [390, 1440]) {
    const { p, ctx } = await browser('Pat Maker', width);
    const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    const crumbs = async () => (await p.$$eval('#trail li', (ls) => ls.map((l) => l.textContent.trim()))).join(' > ');
    await ctx.route('**/team/keys.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ schema: 'crm.team-keys/1', keys: [
      { id: 'tea', name: 'Tea Person', kind: 'person', ...teaP }, { id: 'cl-9.bot', name: 'cl-9.bot', kind: 'agent', ...bot }, { id: 'angelo', name: 'Angelo E.', kind: 'person', ...angelo }] }) }));
    // What the app keeps once the CRM team vault has been opened here (rememberKeys: CV.keysOfVault, merged, kept locked).
    await p.evaluate(async ({ angelo }) => {
      const P = await import('./pki.js'), CV = await import('./create.mjs');
      const v = { people: [{ id: 'p1', name: 'Angelo Example', type: 'person' }], keys: [{ person: 'p1', ...angelo }] };
      await P.keep(await P.existingIdentity(), 'known-keys', JSON.stringify(CV.mergeKnown(CV.keysOfVault(v, 'CRM team'))));
      await (await import('./me.js')).addVault(['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':wsfu0001', 'Web Summit follow-ups (made up)', 'crm', { created: true });
      // Making a vault keeps the maker's access token (#/create); without one Share it is read-only (cl-8.crm.vault-share).
      await P.keep(await P.existingIdentity(), 'token:sg-send', 'made-up-token');
    }, { angelo });
    // #/create: "You > Make a vault"; no vault in the header (the demo vault is open).
    await p.goto(BASE + '#/today'); await p.waitForSelector('#vaulthead .vh-name');
    await p.goto(BASE + '#/create'); await p.locator('h1', { hasText: 'Name your vault' }).waitFor();
    check(await crumbs() === 'You > Make a vault', `${width} #/create: breadcrumb "${await crumbs()}"`);
    check(!(await p.isVisible('#vaulthead')), `${width} #/create: the header names a vault: "${await text('#vaulthead')}"`);
    // Step 2: every known person, unticked, with where from; no agent; the line; the vault's own name in the header.
    await p.goto(BASE + '#/create?share=wsfu0001'); await p.locator('h1', { hasText: 'Share it' }).waitFor();
    await p.locator('.cv-row').first().waitFor();
    const rows = await p.$$eval('.cv-row', (rs) => rs.map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
    check(rows.length === 2, `${width} step 2: ${rows.length} rows: ${JSON.stringify(rows)}`);
    check(rows.some((r) => r.startsWith('Angelo Example Person · in CRM team, on the team page · ' + angelo.fp.slice(7, 15))), `${width} step 2: Angelo not offered with where from: ${JSON.stringify(rows)}`);
    check(rows.some((r) => r.startsWith('Tea Person Person · on the team page · ')), `${width} step 2: the team page's person not offered`);
    check(!rows.some((r) => /Bot|cl-9/.test(r)), `${width} step 2: an agent is offered for a people-only vault`);
    check(/Agents can't be added to a people-only vault\./.test(await text('main')), `${width} step 2: no line about agents`);
    check(await p.$$eval('input[name="cv-who"]', (cs) => cs.every((c) => !c.checked)), `${width} step 2: someone is ticked`);
    check(await p.isDisabled('#cv-share') && await text('#cv-share') === 'Share', `${width} step 2: Share is on with nobody ticked ("${await text('#cv-share')}")`);
    await p.check('input[name="cv-who"] >> nth=0');
    check(await text('#cv-share') === 'Share with 1 person' && !(await p.isDisabled('#cv-share')), `${width} step 2: "${await text('#cv-share')}"`);
    check(await crumbs() === 'You > Web Summit follow-ups (made up) > Share it', `${width} step 2: breadcrumb "${await crumbs()}"`);
    check(await text('#vaulthead') === 'Web Summit follow-ups (made up)' && !/to tidy|Demo CRM/.test(await text('header, #vaulthead')), `${width} step 2: header "${await text('#vaulthead')}"`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} step 2: ${sw} px wide`);
    // Back on Today, the open vault's own header again.
    await p.goto(BASE + '#/today'); await p.locator('#vaulthead .vh-name', { hasText: 'Demo CRM' }).waitFor();
    await ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-share-known (known keys from vaults and the team page, no agents, nobody ticked; breadcrumb; header; 390 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
