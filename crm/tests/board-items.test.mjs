// The site's pages read board items the same in both layouts (board-items.mjs, for the ontologist's AE and Dinis's
// board refactor). The old layout's items, then the model's own boardMigration of them. Made-up items only.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';
import * as BI from '../site/board-items.mjs';

const j = (x) => JSON.stringify(x), AT = '2026-12-01T16:00:00Z', opts = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];
const old = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'crm/stages.json': j({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'Asked' }, { id: 'talking', name: 'Working' }, { id: 'proposal', name: 'Waiting on Owner' }, { id: 'won', name: 'Done', done: true }, { id: 'parked', name: 'Parked' }] }),
  'orgs/o01/org.json': j({ schema: 'crm.org/1', id: 'o01', name: 'Example company (made up)', kind: 'customer' }),
  'crm/leads/o01.json': j({ schema: 'crm.lead/1', org: 'o01', stage: 'talking', owner: 'Owner A', updated_at: AT }),
  'crm/decisions/o01.json': j({ schema: 'crm.decision/1', org: 'o01', question: 'Offer a pilot?', options: opts }),
  'orgs/org-task0001/org.json': j({ schema: 'crm.org/1', id: 'org-task0001', name: 'Task: draw the welcome page', kind: 'other', added_at: AT }),
  'crm/leads/org-task0001.json': j({ schema: 'crm.lead/1', org: 'org-task0001', stage: 'talking', owner: 'Owner A', next_step: 'Owner A looks at it', next_step_due: '2026-12-05', updated_at: AT }),
  'orgs/org-dec00001/org.json': j({ schema: 'crm.org/1', id: 'org-dec00001', name: 'Decision: keep contacts in the browser', kind: 'other', added_at: AT }),
  'crm/leads/org-dec00001.json': j({ schema: 'crm.lead/1', org: 'org-dec00001', stage: 'proposal', owner: 'Owner A', updated_at: AT }),
  'crm/decisions/org-dec00001.json': j({ schema: 'crm.decision/1', org: 'org-dec00001', question: 'Keep contacts in the browser?', options: opts, asked_at: AT }),
});
const deps = { boardLayout: crm.boardLayout, boardMigration: crm.boardMigration, readVault: crm.readVault, at: AT };

test('board items: the same companies, tasks and decision homes before and after the move to board/', () => {
  const a = crm.readVault(old()), b = crm.readVault(crm.boardMigration(old(), { at: AT }).files);
  assert.ok(!crm.boardLayout(a) && crm.boardLayout(b));
  const orgs = (v) => BI.companiesOnly(v, deps).orgs.map((o) => o.id), board = (v) => crm.leadBoard(BI.companiesOnly(v, deps), Date.parse(AT)).map((r) => r.org);
  assert.deepEqual(orgs(a), ['o01']); assert.deepEqual(orgs(b), ['o01']);
  assert.deepEqual(board(a), board(b));
  const view = (v, f) => BI.boardView(f, v, deps), oa = old(), ob = crm.boardMigration(old(), { at: AT }).files;
  const tasks = (v, f) => view(v, f).tasks.map((t) => [t.id, t.title, t.stage, t.next_step]);
  assert.deepEqual(tasks(a, oa), [['org-task0001', 'draw the welcome page', 'working', 'Owner A looks at it']]);
  assert.deepEqual(tasks(a, oa), tasks(b, ob));
  assert.equal(view(b, ob), b, 'a board/1 vault is read as it is');
  for (const v of [a, b]) {
    assert.equal(BI.decisionHome(v, 'o01', crm.decisionFor), '#/company/o01');
    assert.equal(BI.decisionHome(v, 'org-dec00001', crm.decisionFor), '#/decision/org-dec00001');
  }
  const title = (v, f) => crm.decisionQueue(v, Date.parse(AT)).map((x) => [x.id, x.d.title || crm.decisionFor(view(v, f), x.id)?.title || x.d.question]);
  const title_ = (v, f) => title(v, f);
  assert.deepEqual(title_(a, oa), title_(b, ob));
  assert.deepEqual(title_(a, oa).find((x) => x[0] === 'org-dec00001'), ['org-dec00001', 'keep contacts in the browser']);
  assert.equal(BI.companiesOnly(b, deps), b, 'a board/1 vault comes back as it is');
});
test('board items: ids', () => {
  assert.ok(BI.isBoardTaskId('org-task0063') && BI.isBoardDecisionId('org-dec00048') && !BI.isBoardItemId('o01') && !BI.isBoardItemId('org-team01'));
});
