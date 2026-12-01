// The drift check (org-task0015): the model's vocabularies equal the schemas in crm/model/schemas/, and no consumer
// (site, vault app, Gmail tool) names a schema the ontology does not know or keeps its own manifest list.
// Made-up records only. By cl-1.crm.ontologist, 1 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { driftCheck } from '../tools/drift-check.mjs';

const MODEL = join(dirname(fileURLToPath(import.meta.url)), '..', 'model', 'crm.mjs');

test('no drift between the model, the schemas and the consumers', async () => {
  const { drift } = await driftCheck();
  assert.deepEqual(drift, []);
});

test('a vocabulary changed in the model is drift', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'drift-'));
  const src = readFileSync(MODEL, 'utf8').replace("'community', 'other']", "'community', 'supplier', 'other']");
  writeFileSync(join(dir, 'crm.mjs'), src);
  const { drift } = await driftCheck({ model: join(dir, 'crm.mjs'), sources: null });
  assert.equal(drift.length, 1);
  assert.match(drift[0], /company kinds/);
});

test('a vault record that breaks its schema is reported, not fatal', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vault-'));
  mkdirSync(join(dir, 'orgs')); mkdirSync(join(dir, 'crm', 'actions'), { recursive: true });
  writeFileSync(join(dir, 'orgs', 'o1.json'), JSON.stringify({ schema: 'crm.org/1', id: 'o1', name: 'Example Ltd', kind: 'friend' }));
  writeFileSync(join(dir, 'crm', 'actions', 'a1.json'), JSON.stringify({ schema: 'crm.action/1', id: 'a2', org: 'o1', kind: 'call', direction: 'out', at: '2026-12-01', by: 'Owner A', summary: 'Made up', logged_at: '2026-12-01T10:00:00.250Z' }));
  const { drift, found } = await driftCheck({ model: null, sources: null, vault: dir });
  assert.deepEqual(drift, []);
  assert.ok(found.some((f) => /orgs\/o1\.json .*kind is not one of/.test(f)));
  assert.ok(found.some((f) => /crm\/actions\/a1\.json: key a2 is not its file name/.test(f)));
  assert.ok(!found.some((f) => /logged_at/.test(f)), 'fractional seconds are read');
});

test('a comment kind added to the model without its schema is drift', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'drift-'));
  const src = readFileSync(MODEL, 'utf8').replace("'call', 'resolved']", "'call', 'resolved', 'praise']");
  writeFileSync(join(dir, 'crm.mjs'), src);
  const { drift } = await driftCheck({ model: join(dir, 'crm.mjs'), sources: null });
  assert.equal(drift.length, 1);
  assert.match(drift[0], /comment kinds/);
});
