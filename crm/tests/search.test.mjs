// S1 (F3): one search across people, companies, days and leads, from the vault in memory. Made-up data only.
// By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../model/search.mjs'; // loads debriefs.mjs, so readVault keeps the day records
import * as CRM from '../model/crm.mjs';

const j = (o) => JSON.stringify(o);
const files = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', name: 'Made-up' }),
  'orgs/acme.json': j({ schema: 'crm.org/1', id: 'acme', name: 'Acme Example', domain: 'acme.example' }),
  'orgs/zed.json': j({ schema: 'crm.org/1', id: 'zed', name: 'Zed Tomás Works', domain: 'zed.example' }),
  'people/tom-q.json': j({ schema: 'crm.person/1', id: 'tom-q', name: 'Tomás Quinn', role: 'Programme lead', org: 'acme', emails: ['tq@acme.example'] }),
  'people/ana-a.json': j({ schema: 'crm.person/1', id: 'ana-a', name: 'Ana Example', role: 'Works with Tom', org: 'zed', emails: ['ana@zed.example'] }),
  'days/2026-12-09/people/day-only/record.json': j({ schema: 'bh.person/1', id: 'person:day-only', day: '2026-12-09', name: 'Dee Dayonly', role: 'Speaker', org: 'Made-up Org' }),
  'days/2026-12-09/people/day-only/notes.md': 'SECRET-NOTE tomato\n',
  'crm/leads/acme.json': j({ schema: 'crm.lead/1', id: 'acme', org: 'acme', stage: 'talking', next_step: 'Send the made-up deck', owner: 'Made-up Owner' }),
});

test('S1: a name finds the person first, accents ignored, then companies and leads that mention it', () => {
  const r = S.searchVault(CRM.readVault(files()), 'tomas');
  assert.deepEqual(r.people.map((x) => x.label), ['Tomás Quinn', 'Ana Example'], 'Ana by her company\'s name, after the name match');
  assert.equal(r.people[0].href, '#/person/tom-q'); assert.equal(r.people[0].sub, 'Programme lead, Acme Example');
  assert.deepEqual(r.companies.map((x) => x.label), ['Zed Tomás Works']);
});

test('S1: the best match comes first; people only the day folders know are found too; notes are never searched', () => {
  const v = CRM.readVault(files());
  assert.deepEqual(S.searchVault(v, 'tom').people.map((x) => x.label), ['Tomás Quinn', 'Ana Example'], 'a name start beats a word in the role');
  assert.deepEqual(S.searchVault(v, 'dee').people.map((x) => [x.label, x.href]), [['Dee Dayonly', '#/person/day-only']]);
  const n = S.searchVault(v, 'tomato'), all = [...n.people, ...n.companies, ...n.days, ...n.leads];
  assert.deepEqual(all, [], 'notes text is not searched');
});

test('S1: companies by domain, leads by next step, days by name or date; at most 8 each with the rest counted', () => {
  const v = CRM.readVault(files());
  assert.equal(S.searchVault(v, 'acme.example').companies[0].label, 'Acme Example');
  assert.deepEqual(S.searchVault(v, 'deck').leads.map((x) => [x.label, x.href]), [['Acme Example', '#/company/acme']]);
  assert.deepEqual(S.searchVault(v, '2026-12-09', { dayName: (d) => `Day of ${d}` }).days.map((x) => [x.label, x.href]), [['Day of 2026-12-09', '#/debriefs/2026-12-09']]);
  const many = files(); for (let i = 0; i < 12; i++) many[`orgs/o${i}.json`] = j({ schema: 'crm.org/1', id: `o${i}`, name: `Made-up ${i}` });
  const r = S.searchVault(CRM.readVault(many), 'made-up');
  assert.equal(r.companies.length, 8); assert.equal(r.more.companies, 4);
  assert.deepEqual(S.searchVault(v, '   ').people, []); assert.deepEqual(S.searchVault(null, 'x').people, []);
});

test('S1: the results page escapes what it shows and says what is not searched', async () => {
  const SV = await import('../site/search-view.mjs');
  const f = files(); f['orgs/x.json'] = j({ schema: 'crm.org/1', id: 'x', name: '<img src=x onerror=alert(1)> Tom' });
  const h = SV.searchPage(CRM.readVault(f), 'tom');
  assert.ok(!h.includes('<img'), 'escaped'); assert.match(h, /&lt;img/);
  assert.match(SV.searchPage(CRM.readVault(f), 'nothing-here'), /notes and emails are not/);
});

test('S2: home counts people (day folders too), companies, days, debriefs, events and emails, and escapes the vault name', async () => {
  const HV = await import('../site/home-view.mjs');
  const f = files();
  f['drafts/d1.json'] = j({ v: 1, id: 'd1', crm: { org: 'acme', person: 'tom-q' }, to: ['tq@acme.example'], subject: 's', text: 't', created_at: '2026-12-11T09:00:00Z', created_by: 'x' });
  const v = CRM.readVault(f), c = HV.homeCounts(v);
  assert.deepEqual(c, { people: 3, companies: 2, days: 1, events: 1, debriefs: 1, emails: { draft: 1, approved: 0, sent: 0 } });
  const h = HV.homePage(v, { name: '<b>Made-up</b>' });
  assert.ok(!h.includes('<b>Made-up'), 'escaped'); assert.match(h, /href="#\/debriefs\/2026-12-09"/); assert.match(h, /<b>3<\/b> <span>people<\/span>/);
});
