// P1: the page folders' checker (crm/tools/check-pages.mjs). Made-up items in temporary folders, then the real crm/pages/.
// By cl-2.crm.dev@dinis gen 2, 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as CP from '../tools/check-pages.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const page = (id, x = {}) => ({ schema: 'crm.page/1', id, title: 'Lead board', route: '#/board', purpose: 'Every lead by stage.', reads: ['crm/leads/'], owner: 'cl-2.crm.dev@dinis', ...x });
const item = (id, n, x = {}) => ({ schema: 'crm.page-item/1', id: `${id}-${n}`, page: id, kind: 'story', title: 'Decide who to reach out to', text: 'As the owner I should be able to decide, per lead, to reach out now, later or not now.', scope: 'all', status: 'asked',
  source: { by: 'Dinis Cruz', at: '2026-12-15T14:57Z', where: "crm.workflow's session, relayed", words: 'everything should be about deciding to reach out' },
  links: [{ kind: 'task', ref: 'F9' }, { kind: 'pr', ref: 'PR #3', url: 'https://github.com/SovereignWebsite/Site__Tool__CRM/pull/3' }], updated_at: '2026-12-16T17:00Z',
  history: [{ status: 'asked', at: '2026-12-15T14:57Z', by: 'cl-2.crm.workflow@dinis' }], ...x });
function tree(pages) {
  const root = mkdtempSync(join(tmpdir(), 'pages-'));
  for (const [id, p, items = []] of pages) {
    mkdirSync(join(root, 'crm/pages', id, 'items'), { recursive: true });
    writeFileSync(join(root, 'crm/pages', id, 'page.json'), JSON.stringify(p));
    for (const it of items) writeFileSync(join(root, 'crm/pages', id, 'items', `${it.id}.json`), JSON.stringify(it));
  }
  return root;
}
const run = (root, o = {}) => CP.checkPages(root, { write: true, ...o });

test('a page with a good item passes, writes its README, and the data counts it', () => {
  const root = tree([['board', page('board'), [item('board', '0001')]]]);
  const r = run(root, { ids: ['board'] });
  assert.deepEqual(r.errors, []);
  const md = readFileSync(join(root, 'crm/pages/board/README.md'), 'utf8');
  assert.match(md, /^# Lead board \(`#\/board`\)/);
  assert.match(md, /- \*\*board-0001\*\* \(asked, every CRM\): Decide who to reach out to/);
  assert.deepEqual(CP.checkPages(root, { ids: ['board'] }).errors, [], 'in sync once written');
  writeFileSync(join(root, 'crm/pages/board/README.md'), 'edited by hand\n');
  assert.match(CP.checkPages(root, { ids: ['board'] }).errors.join(), /README\.md: out of date/);
  const j = CP.pagesJson(r.pages);
  assert.equal(j.schema, 'crm.pages/1');
  assert.deepEqual(j.pages[0].counts, { kind: { story: 1 }, status: { asked: 1 } });
});

test('structure: every page has a folder, no folder for a page the CRM lacks, ids, file names and enums', () => {
  assert.match(run(tree([['board', page('board')]]), { ids: ['board', 'today'] }).errors.join(), /crm\/pages\/today\/: no folder/);
  assert.match(run(tree([['board', page('board')], ['nope', page('nope')]]), { ids: ['board'] }).errors.join(), /crm\/pages\/nope\/: not a page the CRM has/);
  const bad = (x, re) => assert.match(run(tree([['board', page('board'), [item('board', '0001', x)]]]), { ids: ['board'] }).errors.join('\n'), re);
  bad({ page: 'today' }, /page today is not its folder board/);
  bad({ kind: 'wish' }, /kind is not story, feature, bug, risk/);
  bad({ status: 'done' }, /status is not asked/);
  bad({ scope: 'mine' }, /scope is not vault or all/);
  bad({ source: { by: 'Dinis Cruz', at: '15 Dec', where: 'x' } }, /source\.at is not a UTC time/);
  bad({ links: [{ kind: 'link', ref: 'x' }] }, /links\[0\]\.kind/);
  bad({ links: [{ kind: 'pr', ref: 'x', url: 'http://github.com/x' }] }, /links\[0\]\.url is not https/);
  bad({ links: [{ kind: 'pr', ref: 'x', url: 'https://example.com/x' }] }, /links\[0\]\.url is not https/);
  bad({ history: [{ status: 'asked', at: '2026-12-15T14:57Z', by: 'someone' }] }, /history\[0\]/);
  const wrongName = tree([['board', page('board')]]);
  writeFileSync(join(wrongName, 'crm/pages/board/items/board-0009.json'), JSON.stringify(item('board', '0001')));
  assert.match(run(wrongName, { ids: ['board'] }).errors.join(), /the file name is not its id/);
  assert.match(run(tree([['board', page('board', { id: 'today' })]]), { ids: ['board'] }).errors.join(), /id today is not its folder board/);
  assert.match(run(tree([['board', page('board', { workflow: 'crm/admin/page-workflows/none.json' })]]), { ids: ['board'] }).errors.join(), /is not a page-workflow record/);
});

test('public-safe: an address, a key, a vault key or id, a phone number, markup or a private name is refused', () => {
  const refused = (x, re) => assert.match(run(tree([['board', page('board'), [item('board', '0001', x)]]]), { ids: ['board'] }).errors.join('\n'), re);
  refused({ text: 'write to someone@example.com about it' }, /text holds an email address/);
  refused({ text: 'the key is sgit_private_vault_abc' }, /text holds a key or token/);
  refused({ text: 'open passphrase-words:abcd1234efgh' }, /text holds something shaped like a vault key/);
  refused({ title: 'tidy the vault zns38t7p' }, /title holds a vault id/);
  refused({ source: { by: 'Dinis Cruz', at: '2026-12-15T14:57Z', where: 'call', words: 'ring +44 20 7946 0000' } }, /source\.words holds a phone number/);
  refused({ text: 'a <b>bold</b> ask' }, /text holds markup/);
  refused({ source: { by: 'A Private Person', at: '2026-12-15T14:57Z', where: 'x' } }, /source\.by is not Dinis Cruz or an agent name/);
  assert.match(run(tree([['board', page('board', { purpose: 'mail me@example.com' })]]), { ids: ['board'] }).errors.join(), /purpose holds an email address/);
  // Agent names and ordinary words pass: the vault-id rule needs a digit, the address rule skips agent names.
  assert.deepEqual(run(tree([['board', page('board'), [item('board', '0001', { text: 'Asked by cl-2.crm.workflow@dinis and a.crm.dev@SovereignWebsite.dinis; everything the vault captured shows.' })]]]), { ids: ['board'] }).errors, []);
});

test('the real crm/pages/: every page the router has (and those outside it) has a folder, and all of it checks out', () => {
  const ids = [...CP.routerPages(ROOT), ...CP.OUTSIDE_ROUTER];
  for (const p of ['today', 'board', 'person', 'contacts', 'tasks', 'vault', 'admin']) assert.ok(ids.includes(p), p);
  assert.ok(!ids.includes('') && !ids.includes('for'));
  const copy = mkdtempSync(join(tmpdir(), 'pages-real-'));
  cpSync(join(ROOT, 'crm/pages'), join(copy, 'crm/pages'), { recursive: true });
  cpSync(join(ROOT, 'crm/admin/page-workflows'), join(copy, 'crm/admin/page-workflows'), { recursive: true });
  const r = CP.checkPages(copy, { ids });
  assert.deepEqual(r.errors, []);
  assert.equal(r.pages.length, ids.length);
});

test('P1-1: a field the schema does not have is refused at every level, and only known fields are published', () => {
  const refused = (x, re, p = page('board')) => assert.match(run(tree([['board', p, [item('board', '0001', x)]]]), { ids: ['board'] }).errors.join('\n'), re);
  const leak = 'call +44 20 7946 0958, jane@example.com';
  refused({ extra: leak }, /extra is not a crm\.page-item\/1 field/);
  refused({ source: { by: 'Dinis Cruz', at: '2026-12-15T14:57Z', where: 'x', note: leak } }, /source\.note is not a field/);
  refused({ links: [{ kind: 'task', ref: 'F9', note: leak }] }, /links\[0\]\.note is not a field/);
  refused({ history: [{ status: 'asked', at: '2026-12-15T14:57Z', by: 'cl-2.crm.workflow@dinis', note: leak }] }, /history\[0\]\.note is not a field/);
  refused({}, /notes is not a crm\.page\/1 field/, page('board', { notes: leak }));
  const j = JSON.stringify(CP.pagesJson([{ page: { ...page('board'), notes: leak }, items: [{ ...item('board', '0001'), extra: leak, source: { ...item('board', '0001').source, note: leak } }] }]));
  assert.ok(!j.includes('jane@example.com') && !j.includes('7946'), 'pagesJson publishes only known fields');
});

test('P1-2: an address that starts like an agent name is still an address', () => {
  const r = run(tree([['board', page('board'), [item('board', '0001', { text: 'write to jo@dinis.example.org please' })]]]), { ids: ['board'] });
  assert.match(r.errors.join(), /text holds an email address/);
  assert.deepEqual(run(tree([['board', page('board'), [item('board', '0001', { text: 'cl-2.crm.dev@dinis. Then a.crm.dev@SovereignWebsite.dinis, and so on.' })]]]), { ids: ['board'] }).errors, []);
});
