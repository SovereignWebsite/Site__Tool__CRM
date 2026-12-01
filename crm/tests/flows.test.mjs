// State machines as data (org-task0045): every flow's states are the model's own, every move names a writer that
// exists, the files match FLOWS, and flowCounts counts a vault. Made-up records only. By cl-1.crm.ontologist, 1 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, cpSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import * as crm from '../model/crm.mjs';
import { driftCheck } from '../tools/drift-check.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('each flow draws its states from the model, and its moves name writers that exist', () => {
  const ids = (l) => l.map((s) => s.id);
  const f = Object.fromEntries(crm.FLOWS.map((x) => [x.id, x]));
  assert.deepEqual(ids(f.lead.states), ids(crm.STAGES));
  assert.deepEqual(ids(f.task.states), ids(crm.TASK_STAGES));
  assert.deepEqual(ids(f.onboarding.states), ids(crm.ONBOARDING_STAGES));
  assert.deepEqual(ids(f.invite.states), ids(crm.MEMBER_STAGES));
  assert.deepEqual(ids(f.initiative.states), ids(crm.INITIATIVE_STAGES));
  assert.equal(new Set(crm.FLOWS.map((x) => x.id)).size, crm.FLOWS.length, 'flow ids are unique');
  for (const x of crm.FLOWS) for (const t of x.transitions) {
    const name = /^([A-Za-z]+)\b/.exec(t.via)?.[1];
    if (name && /File$|Files$/.test(name)) assert.equal(typeof crm[name], 'function', `flow ${x.id}: ${t.via} is not a model function`);
    for (const s of [t.from, t.to]) if (s != null && s !== '*' && !/ /.test(s)) assert.ok(x.states.some((y) => y.id === s), `flow ${x.id}: ${s}`);
  }
  for (const x of crm.FLOWS) assert.ok(existsSync(join(ROOT, 'crm', 'model', 'flows', x.id + '.json')), `${x.id}.json is built`);
});

test('a flow file out of step with FLOWS is drift', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'flows-'));
  cpSync(join(ROOT, 'crm'), join(dir, 'crm'), { recursive: true, filter: (p) => !p.includes('_build') && !p.includes('node_modules') });
  const p = join(dir, 'crm', 'model', 'flows', 'task.json');
  writeFileSync(p, readFileSync(p, 'utf8').replace('"Asked"', '"Requested"'));
  const { driftCheck: check } = await import(join(dir, 'crm', 'tools', 'drift-check.mjs'));
  const { drift } = await check({ sources: null });
  assert.ok(drift.some((d) => /flow task: .*differs from FLOWS/.test(d)), drift.join('\n'));
});

test('flowCounts counts each machine in a vault', () => {
  const AT = '2026-12-01T15:00:00Z', j = (x) => JSON.stringify(x);
  const v = crm.readVault({
    'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
    'orgs/o-1/org.json': j({ schema: 'crm.org/1', id: 'o-1', name: 'Example Ltd', kind: 'prospect' }),
    'orgs/o-2/org.json': j({ schema: 'crm.org/1', id: 'o-2', name: 'Example Two', kind: 'prospect' }),
    'crm/leads/o-1.json': j({ schema: 'crm.lead/1', org: 'o-1', stage: 'talking', owner: 'Owner A', updated_at: AT }),
    'crm/tasks/t-1.json': j({ schema: 'crm.task/1', id: 't-1', title: 'Made up', stage: 'working', owner: 'Owner A', updated_at: AT }),
    'crm/decisions/o-2.json': j({ schema: 'crm.decision/1', org: 'o-2', question: 'Go?', options: [{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }] }),
    'crm/comments/c-1.json': j({ schema: 'crm.comment/1', id: 'c-1', on: { type: 'lead', id: 'o-1' }, kind: 'blocker', text: 'Stuck', by: 'Owner A', at: AT }),
  });
  const c = crm.flowCounts(v);
  assert.equal(c.lead.new, 1); assert.equal(c.lead.talking, 1);
  assert.equal(c.task.working, 1); assert.equal(c.decision.open, 1); assert.equal(c.blocker.open, 1);
  assert.deepEqual(Object.keys(c).sort(), crm.FLOWS.map((x) => x.id).filter((id) => id !== 'browser').sort());
});
