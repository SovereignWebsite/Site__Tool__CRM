// Browser check of opening a vault shared browser to browser on the You page (org-task0088 (c); Dinis answered
// org-dec00058 "both": known first, confirm otherwise; cl-1.crm.vault-app's receive rules). A seals a vault it holds to
// B's key; B pastes the code on You. The question is a panel in the page (Check who shared this, the key in groups, focus
// on Don't open). Don't open opens nothing; Open it adds the vault, which then reads
// as shared by A; pasting it again says B already has it and kept its own. The question names the key's groups and
// asks B to compare it with the sender. All keys are made up, built from parts; the vault service is blocked.
//   node crm/tests/browser-share-receive.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.admin-dev, 2 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
function fakeWebAuthn() {
  try { localStorage.setItem('crm.passkey', 'AAAA'); } catch {}
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: { get: async () => ({}), create: async () => ({ rawId: new Uint8Array([1]) }) } });
}
(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1440]) {
    const browser = async (name) => {
      const ctx = await b.newContext({ viewport: { width, height: 900 } });
      await ctx.addInitScript(fakeWebAuthn); await ctx.route(/sgraph\.ai/, (r) => r.abort());
      const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => errors.push(`${width} ${name}: page error ${e.message}`));
      await p.goto(BASE + '#/me'); await p.waitForSelector('#li-name'); await p.fill('#li-name', name); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
      return { ctx, p };
    };
    const A = await browser('Pat Maker'), B = await browser('Sam Member');
    const key = (c, id) => ['sgit', 'private', 'vault', ''].join('_') + c.repeat(24) + ':' + id;
    const bQr = await B.p.evaluate(async () => { const P = await import('./pki.js'); return P.publicQrText(await P.existingIdentity()); });
    const aFp = await A.p.evaluate(async () => (await (await import('./pki.js')).existingIdentity()).bundle.signing_fingerprint);
    const groups = aFp.replace('sha256:', '').toUpperCase().match(/.{4}/g).join(' ');
    await A.p.evaluate(async ({ k }) => (await import('./me.js')).addVault(k, 'Web Summit follow-ups (made up)', 'crm', { created: true }), { k: key('q', 'made0001') });
    const s = await A.p.evaluate(async ({ q }) => { try { const M = await import('./crm.mjs'); const v = M.readVault(Object.fromEntries(M.newVaultFiles({ owner: 'Pat', at: '2026-12-02T12:00:00Z', name: 'Web Summit follow-ups (made up)' }).map((x) => [x.path, x.text]))); return await (await import('./me.js')).sealVaultFor(q, 'made0001', 'Web Summit follow-ups (made up)', { v, maker: 'person' }); } catch (e) { return { error: e.message }; } }, { q: bQr });
    check(!!s.qrText, `${width} sealVaultFor: ${JSON.stringify(s).slice(0, 160)}`);
    // B already has one vault, so You shows its list and More; the paste box is under More, Add another vault.
    await B.p.evaluate(async ({ k }) => (await import('./me.js')).addVault(k, 'Team (made up)', null), { k: key('w', 'team0001') });
    const paste = async (answer) => {
      await go(B.p, BASE + '#/me'); await settle(B.p, 'details.you-more', '#rc-text');
      await B.p.$eval('details.you-more', (d) => { d.open = true; }); await B.p.$eval('#rc-text', (t) => { for (let d = t.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; });
      // The question is a panel in the page (design, 13:17 UTC), with focus on "Don't open".
      await B.p.fill('#rc-text', s.qrText); await B.p.locator('#receive [type=submit]').click();
      await B.p.locator('.check-sender').waitFor();
      const shown = ((await B.p.textContent('.check-sender')) || '').replace(/\s+/g, ' ').trim();
      const focus = await B.p.evaluate(() => document.activeElement?.dataset?.sender || '');
      check(focus === 'no', `${width} the panel's focus is not on Don't open ("${focus}")`);
      await B.p.click(`.check-sender [data-sender="${answer ? 'yes' : 'no'}"]`);
      check(!(await B.p.$('.check-sender')), `${width} the panel stays after an answer`);
      return () => shown;
    };
    // Dismissed: nothing opens, and the question named the key's groups.
    let shown = await paste(false);
    await B.p.locator('#rc-status, .warn').filter({ hasText: /did not confirm who sent it/ }).first().waitFor({ state: 'attached' });
    check(/^Check who shared this/.test(shown() || '') && (shown() || '').includes(groups) && /Compare this with the person who shared it, by phone or in person\./.test(shown() || ''), `${width} the panel: "${shown()}"`);
    check(!(await B.p.evaluate(async () => (await (await import('./me.js')).vaults()).some((v) => v.id === 'made0001'))), `${width} dismissed, but the vault came in`);
    // Accepted: the vault comes in, shared by A.
    shown = await paste(true);
    await B.p.locator('section.added h2').waitFor();
    const got = await B.p.evaluate(async () => (await (await import('./me.js')).vaults()).find((v) => v.id === 'made0001'));
    check(got && got.shared_by === aFp, `${width} accepted: ${JSON.stringify(got)}`);
    // Again: B already has it, and keeps its own key.
    shown = await paste(true);
    await B.p.locator('#rc-status, .warn').filter({ hasText: /you already have .*kept yours/ }).first().waitFor({ state: 'attached' });
    await A.ctx.close(); await B.ctx.close();
  }
  await b.close();
  if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('PASS: browser-share-receive (dismissed, accepted, already held; at 390 and 1440)');
})().catch((e) => { console.error(e); process.exit(2); });
