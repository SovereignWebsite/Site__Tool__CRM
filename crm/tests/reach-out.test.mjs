// F9: one reach-out decision per lead (crm/site/reach-out.mjs). Made-up companies and people only.
// By cl-2.crm.dev@dinis gen 2, 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';
import * as RO from '../site/reach-out.mjs';

const j = (x) => JSON.stringify(x), AT = '2026-12-10T09:00:00Z', NOW = Date.parse('2026-12-16T12:00:00Z');
const org = (id, name) => ({ [`orgs/${id}.json`]: j({ schema: 'crm.org/1', id, name, kind: 'customer' }) });
const lead = (o, x) => ({ [`crm/leads/${o}.json`]: j({ schema: 'crm.lead/1', org: o, stage: 'new', owner: 'Owner A', updated_at: AT, ...x }) });
const person = (id, o, name) => ({ [`people/${id}.json`]: j({ schema: 'crm.person/1', id, org: o, name, emails: [`${id}@example.com`] }) });
const files = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'crm/stages.json': j({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'New' }, { id: 'talking', name: 'Talking' }, { id: 'won', name: 'Won' }, { id: 'parked', name: 'Parked' }] }),
  ...org('o1', 'Alpha (made up)'), ...lead('o1', { next_step: 'Owner A to decide whether to reach out', next_step_due: '2026-12-11' }), ...person('p1', 'o1', 'Ana Example'),
  ...org('o2', 'Beta (made up)'), ...lead('o2', { stage: 'talking', next_step: 'Send the deck', next_step_due: '2026-12-12' }),
  'crm/actions/a1.json': j({ schema: 'crm.action/1', id: 'a1', org: 'o2', kind: 'email', direction: 'out', at: '2026-12-09', by: 'Owner A', summary: 'first note' }),
  ...org('o3', 'Gamma (made up)'), ...lead('o3', { next_step_due: '2026-12-30' }),
  ...org('o4', 'Delta (made up)'), ...lead('o4', { stage: 'parked' }),
  ...org('o5', 'Epsilon (made up)'), ...lead('o5', { stage: 'talking' }),
  'crm/actions/a5.json': j({ schema: 'crm.action/1', id: 'a5', org: 'o5', kind: 'email', direction: 'out', at: '2026-12-09', by: 'Owner A', summary: 'sent' }),
  ...org('o6', 'Zeta (made up)'), ...lead('o6', {}),
});
const vault = () => crm.readVault(files());
const queue = (v = vault()) => RO.reachOutQueue(v, crm.leadBoard(v, NOW), NOW);

test('the queue: open leads not reached out to yet, whose date has come or who have none; the oldest date first', () => {
  const q = queue();
  assert.deepEqual(q.map((r) => r.org), ['o1', 'o6']);
  assert.ok(q.every((r) => r.undecided));
  assert.equal(q[0].person.id, 'p1');
  assert.equal(q[1].person, null);
});

test('left out: a later date not yet come (o3), parked (o4), reached (o5), reached and overdue: a follow-up (o2)', () => {
  const orgs = queue().map((r) => r.org);
  for (const o of ['o2', 'o3', 'o4', 'o5']) assert.ok(!orgs.includes(o), o);
});

test('Later writes the lead with the new date, keeps its step and owner, and takes it off the list', () => {
  const v = vault(), r = queue(v).find((x) => x.org === 'o1');
  const [f] = RO.laterFiles(v, r, { date: '2026-12-23', by: 'Owner A', at: '2026-12-16T12:00:00Z', now: NOW });
  assert.equal(f.path, 'crm/leads/o1.json');
  assert.equal(f.record.next_step_due, '2026-12-23');
  assert.equal(f.record.next_step, 'Owner A to decide whether to reach out');
  assert.equal(f.record.stage, 'new');
  assert.equal(f.record.owner, 'Owner A');
  const v2 = crm.readVault({ ...files(), [f.path]: f.text });
  assert.ok(!queue(v2).some((x) => x.org === 'o1'));
});

test('Later: a step is given when there was none; a past or missing day is refused', () => {
  const v = vault(), r = queue(v).find((x) => x.org === 'o6');
  assert.equal(RO.laterFiles(v, r, { date: '2026-12-20', by: 'Owner A', at: AT, now: NOW })[0].record.next_step, RO.ASK_STEP);
  assert.throws(() => RO.laterFiles(v, r, { date: '2026-12-16', by: 'Owner A', at: AT, now: NOW }), /after today/);
  assert.throws(() => RO.laterFiles(v, r, { date: '', by: 'Owner A', at: AT, now: NOW }), /Pick the day/);
});

test('Not now parks the lead and clears its date; it leaves the list', () => {
  const v = vault(), r = queue(v).find((x) => x.org === 'o1');
  const [f] = RO.notNowFiles(v, r, { by: 'Owner A', at: AT });
  assert.equal(f.record.stage, 'parked');
  assert.equal(f.record.next_step_due, undefined);
  const v2 = crm.readVault({ ...files(), [f.path]: f.text });
  assert.ok(!queue(v2).some((x) => x.org === 'o1'));
  assert.ok(!crm.leadBoard(v2, NOW).find((x) => x.org === 'o1').overdue);
});

test('Not now is refused where the vault has no Parked stage', () => {
  const fs = files(); fs['crm/stages.json'] = j({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'New' }, { id: 'talking', name: 'Talking' }] });
  const v = crm.readVault(fs), r = queue(v)[0];
  assert.throws(() => RO.notNowFiles(v, r, { by: 'Owner A', at: AT }), /no Parked stage/);
});

test('the strip: count, consequences said before the choice, three choices per lead, the first five unless all', () => {
  const q = queue(), html = RO.strip(q, { canEdit: true, now: NOW });
  assert.match(html, /Decide who to reach out to <span class="count">2<\/span>/);
  assert.match(html, /2 leads not reached out to yet, 1 past its date/);
  assert.match(html, /Not decided yet<\/span> <span class="small warn">was due 2026-12-11/);
  assert.ok(html.includes('makes a draft only, and you send it from Gmail'));
  assert.ok(html.includes('stays under Parked'));
  assert.match(html, /href="#\/person\/p1\?write=1">Reach out now</);
  assert.match(html, /Add a person to reach out/);
  assert.equal((html.match(/data-ronot=/g) || []).length, 2);
  assert.equal((html.match(/class="ro-later-form/g) || []).length, 2);
  assert.match(html, /type="date" name="day" value="2026-12-23" min="2026-12-17"/);
  const many = Array.from({ length: 8 }, (_, i) => ({ ...q[0], org: `x${i}`, name: `X${i}` }));
  const short = RO.strip(many, { canEdit: true, now: NOW });
  assert.equal((short.match(/class="ro-row"/g) || []).length, 5);
  assert.match(short, /All 8 to decide/);
  assert.equal((RO.strip(many, { canEdit: true, all: true, now: NOW }).match(/class="ro-row"/g) || []).length, 8);
});

test('the strip: read only shows no buttons; nothing to decide shows nothing; names are escaped', () => {
  const q = queue(), ro = RO.strip(q, { canEdit: false, now: NOW });
  assert.ok(!ro.includes('Reach out now') && !ro.includes('data-ronot'));
  assert.equal(RO.strip([], { canEdit: true }), '');
  const x = RO.strip([{ ...q[0], name: '<b>x</b>' }], { canEdit: true, now: NOW });
  assert.ok(x.includes('&lt;b&gt;x&lt;/b&gt;') && !x.includes('<b>x</b>'));
});
