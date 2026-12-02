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
  ok({ key_ref: 'SovereignWebsite/Site__Tool__CRM:crm/team/keys/cl-1-crm-example-sovereignwebsite.json' });
  ok({ key_ref: 'AgentiCCells/AgentiCCells__Cell__Email:team/keys/crm-example.json' });
  ok({ key_ref: 'team/keys/crm-example.json' });
  bad({ key_ref: 'crm/team/keys/../x.json' }, /key_ref is not/);
  bad({ key_ref: 'other/keys/x.json' }, /key_ref is not/);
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

test("an agent's picture: an .svg beside the profile, a line of alt text and the picture in words", () => {
  const pic = { file: 'cl-1.crm.example.svg', alt: 'How work flows through the example agent', text: 'A request comes in, the agent writes a patch, and its keeper lands it.' };
  assert.deepEqual(crm.checkTeamMember(agent({ picture: pic })), []);
  const bad = (x, re) => assert.match(crm.checkTeamMember(agent(x)).join('\n'), re);
  bad({ picture: { ...pic, file: '../x.svg' } }, /picture.file is not an .svg path/);
  bad({ picture: { ...pic, file: '/x.svg' } }, /picture.file is not an .svg path/);
  bad({ picture: { ...pic, file: 'x.png' } }, /picture.file is not an .svg path/);
  bad({ picture: { ...pic, text: undefined } }, /picture.text is not the picture in words/);
  bad({ picture: { ...pic, alt: '<b>x</b>' } }, /picture.alt is not one plain line/);
  bad({ picture: { ...pic, href: 'x' } }, /picture is not \{ file, alt, text \}/);
  assert.match(crm.checkTeamMember(person({ picture: pic })).join(), /picture is for an agent's profile only/);
  assert.equal(crm.unsafeSvg('<svg><rect width="1"/></svg>'), false);
  for (const x of ['<svg><script>x</script></svg>', '<svg onload="x()"></svg>', '<svg><a href="javascript:x()"/></svg>', '<svg><foreignObject/></svg>']) assert.equal(crm.unsafeSvg(x), true, x);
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
  const pic = (file) => ({ file, alt: 'A picture', text: 'The picture in words.' });
  writeFileSync(join(dir, 'cl-1.crm.good.json'), JSON.stringify(agent({ id: 'cl-1.crm.good', picture: pic('good.svg') })));
  writeFileSync(join(dir, 'good.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>');
  writeFileSync(join(dir, 'cl-1.crm.bad.json'), JSON.stringify(agent({ id: 'cl-1.crm.bad', picture: pic('bad.svg') })));
  writeFileSync(join(dir, 'bad.svg'), '<svg onload="x()"></svg>');
  writeFileSync(join(dir, 'cl-1.crm.gone.json'), JSON.stringify(agent({ id: 'cl-1.crm.gone', picture: pic('gone.svg') })));
  const { drift } = await driftCheck({ sources: src });
  const d = drift.filter((x) => x.includes('site/data/team'));
  assert.ok(!d.some((x) => x.startsWith('site/data/team/cl-1.crm.example.json')), d.join('\n'));
  assert.ok(d.some((x) => /owner-a\.json: .*no consent/.test(x)), d.join('\n'));
  assert.ok(d.some((x) => /wrong\.json: not named after its id/.test(x)), d.join('\n'));
  assert.ok(!d.some((x) => x.startsWith('site/data/team/cl-1.crm.good.json')), d.join('\n'));
  assert.ok(d.some((x) => /cl-1\.crm\.bad\.json: picture bad\.svg holds script: refused/.test(x)), d.join('\n'));
  assert.ok(d.some((x) => /cl-1\.crm\.gone\.json: picture gone\.svg is not there/.test(x)), d.join('\n'));
  assert.ok(!drift.some((x) => /team member kinds/.test(x)), 'model and schema agree');
});
