// crm.page-workflow/1, comments on a page, decision titles, and 'guide' among the admin views (cl-1.crm.ontologist, 1 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const j = (x) => JSON.stringify(x);
const page = () => ({
  schema: 'crm.page-workflow/1', page: 'you', route: '#/me', question: 'Who am I here, and what can I open?', owner: 'cl-1.crm.design',
  principles: ['p-personal-data-in-personal-vault'], profiles: { owner: 'holds vaults', invitee: 'has one QR picture to open' },
  states: [
    { id: 'logged-out', title: 'Not logged in', mock: { phone: 'mocks/you/logged-out.phone.png', desktop: 'mocks/you/logged-out.desktop.png' }, version: 'v1' },
    { id: 'vault-added', title: 'A vault was just added', version: 'v2' },
  ],
  transitions: [{ from: 'logged-out', to: 'vault-added', on: 'pastes a QR picture' }],
  versions: [
    { v: 'v2', at: '2026-12-01T15:05:00Z', what: 'A welcome after a vault is added', why: "Dinis's memo, 1 Dec", by: 'cl-1.crm.design', ref: 'gh:SovereignWebsite/Site__Tool__CRM/crm/notes/memo.md#his-words-by-topic' },
    { v: 'v1', at: '2026-12-01T12:00:00Z', what: 'The You page as built', why: 'the first record', by: 'cl-1.crm.design' },
  ],
});

test('a page workflow checks out, and its file is crm/pages/<page>.json', () => {
  assert.deepEqual(crm.checkPageWorkflow(page()), []);
  assert.equal(crm.pageWorkflowFile(page()).path, 'crm/pages/you.json');
});

test('a page workflow refuses moves to missing states, versions out of order, and unknown fields', () => {
  const bad = (f, re) => { const p = page(); f(p); assert.match(crm.checkPageWorkflow(p).join('\n'), re); };
  bad((p) => p.transitions.push({ from: 'vault-added', to: 'welcome', on: 'opens it' }), /to is not a state here/);
  bad((p) => p.transitions.push({ from: 'nowhere', to: 'you', on: 'x' }), /from is not a state here/);
  bad((p) => p.versions.reverse(), /newer than the one before it/);
  bad((p) => p.versions.push({ ...p.versions[1] }), /listed twice/);
  bad((p) => { p.states[1].version = 'v9'; }, /version v9 is not in versions/);
  bad((p) => { p.versions[0].ref = 'https://example.com/x'; }, /ref is not a crm:, git: or gh: ref/);
  bad((p) => { p.notes = 'x'; }, /field notes is not known/);
  bad((p) => { p.route = 'me'; }, /route is not a path/);
  bad((p) => { p.states[0].mock = { tablet: 'x' }; }, /mock is not/);
  bad((p) => { delete p.question; }, /no question/);
  assert.throws(() => crm.pageWorkflowFile({ ...page(), states: [] }), /states is not a non-empty list/);
});

test('a comment can be on a page, and a crm: ref can name one', () => {
  const files = {
    'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
    'crm/pages/you.json': j(page()),
    'crm/comments/c-0001.json': j({ schema: 'crm.comment/1', id: 'c-0001', on: { type: 'page', id: 'you' }, kind: 'comment', text: 'The paste box needs to be easier to find on a tablet.', by: 'Owner A', at: '2026-12-01T15:06:00Z' }),
  };
  const v = crm.readVault(files, { vault_id: 'abcd1234' });
  assert.deepEqual(crm.checkCrm(v), []);
  assert.equal(crm.refExists(v, 'crm:abcd1234/page/you'), true);
  files['crm/comments/c-0001.json'] = j({ ...JSON.parse(files['crm/comments/c-0001.json']), on: { type: 'page', id: 'them' } });
  assert.match(crm.checkCrm(crm.readVault(files)).join(), /no such page them/);
});

test('a decision title is plain words, with no ids', () => {
  assert.deepEqual(crm.decisionTitleProblems('Keep your contacts in your own browser'), []);
  assert.match(crm.decisionTitleProblems('').join(), /no title/);
  for (const [t, re] of [['Close org-dec00012', /a record id/], ['Rotate zxe7we8t now', /a vault id/], ['Trust sha256:31457c5ac145651e', /a fingerprint/],
    ['Let cl-1.crm.pm file it', /an agent name/], ['Ask pat@example.com', /email address/], ['Move task0015 to done', /a task id/], ['See crm:abcd1234/task/t1', /a ref/],
    ['x'.repeat(81), /longer than 80/]]) assert.match(crm.decisionTitleProblems(t).join(), re, t);
  assert.ok(crm.ADMIN_VIEW_PAGES.includes('guide'));
  assert.equal(crm.adminView('guide', {}, { at: '2026-12-01T15:00:00Z' }).links.human, '/guide/');
});
