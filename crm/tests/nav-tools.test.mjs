// open_page: the browser agent proposes a page to open, with filters checked against what the page takes; nothing opens
// until the person confirms (the site does that, not this tool). Made-up data only.
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as CRM from '../model/crm.mjs';
import { proposePage, makeNavTools } from '../llm/tools.mjs';

const PAGES = CRM.SECTIONS.filter((x) => CRM.VIEW_PAGES.includes(x.id));
const V = { stages: CRM.STAGES, orgs: [{ id: 'o01', name: 'Example Analytics (mock)' }, { id: 'o02', name: 'Example Bakery (mock)' }, { id: 'o03', name: 'Example Bank (mock)' }] };
const opts = { pages: PAGES, filterKeys: { board: CRM.BOARD_FILTERS }, v: V };

test('proposePage: a page, by id or title, with its filters, in words', () => {
  assert.deepEqual(proposePage({ page: 'today' }, opts).proposal, { kind: 'open', hash: '#/today', words: 'Open Today.' });
  assert.deepEqual(proposePage({ page: 'Lead board', filters: 'stage=Talking, due=overdue' }, opts).proposal, { kind: 'open', hash: '#/board?stage=talking&due=overdue', words: 'Open Lead board, showing only stage Talking and due overdue.' });
  assert.deepEqual(proposePage({ page: 'company', company: 'analytics' }, opts).proposal, { kind: 'open', hash: '#/company/o01', words: 'Open the page of Example Analytics (mock).' });
  assert.equal(proposePage({ company: 'o03' }, opts).proposal.hash, '#/company/o03');
});

test('proposePage refuses pages, filters and companies that are not there', () => {
  const no = (a) => proposePage(a, opts).error;
  assert.match(no({ page: 'import' }), /no page "import"; the pages are: today, board/);
  assert.match(no({ page: 'admin' }), /no page "admin"/);
  assert.match(no({ page: 'board', filters: 'colour=red' }), /takes the filters stage, owner/);
  assert.match(no({ page: 'contacts', filters: 'stage=new' }), /Contacts takes no filters/);
  assert.match(no({ page: 'board', filters: 'stage=Lost in space' }), /no stage "Lost in space"/);
  assert.match(no({ page: 'board', filters: 'just words' }), /name=value/);
  assert.match(no({ page: 'company', company: 'Example Ba' }), /matches 2 companies/);
  assert.match(no({ page: 'company' }), /say which company/);
});

test('makeNavTools: one act tool that only proposes', async () => {
  const [t, ...rest] = makeNavTools({ pages: PAGES, filterKeys: { board: CRM.BOARD_FILTERS }, getVault: () => V });
  assert.equal(rest.length, 0);
  assert.deepEqual([t.name, t.kind], ['open_page', 'act']);
  assert.equal((await t.run({ page: 'board', filters: 'stage=new' })).proposal.hash, '#/board?stage=new');
  assert.match(await t.run({ page: 'nowhere' }), /^Not proposed: no page "nowhere"/);
  assert.deepEqual(makeNavTools({ pages: [] }), []);
});
