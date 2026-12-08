// The whole share flow, end to end, as two people do it (Dinis Cruz, 3 Dec 2026, via cl-8.conductor.crm: "we really need
// to have that workflow working of having our users sharing and using vaults between them"). Two browsers and one
// stand-in vault service (lib/fake-vault-service.cjs), so the vault is really made, sealed, opened, read and written
// through the vendored vault library, with no network:
//   1. Pat (A) makes a vault on #/create with Pat's access token.
//   2. Sam (B) shows their key picture on You; Pat adds it by picture on Share it, says Sam is a person, and gets one
//      picture for Sam. crm/holders.json in the vault lists Sam.
//   3. Sam chooses that picture on You, compares Pat's key, opens it: the vault is in Sam's list, shared by Pat.
//   4. Sam opens the vault and reads what Pat put in it.
//   5. Sam adds a person. With no access token of Sam's own, the page says plainly that the vault is read-only here, the
//      write is refused, and the vault is unchanged.
//   6. With Sam's own access token the write lands, and Pat reads it after opening the vault again.
//   6b. Sam's token is kept after that write (patch A). 7. With it forgotten, Sam's Share it says up front that Sam can
//   read the vault but not share it on.
// All names, keys and records are made up. At 390 wide (the phone a contact met at an event would use).
//   node crm/tests/browser-share-e2e.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-8.crm.vault-share@dinis, 3 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const { go, settle } = require('./lib/go.cjs');
const { fakeVaultService } = require('./lib/fake-vault-service.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const PAT_TOKEN = 'made-up-token-of-pat', SAM_TOKEN = 'made-up-token-of-sam';
function fakeWebAuthn() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } });
}
const dataUrlToFile = (url, file) => { fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); return file; };
const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'share-e2e-'));
  const service = fakeVaultService({ tokens: [PAT_TOKEN, SAM_TOKEN] });
  const b = await chromium.launch();
  const browser = async (name) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 900 } });
    await ctx.addInitScript(fakeWebAuthn); await service.attach(ctx);
    const p = await ctx.newPage(); p.setDefaultTimeout(20000);
    p.on('pageerror', (e) => errors.push(`${name}: page error ${e.message}`));
    p.on('dialog', (d) => d.accept()); // Share it asks "Is Sam a person?" for a key added by picture: yes
    await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name'); await p.fill('#li-name', name); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
    return { ctx, p };
  };
  const A = await browser('Pat Maker'), B = await browser('Sam Member');
  const fpOf = (p) => p.evaluate(async () => (await (await import('./pki.js')).existingIdentity()).bundle.signing_fingerprint);
  const aFp = await fpOf(A.p), bFp = await fpOf(B.p);

  // 1. Pat makes a vault.
  await go(A.p, BASE + '#/create'); await settle(A.p, '#cv-name');
  await A.p.fill('#cv-name', 'Event follow-ups (made up)'); await A.p.fill('#cv-token', PAT_TOKEN); await A.p.click('#cv-make');
  await A.p.locator('#cv-add').waitFor({ state: 'attached', timeout: 30000 });
  const vid = await A.p.evaluate(async () => (await (await import('./me.js')).vaults()).find((v) => v.created)?.id || '');
  check(/^[a-z0-9]{8}$/.test(vid) && service.vaults().includes(vid), `1. the vault was not made on the service (${vid}; ${service.vaults().join(',')})`);

  // Pat puts one company and one person in it, through the vault library, as the page's writes do.
  await A.p.evaluate(async ({ vid, token }) => {
    const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js');
    const vault = await V.openVault(await ME.vaultKey(vid)), v = M.readVault(await V.readAll(vault));
    const org = M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at: '2026-12-03T12:00:00Z' });
    const v2 = { ...v, orgs: [...v.orgs, org[0].record] };
    const person = M.personFile(v2, { id: 'p-madeup01', name: 'Alex Example', email: '', org: 'o-madeup01', met: 'a made-up event', by: 'Pat Maker', at: '2026-12-03T12:00:00Z' });
    await V.writeFiles(vault, token, [...org, ...person].map(({ path, text }) => ({ path, text })));
  }, { vid, token: PAT_TOKEN });

  // 2. Sam's key picture, added on Pat's Share it.
  const samKeyPic = dataUrlToFile(await B.p.evaluate(async () => (await (await import('./me.js')).myKey()).qr), path.join(tmp, 'sam-key.gif'));
  await go(A.p, BASE + `#/create?share=${vid}`); await settle(A.p, '#cv-add');
  await A.p.$eval('#cv-add', (d) => { d.open = true; });
  await A.p.fill('#cv-label', 'Sam Member'); await A.p.setInputFiles('#cv-file', samKeyPic);
  await A.p.locator('input[name="cv-who"]:checked').first().waitFor({ state: 'attached' });
  await A.p.click('#cv-share');
  await A.p.locator('.cv-codes img.qr').first().waitFor({ state: 'attached', timeout: 30000 });
  const forSam = dataUrlToFile(await A.p.getAttribute('.cv-codes img.qr', 'src'), path.join(tmp, 'for-sam.gif'));
  const holders = await A.p.evaluate(async ({ vid }) => { const V = await import('./vault.js'), ME = await import('./me.js'); return JSON.parse((await V.readAll(await V.openVault(await ME.vaultKey(vid))))['crm/holders.json'] || 'null'); }, { vid });
  check(holders?.holders?.some((h) => h.fp === bFp && h.kind === 'person'), `2. crm/holders.json does not list Sam: ${JSON.stringify(holders)}`);

  // 3. Sam chooses the picture on You, compares Pat's key and opens it.
  await go(B.p, BASE + '#/me'); await settle(B.p, '#qrfile');
  await B.p.setInputFiles('#qrfile', forSam);
  await B.p.locator('.check-sender').waitFor();
  const groups = aFp.replace('sha256:', '').toUpperCase().match(/.{4}/g).join(' ');
  check((await text(B.p, '.check-sender')).includes(groups), "3. Check who shared this does not show Pat's key");
  await B.p.click('.check-sender [data-sender="yes"]');
  await B.p.locator('section.added').waitFor();
  const got = await B.p.evaluate(async ({ vid }) => (await (await import('./me.js')).vaults()).find((v) => v.id === vid), { vid });
  check(got?.shared_by === aFp, `3. the vault is not in Sam's list, shared by Pat: ${JSON.stringify(got)}`);

  // 4. Sam opens it and reads Pat's records.
  await B.p.click(`section.added [data-openv="${vid}"]`);
  await B.p.locator('main h1', { hasText: 'Welcome' }).waitFor({ timeout: 30000 }); await settle(B.p, 'main h1'); // the vault's welcome, once read
  await go(B.p, BASE + '#/contacts'); await settle(B.p, 'main h1');
  check((await text(B.p, 'main')).includes('Alex Example'), `4. Sam does not see Pat's person on Contacts: ${(await text(B.p, 'main')).slice(0, 200)}`);

  // 5. Sam adds a person, with no access token of Sam's own.
  const addPerson = async (name) => {
    await go(B.p, BASE + '#/contacts?add=1'); await settle(B.p, '#add-one-form');
    await B.p.fill('#ap-name', name); await B.p.fill('#ap-company', 'Made Up Ltd'); await B.p.fill('#ap-met', 'a made-up event');
    await B.p.click('#add-one-form [type=submit]');
    await B.p.locator('#pending #w-go').waitFor();
  };
  const before = service.fileCount(vid);
  await addPerson('Jo Sample');
  const tokenAsked = !!(await B.p.$('#w-token'));
  await B.p.click('#w-go');
  await B.p.locator('#w-status.warn').waitFor();
  const ro = await text(B.p, '#w-readonly');
  check(tokenAsked && ro.startsWith('This browser has no access token, so this vault is read-only here'), `5. no plain read-only line before the write: "${ro}"`);
  check((await text(B.p, '#w-status')).startsWith('Not written. This browser has no access token, so this vault is read-only here'), `5. without a token: "${await text(B.p, '#w-status')}"`);
  check(service.fileCount(vid) === before, '5. something was written with no token');

  // 6. With Sam's own access token, the write lands; Pat reads it.
  await B.p.fill('#w-token', SAM_TOKEN); await B.p.click('#w-go');
  await B.p.locator('#pending').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
  check(!(await B.p.$('#pending')) && service.log.some((l) => l.vault === vid && l.ok && l.token === SAM_TOKEN), `6. Sam's write did not land: ${await text(B.p, '#w-status')}`);
  const patSees = await A.p.evaluate(async ({ vid }) => { const V = await import('./vault.js'), M = await import('./crm.mjs'), ME = await import('./me.js'); return M.readVault(await V.readAll(await V.openVault(await ME.vaultKey(vid)))).people.map((p) => p.name); }, { vid });
  check(patSees.includes('Jo Sample') && patSees.includes('Alex Example'), `6. Pat does not see Sam's person: ${patSees.join(', ')}`);

  // 6b. Since patch A (cl-2.crm.llm-dev), a token that wrote is kept on this browser, sealed to its key (R33, cl-2.crm.qa).
  check(await B.p.evaluate(async () => !!(await (await import('./pki.js')).kept('token:sg-send'))), '6b. Sam\'s token was not kept after a write that went through');

  // 7. Sam, with no token kept (forgotten here, as Forget it on the write panel or You does), opens Share it: it says up
  //    front that the vault is read-only here, offers nothing to tick and seals nothing (Dinis, 4 Dec 2026, relayed: "a
  //    member with no token cannot write to shared vault").
  await B.p.evaluate(async () => { await (await import('./pki.js')).forget('token:sg-send'); });
  const holdersBefore = service.log.length;
  await go(B.p, BASE + `#/create?share=${vid}`); await settle(B.p, '#cv-readonly');
  check((await text(B.p, '#cv-readonly')).startsWith('This browser has no access token, so it can read this vault but not share it on.'), `7. Share it for Sam: "${await text(B.p, 'main')}"`.slice(0, 300));
  check(!(await B.p.$('#cv-share')) && !(await B.p.$('#cv-add')) && !!(await B.p.$('#cv-skip')), '7. Share it for Sam still offers sharing');
  check(service.log.length === holdersBefore, '7. something was written from Share it with no token');

  await b.close(); fs.rmSync(tmp, { recursive: true, force: true });
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-share-e2e (made, shared by picture, opened by picture, read; with no token read-only said plainly and the write refused, with the member\'s own token written and read back by the maker; Share it read-only with no token)');
})().catch((e) => { console.error(e); process.exit(2); });
