// Browser check of "Set up your vault" on You (org-task0036 step 2; cl-1.crm.ontologist's spec
// 2026-12-01-org-task0036-personal-vault.md). PROVISIONAL until org-dec00010 and org-dec00011 are decided.
// WebAuthn is faked and every prompt counted; the vault service is never called: setUpPersonalVault gets a stand-in
// `create` that keeps the files, and the page's own button meets a blocked service and must say so. All keys and the
// token are made up, built from parts. Cases: the section shows the form before; setting up asks the passkey once
// (a step) even when the session is unlocked; the files pass checkPersonal and hold this browser, the vault keys it
// holds (roles mapped) and the token; a second set-up is refused; You then shows the vault's id; a failed create says
// "Not set up" and leaves the form usable; log out forgets it. No sideways scroll at 390 px, no page error.
//   node crm/tests/browser-personal.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs'); // waits for the page asked for, not the previous page's heading
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

function fakeWebAuthn() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: {
    get: async () => { await window.__prompted(); return {}; },
    create: async () => ({ rawId: new Uint8Array([1]) }),
  } });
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
  const wide = async (where) => { const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= 390, `${where}: page is ${sw} px wide`); };

  await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name');
  await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
  // two vaults this browser holds (one from a sealed code, no role; one personal CRM vault) and a token: all made up
  await p.evaluate(async () => {
    const ME = await import('./me.js'), PKI = await import('./pki.js');
    const k = (id) => ['sgit', 'private', 'vault', ''].join('_') + 'q'.repeat(24) + ':' + id;
    await ME.addVault(k('team0001'), 'Team', null); // as receive keeps it: no role
    await ME.addVault(k('mine0001'), 'My CRM', 'personal');
    await PKI.keep(await PKI.existingIdentity(), 'token:sg-send', 'made-up-' + 'token');
  });
  await go(p, BASE + '#/me'); await settle(p, '#personal h2', '#pv-setup', '#pv-fold');
  check(await text('#personal h2') === 'Set up your vault', `before: heading "${await text('#personal h2')}"`);
  check(!!(await p.$('#pv-setup')) && !(await p.$('#pv-token')), 'before: the form should use the kept token, not ask for one');
  check(!/org-dec|provisional/i.test(await text('main')), 'before: decision ids or "provisional" shown to the person');
  check(await p.$eval('#pv-fold', (d) => !d.open).catch(() => false), 'before: not folded under Keep your vaults on a new browser');
  check(await text('#pv-fold > summary') === 'Keep your vaults on a new browser', `before: fold says "${await text('#pv-fold > summary')}"`);
  await p.evaluate(() => { const m = document.querySelector('details.you-more'); if (m) m.open = true; }); /* You keeps these under More once a vault is held (org-task0080) */ await p.click('#pv-fold > summary');
  await wide('You, before');

  // the page's own button: the vault service is blocked here, so it must fail plainly and stay usable
  await p.click('#pv-setup [type=submit]');
  await p.waitForFunction(() => /^Not set up: /.test(document.querySelector('#pv-status')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
  check(/^Not set up: /.test(await text('#pv-status')), `failed create: status "${await text('#pv-status')}"`);
  check(await p.$eval('#pv-setup [type=submit]', (x) => !x.disabled).catch(() => false), 'failed create: the button stays disabled');
  check(!(await p.evaluate(() => localStorage.getItem('crm.personal'))), 'failed create: still marked as set up');

  // set up with a stand-in create
  const n0 = prompts;
  const r = await p.evaluate(async () => {
    const ME = await import('./me.js'), M = await import('./crm.mjs');
    let made = null;
    const create = async (token, files, opts) => { made = { token, files, opts }; return { key: ['sgit', 'private', 'vault', ''].join('_') + 'z'.repeat(24) + ':pers0001' }; };
    const out = await ME.setUpPersonalVault({ owner: 'Pat Example', at: '2026-12-01T15:00:00Z', build: M.personalVaultFiles, create });
    const files = Object.fromEntries(made.files.map((f) => [f.path, f.text]));
    const again = await ME.setUpPersonalVault({ owner: 'Pat Example', at: '2026-12-01T15:00:00Z', build: M.personalVaultFiles, create }).then(() => 'made twice', (e) => e.message);
    return { out: { ...out, key: !!out.key }, problems: M.checkPersonal(files), p: M.readPersonal(files), name: made.opts.name, token: made.token === 'made-up-token', again, pv: ME.personalVault() };
  });
  check(prompts - n0 === 1, `set up: ${prompts - n0} passkey prompts, want 1 (a step, though the session was unlocked)`);
  check(r.problems.length === 0, 'set up: checkPersonal says ' + r.problems.join('; '));
  check(r.out.id === 'pers0001' && r.out.vaults === 2, `set up: returned ${JSON.stringify(r.out)}`);
  check(r.p.manifest?.owner === 'Pat Example' && r.name === "Pat Example's personal vault", 'set up: owner or name');
  const br = r.p.browsers?.browsers || [];
  check(br.length === 1 && /^sha256:/.test(br[0].fp) && /^sha256:/.test(br[0].enc_fp) && br[0].passkey === true, 'set up: me/browsers.json should list this browser, with its passkey');
  const roles = Object.fromEntries((r.p.keychain?.vaults || []).map((v) => [v.id, v.role]));
  check(roles.team0001 === 'team' && roles.mine0001 === 'crm', `set up: keychain roles ${JSON.stringify(roles)}`);
  check(r.token && !!r.p.tokens?.sg_send?.token, 'set up: the kept token should make the vault and be kept in it');
  check(r.again === 'this browser already has a personal vault', `second set up: "${r.again}"`);
  check(r.pv?.id === 'pers0001', 'set up: crm.personal not kept');
  check(!JSON.stringify(r.pv).includes('zzzz'), 'crm.personal must hold no key');

  await go(p, BASE + '#/me'); await settle(p, '#personal h2');
  check(await text('#personal h2') === 'Your personal vault' && /Set up 2026-12-01/.test(await text('#personal')), `after: "${await text('#personal')}"`);
  check(!/pers0001|org-dec|provisional/i.test(await text('main')), 'after: a vault id, decision id or "provisional" shown to the person');
  check(!(await p.$('#pv-setup')), 'after: the set-up form is still shown');
  await wide('You, after');

  // the invitee path: no personal vault section at all
  await go(p, BASE + '#/me?invite=demo-0001&by=Sam%20Organiser');
  await p.evaluate(() => { try { localStorage.removeItem('crm.personal'); } catch {} });
  await p.goto(BASE + '#/today'); await go(p, BASE + '#/me?invite=demo-0001&by=Sam%20Organiser'); await p.waitForTimeout(300);
  check(!(await p.$('#personal')) && !(await p.$('#pv-setup')), 'invitee path: the personal vault section is shown');
  await p.evaluate(() => { try { sessionStorage.clear(); } catch {} });
  await go(p, BASE + '#/me'); await settle(p, '#logout');
  p.once('dialog', (d) => d.accept());
  await p.click('#logout'); await p.waitForTimeout(800);
  check(!(await p.evaluate(() => localStorage.getItem('crm.personal'))), 'log out: crm.personal kept');
  check(!(await p.evaluate(async () => (await import('./pki.js')).kept('vault:personal'))), 'log out: the personal vault key kept');

  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: Set up your vault: one step prompt, files pass checkPersonal, refused twice, shown after, forgotten on log out');
  process.exit(errors.length ? 1 : 0);
})();
