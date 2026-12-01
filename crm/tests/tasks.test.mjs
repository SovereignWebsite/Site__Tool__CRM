// One vocabulary for the CRM (org-task0015): tasks apart from companies, decisions about a task, and the warning for a decision
// still on a task held as a company. Made-up records only. By cl-1.crm.ontologist, 1 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const AT = '2026-12-01T13:00:00Z', j = (x) => JSON.stringify(x);
// A team vault as it is today: one real company, and one task held as a company plus a lead on task stages.
const teamVault = () => crm.readVault({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'crm/stages.json': j({ schema: 'crm.stages/1', stages: [{ id: 'asked', name: 'Asked' }, { id: 'working', name: 'Working' }, { id: 'waiting-d', name: 'Waiting on Owner A' }, { id: 'done', name: 'Done' }, { id: 'parked', name: 'Parked' }] }),
  'orgs/o-0a0b0c0d/org.json': j({ schema: 'crm.org/1', id: 'o-0a0b0c0d', name: 'Example Ltd', domain: 'example.com', kind: 'prospect', added_by: 'Owner A', added_at: AT }),
  'people/p-01020304/person.json': j({ schema: 'crm.person/1', id: 'p-01020304', name: 'Ada Example', first: 'Ada', emails: ['ada@example.com'], org: 'o-0a0b0c0d', added_by: 'Owner A', added_at: AT }),
  'orgs/org-task0099/org.json': j({ schema: 'crm.org/1', id: 'org-task0099', name: 'Write the glossary', kind: 'other', added_by: 'Conductor', added_at: '2026-12-01T12:00:00Z' }),
  'crm/leads/org-task0099.json': j({ schema: 'crm.lead/1', org: 'org-task0099', stage: 'waiting-d', owner: 'Ontologist', next_step: 'Pick the words', next_step_due: '2026-12-03', updated_at: AT }),
  'crm/decisions/org-task0099.json': j({ schema: 'crm.decision/1', org: 'org-task0099', question: 'Parked or Paused?', options: [{ id: 'parked', label: 'Parked' }, { id: 'paused', label: 'Paused' }], asked_by: 'Ontologist', asked_at: AT }),
});

test('a task held as a company moves to crm.task/1, with its decision', () => {
  const v = teamVault();
  assert.deepEqual(crm.checkCrm(v), []);
  assert.ok(crm.crmWarnings(v).some((w) => /decision org-task0099: is about a task held as a company/.test(w)));
  const { files, remove } = crm.taskFromBoardItem(v, 'org-task0099', { at: AT });
  const task = files.find((f) => f.path === 'crm/tasks/org-task0099.json').record;
  assert.equal(task.stage, 'waiting'); assert.equal(task.waiting_on, 'Owner A'); assert.equal(task.id, 'org-task0099'); assert.equal(task.was, undefined);
  assert.equal(task.created_at, '2026-12-01T12:00:00Z'); assert.equal(task.next_step_due, '2026-12-03');
  assert.equal(files.find((f) => f.path === 'crm/decisions/org-task0099.json').record.task, 'org-task0099');
  assert.deepEqual(remove, ['orgs/org-task0099/org.json', 'crm/leads/org-task0099.json']);
  // Apply it: the task is gone from the companies, the decision is about the task, and answering it does not mark a deal won.
  const raw = Object.fromEntries(Object.entries({ ...files.reduce((m, f) => ({ ...m, [f.path]: f.text }), {}) }));
  const before = {
    'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
    'orgs/o-0a0b0c0d/org.json': j(v.orgs[0]), 'people/p-01020304/person.json': j(v.people[0]),
  };
  const w = crm.readVault({ ...before, ...raw });
  assert.deepEqual(crm.checkCrm(w), []);
  assert.equal(w.orgs.length, 1);
  assert.equal(crm.taskBoard(w, Date.parse(AT))[0].id, 'org-task0099');
  const answered = crm.answerFiles(w, 'org-task0099', { option: 'parked', by: 'Owner A', at: AT });
  assert.deepEqual(answered.map((f) => f.path), ['crm/decisions/org-task0099.json', 'crm/tasks/org-task0099.json']);
  assert.equal(answered[1].record.stage, 'done');
  assert.equal(crm.decisionGraph(w, 'org-task0099').center.name, 'Write the glossary');
});

test('a company with people is not turned into a task', () => {
  assert.throws(() => crm.taskFromBoardItem(teamVault(), 'o-0a0b0c0d', { at: AT }), /it is a company, not a task/);
});

test('a decision is on its own (id), or about a company or a task: exactly one', () => {
  const v = teamVault();
  const d = { schema: 'crm.decision/1', org: 'o-0a0b0c0d', task: 'x', question: 'q', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] };
  assert.match(crm.checkDecision(v, d).join(), /needs exactly one of id \(a decision on its own\), org or task/);
  assert.match(crm.checkDecision(v, { ...d, org: undefined, task: undefined }).join(), /needs exactly one of/);
  assert.deepEqual(crm.checkDecision(v, { ...d, org: undefined, task: undefined, id: 'dec00051' }), []);
  assert.match(crm.checkDecision(v, { ...d, org: undefined, task: undefined, id: 'dec00051', parked_at: 'soon' }).join(), /parked_at is an ISO time/);
});

test('only one stage may be marked done', () => {
  const v = teamVault();
  const w = { ...v, stages: v.stages.map((s) => (s.id === 'done' || s.id === 'parked' ? { ...s, done: true } : s)) };
  assert.ok(crm.checkCrm(w).includes('stages: more than one stage marked done'));
});

test('task times are written in whole seconds', () => {
  const [f] = crm.taskFile(teamVault(), { id: 'task0100', title: 'Made up', owner: 'Owner A', at: '2026-12-01T13:00:00.123Z' });
  assert.equal(f.record.updated_at, '2026-12-01T13:00:00Z');
});
