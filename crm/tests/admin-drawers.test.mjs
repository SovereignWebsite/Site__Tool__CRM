// Ask and Feedback on Admin pages, owner only (patch Z; Dinis Cruz, 8 Dec 2026 23:51 UTC; cl-2.crm.ux gen 4, 9 Dec 00:06 UTC).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as OWNER from '../site/owner-here.mjs';
import * as FB_ from '../site/feedback.mjs';
import { page, adminName, setAdminDrawers } from '../admin/pages.mjs';

const mem = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('owner flag: set only while the owner has a real vault open; cleared in the demo, for a member or visitor, and without a vault', () => {
  const s = mem();
  assert.equal(OWNER.sync(s, { mode: 'vault', profile: 'owner', vaultId: 'abc123' }), 'abc123');
  assert.equal(OWNER.here(s), 'abc123');
  for (const x of [{ mode: 'demo', profile: 'owner', vaultId: 'abc123' }, { mode: 'vault', profile: 'member', vaultId: 'abc123' }, { mode: 'vault', profile: 'power', vaultId: 'abc123' }, { mode: 'vault', profile: 'owner', vaultId: null }, {}]) {
    OWNER.sync(s, { mode: 'vault', profile: 'owner', vaultId: 'abc123' });
    assert.equal(OWNER.sync(s, x), null); assert.equal(OWNER.here(s), null, JSON.stringify(x));
  }
});
test('owner flag: a malformed value is not taken; a store that throws shows nothing and breaks nothing', () => {
  const s = mem(); s.setItem(OWNER.KEY, '<img onerror=x>'); assert.equal(OWNER.here(s), null);
  assert.equal(OWNER.sync(s, { mode: 'vault', profile: 'owner', vaultId: 'a b' }), null);
  const bad = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
  assert.doesNotThrow(() => OWNER.sync(bad, { mode: 'vault', profile: 'owner', vaultId: 'abc' })); assert.equal(OWNER.here(bad), null);
});
test('owner flag: the code says it hides and never protects', () => {
  assert.match(readFileSync(new URL('../site/owner-here.mjs', import.meta.url), 'utf8'), /IT HIDES, IT NEVER PROTECTS/);
  assert.match(readFileSync(new URL('../site/admin-drawers.js', import.meta.url), 'utf8'), /HIDES the two buttons from others; it protects nothing/);
});
test('Sent with it names an Admin page: "Admin, Requests (/admin/requests/)"; the app still names its route', () => {
  const c = FB_.sentWith({ hash: '', page: { name: 'Admin, Requests', path: '/admin/requests/' }, width: 1440, height: 900, profile: 'owner', at: '2026-12-09T00:30:00Z' });
  assert.equal(c.route, 'Admin, Requests (/admin/requests/)');
  assert.match(FB_.sentWithLine(c), /^Page Admin, Requests \(\/admin\/requests\/\) · /);
  assert.equal(FB_.sentWith({ hash: '#/people?id=x' }).route, '#/people');
  assert.equal(FB_.pageName({ name: 'Admin<script>', path: '/admin/x/?token=1' }), 'Adminscript (/admin/x/token1)');
});
test('Admin pages carry their name, and the one module once the deployed app has it; other pages carry neither', () => {
  const base = { description: 'd', h1: 'h', next: 'n', body: '<p>b</p>' };
  setAdminDrawers(false);
  const before = page({ ...base, path: '/admin/requests/', title: 'Your requests', mark: 'Admin · Requests' });
  assert.match(before, /<meta name="crm-page" content="Admin, Requests">/); assert.doesNotMatch(before, /admin-drawers/); // until the deployed app has it
  setAdminDrawers(true);
  const req = page({ ...base, path: '/admin/requests/', title: 'Your requests', mark: 'Admin · Requests' });
  assert.match(req, /<meta name="crm-page" content="Admin, Requests">/);
  assert.equal(req.match(/<script type="module" src="\/app\/admin-drawers.js"><\/script>/g).length, 1);
  assert.match(page({ ...base, path: '/admin/', title: 'Admin and build', mark: 'Admin and build' }), /content="Admin"/);
  assert.equal(adminName('Admin and build', 'The team'), 'Admin, The team');
  for (const p of [page({ ...base, path: '/join/', title: 'Join', mark: 'Join' }), page({ ...base, path: '/articles/', title: 'Articles', mark: 'Articles' })]) {
    assert.doesNotMatch(p, /admin-drawers|crm-page/);
  }
  setAdminDrawers(false);
});
test('Feedback has one send code: the app imports it from feedback-drawer.js and no longer seals or posts itself', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /from '\.\/feedback-drawer\.js'/);
  assert.doesNotMatch(app, /sealToMany|api\/vault\/append\/write|function fbTransport/);
  const fd = readFileSync(new URL('../site/feedback-drawer.js', import.meta.url), 'utf8');
  assert.match(fd, /export async function fbTransport/); assert.match(fd, /new URL\('feedback\/recipients\.json', HERE\)/);
});
test('every page build-admin writes carries the app\'s CSP, the same string as the app\'s (security R37, Z-1)', async () => {
  const { APP_CSP } = await import('../admin/csp.mjs');
  const app = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  assert.ok(app.includes(`content="${APP_CSP}"`), 'APP_CSP differs from crm/site/index.html');
  const { execFileSync } = await import('node:child_process');
  const { mkdtempSync, readdirSync, statSync, rmSync } = await import('node:fs');
  const { join } = await import('node:path'); const { tmpdir } = await import('node:os');
  const out = mkdtempSync(join(tmpdir(), 'crm-csp-'));
  try {
    execFileSync('node', [new URL('../scripts/build-admin.mjs', import.meta.url).pathname, '--offline', '--out', out], { stdio: 'ignore' });
    const html = []; const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.html')) html.push(p); } }; walk(out);
    assert.ok(html.length > 20, `only ${html.length} pages`);
    const missing = html.filter((p) => !readFileSync(p, 'utf8').includes('http-equiv="Content-Security-Policy"'));
    assert.deepEqual(missing.map((p) => p.slice(out.length)), []);
    const admin = html.filter((p) => /\/admin\//.test(p)).map((p) => readFileSync(p, 'utf8'));
    assert.ok(admin.length && admin.every((h) => h.includes(`content="${APP_CSP}"`)));
  } finally { rmSync(out, { recursive: true, force: true }); }
});
test('the app names an Admin page only from its path and the page\'s own name; anything else names nothing', async () => {
  const FBD = FB_;
  const page = (body, ok = true) => async () => ({ ok, text: async () => body });
  assert.deepEqual(await FBD.adminPage('/admin/requests/', page('<meta name="crm-page" content="Admin, Requests">')), { name: 'Admin, Requests', path: '/admin/requests/' });
  for (const p of ['https://x.example/admin/', '/app/', '/admin/../app/', '//x.example/admin/', '/admin/requests/?a=1']) assert.equal(await FBD.adminPage(p, page('<meta name="crm-page" content="X">')), null, p);
  assert.equal(await FBD.adminPage('/admin/none/', page('', false)), null);
  assert.equal(await FBD.adminPage('/admin/x/', page('<p>no name</p>')), null);
});
