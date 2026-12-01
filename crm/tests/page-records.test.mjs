// The page records as pages (crm/admin/page-records.mjs, org-task0057 and 0067), from the records on disk.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { renderPages } from '../admin/pages.mjs';
import * as PR from '../admin/page-records.mjs';

const dir = new URL('../admin/page-workflows/', import.meta.url);
const records = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => ({ rec: JSON.parse(readFileSync(new URL(f, dir), 'utf8')), md: existsSync(new URL(f.replace('.json', '.md'), dir)) ? readFileSync(new URL(f.replace('.json', '.md'), dir), 'utf8') : '' }));

test('every record has its page, with the question first, its level, workflow, versions and source', () => {
  const d = (f) => JSON.parse(readFileSync(new URL('../../site/data/' + f, import.meta.url), 'utf8'));
  const out = renderPages({ team: d('team.json'), repos: d('repos.json'), decisions: d('decisions.json'), map: d('map.json'), pageRecords: records, at: '2026-12-01T17:30:00Z' });
  assert.ok(out['admin/pages/index.html'] && out['admin/pages.css'] && out['admin/pages/index.json']);
  for (const { rec } of records) {
    const html = out[`admin/pages/${rec.page}/index.html`];
    assert.ok(html, rec.page);
    assert.match(html, new RegExp(`<small>The question it answers</small>${rec.question.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, '&#39;')}`));
    assert.match(html, /<h2 id="h-flow">The workflow<\/h2>/); assert.match(html, /<h2 id="h-ver">Versions, newest first<\/h2>/);
    assert.match(html, new RegExp(`crm/admin/page-workflows/${rec.page}\\.json`));
    assert.doesNotMatch(html, /—/, 'no em dashes');
    const view = JSON.parse(out[`admin/pages/${rec.page}/index.json`]); assert.equal(view.data.page, rec.page);
  }
});

test('the index lists every record and the pages by UX level', () => {
  const idx = PR.recordsIndex(records.map((x) => x.rec));
  for (const { rec } of records) assert.match(idx.body, new RegExp(`href="/admin/pages/${rec.page}/"`));
  const people = records.find((x) => x.rec.page === 'people')?.rec;
  if (people?.ux_level === 3) assert.match(idx.body, /<strong>U3 Answers its question<\/strong> \(\d+\): (?:(?!<\/li>).)*<a href="\/admin\/pages\/people\/">People<\/a>/);
  const data = PR.recordsData(records.map((x) => x.rec));
  assert.equal(data.pages.length, records.length);
});

test('routes open in the app or on the site; refs become links', () => {
  assert.equal(PR.routeHref('#/today'), 'https://crm.tool.sovereignweb.site/app/#/today');
  assert.equal(PR.routeHref('/join/'), 'https://crm.tool.sovereignweb.site/join/');
  const p = PR.recordPage({ page: 'x', name: 'X', route: '#/x', question: 'Q?', states: [{ id: 'A', title: 'As live today', mock: { phone: '', desktop: '' } }], transitions: [], versions: [{ v: 'v1', at: '2026-12-01T15:00:00Z', what: 'First', by: 'a@b', ref: 'gh:SovereignWebsite/Site__Agent__Sherpa/site/walks/w1' }], evidence: [] }, '');
  assert.match(p.body, /<a href="https:\/\/github.com\/SovereignWebsite\/Site__Agent__Sherpa\/tree\/dev\/site\/walks\/w1">w1<\/a>/);
  assert.match(p.body, /No mock-up yet\./);
});

test('a ref to the legacy Email Cell links here when the file is here, and is plain text otherwise', () => {
  const rec = { page: 'x', name: 'X', route: '#/x', question: 'Q?', states: [], transitions: [], evidence: [{ kind: 'note', at: '2026-12-01T15:00:00Z', by: 'a@b', what: 'w', ref: 'gh:AgentiCCells/AgentiCCells__Cell__Email/crm/notes/gone.md' }],
    versions: [{ v: 'v1', at: '2026-12-01T15:00:00Z', what: 'First', by: 'a@b', ref: 'gh:AgentiCCells/AgentiCCells__Cell__Email/crm/admin/page-workflows/me.md' }] };
  const fixed = PR.localRefs(rec, (p) => p === 'crm/admin/page-workflows/me.md');
  assert.equal(fixed.versions[0].ref, 'gh:SovereignWebsite/Site__Tool__CRM/crm/admin/page-workflows/me.md');
  const body = PR.recordPage(fixed, '').body;
  assert.match(body, /href="https:\/\/github.com\/SovereignWebsite\/Site__Tool__CRM\/tree\/dev\/crm\/admin\/page-workflows\/me.md"/);
  assert.doesNotMatch(body, /AgentiCCells__Cell__Email\/tree/);
  assert.match(body, /<code>crm\/notes\/gone\.md<\/code> <span class="pr-muted">\(in the legacy Email Cell, not here\)<\/span>/);
});
