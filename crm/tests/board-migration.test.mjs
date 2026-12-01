// Board items, one file each: the readers take both layouts, and boardMigration is a pure dry run (cl-1.crm.ontologist,
// 1 Dec 2026). Made-up items only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const j = (x) => JSON.stringify(x), AT = '2026-12-01T16:00:00Z';
const opts = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];
const old = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'crm/stages.json': j({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'Asked' }, { id: 'talking', name: 'Working' }, { id: 'proposal', name: 'Waiting on Owner' }, { id: 'won', name: 'Done', done: true }, { id: 'parked', name: 'Parked' }] }),
  'orgs/org-team01/org.json': j({ schema: 'crm.org/1', id: 'org-team01', name: 'Example team', kind: 'community' }),
  'people/p-owner/person.json': j({ schema: 'crm.person/1', id: 'p-owner', name: 'Owner A (made up)', emails: ['owner-a@example.com'], org: 'org-team01', type: 'team' }),
  'orgs/org-task0001/org.json': j({ schema: 'crm.org/1', id: 'org-task0001', name: 'Task: draw the welcome page', kind: 'other', added_by: 'pm', added_at: AT }),
  'crm/leads/org-task0001.json': j({ schema: 'crm.lead/1', org: 'org-task0001', stage: 'proposal', owner: 'Owner A', owner_id: 'p-owner', next_step: 'Owner A looks at it', next_step_due: '2026-12-05', updated_at: AT, refs: ['crm:abcd1234/decision/org-dec00001'] }),
  'orgs/org-dec00001/org.json': j({ schema: 'crm.org/1', id: 'org-dec00001', name: 'Decision: keep contacts in the browser', kind: 'other', added_by: 'pm', added_at: AT }),
  'crm/leads/org-dec00001.json': j({ schema: 'crm.lead/1', org: 'org-dec00001', stage: 'proposal', owner: 'Owner A', owner_id: 'p-owner', next_step: 'Owner A decides', next_step_due: '2026-12-04', updated_at: AT }),
  'crm/decisions/org-dec00001.json': j({ schema: 'crm.decision/1', org: 'org-dec00001', question: 'Keep contacts in the browser?', options: opts, asked_at: AT }),
  'orgs/org-dec00002/org.json': j({ schema: 'crm.org/1', id: 'org-dec00002', name: 'Decision: a parked one', kind: 'other' }),
  'crm/leads/org-dec00002.json': j({ schema: 'crm.lead/1', org: 'org-dec00002', stage: 'parked', owner: 'Owner A', updated_at: '2026-12-01T12:00:00Z' }),
  'crm/decisions/org-dec00002.json': j({ schema: 'crm.decision/1', org: 'org-dec00002', question: 'Parked?', options: opts, title: 'A parked one' }),
  'crm/comments/c-1.json': j({ schema: 'crm.comment/1', id: 'c-1', on: { type: 'lead', id: 'org-task0001' }, kind: 'comment', text: 'Started.', by: 'Owner A', at: AT, refs: ['crm:abcd1234/org/org-dec00001'] }),
});

test('the readers take both layouts, and writers keep a record where it is', () => {
  const files = { ...old(), 'board/tasks/t-new.json': j({ schema: 'crm.task/1', id: 't-new', title: 'New', stage: 'asked', owner: 'Owner A', updated_at: AT }),
    'board/decisions/dec00009.json': j({ schema: 'crm.decision/1', id: 'dec00009', question: 'On its own?', options: opts, title: 'A decision on its own' }) };
  const v = crm.readVault(files);
  assert.deepEqual(crm.checkCrm(v), []);
  assert.ok(crm.decisionFor(v, 'dec00009') && crm.decisionFor(v, 'org-dec00001'));
  assert.equal(crm.taskPath(v, 't-new'), 'board/tasks/t-new.json');
  assert.equal(crm.taskPath(v, 't-other'), 'crm/tasks/t-other.json', 'old layout: new tasks still go to crm/tasks/');
  assert.equal(crm.decisionPath(v, 'org-dec00001'), 'crm/decisions/org-dec00001.json');
  assert.equal(crm.answerFiles(v, 'dec00009', { option: 'yes', by: 'Owner A', at: AT, source: { words: 'yes', session: 'https://claude.ai/code/session_0123456789' } })[0].path, 'board/decisions/dec00009.json');
  const nv = crm.readVault({ ...files, 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', layout: 'board/1' }) });
  assert.equal(crm.taskPath(nv, 't-other'), 'board/tasks/t-other.json', 'board/1: new tasks go to board/');
});

test('boardMigration is a dry run: one file per item, stages mapped, comments and refs follow, the views agree', () => {
  const files = old(), before = JSON.stringify(files);
  const r = crm.boardMigration(files, { at: AT });
  assert.equal(JSON.stringify(files), before, 'nothing in the input changed');
  assert.deepEqual(Object.keys(r.write).sort(), ['board/decisions/org-dec00001.json', 'board/decisions/org-dec00002.json', 'board/tasks/org-task0001.json', 'crm/comments/c-1.json', 'manifest.json', 'orgs/org-team01.json', 'people/p-owner.json']);
  const t = JSON.parse(r.write['board/tasks/org-task0001.json']);
  assert.deepEqual([t.title, t.stage, t.waiting_on, t.owner_id, t.refs[0]], ['draw the welcome page', 'waiting', 'Owner', 'p-owner', 'crm:abcd1234/decision/org-dec00001']);
  const d1 = JSON.parse(r.write['board/decisions/org-dec00001.json']), d2 = JSON.parse(r.write['board/decisions/org-dec00002.json']);
  assert.deepEqual([d1.id, d1.org, d1.title, d1.decider, d1.due], ['org-dec00001', undefined, 'keep contacts in the browser', 'p-owner', '2026-12-04']);
  assert.equal(d2.parked_at, '2026-12-01T12:00:00Z');
  const c = JSON.parse(r.write['crm/comments/c-1.json']);
  assert.deepEqual([c.on, c.refs[0]], [{ type: 'task', id: 'org-task0001' }, 'crm:abcd1234/decision/org-dec00001']);
  assert.ok(r.remove.includes('orgs/org-task0001/org.json') && r.remove.includes('crm/leads/org-dec00001.json') && r.remove.includes('crm/decisions/org-dec00002.json'));
  assert.equal(r.after.org_folders, 0);
  assert.deepEqual(r.problems, []);
  const a = crm.readVault(r.files, { vault_id: 'abcd1234' }), b = crm.readVault(files, { vault_id: 'abcd1234' });
  assert.deepEqual(crm.checkCrm(a), []);
  assert.deepEqual(crm.decisionQueue(a, Date.parse(AT)).map((x) => x.id), crm.decisionQueue(b, Date.parse(AT)).map((x) => x.id));
  const who = { name: 'Owner A', person: 'p-owner' };
  assert.deepEqual(crm.waitingOn(a, who).flows.decision.map((x) => x.id), ['org-dec00001']);
  assert.deepEqual(crm.waitingOn(a, { name: 'Owner A' }).flows.task.map((x) => x.id), ['org-task0001']);
  assert.ok(crm.boardLayout(a));
  assert.throws(() => crm.boardMigration(files, {}), /needs the time/);
});

test('a done board item whose decision has no answer is named, not guessed', () => {
  const files = old();
  files['crm/leads/org-dec00001.json'] = j({ ...JSON.parse(files['crm/leads/org-dec00001.json']), stage: 'won' });
  assert.match(crm.boardMigration(files, { at: AT }).problems.join(), /org-dec00001: its board item is done but the decision has no answer/);
});

test('a new decision goes where the layout says: crm/decisions/ without it, board/decisions/ with board/1', () => {
  const v = crm.readVault(old());
  assert.equal(crm.decisionPath(v, 'dec00052'), 'crm/decisions/dec00052.json');
  assert.equal(crm.decisionPath(v, 'org-dec00001'), 'crm/decisions/org-dec00001.json', 'a stored decision stays where it is');
  const nv = crm.readVault({ ...old(), 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', layout: 'board/1' }) });
  assert.equal(crm.decisionPath(nv, 'dec00052'), 'board/decisions/dec00052.json');
  assert.equal(crm.decisionPath(nv, 'org-dec00001'), 'crm/decisions/org-dec00001.json', 'until the migration moves it');
  assert.equal(crm.closeDecisionFiles(v, 'org-dec00001', { reason: 'withdrawn', by: 'Owner A', at: AT })[0].path, 'crm/decisions/org-dec00001.json');
});

test('taskFromBoardItem and boardMigration say the same of a board item (cl-1.crm.admin-dev)', () => {
  const files = old();
  files['crm/stages.json'] = j({ schema: 'crm.stages/1', stages: ['New', 'Contacted', 'Talking', 'Proposal', 'Won', 'Parked'].map((n) => ({ id: n.toLowerCase(), name: n })) });
  for (const stage of ['new', 'contacted', 'talking', 'proposal', 'won', 'parked']) {
    files['crm/leads/org-task0001.json'] = j({ ...JSON.parse(old()['crm/leads/org-task0001.json']), stage });
    const v = crm.readVault(files), one = crm.taskFromBoardItem(v, 'org-task0001', { at: AT }).files[0].record;
    const all = JSON.parse(crm.boardMigration(files, { at: AT }).write['board/tasks/org-task0001.json']);
    assert.deepEqual([one.id, one.title, one.stage, one.waiting_on], [all.id, all.title, all.stage, all.waiting_on], stage);
  }
});
