// P2a: About this page and Admin's Pages (crm/site/about-page.mjs). Made-up page data. By cl-2.crm.dev@dinis gen 2,
// 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as AB from '../site/about-page.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const it = (id, x) => ({ id, page: 'board', kind: 'story', title: `Item ${id}`, text: 'As the owner I should see it.', scope: 'all', status: 'asked', source: { by: 'Dinis Cruz', at: '2026-12-15T14:57Z', where: 'a session', words: 'his words' }, links: [{ kind: 'task', ref: 'F9' }], ...x });
const DATA = { schema: 'crm.pages/1', pages: [
  { id: 'board', title: 'Lead board', route: '#/board', purpose: 'Every lead.', items: [it('board-0001'), it('board-0002', { status: 'live', kind: 'feature' }), it('board-0003', { kind: 'bug', title: '<b>bold</b> title', links: [{ kind: 'pr', ref: 'PR #3', url: 'https://github.com/x/y/pull/3' }, { kind: 'pr', ref: 'bad', url: 'javascript:alert(1)' }] })] },
  { id: 'person', title: 'A person', route: '#/person/:id', purpose: 'One person.', items: [] },
] };

test('the page id is the route\'s first segment, today for none, null for a page with no folder', () => {
  const known = DATA.pages.map((p) => p.id).concat('today');
  assert.equal(AB.pageIdFor('board', known), 'board');
  assert.equal(AB.pageIdFor('', known), 'today');
  assert.equal(AB.pageIdFor('nowhere', known), null);
  assert.equal(AB.byId(DATA, 'person').title, 'A person');
});

test('About this page: not live first with a count, live folded, everything escaped, only https links', () => {
  const h = AB.aboutHtml(AB.byId(DATA, 'board'), { esc });
  assert.match(h, /Not live yet <span class="count">2<\/span>/);
  assert.match(h, /<summary>Live or parked \(1\)<\/summary>/);
  assert.ok(h.indexOf('Item board-0001') < h.indexOf('Item board-0002'));
  assert.ok(h.includes('&lt;b&gt;bold&lt;/b&gt;') && !h.includes('<b>bold</b>'));
  assert.ok(h.includes('href="https://github.com/x/y/pull/3"') && !h.includes('javascript:'));
  assert.match(h, /<blockquote class="ab-words">his words<\/blockquote>/);
  assert.match(AB.aboutHtml(null, { esc }), /Nothing is recorded about this page yet/);
});

test('Admin Pages: busy pages first with counts, quiet ones named, links only to plain routes, no data says so', () => {
  const h = AB.pagesSection(DATA, { esc, hrefOf: (p) => (/^#\/[a-z-]+$/.test(p.route) ? p.route : null) });
  assert.match(h, /2 not live yet of 3/);
  assert.match(h, /<strong>Lead board<\/strong> <span class="small muted">2 not live · 1 stories · 1 features · 1 open bugs · 0 risks<\/span><\/summary><p class="small"><a href="#\/board">Open Lead board<\/a><\/p>/);
  assert.match(h, /Nothing recorded yet: A person\./);
  assert.match(AB.pagesSection(null, { esc }), /not in this build/);
});
