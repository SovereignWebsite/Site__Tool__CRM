// Browser check of rotating a personal vault (org-task0036; the model's rotatePersonalFiles and movedFiles, patch S) and of
// the browsers' public keys (patch R), with two browsers. A sets up its personal vault and adds B (B adopts it, the code's
// signature checked against the key listed for A). A rotates: the new vault's files check and list A and B with their keys,
// A keeps the new key, seals it to B from the listed key alone, and the old vault is marked moved with its keychain and
// token removed. B opens the new code and adopts the new vault, verified. A browser listed without its public key cannot be
// sealed to (it must be added again). On the page: a pasted code shows who sealed it, and Replace my personal vault asks the
// passkey, then meets the blocked vault service and says so. The vault service is never called. PROVISIONAL with steps 2 to 4.
// All keys and the token are made up, built from parts.
//   node crm/tests/browser-personal-rotate.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
function fakeWebAuthn() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => { await window.__prompted(); return {}; }, create: async () => ({ rawId: new Uint8Array([1]) }) } });
}
const AT = '2026-12-01T15:00:00Z', AT2 = '2026-12-01T16:00:00Z';
const vk = (fill, id) => ['sgit', 'private', 'vault', ''].join('_') + fill.repeat(24) + ':' + id;

(async () => {
  const b = await chromium.launch();
  async function browser(name) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
    const st = { prompts: 0 };
    await ctx.exposeFunction('__prompted', () => { st.prompts++; });
    await ctx.addInitScript(fakeWebAuthn);
    await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${name}: page error ${e.message}`));
    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name');
    await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    const run = (fn, arg) => p.evaluate(fn, arg);
    return { p, st, run, fp: await run(async () => (await (await import('./me.js')).thisBrowser()).fp), keyText: await run(async () => (await (await import('./me.js')).myKey()).text) };
  }
  const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  const A = await browser('A'), B = await browser('B');

  // A: personal vault with one team vault and a token; adds B; B adopts (verified)
  const s1 = await A.run(async ([at, bKey, k1, kp]) => {
    const ME = await import('./me.js'), PKI = await import('./pki.js'), M = await import('./crm.mjs');
    await ME.addVault(k1, 'Team', null);
    await PKI.keep(await PKI.existingIdentity(), 'token:sg-send', 'made-up-' + 'token');
    let files = null;
    await ME.setUpPersonalVault({ owner: 'Pat Example', at, build: M.personalVaultFiles, create: async (t, f) => { files = Object.fromEntries(f.map((x) => [x.path, x.text])); return { key: kp }; } });
    const r = await ME.sealPersonalFor(bKey, 'Phone B');
    const f = M.browserFile(M.readPersonal(files), { add: r.browser, by_fp: (await ME.thisBrowser()).fp, at });
    return { files: { ...files, [f.path]: f.text }, qrText: r.qrText };
  }, [AT, B.keyText, vk('q', 'team0001'), vk('z', 'pers0001')]);
  const b1 = await B.run(async ([code, files]) => { const ME = await import('./me.js'), M = await import('./crm.mjs'); const o = await ME.openPersonalCode(code); return ME.adoptPersonal(o.key, M.readPersonal(files), { signer: o.signer, envelope: o.envelope }); }, [s1.qrText, s1.files]);
  check(b1.verified === true && b1.vaults === 1, `B adopts the first vault: ${JSON.stringify(b1)}`);

  // A rotates
  const rot = await A.run(async ([files, at, kNew]) => {
    const ME = await import('./me.js'), M = await import('./crm.mjs');
    const p = M.readPersonal(files), me = (await ME.thisBrowser()).fp;
    const r = M.rotatePersonalFiles(p, { at, by_fp: me });
    const nf = Object.fromEntries(r.files.map((x) => [x.path, x.text]));
    const newId = await ME.adoptRotated(kNew, at);
    const entry = p.browsers.browsers.find((x) => x.fp === r.seal_to[0]?.fp);
    const code = await ME.sealPersonalToListed(entry);
    const noKeys = await ME.sealPersonalToListed({ ...entry, encrypt: undefined }).then(() => 'sealed', (e) => e.message);
    const moved = M.movedFiles(p, { to: newId, at, by_fp: me });
    const old = { ...files }; for (const f of moved) { if (f.text == null) delete old[f.path]; else old[f.path] = f.text; }
    return { nf, newId, seal_to: r.seal_to, exposed: r.exposed, code: code.qrText, noKeys, newProblems: M.checkPersonal(nf), old, oldProblems: M.checkPersonal(old), pv: ME.personalVault() };
  }, [s1.files, AT2, vk('y', 'pers0002')]);
  const nb = JSON.parse(rot.nf['me/browsers.json']).browsers;
  check(rot.newProblems.length === 0, 'new vault: checkPersonal says ' + rot.newProblems.join('; '));
  check(nb.length === 2 && nb[0].fp === A.fp && nb[1].fp === B.fp && nb.every((x) => x.sign && x.encrypt), 'new vault: should list A first, then B, both with public keys');
  check(rot.seal_to.length === 1 && rot.seal_to[0].fp === B.fp, `seal_to: ${JSON.stringify(rot.seal_to)}`);
  check(JSON.stringify(rot.exposed) === JSON.stringify({ team_vaults: ['team0001'], token: true }), `exposed: ${JSON.stringify(rot.exposed)}`);
  check(rot.newId === 'pers0002' && rot.pv?.id === 'pers0002', `A keeps the new vault: ${JSON.stringify(rot.pv)}`);
  check(/listed without its public key: add it again from that browser$/.test(rot.noKeys), `sealing to a browser without keys: "${rot.noKeys}"`);
  check(rot.oldProblems.length === 0 && JSON.parse(rot.old['manifest.json']).moved_to === 'pers0002' && !rot.old['keys/vaults.json'] && !rot.old['keys/tokens.json'], `old vault: ${rot.oldProblems.join('; ')} ${Object.keys(rot.old)}`);

  // B adopts the new vault from A's new code, verified against A's listed key
  const b2 = await B.run(async ([code, files]) => { const ME = await import('./me.js'), M = await import('./crm.mjs'); const o = await ME.openPersonalCode(code); const r = await ME.adoptPersonal(o.key, M.readPersonal(files), { signer: o.signer, envelope: o.envelope }); return { ...r, id: o.id, pv: ME.personalVault() }; }, [rot.code, rot.nf]);
  check(b2.verified === true && b2.id === 'pers0002' && b2.pv?.id === 'pers0002' && b2.vaults === 1, `B adopts the new vault: ${JSON.stringify(b2)}`);
  // a browser that finds its vault moved forgets the old key
  const dropped = await B.run(async () => { const ME = await import('./me.js'); await ME.dropMovedPersonal(); return ME.personalVault(); });
  check(dropped === null, 'dropMovedPersonal kept the personal vault mark');

  // on the page: who sealed a pasted code; Replace my personal vault asks the passkey, then says the service is blocked
  await go(B.p, BASE + '#/me'); await settle(B.p, '#pv-fold', '#pv-have', '#pv-code');
  await B.p.evaluate(() => { const m = document.querySelector('details.you-more'); if (m) m.open = true; }); /* You keeps these under More once a vault is held (org-task0080) */ await B.p.click('#pv-fold > summary'); await B.p.click('#pv-have summary');
  await B.p.evaluate((c) => { const t = document.querySelector('#pv-code'); t.value = c; t.dispatchEvent(new Event('input')); }, rot.code); // as the picture reader fills it
  check((await text(B.p, '#pv-code-from')).includes(A.fp), `B: the pasted code does not show who sealed it: "${await text(B.p, '#pv-code-from')}"`);
  await go(A.p, BASE + '#/me'); await settle(A.p, '#pv-fold', '#pv-rotate', '#pv-rotate-go');
  const a0 = A.st.prompts;
  await A.p.evaluate(() => { const m = document.querySelector('details.you-more'); if (m) m.open = true; }); /* You keeps these under More once a vault is held (org-task0080) */ await A.p.click('#pv-fold > summary'); await A.p.click('#pv-rotate summary'); await A.p.click('#pv-rotate-go');
  await A.p.waitForFunction(() => /^Not done: /.test(document.querySelector('#pv-status')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
  check(A.st.prompts - a0 === 1, `Replace: ${A.st.prompts - a0} passkey prompts, want 1 (a step)`);
  check(/^Not done: /.test(await text(A.p, '#pv-status')), `Replace: status "${await text(A.p, '#pv-status')}"`);
  for (const [n, x] of [['A', A], ['B', B]]) { const sw = await x.p.evaluate(() => document.documentElement.scrollWidth); check(sw <= 390, `${n}: page is ${sw} px wide`); }
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: rotate: new vault checks and lists both with keys, sealed to B from the listed key, old marked moved, B adopts verified; Replace asks the passkey');
  process.exit(errors.length ? 1 : 0);
})();
