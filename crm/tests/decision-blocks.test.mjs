// What a decision holds up, and closing one into a decision elsewhere (cl-1.crm.pm and cl-1.crm.decisions, 1 Dec 2026).
// Made-up records only. By cl-1.crm.ontologist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const AT = '2026-12-01T15:00:00Z', j = (x) => JSON.stringify(x), ME = 'crm:abcd1234/decision/o-1';
const files = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'orgs/o-1/org.json': j({ schema: 'crm.org/1', id: 'o-1', name: 'Decision: go?', kind: 'other' }),
  'orgs/o-2/org.json': j({ schema: 'crm.org/1', id: 'o-2', name: 'Task held as an item', kind: 'other' }),
  'crm/leads/o-1.json': j({ schema: 'crm.lead/1', org: 'o-1', stage: 'new', owner: 'Owner A', refs: [ME], updated_at: AT }),
  'crm/leads/o-2.json': j({ schema: 'crm.lead/1', org: 'o-2', stage: 'new', owner: 'Owner A', refs: [ME], updated_at: AT }),
  'crm/tasks/t-1.json': j({ schema: 'crm.task/1', id: 't-1', title: 'Waits on it', stage: 'waiting', owner: 'Owner A', refs: [ME, 'crm:zzzz9999/decision/o-1'], updated_at: AT }),
  'crm/decisions/o-1.json': j({ schema: 'crm.decision/1', org: 'o-1', question: 'Go?', options: [{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }], blocks: ['p-a', 'p-b', 'p-a'] }),
});

test('decisionBlocks: its own item apart, then the items citing it and the people, each once', () => {
  const v = crm.readVault(files(), { vault_id: 'abcd1234' });
  assert.deepEqual(crm.decisionBlocks(v, 'o-1'), { own: 'lead/o-1', items: ['lead/o-2', 'task/t-1'], people: ['p-a', 'p-b'] });
  assert.equal(crm.decisionQueue(v, Date.parse(AT))[0].blocked, 4, 'two items and two people; its own item not counted');
  assert.deepEqual(crm.decisionBlocks(v, 'nope'), { own: null, items: [], people: [] });
});

test('closed.into: a decision here, or a crm: ref to one in another vault; never itself', () => {
  const v = crm.readVault(files(), { vault_id: 'abcd1234' });
  assert.equal(crm.closeDecisionFiles(v, 'o-1', { reason: 'merged', into: 'crm:zzzz9999/decision/x-9', by: 'Owner A', at: AT })[0].record.closed.into, 'crm:zzzz9999/decision/x-9');
  assert.throws(() => crm.closeDecisionFiles(v, 'o-1', { reason: 'merged', into: ME, by: 'Owner A', at: AT }), /merged needs/, 'not into itself');
  assert.throws(() => crm.closeDecisionFiles(v, 'o-1', { reason: 'merged', into: 'crm:zzzz9999/task/x', by: 'Owner A', at: AT }), /merged needs/, 'a ref to a decision only');
});
