// One id from a repository objective to vault records and commits (org-task0045 part 3). Made-up records, a made-up git
// repository in a temporary folder. By cl-1.crm.ontologist, 1 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import * as crm from '../model/crm.mjs';
import { driftCheck } from '../tools/drift-check.mjs';

const AT = '2026-12-01T15:00:00Z', j = (x) => JSON.stringify(x);
const OBJ = 'gh:example/Site__Example/docs/objectives.json#public-crm';
const files = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'crm/initiatives/i-1.json': j({ schema: 'crm.initiative/1', id: 'i-1', title: 'A public CRM', owner: 'Owner A', stage: 'open', refs: [OBJ], updated_at: AT }),
  'crm/tasks/t-1.json': j({ schema: 'crm.task/1', id: 't-1', title: 'Made up', stage: 'working', owner: 'Owner A', initiative: 'i-1', refs: ['git:example/Site__Example@abc1234'], updated_at: AT }),
  'crm/tasks/t-2.json': j({ schema: 'crm.task/1', id: 't-2', title: 'Also made up', stage: 'asked', owner: 'Owner A', refs: ['crm:abcd1234/task/t-nope', 'not a ref'], updated_at: AT }),
});

test('the three kinds of ref parse and format back the same', () => {
  for (const s of ['crm:abcd1234/task/t-1', 'git:example/Site__Example@abc1234', OBJ]) assert.equal(crm.formatRef(crm.parseRef(s)), s);
  for (const s of ['crm:abcd1234/planet/x', 'git:a/b@xyz', 'gh:a/b/../etc#x', '', 'crm:AB/task/x']) assert.equal(crm.parseRef(s), null, s);
});

test('CRM-Item trailers are read from the trailer block only', () => {
  const msg = 'Do the thing\n\nCRM-Item: crm:x/task/y in prose is not a trailer\n\nAgent: a@b.c\nCRM-Item: crm:abcd1234/task/t-1\nCRM-Item: ' + OBJ + '\n';
  assert.deepEqual(crm.commitRefs(msg), ['crm:abcd1234/task/t-1', OBJ]);
});

test('refs warn when malformed or pointing at nothing here; the index joins objective, initiative, tasks and commits', () => {
  const v = crm.readVault(files(), { vault_id: 'abcd1234' });
  assert.deepEqual(crm.checkCrm(v), []);
  const w = crm.crmWarnings(v).join('\n');
  assert.match(w, /task t-2: crm:abcd1234\/task\/t-nope names no record in this vault/);
  assert.match(w, /task t-2: "not a ref" is not a ref/);
  assert.equal(crm.refExists(v, 'crm:abcd1234/task/t-1'), true);
  assert.equal(crm.refExists(v, 'crm:zzzz9999/task/t-1'), null, 'another vault is not judged');
  const idx = crm.refIndex(v);
  assert.deepEqual(idx[OBJ], ['crm:abcd1234/initiative/i-1', 'crm:abcd1234/task/t-1']);
  assert.deepEqual(idx['git:example/Site__Example@abc1234'], ['crm:abcd1234/task/t-1']);
});

test('docs/objectives.json is checked', () => {
  assert.deepEqual(crm.checkObjectives({ schema: 'crm.objectives/1', repo: 'example/Site__Example', objectives: [{ id: 'public-crm', title: 'A public CRM', status: 'open', refs: ['crm:abcd1234/initiative/i-1'] }] }), []);
  const e = crm.checkObjectives({ schema: 'crm.objectives/1', repo: 'nope', objectives: [{ id: 'a b', title: '', status: 'maybe' }, { id: 'x', title: 'X', status: 'open' }, { id: 'x', title: 'X', status: 'open' }] }).join('\n');
  for (const s of ['repo is not owner/repo', 'objective a b: id is not an anchor', 'no title', 'status is not', 'objective x: duplicate']) assert.ok(e.includes(s), s);
});

test('the drift check reads CRM-Item trailers from a repository and reports ones that name nothing in the vault', async () => {
  const vault = mkdtempSync(join(tmpdir(), 'refs-vault-'));
  for (const [p, t] of Object.entries(files())) { mkdirSync(dirname(join(vault, p)), { recursive: true }); writeFileSync(join(vault, p), t); }
  const repo = mkdtempSync(join(tmpdir(), 'refs-git-'));
  const g = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=x', '-c', 'user.email=x@x.invalid', '-c', 'commit.gpgsign=false', ...a]);
  g('init', '-q'); g('commit', '-q', '--allow-empty', '-m', 'one\n\nCRM-Item: crm:abcd1234/task/t-1'); g('commit', '-q', '--allow-empty', '-m', 'two\n\nCRM-Item: crm:abcd1234/task/t-gone');
  const { found, notes } = await driftCheck({ sources: null, vault, vault_id: 'abcd1234', git: repo });
  assert.ok(found.some((f) => /CRM-Item crm:abcd1234\/task\/t-gone names no record in abcd1234/.test(f)), found.join('\n'));
  assert.ok(!found.some((f) => /t-1 names no record/.test(f)));
  assert.ok(notes.some((n) => /2 CRM-Item trailer/.test(n)));
});

test("a lead's refs are checked and indexed, and a board item's refs survive its move to a task (cl-1.crm.pm)", () => {
  const f = files();
  f['orgs/org-task0009/org.json'] = j({ schema: 'crm.org/1', id: 'org-task0009', name: 'Write the objectives', kind: 'other', added_by: 'Owner A', added_at: AT });
  f['crm/leads/org-task0009.json'] = j({ schema: 'crm.lead/1', org: 'org-task0009', stage: 'new', owner: 'Owner A', refs: [OBJ, 'bad ref'], updated_at: AT });
  const v = crm.readVault(f, { vault_id: 'abcd1234' });
  assert.match(crm.crmWarnings(v).join('\n'), /lead org-task0009: "bad ref" is not a ref/);
  assert.ok(crm.refIndex(v)[OBJ].includes('crm:abcd1234/lead/org-task0009'));
  const { files: out } = crm.taskFromBoardItem(v, 'org-task0009', { at: AT });
  assert.deepEqual(out[0].record.refs, [OBJ, 'bad ref']);
  // taskFile keeps refs it is not given, and drops them when given an empty list.
  const w = crm.readVault({ ...f, [out[0].path]: out[0].text }, { vault_id: 'abcd1234' });
  assert.deepEqual(crm.taskFile(w, { ...out[0].record, stage: 'done', refs: undefined, at: AT })[0].record.refs, [OBJ, 'bad ref']);
  assert.equal(crm.taskFile(w, { ...out[0].record, refs: [], at: AT })[0].record.refs, undefined);
});
