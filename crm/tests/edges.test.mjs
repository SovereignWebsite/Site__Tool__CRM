// Typed edges with inverses, derived from the stored side (cl-1.crm.ontologist, 1 Dec 2026; the IssuesFS note).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as crm from '../model/crm.mjs';
import { driftCheck } from '../tools/drift-check.mjs';

const j = (x) => JSON.stringify(x), AT = '2026-12-01T15:30:00Z';
const files = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'orgs/o-1/org.json': j({ schema: 'crm.org/1', id: 'o-1', name: 'Example team', kind: 'community' }),
  'people/p-1/person.json': j({ schema: 'crm.person/1', id: 'p-1', name: 'Owner A (made up)', emails: ['owner-a@example.com'], org: 'o-1' }),
  'crm/initiatives/i-1.json': j({ schema: 'crm.initiative/1', id: 'i-1', title: 'Simpler CRM', owner: 'Owner A', owner_id: 'p-1', stage: 'open', created_at: AT, updated_at: AT }),
  'crm/tasks/t-1.json': j({ schema: 'crm.task/1', id: 't-1', title: 'Draw the You page', stage: 'asked', owner: 'Owner A', owner_id: 'p-1', initiative: 'i-1', tagged: ['p-1'], refs: ['crm:abcd1234/initiative/i-1', 'git:Owner/Repo@abcdef1'], updated_at: AT }),
  'crm/decisions/t-1.json': j({ schema: 'crm.decision/1', task: 't-1', question: 'Q?', options: [{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }], decider: 'p-1' }),
  'crm/comments/c-1.json': j({ schema: 'crm.comment/1', id: 'c-1', on: { type: 'decision', id: 't-1' }, kind: 'challenge', text: 'Not yet.', by: 'Owner A', by_id: 'p-1', at: AT }),
});

test('edgesOf gives both directions from the stored side only', () => {
  const v = crm.readVault(files(), { vault_id: 'abcd1234' });
  const t = crm.edgesOf(v, { type: 'task', id: 't-1' });
  assert.deepEqual(t.out.map((e) => `${e.verb} ${e.to.type} ${e.to.id}`).sort(),
    ['is owned by person p-1', 'refers to initiative i-1', 'serves initiative i-1', 'tags person p-1']);
  assert.deepEqual(t.in.map((e) => `${e.verb} ${e.from.type} ${e.from.id}`), ['has decision decision t-1']);
  const p = crm.edgesOf(v, 'crm:abcd1234/person/p-1');
  for (const x of ['works at org o-1']) assert.ok(p.out.some((e) => `${e.verb} ${e.to.type} ${e.to.id}` === x), x);
  for (const x of ['owns initiative i-1', 'owns task t-1', 'is tagged in task t-1', 'decides decision t-1', 'wrote comment c-1'])
    assert.ok(p.in.some((e) => `${e.verb} ${e.from.type} ${e.from.id}` === x), x);
  assert.ok(crm.edgesOf(v, { type: 'decision', id: 't-1' }).in.some((e) => e.verb === 'has comment' && e.from.id === 'c-1'));
  assert.deepEqual(crm.edgesOf(v, 'not a ref'), { out: [], in: [] });
});

test('a reference field added to a schema without a verb is drift', async () => {
  const MODEL = join(dirname(fileURLToPath(import.meta.url)), '..', 'model', 'crm.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'drift-edges-'));
  writeFileSync(join(dir, 'crm.mjs'), readFileSync(MODEL, 'utf8').replace("  { from: 'task', field: 'about', to: 'org', verb: 'is about', inverse: 'has task' },\n", ''));
  const { drift } = await driftCheck({ model: join(dir, 'crm.mjs'), sources: null });
  assert.ok(drift.some((d) => /edge task\.about: a reference field with no verb/.test(d)), drift.join('\n'));
});
