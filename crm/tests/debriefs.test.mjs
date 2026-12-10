// R39-1: the mini debriefs, read only (cl-8.crm.ux gen 1's page MD, Site__Agent__UX aaac47a, section 7).
// Made-up people at example domains only. By cl-8.crm.llm-dev@dinis gen 1, 10 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as CRM from '../model/crm.mjs';
import * as DB from '../model/debriefs.mjs';
import * as EV from '../model/events.mjs';
import { makeReadTools } from '../llm/tools.mjs';

const j = (o) => JSON.stringify(o);
const MARK = 'ZZ-DEBRIEF-MARKER-7731';
const rec = (slug, day, extra = {}) => j({ schema: 'bh.person/1', id: `person:${slug}`, day, name: `${slug} Example`, role: 'Engineer', org: 'Acme Example', source: { file: `days/${day}/sources/memo-one.md`, lines: [4, 9] }, status: 'met', added_by: 'day-agent', added_at: `${day}T16:40:00Z`, ...extra });
const base = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', name: 'Made-up Conference week' }),
  'crm/gatherings/made-up-2026.json': j({ schema: 'crm.gathering/1', id: 'made-up-2026', name: 'Made-up Conference 2026', starts: '2026-12-08', ends: '2026-12-10', added_by: 'day-agent', added_at: '2026-12-08T08:00:00Z' }),
  'orgs/acme.json': j({ schema: 'crm.org/1', id: 'acme', name: 'Acme Example', domain: 'acme.example' }),
  'crm/leads/acme.json': j({ schema: 'crm.lead/1', org: 'acme', stage: 'talking', next_step: 'call back', next_step_due: '2026-12-12' }),
  'people/ana-a.json': j({ schema: 'crm.person/1', id: 'ana-a', name: 'Ana Example', org: 'acme', emails: ['ana@acme.example'], added_at: '2026-12-09T10:00:00Z' }),
  'days/2026-12-09/people/ana-a/record.json': rec('ana-a', '2026-12-09'),
  'days/2026-12-09/people/ana-a/notes.md': `# Who\n\nAna runs **platform** work. ${MARK}\n\n- likes [the talk](https://talks.example.com/one)\n- \`code\` here\n`,
  'days/2026-12-08/people/ana-a/record.json': rec('ana-a', '2026-12-08', { added_at: '2026-12-08T09:00:00Z' }),
  'days/2026-12-08/people/ana-a/notes.md': 'Day one note.',
  'days/2026-12-09/people/bo-b/record.json': rec('bo-b', '2026-12-09', { added_at: '2026-12-09T18:00:00Z' }),
});

test('readVault keeps notes.md text in day_text only, capped, and leaves R38 day_files as they were', () => {
  const f = { ...base(), 'days/2026-12-09/people/cy-c/notes.md': 'x'.repeat(DB.NOTES_MAX + 1), 'days/2026-12-09/people/dee-d/notes.md': 'a\u0000b', 'days/2026-12-09/people/ana-a/other.md': 'not kept', 'days/2026-12-09/notes.md': 'not a person' };
  const v = CRM.readVault(f);
  assert.match(v.day_text['days/2026-12-09/people/ana-a/notes.md'], new RegExp(MARK));
  assert.equal(v.day_text['days/2026-12-09/people/cy-c/notes.md'], '\u0000too long');
  assert.equal(v.day_text['days/2026-12-09/people/dee-d/notes.md'], '\u0000unreadable');
  assert.deepEqual(Object.keys(v.day_text).sort(), ['days/2026-12-08/people/ana-a/notes.md', 'days/2026-12-09/people/ana-a/notes.md', 'days/2026-12-09/people/cy-c/notes.md', 'days/2026-12-09/people/dee-d/notes.md']);
  assert.equal(v.day_files['days/2026-12-09/people/ana-a/notes.md'], '', 'R38 keeps the name only, as before');
  assert.equal(CRM.readVault({ 'manifest.json': j({ schema: 'crm.vault/1', name: 'T' }) }).day_text, undefined, 'a vault without debriefs reads as before');
});

test('debriefs: one per person per day, newest memo first, links from the shared records, errors said', () => {
  const f = { ...base(), 'days/2026-12-09/people/cy-c/record.json': '{ not json', 'days/2026-12-09/people/ed-e/record.json': j({ schema: 'other/1' }), 'days/2026-12-09/people/fa-f/notes.md': 'text, no record' };
  const v = CRM.readVault(f);
  assert.deepEqual(DB.debriefDays(v), ['2026-12-08', '2026-12-09']);
  const day = DB.debriefsOn(v, '2026-12-09');
  assert.deepEqual(day.map((d) => d.slug), ['bo-b', 'ana-a', 'cy-c', 'ed-e', 'fa-f']);
  const a = DB.debrief(v, '2026-12-09', 'ana-a');
  assert.equal(a.name, 'ana-a Example'); assert.equal(a.links.person.id, 'ana-a'); assert.equal(a.links.org.id, 'acme'); assert.equal(a.links.lead.stage, 'talking');
  assert.deepEqual(a.memo, { file: 'days/2026-12-09/sources/memo-one.md', lines: [4, 9] });
  assert.equal(DB.debrief(v, '2026-12-09', 'bo-b').text, null, 'a record without notes.md has no debrief yet');
  assert.match(DB.debrief(v, '2026-12-09', 'cy-c').error, /not valid JSON/);
  assert.match(DB.debrief(v, '2026-12-09', 'ed-e').error, /not bh.person\/1/);
  assert.equal(DB.debrief(v, '2026-12-09', 'fa-f').text, 'text, no record');
  assert.equal(DB.debrief(v, '2026-12-09', '../x'), null); assert.equal(DB.debrief(v, 'bad', 'ana-a'), null);
  assert.deepEqual(DB.otherDays(v, a), ['2026-12-08']);
  assert.equal(DB.debrief(CRM.readVault({ ...base(), 'days/2026-12-09/people/ana-a/record.json': rec('ana-a', '2026-12-09', { source: { file: '../../etc/x' } }) }), '2026-12-09', 'ana-a').memo, null, 'a memo path outside the day sources is not shown');
});

test('the page renders vault text escaped, links only through checkLink, and the ux words', async () => {
  const DBV = await import('../site/debriefs-view.mjs');
  const f = { ...base(), 'days/2026-12-09/people/ev-e/record.json': rec('ev-e', '2026-12-09', { name: '<img src=x onerror=alert(1)>', org: '"Quoted" & Co', publish: 'not to be published yet' }),
    'days/2026-12-09/people/ev-e/notes.md': '<script>alert(1)</script>\n[bad](javascript:alert(1)) [http](http://plain.example.com/) [ok](https://good.example.com/a)\nhidden​char' };
  const v = CRM.readVault(f);
  const h = DBV.debriefPage(v, '2026-12-09', 'ev-e');
  assert.ok(!/<script>|<img src=x/.test(h), 'no vault markup reaches the page');
  assert.match(h, /&lt;script&gt;/); assert.match(h, /&lt;img src=x onerror=alert\(1\)&gt;/); assert.match(h, /&quot;Quoted&quot; &amp; Co/);
  assert.ok(!/href="javascript|href="http:/.test(h), 'only https links become links');
  assert.match(h, /<a href="https:\/\/good.example.com\/a" rel="noopener noreferrer" target="_blank">ok<\/a> <span class="small muted">\(good.example.com\)<\/span>/);
  assert.match(h, /Not to be published yet/); assert.match(h, /1 character that does not show|1 character/);
  const a = DBV.debriefPage(v, '2026-12-09', 'ana-a');
  assert.match(a, /<h1>Debrief: ana-a Example, Acme Example<\/h1>/);
  assert.match(a, /From your memo, Made-up Conference 2026, day 2, 16:40\./);
  assert.match(a, /<h3>Who<\/h3>/); assert.match(a, /<strong>platform<\/strong>/);
  assert.match(a, /Also met on <a href="#\/debrief\/2026-12-08\/person\/ana-a">day 1<\/a>\./);
  assert.match(a, /Your memo is not shown here yet\. It is in <code>days\/2026-12-09\/sources\/memo-one\.md<\/code>, lines 4 to 9\./);
  assert.match(a, /<p class="status-line">Next: call back, due 12 Dec\. Status: met\.<\/p>/);
  assert.match(DBV.debriefPage(v, '2026-12-09', 'bo-b'), /Your memo is here; the debrief is not written yet\./);
  assert.match(DBV.debriefListPage(v, '2026-12-09'), /<h1>Debriefs, Made-up Conference 2026, day 2 \(3\)<\/h1>/);
  assert.match(DBV.debriefListPage(v, '2026-12-10'), /No people mapped for this day yet\./);
  assert.match(DBV.debriefPage(v, '2026-12-09', 'zz-z'), /Not found/);
  assert.match(DBV.debriefPage(CRM.readVault({ ...base(), 'days/2026-12-09/people/ana-a/notes.md': 'x'.repeat(DB.NOTES_MAX + 1) }), '2026-12-09', 'ana-a'), /This debrief is too long to show here\. Open the file: /);
});

test('a debrief never reaches the agent: read tools and every agent view leave its text out', async () => {
  const v = CRM.readVault(base());
  const tools = makeReadTools({ v, crm: CRM, now: Date.parse('2026-12-10T12:00:00Z'), hide: (x) => x, cap: (x) => x });
  const args = { crm_summary: {}, board: {}, company: { name_or_id: 'acme' }, decisions: {}, decision: { id: 'x' }, find_person: { name: 'ana' }, due: { days: 30 } };
  for (const t of tools) assert.ok(!String(await t.run(args[t.name] || {})).includes(MARK), `${t.name} leaves the debrief out`);
  await import('../model/events.mjs'); // registers the events agent view
  for (const page of CRM.VIEW_PAGES) { let t = ''; try { t = CRM.viewMarkdown(CRM.pageView(v, page, { now: Date.parse('2026-12-10T12:00:00Z') })); } catch {} assert.ok(!t.includes(MARK), `the ${page} view leaves the debrief out`); }
  const EVV = await import('../site/events-view.mjs');
  for (const g of (await import('../model/events.mjs')).gatherings(v)) assert.ok(!JSON.stringify(EVV.eventAskRecords(v, g.id)).includes(MARK));
});

test('nothing in the debrief modules writes', async () => {
  const { readFileSync } = await import('node:fs');
  for (const p of ['../model/debriefs.mjs', '../site/debriefs-view.mjs']) {
    const src = readFileSync(new URL(p, import.meta.url), 'utf8');
    assert.ok(!/\b(write\w*|commit\w*|fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|postMessage|import\(|sg\.vfs)\b|\.(json|readBack|freshen)\(/.test(src.replace(/^\/\/.*$/gm, '')), `${p} has no write or network call`);
  }
});

test('R39-1a: open questions as their own block, other files by name, status from state, no memo said', async () => {
  const DBV = await import('../site/debriefs-view.mjs');
  const f = { ...base(),
    'days/2026-12-09/people/go-g/record.json': rec('go-g', '2026-12-09', { source: undefined, status: 'free text here', status_state: 'on-hold' }),
    'days/2026-12-09/people/go-g/notes.md': '## Met\nAt the stand. QQ-BODY\n\n## Open questions for Dinis\n- Which one? QQ-QUESTION\n\n# Later\nafter QQ-AFTER',
    'days/2026-12-09/people/go-g/linkedin.md': 'not shown QQ-SECRET', 'days/2026-12-09/people/go-g/card.json': j({ a: 1 }), 'days/2026-12-09/people/go-g/carousel/slide-1.png': 'x' };
  const v = CRM.readVault(f), h = DBV.debriefPage(v, '2026-12-09', 'go-g');
  const deb = h.split('id="debrief-h"')[1].split('</section>')[0], oq = h.split('id="oq-h"')[1].split('</section>')[0];
  assert.ok(deb.includes('QQ-BODY') && deb.includes('QQ-AFTER') && !deb.includes('QQ-QUESTION'));
  assert.ok(oq.includes('QQ-QUESTION') && /Open questions for you/.test(h));
  assert.ok(!h.includes('QQ-SECRET'), 'other files by name only');
  assert.match(h, /<h2 id="of-h">Other files<\/h2><ul class="small"><li><code>card\.json<\/code> <span class="muted">\(data\)<\/span><\/li><li><code>carousel\/slide-1\.png<\/code> <span class="muted">\(picture\)<\/span><\/li><li><code>linkedin\.md<\/code> <span class="muted">\(text\)<\/span><\/li><\/ul>/);
  assert.match(h, /Status: on hold\./); assert.ok(!h.includes('free text here'), 'the state wins over the free text');
  assert.match(h, /No memo linked to this debrief\./);
  assert.equal(DB.debrief(CRM.readVault({ ...base(), 'days/2026-12-09/people/ana-a/record.json': rec('ana-a', '2026-12-09', { status_state: 'bogus' }) }), '2026-12-09', 'ana-a').status_state, '', 'an unknown state is not shown');
});

// R39-0b: block 4 "Added since", read only (ux section 7; crm.security A4 to A6, B3 to B5; ontology 0.4.4).
const P = 'days/2026-12-09/people/ana-a/';
const since = () => ({ ...base(),
  [`${P}added/20261211T091200Z.json`]: j({ schema: 'bh.addition/1', by: 'Dinis', at: '2026-12-11T09:12:00Z', text: `Met again. ADD-${MARK}`, signer: 'sha256:0123456789abcdef' }),
  [`${P}added/20261211T080000Z.json`]: j({ schema: 'bh.addition/1', by: 'Dinis', at: '2026-12-11T08:00:00Z', text: 'unsigned one' }),
  [`${P}research/1.json`]: j({ schema: 'bh.finding/1', subject: 'ana-a', field: 'role', claim: `Leads the platform team. FIND-${MARK}`, sources: [{ url: 'https://news.example.com/a', title: 'A story', read_at: '2026-12-11T10:00:00Z' }, { url: 'javascript:alert(1)', title: 'bad' }], confidence: 'single-source', researcher: 'made-up-researcher', written_at: '2026-12-11T10:30:00Z', ask: '20261211T091500Z' }),
  [`${P}research/asks/20261211T091500Z.json`]: j({ schema: 'bh.research-ask/1', by: 'Dinis', created: '2026-12-11T09:15:00Z', what: `What does she lead? ASK-${MARK}` }),
  [`${P}research/asks/20261211T120000Z.json`]: j({ schema: 'bh.research-ask/1', by: 'Dinis', created: '2026-12-11T12:00:00Z', what: 'Still open?' }),
  [`${P}research/summary.md`]: 'summary',
});

test('R39-0b: additions, findings and asks read newest first; never "You added", never a known researcher; bad files said', async () => {
  const DBV = await import('../site/debriefs-view.mjs');
  const f = { ...since(), [`${P}added/x.json`]: '{ nope', [`${P}added/y.json`]: j({ schema: 'bh.addition/1', by: 'Dinis', at: '2026-12-11T09:00:00Z', text: 'x'.repeat(DB.ADDITION_MAX + 1) }),
    [`${P}added/z.json`]: j({ schema: 'bh.addition/1', by: 'Dinis', at: '2026-12-11T09:00:00Z', text: 't', debrief: 'days/2026-12-08/people/ana-a' }),
    [`${P}research/asks/20261211T130000Z.reply.json`]: j({ answer_findings: [] }), [`${P}research/other.txt`]: 'x' };
  const v = CRM.readVault(f), d = DB.debrief(v, '2026-12-09', 'ana-a');
  assert.deepEqual(d.since.items.map((i) => [i.kind, i.at]), [['ask', '2026-12-11T12:00:00Z'], ['finding', '2026-12-11T10:30:00Z'], ['ask', '2026-12-11T09:15:00Z'], ['addition', '2026-12-11T09:12:00Z'], ['addition', '2026-12-11T08:00:00Z']]);
  assert.equal(d.since.items.find((i) => i.stem === '20261211T091500Z').state, 'answered', 'a finding naming the ask answers it');
  assert.equal(d.since.items.find((i) => i.stem === '20261211T120000Z').state, 'waiting');
  assert.deepEqual(d.since.bad.map((b) => b.why).sort(), ['it could not be read', 'it is not an addition, a finding or an ask', 'it names another debrief', 'its text is over 16 KB', 'there is no ask beside it'].sort());
  assert.ok(!d.other.some((o) => /^(added|research)\//.test(o.name)), 'not listed under Other files');
  const h = DBV.debriefPage(v, '2026-12-09', 'ana-a');
  assert.ok(!/You added/.test(h), 'no signature is checked yet');
  assert.match(h, /Says it was added by Dinis, 11 Dec 09:12<\/strong><\/p><p class="small muted">Says it was signed by sha256:0123456789abcdef; not checked\.<\/p>/);
  assert.ok(!/signed by sha256:0123456789abcdef\)/.test(h), 'an unchecked signer never reads as signed (crm.security R39-0b-1)');
  assert.match(h, /Not signed: who added this is not checked\./);
  assert.match(h, /Research by made-up-researcher, 11 Dec 10:30<\/strong> <span class="small warn">Not from a known researcher<\/span>/);
  assert.match(h, /<a href="https:\/\/news.example.com\/a" rel="noopener noreferrer" target="_blank">A story<\/a>/); assert.ok(!/javascript:/.test(h));
  assert.match(h, /Waiting for the researcher\./); assert.match(h, /Answered once; the latest at /);
  assert.match(h, /Could not show 5 files:/);
  assert.deepEqual(EV.gatheringWarnings(v).filter((w) => /\/(added|research)\//.test(w)), [], 'R38 does not call them nested');
});

test('R39-0b: additions, findings and asks never reach the agent (crm.security A5, B5)', async () => {
  const v = CRM.readVault(since());
  const tools = makeReadTools({ v, crm: CRM, now: Date.parse('2026-12-11T12:00:00Z'), hide: (x) => x, cap: (x) => x });
  const args = { company: { name_or_id: 'acme' }, find_person: { name: 'ana' }, due: { days: 30 } };
  for (const t of tools) { const out = String(await t.run(args[t.name] || {})); for (const k of ['ADD-', 'FIND-', 'ASK-']) assert.ok(!out.includes(k + MARK), `${t.name}: ${k}`); }
  for (const page of CRM.VIEW_PAGES) { let t = ''; try { t = CRM.viewMarkdown(CRM.pageView(v, page, { now: Date.parse('2026-12-11T12:00:00Z') })); } catch {} assert.ok(!t.includes(MARK), page); }
});

// R39-2: the day page (wrap, people, companies, ideas), a person's section of the day's map, company debriefs
// (days/<date>/orgs/<slug>.md; crm.security R39-1-2: same regex, cap and test), other-file names capped (R39-1a-1).
const day2 = () => ({ ...base(),
  'days/2026-12-09/wrap.md': ['# Wrap', ...Array.from({ length: 20 }, (_, i) => `line ${i + 1}`), `WRAP-${MARK}`].join('\n'),
  'days/2026-12-09/ideas.md': `- an idea IDEA-${MARK}`,
  'days/2026-12-09/map.md': `# Map\n\n## ana-a\n\n- Name: Ana Example\n- Mappings: people/ana-a.json MAP-${MARK}\n- Other days: day 1\n\n## Someone else\n\n- Files: days/2026-12-09/people/bo-b/notes.md\n`,
  'days/2026-12-09/orgs/acme.md': `# Acme Example\n\nA made-up company. ORG-${MARK}`,
  'days/2026-12-09/orgs/new-co.md': '# New Co Example\n\nNot in the shared orgs.',
});

test('R39-2: readVault keeps the day texts and company debriefs, capped; nothing else at the day level', () => {
  const v = CRM.readVault({ ...day2(), 'days/2026-12-09/sessions.md': 'no', 'days/2026-12-09/orgs/x/deep.md': 'no', 'days/2026-12-09/ideas.md': 'x'.repeat(DB.NOTES_MAX + 1) });
  assert.ok(v.day_text['days/2026-12-09/wrap.md'].includes('WRAP-')); assert.ok(v.day_text['days/2026-12-09/orgs/acme.md'].includes('ORG-'));
  assert.equal(v.day_text['days/2026-12-09/ideas.md'], '\u0000too long');
  assert.equal(v.day_text['days/2026-12-09/sessions.md'], undefined); assert.equal(v.day_text['days/2026-12-09/orgs/x/deep.md'], undefined);
  assert.deepEqual(DB.dayTexts(v, '2026-12-09').ideas, { error: 'too long' });
});

test('R39-2: the person page shows their section of the day map, or says why not', async () => {
  const DBV = await import('../site/debriefs-view.mjs');
  const v = CRM.readVault(day2());
  assert.match(DB.mapSection(v, '2026-12-09', 'ana-a'), /^- Name: Ana Example/);
  assert.match(DB.mapSection(v, '2026-12-09', 'bo-b'), /people\/bo-b\//, 'a section naming the folder counts');
  assert.equal(DB.mapSection(v, '2026-12-09', 'zz-z'), '');
  const a = DBV.debriefPage(v, '2026-12-09', 'ana-a');
  assert.match(a, /<h2 id="map-h">From the day's map<\/h2>/); assert.ok(a.includes('MAP-' + MARK));
  assert.match(DBV.debriefPage(CRM.readVault({ ...day2(), 'days/2026-12-09/people/cy-c/record.json': rec('cy-c', '2026-12-09') }), '2026-12-09', 'cy-c'), /Not in the day's map yet\./);
  assert.match(DBV.debriefPage(v, '2026-12-08', 'ana-a'), /This day has no map\.md yet, so links are not shown\. The analyses are still here to read\./);
});

test('R39-2: the day page and company debriefs', async () => {
  const DBV = await import('../site/debriefs-view.mjs');
  const v = CRM.readVault(day2()), h = DBV.debriefListPage(v, '2026-12-09');
  assert.match(h, /<h1>Debriefs, Made-up Conference 2026, day 2 \(4\)<\/h1>/);
  assert.ok(h.indexOf('wrap-h') < h.indexOf('ppl-h') && h.indexOf('ppl-h') < h.indexOf('co-h') && h.indexOf('co-h') < h.indexOf('ideas-h'), 'ux order: wrap, people, companies, ideas');
  assert.match(h, /<summary>Read the whole wrap<\/summary>/); assert.ok(h.split('<details>')[0].indexOf('WRAP-') === -1, 'folded after 12 lines');
  assert.match(h, /<a href="#\/debrief\/2026-12-09\/company\/acme"><strong>Acme Example<\/strong><\/a> <span class="small muted">Company<\/span>/);
  assert.match(h, /<strong>New Co Example<\/strong>/, 'a company not in the shared orgs takes its heading');
  const c = DBV.debriefPage(v, '2026-12-09', 'acme', 'company');
  assert.match(c, /<h1>Debrief: Acme Example<\/h1>/); assert.match(c, /Company<\/span>/); assert.ok(!/Your memo|Contact:/.test(c));
  assert.match(c, /Company: <a href="#\/company\/acme">Acme Example<\/a>/); assert.match(c, /Lead: stage talking/);
  assert.match(DBV.debriefPage(v, '2026-12-09', 'acme'), /Not found/, 'a person address is not a company');
  assert.deepEqual(DB.debriefDays(CRM.readVault({ ...base(), 'days/2026-12-11/wrap.md': 'w' })), ['2026-12-08', '2026-12-09', '2026-12-11'], 'a day with only a wrap is listed');
  const long = 'x'.repeat(300) + '.md', o = DB.debrief(CRM.readVault({ ...base(), [`days/2026-12-09/people/ana-a/${long}`]: 'x' }), '2026-12-09', 'ana-a').other;
  assert.equal(o[0].name.length, 200, 'other-file names capped (R39-1a-1)');
});

test('R39-2: day texts and company debriefs never reach the agent', async () => {
  const v = CRM.readVault(day2());
  const tools = makeReadTools({ v, crm: CRM, now: Date.parse('2026-12-11T12:00:00Z'), hide: (x) => x, cap: (x) => x });
  const args = { company: { name_or_id: 'acme' }, find_person: { name: 'ana' }, due: { days: 30 } };
  for (const t of tools) { const out = String(await t.run(args[t.name] || {})); assert.ok(!out.includes(MARK), t.name); }
  for (const page of CRM.VIEW_PAGES) { let t = ''; try { t = CRM.viewMarkdown(CRM.pageView(v, page, { now: Date.parse('2026-12-11T12:00:00Z') })); } catch {} assert.ok(!t.includes(MARK), page); }
});

// R39-3: qa Q29 to Q32 (Site__Agent__QA f6b2dd4), the reader out of crm.mjs (cl-8.crm.conductor), ux gen 1's page D note,
// crm.security 0b-3 (the event Ask records and the two event pages in the leak test).
test('R39-3: qa Q29 to Q32', async () => {
  const DBV = await import('../site/debriefs-view.mjs');
  const f = { ...base(), 'days/2026-13-45/people/odd-o/record.json': rec('odd-o', '2026-13-45'), 'days/2026-02-30/people/odd-p/notes.md': 'x',
    'days/2026-12-09/people/ed-e/record.json': j({ schema: 'other/1' }), 'days/2026-12-09/people/em-e/record.json': rec('em-e', '2026-12-09'), 'days/2026-12-09/people/em-e/notes.md': '  \n' };
  const v = CRM.readVault(f);
  assert.deepEqual(DB.debriefDays(v), ['2026-12-08', '2026-12-09'], 'Q29: dates that are not real are not listed');
  assert.match(DBV.debriefListPage(v, 'garbage'), /Not found/); assert.match(DBV.debriefListPage(v, '2026-02-30'), /Not found/);
  assert.match(DBV.debriefPage(v, '2026-12-09', 'ed-e'), /could not be used \(its schema is other\/1, not bh.person\/1\)/, 'Q30');
  assert.match(DBV.debriefListPage(v, '2026-12-09'), /This file could not be used: its schema is other\/1, not bh.person\/1\./);
  const u = CRM.readVault({ ...base(), 'days/2026-12-11/people/zz-z/record.json': rec('zz-z', '2026-12-11') });
  const days = DBV.debriefDaysPage(u); assert.ok(/Fri 11 Dec<\/a>/.test(days) && !/Fri 11 Dec \(Fri 11 Dec\)/.test(days), 'Q31: the date once');
  assert.match(DBV.debriefPage(v, '2026-12-09', 'em-e'), /The debrief is empty\./, 'Q32'); assert.match(DBV.debriefListPage(v, '2026-12-09'), /The debrief is empty\./);
});

test('R39-3: crm.mjs holds no notes reader; it registers from debriefs.mjs; page D says once when its map has no person sections', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../model/crm.mjs', import.meta.url), 'utf8');
  assert.ok(!/NOTES_RE|notesText|day_text/.test(src), 'the reader lives in debriefs.mjs');
  assert.ok(CRM.VAULT_READERS.includes(DB.readNotes));
  const DBV = await import('../site/debriefs-view.mjs');
  const v = CRM.readVault({ ...base(), 'days/2026-12-09/map.md': '# Map\n\n## The day\n\n- people met: two\n' });
  assert.match(DBV.debriefListPage(v, '2026-12-09'), /This day's map has no section per person yet, so the links are not shown\./);
  assert.ok(!/no section per person/.test(DBV.debriefListPage(CRM.readVault({ ...base(), 'days/2026-12-09/map.md': '## ana-a\n- x' }), '2026-12-09')));
});

test('R39-3 (crm.security 0b-3): the event Ask records and the two event pages carry no debrief text', async () => {
  const EVV = await import('../site/events-view.mjs');
  const f = { ...base(), [`${P}added/20261211T091200Z.json`]: j({ schema: 'bh.addition/1', by: 'Dinis', at: '2026-12-11T09:12:00Z', text: `ADD-${MARK}` }) };
  const v = CRM.readVault(f);
  for (const g of EV.gatherings(v)) {
    assert.ok(!JSON.stringify(EVV.eventAskRecords(v, g.id)).includes(MARK));
    assert.ok(!EVV.eventPage(v, g.id).includes(MARK));
    for (const m of EV.gatheringPeople(v, g.id)) assert.ok(!EVV.eventPersonPage(v, g.id, m.slug).includes(MARK), m.slug);
  }
});

// crm.security R39-3-1 and R39-2-1 (notes on R39-3 and R39-2), made-up data only.
test('R39-3a: a vault reader never replaces a field readVault sets; the map section by heading comes first', () => {
  const bad = (files) => ({ people: ['replaced'], day_text_extra: 'kept' });
  CRM.VAULT_READERS.push(bad);
  try {
    const v = CRM.readVault(base());
    assert.ok(Array.isArray(v.people) && v.people.some((p) => p.id === 'ana-a'), 'people stays the core field');
    assert.equal(v.day_text_extra, 'kept');
    assert.deepEqual(v.reader_warnings, ["a vault reader's field people is already set: dropped"]);
  } finally { CRM.VAULT_READERS.splice(CRM.VAULT_READERS.indexOf(bad), 1); }
  assert.equal(CRM.readVault(base()).reader_warnings, undefined, 'no warnings when no reader clashes');
  const map = '# Map\n\n## Someone else\n\n- Files: days/2026-12-09/people/ana-a/notes.md\n- WRONG\n\n## ana-a\n\n- RIGHT\n';
  const v = CRM.readVault({ ...base(), 'days/2026-12-09/map.md': map });
  assert.match(DB.mapSection(v, '2026-12-09', 'ana-a'), /RIGHT/);
  const v2 = CRM.readVault({ ...base(), 'days/2026-12-09/map.md': '# Map\n\n## Someone else\n\n- Files: days/2026-12-09/people/ana-a/notes.md\n- FALLBACK\n' });
  assert.match(DB.mapSection(v2, '2026-12-09', 'ana-a'), /FALLBACK/);
});

// R39-0c1: ux W1, W2 (Site__Agent__UX 52aa111) and qa Q33, Q35, Q36 (Site__Agent__QA d33b605); made-up data only.
test('R39-0c1: header from the record\'s name as written; list row words; hidden characters in an ask; real times; sources said', async () => {
  const DBV = await import('../site/debriefs-view.mjs');
  const P = 'days/2026-12-09/people/ana-a/';
  const f = { ...base(),
    [P + 'record.json']: j({ schema: 'bh.person/1', id: 'person:ana-a', day: '2026-12-09', name: 'Ana van Example', added_at: '2026-12-09T10:00:00Z' }),
    'days/2026-12-09/people/cy-c/notes.md': 'x'.repeat(DB.NOTES_MAX + 1), 'days/2026-12-09/people/dee-d/notes.md': 'a\u0000b',
    [P + 'research/asks/20261211T120000Z.json']: j({ schema: 'bh.research-ask/1', by: 'O', created: '2026-12-11T12:00:00Z', what: 'Is ‮this right?' }),
    [P + 'added/20261211t091200z-00000000.json']: j({ schema: 'bh.addition/1', by: 'O', at: '2026-99-99T99:99Z', text: 'unreal time' }),
    [P + 'research/1.json']: j({ schema: 'bh.finding/1', claim: 'A made-up claim.', researcher: 'r', written_at: '2026-12-11T10:30:00Z',
      sources: [{ url: 'javascript:alert(1)', title: 'bad' }, ...Array.from({ length: 21 }, (_, i) => ({ url: `https://news.example.com/${i}`, title: `s${i}` }))] }),
  };
  const v = CRM.readVault(f);
  // W1: the record's name as written, never the slug.
  assert.match(DBV.debriefPage(v, '2026-12-09', 'ana-a'), /<h1>Debrief: Ana van Example/);
  // W2: the list row's words.
  const list = DBV.debriefListPage(v, '2026-12-09');
  assert.match(list, /Too long to show here\. Open the debrief to see why\./); assert.match(list, /Could not be read\. Open the debrief to see why\./);
  assert.doesNotMatch(list, /over 256 KB/);
  const h = DBV.debriefPage(v, '2026-12-09', 'ana-a'), d = DB.debrief(v, '2026-12-09', 'ana-a');
  // Q33: the ask's question gets the hidden-character note.
  assert.match(h.slice(h.indexOf('research-ask')), /This text has 1 character that does not show, on line 1\. Read it with care\./);
  // Q35: an unreal time is refused and said.
  assert.ok(d.since.bad.some((b) => b.path.endsWith('20261211t091200z-00000000.json') && b.why === 'its time is not an ISO time'));
  // Q36: sources left out are said.
  assert.match(h, /1 source not shown \(not a link this page opens\)\./); assert.match(h, /2 more sources not shown\./);
});

// R39-3c: qa Q37 and Q38 (Site__Agent__QA 192f228); made-up data only.
test('R39-3c: another person\'s map section that mentions this folder first is never shown as this person\'s (Q37)', () => {
  const map = '# Map\n\n## bo-b\n\n- Met through Ana (people/ana-a/) BO-TEXT\n\n## Someone not mapped\n\n- Files: days/2026-12-09/people/cy-c/notes.md CY-TEXT\n';
  const v = CRM.readVault({ ...base(), 'days/2026-12-09/people/cy-c/notes.md': 'Cy.', 'days/2026-12-09/map.md': map });
  assert.equal(DB.mapSection(v, '2026-12-09', 'ana-a'), '', 'bo-b\'s section is bo-b\'s');
  assert.match(DB.mapSection(v, '2026-12-09', 'bo-b'), /BO-TEXT/);
  assert.match(DB.mapSection(v, '2026-12-09', 'cy-c'), /CY-TEXT/, 'a heading naming no mapped person can still be the fallback');
  const v2 = CRM.readVault({ ...base(), 'days/2026-12-09/map.md': '# Map\n\n## Bo B (bo-b)\n\n- with people/ana-a/\n' });
  assert.equal(DB.mapSection(v2, '2026-12-09', 'ana-a'), '', 'a heading naming another mapped slug');
});
test('R39-3c: with debriefs.mjs loaded, a vault with a notes.md has day_text; app.js loads it by name (Q38)', async () => {
  const { readFileSync } = await import('node:fs');
  assert.ok(CRM.readVault(base()).day_text['days/2026-12-09/people/ana-a/notes.md'].includes(MARK));
  assert.match(readFileSync(new URL('../site/app.js', import.meta.url), 'utf8'), /^import '\.\/debriefs\.mjs';/m);
});
