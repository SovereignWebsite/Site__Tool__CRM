// Agent views of the admin and public pages (org-task0046): adminView builds crm.view/1 with no vault, viewMarkdown
// renders it, and the drift check wants index.json beside every admin page once the build writes them.
// By cl-1.crm.ontologist, 1 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as crm from '../model/crm.mjs';
import { driftCheck } from '../tools/drift-check.mjs';

const AT = '2026-12-01T15:00:00Z';

test('adminView: crm.view/1 with no vault, the build time, and the page path', () => {
  const v = crm.adminView('admin/team', { agents: [{ name: 'made.up@Example.owner', role: 'helper' }] }, { at: AT, title: 'Team' });
  assert.deepEqual([v.schema, v.page, v.vault, v.confidential, v.at, v.links.human], ['crm.view/1', 'admin/team', null, false, AT, '/admin/team/']);
  assert.match(crm.viewMarkdown(v), /## Team[\s\S]*### agents \(1\)[\s\S]*\| made\.up@Example\.owner \| helper \|/);
  assert.ok(crm.isAdminViewPage('articles/vault-or-repo'));
  assert.throws(() => crm.adminView('app', {}, { at: AT }), /no admin view/);
  assert.throws(() => crm.adminView('admin', {}, {}), /build time/);
});

test('once the build writes views, every admin page needs its index.json', async () => {
  const root = mkdtempSync(join(tmpdir(), 'admin-views-'));
  for (const p of ['admin', 'admin/team', 'articles/made-up']) { mkdirSync(join(root, 'site', p), { recursive: true }); writeFileSync(join(root, 'site', p, 'index.html'), '<p>made up</p>'); }
  let r = await driftCheck({ model: undefined, sources: root });
  assert.ok(!r.drift.some((d) => /no index\.json/.test(d)), 'off until the first index.json is written');
  writeFileSync(join(root, 'site', 'admin', 'index.json'), JSON.stringify(crm.adminView('admin', {}, { at: AT })));
  writeFileSync(join(root, 'site', 'admin', 'team', 'index.json'), JSON.stringify(crm.adminView('admin/map', {}, { at: AT })));
  r = await driftCheck({ model: undefined, sources: root });
  assert.ok(r.drift.includes('page /admin/team/: index.json is not crm.view/1 for admin/team'), r.drift.join('\n'));
  assert.ok(r.drift.includes('page /articles/made-up/: no index.json (agent view)'));
  assert.ok(!r.drift.some((d) => d.startsWith('page /admin/:')));
});

// The guide's views are cl-1.crm.librarian's (cl-1.crm.admin-dev, 1 Dec 2026): read and kept, never overwritten by a view
// scraped from its HTML; made from the page only when the site has neither.
test('the guide: the librarian\'s structured views are kept as they are; made from the page only when absent', async () => {
  const { guideViews } = await import('../admin/views.mjs');
  const html = '<main><h1>Guide</h1><p>made up words</p></main>';
  const theirs = JSON.stringify({ ...crm.adminView('guide', { sections: [{ id: 'start', title: 'Start' }] }, { at: AT }) }) + '\n';
  const kept = guideViews((p) => ({ 'guide/index.html': html, 'guide/index.json': theirs, 'guide/index.md': '# Their guide\n' })[p] ?? null, AT);
  assert.equal(kept.kept, true);
  assert.deepEqual(kept.files, { 'guide/index.json': theirs, 'guide/index.md': '# Their guide\n' });
  assert.deepEqual(kept.warn, []);
  const mdOnly = guideViews((p) => ({ 'guide/index.html': html, 'guide/index.md': '# Their guide\n' })[p] ?? null, AT);
  assert.deepEqual(Object.keys(mdOnly.files), ['guide/index.md']);
  const bad = guideViews((p) => ({ 'guide/index.json': '{"schema":"x"}' })[p] ?? null, AT);
  assert.equal(bad.files['guide/index.json'], '{"schema":"x"}');
  assert.match(bad.warn.join('\n'), /not a crm\.view\/1 for page guide; kept/);
  const made = guideViews((p) => ({ 'guide/index.html': html })[p] ?? null, AT);
  assert.equal(made.kept, false);
  const j = JSON.parse(made.files['guide/index.json']);
  assert.deepEqual([j.schema, j.page, j.at], ['crm.view/1', 'guide', AT]);
  assert.match(made.files['guide/index.md'], /made up words/);
  assert.deepEqual(guideViews(() => null, AT).files, {});
});
