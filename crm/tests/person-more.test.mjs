// F8: notes and research on a person, and who they are connected to (crm/site/person-more.mjs; COMMENT_TARGETS person).
// By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PM from '../site/person-more.mjs';
import { readVault, commentFile, COMMENT_TARGETS } from '../model/crm.mjs';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

test('connections: same company and same events, merged per person, self left out, most reasons first, capped', () => {
  const people = [{ id: 'ada', org: 'o1' }, { id: 'bo', org: 'o1' }, { id: 'cy', org: 'o2' }];
  const c = PM.connections({ id: 'ada', org: 'o1', events: [{ id: 'e1', name: 'Made-up Summit' }] }, { people, atEvent: () => ['ada', 'bo', 'dee'], nameOf: (s) => ({ bo: 'Bo <b>', dee: 'Dee' }[s] || '') });
  assert.deepEqual(c.list.map((x) => [x.id, x.why]), [['bo', ['same company', 'met at Made-up Summit']], ['dee', ['met at Made-up Summit']]]);
  const h = PM.connectedHtml(c, { esc });
  assert.match(h, /href="#\/person\/bo">Bo &lt;b&gt;<\/a>/);
  const many = PM.connections({ id: 'x', org: 'o', events: [] }, { people: Array.from({ length: 40 }, (_, i) => ({ id: 'p' + i, org: 'o' })) });
  assert.equal(many.list.length, PM.CONNECTED_MAX); assert.equal(many.more, 10);
  assert.match(PM.connectedHtml({ list: [], more: 0 }, { esc }), /No one else/);
});

test('research: one ask per person; open asks are named instead of a second button; read-only shows none', () => {
  assert.equal(PM.researchTitle('  Ada Lovelace (made up) '), 'Research Ada Lovelace (made up)');
  assert.match(PM.researchHtml('Ada', [], { esc, canEdit: true }), /id="person-ask-research"/);
  assert.equal(PM.researchHtml('Ada', [], { esc, canEdit: false }), '');
  const named = PM.researchHtml('Ada', [{ id: 't-1', title: 'Research Ada', stage: 'asked' }], { esc, canEdit: true });
  assert.match(named, /Research asked: <a href="#\/task\/t-1">Research Ada<\/a>/); assert.doesNotMatch(named, /person-ask-research/);
  assert.equal(PM.RESEARCH_OWNER, 'cl-2.crm.workflow@dinis');
});

test('a comment may be on a person: one in People or one only in a day folder; not on someone the vault does not hold', () => {
  assert.ok(COMMENT_TARGETS.includes('person'));
  const files = { 'manifest.json': JSON.stringify({ schema: 'crm.vault/1', owner: 'Pat' }), 'days/2026-12-15/people/dee-made-up/record.json': JSON.stringify({ name: 'Dee (made up)' }) };
  const v = readVault(files);
  const at = '2026-12-16T01:00:00Z';
  const [c] = [].concat(commentFile(v, { id: 'c-1', on: { type: 'person', id: 'dee-made-up' }, text: 'Works on made-up things', by: 'Pat', at }));
  assert.equal(c.record?.on?.type ?? c.on?.type, 'person');
  assert.throws(() => commentFile(v, { id: 'c-2', on: { type: 'person', id: 'nobody-here' }, text: 'x', by: 'Pat', at }), /no such person/);
});

test('F8 fixup: the person page research button has its own id, apart from the debrief research form', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  const debrief = readFileSync(new URL('../site/debrief-add.mjs', import.meta.url), 'utf8');
  assert.match(debrief, /<form id="ask-research"/);
  assert.match(app, /\$\('#person-ask-research'\)\?\.addEventListener\('click'/);
  assert.doesNotMatch(app, /\$\('#ask-research'\)\?\.addEventListener\('click'/);
  assert.doesNotMatch(PM.researchHtml('Ada', [], { esc, canEdit: true }), /id="ask-research"/);
});

test('F8-1: a person target must be a plain slug before any day-folder lookup', () => {
  const files = { 'manifest.json': JSON.stringify({ schema: 'crm.vault/1', owner: 'Pat' }), 'days/2026-12-15/people/dee-made-up/record.json': JSON.stringify({ name: 'Dee (made up)' }) };
  const v = readVault(files), at = '2026-12-16T01:00:00Z';
  for (const bad of ['dee-made-up/', '../dee-made-up', 'Dee-Made-Up', '-dee', 'dee made up', 'x'.repeat(65)])
    assert.throws(() => commentFile(v, { id: 'c-3', on: { type: 'person', id: bad }, text: 'x', by: 'Pat', at }), /no such person/, bad);
});

test('F8-2: an agent\'s note says on the page that it is its own words, not checked; a person\'s does not', async () => {
  const FU = await import('../site/followup.mjs');
  assert.ok(FU.isAgentAuthor('cl-2.crm.workflow@dinis') && FU.isAgentAuthor('a.crm.dev@SovereignWebsite.dinis'));
  for (const p of ['Pat', 'Dinis Cruz', 'pat@example.com', '', null]) assert.ok(!FU.isAgentAuthor(p), String(p));
  const files = { 'manifest.json': JSON.stringify({ schema: 'crm.vault/1', owner: 'Pat' }), 'days/2026-12-15/people/dee-made-up/record.json': JSON.stringify({ name: 'Dee (made up)' }) };
  let v = readVault(files); const at = '2026-12-16T01:00:00Z';
  for (const [id, by] of [['c-a', 'cl-2.crm.workflow@dinis'], ['c-p', 'Pat']]) for (const f of [].concat(commentFile(v, { id, on: { type: 'person', id: 'dee-made-up' }, text: `note by ${by}`, by, at }))) files[f.path] = f.text;
  v = readVault(files);
  const html = FU.commentsSection(v, 'person', 'dee-made-up', {});
  const items = html.split('<li class="comment').slice(1);
  const agent = items.find((x) => x.includes('note by cl-2')), person = items.find((x) => x.includes('note by Pat'));
  assert.match(agent, /^ by-agent"/); assert.match(agent, /an agent's note: its own words, not checked/);
  assert.doesNotMatch(person, /agent's note/);
});

test('isAgentName: one rule for the page and Ask: holders and vault agents by name, else the agent-name form; never an email', async () => {
  const { isAgentName } = await import('../model/crm.mjs');
  const v = { holders: { holders: [{ kind: 'agent', name: 'research-bot' }, { kind: 'person', name: 'Pat' }] }, people: [{ id: 'p-9', name: 'Made-up Helper', type: 'agent' }, { id: 'p-1', name: 'Pat', type: 'contact' }] };
  for (const yes of ['cl-2.crm.workflow@dinis', 'a.crm.dev@SovereignWebsite.dinis', 'research-bot', 'Made-up Helper', 'p-9']) assert.ok(isAgentName(v, yes), yes);
  for (const no of ['Pat', 'Dinis Cruz', 'dinis.cruz@example.org', 'workflow@dinis', 'pat@example.com', '', null]) assert.ok(!isAgentName(v, no), String(no));
  assert.ok(isAgentName(null, 'cl-2.crm.dev@dinis'), 'no vault: the form alone');
});
