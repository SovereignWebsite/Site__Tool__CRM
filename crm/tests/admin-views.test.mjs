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
