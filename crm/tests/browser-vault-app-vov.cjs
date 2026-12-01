// Browser check of the CRM vault app under Vault of Vaults (crm/vault-app/build.mjs vov): a CRM data vault holds only its
// data and loader/index.html; the UI (app.css, app.js) comes from the linked CRM UI vault at subvaults/crm-ui/, read through
// a mocked SG/App host (sg.vfs, sg.loadCss, sg.loadJs as the host does: read the vault bytes, inject them). Cases: the link
// works (the UI renders the data vault, from subvaults/crm-ui/, and the app never walks into subvaults/ or the fallback);
// the link is missing (the fallback copy in the data vault is used); both missing (a plain message, and sg-app-ready so the
// host's overlay goes); no host at all (a plain message). No page errors.
//   node crm/vault-app/build.mjs vov && node crm/tests/browser-vault-app-vov.cjs [out dir, default crm/_build/vov]
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const out = process.argv[2] || path.join(__dirname, '..', '_build', 'vov');
const loader = fs.readFileSync(path.join(out, 'loader', 'index.html'), 'utf8');
const admin = fs.readFileSync(path.join(out, 'admin', 'index.html'), 'utf8');
const ui = { css: fs.readFileSync(path.join(out, 'crm-ui', 'app.css'), 'utf8'), js: fs.readFileSync(path.join(out, 'crm-ui', 'app.js'), 'utf8') };
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const j = (o) => JSON.stringify(o, null, 2);
const DATA = {
  'manifest.json': j({ schema: 'crm.vault/1', name: 'Data vault (test)', owner: 'Owner A', created_at: '2026-12-01T10:00:00Z' }),
  'orgs/o1.json': j({ schema: 'crm.org/1', id: 'o1', name: 'Example Org', kind: 'partner' }),
  'crm/leads/o1.json': j({ schema: 'crm.lead/1', org: 'o1', stage: 'new', owner: 'Owner A' }),
  'crm/stages.json': j({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'New' }] }),
};
function host([data, uiFiles, withSg]) {
  window.__lists = []; window.__ready = 0;
  addEventListener('message', (e) => { if (e.data && e.data.type === 'sg-app-ready') window.__ready++; });
  if (!withSg) return;
  const files = { ...data, ...uiFiles };
  // as the real SG/App host does (dev.vault.sgraph.ai, 1 Dec 2026): recursive, full paths, folders end in '/', the folder
  // itself first; name equals path
  const list = async (prefix) => {
    prefix = String(prefix || '').replace(/^\/+/, '').replace(/([^/])$/, '$1/'); window.__lists.push(prefix);
    const out = new Map();
    for (const p of Object.keys(files)) if (p.startsWith(prefix)) {
      const parts = p.split('/');
      for (let i = 1; i < parts.length; i++) { const d = parts.slice(0, i).join('/') + '/'; if (d.startsWith(prefix) && !out.has(d)) out.set(d, { path: d, name: d, type: 'folder', size: 0 }); }
      out.set(p, { path: p, name: p, type: 'file', size: files[p].length });
    }
    return [...out.values()];
  };
  const readText = async (p) => { p = String(p).replace(/^\/+/, ''); if (!(p in files)) throw new Error('No such file: ' + p); return files[p]; };
  window.sg = { vfs: { list, readText, read: async (p) => new TextEncoder().encode(await readText(p)).buffer }, app: { writable: false }, ui: { preview: async () => ({ ok: true }) },
    loadCss: async (p) => { const s = document.createElement('style'); s.textContent = await readText(p); document.head.appendChild(s); return s; },
    loadJs: async (p) => { const s = document.createElement('script'); s.textContent = await readText(p); document.body.appendChild(s); return s; } };
}
(async () => {
  const b = await chromium.launch();
  const run = async (label, uiFiles, withSg = true, page = loader, data = DATA) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${label}: page error ${e.message}`));
    // the host runs the app in an iframe and listens for sg-app-ready there, as here
    await ctx.route('https://vault-app.test/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><iframe src="/app" style="width:390px;height:780px;border:0"></iframe>' }));
    await ctx.route('https://vault-app.test/app', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: page }));
    await p.addInitScript(host, [data, uiFiles, withSg]);
    await p.goto('https://vault-app.test/'); await p.waitForTimeout(1500);
    const app = p.frames().find((x) => x.url().endsWith('/app'));
    const r = await app.evaluate(() => ({ from: window.__crmUiFrom || null, lists: window.__lists, text: document.body.innerText.replace(/\s+/g, ' ') }));
    r.ready = await p.evaluate(() => window.__ready);
    await ctx.close(); return r;
  };
  const both = { 'subvaults/crm-ui/app.css': ui.css, 'subvaults/crm-ui/app.js': ui.js, 'subvaults/crm-ui/version.json': '{}', 'crm-ui-fallback/app.css': ui.css, 'crm-ui-fallback/app.js': ui.js };
  const a = await run('linked', both);
  check(a.from === 'subvaults/crm-ui/', `linked: loaded from ${a.from}`);
  check(/Data vault \(test\)/.test(a.text) && /Example Org|1\s*Companies|Companies 1/.test(a.text), `linked: the data vault not shown: "${a.text.slice(0, 160)}"`);
  check(a.lists.length === 1, `linked: ${a.lists.length} listings, want 1 (the host's list is recursive)`);
  check(a.ready >= 1, 'linked: no sg-app-ready');
  check(!/\bAdmin\b/.test(a.text), 'linked: an Admin link without admin pages');
  const f = await run('fallback', { 'crm-ui-fallback/app.css': ui.css, 'crm-ui-fallback/app.js': ui.js });
  check(f.from === 'crm-ui-fallback/' && /Data vault \(test\)/.test(f.text), `fallback: ${f.from} "${f.text.slice(0, 120)}"`);
  const n = await run('neither', {});
  check(n.from === null && /could not be loaded: this vault links them from the CRM UI vault \(subvaults\/crm-ui\)/.test(n.text) && n.ready >= 1, `neither: ${JSON.stringify(n).slice(0, 300)}`);
  const s = await run('no host', {}, false);
  check(/Open this vault in SG\/Vault/.test(s.text), `no host: "${s.text.slice(0, 120)}"`);
  // the admin pages: the app links them where they exist; the page reports the vault's shape
  const withAdmin = { ...DATA, 'admin/index.html': admin, 'orgs/org-task0001/org.json': '{}', 'orgs/org-task0002/org.json': '{}', 'orgs/org-task0003/org.json': '{}', 'subvaults/crm-ui.link.json': '{"vault_id":"abcd1234","ref_id":"lk-000000000001","label":"CRM UI"}', 'patches/vault-app/2026-12-01__x.mbox': 'x'.repeat(2000) };
  const l = await run('linked, with admin', both, true, loader, withAdmin);
  check(/\bAdmin\b/.test(l.text), 'with admin pages: no Admin link');
  const ad = await run('admin page', {}, true, admin, withAdmin);
  check(/Vault admin/.test(ad.text) && /folders with one item/.test(ad.text) && /orgs\/org-task…\s*3/.test(ad.text), `admin: one-file folders: "${ad.text.slice(0, 300)}"`);
  check(/subvaults\/crm-ui\.link\.json/.test(ad.text) && /patches\/vault-app\/2026-12-01__x\.mbox/.test(ad.text) && /sgit cache add/.test(ad.text) && ad.ready >= 1, 'admin: links, patches, sgit or ready missing');
  check(ad.lists.length === 1, `admin: ${ad.lists.length} listings, want 1`);
  check(/\b11 files\b/.test(ad.text) || /(^| )1[0-2] files/.test(ad.text), `admin: file count: "${ad.text.slice(0, 260)}"`);
  await b.close();
  console.log(errors.length ? 'FAILED\n' + errors.join('\n') : 'OK: VoV loader: UI from subvaults/crm-ui renders the data vault and never walks the UI vault; fallback copy used when the link is missing; a plain message otherwise');
  process.exit(errors.length ? 1 : 0);
})();
