// Browser check of org-task0036 step 3, finding the personal vault again (cl-1.crm.ontologist's wording, 1 Dec 2026), with
// three browsers (three contexts). A holds the vault (set up with a stand-in create) and seals it to B's public key; B opens
// the code and keeps the key only because the vault, once open, lists A and B; C recovers with the recovery key. Also: the
// refusals (a key to itself, a code for another browser, a vault that does not list the sealer or this browser), a browser
// the list revokes forgets its keys, and the passkey is asked as a step to seal and to open. The vault service is never
// called: the vault's files are passed between the pages; the page's own buttons meet a blocked service and must say so.
// PROVISIONAL with step 2 until org-dec00010 and org-dec00011. All keys and the token are made up, built from parts.
//   node crm/tests/browser-personal-step3.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
function fakeWebAuthn() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => { await window.__prompted(); return {}; }, create: async () => ({ rawId: new Uint8Array([1]) }) } });
}
const AT = '2026-12-01T15:00:00Z';

(async () => {
  const b = await chromium.launch();
  const browsers = {};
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
    return (browsers[name] = { p, st, run, fp: await run(async () => (await (await import('./me.js')).thisBrowser()).fp) });
  }
  // The You page renders more than once on arrival (its first-visit and design chooser, dev 1 Dec 2026): wait until every
  // element a check needs is there, then let the last render settle.
  const settle = async (p, ...sels) => { await p.waitForFunction((ss) => ss.every((x) => document.querySelector(x)), sels, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(400); await p.waitForFunction((ss) => ss.every((x) => document.querySelector(x)), sels, { timeout: 15000 }).catch(() => {}); };
  const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  const A = await browser('A'), B = await browser('B'), C = await browser('C');

  // A: a team vault and a token, then its personal vault (stand-in create keeps the files)
  const made = await A.run(async (at) => {
    const ME = await import('./me.js'), PKI = await import('./pki.js'), M = await import('./crm.mjs');
    const k = (id) => ['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':' + id;
    await ME.addVault(k('team0001'), 'Team', null);
    await PKI.keep(await PKI.existingIdentity(), 'token:sg-send', 'made-up-' + 'token');
    let files = null;
    const key = ['sgit', 'private', 'vault', ''].join('_') + 'z'.repeat(24) + ':pers0001';
    await ME.setUpPersonalVault({ owner: 'Pat Example', at, build: M.personalVaultFiles, create: async (t, f) => { files = Object.fromEntries(f.map((x) => [x.path, x.text])); return { key }; } });
    return { files, key };
  }, AT);

  // A's You page: Bring my vaults, Add a browser; Bring my vaults meets the blocked service and says so
  // the You page renders twice since its first-visit and design chooser (dev, 1 Dec 2026): wait for the controls, not the section
  await A.p.goto(BASE + '#/today'); await A.p.goto(BASE + '#/me'); await settle(A.p, '#pv-load', '#pv-add-form');
  check(!!(await A.p.$('#pv-load')) && !!(await A.p.$('#pv-add-form')), 'A: no Bring my vaults or Add a browser');
  await A.p.click('#pv-fold > summary'); await A.p.click('#pv-load');
  await A.p.waitForFunction(() => /^Not done: /.test(document.querySelector('#pv-status')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
  check(/^Not done: /.test(await text(A.p, '#pv-status')), `A: blocked service, status "${await text(A.p, '#pv-status')}"`);
  check(await A.p.$eval('#pv-load', (x) => !x.disabled).catch(() => false), 'A: Bring my vaults stays disabled after a failure');

  // B's You page before: Already have a personal vault?
  await B.p.goto(BASE + '#/today'); await B.p.goto(BASE + '#/me'); await settle(B.p, '#pv-have #pv-code-form', '#pv-have #pv-rec-form');
  check(!!(await B.p.$('#pv-have #pv-code-form')) && !!(await B.p.$('#pv-have #pv-rec-form')), 'B: no Already have a personal vault?');

  // A seals its personal vault to B's key: a step (one prompt), not to its own key
  const bKey = await B.run(async () => (await (await import('./me.js')).myKey()).text);
  const aKey = await A.run(async () => (await (await import('./me.js')).myKey()).text);
  const own = await A.run(async (t) => (await import('./me.js')).sealPersonalFor(t).then(() => 'sealed', (e) => e.message), aKey);
  check(own === "that is this browser's own key", `A to itself: "${own}"`);
  const a0 = A.st.prompts;
  const sealed = await A.run(async (t) => { const r = await (await import('./me.js')).sealPersonalFor(t, 'Phone B'); return { ...r, code: undefined }; }, bKey);
  check(A.st.prompts - a0 === 1, `A seal: ${A.st.prompts - a0} prompts, want 1`);
  check(sealed.browser.fp === B.fp && sealed.browser.label === 'Phone B' && /^sha256:/.test(sealed.browser.enc_fp), `A seal: browser entry ${JSON.stringify(sealed.browser)}`);
  check(!sealed.qrText.includes('zzzz'), 'the sealed code shows the key in the clear');
  const qr = await A.run(async (t) => { try { return { len: t.length, img: (await import('./me.js')).qrImage(t).slice(0, 22) }; } catch (e) { return { len: t.length, err: e.message }; } }, sealed.qrText);
  check(qr.img === 'data:image/gif;base64,' || /^data:image\//.test(qr.img || ''), `the sealed code (${qr.len} characters) does not fit a QR code: ${qr.err || qr.img}`);
  // A adds B to me/browsers.json (what the page writes)
  const files2 = await A.run(async ([files, add, by, at]) => { const M = await import('./crm.mjs'); const f = M.browserFile(M.readPersonal(files), { add, by_fp: by, at }); return { ...files, [f.path]: f.text }; }, [made.files, sealed.browser, A.fp, AT]);

  // C cannot open B's code
  const cWrong = await C.run(async (t) => (await import('./me.js')).openPersonalCode(t).then(() => 'opened', (e) => e.message), sealed.qrText);
  check(/made for another browser's key/.test(cWrong), `C opening B's code: "${cWrong}"`);

  // B opens it (a step) and keeps it only where the vault lists A and B
  const b0 = B.st.prompts;
  const r = await B.run(async ([code, files, filesOld, aFp]) => {
    const ME = await import('./me.js'), M = await import('./crm.mjs');
    const o = await ME.openPersonalCode(code);
    const noB = await ME.adoptPersonal(o.key, M.readPersonal(filesOld), { signer: o.signer, envelope: o.envelope }).then(() => 'kept', (e) => e.message);
    const noSigner = await ME.adoptPersonal(o.key, M.readPersonal(files), { signer: 'sha256:0123456789abcdef' }).then(() => 'kept', (e) => e.message);
    // patch R: the listed key must hash to the fp, and the envelope must check against it
    const pp = M.readPersonal(files), aEntry = pp.browsers.browsers.find((x) => x.fp === aFp), bEntry = pp.browsers.browsers.find((x) => x.fp !== aFp);
    const swapped = { ...pp, browsers: { ...pp.browsers, browsers: pp.browsers.browsers.map((x) => (x.fp === aFp ? { ...x, sign: bEntry.sign } : x)) } };
    const badKey = await ME.adoptPersonal(o.key, swapped, { signer: o.signer, envelope: o.envelope }).then(() => 'kept', (e) => e.message);
    const from = ME.sealedFrom(code);
    const env = JSON.parse(atob(o.envelope)); env.c = env.c.slice(0, -4) + (env.c.slice(-4) === 'AAAA' ? 'BBBB' : 'AAAA');
    const badSig = await ME.adoptPersonal(o.key, pp, { signer: o.signer, envelope: btoa(JSON.stringify(env)) }).then(() => 'kept', (e) => e.message);
    const before = ME.personalVault();
    const ok = await ME.adoptPersonal(o.key, M.readPersonal(files), { signer: o.signer, envelope: o.envelope });
    const PKI = await import('./pki.js'), id = await PKI.existingIdentity();
    return { o: { id: o.id, signer: o.signer, key: !!o.key }, noB, noSigner, badKey, badSig, keys: !!(aEntry?.sign && aEntry?.encrypt && bEntry?.sign && bEntry?.encrypt), from, before, ok, pv: ME.personalVault(), list: await ME.vaults(), team: !!(await PKI.recall(id, 'vault:team0001')), token: (await PKI.recall(id, 'token:sg-send')) === 'made-up-token', problems: M.checkPersonal(files), aFp };
  }, [sealed.qrText, files2, made.files, A.fp]);
  check(r.keys, 'me/browsers.json should list both browsers with their public keys (sign, encrypt)');
  check(r.problems.length === 0, 'with public keys: checkPersonal says ' + r.problems.join('; '));
  check(/^the key listed for the browser that sealed this code does not match its fingerprint/.test(r.badKey), `B adopt, listed key swapped: "${r.badKey}"`);
  check(/^the code's signature does not check/.test(r.badSig), `B adopt, envelope changed: "${r.badSig}"`);
  check(r.from === A.fp, `sealedFrom: ${r.from}`);
  check(r.ok.verified === true, 'B adopt: the signature was not verified against the listed key');
  check(B.st.prompts - b0 === 1, `B open: ${B.st.prompts - b0} prompts, want 1`);
  check(r.o.id === 'pers0001' && r.o.signer === A.fp && r.o.key, `B open: ${JSON.stringify(r.o)}`);
  check(r.noB === "this browser is not on your personal vault's list: the key was not kept", `B adopt, not listed: "${r.noB}"`);
  check(/^the browser that sealed this code is not on your personal vault's list/.test(r.noSigner), `B adopt, sealer not listed: "${r.noSigner}"`);
  check(r.before === null, 'B kept the key after a refusal');
  check(r.ok.vaults === 1 && r.ok.token === true && r.pv?.id === 'pers0001', `B adopt: ${JSON.stringify(r.ok)} ${JSON.stringify(r.pv)}`);
  check(r.list.some((v) => v.id === 'team0001' && v.name === 'Team') && r.team && r.token, 'B: the keychain and token did not arrive');
  await B.p.goto(BASE + '#/today'); await B.p.goto(BASE + '#/me'); await settle(B.p, '#personal h2', 'ul.vaults');
  check((await text(B.p, '#personal h2')) === 'Your personal vault' && /Team/.test(await text(B.p, 'ul.vaults')), 'B: You does not show the vault or Team');

  // C recovers with the recovery key: adds itself with recovered_at, then the keychain
  const c = await C.run(async ([files, key, at]) => {
    const ME = await import('./me.js'), M = await import('./crm.mjs');
    const p = M.readPersonal(files), me = await ME.thisBrowser();
    const f = M.browserFile(p, { add: me, recovery: true, at });
    const q = { ...p, browsers: JSON.parse(f.text) };
    const ok = await ME.adoptPersonal(key, q, { recovered: true, at });
    return { ok, pv: ME.personalVault(), entry: q.browsers.browsers.find((x) => x.fp === me.fp), problems: M.checkPersonal({ ...files, [f.path]: f.text }) };
  }, [files2, made.key, AT]);
  check(c.ok.vaults === 1 && c.pv?.recovered_at === AT && c.entry?.recovered_at === AT && !c.entry?.added_by_fp, `C recover: ${JSON.stringify(c)}`);
  check(c.problems.length === 0, 'C recover: checkPersonal says ' + c.problems.join('; '));

  // A revokes B; B forgets on its next load
  const rv = await B.run(async ([files, bFp, aFp, at]) => {
    const ME = await import('./me.js'), M = await import('./crm.mjs'), PKI = await import('./pki.js');
    const f = M.browserFile(M.readPersonal(files), { revoke: bFp, by_fp: aFp, at });
    const msg = await ME.loadKeychain(M.readPersonal({ ...files, [f.path]: f.text })).then(() => 'loaded', (e) => e.message);
    const id = await PKI.existingIdentity();
    return { msg, pv: ME.personalVault(), team: await PKI.recall(id, 'vault:team0001'), key: await PKI.recall(id, 'vault:personal') };
  }, [files2, B.fp, A.fp, AT]);
  check(/^this browser was removed from your personal vault's list/.test(rv.msg) && !rv.pv && !rv.team && !rv.key, `B revoked: ${JSON.stringify({ ...rv, team: !!rv.team, key: !!rv.key })}`);

  for (const [n, x] of Object.entries(browsers)) { const sw = await x.p.evaluate(() => document.documentElement.scrollWidth); check(sw <= 390, `${n}: page is ${sw} px wide`); }
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: step 3: A seals to B (a step), B keeps it only where listed, C recovers, a revoked browser forgets, blocked service says so');
  process.exit(errors.length ? 1 : 0);
})();
