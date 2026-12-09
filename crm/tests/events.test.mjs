// R38-1: events, day folders and the five strands, read only (cl-2.crm.ux gen 4's flows, Site__Agent__UX 8ba86a5).
// Made-up people at example domains only. By cl-2.crm.llm-dev@dinis gen 6, 9 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as CRM from '../model/crm.mjs';
import * as EV from '../model/events.mjs';

const j = (o) => JSON.stringify(o);
const rec = (slug, day, extra = {}) => j({ schema: 'bh.person/1', id: `person:${slug}`, day, name: `${slug} Example`, role: 'not listed', org: 'Example Org', source: { file: 'x' }, status: 'met', added_by: 'day-agent', added_at: `${day}T12:00:00Z`, ...extra });
const base = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', name: 'Made-up Conference week' }),
  'orgs/acme.json': j({ schema: 'crm.org/1', id: 'acme', name: 'Acme Example', domain: 'acme.example' }),
  'people/ana-a.json': j({ schema: 'crm.person/1', id: 'ana-a', name: 'Ana Example', org: 'acme', emails: ['ana@acme.example'], added_at: '2026-12-09T10:00:00Z' }),
  'days/2026-12-09/people/ana-a/record.json': rec('ana-a', '2026-12-09'),
  'days/2026-12-09/people/ana-a/notes.md': '# raw\n',
  'days/2026-12-09/people/bo-b/record.json': rec('bo-b', '2026-12-09'),
  'days/2026-12-08/people/cy-c/record.json': rec('cy-c', '2026-12-08'),
  'days/2026-12-08/people/cy-c/notes.md': 'n',
  'days/2026-12-08/people/cy-c/draft.md': 'd',
  'days/2026-12-08/people/cy-c/article-topic.md': 'a',
});
const draft = (files, at, { approved, sent } = {}) => {
  files['drafts/d1.json'] = j({ v: 1, id: 'd1', crm: { org: 'acme', person: 'ana-a' }, to: 'ana@acme.example', subject: 's', text: 't', created_at: at, created_by: 'agent' });
  if (approved) files['drafts/d1.approved.json'] = j({ draft_id: 'd1', signed_at: approved, draft_sha256: 'a'.repeat(64) });
  if (sent) files['sent/d1.json'] = j({ draft_id: 'd1', sent_at: sent });
  return files;
};

test('a vault without day folders or events reads as before', () => {
  const v = CRM.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', name: 'T' }) });
  assert.equal(v.day_files, undefined, 'readVault adds nothing for a vault without them');
  assert.deepEqual(EV.gatherings(v), []);
});

test('day folders are read by date and slug, file names only, never the notes text', () => {
  const v = CRM.readVault(base());
  const dd = EV.dayData(v);
  assert.equal(dd.days.length, 3);
  const cy = dd.days.find((d) => d.slug === 'cy-c');
  assert.deepEqual(cy.files.sort(), ['article-topic.md', 'draft.md', 'notes.md', 'record.json']);
  assert.equal(cy.record.schema, 'bh.person/1');
  assert.ok(!JSON.stringify(v).includes('# raw'), 'notes text is not kept');
});

test('with no event record, one event is read from the folders and says so', () => {
  const [g] = EV.gatherings(CRM.readVault(base()));
  assert.deepEqual({ id: g.id, name: g.name, starts: g.starts, ends: g.ends, derived: g.derived }, { id: 'days', name: 'Event, 8 to 9 Dec 2026 (no event record yet)', starts: '2026-12-08', ends: '2026-12-09', derived: true });
});

test('a derived event is named by its dates, never the vault', () => {
  assert.equal(EV.derivedName('2026-12-09', '2026-12-09'), 'Event on 9 Dec 2026 (no event record yet)');
  assert.equal(EV.derivedName('2026-11-30', '2026-12-02'), 'Event, 30 Nov to 2 Dec 2026 (no event record yet)');
  assert.equal(EV.derivedName('2026-12-30', '2027-01-02'), 'Event, 30 Dec 2026 to 2 Jan 2027 (no event record yet)');
});

test('an event record dates its people; folders outside its dates are not its people', () => {
  const f = { ...base(), 'crm/gatherings/conf-d2.json': j({ schema: 'crm.gathering/1', id: 'conf-d2', name: 'Made-up Conference, day 2', starts: '2026-12-09', ends: '2026-12-09', added_by: 'owner', added_at: '2026-12-09T14:00:00Z' }) };
  const v = CRM.readVault(f);
  assert.deepEqual(EV.gatherings(v).map((g) => [g.id, g.derived]), [['conf-d2', false], ['days', true]]);
  assert.deepEqual(EV.gatheringPeople(v, 'conf-d2').map((m) => m.slug).sort(), ['ana-a', 'bo-b']);
  // ux gen 5 W4: the day no record covers is its own event, named by its date, holding only that day; no warning line.
  const d = EV.gatherings(v).find((g) => g.id === 'days');
  assert.equal(d.name, 'Event on 8 Dec 2026 (no event record yet)'); assert.deepEqual(d.days, ['2026-12-08']);
  assert.deepEqual(EV.gatheringPeople(v, 'days').map((m) => m.slug), ['cy-c']);
  assert.deepEqual(EV.gatheringWarnings(v), []);
});

test('a broken event record is warned about and not used', () => {
  const f = { ...base(), 'crm/gatherings/bad.json': j({ schema: 'crm.gathering/1', id: 'bad', name: '', starts: '2026-12-10', ends: '2026-12-09', added_by: '', added_at: 'today' }) };
  const v = CRM.readVault(f);
  const w = EV.gatheringWarnings(v).join('\n');
  assert.equal(w, 'An event record is not used (it has no name; it ends before it starts; it does not say who added it; its time added is not an ISO time): crm/gatherings/bad.json');
  assert.equal(EV.gatherings(v)[0].derived, true, 'falls back to the folders');
});

test('a person met on two days is one entry with both days', () => {
  const f = { ...base(), 'days/2026-12-08/people/ana-a/record.json': rec('ana-a', '2026-12-08') };
  const ms = EV.gatheringPeople(CRM.readVault(f), 'days');
  const ana = ms.filter((m) => m.slug === 'ana-a');
  assert.equal(ana.length, 1); assert.deepEqual(ana[0].days, ['2026-12-08', '2026-12-09']); assert.equal(ana[0].day, '2026-12-08');
  assert.equal(ana[0].person.name, 'Ana Example', 'joined to the shared record by slug');
});

test('strands from the folder alone: debrief, a draft and an article waiting for Dinis', () => {
  const v = CRM.readVault(base());
  const st = (slug) => EV.strands(v, EV.gatheringPeople(v, 'days').find((m) => m.slug === slug));
  const cy = st('cy-c');
  assert.match(cy.articles.why, /found in the folder, waiting for you/);
  assert.equal(cy.debrief.state, 'ready'); assert.equal(cy['follow-up'].state, 'waiting'); assert.equal(cy.articles.state, 'waiting'); assert.equal(cy.materials.state, 'none');
  assert.deepEqual([cy.status.step, cy.status.who], ['Approve the follow-up', 'you']);
  assert.equal(cy.debrief.source.by, 'day-agent');
  const bo = st('bo-b');
  assert.equal(bo.debrief.state, 'making'); assert.deepEqual([bo.status.step, bo.status.who], ['Make the follow-up draft', 'agent']);
});

test('the follow-up strand follows the outbox: draft, approved, sent, replied', () => {
  const at = (files) => { const v = CRM.readVault(files); return EV.strands(v, EV.gatheringPeople(v, 'days').find((m) => m.slug === 'ana-a')); };
  let s = at(draft(base(), '2026-12-09T15:00:00Z'));
  assert.equal(s['follow-up'].state, 'waiting'); assert.equal(s.status.step, 'Approve the follow-up');
  s = at(draft(base(), '2026-12-09T15:00:00Z', { approved: '2026-12-09T16:00:00Z' }));
  assert.equal(s['follow-up'].state, 'ready'); assert.deepEqual([s.status.step, s.status.who], ['Send the follow-up', 'you']);
  s = at(draft(base(), '2026-12-09T15:00:00Z', { approved: '2026-12-09T16:00:00Z', sent: '2026-12-09T17:00:00Z' }));
  assert.equal(s['follow-up'].state, 'sent'); assert.deepEqual([s.status.step, s.status.who], ['Wait for a reply', 'them']);
  const f = draft(base(), '2026-12-09T15:00:00Z', { approved: '2026-12-09T16:00:00Z', sent: '2026-12-09T17:00:00Z' });
  f['crm/actions/a1.json'] = j({ schema: 'crm.action/1', id: 'a1', org: 'acme', person: 'ana-a', kind: 'email', direction: 'in', at: '2026-12-10T09:00:00Z', by: 'owner', summary: 'made up', logged_at: '2026-12-10T09:00:00Z' });
  s = at(f);
  assert.deepEqual([s.status.step, s.status.who], ['Follow up on their reply', 'you']);
});

test('ticks wait before the send: an approved draft with an article proposed asks for the ticks first', () => {
  const f = draft(base(), '2026-12-09T15:00:00Z', { approved: '2026-12-09T16:00:00Z' });
  f['days/2026-12-09/people/ana-a/infographic.svg'] = '<svg/>';
  const v = CRM.readVault(f);
  const s = EV.strands(v, EV.gatheringPeople(v, 'days').find((m) => m.slug === 'ana-a'));
  assert.equal(s.materials.state, 'waiting'); assert.equal(s.status.step, 'Tick articles and materials');
});

test('an unreadable record.json is said, not fatal', () => {
  const f = { ...base(), 'days/2026-12-09/people/dee-d/record.json': '{ not json' };
  const v = CRM.readVault(f);
  const s = EV.strands(v, EV.gatheringPeople(v, 'days').find((m) => m.slug === 'dee-d'));
  // ux gen 5 W1: its own words, no error name; the agent saves it again before a draft is made.
  assert.equal(s.debrief.state, 'unreadable'); assert.equal(s.debrief.why, 'The record could not be read. Ask the event agent to save it again.');
  assert.equal(s.status.step, 'Save the record again'); assert.equal(s.status.who, 'agent');
  assert.ok(!JSON.stringify(s).includes('SyntaxError'), 'the error name stays off the page');
});

test('the batch view: Dinis\'s waits first, then by name; filters waiting and not started', () => {
  const v = CRM.readVault(base());
  const rows = EV.eventBatch(v, 'days');
  assert.deepEqual(rows.map((r) => [r.slug, r.next.who]), [['cy-c', 'you'], ['ana-a', 'agent'], ['bo-b', 'agent']]);
  assert.equal(rows.find((r) => r.slug === 'ana-a').org, 'Acme Example', 'the shared org name');
  assert.equal(rows.find((r) => r.slug === 'bo-b').org, 'Example Org', 'the folder\'s org when no shared record');
  assert.deepEqual(EV.eventBatch(v, 'days', { filter: 'waiting' }).map((r) => r.slug), ['cy-c']);
  assert.deepEqual(EV.eventBatch(v, 'days', { filter: 'not-started' }).map((r) => r.slug), ['ana-a', 'bo-b']);
  assert.deepEqual(EV.eventBatch(v, 'nope'), []);
});

test('the schema file matches what the model checks', () => {
  const s = JSON.parse(readFileSync(new URL('../model/schemas/crm.gathering-1.json', import.meta.url), 'utf8'));
  assert.equal(s.title, 'crm.gathering/1');
  assert.deepEqual(s.required, ['schema', 'id', 'name', 'starts', 'ends', 'added_by', 'added_at']);
  assert.deepEqual(EV.STRAND_STATES.map((x) => x.label), ['none yet', 'being made', 'waiting for you', 'ready', 'sent', 'could not be read']);
});

test('the view escapes what the folders hold and links by slug only', async () => {
  const EVV = await import('../site/events-view.mjs');
  const f = { ...base(), 'days/2026-12-09/people/ev-e/record.json': rec('ev-e', '2026-12-09', { name: '<img src=x onerror=alert(1)>', org: '"Quoted" & Co' }) };
  const v = CRM.readVault(f);
  const html = EVV.eventPage(v, 'days') + EVV.eventPersonPage(v, 'days', 'ev-e') + EVV.todayLine(v);
  assert.ok(!html.includes('<img'), 'no raw markup from a record');
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /&quot;Quoted&quot; &amp; Co/);
  assert.match(EVV.eventPage(v, 'days', { filter: 'bogus' }), /aria-current="true">Everyone/, 'an unknown filter shows everyone');
  assert.match(EVV.eventPage(v, 'nope'), /No such event/);
  assert.equal(EVV.todayLine(CRM.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', name: 'T' }) })), '');
  assert.equal(EVV.eventAskRecords(v, 'days').length, 4);
});

test('qa Q11, Q12, Q14: nothing under days/ or crm/gatherings/ is dropped silently', () => {
  const f = { ...base(),
    'crm/gatherings/conf.json': j({ schema: 'crm.gathering/1', id: 'conf', name: 'Made-up Conference', starts: '2026-12-08', ends: '2026-12-09', added_by: 'owner', added_at: '2026-12-08T09:00:00Z' }),
    'crm/gatherings/broken.json': '{ nope',
    'days/2026-12-11/people/late-l/record.json': rec('late-l', '2026-12-11'),
    'days/2026-13-45/people/odd-o/record.json': rec('odd-o', '2026-13-45'),
    'days/2026-12-09/people/Caps-C/record.json': rec('caps', '2026-12-09'),
    'days/2026-12-09/people/ana-a/photos/1.jpg': '',
  };
  const v = CRM.readVault(f), w = EV.gatheringWarnings(v).join('\n');
  // ux gen 5 (14:54 UTC): plain words first, the path second, no error name.
  assert.deepEqual(EV.gatheringWarnings(v), [
    'An event record could not be read: crm/gatherings/broken.json',
    'A folder name is not a person\'s name in lower case (letters, digits and -): days/2026-12-09/people/Caps-C/',
    'A file is nested deeper than a person\'s folder: days/2026-12-09/people/ana-a/photos/1.jpg',
    'A folder is not a date: days/2026-13-45/',
  ]);
  assert.ok(!w.includes('SyntaxError'));
  // W4: the 11th, which conf does not cover, is its own event; late-l is in it.
  assert.deepEqual(EV.gatherings(v).map((g) => g.id), ['conf', 'days']);
  assert.deepEqual(EV.gatheringPeople(v, 'days').map((m) => m.slug), ['late-l']);
  assert.ok(!EV.gatherings(CRM.readVault({ 'days/2026-13-45/people/odd-o/record.json': rec('odd-o', '2026-13-45') })).length, 'an impossible date makes no event');
});

test('qa Q13: a person on two days keeps the first record that parses', () => {
  const f = { ...base(), 'days/2026-12-08/people/ana-a/record.json': '{ broken' };
  const v = CRM.readVault(f);
  const ana = EV.gatheringPeople(v, 'days').find((m) => m.slug === 'ana-a');
  assert.equal(ana.record.day, '2026-12-09'); assert.equal(ana.error, ''); assert.deepEqual(ana.errors, ['2026-12-08: SyntaxError']);
});

test('qa Q12: the event pages say what was not shown, escaped', async () => {
  const EVV = await import('../site/events-view.mjs');
  const v = CRM.readVault({ ...base(), 'crm/gatherings/<b>.json': '{ nope' });
  for (const html of [EVV.eventPage(v, 'days'), EVV.eventsPage(v)]) {
    assert.match(html, /1 thing in the vault not shown here/);
    assert.match(html, /An event record could not be read: crm\/gatherings\/&lt;b&gt;\.json/);
  }
  assert.ok(!EVV.eventPage(CRM.readVault(base()), 'days').includes('not shown here'));
});

test('ux gen 5 W2, W6: no file paths in the page words; an empty Due cell', async () => {
  const EVV = await import('../site/events-view.mjs');
  const empty = EVV.eventsPage(CRM.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', name: 'T' }) }));
  assert.match(empty, /No events yet\. They show here once an event agent records the people met on a day\./);
  const page = EVV.eventPage(CRM.readVault(base()), 'days');
  assert.match(page, /Named by its dates: there is no event record yet\. Ask the event agent to add one to give it a name\./);
  for (const html of [empty, page]) assert.ok(!/days\/&lt;date|crm\/gatherings/.test(html), 'no paths in the words');
  assert.ok(!page.includes('not set yet</td>')); assert.match(page, /<td><\/td><\/tr>/);
});

test('a real event with the id "days" does not hide the uncovered days', () => {
  const f = { ...base(), 'crm/gatherings/days.json': j({ schema: 'crm.gathering/1', id: 'days', name: 'Made-up Days', starts: '2026-12-09', ends: '2026-12-09', added_by: 'owner', added_at: '2026-12-09T09:00:00Z' }) };
  const v = CRM.readVault(f);
  assert.deepEqual(EV.gatherings(v).map((g) => [g.id, g.derived]), [['days', false], ['_days', true]]);
  assert.deepEqual(EV.gatheringPeople(v, '_days').map((m) => m.slug), ['cy-c']);
});

// cl-2.crm.security gen 3, R38-2a-1 (Site__Agent__Security df418bc): what goes to a model never carries the day files
// (v.day_files) or a day file's text. Ask on the event pages, the read tools and askView itself are checked.
test('security R38-2a-1: Ask payloads and the read tools never carry day files or their text', async () => {
  const EVV = await import('../site/events-view.mjs');
  const { makeReadTools } = await import('../llm/tools.mjs');
  const SECRET = 'MADE-UP-NOTE-TEXT-7f3a';
  const f = { ...base(), 'days/2026-12-09/people/ana-a/notes.md': SECRET, 'days/2026-12-09/people/ana-a/draft.md': SECRET,
    'days/2026-12-09/people/bo-b/record.json': rec('bo-b', '2026-12-09', { met: SECRET, questions: [SECRET] }),
    'crm/gatherings/conf.json': j({ schema: 'crm.gathering/1', id: 'conf', name: 'Made-up Conference', starts: '2026-12-08', ends: '2026-12-09', added_by: 'owner', added_at: '2026-12-08T09:00:00Z', where: 'x', notes: SECRET }) };
  const v = CRM.readVault(f);
  assert.ok(Object.keys(v.day_files).length, 'the vault does hold day files');
  const clean = (x, what) => { const t = typeof x === 'string' ? x : JSON.stringify(x); assert.ok(!t.includes(SECRET), `${what}: no day file text`); assert.ok(!t.includes('day_files'), `${what}: no day_files`); };
  for (const id of ['conf', 'days', 'nope']) clean(EVV.eventAskRecords(v, id), `eventAskRecords ${id}`);
  const tools = makeReadTools({ v, crm: CRM, now: Date.parse('2026-12-09T15:00:00Z') });
  const args = { stage: '', name_or_id: 'Acme Example', open_only: false, id: 'x', name: 'Ana', days: 30 };
  for (const t of tools) clean(await t.run(args), `tool ${t.name}`);
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  const ask = app.slice(app.indexOf('function askView()'), app.indexOf('function agentPageText()'));
  assert.ok(ask.length > 100 && !ask.includes('day_files') && !ask.includes('dayData'), 'askView never reads the day files');
  assert.match(ask, /page === 'event' && id\) return \{[^}]*records: EVV\.eventAskRecords\(/, 'the event page gives Ask its rows only');
});
