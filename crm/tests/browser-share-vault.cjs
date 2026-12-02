// Browser check of sharing a vault browser to browser (org-task0081 "Share it"; the receive rules agreed by
// cl-1.crm.vault-app with cl-1.crm.admin-dev (3), 1 Dec 2026 about 17:40 UTC). Two browsers, A (the maker) and B.
// A seals a vault it holds to B's key (sealVaultFor). B: with no confirm, refused; confirm says no, not opened; confirm
// gets A's fingerprint in groups and says yes, the vault comes in, marked shared by A, with no token; a key B already
// holds for that vault is not replaced; a code from A after B verified A's key (a crm.key/1 record B signed) opens with no
// confirm; an unsigned code is refused even with confirm. sealVaultFor refuses the personal vault and a vault A does not
// hold. On by default since Dinis answered org-dec00058 (both); crm.flag.share-from can only narrow it: 'keeper' makes
// sealVaultFor throw and receive keeper only, and a value cannot widen past his answer. All keys are made up, built from parts. The vault service is blocked.
//   node crm/tests/browser-share-vault.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
function fakeWebAuthn() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } });
}
(async () => {
  const b = await chromium.launch();
  const browser = async (name) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
    await ctx.addInitScript(fakeWebAuthn); await ctx.route(/sgraph\.ai/, (r) => r.abort());
    const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(`${name}: page error ${e.message}`));
    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name'); await p.fill('#li-name', name); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    return p;
  };
  const A = await browser('Pat Maker'), B = await browser('Sam Member');
  const flag = (v, p = B) => p.evaluate((v) => { if (v) localStorage.setItem('crm.flag.share-from', v); else localStorage.removeItem('crm.flag.share-from'); }, v);
  const key = (c, id) => ['sgit', 'private', 'vault', ''].join('_') + c.repeat(24) + ':' + id;
  const qrOf = (p) => p.evaluate(async () => { const P = await import('./pki.js'); return P.publicQrText(await P.existingIdentity()); });
  const fpOf = (p) => p.evaluate(async () => (await (await import('./pki.js')).existingIdentity()).bundle.signing_fingerprint);
  const aFp = await fpOf(A), bQr = await qrOf(B), aQr = await qrOf(A);
  await A.evaluate(async ({ k }) => (await import('./me.js')).addVault(k, 'Team', null), { k: key('q', 'team0001') });
  const seal = (vid) => A.evaluate(async ({ q, vid }) => { try { const M = await import('./crm.mjs'); const v = M.readVault(Object.fromEntries(M.newVaultFiles({ owner: 'Pat', at: '2026-12-02T12:00:00Z', name: 'Team' }).map((x) => [x.path, x.text]))); return await (await import('./me.js')).sealVaultFor(q, vid, 'Team', { v, maker: 'person' }); } catch (e) { return { error: e.message }; } }, { q: bQr, vid });
  // Dinis's answer (org-dec00058, both): with no flag all three modes are on; the flag only narrows
  const modes = (v) => A.evaluate(async (v) => { if (v == null) localStorage.removeItem('crm.flag.share-from'); else localStorage.setItem('crm.flag.share-from', v); return (await import('./me.js')).shareFrom().join(); }, v);
  check(await modes(null) === 'keeper,known,confirm', `default modes: ${await modes(null)}`);
  check(await modes('keeper') === 'keeper' && await modes('keeper,known') === 'keeper,known' && await modes('confirm') === 'keeper,confirm', 'the flag does not narrow as asked');
  check(await modes('bogus,everyone') === 'keeper', `the flag widened or kept an unknown mode: ${await modes('bogus,everyone')}`);
  // narrowed to the keeper on A, sealVaultFor throws and seals nothing; on B, receive is keeper only
  await flag('keeper', A); await flag('keeper');
  const sOff = await seal('team0001');
  check(/turned off here/.test(sOff.error || '') && !sOff.qrText && !sOff.code, `narrowed, sealVaultFor: ${JSON.stringify(sOff).slice(0, 120)}`);
  await flag('', A);
  const s1 = await seal('team0001');
  check(s1.qrText && s1.to === (await fpOf(B)), `sealVaultFor: ${JSON.stringify(s1).slice(0, 120)}`);
  check(/does not hold/.test((await seal('none0001')).error || ''), 'sealVaultFor sealed a vault A does not hold');
  // the picture fits QR level M (only the sealer's signing key travels, not its whole k1 code; cl-1.crm.admin-dev (4))
  const qr = await A.evaluate(async (t) => { try { (await import('./me.js')).qrImage(t); return { ok: true, len: t.length }; } catch (e) { return { error: e.message, len: t.length }; } }, s1.qrText);
  check(qr.ok, `the share picture does not fit level M: ${JSON.stringify(qr)}`);
  console.log(`share picture: ${qr.len} characters of QR text`);
  // B opens it: the page's confirm is a function in the page that records what it was shown and answers as told
  const recv = (qrText, opts) => B.evaluate(async ({ qrText, opts }) => {
    const ME = await import('./me.js'); window.__shown = null;
    const confirm = opts.answer === undefined ? null : async (x) => { window.__shown = x; return opts.answer; };
    try { const r = await ME.receive(qrText, async () => 'Team', { confirm, knownKeys: opts.known || [] }); return { r, shown: window.__shown }; } catch (e) { return { error: e.message, shown: window.__shown }; }
  }, { qrText, opts });
  // held until org-dec00058: with the flag off, confirm and a verified key are not offered; keeper only
  const off = await recv(s1.qrText, { answer: true });
  check(/does not know .*refused/.test(off.error || '') && off.shown === null, `flag off, confirm: ${JSON.stringify(off).slice(0, 160)}`);
  await flag('');
  const r0 = await recv(s1.qrText, {});
  check(/does not know .*refused/.test(r0.error || ''), `no confirm: ${JSON.stringify(r0)}`);
  const r1 = await recv(s1.qrText, { answer: false });
  check(/^not opened/.test(r1.error || '') && r1.shown?.signer === aFp, `confirm no: ${JSON.stringify(r1)}`);
  const groups = aFp.replace('sha256:', '').toUpperCase().match(/.{4}/g).join(' ');
  check(r1.shown?.groups === groups, `confirm groups: "${r1.shown?.groups}" vs "${groups}"`);
  const r2 = await recv(s1.qrText, { answer: true });
  check(r2.r && r2.r.trusted === false && r2.r.sharedBy === aFp && r2.r.token === false && r2.r.added.map((x) => x.id).join() === 'team0001' && r2.r.added[0].shared_by === aFp, `confirm yes: ${JSON.stringify(r2).slice(0, 300)}`);
  check(!/sgit_private_vault_|k1\.|\bs1\./.test(r2.r?.note || ''), 'the note shows a key');
  const held = await B.evaluate(async () => { const P = await import('./pki.js'); return P.recall(await P.existingIdentity(), 'vault:team0001'); });
  check(held === key('q', 'team0001'), 'B does not hold the shared key');
  // a key B already holds is not replaced by a non-TRUSTED sender
  await A.evaluate(async ({ k }) => (await import('./me.js')).addVault(k, 'Team', null), { k: key('w', 'team0001') });
  const s2 = await seal('team0001'); const r3 = await recv(s2.qrText, { answer: true });
  const held2 = await B.evaluate(async () => { const P = await import('./pki.js'); return P.recall(await P.existingIdentity(), 'vault:team0001'); });
  check(r3.r && r3.r.kept.join() === 'team0001' && r3.r.added.length === 0 && held2 === key('q', 'team0001'), `already held: ${JSON.stringify(r3).slice(0, 200)}, still ${held2 === key('q', 'team0001')}`);
  // B verified A's key (a crm.key/1 record signed by B): opens with no confirm
  const rec = await B.evaluate(async (aQr) => {
    const ME = await import('./me.js'), t = await ME.readTheirKey(aQr), v = await ME.myVerifier();
    return ME.signKeyRecord({ schema: 'crm.key/1', person: 'person-pat00001', code: t.code, fp: t.fp, enc_fp: t.enc_fp, label: 'Pat', how: 'qr', verified_by: 'Sam Member', verified_at: '2026-12-01T17:45:00Z', ...v });
  }, aQr);
  await A.evaluate(async ({ k }) => (await import('./me.js')).addVault(k, 'Other', null), { k: key('e', 'othr0001') });
  const s3 = await seal('othr0001'); const r4 = await recv(s3.qrText, { known: [rec] });
  check(r4.r && r4.r.added.map((x) => x.id).join() === 'othr0001' && r4.shown === null && r4.r.trusted === false, `verified key: ${JSON.stringify(r4).slice(0, 200)}`);
  // a record signed by someone else (here: A vouching for itself) is not enough
  const self = await A.evaluate(async () => { const ME = await import('./me.js'), P = await import('./pki.js'), id = await P.existingIdentity(), v = await ME.myVerifier();
    const t = await ME.readTheirKey(P.publicQrText(id)); return ME.signKeyRecord({ schema: 'crm.key/1', person: 'person-pat00001', code: t.code, fp: t.fp, enc_fp: t.enc_fp, label: 'Pat', how: 'qr', verified_by: 'Pat', verified_at: '2026-12-01T17:45:00Z', ...v }); });
  await flag('keeper');
  const offKnown = await recv((await seal('othr0001')).qrText, { known: [rec] });
  check(/refused/.test(offKnown.error || ''), `narrowed to keeper, verified key let in: ${JSON.stringify(offKnown).slice(0, 160)}`);
  await flag('');
  const r5 = await recv(s3.qrText, { known: [self] });
  check(/refused/.test(r5.error || ''), `a record A signed for itself let it in: ${JSON.stringify(r5).slice(0, 160)}`);
  // an unsigned code is refused even with confirm
  const bBundle = await B.evaluate(async () => (await (await import('./pki.js')).existingIdentity()).bundle);
  const unsigned = await A.evaluate(async ({ to, k }) => { const K = await import('./vendor/pki/v0.2.28/keys.js'), M = await import('./vendor/pki/v0.2.28/message.js');
    const msg = await M.compose({ to, text: 'made up: ' + k }); return M.qrSealed({ to: to.signing_fingerprint, code: M.codeOf(await K.seal(to, JSON.stringify(msg)), to.signing_fingerprint) }); }, { to: bBundle, k: key('r', 'unsg0001') });
  const r6 = await recv(unsigned, { answer: true });
  check(/refused/.test(r6.error || '') && r6.shown === null, `unsigned with confirm: ${JSON.stringify(r6).slice(0, 160)}`);
  // the personal vault is not shared
  await A.evaluate(() => localStorage.setItem('crm.personal', JSON.stringify({ id: 'pers0001', created_at: '2026-12-01T15:00:00Z' })));
  await A.evaluate(async ({ k }) => (await import('./me.js')).addVault(k, 'Mine', null), { k: key('t', 'pers0001') });
  check(/only yours/.test((await seal('pers0001')).error || ''), 'sealVaultFor sealed the personal vault');
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: share a vault: on by default (keeper, known, confirm), the flag only narrows, narrowed means no sealing and keeper only; refused without confirm, not opened on no, fingerprint shown in groups, in on yes with no token, a held key kept, a key B verified opens, a self-signed record and an unsigned code refused, the personal vault not shared');
  process.exit(errors.length ? 1 : 0);
})();
