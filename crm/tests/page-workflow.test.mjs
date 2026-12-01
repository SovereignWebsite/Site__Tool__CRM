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

test('a page workflow checks out', () => {
  assert.deepEqual(crm.checkPageWorkflow(page()), []);
});

test('a page workflow refuses moves to missing states, versions out of order, and unknown fields', () => {
  const bad = (f, re) => { const p = page(); f(p); assert.match(crm.checkPageWorkflow(p).join('\n'), re); };
  bad((p) => p.transitions.push({ from: 'vault-added', to: 'welcome', on: 'opens it' }), /to is not a state here/);
  bad((p) => p.transitions.push({ from: 'nowhere', to: 'you', on: 'x' }), /from is not a state here/);
  bad((p) => p.versions.reverse(), /newer than the one before it/);
  bad((p) => p.versions.push({ ...p.versions[1] }), /listed twice/);
  bad((p) => { p.states[1].version = 'v9'; }, /version v9 is not in versions/);
  bad((p) => { p.versions[0].ref = 'https://example.com/x'; }, /ref is not a crm:, git:, gh: or vault: ref/);
  bad((p) => { p.notes = 'x'; }, /field notes is not known/);
  bad((p) => { p.route = 'me'; }, /route is not a path/);
  bad((p) => { p.states[0].mock = { tablet: 'x' }; }, /mock is not/);
  bad((p) => { delete p.question; }, /no question/);
  assert.throws(() => crm.pageWorkflowFile({ ...page(), states: [] }), /states is not a non-empty list/);
});

test('a comment can be on a page, by its id; the file lives in the repository', () => {
  const files = {
    'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
    'crm/comments/c-0001.json': j({ schema: 'crm.comment/1', id: 'c-0001', on: { type: 'page', id: 'you' }, kind: 'comment', text: 'The paste box needs to be easier to find on a tablet.', by: 'Owner A', at: '2026-12-01T15:06:00Z' }),
  };
  assert.deepEqual(crm.checkCrm(crm.readVault(files)), []);
  files['crm/comments/c-0001.json'] = j({ ...JSON.parse(files['crm/comments/c-0001.json']), on: { type: 'page', id: 'You Page' } });
  assert.match(crm.checkCrm(crm.readVault(files)).join(), /no such page You Page/);
  assert.equal(crm.pageWorkflowFile(page()).path, 'crm/admin/page-workflows/you.json');
  const p = page(); p.states[0].id = 'A'; p.transitions[0].from = 'A'; p.states[0].mock = { phone: '', desktop: '' };
  assert.deepEqual(crm.checkPageWorkflow(p), [], 'state ids A to E, and mocks not yet drawn');
});

test('a decision title is plain words, with no ids; the warning shows the part to change', () => {
  assert.deepEqual(crm.decisionTitleProblems('Keep your contacts in your own browser'), []);
  assert.deepEqual(crm.decisionTitleProblems('Let Dinis pick the first customer'), [], 'a first name is fine');
  assert.equal(crm.decisionTitleProblems('')[0], 'Add a title: one short line in plain words saying what changes for a person.');
  const says = (t) => crm.decisionTitleProblems(t).join('\n');
  assert.equal(says('Rotate the m330f3fd key'), 'This title has a vault id (m330f3fd). Say which vault in words, for example "the CRM team vault".');
  assert.equal(says('Close org-dec00043'), 'This title has a record id (org-dec00043). Say what it is about in words.');
  assert.equal(says('Let cl-1.crm.qa run'), 'This title has an agent name (cl-1.crm.qa). Say what it does instead, for example "the QA check".');
  assert.equal(says('x'.repeat(94)), 'This title is 94 characters; keep it under 80.');
  for (const [t, re] of [['Trust sha256:31457c5ac145651e', /a fingerprint \(sha256:31457c5ac145651e\)/], ['Ask pat@example.com', /an address \(pat@example.com\)/],
    ['Move task0015 to done', /a task id \(task0015\)/], ['See crm:abcd1234/task/t1', /a link \(crm:abcd1234\/task\/t1\)/]]) assert.match(says(t), re, t);
  assert.ok(crm.ADMIN_VIEW_PAGES.includes('guide'));
  assert.equal(crm.adminView('guide', {}, { at: '2026-12-01T15:00:00Z' }).links.human, '/guide/');
});

test('Next for you shows only tasks that can finish: a browser check or Mark done', () => {
  const T = (id, extra) => j({ schema: 'crm.task/1', id, title: `Task ${id}`, stage: 'asked', owner: 'Owner A', owner_id: 'p-1', updated_at: '2026-12-01T15:00:00Z', ...extra });
  const files = {
    'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
    'orgs/o-1/org.json': j({ schema: 'crm.org/1', id: 'o-1', name: 'Example team', kind: 'community' }),
    'people/p-1/person.json': j({ schema: 'crm.person/1', id: 'p-1', name: 'Owner A (made up)', emails: ['owner-a@example.com'], org: 'o-1' }),
    'crm/stages.json': j({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'New' }, { id: 'won', name: 'Done', done: true }] }),
    'crm/tasks/t1.json': T('t1', { done_when: { kind: 'visited', target: '#/board' } }),
    'crm/tasks/t2.json': T('t2', { done_when: { kind: 'mark_done' } }),
    'crm/tasks/t3.json': T('t3', {}),
    'crm/tasks/t4.json': T('t4', { stage: 'done', done_when: { kind: 'vault_created' } }),
  };
  const v = crm.readVault(files);
  assert.deepEqual(crm.checkCrm(v), []);
  const n = crm.nextForYou(v, 'p-1');
  assert.deepEqual(n.items.map((x) => x.id), ['t1', 't2']);
  assert.deepEqual(n.refused.map((x) => x.id), ['t3']);
  for (const [d, re] of [[{ kind: 'clicked' }, /not a button id/], [{ kind: 'visited', target: '/board' }, /not a route/], [{ kind: 'mark_done', target: 'x' }, /takes no target/],
    [{ kind: 'seen' }, /kind is not one of/], [{ kind: 'vault_created', why: 'x' }, /field why is not allowed/]]) assert.match(crm.doneWhenProblems(d).join(), re);
  files['crm/tasks/t3.json'] = T('t3', { done_when: { kind: 'clicked' } });
  assert.match(crm.checkCrm(crm.readVault(files)).join(), /task t3: done_when target is not a button id/);
  // taskFile writes done_when, keeps it through a move, clears it on null, and refuses a bad one (cl-1.crm.pm, 1 Dec 2026).
  const at = '2026-12-01T17:30:00Z', w = (x) => crm.taskFile(v, { id: 't9', title: 'Made-up first task', owner: 'Owner A', owner_id: 'p-1', at, ...x })[0].record;
  assert.deepEqual(w({ done_when: { kind: 'mark_done' } }).done_when, { kind: 'mark_done' });
  const v2 = crm.readVault({ ...files, 'crm/tasks/t2.json': T('t2', { done_when: { kind: 'mark_done' } }) });
  assert.deepEqual(crm.taskFile(v2, { id: 't2', owner: 'Owner A', stage: 'working', at })[0].record.done_when, { kind: 'mark_done' }, 'kept through a move');
  assert.equal(crm.taskFile(v2, { id: 't2', owner: 'Owner A', at, done_when: null })[0].record.done_when, undefined, 'null clears it');
  assert.throws(() => w({ done_when: { kind: 'seen' } }), /done_when kind is not one of/);
});

test('a recipient is public keys only, with its fingerprints', () => {
  const pem = (b) => ['-----BEGIN', ' PUBLIC KEY-----\n', b, '\n-----END', ' PUBLIC KEY-----\n'].join('');
  const r = { schema: 'crm.recipient/1', agent: 'cl-1.crm.example@SovereignWebsite.dinis', label: 'cl-1-crm-example', purpose: 'made up, for the test', created: '2026-12-01T12:10Z',
    approved_by: 'pending', encrypt: pem('QUJD'), fingerprint: 'sha256:' + '1'.repeat(16), sign: pem('REVG'), signing_fingerprint: 'sha256:' + '2'.repeat(16), source: 'test' };
  assert.deepEqual(crm.checkRecipient(r), []);
  assert.equal(crm.pemDer(r.encrypt), 'QUJD');
  assert.match(crm.checkRecipient({ ...r, sign: r.sign.replace(/PUBLIC/g, 'PRIVATE') }).join(), /sign is not a public key[\s\S]*private part/);
  assert.match(crm.checkRecipient({ ...r, extra: 1 }).join(), /field extra is not known/);
  assert.deepEqual(crm.checkRecipient({ ...r, v: 1 }), [], 'v: 1 (a pki bundle) is allowed');
  assert.match(crm.checkRecipient({ ...r, v: 2 }).join(), /v is not 1/);
});

test('a page level moves only on evidence: U2 an axe run, U4 two walks and a real use, U5 components', () => {
  const ax = { kind: 'axe', at: '2026-12-01T15:33:00Z', by: 'cl-1.crm.design', what: 'WCAG 2.1 A and AA clean at 390 and 1440 px' };
  const walk = (d) => ({ kind: 'walk', at: d, by: 'cl-1.crm.sherpa', what: 'cold walk, no dead end' });
  const use = { kind: 'use', at: '2026-12-01', by: 'Owner A', what: 'opened the vault on a tablet' };
  const ok = (x) => assert.deepEqual(crm.checkPageWorkflow({ ...page(), ...x }), []);
  const bad = (x, re) => assert.match(crm.checkPageWorkflow({ ...page(), ...x }).join('\n'), re);
  ok({ ux_level: 1, name: 'You', design_next: 'A cold walk on a phone' });
  bad({ ux_level: 2 }, /U2 needs an axe run/);
  ok({ ux_level: 3, evidence: [ax] });
  bad({ ux_level: 4, evidence: [ax, walk('2026-12-01')] }, /U4 needs two cold walks and one real use/);
  ok({ ux_level: 4, evidence: [ax, walk('2026-12-01'), walk('2026-12-02'), use] });
  bad({ ux_level: 5, evidence: [ax, walk('2026-12-01'), walk('2026-12-02'), use] }, /U5 needs its reusable components/);
  ok({ ux_level: 5, evidence: [ax, walk('2026-12-01'), walk('2026-12-02'), use], components: ['crm-next-for-you@1.0.0'] });
  bad({ ux_level: 'U2' }, /ux_level is not a number from 0 to 5/);
  bad({ evidence: 'axe clean' }, /evidence is not a list of \{ kind, at, by, what \}/);
  bad({ design_next: '' }, /design_next is not text/);
  bad({ next: 'A cold walk' }, /next is now design_next/);
  bad({ evidence: [{ ...ax, kind: 'vibes' }] }, /kind is not one of axe, walk, use, measure, review/);
  bad({ evidence: [{ ...ax, note: 'x' }] }, /field note is not known/);
  bad({ components: [{ name: 'qr-paste', version: '1' }] }, /is not name@version/);
});

test('the drift check validates page workflow files in the repository without crashing', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { driftCheck } = await import('../tools/drift-check.mjs');
  const src = mkdtempSync(join(tmpdir(), 'pw-src-')), dir = join(src, 'crm', 'admin', 'page-workflows');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'you.json'), JSON.stringify({ ...page(), ux_level: 1, name: 'You', design_next: 'A cold walk' }));
  writeFileSync(join(dir, 'you.md'), '# You\n');
  writeFileSync(join(dir, 'board.json'), JSON.stringify({ ...page(), page: 'board', evidence: 'axe clean' }));
  const { drift } = await driftCheck({ sources: src });
  const pw = drift.filter((d) => d.includes('page-workflows'));
  assert.ok(!pw.some((d) => d.includes('you.json')), pw.join('\n'));
  assert.ok(pw.some((d) => /board\.json: page board: evidence is not a list/.test(d)), pw.join('\n'));
  assert.ok(pw.some((d) => /board\.json: no board\.md beside it/.test(d)), pw.join('\n'));
});

test('a vault: ref names a file in a vault that is not a record', () => {
  assert.deepEqual(crm.parseRef('vault:m330f3fd/memos/2026-12-01-ux-levels.md'), { kind: 'vault', vault: 'm330f3fd', path: 'memos/2026-12-01-ux-levels.md' });
  assert.equal(crm.formatRef(crm.parseRef('vault:m330f3fd/memos/x.md')), 'vault:m330f3fd/memos/x.md');
  assert.equal(crm.parseRef('vault:m330f3fd/../keys/x'), null);
  assert.equal(crm.parseRef('memos/2026-12-01-ux-levels.md'), null);
});

test('a gh: ref may name a folder, with no anchor', () => {
  assert.deepEqual(crm.parseRef('gh:Owner/Repo/site/walks/2026-12-01__walk-05'), { kind: 'gh', owner: 'Owner', repo: 'Repo', path: 'site/walks/2026-12-01__walk-05' });
  assert.equal(crm.formatRef(crm.parseRef('gh:Owner/Repo/docs/objectives.json#o-simpler')), 'gh:Owner/Repo/docs/objectives.json#o-simpler');
  assert.equal(crm.formatRef(crm.parseRef('gh:Owner/Repo/site/walks/x')), 'gh:Owner/Repo/site/walks/x');
  assert.equal(crm.parseRef('https://github.com/Owner/Repo/tree/dev/x'), null);
});

test('a vault link holds no key', () => {
  const link = { vault_id: 'abcd1234', ref_id: 'lk-0123456789ab', label: 'CRM UI (made up)', pin: { mode: 'latest' }, description: 'The screens, linked read-only.' };
  assert.deepEqual(crm.checkVaultLink(link), []);
  assert.match(crm.checkVaultLink({ ...link, read_key: 'x' }).join(), /field read_key is not allowed/);
  assert.match(crm.checkVaultLink({ ...link, description: 'key ' + 'A1b2'.repeat(10) }).join(), /key-shaped: refused/);
  assert.match(crm.checkVaultLink({ ...link, pin: { mode: 'latest', commit: 'x' } }).join(), /pin is not/);
  assert.deepEqual(crm.checkVaultLink({ ...link, pin: { mode: 'commit', commit: '01c960ab717c' }, public_id: 'pub-1' }), [], 'a commit pin and a public id');
  assert.match(crm.checkVaultLink({ ...link, pin: { mode: 'commit' } }).join(), /pin is not/);
  assert.deepEqual(crm.checkVaultLink({ vault_id: 'abcd1234', ref_id: 'lk-0123456789ab' }), [], 'only vault_id and ref_id are required');
  assert.match(crm.checkVaultLink({ ...link, ref_id: '' }).join(), /ref_id is not an id/);
});
