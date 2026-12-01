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
  const src = readFileSync(MODEL, 'utf8').replace("'resolved', 'challenge']", "'resolved', 'challenge', 'praise']");
  writeFileSync(join(dir, 'crm.mjs'), src);
  const { drift } = await driftCheck({ model: join(dir, 'crm.mjs'), sources: null });
  assert.equal(drift.length, 1);
  assert.match(drift[0], /comment kinds/);
});

test('a personal vault the model writes validates against its schemas (org-task0036)', async () => {
  const C = await import('../model/crm.mjs');
  const fp = (c) => 'sha256:' + c.repeat(16), at = '2026-12-01T14:10:00Z';
  const madeKey = (c) => ['made', 'up', 'key', c.repeat(20)].join('-');
  const files = Object.fromEntries(C.personalVaultFiles({ owner: 'Pat Example', at, browser: { fp: fp('1'), enc_fp: fp('2'), label: 'Laptop (made up)', passkey: true },
    vaults: [{ id: 'abcd1234', name: 'CRM team', role: 'team', key: madeKey('a') }, { id: 'efgh5678', role: 'personal', key: madeKey('b') }],
    token: madeKey('t'), settings: { last_vault: 'abcd1234', theme: 'dark', today: { soon: 7 } } }).map((f) => [f.path, f.text]));
  const dir = mkdtempSync(join(tmpdir(), 'personal-'));
  for (const [p, t] of Object.entries(files)) { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), t); }
  const { drift, found, notes } = await driftCheck({ model: null, sources: null, vault: dir });
  assert.deepEqual(drift, []);
  assert.deepEqual(found, []);
  assert.match(notes.join('\n'), /1 crm\.personal\/1/);
  assert.equal(JSON.parse(files['keys/vaults.json']).vaults[1].role, 'crm', "a personal CRM vault's old role is written as crm");
});

test("an agent's key_fp that is an encryption fingerprint is reported, with the signing one to use (cl-1.crm.historian)", async () => {
  const keysDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'team', 'keys');
  const { readdirSync } = await import('node:fs');
  const k = JSON.parse(readFileSync(join(keysDir, readdirSync(keysDir).filter((n) => n.endsWith('.json'))[0]), 'utf8'));
  const dir = mkdtempSync(join(tmpdir(), 'keyfp-'));
  mkdirSync(join(dir, 'people', 'p-a'), { recursive: true }); mkdirSync(join(dir, 'people', 'p-b'), { recursive: true });
  const rec = (fp) => JSON.stringify({ schema: 'crm.person/1', id: 'x', name: 'made.up', emails: [], org: 'o', type: 'agent', agent: { name: 'made.up@Example.owner', key_fp: fp } });
  writeFileSync(join(dir, 'people', 'p-a', 'person.json'), rec(k.fingerprint));
  writeFileSync(join(dir, 'people', 'p-b', 'person.json'), rec(k.signing_fingerprint));
  const { found } = await driftCheck({ model: null, sources: null, vault: dir });
  assert.ok(found.some((f) => f.startsWith('people/p-a/person.json: agent.key_fp') && f.includes('ENCRYPTION') && f.includes(k.signing_fingerprint)), found.join('\n'));
  assert.ok(!found.some((f) => f.startsWith('people/p-b/person.json: agent.key_fp')));
});

test('a vault file no rule knows is a warning, and only times that happened are checked against the clock', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'drift-vault-'));
  const w = (p, x) => { mkdirSync(join(dir, dirname(p)), { recursive: true }); writeFileSync(join(dir, p), JSON.stringify(x)); };
  w('manifest.json', { schema: 'crm.vault/1', owner: 'Owner A' });
  w('crm/notes/x.json', { a: 1 });
  w('app.json', { entry: 'index.html' });
  w('drafts/d1.json', { v: 1 });
  w('pm/agent.json', { agent: 'x' });
  w('crm/decisions/o-1.json', { schema: 'crm.decision/1', org: 'o-1', question: 'Q?', options: [{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }], due: '2099-01-01T00:00:00Z', asked_at: '2099-01-01T00:00:00Z' });
  const { notes } = await driftCheck({ vault: dir, sources: null });
  const warn = notes.filter((n) => n.startsWith('warning:')).join('\n');
  assert.match(warn, /crm\/notes\/x\.json matches no schema/);
  assert.doesNotMatch(warn, /app\.json|drafts\/|pm\//);
  assert.match(warn, /asked_at 2099-01-01T00:00:00Z is ahead of the clock/);
  assert.doesNotMatch(warn, /due 2099/);
});
