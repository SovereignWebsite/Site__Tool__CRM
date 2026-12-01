// One-file folders go into the parent (Dinis Cruz, 1 Dec 2026, about 15:55 UTC; cl-1.crm.ontologist).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const j = (x) => JSON.stringify(x), AT = '2026-12-01T16:00:00Z';
const files = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'orgs/o-flat.json': j({ schema: 'crm.org/1', id: 'o-flat', name: 'Flat Example', kind: 'prospect' }),
  'orgs/o-dir/org.json': j({ schema: 'crm.org/1', id: 'o-dir', name: 'Folder Example', kind: 'prospect' }),
  'orgs/o-dir/notes/2026-12-01-call.md': '# Call (made up)\n',
  'people/p-flat.json': j({ schema: 'crm.person/1', id: 'p-flat', name: 'Pat Example', emails: ['pat@example.com'], org: 'o-flat' }),
});

test('new companies and people are flat files; existing ones stay where they are', () => {
  const v = crm.readVault(files());
  assert.equal(crm.orgPath(v, 'o-new'), 'orgs/o-new.json');
  assert.equal(crm.personPath(v, 'p-new'), 'people/p-new.json');
  assert.equal(crm.orgPath(v, 'o-dir'), 'orgs/o-dir/org.json');
  assert.equal(crm.orgPath(v, 'o-flat'), 'orgs/o-flat.json');
  const [org] = crm.companyFiles(v, { id: 'o-0a0b0c0d', name: 'Example Newco', domain: 'newco.example.com', kind: 'prospect', owner: 'Owner A', at: AT });
  assert.equal(org.path, 'orgs/o-0a0b0c0d.json');
  const [p] = crm.personFile(v, { id: 'p-0a0b0c0d', name: 'Cy Example', email: 'cy@example.org', org: 'o-flat', by: 'Owner A', at: AT });
  assert.equal(p.path, 'people/p-0a0b0c0d.json');
});

test('a flat item moves into its own folder when it gains a second file, in one step', () => {
  const f = files(), v = crm.readVault(f);
  const m = crm.intoFolder(v, 'org', 'o-flat');
  assert.deepEqual(m.files.map((x) => x.path), ['orgs/o-flat/org.json']);
  assert.deepEqual(m.remove, ['orgs/o-flat.json']);
  assert.deepEqual(crm.intoFolder(v, 'org', 'o-dir'), { files: [], remove: [] });
  assert.deepEqual(crm.intoFolder(v, 'person', 'p-flat').remove, ['people/p-flat.json']);
  for (const x of m.files) f[x.path] = x.text; for (const r of m.remove) delete f[r];
  const v2 = crm.readVault(f);
  assert.deepEqual(crm.crmWarnings(v2), []);
  assert.equal(crm.orgPath(v2, 'o-flat'), 'orgs/o-flat/org.json');
  assert.throws(() => crm.intoFolder(v, 'task', 'x'), /kind is org or person/);
  assert.throws(() => crm.intoFolder(v, 'org', 'o-none'), /no org o-none/);
});
