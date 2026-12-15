// R38-1: events, day folders and the five strands, read only (cl-2.crm.ux gen 4's flows, Site__Agent__UX 8ba86a5).
// Made-up people at example domains only. By cl-2.crm.llm-dev@dinis gen 6, 9 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as CRM from '../model/crm.mjs';
import * as EV from '../model/events.mjs';
import '../model/debriefs.mjs'; // R39: registers the notes reader with readVault (VAULT_READERS)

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
  // R39-1 (cl-8.crm.llm-dev gen 1): the debrief text is now kept, but only in v.day_text, read by the debrief pages alone;
  // R38's own fields (day_files, dayData) still hold its name only.
  assert.ok(!JSON.stringify({ ...v, day_text: undefined }).includes('# raw'), 'notes text is not kept outside day_text');
  assert.ok(!JSON.stringify(dd).includes('# raw'), 'nor in the events data');
  assert.equal(v.day_text['days/2026-12-09/people/ana-a/notes.md'], '# raw\n');
});

test('with no event record, one event is read from the folders and says so', () => {
  const [g] = EV.gatherings(CRM.readVault(base()));
  assert.deepEqual({ id: g.id, name: g.name, starts: g.starts, ends: g.ends, derived: g.derived }, { id: 'days-2026-12-08', name: 'Event, 8 to 9 Dec 2026 (no event record yet)', starts: '2026-12-08', ends: '2026-12-09', derived: true });
});

test('a derived event is named by its dates, never the vault', () => {
  assert.equal(EV.derivedName('2026-12-09', '2026-12-09'), 'Event on 9 Dec 2026 (no event record yet)');
  assert.equal(EV.derivedName('2026-11-30', '2026-12-02'), 'Event, 30 Nov to 2 Dec 2026 (no event record yet)');
  assert.equal(EV.derivedName('2026-12-30', '2027-01-02'), 'Event, 30 Dec 2026 to 2 Jan 2027 (no event record yet)');
});

test('an event record dates its people; folders outside its dates are not its people', () => {
  const f = { ...base(), 'crm/gatherings/conf-d2.json': j({ schema: 'crm.gathering/1', id: 'conf-d2', name: 'Made-up Conference, day 2', starts: '2026-12-09', ends: '2026-12-09', added_by: 'owner', added_at: '2026-12-09T14:00:00Z' }) };
  const v = CRM.readVault(f);
  assert.deepEqual(EV.gatherings(v).map((g) => [g.id, g.derived]), [['conf-d2', false], ['days-2026-12-08', true]]);
  assert.deepEqual(EV.gatheringPeople(v, 'conf-d2').map((m) => m.slug).sort(), ['ana-a', 'bo-b']);
  // ux gen 5 W4: the day no record covers is its own event, named by its date, holding only that day; no warning line.
  const d = EV.gatherings(v).find((g) => g.id === 'days-2026-12-08');
  assert.equal(d.name, 'Event on 8 Dec 2026 (no event record yet)'); assert.deepEqual(d.days, ['2026-12-08']);
  assert.deepEqual(EV.gatheringPeople(v, 'days-2026-12-08').map((m) => m.slug), ['cy-c']);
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
  const ms = EV.gatheringPeople(CRM.readVault(f), 'days-2026-12-08');
  const ana = ms.filter((m) => m.slug === 'ana-a');
  assert.equal(ana.length, 1); assert.deepEqual(ana[0].days, ['2026-12-08', '2026-12-09']); assert.equal(ana[0].day, '2026-12-08');
  assert.equal(ana[0].person.name, 'Ana Example', 'joined to the shared record by slug');
});

test('strands from the folder alone: debrief, a draft and an article waiting for Dinis', () => {
  const v = CRM.readVault(base());
  const st = (slug) => EV.strands(v, EV.gatheringPeople(v, 'days-2026-12-08').find((m) => m.slug === slug));
  const cy = st('cy-c');
  assert.match(cy.articles.why, /found in the folder, waiting for you/);
  assert.equal(cy.debrief.state, 'ready'); assert.equal(cy['follow-up'].state, 'waiting'); assert.equal(cy.articles.state, 'waiting'); assert.equal(cy.materials.state, 'none');
  assert.deepEqual([cy.status.step, cy.status.who], ['Approve the follow-up', 'you']);
  assert.equal(cy.debrief.source.by, 'day-agent');
  const bo = st('bo-b');
  assert.equal(bo.debrief.state, 'making'); assert.deepEqual([bo.status.step, bo.status.who], ['Make the follow-up draft', 'agent']);
});

test('the follow-up strand follows the outbox: draft, approved, sent, replied', () => {
  const at = (files) => { const v = CRM.readVault(files); return EV.strands(v, EV.gatheringPeople(v, 'days-2026-12-08').find((m) => m.slug === 'ana-a')); };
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
  const s = EV.strands(v, EV.gatheringPeople(v, 'days-2026-12-08').find((m) => m.slug === 'ana-a'));
  assert.equal(s.materials.state, 'waiting'); assert.equal(s.status.step, 'Tick articles and materials');
});

test('an unreadable record.json is said, not fatal', () => {
  const f = { ...base(), 'days/2026-12-09/people/dee-d/record.json': '{ not json' };
  const v = CRM.readVault(f);
  const s = EV.strands(v, EV.gatheringPeople(v, 'days-2026-12-08').find((m) => m.slug === 'dee-d'));
  // ux gen 5 W1: its own words, no error name; the agent saves it again before a draft is made.
  assert.equal(s.debrief.state, 'unreadable'); assert.equal(s.debrief.why, 'The record could not be read. Ask the event agent to save it again.');
  assert.equal(s.status.step, 'Save the record again'); assert.equal(s.status.who, 'agent');
  assert.ok(!JSON.stringify(s).includes('SyntaxError'), 'the error name stays off the page');
});

test('the batch view: Dinis\'s waits first, then by name; filters waiting and not started', () => {
  const v = CRM.readVault(base());
  const rows = EV.eventBatch(v, 'days-2026-12-08');
  assert.deepEqual(rows.map((r) => [r.slug, r.next.who]), [['cy-c', 'you'], ['ana-a', 'agent'], ['bo-b', 'agent']]);
  assert.equal(rows.find((r) => r.slug === 'ana-a').org, 'Acme Example', 'the shared org name');
  assert.equal(rows.find((r) => r.slug === 'bo-b').org, 'Example Org', 'the folder\'s org when no shared record');
  assert.deepEqual(EV.eventBatch(v, 'days-2026-12-08', { filter: 'waiting' }).map((r) => r.slug), ['cy-c']);
  assert.deepEqual(EV.eventBatch(v, 'days-2026-12-08', { filter: 'not-started' }).map((r) => r.slug), ['ana-a', 'bo-b']);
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
  const html = EVV.eventPage(v, 'days-2026-12-08') + EVV.eventPersonPage(v, 'days-2026-12-08', 'ev-e') + EVV.todayLine(v);
  assert.ok(!html.includes('<img'), 'no raw markup from a record');
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /&quot;Quoted&quot; &amp; Co/);
  assert.match(EVV.eventPage(v, 'days-2026-12-08', { filter: 'bogus' }), /aria-current="true">Everyone/, 'an unknown filter shows everyone');
  assert.match(EVV.eventPage(v, 'nope'), /No such event/);
  assert.equal(EVV.todayLine(CRM.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', name: 'T' }) })), '');
  assert.equal(EVV.eventAskRecords(v, 'days-2026-12-08').length, 4);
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
    'A folder is not named like a person (lower case letters, digits and -): days/2026-12-09/people/Caps-C/',
    'A file is nested deeper than a person\'s folder: days/2026-12-09/people/ana-a/photos/1.jpg',
    'A folder is not a date: days/2026-13-45/',
  ]);
  assert.ok(!w.includes('SyntaxError'));
  // W4: the 11th, which conf does not cover, is its own event; late-l is in it.
  assert.deepEqual(EV.gatherings(v).map((g) => g.id), ['conf', 'days-2026-12-11']);
  assert.deepEqual(EV.gatheringPeople(v, 'days-2026-12-11').map((m) => m.slug), ['late-l']);
  assert.ok(!EV.gatherings(CRM.readVault({ 'days/2026-13-45/people/odd-o/record.json': rec('odd-o', '2026-13-45') })).length, 'an impossible date makes no event');
});

test('qa Q13: a person on two days keeps the first record that parses', () => {
  const f = { ...base(), 'days/2026-12-08/people/ana-a/record.json': '{ broken' };
  const v = CRM.readVault(f);
  const ana = EV.gatheringPeople(v, 'days-2026-12-08').find((m) => m.slug === 'ana-a');
  assert.equal(ana.record.day, '2026-12-09'); assert.equal(ana.error, ''); assert.deepEqual(ana.errors, ['2026-12-08: SyntaxError']);
});

test('qa Q12: the event pages say what was not shown, escaped', async () => {
  const EVV = await import('../site/events-view.mjs');
  const v = CRM.readVault({ ...base(), 'crm/gatherings/<b>.json': '{ nope' });
  for (const html of [EVV.eventPage(v, 'days-2026-12-08'), EVV.eventsPage(v)]) {
    assert.match(html, /1 thing in the vault not shown here/);
    assert.match(html, /An event record could not be read: crm\/gatherings\/&lt;b&gt;\.json/);
  }
  assert.ok(!EVV.eventPage(CRM.readVault(base()), 'days-2026-12-08').includes('not shown here'));
});

test('ux gen 5 W2, W6: no file paths in the page words; an empty Due cell', async () => {
  const EVV = await import('../site/events-view.mjs');
  const empty = EVV.eventsPage(CRM.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', name: 'T' }) }));
  assert.match(empty, /No events yet\. They show here once an event agent records the people met on a day\./);
  const page = EVV.eventPage(CRM.readVault(base()), 'days-2026-12-08');
  assert.match(page, /Named by its dates: there is no event record yet\. Ask the event agent to add one to give it a name\./);
  for (const html of [empty, page]) assert.ok(!/days\/&lt;date|crm\/gatherings/.test(html), 'no paths in the words');
  assert.ok(!page.includes('not set yet</td>')); assert.match(page, /<td><\/td><\/tr>/);
});

test('a real event with a derived event\'s id does not hide the uncovered days', () => {
  const f = { ...base(), 'crm/gatherings/days.json': j({ schema: 'crm.gathering/1', id: 'days-2026-12-08', name: 'Made-up Days', starts: '2026-12-09', ends: '2026-12-09', added_by: 'owner', added_at: '2026-12-09T09:00:00Z' }) };
  const v = CRM.readVault(f);
  assert.deepEqual(EV.gatherings(v).map((g) => [g.id, g.derived]), [['days-2026-12-08', false], ['_days-2026-12-08', true]]);
  assert.deepEqual(EV.gatheringPeople(v, '_days-2026-12-08').map((m) => m.slug), ['cy-c']);
});

// cl-2.crm.security gen 3, R38-2a-1 (Site__Agent__Security df418bc): what goes to a model never carries the day files
// (v.day_files) or a day file's text. Ask on the event pages, the read tools and askView itself are checked.
test('security R38-2a-1: Ask payloads and the read tools never carry day files or their text', async () => {
  const EVV = await import('../site/events-view.mjs');
  const { makeReadTools } = await import('../llm/tools.mjs');
  const SECRET = 'DAY_FILE_TEXT_MARKER_NOT_A_SECRET';
  const f = { ...base(), 'days/2026-12-09/people/ana-a/notes.md': SECRET, 'days/2026-12-09/people/ana-a/draft.md': SECRET,
    'days/2026-12-09/people/bo-b/record.json': rec('bo-b', '2026-12-09', { met: SECRET, questions: [SECRET] }),
    'crm/gatherings/conf.json': j({ schema: 'crm.gathering/1', id: 'conf', name: 'Made-up Conference', starts: '2026-12-08', ends: '2026-12-09', added_by: 'owner', added_at: '2026-12-08T09:00:00Z', where: 'x', notes: SECRET }) };
  const v = CRM.readVault(f);
  assert.ok(Object.keys(v.day_files).length, 'the vault does hold day files');
  const clean = (x, what) => { const t = typeof x === 'string' ? x : JSON.stringify(x); assert.ok(!t.includes(SECRET), `${what}: no day file text`); assert.ok(!t.includes('day_files'), `${what}: no day_files`); };
  for (const id of ['conf', 'days-2026-12-08', 'nope']) clean(EVV.eventAskRecords(v, id), `eventAskRecords ${id}`);
  const tools = makeReadTools({ v, crm: CRM, now: Date.parse('2026-12-09T15:00:00Z') });
  const args = { stage: '', name_or_id: 'Acme Example', open_only: false, id: 'x', name: 'Ana', days: 30 };
  for (const t of tools) clean(await t.run(args), `tool ${t.name}`);
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  const ask = app.slice(app.indexOf('function askView()'), app.indexOf('function agentPageText()'));
  assert.ok(ask.length > 100 && !ask.includes('day_files') && !ask.includes('dayData'), 'askView never reads the day files');
  assert.match(ask, /page === 'event' && id\) return \{[^}]*records: EVV\.eventAskRecords\(/, 'the event page gives Ask its rows only');
});

// R38-3, L6 due dates (ux gen 5, 9 Dec 15:03 UTC). Made-up dates: base() meets cy-c on 8 Dec (a draft waits), ana-a and
// bo-b on 9 Dec (Wednesday).
const NOW = Date.parse('2026-12-11T10:00:00Z'); // Friday 11 Dec
const withGap = (f, due_after, unit) => ({ ...f, 'manifest.json': j({ schema: 'crm.vault/1', name: 'T', follow_up: { due_after, unit } }) });
const dueRec = (event, person, due, extra = {}) => j({ v: 1, event, person, due, by: 'Dinis', at: '2026-12-09T15:00:00Z', ...extra });

test('R38-3: no gap set and no date of his own: no due date anywhere (never a built-in value)', async () => {
  const EVV = await import('../site/events-view.mjs');
  const v = CRM.readVault(base());
  assert.equal(EV.followUpGap(v), null);
  assert.ok(EV.eventBatch(v, 'days-2026-12-08', { now: NOW }).every((r) => r.due === null));
  assert.match(EVV.eventPersonPage(v, 'days-2026-12-08', 'ana-a', { now: NOW }), /No due date yet\. Set one here, or set the follow-up gap for the vault\./);
  assert.match(EVV.eventPage(v, 'days-2026-12-08', { now: NOW }), /<td><\/td><\/tr>/, 'an empty Due cell');
});

test('R38-3: the gap counts from the day they were met, in days or working days', () => {
  assert.equal(EV.addDays('2026-12-09', 2), '2026-12-11');
  assert.equal(EV.addDays('2026-12-11', 2, true), '2026-12-15', 'Friday plus 2 working days is Tuesday');
  assert.equal(EV.addDays('2026-12-12', 1, true), '2026-12-14', 'Saturday plus 1 working day is Monday');
  assert.equal(EV.addDays('2026-12-09', 0, true), '2026-12-09');
  const v = CRM.readVault(withGap(base(), 2, 'working days'));
  const by = Object.fromEntries(EV.eventBatch(v, 'days-2026-12-08', { now: NOW }).map((r) => [r.slug, r.due]));
  assert.equal(by['cy-c'].date, '2026-12-10'); assert.equal(by['cy-c'].state, 'overdue'); assert.equal(by['cy-c'].days, 1);
  assert.equal(by['ana-a'].date, '2026-12-11'); assert.equal(by['ana-a'].state, 'today'); assert.equal(by['ana-a'].from, 'gap');
  const d = CRM.readVault(withGap(base(), 3, 'days'));
  assert.equal(EV.eventBatch(d, 'days-2026-12-08', { now: NOW }).find((r) => r.slug === 'ana-a').due.state, 'tomorrow');
  for (const bad of [{ due_after: -1, unit: 'days' }, { due_after: 2.5, unit: 'days' }, { due_after: 2, unit: 'weeks' }, { due_after: '2', unit: 'days' }]) {
    const b = CRM.readVault({ ...base(), 'manifest.json': j({ schema: 'crm.vault/1', name: 'T', follow_up: bad }) });
    assert.equal(EV.followUpGap(b), null, JSON.stringify(bad));
    assert.match(EV.gatheringWarnings(b).join('\n'), /The follow-up gap in the vault settings is not used .*: manifest\.json/);
  }
});

test('R38-3: his own date wins over the gap, says who set it, and Clear deletes only that file', async () => {
  const EVV = await import('../site/events-view.mjs');
  const f = { ...withGap(base(), 2, 'days'), 'crm/follow-up/days-2026-12-08/ana-a.json': dueRec('days-2026-12-08', 'ana-a', '2026-12-09') };
  const v = CRM.readVault(f);
  const r = EV.eventBatch(v, 'days-2026-12-08', { now: NOW }).find((x) => x.slug === 'ana-a');
  assert.deepEqual([r.due.date, r.due.from, r.due.by, r.due.state, r.due.days], ['2026-12-09', 'set', 'Dinis', 'overdue', 2]);
  const page = EVV.eventPersonPage(v, 'days-2026-12-08', 'ana-a', { now: NOW });
  assert.match(page, /9 Dec 2026, overdue by 2 days/); assert.match(page, /\(set by Dinis, 9 Dec 2026\)/); assert.match(page, /id="due-clear"/);
  assert.match(EVV.eventPersonPage(v, 'days-2026-12-08', 'bo-b', { now: NOW }), /\(worked out from: met 9 Dec 2026 plus 2 days\)/);
  assert.ok(!EVV.eventPersonPage(v, 'days-2026-12-08', 'bo-b', { now: NOW, canSet: false }).includes('due-form'), 'no form for a reader who cannot write');
  assert.deepEqual(EV.clearDueFile(v, 'days-2026-12-08', 'ana-a'), { path: 'crm/follow-up/days-2026-12-08/ana-a.json', text: null });
  assert.throws(() => EV.clearDueFile(v, 'days-2026-12-08', 'bo-b'), /No due date was set here/);
});

test('R38-3: the writer writes one sidecar and refuses what it cannot stand behind', () => {
  const v = CRM.readVault(base());
  const fi = EV.dueFile(v, 'days-2026-12-08', 'bo-b', { due: '2026-12-12', by: 'Dinis', at: '2026-12-09T15:10:00Z' });
  assert.equal(fi.path, 'crm/follow-up/days-2026-12-08/bo-b.json');
  assert.deepEqual(JSON.parse(fi.text), { v: 1, event: 'days-2026-12-08', person: 'bo-b', due: '2026-12-12', by: 'Dinis', at: '2026-12-09T15:10:00Z' });
  const ok = { due: '2026-12-12', by: 'Dinis', at: '2026-12-09T15:10:00Z' };
  assert.throws(() => EV.dueFile(v, 'nope', 'bo-b', ok), /no such event/);
  assert.throws(() => EV.dueFile(v, 'days-2026-12-08', 'zed-z', ok), /not met at this event/);
  assert.throws(() => EV.dueFile(v, 'days-2026-12-08', '../x', ok), /not an event and a person this page can name/);
  for (const due of ['', '2026-02-30', '12/12/2026', '2026-12-12T00:00:00Z']) assert.throws(() => EV.dueFile(v, 'days-2026-12-08', 'bo-b', { ...ok, due }), /as a date/, due);
  assert.throws(() => EV.dueFile(v, 'days-2026-12-08', 'bo-b', { ...ok, by: ' ' }), /who sets/);
  assert.throws(() => EV.dueFile(v, 'days-2026-12-08', 'bo-b', { ...ok, at: 'now' }), /ISO time/);
  // Read back as written, and a schema file that says the same.
  const back = CRM.readVault({ ...base(), [fi.path]: fi.text });
  assert.equal(EV.eventBatch(back, 'days-2026-12-08', { now: NOW }).find((r) => r.slug === 'bo-b').due.date, '2026-12-12');
  const s = JSON.parse(readFileSync(new URL('../model/schemas/crm.due-1.json', import.meta.url), 'utf8'));
  assert.equal(s.title, 'crm.due/1'); assert.deepEqual(s.required, ['v', 'event', 'person', 'due', 'by', 'at']);
});

test('R38-3: a due file that does not match its path or is broken is said and not used', () => {
  const f = { ...base(), 'crm/follow-up/days-2026-12-08/ana-a.json': dueRec('days-2026-12-08', 'bo-b', '2026-12-10'), 'crm/follow-up/days-2026-12-08/bo-b.json': '{ nope', 'crm/follow-up/days-2026-12-08/cy-c.json': dueRec('days-2026-12-08', 'cy-c', '2026-13-01'), 'crm/follow-up/x.txt': 'x' };
  const v = CRM.readVault(f);
  assert.ok(EV.eventBatch(v, 'days-2026-12-08', { now: NOW }).every((r) => r.due === null));
  assert.deepEqual(EV.gatheringWarnings(v), [
    'A due date is not used (its person is not the one in its path): crm/follow-up/days-2026-12-08/ana-a.json',
    'A due date is not used (it could not be read): crm/follow-up/days-2026-12-08/bo-b.json',
    'A due date is not used (due is not a date, YYYY-MM-DD): crm/follow-up/days-2026-12-08/cy-c.json',
    'A file among the due dates is not a due date: crm/follow-up/x.txt',
  ]);
});

test('R38-3: once sent, a due date no longer shows or counts; the person page says "was due"', async () => {
  const EVV = await import('../site/events-view.mjs');
  const f = draft({ ...base(), 'crm/follow-up/days-2026-12-08/ana-a.json': dueRec('days-2026-12-08', 'ana-a', '2026-12-10') }, '2026-12-09T13:00:00Z', { approved: '2026-12-09T14:00:00Z', sent: '2026-12-09T16:00:00Z' });
  const v = CRM.readVault(f);
  const r = EV.eventBatch(v, 'days-2026-12-08', { now: NOW }).find((x) => x.slug === 'ana-a');
  assert.equal(r.strands['follow-up'].state, 'sent'); assert.equal(r.due.counts, false);
  assert.deepEqual(EV.eventBatch(v, 'days-2026-12-08', { filter: 'overdue', now: NOW }).map((x) => x.slug), []);
  const html = EVV.eventPersonPage(v, 'days-2026-12-08', 'ana-a', { now: NOW });
  assert.match(html, /Was due 10 Dec 2026 \(set by Dinis/); assert.ok(!html.includes('due-form') && !html.includes('overdue'));
});

test('R38-3: Overdue filter, sort by due (overdue first, soonest, none last, ties by name), Today and Ask', async () => {
  const EVV = await import('../site/events-view.mjs');
  const f = { ...base(), 'days/2026-12-09/people/ab-a/record.json': rec('ab-a', '2026-12-09'),
    'crm/follow-up/days-2026-12-08/bo-b.json': dueRec('days-2026-12-08', 'bo-b', '2026-12-10'), 'crm/follow-up/days-2026-12-08/ab-a.json': dueRec('days-2026-12-08', 'ab-a', '2026-12-10'), 'crm/follow-up/days-2026-12-08/cy-c.json': dueRec('days-2026-12-08', 'cy-c', '2026-12-14') };
  const v = CRM.readVault(f);
  assert.deepEqual(EV.eventBatch(v, 'days-2026-12-08', { sort: 'due', now: NOW }).map((r) => r.slug), ['ab-a', 'bo-b', 'cy-c', 'ana-a']);
  assert.deepEqual(EV.eventBatch(v, 'days-2026-12-08', { filter: 'overdue', now: NOW }).map((r) => r.slug), ['ab-a', 'bo-b']);
  const page = EVV.eventPage(v, 'days-2026-12-08', { filter: 'overdue', sort: 'due', now: NOW });
  assert.match(page, /<span class="due due-overdue"><span class="due-mark" aria-hidden="true">!<\/span> 10 Dec 2026, overdue by 1 day<\/span>/, 'words and a mark, not colour alone');
  assert.match(page, /href="#\/event\/days-2026-12-08\?show=overdue&amp;sort=due"|href="#\/event\/days-2026-12-08\?show=overdue&sort=due"/);
  assert.match(page, /, 2 overdue\. Nothing is sent from here\./);
  assert.match(EVV.todayLine(v, { now: NOW }), /\(4 met, 1 waiting for you, 2 overdue\)/);
  assert.match(EVV.todayLine(v, { now: NOW }), /href="#\/event\/days-2026-12-08\?show=overdue"/);
  assert.equal(EVV.eventAskRecords(v, 'days-2026-12-08', { now: NOW }).find((x) => x.data.name === 'bo-b Example').data.due, '10 Dec 2026, overdue by 1 day');
});

test('R38-3: events has an agent view (out of VIEW_EXEMPT), with its counts and the writes it allows', () => {
  assert.ok(CRM.VIEW_PAGES.includes('events')); assert.ok(!('events' in CRM.VIEW_EXEMPT));
  const v = CRM.readVault({ ...base(), 'crm/follow-up/days-2026-12-08/bo-b.json': dueRec('days-2026-12-08', 'bo-b', '2026-12-10') });
  const view = CRM.pageView(v, 'events', { now: NOW });
  assert.equal(view.schema, 'crm.view/1'); assert.equal(view.links.human, '#/events');
  assert.equal(view.summary.line, '1 event, 3 met, 1 waiting for you, 1 overdue (today 2026-12-11)');
  assert.deepEqual(view.actions.map((a) => [a.id, a.who, a.via]), [['due', 'Dinis', 'dueFile, clearDueFile'], ['materials', 'Dinis', 'materialRequestFile, cancelMaterialFile']]);
  assert.equal(view.data[0].rows.find((r) => r.id === 'bo-b').due_state, 'overdue');
  const md = CRM.viewMarkdown(view);
  assert.match(md, /crm\/follow-up\/<event-id>\/<slug>\.json/); assert.ok(!md.includes('# raw'), 'no notes text');
});

test('qa Q16: one derived event per run of consecutive uncovered days, never a span over a real event', () => {
  const f = { 'manifest.json': j({ schema: 'crm.vault/1', name: 'T' }),
    'crm/gatherings/conf.json': j({ schema: 'crm.gathering/1', id: 'conf', name: 'Made-up Conference', starts: '2026-12-08', ends: '2026-12-10', added_by: 'owner', added_at: '2026-12-08T09:00:00Z' }),
    'days/2026-12-01/people/early-e/record.json': rec('early-e', '2026-12-01'), 'days/2026-12-02/people/next-n/record.json': rec('next-n', '2026-12-02'),
    'days/2026-12-09/people/mid-m/record.json': rec('mid-m', '2026-12-09'), 'days/2026-12-20/people/late-l/record.json': rec('late-l', '2026-12-20') };
  const v = CRM.readVault(f);
  assert.deepEqual(EV.gatherings(v).map((g) => [g.id, g.name]), [['conf', 'Made-up Conference'],
    ['days-2026-12-01', 'Event, 1 to 2 Dec 2026 (no event record yet)'], ['days-2026-12-20', 'Event on 20 Dec 2026 (no event record yet)']]);
  assert.deepEqual(EV.gatheringPeople(v, 'days-2026-12-01').map((m) => m.slug), ['early-e', 'next-n']);
  assert.deepEqual(EV.gatheringPeople(v, 'days-2026-12-20').map((m) => m.slug), ['late-l']);
  // The id stays when another run appears before it, so a due date set on it stays with it.
  const w = CRM.readVault({ ...f, 'days/2026-11-20/people/first-f/record.json': rec('first-f', '2026-11-20') });
  assert.ok(EV.gatherings(w).some((g) => g.id === 'days-2026-12-20'));
});

// cl-2.crm.security gen 4's seven points on the first R38 write (9 Dec 15:07 UTC), one test each.
const EID = 'days-2026-12-08';
test('security 1: the due path is built only from a checked event id and slug, under crm/follow-up/', () => {
  const v = CRM.readVault(base()), ok = { due: '2026-12-12', by: 'Dinis', at: '2026-12-09T15:10:00Z' };
  for (const [e, sl] of [['..', 'bo-b'], [EID, '..'], [EID, 'a/b'], [EID, 'a\\b'], [EID, 'a%2fb'], ['.x', 'bo-b'], [EID, '.bo'], ['', 'bo-b'], [EID, ''], ['a/b', 'bo-b'], [EID, 'Bo-B']]) {
    assert.throws(() => EV.dueFile(v, e, sl, ok), /not an event and a person this page can name/, `${e} ${sl}`);
    assert.throws(() => EV.clearDueFile(v, e, sl), /not an event and a person this page can name/, `${e} ${sl}`);
  }
  assert.equal(EV.duePath(EID, 'bo-b'), `crm/follow-up/${EID}/bo-b.json`);
  assert.equal(EV.duePath(`_${EID}`, 'bo-b'), `crm/follow-up/_${EID}/bo-b.json`, 'a derived id moved aside by a record');
});

test('security 2: the app writes only through its confirm step, and names the date it replaces', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  const wire = app.slice(app.indexOf("$('#due-form')"), app.indexOf("for (const b of document.querySelectorAll('[data-restore]'))"));
  assert.ok(wire.length > 100 && !/writeFiles|addFiles|updateFile|removeFile/.test(wire), 'no direct write');
  assert.match(wire, /dueAsk\(f, 'Set this due date\?'/); assert.match(wire, /It replaces \$\{was\.due\}/);
  assert.match(app, /const dueAsk = \(f, title, make, line\) => \{[^\n]*ask\(title, \(\) => files/);
  const v = CRM.readVault({ ...base(), [`crm/follow-up/${EID}/bo-b.json`]: dueRec(EID, 'bo-b', '2026-12-10') });
  assert.equal(EV.dueSet(v, EID, 'bo-b').due, '2026-12-10'); assert.equal(EV.dueSet(v, EID, 'ana-a'), null);
});

test('security 3: one file per write, and its content names the event and the slug only', () => {
  const v = CRM.readVault(base());
  const f = EV.dueFile(v, EID, 'bo-b', { due: '2026-12-12', by: 'Dinis', at: '2026-12-09T15:10:00Z' });
  assert.deepEqual(Object.keys(JSON.parse(f.text)), ['v', 'event', 'person', 'due', 'by', 'at']);
  assert.ok(!f.text.includes('Example') && !f.text.includes('Org'), 'no name or company from the records');
});

test('security 4: crm.due/1 is checked on read; anything else is a plain warning and no due, never a throw', () => {
  const bad = { a: '[1]', b: '"text"', c: 'null', d: dueRec(EID, 'cy-c', '2026-12-10', { extra: 1 }), e: dueRec(EID, 'cy-c', '2026-12-10', { v: 2 }), f: '{ broken' };
  const files = { ...base() }; for (const [k, t] of Object.entries(bad)) files[`crm/follow-up/${EID}/${k}.json`] = t;
  const v = CRM.readVault(files);
  assert.doesNotThrow(() => EV.eventBatch(v, EID, { now: NOW }));
  const w = EV.gatheringWarnings(v).join('\n');
  for (const k of Object.keys(bad)) assert.match(w, new RegExp(`A due date is not used \\([^)]*\\): crm/follow-up/${EID}/${k}\\.json`), k);
  assert.match(w, /it has fields a due date does not have/);
  assert.ok(EV.eventBatch(v, EID, { now: NOW }).every((r) => r.due === null));
});

test('security 5: no built-in gap; absent or invalid means no due date yet', () => {
  for (const m of [{ schema: 'crm.vault/1', name: 'T' }, { schema: 'crm.vault/1', name: 'T', follow_up: {} }, { schema: 'crm.vault/1', name: 'T', follow_up: { due_after: 2 } }, { schema: 'crm.vault/1', name: 'T', follow_up: 'two days' }]) {
    const v = CRM.readVault({ ...base(), 'manifest.json': j(m) });
    assert.equal(EV.followUpGap(v), null); assert.ok(EV.eventBatch(v, EID, { now: NOW }).every((r) => r.due === null), JSON.stringify(m));
  }
});

test('security 6: the events agent view and the due sidecar carry no day file text and no day_files', () => {
  const SECRET = 'DAY_FILE_TEXT_MARKER_NOT_A_SECRET';
  const v = CRM.readVault({ ...base(), 'days/2026-12-09/people/ana-a/notes.md': SECRET, 'days/2026-12-09/people/bo-b/record.json': rec('bo-b', '2026-12-09', { met: SECRET }),
    [`crm/follow-up/${EID}/bo-b.json`]: dueRec(EID, 'bo-b', '2026-12-10'), [`crm/follow-up/${EID}/cy-c.json`]: dueRec(EID, 'cy-c', '2026-12-10', { note: SECRET }) });
  const view = CRM.pageView(v, 'events', { now: NOW });
  for (const t of [JSON.stringify(view), CRM.viewMarkdown(view)]) { assert.ok(!t.includes(SECRET)); assert.ok(!t.includes('day_files')); }
  assert.equal(view.data[0].rows.find((r) => r.id === 'bo-b').due, '2026-12-10', 'the sidecar is read');
  assert.equal(view.data[0].rows.find((r) => r.id === 'cy-c').due, '', 'a sidecar with an extra field is not');
});

test('security 7: a due date for someone not met at the event, or for an event not held, is said and not used', () => {
  const v = CRM.readVault({ ...base(), [`crm/follow-up/${EID}/zed-z.json`]: dueRec(EID, 'zed-z', '2026-12-10'), 'crm/follow-up/gone/bo-b.json': dueRec('gone', 'bo-b', '2026-12-10') });
  const w = EV.gatheringWarnings(v);
  assert.ok(w.includes(`A due date is for someone not met at this event: crm/follow-up/${EID}/zed-z.json`));
  assert.ok(w.includes('A due date is for an event this vault does not hold: crm/follow-up/gone/bo-b.json'));
  assert.ok(EV.eventBatch(v, EID, { now: NOW }).every((r) => r.due === null));
});

// R38-4, L5: ticks, links and the follow-up made from them (conductor gen 10, ux gen 5, crm.security gen 4; 9 Dec 15:19
// to 15:20 UTC). Made-up people at example domains; links to example.com hosts only.
const L = (url, extra = '') => `---\ntitle: Made-up\n${url == null ? '' : `url: ${url}\n`}${extra}---\nBODY-MARKER-55e1 never leaves the reader\n`;
const l4 = (more = {}) => ({ ...base(),
  'days/2026-12-09/people/ana-a/draft.md': 'Subject: Good to meet you\n\nHello Ana,\nthanks for the talk.\n',
  'days/2026-12-09/people/ana-a/article-one.md': L('https://news.example.com/one'),
  'days/2026-12-09/people/ana-a/article-two.md': L('https://news.example.com/two?x=1'),
  'days/2026-12-09/people/ana-a/deck-x.svg': '<svg/>', ...more });
const pick = (items, extra = {}) => j({ v: 1, event: EID, person: 'ana-a', items, by: 'Dinis', at: '2026-12-09T15:30:00Z', ...extra });
const PK = `crm/follow-up/${EID}/ana-a.picks.json`;
const anaOf = (v) => EV.gatheringPeople(v, EID).find((m) => m.slug === 'ana-a');

test('R38-4: readVault keeps the agent draft whole, an article\'s url only, and nothing else of a day file', () => {
  const v = CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/article-big.md': L('https://news.example.com/big', 'x: ' + 'a'.repeat(5000) + '\n') }));
  assert.equal(v.day_files['days/2026-12-09/people/ana-a/draft.md'], 'Subject: Good to meet you\n\nHello Ana,\nthanks for the talk.\n');
  assert.equal(v.day_files['days/2026-12-09/people/ana-a/article-one.md'], '{"url":"https://news.example.com/one","host":"news.example.com","title":"Made-up"}', 'checked in the reader: url.href, host and a plain title only (R38-4a, Q18)');
  assert.equal(v.day_files['days/2026-12-09/people/ana-a/notes.md'], '');
  assert.match(v.day_files['days/2026-12-09/people/ana-a/article-big.md'], /"error"/, 'a front matter over 4 KB is not read');
  const two = CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/article-one.md': L('https://news.example.com/one', 'url: https://evil.example.com/\n') }));
  assert.equal(two.day_files['days/2026-12-09/people/ana-a/article-one.md'], '{"error":"it has more than one url: line"}', 'a second url: is refused, not last-wins');
  const later = CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/article-one.md': 'text first\n---\nurl: https://news.example.com/one\n---\n' }));
  assert.match(later.day_files['days/2026-12-09/people/ana-a/article-one.md'], /no url/, 'only a leading --- block counts');
  assert.ok(!JSON.stringify(v.day_files).includes('BODY-MARKER-55e1'));
});

test('security R38-4 2: only https links to a plain host Dinis can read go in', () => {
  for (const [u, why] of [['http://news.example.com/', /not https/], ['javascript:alert(1)', /not https/], ['https://good.example.com@evil.example.com/', /user name/],
    ['https://u:p@news.example.com/', /user name/], ['https://xn--80ak6aa92e.example/', /not plain ASCII/], ['https://nеws.example.com/', /other characters/],
    ['https://news.example.com/a b', /spaces/], ['https://news.example.com/\u0007', /other characters/], ['https://news.example.com/' + 'a'.repeat(2050), /too long/], ['not a url', /spaces|not a web address/]])
    assert.match(EV.checkLink(u).error || '', why, u);
  assert.deepEqual(EV.checkLink('https://News.Example.com/a?b=1#c'), { href: 'https://news.example.com/a?b=1#c', host: 'news.example.com' }, 're-serialised by URL');
});

test('security R38-4 1: ticks name only files in the reader\'s own list; duplicates, bad orders and too many are refused', () => {
  const v = CRM.readVault(l4()), m = anaOf(v), ok = { by: 'Dinis', at: '2026-12-09T15:30:00Z' };
  assert.deepEqual(EV.itemFiles(m), ['2026-12-09/article-one.md', '2026-12-09/article-two.md', '2026-12-09/deck-x.svg']);
  const good = [{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }];
  assert.equal(JSON.parse(EV.picksFile(v, EID, 'ana-a', { items: good, ...ok }).text).items[0].file, '2026-12-09/article-one.md');
  assert.equal(EV.picksFile(v, EID, 'ana-a', { items: good, ...ok }).path, PK);
  for (const [items, why] of [[[{ file: '2026-12-09/notes.md', choice: 'send', order: 0 }], /not found in their folder/], [[{ file: '../x/article-one.md', choice: 'send', order: 0 }], /not found/],
    [[...good, { ...good[0], order: 1 }], /named twice/], [[{ ...good[0], order: 1.5 }], /whole number/], [[{ ...good[0], order: 1000 }], /whole number/],
    [[good[0], { file: '2026-12-09/article-two.md', choice: 'send', order: 0 }], /same order/], [[{ ...good[0], choice: 'maybe' }], /send or skip/],
    [[{ ...good[0], extra: 1 }], /not \{ file, choice, order \}/], [Array.from({ length: 51 }, () => good[0]), /at most 50/]])
    assert.throws(() => EV.picksFile(v, EID, 'ana-a', { items, ...ok }), why);
  assert.throws(() => EV.picksFile(v, EID, 'ana-a', { items: good, placement: 'third', ...ok }), /first or second/);
  assert.throws(() => EV.picksFile(v, EID, '..', { items: good, ...ok }), /not an event and a person/);
});

test('security R38-4 1: a picks file never yields a due date and a due file never yields ticks; bad picks are said', () => {
  const v = CRM.readVault(l4({ [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }]), [`crm/follow-up/${EID}/ana-a.json`]: dueRec(EID, 'ana-a', '2026-12-10') }));
  assert.equal(EV.dueSet(v, EID, 'ana-a').due, '2026-12-10');
  assert.equal(EV.picksFor(v, anaOf(v)).items.length, 1);
  assert.ok(!EV.gatheringWarnings(v).length, EV.gatheringWarnings(v).join('\n'));
  const bad = CRM.readVault(l4({ [PK]: pick([{ file: '2026-12-09/notes.md', choice: 'send', order: 0 }]) }));
  assert.ok(EV.gatheringWarnings(bad).includes(`A tick is not used (it names a file not among their articles and materials, 2026-12-09/notes.md); the other ticks are kept: ${PK}`), EV.gatheringWarnings(bad).join('|'));
  assert.deepEqual(EV.picksFor(bad, anaOf(bad)).items, [], 'the reader\'s own list still decides (qa Q20: only that tick is dropped)');
});

test('R38-4: strand words, W3 order and the follow-up text, in his order, from the folder only', () => {
  let v = CRM.readVault(l4({ [PK]: pick([{ file: '2026-12-09/article-two.md', choice: 'send', order: 0 }]) }));
  let s = EV.strands(v, anaOf(v));
  assert.equal(s.articles.why, '1 of 2 decided (1 to send, 0 to skip); 1 waiting for you'); assert.equal(s.articles.state, 'waiting');
  assert.equal(s.materials.why, '1 found in the folder, waiting for you');
  assert.equal(s.status.step, 'Approve the follow-up', 'not asked yet: Approve stays first');
  v = CRM.readVault(l4({ [PK]: pick([{ file: '2026-12-09/article-two.md', choice: 'send', order: 0 }], { placement: 'first' }) }));
  s = EV.strands(v, anaOf(v));
  assert.deepEqual([s.status.step, s.status.why], ['Tick articles and materials', 'Tick the articles and materials first']);
  const all = [{ file: '2026-12-09/article-two.md', choice: 'send', order: 0 }, { file: '2026-12-09/article-one.md', choice: 'send', order: 1 }, { file: '2026-12-09/deck-x.svg', choice: 'skip', order: 2 }];
  v = CRM.readVault(l4({ [PK]: pick(all, { placement: 'first' }) }));
  s = EV.strands(v, anaOf(v));
  assert.equal(s.articles.why, 'Decided: 2 to send, 0 skipped'); assert.equal(s.materials.why, 'Decided: 0 to send, 1 skipped');
  const a = EV.assembleFollowUp(v, EID, 'ana-a');
  assert.deepEqual(a.problems, ['Ana Example has no recorded basis for email: record one first (People, on the company\'s page).'], 'qa Q21: said before the button');
  assert.equal(a.subject, 'Good to meet you');
  assert.equal(a.text, 'Hello Ana,\nthanks for the talk.\n\nMade-up: https://news.example.com/two?x=1\nMade-up: https://news.example.com/one\n', 'qa Q18: labelled with the article\'s title, never its file name');
  assert.deepEqual(a.links.map((x) => x.host), ['news.example.com', 'news.example.com']);
});

test('R38-4: a Send item with no link, no draft or no subject stops the follow-up, in words', () => {
  const v = CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/article-one.md': L(null), 'days/2026-12-09/people/ana-a/draft.md': 'Hello, no subject\n',
    [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }, { file: '2026-12-09/deck-x.svg', choice: 'send', order: 1 }]) }));
  const p = EV.assembleFollowUp(v, EID, 'ana-a').problems;
  assert.ok(p.includes('article-one.md: No link yet. Ask the newsroom agent for its link.'), p.join('|'));
  assert.ok(p.includes('deck-x.svg: No link yet. Ask the newsroom agent for its link.'));
  assert.ok(p.includes('The agent\'s draft has no "Subject:" line. Ask the event agent to add one.'));
  assert.throws(() => EV.followUpDraftFiles(v, EID, 'ana-a', { id: 'fu-00000001', at: '2026-12-09T15:40:00Z', by: 'Dinis' }), /No link yet/);
  const none = CRM.readVault(l4({ [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'skip', order: 0 }]) }));
  assert.ok(EV.assembleFollowUp(none, EID, 'ana-a').problems.includes('Tick at least one to send, or skip them all.'));
});

test('security R38-4 3: a NEW outbox draft, never an overwrite, not approved until his sign-off, which binds its bytes', async () => {
  const all = [{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }, { file: '2026-12-09/article-two.md', choice: 'skip', order: 1 }, { file: '2026-12-09/deck-x.svg', choice: 'skip', order: 2 }];
  const files = l4({ [PK]: pick(all, { placement: 'first' }), 'people/ana-a.json': j({ schema: 'crm.person/1', id: 'ana-a', name: 'Ana Example', org: 'acme', emails: ['ana@acme.example'], email_basis: { text: 'met at a made-up event, asked for the links', by: 'Dinis', at: '2026-12-09T12:00:00Z' }, added_at: '2026-12-09T10:00:00Z' }) });
  const v = CRM.readVault(files);
  const out = EV.followUpDraftFiles(v, EID, 'ana-a', { id: 'fu-00000001', at: '2026-12-09T15:40:00Z', by: 'Dinis' });
  assert.equal(out.length, 1); assert.equal(out[0].path, 'drafts/fu-00000001.json');
  const d = JSON.parse(out[0].text);
  assert.equal(d.created_by, 'Dinis'); assert.equal(d.subject, 'Good to meet you'); assert.match(d.text, /\nMade-up: https:\/\/news\.example\.com\/one\n$/);
  assert.ok(!out[0].text.includes('BODY-MARKER-55e1'));
  const v2 = CRM.readVault({ ...files, [out[0].path]: out[0].text });
  assert.throws(() => EV.followUpDraftFiles(v2, EID, 'ana-a', { id: 'fu-00000001', at: '2026-12-09T15:41:00Z', by: 'Dinis' }), /already there; nothing is overwritten/);
  assert.equal(CRM.outbox(v2).find((r) => r.draft.id === 'fu-00000001').state, 'draft', 'not approved: outreach marks as sent only an approved one');
  assert.throws(() => EV.followUpDraftFiles(v2, EID, 'ana-a', { id: '../x', at: '2026-12-09T15:41:00Z', by: 'Dinis' }), /id made by the page/);
  // Re-assembly is always a new id: a sign-off for the first draft does not carry to the next.
  const signed = CRM.readVault({ ...files, [out[0].path]: out[0].text, 'drafts/fu-00000001.approved.json': j({ draft_id: 'fu-00000001', signed_at: '2026-12-09T15:45:00Z', draft_sha256: 'a'.repeat(64) }) });
  const next = EV.followUpDraftFiles(signed, EID, 'ana-a', { id: 'fu-00000002', at: '2026-12-09T15:46:00Z', by: 'Dinis' });
  assert.equal(CRM.outbox(CRM.readVault({ ...files, [out[0].path]: out[0].text, 'drafts/fu-00000001.approved.json': j({ draft_id: 'fu-00000001', signed_at: '2026-12-09T15:45:00Z', draft_sha256: 'a'.repeat(64) }), [next[0].path]: next[0].text })).find((r) => r.draft.id === 'fu-00000002').state, 'draft');
  // Gmail's reader (G1, when in the stack) refuses it unsigned.
  const { existsSync } = await import('node:fs');
  if (existsSync(new URL('../scripts/build-gmail.mjs', import.meta.url))) {
    const { buildGmail } = await import('../scripts/build-gmail.mjs'); const { mkdtempSync } = await import('node:fs'); const { join } = await import('node:path'); const { tmpdir } = await import('node:os');
    const OUT = buildGmail(mkdtempSync(join(tmpdir(), 'gmail-r38-')));
    const ADD = await import(join(OUT, 'add.mjs')), G = await import(join(OUT, 'crm.mjs'));
    const c = await ADD.addCheck(G.readVault({ ...files, [out[0].path]: out[0].text }), 'fu-00000001', []);
    assert.ok(c.problems.includes('it is not signed off'), c.problems.join('|'));
  }
});

test('security R38-4 4 and R38-2a-1: article bodies, other front matter and notes never reach Ask, tools, views or the draft', async () => {
  const EVV = await import('../site/events-view.mjs');
  const { makeReadTools } = await import('../llm/tools.mjs');
  const SECRET = 'FM-MARKER-31aa';
  const v = CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/article-one.md': L('https://news.example.com/one', `summary: ${SECRET}\n`) + SECRET, 'days/2026-12-09/people/ana-a/notes.md': SECRET,
    [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }]) }));
  const outs = [EVV.eventAskRecords(v, EID), CRM.pageView(v, 'events', { now: NOW }), CRM.viewMarkdown(CRM.pageView(v, 'events', { now: NOW })), EVV.eventPersonPage(v, EID, 'ana-a', { now: NOW }), EV.assembleFollowUp(v, EID, 'ana-a'), EV.gatheringWarnings(v)];
  for (const t of makeReadTools({ v, crm: CRM, now: NOW })) outs.push(await t.run({ stage: '', name_or_id: 'Acme Example', open_only: false, id: 'x', name: 'Ana', days: 30 }));
  for (const o of outs) assert.ok(!JSON.stringify(o).includes(SECRET) && !JSON.stringify(o).includes('BODY-MARKER-55e1'));
  for (const o of [EVV.eventAskRecords(v, EID), CRM.pageView(v, 'events', { now: NOW })]) assert.ok(!JSON.stringify(o).includes('thanks for the talk'), 'the draft text stays off Ask and the agent view');
});

test('security R38-3-1: the confirm step names a file there that is not a due date before replacing it', () => {
  const v = CRM.readVault({ ...base(), [`crm/follow-up/${EID}/bo-b.json`]: '{ broken' });
  assert.equal(EV.dueSet(v, EID, 'bo-b'), null);
  assert.equal(EV.dueBad(v, EID, 'bo-b').why, 'it could not be read');
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /It replaces a file there that is not a due date \(\$\{bad\.why\}\)\./);
});

// R38-4a: crm.security gen 4's reader-side checks (15:20 UTC 9 Dec) and qa gen 3's Q17 (Site__Agent__QA 17e72c1).
test('security R38-4a: the reader checks each link and keeps url.href and host, or an error, never the raw line', () => {
  const at = (u) => CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/article-one.md': L(u) })).day_files['days/2026-12-09/people/ana-a/article-one.md'];
  assert.equal(at('https://News.Example.com/a?b=1'), '{"url":"https://news.example.com/a?b=1","host":"news.example.com","title":"Made-up"}');
  for (const [u, why] of [['https://u:p@news.example.com/', /user name/], ['http://news.example.com/', /not https/], ['https://xn--80ak6aa92e.example/', /not plain ASCII/], ['https://nеws.example.com/', /other characters/], ['https://news.example.com/' + 'a'.repeat(2050), /too long/]]) {
    const kept = at(u);
    assert.match(JSON.parse(kept).error || '', why, u); assert.ok(!kept.includes('u:p') && !kept.includes('xn--') && !kept.includes('nеws') && !kept.includes('a'.repeat(100)), 'the raw line is not kept');
  }
  const v = CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/article-one.md': L('https://u:p@news.example.com/') }));
  assert.match(EV.linkFor(v, anaOf(v), '2026-12-09/article-one.md').error, /^No link yet\. Ask the newsroom agent for its link\. \(its link carries a user name or password\)$/);
});

test('security R38-4-2: an agent draft over 64 KB, or with a NUL, is not used and is said', () => {
  for (const [t, stop, warn] of [['Subject: Hi\n\n' + 'x'.repeat(65536), "The event agent's draft is not used (it is larger than 64 KB). Ask the event agent for a shorter one.", 'The draft is too long to use'],
    ['Subject: Hi\n\nA\u0000B\n', "The event agent's draft could not be read. Ask the event agent to save it again.", 'The draft could not be read']]) {
    const v = CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/draft.md': t, [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }], { placement: 'first' }) }));
    assert.ok(!JSON.stringify(v.day_files).includes('xxxxxxxx') && !JSON.stringify(v.day_files).includes('A\\u0000B'), 'the text is not kept');
    const a = EV.assembleFollowUp(v, EID, 'ana-a');
    assert.ok(a.problems.includes(stop), a.problems.join('|'));
    assert.equal(a.text, '', 'nothing is assembled from it');
    assert.ok(EV.gatheringWarnings(v).includes(`${warn}: days/2026-12-09/people/ana-a/draft.md`), EV.gatheringWarnings(v).join('|'));
  }
  const ok = CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/draft.md': 'Subject: Hi\n\n' + 'x'.repeat(65000) }));
  assert.ok(ok.day_files['days/2026-12-09/people/ana-a/draft.md'].startsWith('Subject: Hi'), 'up to 64 KB is kept whole');
});

test('security R38-4-1: characters that do not show stop the follow-up, said with how many and which lines; a clean draft goes', async () => {
  const EVV = await import('../site/events-view.mjs');
  const basis = { 'people/ana-a.json': j({ schema: 'crm.person/1', id: 'ana-a', name: 'Ana Example', org: 'acme', emails: ['ana@acme.example'], email_basis: { text: 'met at a made-up event, asked for the links', by: 'Dinis', at: '2026-12-09T12:00:00Z' }, added_at: '2026-12-09T10:00:00Z' }) };
  const ticks = { [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }], { placement: 'first' }) };
  const v = CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/draft.md': 'Subject: Good to‮ meet you\n\nHello​ Ana,﻿ thanks\n', ...ticks, ...basis }));
  const a = EV.assembleFollowUp(v, EID, 'ana-a');
  assert.deepEqual(a.problems, ['The draft has 3 characters you cannot see, which can change how the text reads (lines 1, 3 of draft.md). Ask the event agent for a clean one.']);
  assert.throws(() => EV.followUpDraftFiles(v, EID, 'ana-a', { id: 'fu-00000001', at: '2026-12-09T15:40:00Z', by: 'Dinis' }), /cannot see/, 'no draft is made');
  assert.match(EVV.picksBlock(v, EV.gatherings(v).find((g) => g.id === EID), anaOf(v), {}), /id="fu-make" disabled[^>]*>Make the follow-up with 1 link<\/button> <span class="small warn" id="fu-why">The draft has 3 characters you cannot see/);
  const one = EV.assembleFollowUp(CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/draft.md': 'Subject: Hi\n\nHello⁦ Ana\n', ...ticks, ...basis })), EID, 'ana-a');
  assert.deepEqual(one.problems, ['The draft has 1 character you cannot see, which can change how the text reads (line 3 of draft.md). Ask the event agent for a clean one.']);
  for (const c of ['‎', '‏', '‪', '‭', '⁠', '⁦', '⁩', '‌', '‍']) assert.equal(EV.hiddenChars(`a${c}b`), 1, c.codePointAt(0).toString(16));
  assert.equal(EV.hiddenChars('plain text, é and — included'), 0);
  const clean = CRM.readVault(l4({ ...ticks, ...basis }));
  assert.deepEqual(EV.assembleFollowUp(clean, EID, 'ana-a').problems, [], 'a clean draft goes');
  assert.equal(EV.followUpDraftFiles(clean, EID, 'ana-a', { id: 'fu-00000001', at: '2026-12-09T15:40:00Z', by: 'Dinis' }).length, 1);
  // A title with such a character is not used: the link goes alone.
  const t = CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/article-one.md': L('https://news.example.com/one').replace('title: Made-up', 'title: Made‮up'), ...ticks, ...basis }));
  assert.match(EV.assembleFollowUp(t, EID, 'ana-a').text, /\n\nhttps:\/\/news\.example\.com\/one\n$/);
});

test('qa Q18, Q19, Q22: titles label links, quotes are YAML\'s, private and one-word hosts are refused', () => {
  const at = (fm) => JSON.parse(CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/article-one.md': `---\n${fm}---\nx\n` })).day_files['days/2026-12-09/people/ana-a/article-one.md']);
  assert.deepEqual(at('title: "Why it matters"\nurl: "https://news.example.com/q"\n'), { url: 'https://news.example.com/q', host: 'news.example.com', title: 'Why it matters' });
  assert.deepEqual(at("url: 'https://news.example.com/q'\n"), { url: 'https://news.example.com/q', host: 'news.example.com' }, 'no title: the link alone');
  assert.deepEqual(at('url: "https://news.example.com/q\'\n'), { error: 'its link is not a web address' }, 'quotes that do not match are kept, and refused');
  assert.equal(at('title: ' + 'a'.repeat(201) + '\nurl: https://news.example.com/q\n').title, undefined, 'a title over 200 is not used');
  for (const u of ['https://10.0.0.1/x', 'https://localhost/x', 'https://127.0.0.1/', 'https://intranet/x', 'https://192.168.1.1/x']) assert.match(EV.checkLink(u).error || '', /not a public name/, u);
  assert.equal(EV.checkLink('https://news.example.com./x').host, 'news.example.com.');
});

test('qa Q20 and Q21: a tick for a gone file is dropped alone; a person with no email or basis stops the button', () => {
  const files = l4({ [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }, { file: '2026-12-09/article-gone.md', choice: 'send', order: 1 }], { placement: 'first' }) });
  const v = CRM.readVault(files);
  assert.deepEqual(EV.picksFor(v, anaOf(v)).items.map((i) => i.file), ['2026-12-09/article-one.md'], 'the other Send is kept');
  assert.ok(EV.gatheringWarnings(v).includes(`A tick is not used (it names a file not among their articles and materials, 2026-12-09/article-gone.md); the other ticks are kept: ${PK}`));
  const noMail = CRM.readVault({ ...files, 'people/ana-a.json': j({ schema: 'crm.person/1', id: 'ana-a', name: 'Ana Example', org: 'acme', added_at: '2026-12-09T10:00:00Z' }) });
  assert.ok(EV.assembleFollowUp(noMail, EID, 'ana-a').problems.includes('Ana Example has no email address in their shared record yet.'));
  assert.ok(EV.assembleFollowUp(v, EID, 'ana-a').problems.includes('Ana Example has no recorded basis for email: record one first (People, on the company\'s page).'));
});

test('security R38-4a: a follow-up draft changed after his sign-off fails the sign-off check', async () => {
  const { existsSync, mkdtempSync } = await import('node:fs');
  if (!existsSync(new URL('../scripts/build-gmail.mjs', import.meta.url))) return;
  const { buildGmail } = await import('../scripts/build-gmail.mjs'); const { join } = await import('node:path'); const { tmpdir } = await import('node:os');
  const OUT = buildGmail(mkdtempSync(join(tmpdir(), 'gmail-r38a-')));
  const SO = await import(join(OUT, 'signoff.mjs')), ADD = await import(join(OUT, 'add.mjs')), G = await import(join(OUT, 'crm.mjs'));
  const files = l4({ [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }], { placement: 'first' }),
    'people/ana-a.json': j({ schema: 'crm.person/1', id: 'ana-a', name: 'Ana Example', org: 'acme', emails: ['ana@acme.example'], email_basis: { text: 'met at a made-up event, asked for the links', by: 'Dinis', at: '2026-12-09T12:00:00Z' }, added_at: '2026-12-09T10:00:00Z' }) });
  const out = EV.followUpDraftFiles(CRM.readVault(files), EID, 'ana-a', { id: 'fu-00000001', at: '2026-12-09T15:40:00Z', by: 'Dinis' })[0];
  const d = JSON.parse(out.text), kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', kp.publicKey)), fp = await SO.fingerprint(spki), pinned = [{ fingerprint: fp, spki, name: 'made-up key' }];
  const approved = await SO.approve(kp.privateKey, spki, d, 'b-20261209T154500Z-0001', new Date('2026-12-09T15:45:00Z'));
  assert.deepEqual(await SO.verifyApproval(d, approved, pinned, approved.batch_id), { ok: true, signer: 'made-up key' }, 'his sign-off binds these bytes');
  for (const changed of [{ ...d, text: d.text.replace('https://news.example.com/one', 'https://news.example.com/other') }, { ...d, subject: d.subject + '!' }, { ...d, to: 'someone@else.example' }])
    assert.deepEqual(await SO.verifyApproval(changed, approved, pinned, approved.batch_id), { ok: false, reason: 'the draft changed after it was signed off' });
  const signedFiles = { ...files, [out.path]: JSON.stringify({ ...d, text: d.text + 'one more line\n' }), 'drafts/fu-00000001.approved.json': JSON.stringify(approved) };
  const c = await ADD.addCheck(G.readVault(signedFiles), 'fu-00000001', pinned);
  assert.ok(c.problems.includes('its sign-off fails: the draft changed after it was signed off'), c.problems.join('|'));
  const good = await ADD.addCheck(G.readVault({ ...files, [out.path]: out.text, 'drafts/fu-00000001.approved.json': JSON.stringify(approved) }), 'fu-00000001', pinned);
  assert.ok(!good.problems.some((p) => /sign-off|not signed/.test(p)), good.problems.join('|'));
});

test('qa Q17: a due date set while the event had no record is carried over when a record takes those days', () => {
  const due = (ev, slug, d) => ({ [`crm/follow-up/${ev}/${slug}.json`]: j({ v: 1, event: ev, person: slug, due: d, by: 'Dinis', at: '2026-12-09T15:00:00Z' }) });
  const bh = (starts, ends) => ({ 'crm/gatherings/bh-eu.json': j({ schema: 'crm.gathering/1', id: 'bh-eu', name: 'Made-up Con', starts, ends, added_by: 'Dinis', added_at: '2026-12-09T16:00:00Z' }) });
  const before = CRM.readVault({ ...base(), ...due(EID, 'ana-a', '2026-12-12') });
  const g0 = EV.gatherings(before).find((g) => g.id === EID), a0 = EV.gatheringPeople(before, EID).find((m) => m.slug === 'ana-a');
  assert.equal(EV.dueFor(before, g0, a0, null, NOW).date, '2026-12-12');
  for (const [s, e] of [['2026-12-08', '2026-12-10'], ['2026-12-09', '2026-12-10']]) {
    const v = CRM.readVault({ ...base(), ...due(EID, 'ana-a', '2026-12-12'), ...due(EID, 'zz-gone', '2026-12-12'), ...bh(s, e) });
    const g = EV.gatherings(v).find((x) => x.id === 'bh-eu'), m = EV.gatheringPeople(v, 'bh-eu').find((x) => x.slug === 'ana-a');
    const d = EV.dueFor(v, g, m, null, NOW);
    assert.equal(d.date, '2026-12-12', `${s}: kept`); assert.equal(d.from, 'set'); assert.equal(d.carried_from, EID);
    assert.equal(EV.dueFor(v, g, EV.gatheringPeople(v, 'bh-eu').find((x) => x.slug === 'bo-b'), null, NOW), null, 'only the person it was set for');
    const w = EV.gatheringWarnings(v);
    assert.ok(!w.some((x) => x.includes(`${EID}/ana-a.json`)), `${s}: not called orphaned: ${w.join('|')}`);
    assert.ok(w.some((x) => x.includes(`${EID}/zz-gone.json`)), `${s}: one that matches no one still warns`);
    const own = CRM.readVault({ ...base(), ...due(EID, 'ana-a', '2026-12-12'), ...due('bh-eu', 'ana-a', '2026-12-14'), ...bh(s, e) });
    assert.equal(EV.dueFor(own, g, EV.gatheringPeople(own, 'bh-eu').find((x) => x.slug === 'ana-a'), null, NOW).date, '2026-12-14', 'a date set on the event itself wins');
  }
  // A gap in the day folders ends the run: a due date under a derived id from before the gap is not carried.
  const gap = CRM.readVault({ ...base(), ...due('days-2026-12-05', 'ana-a', '2026-12-12'), 'days/2026-12-05/people/dd-d/record.json': rec('dd-d', '2026-12-05'), ...bh('2026-12-08', '2026-12-10') });
  assert.equal(EV.dueFor(gap, EV.gatherings(gap).find((x) => x.id === 'bh-eu'), EV.gatheringPeople(gap, 'bh-eu').find((x) => x.slug === 'ana-a'), null, NOW), null);
});

test('qa Q17 probes 11, 12 and r38-4 probe 6: a person filed a day earlier moves the derived id; due date and ticks stay', () => {
  const only9 = () => { const b = base(); for (const k of Object.keys(b)) if (k.startsWith('days/2026-12-08/')) delete b[k]; return b; };
  const due = { 'crm/follow-up/days-2026-12-09/ana-a.json': j({ v: 1, event: 'days-2026-12-09', person: 'ana-a', due: '2026-12-12', by: 'Dinis', at: '2026-12-09T15:00:00Z' }) };
  const ticks = { 'crm/follow-up/days-2026-12-09/ana-a.picks.json': j({ v: 1, event: 'days-2026-12-09', person: 'ana-a', items: [{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }], by: 'Dinis', at: '2026-12-09T15:30:00Z' }),
    'days/2026-12-09/people/ana-a/article-one.md': L('https://news.example.com/one') };
  const before = CRM.readVault({ ...only9(), ...due, ...ticks });
  assert.deepEqual(EV.gatherings(before).map((g) => g.id), ['days-2026-12-09']);
  const v = CRM.readVault({ ...base(), ...due, ...ticks }); // cy-c filed on 8 Dec: the run now starts on the 8th
  const g = EV.gatherings(v).find((x) => x.id === 'days-2026-12-08'), m = EV.gatheringPeople(v, 'days-2026-12-08').find((x) => x.slug === 'ana-a');
  assert.ok(g && !EV.gatherings(v).some((x) => x.id === 'days-2026-12-09'), 'the derived id moved');
  const d = EV.dueFor(v, g, m, null, NOW);
  assert.deepEqual([d.date, d.carried_from], ['2026-12-12', 'days-2026-12-09']);
  assert.equal(EV.picksFor(v, m).items[0].choice, 'send', 'his ticks stay');
  assert.deepEqual(EV.gatheringWarnings(v).filter((w) => w.includes('crm/follow-up/')), [], 'neither is called orphaned');
  // And once a record takes the days.
  const r = CRM.readVault({ ...base(), ...due, ...ticks, 'crm/gatherings/bh-eu.json': j({ schema: 'crm.gathering/1', id: 'bh-eu', name: 'Made-up Con', starts: '2026-12-08', ends: '2026-12-10', added_by: 'Dinis', added_at: '2026-12-09T16:00:00Z' }) });
  const rm = EV.gatheringPeople(r, 'bh-eu').find((x) => x.slug === 'ana-a');
  assert.equal(EV.picksFor(r, rm).items.length, 1);
  assert.equal(EV.dueFor(r, EV.gatherings(r).find((x) => x.id === 'bh-eu'), rm, null, NOW).date, '2026-12-12');
});

// R38-4c: the second message (conductor gen 11, 15:43 UTC; crm.security gen 4's five rules, 15:44 UTC 9 Dec).
const S2 = 'days/2026-12-09/people/ana-a/draft-second.md';
const sec = (more = {}, { sent = true, placement = 'second' } = {}) => {
  const f = l4({ [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }, { file: '2026-12-09/article-two.md', choice: 'skip', order: 1 }, { file: '2026-12-09/deck-x.svg', choice: 'skip', order: 2 }], { placement }),
    'people/ana-a.json': j({ schema: 'crm.person/1', id: 'ana-a', name: 'Ana Example', org: 'acme', emails: ['ana@acme.example'], email_basis: { text: 'met at a made-up event, asked for the links', by: 'Dinis', at: '2026-12-09T12:00:00Z' }, added_at: '2026-12-09T10:00:00Z' }),
    [S2]: 'Subject: The links I promised\n\nHello again Ana,\nhere they are.\n' });
  return { ...f, 'drafts/fu-00000001.json': j({ v: 1, id: 'fu-00000001', crm: { org: 'acme', person: 'ana-a' }, to: ['ana@acme.example'], subject: 'Good to meet you', text: 'Hello Ana', created_at: '2026-12-09T15:40:00Z', created_by: 'Dinis' }),
    'drafts/fu-00000001.approved.json': j({ draft_id: 'fu-00000001', signed_at: '2026-12-09T15:45:00Z', draft_sha256: 'a'.repeat(64) }),
    ...(sent ? { 'sent/fu-00000001.json': j({ draft_id: 'fu-00000001', sent_at: '2026-12-09T15:50:00Z' }) } : {}), ...more };
};
const mk2 = (v, id = 'fu2-00000001') => EV.followUpDraftFiles(v, EID, 'ana-a', { id, at: '2026-12-09T16:00:00Z', by: 'Dinis', second: true });

test('R38-4c: the second message is made from draft-second.md and his Send ticks, as a NEW outbox draft', async () => {
  const EVV = await import('../site/events-view.mjs');
  const v = CRM.readVault(sec());
  const a = EV.assembleFollowUp(v, EID, 'ana-a', { second: true });
  assert.deepEqual(a.problems, []);
  assert.equal(a.subject, 'The links I promised');
  assert.equal(a.text, 'Hello again Ana,\nhere they are.\n\nMade-up: https://news.example.com/one\n', 'only Send ticks (security 5)');
  const out = mk2(v);
  assert.equal(out[0].path, 'drafts/fu2-00000001.json');
  const d = JSON.parse(out[0].text);
  assert.deepEqual(d.to, ['ana@acme.example'], 'to: from the person record (security 2)');
  assert.equal(CRM.outbox(CRM.readVault({ ...sec(), [out[0].path]: out[0].text })).find((r) => r.draft.id === 'fu2-00000001').state, 'draft', 'not approved until his sign-off');
  assert.match(EVV.picksBlock(v, EV.gatherings(v).find((g) => g.id === EID), anaOf(v), {}), /<button type="button" id="fu2-make">Make the second message with 1 link<\/button>/);
  // draft-second.md is never the first follow-up's draft, nor "a draft in the folder".
  const onlySecond = { ...l4(), [S2]: 'Subject: x\n\ny\n' }; delete onlySecond['days/2026-12-09/people/ana-a/draft.md'];
  const vs = CRM.readVault(onlySecond);
  assert.ok(EV.assembleFollowUp(vs, EID, 'ana-a').problems.includes('There is no draft from the event agent yet.'));
  assert.equal(EV.strands(vs, anaOf(vs))['follow-up'].state, 'none');
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /\['#fu2-make', true\]/); assert.match(app, /newId\(second \? 'fu2' : 'fu'\)/);
});

test('security R38-4c 1: the gates come from real state, never from a day folder; a bad picks file does not open it', async () => {
  const EVV = await import('../site/events-view.mjs');
  const unsent = CRM.readVault(sec({ 'days/2026-12-09/people/ana-a/sent.json': j({ sent: true }), 'days/2026-12-09/people/ana-a/record.json': rec('ana-a', '2026-12-09', { status: 'sent', sent_at: '2026-12-09T15:50:00Z' }) }, { sent: false }));
  assert.ok(EV.assembleFollowUp(unsent, EID, 'ana-a', { second: true }).problems.includes('The first follow-up is not sent yet.'));
  assert.throws(() => mk2(unsent), /not sent yet/);
  assert.match(EVV.picksBlock(unsent, EV.gatherings(unsent).find((g) => g.id === EID), anaOf(unsent), {}), /The links wait for a second message, made once the follow-up is sent/);
  const unapproved = sec(); delete unapproved['drafts/fu-00000001.approved.json'];
  assert.ok(EV.assembleFollowUp(CRM.readVault(unapproved), EID, 'ana-a', { second: true }).problems.includes('The first follow-up is not sent yet.'), 'a sent marker without a sign-off is not "sent"');
  const badPicks = CRM.readVault(sec({ [PK]: j({ v: 1, event: EID, person: 'ana-a', placement: 'second', items: [{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }], by: 'Dinis', at: 'yesterday' }) }));
  assert.ok(EV.assembleFollowUp(badPicks, EID, 'ana-a', { second: true }).problems.includes('Choose "In a second message" for these links first.'));
  const first = CRM.readVault(sec({}, { placement: 'first' }));
  assert.ok(EV.assembleFollowUp(first, EID, 'ana-a', { second: true }).problems.includes('You chose to put the links in the first follow-up.'));
});

test('security R38-4c 2 and 3: no address from the agent\'s file; the same reader rules as draft.md; nothing leaks', async () => {
  for (const h of ['To: someone@else.example', 'cc: x@else.example', 'BCC: y@else.example', 'Reply-To: z@else.example']) {
    const v = CRM.readVault(sec({ [S2]: `Subject: Links\n${h}\n\nHello\n` }));
    assert.ok(EV.assembleFollowUp(v, EID, 'ana-a', { second: true }).problems.includes("The event agent's draft names an email address (line 2 of draft-second.md); the address comes from their record. Ask the event agent to remove it."), h);
    assert.throws(() => mk2(v), /names an email address/);
  }
  const first = CRM.readVault(l4({ 'days/2026-12-09/people/ana-a/draft.md': 'Subject: Hi\n\nHello\nTo: x@else.example\n' }));
  assert.ok(EV.assembleFollowUp(first, EID, 'ana-a').problems.some((p) => /names an email address \(line 4 of draft\.md\)/.test(p)), 'the first follow-up too');
  for (const [t, stop] of [['Subject: Hi\n\n' + 'x'.repeat(65536), /larger than 64 KB/], ['Subject: Hi\n\nA\u0000B\n', /could not be read/], ['Subject: Hi\n\nA‮B\n', /1 character you cannot see.*line 3 of draft-second\.md/], ['Hello, no subject\n', /no "Subject:" line/]])
    assert.ok(EV.assembleFollowUp(CRM.readVault(sec({ [S2]: t })), EID, 'ana-a', { second: true }).problems.some((p) => stop.test(p)), String(stop));
  const missing = sec(); delete missing[S2];
  assert.deepEqual(EV.assembleFollowUp(CRM.readVault(missing), EID, 'ana-a', { second: true }).problems, ["Second message: waiting for the event agent's text"]);
  // The leak guard: draft-second.md's text stays off Ask, the agent view and the tools.
  const EVV = await import('../site/events-view.mjs'); const { makeReadTools } = await import('../llm/tools.mjs');
  const v = CRM.readVault(sec({ [S2]: 'Subject: x\n\nSECOND-MARKER-7c0d\n' }));
  const outs = [EVV.eventAskRecords(v, EID), CRM.pageView(v, 'events', { now: NOW }), EV.gatheringWarnings(v)];
  for (const t of makeReadTools({ v, crm: CRM, now: NOW })) outs.push(await t.run({ stage: '', name_or_id: 'Acme Example', open_only: false, id: 'x', name: 'Ana', days: 30 }));
  for (const o of outs) assert.ok(!JSON.stringify(o).includes('SECOND-MARKER-7c0d'));
});

test('security R38-4c 4: one open second message per person, fu2- ids only, never an overwrite; signed only by his sign-off', async () => {
  const files = sec(), out = mk2(CRM.readVault(files));
  const v2 = CRM.readVault({ ...files, [out[0].path]: out[0].text });
  assert.ok(EV.assembleFollowUp(v2, EID, 'ana-a', { second: true }).problems.includes('A second message for them is already in the outbox. Approve and send it first.'));
  assert.throws(() => mk2(v2, 'fu2-00000002'), /already in the outbox/);
  assert.throws(() => mk2(CRM.readVault(files), 'fu-00000009'), /id made by the page/, 'a second message needs an fu2- id');
  assert.throws(() => EV.followUpDraftFiles(CRM.readVault(l4()), EID, 'ana-a', { id: 'fu2-00000003', at: '2026-12-09T16:00:00Z', by: 'Dinis' }), /./, 'and a first one may not take one');
  const sentToo = CRM.readVault({ ...files, [out[0].path]: out[0].text, 'drafts/fu2-00000001.approved.json': j({ draft_id: 'fu2-00000001', signed_at: '2026-12-09T16:05:00Z', draft_sha256: 'a'.repeat(64) }), 'sent/fu2-00000001.json': j({ draft_id: 'fu2-00000001', sent_at: '2026-12-09T16:10:00Z' }) });
  assert.equal(EV.openSecond(sentToo, anaOf(sentToo), EID), null, 'a sent one no longer blocks');
  assert.equal(EV.firstSent(sentToo, anaOf(sentToo), EID).draft.id, 'fu-00000001', 'a second message is never taken for the first');
  const { existsSync, mkdtempSync } = await import('node:fs');
  if (existsSync(new URL('../scripts/build-gmail.mjs', import.meta.url))) {
    const { buildGmail } = await import('../scripts/build-gmail.mjs'); const { join } = await import('node:path'); const { tmpdir } = await import('node:os');
    const OUT = buildGmail(mkdtempSync(join(tmpdir(), 'gmail-r38c-'))); const ADD = await import(join(OUT, 'add.mjs')), G = await import(join(OUT, 'crm.mjs'));
    assert.ok((await ADD.addCheck(G.readVault({ ...files, [out[0].path]: out[0].text }), 'fu2-00000001', [])).problems.includes('it is not signed off'));
  }
});

test('security R38-4a-1: at sign-off, characters that do not show are said with their lines and shown as marks, never changed', () => {
  assert.equal(EV.markHidden('a‮b​c﻿'), 'a[U+202E]b[U+200B]c[U+FEFF]');
  assert.deepEqual(EV.hiddenLines('Subject: x\n\nok\nA⁦B'), [4]);
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /\$\{hiddenNote\(r\.draft\)\}<tr class="sub">/); assert.match(app, /<pre>\$\{esc\(EV\.markHidden\('To: '/);
  assert.match(app, /note: `\$\{hiddenWords\(d\) \? hiddenWords\(d\) \+ ' ' : ''\}Signed by your key/);
  assert.match(app, /They show as \[U\+…\] marks under Show the email\. Sign off only if you mean them; the follow-up maker refuses such drafts\./);
});

test('security R38-4c-1: a follow-up sent after another event does not open the second message for this one', () => {
  // ana-a met at a made-up earlier event (5 Dec, record ev-a) and here (9 Dec, days-2026-12-08 run).
  const other = { 'crm/gatherings/ev-a.json': j({ schema: 'crm.gathering/1', id: 'ev-a', name: 'Earlier Con', starts: '2026-12-05', ends: '2026-12-05', added_by: 'Dinis', added_at: '2026-12-05T18:00:00Z' }),
    'days/2026-12-05/people/ana-a/record.json': rec('ana-a', '2026-12-05') };
  const files = sec(other);
  // The sent first follow-up, made by the CRM for ev-a, carries crm.event ev-a.
  files['drafts/fu-00000001.json'] = j({ ...JSON.parse(files['drafts/fu-00000001.json']), crm: { org: 'acme', person: 'ana-a', event: 'ev-a' } });
  const v = CRM.readVault(files);
  assert.ok(EV.assembleFollowUp(v, EID, 'ana-a', { second: true }).problems.includes('The first follow-up is not sent yet.'));
  const here = { ...files, 'drafts/fu-00000001.json': j({ ...JSON.parse(files['drafts/fu-00000001.json']), crm: { org: 'acme', person: 'ana-a', event: EID } }) };
  assert.deepEqual(EV.assembleFollowUp(CRM.readVault(here), EID, 'ana-a', { second: true }).problems, []);
  // A draft made elsewhere (no crm.event) counts only when made on or after the day they were met here.
  const old = { ...files, 'drafts/fu-00000001.json': j({ ...JSON.parse(files['drafts/fu-00000001.json']), crm: { org: 'acme', person: 'ana-a' }, created_at: '2026-12-06T10:00:00Z' }) };
  assert.ok(EV.assembleFollowUp(CRM.readVault(old), EID, 'ana-a', { second: true }).problems.includes('The first follow-up is not sent yet.'));
  assert.deepEqual(EV.assembleFollowUp(CRM.readVault(sec()), EID, 'ana-a', { second: true }).problems, [], 'made on the day met: counts');
  // The drafts the CRM makes carry the event; gmail's draftProblems allows it (crm needs org and person).
  const d = JSON.parse(mk2(CRM.readVault(here))[0].text);
  assert.deepEqual(d.crm, { org: 'acme', person: 'ana-a', event: EID });
});

// R38-5 (L3, ux S3): articles to contacts (conductor gen 11, 15:53 UTC; crm.security gen 4's rules, 15:53 UTC 9 Dec).
const AW = (url, title, why) => `---\ntitle: ${title}\nurl: ${url}\n${why == null ? '' : `why: ${why}\n`}---\nBODY-MARKER-55e1 never leaves the reader\n`;
const r5 = (more = {}) => l4({
  'days/2026-12-09/people/ana-a/article-one.md': AW('https://news.example.com/one', 'Agents in a cell', 'She asked about agent teams'),
  'days/2026-12-09/people/bo-b/article-one-copy.md': AW('https://News.Example.com/one', 'Agents in a cell', 'His talk on triage'),
  'days/2026-12-09/people/bo-b/article-three.md': AW('https://news.example.com/three', 'Keys per contact', null), ...more });

test('R38-5: why: is kept under title:\'s rules and shown under the article on their page', async () => {
  const at = (why) => JSON.parse(CRM.readVault(r5({ 'days/2026-12-09/people/ana-a/article-one.md': AW('https://news.example.com/one', 'T', why) })).day_files['days/2026-12-09/people/ana-a/article-one.md']).why;
  assert.equal(at('"She asked"'), 'She asked', 'quotes are YAML\'s');
  for (const bad of ['a'.repeat(201), 'hidden‮here', 'tab\there']) assert.equal(at(bad), undefined, JSON.stringify(bad));
  const EVV = await import('../site/events-view.mjs');
  const v = CRM.readVault(r5()), html = EVV.picksBlock(v, EV.gatherings(v).find((g) => g.id === EID), anaOf(v), {});
  assert.match(html, /<p class="small why">Why: She asked about agent teams<\/p>/);
  const bo = EV.gatheringPeople(v, EID).find((m) => m.slug === 'bo-b');
  assert.match(EVV.picksBlock(v, EV.gatherings(v).find((g) => g.id === EID), bo, {}), /<p class="small why">No reason given yet\.<\/p>/);
  const esc = CRM.readVault(r5({ 'days/2026-12-09/people/ana-a/article-one.md': AW('https://news.example.com/one', 'T', '<img src=x onerror=alert(1)>') }));
  assert.ok(!EVV.picksBlock(esc, EV.gatherings(esc).find((g) => g.id === EID), anaOf(esc), {}).includes('<img'), 'escaped');
});

test('R38-5: each article once at an event, by its checked link, with who it is for and why', async () => {
  const v = CRM.readVault(r5({ [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }]) }));
  const { articles, unlinked } = EV.eventArticles(v, EID);
  assert.deepEqual(articles.map((a) => [a.name, a.href, a.people.map((p) => [p.slug, p.why, p.choice])]), [
    ['Agents in a cell', 'https://news.example.com/one', [['ana-a', 'She asked about agent teams', 'send'], ['bo-b', 'His talk on triage', '']]],
    ['Keys per contact', 'https://news.example.com/three', [['bo-b', '', '']]],
    ['Made-up', 'https://news.example.com/two?x=1', [['ana-a', '', '']]]], 'most people first, then by name');
  assert.deepEqual(unlinked.map((p) => [p.slug, p.title]), [['cy-c', 'article-topic.md']], 'no usable link: listed by person');
  const EVV = await import('../site/events-view.mjs');
  const page = EVV.eventArticlesPage(v, EID);
  assert.match(page, /<h1>Articles at /); assert.match(page, /Agents in a cell<\/h2><p class="small muted">goes to: news\.example\.com; for 2 people/);
  assert.match(page, /aria-label="Skip Agents in a cell for Ana Example">Skip<\/button>/); assert.ok(!/aria-label="Send Agents in a cell for Ana Example"/.test(page), 'only the other choice is offered');
  assert.ok(!EVV.eventArticlesPage(v, EID, { canSet: false }).includes('data-tick'), 'read only without write access');
  assert.match(EVV.eventPage(v, EID, { now: NOW }), /href="#\/event\/days-2026-12-08\/_articles">Articles at this event \(3\)<\/a>/);
  for (const o of [page, EV.eventArticles(v, EID), CRM.pageView(v, 'events', { now: NOW })]) assert.ok(!JSON.stringify(o).includes('BODY-MARKER-55e1'), 'no article body (leak guard)');
});

test('security R38-5: a tick from the articles page changes only that item; two articles ticked on two pages leave both', () => {
  let files = r5({ 'people/ana-a.json': j({ schema: 'crm.person/1', id: 'ana-a', name: 'Ana Example', org: 'acme', emails: ['ana@acme.example'], added_at: '2026-12-09T10:00:00Z' }),
    [PK]: pick([{ file: '2026-12-09/deck-x.svg', choice: 'skip', order: 4 }], { placement: 'second' }) });
  const one = EV.articleTickFile(CRM.readVault(files), EID, 'ana-a', '2026-12-09/article-one.md', 'send', { by: 'Dinis', at: '2026-12-09T16:00:00Z' });
  assert.equal(one.path, PK);
  files = { ...files, [one.path]: one.text };
  // The person page ticks another article; the articles page then changes only its own item.
  const two = EV.articleTickFile(CRM.readVault(files), EID, 'ana-a', '2026-12-09/article-two.md', 'skip', { by: 'Dinis', at: '2026-12-09T16:01:00Z' });
  const r = JSON.parse(two.text);
  assert.deepEqual(r.items, [{ file: '2026-12-09/deck-x.svg', choice: 'skip', order: 4 }, { file: '2026-12-09/article-one.md', choice: 'send', order: 5 }, { file: '2026-12-09/article-two.md', choice: 'skip', order: 6 }]);
  assert.equal(r.placement, 'second', 'the first-or-second choice is kept');
  const three = JSON.parse(EV.articleTickFile(CRM.readVault({ ...files, [two.path]: two.text }), EID, 'ana-a', '2026-12-09/article-one.md', 'skip', { by: 'Dinis', at: '2026-12-09T16:02:00Z' }).text);
  assert.deepEqual(three.items.map((i) => [i.file, i.choice, i.order]), [['2026-12-09/deck-x.svg', 'skip', 4], ['2026-12-09/article-one.md', 'skip', 5], ['2026-12-09/article-two.md', 'skip', 6]], 'changed in place, order kept');
  assert.throws(() => EV.articleTickFile(CRM.readVault(files), EID, 'ana-a', '2026-12-09/notes.md', 'send', { by: 'Dinis', at: '2026-12-09T16:00:00Z' }), /cannot be saved/, 'only files in the reader\'s list');
  assert.throws(() => EV.articleTickFile(CRM.readVault(files), EID, 'zz-z', '2026-12-09/article-one.md', 'send', { by: 'Dinis', at: '2026-12-09T16:00:00Z' }), /not met/);
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /if \(slug === '_articles'\) return EVV\.eventArticlesPage/);
  assert.match(app, /every other tick and the first-or-second choice stay as they are\.<\/p>\$\{EV\.followUpMade\(V, e, li\.dataset\.slug\) \? `<p>\$\{esc\(EV\.MADE_NOTE\)\}<\/p>` : ''\}<pre tabindex="0">\$\{esc\(files\[0\]\.text\)\}<\/pre>/, 'the whole resulting file in the confirm step');
});

// R38-6, L4 materials requests (ux S4; conductor gen 11 15:53 UTC; crm.security gen 4's rules, Site__Agent__Security
// 3ee7bfb). Made-up people and words only.
const MR = 'mr-0000000a', MRP = `crm/materials/${EID}/ana-a/${MR}.json`, MRD = MRP.replace(/\.json$/, '.delivered.json');
const ask6 = (more = {}) => ({ v: 1, id: MR, event: EID, person: 'ana-a', kind: 'infographic', what: 'Their three agent roles on one page', why: 'She asked how the cell splits work', spend: EV.SPEND, by: 'Dinis', at: '2026-12-09T16:10:00Z', ...more });
const mk6 = (v, more = {}) => EV.materialRequestFile(v, EID, 'ana-a', { id: MR, kind: 'deck', what: 'A short deck on keys', why: 'He asked', by: 'Dinis', at: '2026-12-09T16:10:00Z', ...more });

test('R38-6: a materials request is one new file with the fixed spend line, never an overwrite', () => {
  const v = CRM.readVault(l4());
  const f = mk6(v);
  assert.equal(f.path, MRP);
  assert.deepEqual(JSON.parse(f.text), { v: 1, id: MR, event: EID, person: 'ana-a', kind: 'deck', what: 'A short deck on keys', why: 'He asked', spend: 'none without Dinis\'s quote and yes', by: 'Dinis', at: '2026-12-09T16:10:00Z' });
  assert.throws(() => mk6(CRM.readVault(l4({ [MRP]: j(ask6()) }))), /already there/);
  assert.throws(() => mk6(CRM.readVault(l4({ [MRD]: j({ v: 1, file: '2026-12-09/deck-x.svg', by: 'designer', at: '2026-12-09T17:00:00Z' }) }))), /already there/, 'a delivery alone also refuses the id');
  for (const [more, re] of [[{ id: 'mr-x' }, /does not name an event, a person and a request/], [{ id: '../x' }, /does not name/], [{ kind: 'video' }, /kind/], [{ what: '' }, /what is empty/], [{ what: 'a'.repeat(501) }, /longer than 500/],
    [{ why: 'hidden‮here' }, /cannot see/], [{ why: 'bell\u0007' }, /control/], [{ by: '' }, /who asked/], [{ at: 'today' }, /ISO/]]) assert.throws(() => mk6(v, more), re, JSON.stringify(more));
  assert.throws(() => EV.materialRequestFile(v, EID, 'zz-z', { id: MR, kind: 'deck', what: 'w', why: 'y', by: 'Dinis', at: '2026-12-09T16:10:00Z' }), /not met/);
  assert.throws(() => EV.materialRequestFile(v, 'nope', 'ana-a', { id: MR, kind: 'deck', what: 'w', why: 'y', by: 'Dinis', at: '2026-12-09T16:10:00Z' }), /no such event/);
});

test('security R38-6: a request is checked on read; anything else is a warning and not used, never a throw', () => {
  const p = (id) => `crm/materials/${EID}/ana-a/${id}.json`;
  const v = CRM.readVault(l4({ [p('mr-00000001')]: j(ask6({ id: 'mr-00000001', extra: 1 })), [p('mr-00000002')]: j(ask6({ id: 'mr-00000002', spend: 'whatever it costs' })),
    [p('mr-00000003')]: j(ask6()), [p('mr-00000004')]: '{', [p('mr-00000005')]: j(ask6({ id: 'mr-00000005', v: 2 })),
    [`crm/materials/${EID}/zz-z/mr-00000006.json`]: j(ask6({ id: 'mr-00000006', person: 'zz-z' })), [`crm/materials/${EID}/ana-a/notes.txt`]: 'x', [p(MR)]: j(ask6()) }));
  assert.deepEqual(EV.materialRequests(v, EID, 'ana-a').map((r) => r.id), [MR]);
  const w = EV.gatheringWarnings(v).filter((x) => /materials/.test(x)).join('\n');
  for (const why of ['fields a materials request does not have', 'spend line is not the fixed one', 'its id is not the one in its path', 'could not be read', 'v must be 1', 'someone not met', 'Not a materials request \\(wrong name\\), so it was left out']) assert.match(w, new RegExp(why), why);
});

test('security R38-6: a delivery is checked hard, names a file already in their folder, and never changes the request', () => {
  const del = (more = {}) => j({ v: 1, file: '2026-12-09/deck-x.svg', by: 'designer', at: '2026-12-09T17:00:00Z', ...more });
  const ok = CRM.readVault(l4({ [MRP]: j(ask6()), [MRD]: del() }));
  const r = EV.materialRequests(ok, EID, 'ana-a')[0];
  assert.deepEqual(r.delivered, { file: '2026-12-09/deck-x.svg', by: 'designer', at: '2026-12-09T17:00:00Z' });
  assert.equal(r.what, ask6().what, 'the request stays as asked');
  for (const [d, why] of [[del({ note: 'x' }), 'fields a delivery does not have'], [del({ file: '2026-12-09/notes.md' }), 'not among their materials'], [del({ file: 'days/2026-12-09/people/ana-a/deck-x.svg' }), 'not among their materials'], [del({ v: 0 }), 'v must be 1'], ['{', 'could not be read']]) {
    const v = CRM.readVault(l4({ [MRP]: j(ask6()), [MRD]: d }));
    assert.equal(EV.materialRequests(v, EID, 'ana-a')[0].delivered, null, why);
    assert.ok(EV.gatheringWarnings(v).some((x) => x.includes(why) && x.endsWith(MRD)), why);
  }
  assert.ok(EV.gatheringWarnings(CRM.readVault(l4({ [MRD]: del() }))).some((x) => /no request beside it/.test(x)), 'a delivery alone is said, not used');
  assert.throws(() => EV.cancelMaterialFile(ok, EID, 'ana-a', MR, { by: 'Dinis' }), /^Error: It is already delivered, so it cannot be cancelled\. Nothing changed\.$/);
});

test('security R38-6: Cancel deletes one file, Dinis\'s own open request only', () => {
  const v = CRM.readVault(l4({ [MRP]: j(ask6()) }));
  assert.deepEqual(EV.cancelMaterialFile(v, EID, 'ana-a', MR, { by: 'Dinis' }), { path: MRP, text: null, watch: [MRD] });
  assert.throws(() => EV.cancelMaterialFile(v, EID, 'ana-a', MR, { by: 'Someone Else' }), /Only the person who asked can cancel it\. Nothing changed\./);
  assert.throws(() => EV.cancelMaterialFile(v, EID, 'ana-a', 'mr-0000000b', { by: 'Dinis' }), /no such request/);
  assert.throws(() => EV.cancelMaterialFile(v, EID, 'ana-a', '../../x', { by: 'Dinis' }), /Open it again from the event page\. Nothing changed\./);
});

test('R38-6: the Materials strand and their page show what was asked; Cancel only on an open one; read only without access', async () => {
  const EVV = await import('../site/events-view.mjs');
  const v = CRM.readVault({ ...base(), [`crm/materials/${EID}/bo-b/${MR}.json`]: j(ask6({ person: 'bo-b', what: '<img src=x onerror=alert(1)>' })) });
  const bo = EV.gatheringPeople(v, EID).find((m) => m.slug === 'bo-b');
  assert.deepEqual([EV.strands(v, bo).materials.state, EV.strands(v, bo).materials.why], ['making', '1 asked for, the designer agent makes it']);
  const page = EVV.eventPersonPage(v, EID, 'bo-b', { now: NOW });
  assert.match(page, /<h2 id="mat-h">Materials asked for<\/h2>/); assert.match(page, /data-mat-cancel="mr-0000000a"/); assert.ok(!page.includes('<img'), 'escaped');
  assert.match(page, /Spend: none until Dinis has a quote and says yes\. Anything paid is quoted to Dinis first\./);
  const ro = EVV.eventPersonPage(v, EID, 'bo-b', { now: NOW, canSet: false });
  assert.ok(!ro.includes('data-mat-cancel') && !ro.includes('mat-form'), 'no writes without access');
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /A request for the designer agent\. Anything paid is quoted to Dinis first\. Only this file is written\.<\/p><pre tabindex="0">\$\{esc\(files\[0\]\.text\)\}<\/pre>/, 'the whole file in the confirm step');
  assert.match(app, /EV\.cancelMaterialFile\(V, sec\.dataset\.event, sec\.dataset\.slug, b\.dataset\.matCancel, \{ by: me\(\) \}\)/);
});

test('security R38-6: what, why and the delivery stay off Ask, the tools and the agent view; Ask gets a count only', async () => {
  const EVV = await import('../site/events-view.mjs');
  const { makeReadTools } = await import('../llm/tools.mjs');
  const W = 'WHAT-MARKER-6b1', Y = 'WHY-MARKER-6b2';
  const v = CRM.readVault(l4({ [MRP]: j(ask6({ what: W, why: Y })), [MRD]: j({ v: 1, file: '2026-12-09/deck-x.svg', by: 'designer', at: '2026-12-09T17:00:00Z' }) }));
  const asks = EVV.eventAskRecords(v, EID);
  assert.equal(asks.find((r) => r.data.name === 'Ana Example').data.materials_asked, 1);
  const outs = [asks, CRM.pageView(v, 'events', { now: NOW }), CRM.viewMarkdown(CRM.pageView(v, 'events', { now: NOW }))];
  for (const t of makeReadTools({ v, crm: CRM, now: NOW })) outs.push(await t.run({ stage: '', name_or_id: 'Acme Example', open_only: false, id: 'x', name: 'Ana', days: 30 }));
  for (const o of outs) { const s = JSON.stringify(o); assert.ok(!s.includes(W) && !s.includes(Y) && !s.includes('"designer"') && !s.includes(MRD), 'no request text or delivery'); }
});

test('qa Q23: with "In a second message" chosen, the first follow-up does not carry the links', () => {
  const v = CRM.readVault(l4({ [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }], { placement: 'second' }) }));
  assert.ok(EV.assembleFollowUp(v, EID, 'ana-a').problems.includes('You chose to keep the links for a second message.'));
  assert.throws(() => EV.followUpDraftFiles(v, EID, 'ana-a', { id: 'fu-00000001', at: '2026-12-09T16:00:00Z', by: 'Dinis' }), /second message/);
});

test('ux gen 5 (R38-5 additions): a tick after their follow-up is made says it does not change; counts say who decided', async () => {
  const files = r5({ [PK]: pick([{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }], { placement: 'first' }) });
  assert.equal(EV.followUpMade(CRM.readVault(files), EID, 'ana-a'), false);
  assert.equal(EV.followUpMade(CRM.readVault(draft({ ...files }, '2026-12-09T16:00:00Z')), EID, 'ana-a'), true);
  assert.equal(EV.followUpMade(CRM.readVault(draft({ ...files }, '2026-12-01T16:00:00Z')), EID, 'ana-a'), false, 'a draft from before the event is not this follow-up');
  assert.match(EV.MADE_NOTE, /^Their follow-up is already made with the earlier ticks; it does not change\. Make it again from their page if you want this in it\.$/);
  const EVV = await import('../site/events-view.mjs');
  assert.match(EVV.eventArticlesPage(CRM.readVault(files), EID), /Agents in a cell<\/h2><p class="small muted">goes to: news\.example\.com; for 2 people \(1 send, 1 not decided\)<\/p>/);
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /to skip\. Only this file is written\.\$\{EV\.followUpMade\(V, e, slug\) \? ` \$\{EV\.MADE_NOTE\}` : ''\}/);
});

test('qa Q25: a first follow-up sent from the derived event still counts once a record takes those days', () => {
  const bh = { 'crm/gatherings/bh.json': j({ schema: 'crm.gathering/1', id: 'bh', name: 'Made-up Con', starts: '2026-12-08', ends: '2026-12-09', added_by: 'Dinis', added_at: '2026-12-09T18:00:00Z' }) };
  const files = sec(bh), first = JSON.parse(files['drafts/fu-00000001.json']);
  files['drafts/fu-00000001.json'] = j({ ...first, crm: { org: 'acme', person: 'ana-a', event: EID } });
  const v = CRM.readVault(files);
  assert.ok(!EV.gatherings(v).some((g) => g.id === EID), 'the derived event is gone');
  assert.ok(EV.firstSent(v, EV.gatheringPeople(v, 'bh').find((m) => m.slug === 'ana-a'), 'bh'), 'the sent first follow-up is found under the record');
  assert.deepEqual(EV.assembleFollowUp(v, 'bh', 'ana-a', { second: true }).problems, []);
  // An unsent second message made under the derived id is seen too: no duplicate.
  const two = { ...files, 'drafts/fu2-00000001.json': j({ v: 1, id: 'fu2-00000001', crm: { org: 'acme', person: 'ana-a', event: EID }, to: ['ana@acme.example'], subject: 's', text: 't', created_at: '2026-12-09T16:00:00Z', created_by: 'Dinis' }) };
  assert.ok(EV.assembleFollowUp(CRM.readVault(two), 'bh', 'ana-a', { second: true }).problems.includes('A second message for them is already in the outbox. Approve and send it first.'));
  // A derived id outside the person's run does not count.
  const far = { ...files, 'drafts/fu-00000001.json': j({ ...first, crm: { org: 'acme', person: 'ana-a', event: 'days-2026-12-01' } }) };
  assert.ok(EV.assembleFollowUp(CRM.readVault(far), 'bh', 'ana-a', { second: true }).problems.includes('The first follow-up is not sent yet.'));
  assert.equal(EV.followUpMade(v, 'bh', 'ana-a'), true);
});

test('security R38-6-1: a delivery that arrives between the page\'s read and the write stops Cancel; nothing is written', () => {
  const files = l4({ [MRP]: j(ask6()) });
  const c = EV.cancelMaterialFile(CRM.readVault(files), EID, 'ana-a', MR, { by: 'Dinis' });
  assert.deepEqual(c.watch, [MRD], 'the check before the write also reads the delivery file');
  assert.equal(EV.watchStop([c], { [MRP]: j(ask6()), [MRD]: null }), '', 'no delivery yet: Cancel goes on');
  assert.equal(EV.watchStop([c], { [MRP]: j(ask6()), [MRD]: j({ v: 1, file: '2026-12-09/deck-x.svg', by: 'designer', at: '2026-12-09T17:00:00Z' }) }), 'It is already delivered, so it cannot be cancelled. Nothing changed.');
  assert.equal(EV.watchStop([c], null), '', 'the vault was not behind: nothing new to read');
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /const paths = \[\.\.\.p\.files\.map\(\(f\) => f\.path\), \.\.\.watch\];/);
  assert.match(app, /const stop = EV\.watchStop\(p\.files, fresh\.now\);\n    if \(stop\) \{[^\n]*return st\(stop, true\); \}/, 'stops before any write');
});

test('qa Q26: a materials request made under the derived event stays used once a record takes those days', () => {
  const bh = { 'crm/gatherings/bh.json': j({ schema: 'crm.gathering/1', id: 'bh', name: 'Made-up Con', starts: '2026-12-08', ends: '2026-12-09', added_by: 'Dinis', added_at: '2026-12-09T18:00:00Z' }) };
  const del = j({ v: 1, file: '2026-12-09/deck-x.svg', by: 'designer', at: '2026-12-09T17:00:00Z' });
  const v = CRM.readVault(l4({ [MRP]: j(ask6()), ...bh }));
  assert.ok(!EV.gatherings(v).some((g) => g.id === EID), 'the derived event is gone');
  assert.deepEqual(EV.materialRequests(v, 'bh', 'ana-a').map((r) => [r.id, r.event, r.path]), [[MR, EID, MRP]], 'read for the event that holds her now; its own path kept');
  assert.ok(!EV.gatheringWarnings(v).some((x) => x.includes(MRP)), EV.gatheringWarnings(v).join(' | '));
  const ana = EV.gatheringPeople(v, 'bh').find((m) => m.slug === 'ana-a');
  assert.equal(EV.strands(v, ana).materials.why.includes('1 asked for'), true, 'the strand counts it');
  const c = EV.cancelMaterialFile(v, 'bh', 'ana-a', MR, { by: 'Dinis' });
  assert.equal(c.path, MRP, 'Cancel deletes the file where it is'); assert.equal(c.text, null);
  assert.deepEqual(c.watch, [MRD], 'and watches its own delivery path');
  const d = CRM.readVault(l4({ [MRP]: j(ask6()), [MRD]: del, ...bh }));
  assert.equal(EV.materialRequests(d, 'bh', 'ana-a')[0].delivered?.file, '2026-12-09/deck-x.svg', 'the delivery follows its request');
  assert.throws(() => EV.cancelMaterialFile(d, 'bh', 'ana-a', MR, { by: 'Dinis' }), /already delivered/);
  // A derived id outside the person's run is still not used.
  const farP = `crm/materials/days-2026-12-01/ana-a/${MR}.json`;
  const far = CRM.readVault(l4({ [farP]: j(ask6({ event: 'days-2026-12-01' })), ...bh }));
  assert.deepEqual(EV.materialRequests(far, 'bh', 'ana-a'), []);
  assert.ok(EV.gatheringWarnings(far).some((x) => x.includes('someone not met') && x.endsWith(farP)));
});

// qa Q27 (cl-8.crm.qa gen 1, Site__Agent__QA 9db8afb; the Q17 class): a person gains an earlier day after work was made
// under the later derived id. Every reader keeps it, with and without an event record. cl-8.crm.llm-dev gen 1, 10 Dec 2026.
test('qa Q27: a person who gains an earlier day keeps due date, ticks, first sent and materials made under the later id', () => {
  const only9 = () => { const b = base(); for (const k of Object.keys(b)) if (k.startsWith('days/2026-12-08/')) delete b[k]; return b; };
  const L9 = 'days-2026-12-09', MR9 = 'mr-0000009a', MR9P = `crm/materials/${L9}/ana-a/${MR9}.json`;
  const work = {
    [`crm/follow-up/${L9}/ana-a.json`]: j({ v: 1, event: L9, person: 'ana-a', due: '2026-12-12', by: 'Dinis', at: '2026-12-09T15:00:00Z' }),
    [`crm/follow-up/${L9}/ana-a.picks.json`]: j({ v: 1, event: L9, person: 'ana-a', items: [{ file: '2026-12-09/article-one.md', choice: 'send', order: 0 }], by: 'Dinis', at: '2026-12-09T15:30:00Z' }),
    'days/2026-12-09/people/ana-a/article-one.md': L('https://news.example.com/one'),
    'drafts/fu-00000009.json': j({ v: 1, id: 'fu-00000009', crm: { org: 'acme', person: 'ana-a', event: L9 }, to: ['ana@acme.example'], subject: 's', text: 't', created_at: '2026-12-09T15:40:00Z', created_by: 'Dinis' }),
    'drafts/fu-00000009.approved.json': j({ draft_id: 'fu-00000009', signed_at: '2026-12-09T15:45:00Z', draft_sha256: 'a'.repeat(64) }),
    'sent/fu-00000009.json': j({ draft_id: 'fu-00000009', sent_at: '2026-12-09T16:00:00Z' }),
    [MR9P]: j({ v: 1, id: MR9, event: L9, person: 'ana-a', kind: 'infographic', what: 'One page', why: 'Asked for it', spend: EV.SPEND, by: 'Dinis', at: '2026-12-09T16:10:00Z' }),
  };
  const before = CRM.readVault({ ...only9(), ...work });
  assert.deepEqual(EV.gatherings(before).map((g) => g.id), [L9]);
  const early = { 'days/2026-12-08/people/ana-a/record.json': rec('ana-a', '2026-12-08') };
  const rec8 = { 'crm/gatherings/bh-eu.json': j({ schema: 'crm.gathering/1', id: 'bh-eu', name: 'Made-up Con', starts: '2026-12-08', ends: '2026-12-10', added_by: 'Dinis', added_at: '2026-12-10T09:00:00Z' }) };
  for (const [tag, more, gid] of [['no record', {}, 'days-2026-12-08'], ['with a record', rec8, 'bh-eu']]) {
    const v = CRM.readVault({ ...only9(), ...work, ...early, ...more });
    const g = EV.gatherings(v).find((x) => x.id === gid), m = EV.gatheringPeople(v, gid).find((x) => x.slug === 'ana-a');
    assert.ok(g && m && m.day === '2026-12-08', `${tag}: her first day is now the 8th`);
    assert.ok(!EV.gatherings(v).some((x) => x.id === L9), `${tag}: the later derived id is gone`);
    const d = EV.dueFor(v, g, m, null, NOW);
    assert.deepEqual([d?.date, d?.carried_from], ['2026-12-12', L9], `${tag}: due date kept`);
    assert.equal(EV.picksFor(v, m)?.items?.[0]?.choice, 'send', `${tag}: ticks kept`);
    assert.ok(EV.firstSent(v, m, gid), `${tag}: first follow-up sent still counts`);
    assert.deepEqual(EV.materialRequests(v, gid, 'ana-a').map((r) => [r.id, r.path]), [[MR9, MR9P]], `${tag}: materials request kept, own path`);
    const w = EV.gatheringWarnings(v).filter((x) => x.includes(L9));
    assert.deepEqual(w, [], `${tag}: nothing called orphaned`);
  }
  // A derived id past the person's last day here is not read.
  const late = CRM.readVault({ ...only9(), ...early, 'days/2026-12-10/people/zz-z/record.json': rec('zz-z', '2026-12-10'),
    'crm/follow-up/days-2026-12-10/ana-a.json': j({ v: 1, event: 'days-2026-12-10', person: 'ana-a', due: '2026-12-20', by: 'Dinis', at: '2026-12-10T15:00:00Z' }) });
  const lg = EV.gatherings(late).find((x) => x.id === 'days-2026-12-08'), lm = EV.gatheringPeople(late, 'days-2026-12-08').find((x) => x.slug === 'ana-a');
  assert.equal(EV.dueFor(late, lg, lm, null, NOW)?.carried_from, undefined, 'not from a day after her last');
});

test('qa Q28: a request id already read for this person (from the derived path) is refused, so one id is one item', () => {
  const bh = { 'crm/gatherings/bh.json': j({ schema: 'crm.gathering/1', id: 'bh', name: 'Made-up Con', starts: '2026-12-08', ends: '2026-12-09', added_by: 'Dinis', added_at: '2026-12-09T18:00:00Z' }) };
  const v = CRM.readVault(l4({ [MRP]: j(ask6()), ...bh }));
  assert.deepEqual(EV.materialRequests(v, 'bh', 'ana-a').map((r) => r.id), [MR]);
  assert.throws(() => EV.materialRequestFile(v, 'bh', 'ana-a', { id: MR, kind: 'infographic', what: 'x', why: 'y', by: 'Dinis', at: '2026-12-10T10:00:00Z' }), /already there; nothing is overwritten/);
  assert.equal(EV.materialRequestFile(v, 'bh', 'ana-a', { id: 'mr-0000000b', kind: 'infographic', what: 'x', why: 'y', by: 'Dinis', at: '2026-12-10T10:00:00Z' }).path, 'crm/materials/bh/ana-a/mr-0000000b.json', 'a new id is still fine');
});
