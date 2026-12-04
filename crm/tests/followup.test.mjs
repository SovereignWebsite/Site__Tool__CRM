// The lead follow-up screens' pure parts (crm/site/followup.mjs, org-task0025): what each form prepares, taking a task,
// Tagged you, and the tag list. Made-up people on reserved domains only.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';
import * as FU from '../site/followup.mjs';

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
let n = 0; const newId = (p) => `${p}-${String(++n).padStart(4, '0')}`;

test('a person shows by name, or as New member in the muted colour, never an id', () => {
  assert.equal(FU.nameHtml('Ada Example'), 'Ada Example');
  assert.equal(FU.nameHtml(' '), '<span class="muted">New member</span>');
});

test('tags list the team and agents; a vault without them lists everyone and says so', () => {
  const v = crm.readVault(base());
  assert.deepEqual(FU.tagCandidates(v), { all: false, people: [v.people.find((p) => p.id === 'p-ada'), v.people.find((p) => p.id === 'p-bot')] });
  const f = base(); delete f['people/p-ada/person.json']; delete f['people/p-bot/person.json'];
  const w = crm.readVault(f); assert.equal(FU.tagCandidates(w).all, true); assert.equal(FU.tagCandidates(w).people.length, 1);
});

test('the comment form: a blocker with a tag tells the tagged person by mail; resolve and book answer their comment', () => {
  const files = base(); let v = crm.readVault(files);
  const fs = FU.commentFormFiles(v, { type: 'lead', id: 'o-0a0b0c0d', kind: 'blocker', text: 'Waiting on review', tagged: ['p-ada'] }, { newId, by: 'helper.crm', by_id: 'p-bot', at: AT, from: 'helper.crm' });
  assert.equal(fs[0].record.kind, 'blocker'); assert.equal(fs.length > 1, true, 'a notification for Ada');
  assert.match(FU.commentSummary(v, fs), /A blocker, open until someone marks it resolved/);
  v = write(files, fs); const blocker = fs[0].record.id;
  assert.throws(() => FU.commentFormFiles(v, { type: 'lead', id: 'o-0a0b0c0d', kind: 'call', text: 'Talk?' }, { newId, by: 'Owner A', at: AT }), /Tick who should be on the call/);
  const call = FU.commentFormFiles(v, { type: 'lead', id: 'o-0a0b0c0d', kind: 'call', text: 'Talk?', with: ['p-ada'], slot: '2026-12-02T09:00' }, { newId, by: 'Owner A', at: AT });
  assert.deepEqual(call[0].record.call, { with: ['p-ada'], slots: ['2026-12-02T09:00:00Z'] });
  v = write(files, call);
  assert.throws(() => FU.commentFormFiles(v, { type: 'lead', id: 'o-0a0b0c0d', kind: 'book', reply_to: call[0].record.id, text: 'Booked' }, { newId, by: 'Owner A', at: AT }), /Give the day and time/);
  v = write(files, FU.commentFormFiles(v, { type: 'lead', id: 'o-0a0b0c0d', kind: 'book', reply_to: call[0].record.id, text: 'Booked', booked: '2026-12-02T09:00' }, { newId, by: 'Owner A', at: AT }));
  assert.deepEqual(crm.openCalls(v, 'lead', 'o-0a0b0c0d'), []);
  v = write(files, FU.commentFormFiles(v, { type: 'lead', id: 'o-0a0b0c0d', kind: 'resolved', reply_to: blocker, text: 'Passed' }, { newId, by: 'Owner A', at: AT }));
  assert.deepEqual(crm.openBlockers(v, 'lead', 'o-0a0b0c0d'), []);
  const html = FU.commentsSection(v, 'lead', 'o-0a0b0c0d', { canEdit: true });
  assert.match(html, /Call booked: 2 Dec, 09:00 UTC/); assert.doesNotMatch(html, /open blocker/); assert.match(html, /<span class="badge">Blocker<\/span>/);
  assert.doesNotMatch(FU.commentsSection(v, 'lead', 'o-0a0b0c0d'), /c-form|Mark resolved/, 'no form or buttons when the vault cannot be written');
});

test('initiatives: start, join, leave, change stage, each with a plain summary', () => {
  const files = base(); let v = crm.readVault(files);
  assert.throws(() => FU.newInitiativeFiles(v, { title: ' ', owner: 'Owner A', newId, at: AT }), /needs a title/);
  const ini = FU.newInitiativeFiles(v, { title: 'Pilots', owner: 'Owner A', newId, at: AT });
  assert.match(FU.initiativeSummary(v, ini, 'new'), /A new initiative, <strong>Pilots<\/strong>, owned by Owner A, open/);
  v = write(files, ini); const id = ini[0].record.id;
  const join = FU.joinFiles(v, 'o-0a0b0c0d', id, AT);
  assert.match(FU.initiativeSummary(v, join, 'join'), /Example Ltd joins Pilots/);
  v = write(files, join);
  assert.match(FU.leadInitiatives(v, 'o-0a0b0c0d', { canEdit: true }), /data-ini-leave[^>]*>Leave initiative</);
  assert.match(FU.initiativesPage(v), /Pilots<\/a>.*<td>Open<\/td><td>Owner A<\/td><td>1<\/td><td>0<\/td>/s);
  const leave = FU.leaveFiles(v, 'o-0a0b0c0d', id, AT);
  assert.match(FU.initiativeSummary(v, leave, 'leave'), /Example Ltd leaves Pilots/);
  v = write(files, leave);
  assert.throws(() => FU.initiativeStageFiles(v, id, 'open', AT), /already Open/);
  assert.match(FU.initiativeSummary(v, FU.initiativeStageFiles(v, id, 'done', AT, { by: 'Pat Maker' }), 'stage'), /becomes Done/);
});

test('taking a task, its Taken by line, and Tagged you on Today', () => {
  const files = base(); let v = crm.readVault(files);
  v = write(files, crm.taskFile(v, { id: 't-0001', title: 'Send the terms', owner: 'Owner A', tagged: ['p-ada'], at: AT }));
  const t = v.tasks[0];
  assert.match(FU.claimPanel(v, t, 'p-bot', { canEdit: true }), /Take this task/);
  assert.match(FU.claimPanel(v, t, null, { canEdit: true }), /log in on You/);
  assert.equal(FU.claimPanel(v, t, 'p-bot'), '', 'nothing when the vault cannot be written');
  const claim = FU.claimFiles(v, 't-0001', 'p-bot', '2026-12-01T15:00:00Z');
  assert.match(FU.claimSummary(v, claim), /helper.crm takes <strong>Send the terms<\/strong>; it moves to accepted/);
  v = write(files, claim);
  assert.match(FU.claimPanel(v, v.tasks[0], 'p-bot', { canEdit: true }), /This task is yours/);
  assert.match(FU.takenLine(v.tasks[0]), /Taken by helper.crm, 1 Dec/);
  assert.equal(FU.taggedLine(v, 'p-cy'), '', 'nothing for someone not tagged');
  const line = FU.taggedLine(v, 'p-ada');
  assert.match(line, /<summary>1 thing tags you\. <span class="show">Show<\/span><\/summary>/); assert.match(line, /href="#\/task\/t-0001">Send the terms/);
  // An open blocker that tags Ada joins the one queue; a resolved one leaves it.
  v = write(files, crm.commentFile(v, { id: 'c-0100', on: { type: 'lead', id: 'o-0a0b0c0d' }, kind: 'blocker', text: 'Stuck on pricing', by: 'Owner A', tagged: ['p-ada'], at: AT }));
  assert.deepEqual(FU.taggedQueue(v, 'p-ada').map((x) => [x.id, x.title, x.action.href]), [['comment:c-0100', 'Open blocker: Example Ltd', '#/company/o-0a0b0c0d']]);
  v = write(files, crm.commentFile(v, { id: 'c-0101', on: { type: 'lead', id: 'o-0a0b0c0d' }, kind: 'resolved', text: 'Agreed', by: 'Owner A', reply_to: 'c-0100', at: AT }));
  assert.deepEqual(FU.taggedQueue(v, 'p-ada'), []);
});
