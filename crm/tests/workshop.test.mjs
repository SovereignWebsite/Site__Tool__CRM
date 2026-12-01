// The workshop's pages as build-admin writes them (org-task0061). node --test crm/tests/workshop.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkExperiment, statusOf, sortExperiments, workshopFiles, frameHtml, STATUSES } from '../admin/workshop.mjs';
import { renderPages, page } from '../admin/pages.mjs';
import { readWorkshop } from '../scripts/build-admin.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const base = (o = {}) => ({ schema: 'crm.workshop.experiment/1', id: 'x', name: 'X', question: 'Q?', status: 'trying', owner: 'cl-1.crm.design@SovereignWebsite.dinis', findings: [], checklist: {}, ...o });
const ALL = { axe: true, sherpa: true, record: true, agreed: true };
const OG = ['og:type', 'og:site_name', 'og:locale', 'og:url', 'og:title', 'og:description', 'og:image', 'og:image:type', 'og:image:width', 'og:image:height', 'og:image:alt'];
const TW = ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image'];

test('checkExperiment refuses what the pages cannot show', () => {
  assert.equal(checkExperiment(base(), 'x').id, 'x');
  assert.throws(() => checkExperiment(base({ id: 'y' }), 'x'), /id must match/);
  assert.throws(() => checkExperiment(base({ status: 'done' }), 'x'), /status must be/);
  assert.throws(() => checkExperiment(base({ status: 'moved' }), 'x'), /where it went/);
  assert.throws(() => checkExperiment(base({ status: 'dropped' }), 'x'), /says why/);
  assert.throws(() => checkExperiment(base({ question: '' }), 'x'), /question is missing/);
  assert.throws(() => checkExperiment(base({ css: '../x.css' }), 'x'), /css is a file name/);
  assert.throws(() => checkExperiment(base({ findings: [{ text: 'no time' }] }), 'x'), /at and text/);
});

test('all four checks ticked reads Ready to move; Trying first', () => {
  assert.equal(statusOf(base()), 'trying');
  assert.equal(statusOf(base({ checklist: { ...ALL, agreed: false } })), 'trying');
  assert.equal(statusOf(base({ checklist: ALL })), 'ready');
  assert.equal(statusOf(base({ status: 'moved', moved_to: { page: '#/today', version: 'v1' }, checklist: ALL })), 'moved');
  const xs = [base({ id: 'd', name: 'D', status: 'dropped', dropped_because: 'no' }), base({ id: 'r', name: 'R', checklist: ALL }), base({ id: 't', name: 'T' }), base({ id: 'm', name: 'M', status: 'moved', moved_to: { page: '/', version: 'v2' } })];
  assert.deepEqual(sortExperiments(xs).map((x) => x.id), ['t', 'r', 'm', 'd']);
  assert.deepEqual(STATUSES.map((s) => s.name), ['Trying', 'Ready to move', 'Moved', 'Dropped']);
});

test('the pages: index, experiment and frame, with their tags and no inline script', () => {
  const xs = [base({ id: 'a', name: 'A <b>', status: 'dropped', dropped_because: 'Too <slow>' }), base({ id: 'b', name: 'B', findings: [{ at: '2026-12-01T10:00Z', text: 'old' }, { at: '2026-12-01T12:00Z', text: 'new', walk: '/x/' }] })];
  const out = workshopFiles(xs, { 'workshop.js': '//', 'a/piece.js': '//' }, page);
  assert.deepEqual(Object.keys(out).sort(), ['workshop/a/frame.html', 'workshop/a/index.html', 'workshop/a/piece.js', 'workshop/b/frame.html', 'workshop/b/index.html', 'workshop/index.html', 'workshop/workshop.js']);
  const idx = out['workshop/index.html'];
  assert.match(idx, /<h1>Workshop<\/h1>/);
  assert.match(idx, /<legend>Show<\/legend>/);
  assert.ok(idx.indexOf('href="/workshop/b/"') < idx.indexOf('href="/workshop/a/"'), 'Trying before Dropped');
  assert.match(idx, /Dropped: Too &lt;slow&gt;/);
  assert.ok(!idx.includes('A <b>'), 'names escaped');
  assert.match(idx, /<script defer src="\/workshop\/workshop.js"><\/script>/);
  const b = out['workshop/b/index.html'];
  assert.match(b, /title="Live experiment: B"/);
  assert.match(b, /<legend>Width<\/legend>/);
  assert.match(b, /<legend>Try it as:<\/legend>/);
  assert.ok(b.indexOf('new') < b.indexOf('old'), 'newest finding first');
  for (const html of Object.values(out).filter((s) => s.startsWith('<!doctype'))) {
    for (const k of OG) assert.ok(html.includes(`property="${k}"`), k);
    for (const k of TW) assert.ok(html.includes(`name="${k}"`), k);
    assert.match(html, /<link rel="canonical" href="https:\/\/crm\.tool\.sovereignweb\.site\/workshop\//);
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), 'no inline script');
  }
  const f = frameHtml(xs[1]);
  assert.match(f, /<meta name="robots" content="noindex">/);
  assert.match(f, /data-experiment="b"/);
  assert.match(frameHtml(base({ id: 'c', name: 'The Board, columns by stage' })), />Back to The Board in the workshop</);
  assert.match(f, /script-src 'self'/);
});

test('renderPages writes the workshop and its agent views from crm/workshop/', () => {
  const ws = readWorkshop(join(ROOT, 'crm/workshop'));
  assert.ok(ws.experiments.length >= 3);
  for (const id of ['decisions', 'welcome-next', 'the-board']) assert.ok(ws.files[`${id}/piece.js`], `${id}/piece.js`);
  for (const f of ['workshop.js', 'frame.js', 'workshop.css', 'frame.css']) assert.ok(ws.files[f], f);
  const files = renderPages({ team: { agents: [] }, repos: { repos: [], vaults: [] }, decisions: { decisions: [] }, map: { cleanup: [] }, workshop: ws, at: '2026-12-01T10:00:00Z' });
  for (const id of ['decisions', 'welcome-next', 'the-board']) {
    assert.ok(files[`workshop/${id}/index.html`] && files[`workshop/${id}/frame.html`], id);
    assert.equal(JSON.parse(files[`workshop/${id}/index.json`]).data.id, id);
  }
  const v = JSON.parse(files['workshop/index.json']);
  assert.equal(v.schema, 'crm.view/1');
  assert.equal(v.data.experiments.length, ws.experiments.length);
  assert.match(files['admin/index.html'], /<a href="\/workshop\/">Workshop<\/a>/);
});
