// Comments, initiatives, claims and telling tagged people (org-task0025). Made-up people on reserved domains only.
// By cl-1.crm.ontologist, 1 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const AT = '2026-12-01T14:00:00Z', j = (x) => JSON.stringify(x);
const base = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'orgs/o-0a0b0c0d/org.json': j({ schema: 'crm.org/1', id: 'o-0a0b0c0d', name: 'Example Ltd', domain: 'example.com', kind: 'prospect', added_by: 'Owner A', added_at: AT }),
  'crm/leads/o-0a0b0c0d.json': j({ schema: 'crm.lead/1', org: 'o-0a0b0c0d', stage: 'talking', owner: 'Owner A', updated_at: AT }),
  'people/p-ada/person.json': j({ schema: 'crm.person/1', id: 'p-ada', name: 'Ada Example', emails: ['ada@example.com'], org: 'o-0a0b0c0d', type: 'team', alias: 'ada.human', added_by: 'Owner A', added_at: AT }),
  'people/p-bot/person.json': j({ schema: 'crm.person/1', id: 'p-bot', name: 'helper.crm', emails: [], org: 'o-0a0b0c0d', type: 'agent', alias: 'helper.crm', added_by: 'Owner A', added_at: AT }),
  'people/p-cy/person.json': j({ schema: 'crm.person/1', id: 'p-cy', name: 'Cy Example', emails: ['cy@example.org'], org: 'o-0a0b0c0d', added_by: 'Owner A', added_at: AT }),
});
const write = (files, fs) => { for (const f of fs) files[f.path] = f.text; return crm.readVault(files); };

test('the nine steps: lead, initiative, tasks, claims, tags, comments, a blocker and a call, all checked', () => {
  const files = base(); let v = crm.readVault(files);
  assert.deepEqual(crm.checkCrm(v), []); assert.deepEqual(crm.crmWarnings(v), []);
  // 2. An initiative, and the lead joins it.
  v = write(files, crm.initiativeFile(v, { id: 'i-0001', title: 'Pilot in Q1', owner: 'Owner A', tagged: ['p-ada'], at: AT }));
  v = write(files, crm.leadInitiativesFile(v, 'o-0a0b0c0d', { add: ['i-0001'], at: AT }));
  assert.deepEqual(v.leads[0].initiatives, ['i-0001']); assert.equal(v.leads[0].stage, 'talking');
  // 4 and 5. Tasks: one done, one booked; 7. claimed by an agent.
  v = write(files, crm.taskFile(v, { id: 't-0001', title: 'Send the deck', owner: 'Owner A', about: 'o-0a0b0c0d', initiative: 'i-0001', stage: 'done', at: AT }));
  v = write(files, crm.taskFile(v, { id: 't-0002', title: 'Demo call', owner: 'Owner A', about: 'o-0a0b0c0d', scheduled_for: '2026-12-04T10:00:00Z', tagged: ['p-cy'], at: AT }));
  v = write(files, crm.claimTaskFile(v, 't-0002', { person: 'p-bot', at: '2026-12-01T14:05:00Z' }));
  const t2 = v.tasks.find((t) => t.id === 't-0002');
  assert.equal(t2.owner, 'helper.crm'); assert.equal(t2.owner_id, 'p-bot'); assert.equal(t2.stage, 'accepted');
  assert.equal(t2.scheduled_for, '2026-12-04T10:00:00Z'); assert.deepEqual(t2.tagged, ['p-cy']);
  assert.deepEqual(t2.history.map((h) => [h.stage, h.owner, h.by]), [['asked', 'Owner A', 'Owner A'], ['accepted', 'helper.crm', 'helper.crm']]);
  assert.throws(() => crm.claimTaskFile(v, 't-0002', { person: 'p-bot', at: AT }), /already has this task/);
  // 8. A blocker on the lead with a call request, then the call booked, then the blocker resolved.
  v = write(files, crm.commentFile(v, { id: 'c-0001', on: { type: 'lead', id: 'o-0a0b0c0d' }, kind: 'blocker', text: 'Waiting on their security review', by: 'Ada Example', by_id: 'p-ada', tagged: ['p-bot'], at: '2026-12-01T14:10:00.500Z' }));
  v = write(files, crm.commentFile(v, { id: 'c-0002', on: { type: 'lead', id: 'o-0a0b0c0d' }, kind: 'call', text: 'Can we talk it through?', by: 'helper.crm', by_id: 'p-bot', reply_to: 'c-0001', call: { with: ['p-ada', 'p-cy'], slots: ['2026-12-02T09:00:00Z'] }, at: '2026-12-01T14:11:00Z' }));
  assert.equal(v.comments.find((c) => c.id === 'c-0001').at, '2026-12-01T14:10:00Z', 'written in whole seconds');
  assert.deepEqual(crm.openBlockers(v, 'lead', 'o-0a0b0c0d').map((c) => c.id), ['c-0001']);
  assert.deepEqual(crm.openCalls(v, 'lead', 'o-0a0b0c0d').map((c) => c.id), ['c-0002']);
  v = write(files, crm.commentFile(v, { id: 'c-0003', on: { type: 'lead', id: 'o-0a0b0c0d' }, kind: 'comment', text: 'Booked for Tuesday', by: 'Ada Example', reply_to: 'c-0002', call: { with: ['p-ada', 'p-cy'], booked: '2026-12-02T09:00:00Z' }, at: '2026-12-01T14:12:00Z' }));
  assert.deepEqual(crm.openCalls(v, 'lead', 'o-0a0b0c0d'), []);
  v = write(files, crm.commentFile(v, { id: 'c-0004', on: { type: 'lead', id: 'o-0a0b0c0d' }, kind: 'resolved', text: 'Review passed', by: 'Ada Example', reply_to: 'c-0001', at: '2026-12-01T14:20:00Z' }));
  assert.deepEqual(crm.openBlockers(v, 'lead', 'o-0a0b0c0d'), []);
  assert.deepEqual(crm.commentsOn(v, 'lead', 'o-0a0b0c0d').find((c) => c.id === 'c-0001').replies, ['c-0002', 'c-0004']);
  // 9. Progress: comments and task history in the company's timeline; what each person was tagged in.
  const tl = crm.timeline(v, 'o-0a0b0c0d');
  assert.ok(tl.some((e) => e.type === 'comment' && e.id === 'c-0001'));
  assert.ok(tl.some((e) => e.type === 'task' && e.id === 't-0002' && /helper\.crm/.test(e.summary)));
  assert.deepEqual(crm.taggedIn(v, 'p-cy').map((x) => x.id).sort(), ['c-0002', 'c-0003', 't-0002']);
  assert.deepEqual(crm.checkCrm(v), []); assert.deepEqual(crm.crmWarnings(v), []);
  // Comments on a task, an initiative and a decision.
  files['crm/decisions/o-0a0b0c0d.json'] = j({ schema: 'crm.decision/1', org: 'o-0a0b0c0d', question: 'Go ahead?', options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] }); v = crm.readVault(files);
  for (const [type, id] of [['task', 't-0002'], ['initiative', 'i-0001'], ['decision', 'o-0a0b0c0d']])
    v = write(files, crm.commentFile(v, { id: `c-${type}`, on: { type, id }, text: 'Made up', by: 'Owner A', at: AT }));
  assert.deepEqual(crm.checkCrm(v), []);
});

test('telling tagged people: an EmailFS notification to each alias, nobody without one, never the sender', () => {
  const files = base(); const v = crm.readVault(files);
  const [c] = crm.commentFile(v, { id: 'c-0001', on: { type: 'lead', id: 'o-0a0b0c0d' }, kind: 'blocker', text: 'Stuck on pricing', by: 'helper.crm', tagged: ['p-ada', 'p-cy', 'p-bot'], at: AT });
  const out = crm.notifyFiles(v, c.record, { from: 'helper.crm', at: AT });
  assert.deepEqual(out.map((f) => f.path), ['mail/mailroom/ada.human/001-tagged-blocker-on-lead-o-0a0b0c0d.eml', 'mail/helper.crm/outbox/ada.human/001-tagged-blocker-on-lead-o-0a0b0c0d.eml']);
  assert.match(out[0].text, /X-EmailFS-Kind: notification/); assert.match(out[0].text, /Stuck on pricing/);
  assert.doesNotMatch(out[0].text, /Open:/, 'no link unless one is given');
  const link = 'https://crm.example.com/app/#/company/o-0a0b0c0d';
  const withLink = crm.notifyFiles(v, c.record, { from: 'helper.crm', at: AT, open: link });
  assert.match(withLink[0].text, /Stuck on pricing\r?\n\r?\nOpen: https:\/\/crm\.example\.com\/app\/#\/company\/o-0a0b0c0d\r?\n$/);
  for (const bad of ['http://crm.example.com/app/', 'https://crm.example.com/app/#/me?open=' + 'x', 'https://crm.example.com/app/#/k1.abc', 'https://crm.example.com/x/' + 'A1b2'.repeat(9), 'javascript:alert(1)'])
    assert.throws(() => crm.notifyFiles(v, c.record, { from: 'helper.crm', at: AT, open: bad }), /open (is not a short https link|carries something key-shaped)/, bad);
});

test('comments are checked, never edited, and refuse keys', () => {
  const files = base(); let v = crm.readVault(files);
  const ok = { id: 'c-0001', on: { type: 'lead', id: 'o-0a0b0c0d' }, text: 'Hello', by: 'Owner A', at: AT };
  v = write(files, crm.commentFile(v, ok));
  assert.throws(() => crm.commentFile(v, ok), /never edited/);
  assert.throws(() => crm.commentFile(v, { ...ok, id: 'c-0002', on: { type: 'lead', id: 'o-nope' } }), /no such lead o-nope/);
  assert.throws(() => crm.commentFile(v, { ...ok, id: 'c-0003', on: { type: 'company', id: 'o-0a0b0c0d' } }), /on.type is not/);
  assert.throws(() => crm.commentFile(v, { ...ok, id: 'c-0004', kind: 'resolved', reply_to: 'c-0001' }), /resolved must reply to a blocker, a call or a challenge/);
  assert.throws(() => crm.commentFile(v, { ...ok, id: 'c-0005', kind: 'call' }), /a call needs call.with/);
  assert.throws(() => crm.commentFile(v, { ...ok, id: 'c-0006', tagged: ['p-nobody'] }), /tagged p-nobody is no person here/);
  assert.throws(() => crm.commentFile(v, { ...ok, id: 'c-0007', text: '-----BEGIN OPENSSH ' + 'PRIVATE KEY-----' }), /looks like a key/);
  assert.throws(() => crm.commentFile(v, { ...ok, id: 'c-0008', text: 'x'.repeat(2001) }), /1 to 2000/);
});

test('new optional ties warn when they point nowhere (warnings first)', () => {
  const files = base();
  files['crm/leads/o-0a0b0c0d.json'] = j({ schema: 'crm.lead/1', org: 'o-0a0b0c0d', stage: 'talking', owner: 'Owner A', owner_id: 'p-nobody', initiatives: ['i-nope'], updated_at: AT });
  files['people/p-cy/person.json'] = j({ schema: 'crm.person/1', id: 'p-cy', name: 'Cy Example', emails: ['cy@example.org'], org: 'o-0a0b0c0d', alias: 'not an alias' });
  const v = crm.readVault(files);
  assert.deepEqual(crm.checkCrm(v), []);
  const w = crm.crmWarnings(v).join('\n');
  for (const x of ['lead o-0a0b0c0d: no such initiative i-nope', 'lead o-0a0b0c0d: owner_id p-nobody is no person here', 'person p-cy: alias is not a mailbox name']) assert.ok(w.includes(x), x);
});
