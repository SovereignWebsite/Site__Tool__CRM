// Browser check of org-task0036 step 4, keeping the personal vault current (cl-1.crm.ontologist's wording, 1 Dec 2026).
// One browser: a personal vault set up with a stand-in create. Bring my vaults marks what came from the vault; when the
// vault stops listing a key, the next load forgets it here, but a key taken in directly in this browser stays. The keychain
// entries for a vault held here build a keys/vaults.json that checks. On the page, with the vault service blocked:
// forgetting a vault says the personal vault was not updated, and Your browsers, Show them says "Not done". No sideways
// scroll at 390 px, no page error. PROVISIONAL with steps 2 and 3. All keys and the token are made up, built from parts.
//   node crm/tests/browser-personal-step4.cjs   (built site at http://localhost:8765, or CRM_BASE)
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

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  let prompts = 0;
  await ctx.exposeFunction('__prompted', () => { prompts++; });
  await ctx.addInitScript(fakeWebAuthn);
  await ctx.route(/sgraph\.ai/, (r) => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('page error ' + e.message));
  const text = async (sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name');
  await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });

  const r = await p.evaluate(async () => {
    const ME = await import('./me.js'), PKI = await import('./pki.js'), M = await import('./crm.mjs');
    const k = (id) => ['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':' + id;
    await ME.addVault(k('team0001'), 'Team', null);
    await PKI.keep(await PKI.existingIdentity(), 'token:sg-send', 'made-up-' + 'token');
    let files = null;
    await ME.setUpPersonalVault({ owner: 'Pat Example', at: '2026-12-01T15:00:00Z', build: M.personalVaultFiles, create: async (t, f) => { files = Object.fromEntries(f.map((x) => [x.path, x.text])); return { key: ['sgit', 'private', 'vault', ''].join('_') + 'z'.repeat(24) + ':pers0001' }; } });
    const first = await ME.loadKeychain(M.readPersonal(files));
    const marked = (await ME.vaults()).find((v) => v.id === 'team0001')?.via;
    // a key taken in here directly (not from the personal vault), then the vault stops listing team0001
    await ME.addVault(k('locl0001'), 'Local', null);
    const without = M.keychainFile(M.readPersonal(files), { remove: ['team0001'], at: '2026-12-01T15:05:00Z' });
    const second = await ME.loadKeychain(M.readPersonal({ ...files, [without.path]: without.text }));
    const ids = (await ME.vaults()).map((v) => v.id), id = await PKI.existingIdentity();
    const teamKey = await PKI.recall(id, 'vault:team0001'), loclKey = await PKI.recall(id, 'vault:locl0001');
    // the keychain entry for locl0001, written into the vault, checks
    const entries = await ME.keychainEntries(['locl0001']);
    const withL = M.keychainFile(M.readPersonal({ ...files, [without.path]: without.text }), { add: entries, at: '2026-12-01T15:06:00Z' });
    const problems = M.checkPersonal({ ...files, [withL.path]: withL.text });
    return { first, marked, second, ids, teamKey: !!teamKey, loclKey: !!loclKey, entries: entries.map((e) => ({ ...e, key: !!e.key })), problems, listed: JSON.parse(withL.text).vaults.map((v) => v.id) };
  });
  check(r.first.vaults === 1 && r.first.dropped === 0 && r.marked === 'personal', `first load: ${JSON.stringify(r.first)}, via ${r.marked}`);
  check(r.second.vaults === 0 && r.second.dropped === 1, `second load: ${JSON.stringify(r.second)}`);
  check(!r.ids.includes('team0001') && !r.teamKey, 'a key the personal vault no longer lists is still here');
  check(r.ids.includes('locl0001') && r.loclKey, 'a key taken in directly here was forgotten');
  check(JSON.stringify(r.entries) === JSON.stringify([{ id: 'locl0001', name: 'Local', role: 'team', key: true }]), `keychainEntries: ${JSON.stringify(r.entries)}`);
  check(r.problems.length === 0 && r.listed.join() === 'locl0001', `keychain with locl0001: ${r.problems.join('; ')} ${r.listed}`);

  // on the page: forget a vault, with the service blocked
  await go(p, BASE + '#/me'); await settle(p, '#personal', '[data-forgetv="locl0001"]', '#pv-browsers');
  p.once('dialog', (d) => { check(/also taken out of your personal vault/.test(d.message()), `forget: confirm says "${d.message()}"`); d.accept(); });
  await p.evaluate(() => { const m = document.querySelector('details.you-more'); if (m) m.open = true; }); await p.click('[data-forgetv="locl0001"]');
  await p.waitForFunction(() => /personal vault was not updated/.test(document.querySelector('#v-status')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
  check(/^Your personal vault was not updated \(/.test(await text('#v-status')), `forget: status "${await text('#v-status')}"`);
  check(!(await p.$('[data-forgetv="locl0001"]')), 'forget: the vault is still listed here');
  // Your browsers, Show them
  await p.evaluate(() => { const m = document.querySelector('details.you-more'); if (m) m.open = true; }); /* You keeps these under More once a vault is held (org-task0080) */ await p.click('#pv-fold > summary'); await p.click('#pv-browsers summary'); await p.click('#pv-bshow');
  await p.waitForFunction(() => /^Not done: /.test(document.querySelector('#pv-status')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
  check(/^Not done: /.test(await text('#pv-status')), `Your browsers: status "${await text('#pv-status')}"`);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= 390, `page is ${sw} px wide`);
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: step 4: keys from the personal vault go when it stops listing them, local ones stay; keychain entries check; blocked service says so');
  process.exit(errors.length ? 1 : 0);
})();
