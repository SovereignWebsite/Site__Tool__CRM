// Browser check of ME.ownsVault (cl-1.crm.design and cl-1.crm.admin-dev (6), 2 Dec 2026: who the page reads as a vault's
// owner until the manifest records owner_fp). 'root' when this browser's signing key is the manifest's trust_root,
// 'created' when this browser made the vault (addVault with created), else null; a vault taken in by key is not owned;
// a keeper's hand-over of the same key keeps created; logged out, null. All keys are made up, built from parts.
//   node crm/tests/browser-owns-vault.cjs   (built site at http://localhost:8765, or CRM_BASE)
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 2 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.route(/sgraph\.ai/, (r) => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push('page error ' + e.message));
  await p.goto(BASE + '#/me');
  const before = await p.evaluate(async () => (await import('./me.js')).ownsVault({ owner: 'Pat Example' }, 'made0001'));
  check(before === null, `logged out: ${before}`);
  await p.waitForSelector('#li-name'); await p.fill('#li-name', 'Pat Example'); await p.click('#login [type=submit]'); await p.waitForSelector('img.qr', { timeout: 30000 });
  const r = await p.evaluate(async () => {
    const ME = await import('./me.js'), P = await import('./pki.js'), id = await P.existingIdentity();
    const k = (c, v) => ['sgit', 'private', 'vault', ''].join('_') + c.repeat(24) + ':' + v;
    await ME.addVault(k('q', 'made0001'), 'Web Summit follow-ups', 'personal', { created: true });
    await ME.addVault(k('w', 'took0001'), 'Team', 'team');
    const made = await ME.ownsVault({ owner: 'Someone Else' }, 'made0001');
    const took = await ME.ownsVault({ owner: 'Pat Example' }, 'took0001');
    const root = await ME.ownsVault({ owner: 'Dinis', trust_root: { fp: id.bundle.signing_fingerprint } }, 'took0001');
    const otherRoot = await ME.ownsVault({ trust_root: { fp: 'sha256:0000000000000000' } }, 'took0001');
    // the same key added again without created (opened by key later) keeps created
    await ME.addVault(k('q', 'made0001'), 'Web Summit follow-ups', 'personal');
    const again = await ME.ownsVault({}, 'made0001');
    return { made, took, root, otherRoot, again };
  });
  check(r.made === 'created', `created here: ${r.made}`);
  check(r.took === null, `taken in by key, owner name matches: ${r.took} (names alone do not make an owner)`);
  check(r.root === 'root', `trust_root is this browser: ${r.root}`);
  check(r.otherRoot === null, `trust_root is another key: ${r.otherRoot}`);
  check(r.again === 'created', `added again by key: ${r.again}`);
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: ownsVault: root by trust_root, created by this browser, not by key or by name, kept when added again, null logged out');
  process.exit(errors.length ? 1 : 0);
})();
