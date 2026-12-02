// crm.team-member/1: a public profile on the team page (org-task0090; cl-1.crm.ontologist, 2 Dec 2026). Made-up people only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const agent = (x = {}) => ({ schema: 'crm.team-member/1', id: 'cl-1.crm.example', kind: 'agent', name: 'cl-1.crm.example', role: 'An example agent',
  line: 'Keeps an example in order.', experience: [{ at: '2026-12-02', what: 'Wrote an example record', ref: 'Site__Tool__CRM 0000000' }],
  how: 'Sends patches; its keeper lands them.', key_ref: 'SovereignWebsite/Site__Agent__Example:site/keys/cl-1.crm.example.json', sources: ['role.md in its area'], ...x });
const person = (x = {}) => ({ schema: 'crm.team-member/1', id: 'owner-a', kind: 'person', name: 'Owner A', role: 'Founder', key_ref: 'pki.sgit.ai:sha256:0123456789abcdef',
  consent: { by: 'Owner A', at: '2026-12-02T13:20Z' }, photo: { file: 'team/owner-a.jpg', credit: 'Owner A' },
  contact: [{ label: 'Email', value: 'owner.a@example.com', consent: { by: 'Owner A', at: '2026-12-02' } }], sources: ['their own words, 2 Dec 2026'], ...x });

test('an agent profile points at its key and cites its sources', () => {
  const ok = (x) => assert.deepEqual(crm.checkTeamMember(agent(x)), []);
  const bad = (x, re) => assert.match(crm.checkTeamMember(agent(x)).join('\n'), re);
  ok({});
  ok({ key_ref: 'pki.sgit.ai:sha256:0123456789abcdef', web_summit: 'Not there: began on 1 Dec 2026.' });
  bad({ key_ref: 'sha256:0123456789abcdef' }, /key_ref is not/);
  bad({ sources: [] }, /sources is not a list of at least one/);
  bad({ sources: undefined }, /sources is not a list of at least one/);
  bad({ experience: [{ at: '2026-12-02', what: 'x' }] }, /no ref/);
  bad({ experience: [{ at: 'yesterday', what: 'x', ref: 'y' }] }, /at is not a day or an ISO time/);
  bad({ how: 'see https://claude.ai/code/session_0123456789abcdef' }, /holds a session link/);
  bad({ sources: ['session_0123456789abcdef'] }, /holds a session link/);
  bad({ name: '<b>x</b>' }, /name is not plain text/);
  bad({ kind: 'human' }, /kind is not person or agent/);
  bad({ key: ['-----BEGIN', 'PUBLIC', 'KEY-----'].join(' ') }, /field key is not known[\s\S]*holds a key/);
  bad({ photo: { file: 'team/x.jpg' } }, /photo needs its credit/);
  bad({ photo: { file: '../x.jpg', credit: 'x' } }, /photo.file is not an image path/);
  bad({ id: 'Example Agent' }, /id is not a short name/);
});

test("a person is listed only on their own yes, and so is each of their contacts", () => {
  assert.deepEqual(crm.checkTeamMember(person()), []);
  assert.match(crm.checkTeamMember(person({ consent: undefined })).join(), /no consent: a person is listed only on their own yes/);
  assert.match(crm.checkTeamMember(person({ consent: { by: 'Owner A' } })).join(), /consent is not \{ by, at \}/);
  assert.match(crm.checkTeamMember(person({ contact: [{ label: 'Email', value: 'owner.a@example.com' }] })).join(), /a person's contact needs their consent/);
  assert.match(crm.checkTeamMember(person({ contact: [{ label: 'Email', value: 'x', consent: { by: 'Owner A', at: '2026-12-02' }, note: 'x' }] })).join(), /is not \{ label, value, consent\? \}/);
});

test('the drift check reads site/data/team and checks each file name', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { driftCheck } = await import('../tools/drift-check.mjs');
  const src = mkdtempSync(join(tmpdir(), 'team-src-')), dir = join(src, 'site', 'data', 'team');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'cl-1.crm.example.json'), JSON.stringify(agent()));
  writeFileSync(join(dir, 'owner-a.json'), JSON.stringify(person({ consent: undefined })));
  writeFileSync(join(dir, 'wrong.json'), JSON.stringify(agent()));
  const { drift } = await driftCheck({ sources: src });
  const d = drift.filter((x) => x.includes('site/data/team'));
  assert.ok(!d.some((x) => x.startsWith('site/data/team/cl-1.crm.example.json')), d.join('\n'));
  assert.ok(d.some((x) => /owner-a\.json: .*no consent/.test(x)), d.join('\n'));
  assert.ok(d.some((x) => /wrong\.json: not named after its id/.test(x)), d.join('\n'));
  assert.ok(!drift.some((x) => /team member kinds/.test(x)), 'model and schema agree');
});
