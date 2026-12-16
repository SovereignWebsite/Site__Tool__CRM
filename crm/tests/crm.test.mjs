// Tests for the CRM's model and generator, on a small made-up twin (reserved example domains only).
// By crm.dev.a@AgentiCCells.dinis, 2026-11-23. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readVault, checkCrm, followUps, leadBoard, draftState, company, contacts, basisFile, DAY } from '../model/crm.mjs';
import { crmFiles } from '../model/generate.mjs';

const NOW = Date.UTC(2026, 10, 23, 12);
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const ME = 'demo.user@mailbox.example.org';

function twin() {
  const f = {
    'manifest.json': { schema: 'demo.twin/1', synthetic: true, seed: 7, generated_at: iso(NOW) },
    'mail/mailbox.json': { schema: 'twin.mailbox/1', address: ME },
    'orgs/o01.json': { id: 'o01', name: 'Example Analytics (demo)', domain: 'analytics.example.com', kind: 'investor', synthetic: true },
    'orgs/o02.json': { id: 'o02', name: 'Example Insurance (demo)', domain: 'insurance.example.com', kind: 'customer', synthetic: true },
    'orgs/o03.json': { id: 'o03', name: 'Example Quiet (demo)', domain: 'quiet.example.net', kind: 'prospect', synthetic: true },
    'people/p01.json': { id: 'p01', name: 'Ana Costa', emails: ['ana.costa@analytics.example.com'], org: 'o01' },
    'people/p02.json': { id: 'p02', name: 'Bruno Ito', emails: ['bruno.ito@insurance.example.com'], org: 'o02' },
    'drafts/p01.json': { person: 'p01', org: 'o01', status: 'draft', to: ['ana.costa@analytics.example.com'] },
    'drafts/p02.json': { person: 'p02', status: 'sent', to: ['bruno.ito@insurance.example.com'] },
  };
  const msg = (id, thread, direction, at, other) => {
    f[`mail/raw/messages/2026/11/${id}.json`] = { schema: 'twin.message/1', id, thread, direction, date: iso(at), from: { address: direction === 'outbound' ? ME : other }, to: [{ address: direction === 'outbound' ? other : ME }] };
  };
  // t-001: we wrote 8 days ago, no answer -> follow-up. t-002: we wrote 3 days ago -> not yet.
  // t-003: we wrote, they answered -> not a follow-up. t-004: no person, matched by domain.
  msg('m1', 't-001', 'outbound', NOW - 8 * DAY, 'ana.costa@analytics.example.com');
  msg('m2', 't-002', 'outbound', NOW - 3 * DAY, 'bruno.ito@insurance.example.com');
  msg('m3', 't-003', 'outbound', NOW - 20 * DAY, 'bruno.ito@insurance.example.com');
  msg('m4', 't-003', 'inbound', NOW - 18 * DAY, 'bruno.ito@insurance.example.com');
  msg('m5', 't-004', 'inbound', NOW - 1 * DAY, 'someone@quiet.example.net');
  f['mail/threads/t-001.json'] = { id: 't-001', subject: 'A', messages: ['m1'], participants: [ME, 'ana.costa@analytics.example.com'], person: 'p01' };
  f['mail/threads/t-002.json'] = { id: 't-002', subject: 'B', messages: ['m2'], participants: [ME, 'bruno.ito@insurance.example.com'], person: 'p02' };
  f['mail/threads/t-003.json'] = { id: 't-003', subject: 'C', messages: ['m3', 'm4'], participants: [ME, 'bruno.ito@insurance.example.com'], person: 'p02' };
  f['mail/threads/t-004.json'] = { id: 't-004', subject: 'D', messages: ['m5'], participants: [ME, 'someone@quiet.example.net'] };
  return f;
}
const withCrm = (f) => {
  const v = readVault(f);
  return { ...f, ...crmFiles({ seed: v.manifest.seed, generatedAt: v.manifest.generated_at, orgs: v.orgs, people: v.people, threads: v.threads }) };
};

// A made-up basis for emailing a demo person, so a test can write them a draft (no recorded basis, no draft).
const withBasis = (files, pid) => { const v = readVault(files); const [b] = basisFile(v, { person: pid, text: 'Asked us to write (made up, test data)', by: 'Owner A', at: '2026-11-24T15:00:00Z' }); return { ...files, [b.path]: b.text }; };

test('generator writes only crm/, passes its checks and is deterministic', () => {
  const f = twin(), v = readVault(f);
  const a = crmFiles({ seed: 7, generatedAt: iso(NOW), orgs: v.orgs, people: v.people, threads: v.threads });
  const b = crmFiles({ seed: 7, generatedAt: iso(NOW), orgs: v.orgs, people: v.people, threads: v.threads });
  assert.deepEqual(a, b);
  assert.ok(Object.keys(a).every((p) => p.startsWith('crm/')));
  assert.ok(Object.values(a).every((o) => o.synthetic === true));
  assert.equal(Object.keys(a).filter((p) => p.startsWith('crm/leads/')).length, 3);
  assert.deepEqual(checkCrm(readVault({ ...f, ...a })), []);
});

test('checks catch bad references', () => {
  const f = withCrm(twin());
  f['crm/leads/o09.json'] = { schema: 'crm.lead/1', org: 'o09', stage: 'nope', owner: '' };
  f['crm/links/t-999.json'] = { schema: 'crm.link/1', thread: 't-999', org: 'o01', person: 'p02' };
  const e = checkCrm(readVault(f)).join('\n');
  for (const want of ['lead o09: no such org', 'unknown stage nope', 'lead o09: no owner', 'link t-999: no such thread', 'person p02 is not at o01']) assert.match(e, new RegExp(want));
});

test('follow-ups: our last message, no reply in 5 days or more', () => {
  const f = followUps(readVault(twin()), NOW);
  assert.deepEqual(f.map((x) => [x.thread, x.days, x.org]), [['t-001', 8, 'o01']]);
  assert.deepEqual(followUps(readVault(twin()), NOW, 2).map((x) => x.thread), ['t-001', 't-002']);
});

test('lead board: one row per company with derived draft state, last contact and waiting', () => {
  const rows = leadBoard(readVault(withCrm(twin())), NOW);
  assert.equal(rows.length, 3);
  const by = Object.fromEntries(rows.map((r) => [r.org, r]));
  assert.equal(by.o01.draft.state, 'draft');
  assert.equal(by.o02.draft.state, 'sent');
  assert.equal(by.o03.draft.state, 'none');
  assert.deepEqual(by.o01.waiting, { count: 1, days: 8, thread: 't-001' });
  assert.equal(by.o02.waiting, null);
  assert.equal(by.o02.last_contact.thread, 't-002');
  assert.equal(by.o03.last_contact.thread, 't-004', 'matched by domain');
  assert.ok(rows.every((r) => r.owner && r.stage && r.next_step));
});

test('a board without crm/ still works: every company is New with no owner', () => {
  const rows = leadBoard(readVault(twin()), NOW);
  assert.ok(rows.every((r) => r.stage === 'new' && r.owner === null));
});

test('company page and contacts', () => {
  const v = readVault(withCrm(twin()));
  const c = company(v, 'o02', NOW);
  assert.deepEqual(c.threads.map((t) => t.id), ['t-002', 't-003']);
  assert.equal(c.contacts.length, 1);
  assert.equal(c.drafts.length, 1);
  assert.equal(company(v, 'nope', NOW), null);
  const list = contacts(v);
  assert.deepEqual(list.map((p) => [p.id, p.threads]), [['p01', 1], ['p02', 2]]);
  assert.equal(draftState(v, 'o03').count, 0);
});

test('the site build holds the model, the pinned vault library and pki.js, unedited', async () => {
  const { readFileSync, existsSync, mkdtempSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const { buildSite } = await import('../scripts/build-site.mjs');
  const out = buildSite(mkdtempSync(join(tmpdir(), 'crm-site-')));
  const u = (p) => new URL(p, import.meta.url);
  assert.equal(readFileSync(join(out, 'crm.mjs'), 'utf8'), readFileSync(u('../model/crm.mjs'), 'utf8'));
  for (const f of JSON.parse(readFileSync(u('../vendor/sg-vault/VENDOR.json'), 'utf8')).files) assert.ok(existsSync(join(out, 'vendor/sg-vault', f.path)), f.path);
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(csp, /connect-src 'self' https:\/\/dev\.send\.sgraph\.ai;/);
  assert.doesNotMatch(csp, /unsafe|\*/);
  for (const m of html.matchAll(/src="([^"]+)"/g)) assert.ok(existsSync(join(out, m[1])), 'missing ' + m[1]);
});

test('the demo bundle is synthetic, on reserved domains only, and passes the checks', async () => {
  const { readFileSync } = await import('node:fs');
  const b = JSON.parse(readFileSync(new URL('../site/demo/twin.json', import.meta.url), 'utf8'));
  assert.equal(b.synthetic, true);
  const v = readVault(b.files);
  assert.equal(v.manifest.synthetic, true);
  assert.deepEqual(checkCrm(v), []);
  const domains = new Set(JSON.stringify(b.files).match(/@[a-z0-9.-]+\.[a-z]+/gi).map((d) => d.slice(1).toLowerCase()));
  for (const d of domains) assert.match(d, /(^|\.)example\.(com|org|net)$/, `non-reserved domain ${d}`);
});

test('vault merge: the twin first, the CRM vault adds crm/ on top and keeps its manifest apart', async () => {
  const { merge } = await import('../site/vault.js');
  const twin = { 'manifest.json': '{"schema":"demo.twin/1"}', 'orgs/o01.json': '{}', 'README.md': 'twin' };
  const crm = { 'manifest.json': '{"schema":"crm.demo/1","twin":{"vault":"abcd1234"}}', 'README.md': 'crm', 'crm/leads/o01.json': '{}' };
  const m = merge(crm, twin);
  assert.equal(m.files['manifest.json'], twin['manifest.json']);
  assert.equal(m.files['README.md'], 'twin');
  assert.ok(m.files['crm/leads/o01.json'] && m.files['orgs/o01.json']);
  assert.equal(m.crmManifest.twin.vault, 'abcd1234');
  assert.equal(merge(crm).files, crm);
});

test('hand-made links: unlinked threads, the exact file, and refusals', async () => {
  const { unlinkedThreads, linkFile } = await import('../model/crm.mjs');
  const v = readVault(twin());
  assert.deepEqual(unlinkedThreads(v).map((t) => [t.id, t.org]), [['t-004', 'o03'], ['t-002', 'o02'], ['t-001', 'o01'], ['t-003', 'o02']]);
  const f = linkFile(v, { thread: 't-004', org: 'o03', by: 'Owner A', at: '2026-11-23T15:30:00Z' });
  assert.equal(f.path, 'crm/links/t-004.json');
  assert.deepEqual(JSON.parse(f.text), { schema: 'crm.link/1', thread: 't-004', org: 'o03', linked_by: 'Owner A', linked_at: '2026-11-23T15:30:00Z' });
  assert.throws(() => linkFile(v, { thread: 't-999', org: 'o01', by: 'x', at: '2026-11-23T15:30:00Z' }), /no such thread/);
  assert.throws(() => linkFile(v, { thread: 't-001', org: 'o01', person: 'p02', by: 'x', at: '2026-11-23T15:30:00Z' }), /not at o01/);
  assert.throws(() => linkFile(v, { thread: 't-001', org: 'o01', by: '', at: '2026-11-23T15:30:00Z' }), /who made it/);
  const linked = readVault({ ...twin(), [f.path]: f.text });
  assert.ok(!unlinkedThreads(linked).some((t) => t.id === 't-004'));
});

test('writes go only to a writable vault marked as a CRM vault, never the twin', async () => {
  const { whyNotWritable } = await import('../site/vault.js');
  const w = { writable: true }, r = { writable: false };
  assert.equal(whyNotWritable(w, { schema: 'crm.demo/1' }), null);
  assert.equal(whyNotWritable(w, { schema: 'crm.vault/1' }), null);
  assert.match(whyNotWritable(r, { schema: 'crm.vault/1' }), /read key/);
  assert.match(whyNotWritable(w, { schema: 'demo.twin/1' }), /not mark it as a CRM vault/);
  assert.match(whyNotWritable(w, null), /not mark it/);
  assert.match(whyNotWritable(w, { schema: 'crm.vault/1' }, { isTwin: true }), /mail twin/);
  assert.match(whyNotWritable(null, null), /no CRM vault/);
});

test('adding companies and people: the exact files, and refusals', async () => {
  const { companyFiles, personFile, newVaultFiles, newId } = await import('../model/crm.mjs');
  const v = readVault(twin());
  const at = '2026-11-23T23:40:00Z';
  const [org, lead] = companyFiles(v, { id: 'o-0a0b0c0d', name: 'Example Newco (demo)', domain: 'Newco.Example.com', kind: 'prospect', owner: 'Owner A', at, next_step: 'Say hello' });
  assert.equal(org.path, 'orgs/o-0a0b0c0d.json'); // new companies are a flat file; a folder only when they hold more (Dinis, 1 Dec 2026, about 15:55 UTC)
  assert.deepEqual(org.record, { schema: 'crm.org/1', id: 'o-0a0b0c0d', name: 'Example Newco (demo)', domain: 'newco.example.com', kind: 'prospect', added_by: 'Owner A', added_at: at });
  assert.deepEqual(lead.record, { schema: 'crm.lead/1', org: 'o-0a0b0c0d', stage: 'new', owner: 'Owner A', next_step: 'Say hello', updated_at: at });
  assert.throws(() => companyFiles(v, { id: 'x', name: '', owner: 'a', at }), /needs a name/);
  assert.throws(() => companyFiles(v, { id: 'x', name: 'Other', domain: 'analytics.example.com', owner: 'a', at }), /already here/);
  assert.throws(() => companyFiles(v, { id: 'x', name: 'Example Analytics (demo)', owner: 'a', at }), /already here/);
  assert.throws(() => companyFiles(v, { id: 'x', name: 'Other', domain: 'not a domain', owner: 'a', at }), /not a domain/);
  const v2 = readVault({ ...twin(), [org.path]: org.text, [lead.path]: lead.text });
  assert.deepEqual(checkCrm(v2), []);
  const [p] = personFile(v2, { id: 'p-01020304', name: 'Ana Example', email: 'Ana@Newco.Example.com', role: 'CTO', org: 'o-0a0b0c0d', by: 'Owner A', at });
  assert.deepEqual(p.record, { schema: 'crm.person/1', id: 'p-01020304', name: 'Ana Example', first: 'Ana', emails: ['ana@newco.example.com'], org: 'o-0a0b0c0d', role: 'CTO', added_by: 'Owner A', added_at: at });
  assert.throws(() => personFile(v2, { id: 'x', name: 'A', email: 'nope', org: 'o-0a0b0c0d', at }), /not an email/);
  // Met at a summit with a name, a company and a profile link but no email (org-task0088, 2 Dec 2026).
  const [q] = personFile(v2, { id: 'p-05060708', name: 'Bea Example', email: '', link: 'https://profiles.example.com/bea', org: 'o-0a0b0c0d', met: 'Example summit', by: 'Owner A', at });
  assert.deepEqual(q.record.emails, []);
  assert.equal(q.record.link, 'https://profiles.example.com/bea');
  assert.deepEqual(checkCrm(readVault({ ...twin(), [org.path]: org.text, [lead.path]: lead.text, [q.path]: q.text })), []);
  assert.throws(() => personFile(v2, { id: 'x', name: 'A', link: 'http://profiles.example.com/a', org: 'o-0a0b0c0d', at }), /not an https address/);
  assert.throws(() => personFile(v2, { id: 'x', name: 'A', link: 'javascript:alert(1)', org: 'o-0a0b0c0d', at }), /not an https address/);
  assert.throws(() => personFile(readVault({ ...twin(), [org.path]: org.text, [q.path]: q.text }), { id: 'x', name: 'B', link: 'https://profiles.example.com/bea', org: 'o-0a0b0c0d', at }), /already someone's link/);
  assert.throws(() => personFile(v2, { id: 'x', name: 'A', email: 'ana.costa@analytics.example.com', org: 'o01', at }), /already here/);
  assert.throws(() => personFile(v2, { id: 'x', name: 'A', email: 'a@b.example.com', org: 'o99', at }), /no such company/);
  const board = leadBoard(readVault({ ...twin(), [org.path]: org.text, [lead.path]: lead.text, [p.path]: p.text }), NOW);
  assert.equal(board.find((r) => r.org === 'o-0a0b0c0d').people, 1);
  const nv = newVaultFiles({ owner: 'Owner A', at });
  assert.deepEqual(nv.map((f) => f.path), ['manifest.json', 'crm/stages.json']);
  assert.equal(JSON.parse(nv[0].text).schema, 'crm.vault/1');
  assert.match(newId('o', () => new Uint8Array([1, 2, 3, 255])), /^o-010203ff$/);
});

test('actions: logged by hand, counted as contact, and followed up after 5 days', async () => {
  const { actionFile, leadEditFile, timeline } = await import('../model/crm.mjs');
  const v = readVault(withCrm(twin()));
  const at = '2026-11-24T10:00:00Z';
  const [a] = actionFile(v, { id: 'a-1', org: 'o03', kind: 'linkedin', direction: 'out', at: '2026-11-17', by: 'Owner B', summary: 'Sent a note after the summit', logged_at: at });
  assert.deepEqual(a.record, { schema: 'crm.action/1', id: 'a-1', org: 'o03', kind: 'linkedin', direction: 'out', at: '2026-11-17', by: 'Owner B', summary: 'Sent a note after the summit', logged_at: at });
  assert.throws(() => actionFile(v, { id: 'x', org: 'o03', kind: 'fax', direction: 'out', at: '2026-11-17', by: 'B', summary: 's', logged_at: at }), /unknown kind/);
  assert.throws(() => actionFile(v, { id: 'x', org: 'o03', kind: 'call', direction: 'out', at: '17/11', by: 'B', summary: 's', logged_at: at }), /yyyy-mm-dd/);
  assert.throws(() => actionFile(v, { id: 'x', org: 'o03', kind: 'call', direction: 'out', at: '2026-11-17', by: '', summary: 's', logged_at: at }), /your name/);
  assert.throws(() => actionFile(v, { id: 'x', org: 'o01', person: 'p02', kind: 'call', direction: 'out', at: '2026-11-17', by: 'B', summary: 's', logged_at: at }), /not at this company/);
  const v2 = readVault({ ...withCrm(twin()), [a.path]: a.text });
  assert.deepEqual(checkCrm(v2), []);
  // o03's only mail was inbound 1 day before NOW (Nov 22); a LinkedIn note on Nov 17 is older, so last contact stays the mail
  assert.equal(leadBoard(v2, NOW).find((r) => r.org === 'o03').last_contact.thread, 't-004');
  // a newer outbound action, 6 days before NOW: now last contact, and a follow-up
  const [b] = actionFile(v2, { id: 'a-2', org: 'o03', kind: 'email', direction: 'out', at: '2026-11-23T11:00:00Z', by: 'Owner B', summary: 'Nudge', logged_at: at });
  const v3 = readVault({ ...withCrm(twin()), [a.path]: a.text, [b.path]: b.text });
  const row = leadBoard(v3, NOW + 6 * DAY).find((r) => r.org === 'o03');
  assert.equal(row.last_contact.action, 'a-2');
  assert.ok(followUps(v3, NOW + 6 * DAY).some((f) => f.action === 'a-2' && f.days === 6));
  assert.deepEqual(timeline(v3, 'o03').map((e) => e.id), ['a-2', 't-004', 'a-1']);
  // they answer: no longer waiting
  const [c] = actionFile(v3, { id: 'a-3', org: 'o03', kind: 'email', direction: 'in', at: '2026-11-25', by: 'Owner B', summary: 'They replied', logged_at: at });
  const v4 = readVault({ ...withCrm(twin()), [a.path]: a.text, [b.path]: b.text, [c.path]: c.text });
  assert.ok(!followUps(v4, NOW + 9 * DAY).some((f) => f.org === 'o03' && f.action));
  // editing a lead keeps the other fields and clears the next step when left empty
  const [l] = leadEditFile(v4, 'o03', { stage: 'talking', owner: 'Owner C', next_step: '', next_step_due: '', at });
  assert.equal(l.path, 'crm/leads/o03.json');
  assert.equal(l.record.stage, 'talking'); assert.equal(l.record.owner, 'Owner C'); assert.ok(!('next_step' in l.record));
  assert.throws(() => leadEditFile(v4, 'o03', { stage: 'nope', owner: 'a', at }), /unknown stage/);
});

test('import: a CSV the team fills in becomes the CRM files, shown before writing; nothing is guessed', async () => {
  const { importFiles, parseCsv } = await import('../model/crm.mjs');
  const { readFileSync } = await import('node:fs');
  assert.deepEqual(parseCsv('a,"b, c","say ""hi"""\r\n1,"two\nlines",3\n\n'), [['a', 'b, c', 'say "hi"'], ['1', 'two\nlines', '3']]);
  const v = readVault(withCrm(twin()));
  let i = 0; const mk = (p) => `${p}-${String(++i).padStart(4, '0')}`;
  const csv = readFileSync(new URL('../site/template.csv', import.meta.url), 'utf8');
  const { files, report } = importFiles(v, csv, { by: 'Owner A', at: '2026-11-24T12:00:00Z', newId: mk });
  assert.deepEqual({ ...report, skipped: report.skipped.length }, { orgs: 2, people: 2, leads: 2, actions: 1, skipped: 0, unknown_columns: [] });
  const after = readVault({ ...withCrm(twin()), ...Object.fromEntries(files.map((f) => [f.path, f.text])) });
  assert.deepEqual(checkCrm(after), []);
  const harbour = after.orgs.find((o) => o.domain === 'harbour.example.com');
  assert.equal(after.people.filter((p) => p.org === harbour.id).length, 2, 'two people at one company: one company record');
  const lead = after.leads.find((l) => l.org === harbour.id);
  assert.deepEqual([lead.stage, lead.owner, lead.next_step, lead.next_step_due], ['contacted', 'Owner A', 'Send the deck', '2026-11-28']);
  assert.equal(after.actions[0].kind, 'linkedin');
  // existing company matched by domain, existing email not duplicated, bad rows reported, not guessed
  const again = importFiles(after, 'company,domain,person,email,last_contact_date\nAnything,harbour.example.com,Ana,ana@harbour.example.com,\n,x.example.com,,,\nNew Co,new.example.com,Someone,,\nBad Date Co,bad.example.com,,,24/11\n', { by: 'Owner A', at: '2026-11-24T12:00:00Z', newId: mk });
  // New Co's row names a person with no email, so the whole row is refused (29 Nov 2026); only Bad Date Co is added.
  assert.equal(again.report.orgs, 1); assert.equal(again.report.people, 0);
  assert.deepEqual(again.report.skipped.map((s) => s.split(':')[0]), ['line 3', 'line 4', 'line 5']);
  assert.throws(() => importFiles(v, 'name,email\nA,a@b.example.com', { by: 'x', at: '2026-11-24T12:00:00Z' }), /"company" column/);
  assert.throws(() => importFiles(v, csv, { by: '', at: '2026-11-24T12:00:00Z' }), /your name/);
});

test('The Day: overdue first, then follow-ups, then drafts; one card per company; counts by stage', async () => {
  const { theDay, draftState } = await import('../model/crm.mjs');
  const f = withCrm(twin());
  f['crm/leads/o02.json'] = JSON.stringify({ schema: 'crm.lead/1', org: 'o02', stage: 'talking', owner: 'Owner A', next_step: 'Call', next_step_due: '2026-11-20' });
  const v = readVault(f);
  const d = theDay(v, NOW);
  assert.equal(d.cards[0].org, 'o02'); assert.equal(d.cards[0].why, 'overdue');
  assert.ok(d.cards.some((c) => c.org === 'o01' && c.why === 'follow-up'));
  assert.equal(new Set(d.cards.map((c) => c.org)).size, d.cards.length);
  assert.equal(d.stages.reduce((n, s) => n + s.count, 0), d.total);
  // a waiting draft wins over a sent one
  const v2 = readVault({ ...f, 'drafts/p99.json': JSON.stringify({ person: 'p99', org: 'o02', status: 'draft' }) });
  assert.equal(draftState(v2, 'o02').state, 'draft');
});

test('follow-ups: a reply logged later clears a waiting thread; our own new contact restarts the clock', async () => {
  const { actionFile } = await import('../model/crm.mjs');
  const base = withCrm(twin()), v = readVault(base), at = '2026-11-23T12:00:00Z';
  assert.ok(followUps(v, NOW).some((f) => f.thread === 't-001'));            // waiting 8 days
  const [reply] = actionFile(v, { id: 'a-r', org: 'o01', kind: 'call', direction: 'in', at: '2026-11-23', by: 'Owner A', summary: 'They called back', logged_at: at });
  const v2 = readVault({ ...base, [reply.path]: reply.text });
  assert.ok(!followUps(v2, NOW).some((f) => f.org === 'o01'), 'a logged reply clears it');
  assert.equal(leadBoard(v2, NOW).find((r) => r.org === 'o01').waiting, null);
  const [nudge] = actionFile(v, { id: 'a-n', org: 'o01', kind: 'email', direction: 'out', at: '2026-11-23', by: 'Owner A', summary: 'Nudge', logged_at: at });
  const v3 = readVault({ ...base, [nudge.path]: nudge.text });
  assert.ok(!followUps(v3, NOW).some((f) => f.org === 'o01'), 'our new contact restarts the clock');
  assert.ok(followUps(v3, NOW + 6 * DAY).some((f) => f.org === 'o01' && f.action === 'a-n'), 'and it comes back after 5 days');
});

test('verified keys: a signed crm.key/1 record checks; a changed one, a reused key or your own key do not', async () => {
  const { keyRecord, keyFile, personKey } = await import('../model/crm.mjs');
  const K = await import('../vendor/pki/v0.2.28/keys.js');
  const { keyCode } = await import('../vendor/pki/v0.2.28/message.js');
  const mk = async (label) => { const enc = await crypto.subtle.generateKey(K.RSA_GEN, true, ['encrypt', 'decrypt']), sig = await crypto.subtle.generateKey(K.EC, false, ['sign', 'verify']);
    const b = await K.bundleOf(new Uint8Array(await crypto.subtle.exportKey('spki', enc.publicKey)), new Uint8Array(await crypto.subtle.exportKey('spki', sig.publicKey)), label); return { b, sign: sig.privateKey }; };
  const them = await mk('Test Contact'), me = await mk('Test Verifier');
  const base = withCrm(twin()), v = readVault(base), pid = v.people[0].id, at = '2026-11-24T15:00:00Z';
  const rec = keyRecord(v, { person: pid, code: keyCode(them.b).code, fp: them.b.signing_fingerprint, enc_fp: them.b.fingerprint, label: 'Test Contact', how: 'qr', verified_by: 'Owner A', verified_at: at, verifier: keyCode(me.b).code, verifier_fp: me.b.signing_fingerprint });
  const signed = { ...rec, sig: K.b64(new Uint8Array(await crypto.subtle.sign(K.ECDSA, me.sign, K.canonicalBytes(rec)))) };
  assert.ok(await K.verifyStatement(signed, me.b.sign), 'the signature checks');
  assert.ok(!(await K.verifyStatement({ ...signed, fp: me.b.signing_fingerprint }, me.b.sign)), 'a changed record does not');
  const f = keyFile(signed), v2 = readVault({ ...base, [f.path]: f.text });
  assert.equal(f.path, `crm/keys/${pid}.json`); assert.deepEqual(checkCrm(v2), []); assert.equal(personKey(v2, pid).fp, them.b.signing_fingerprint);
  assert.equal(contacts(v2).find((p) => p.id === pid).key_fp, them.b.signing_fingerprint);
  assert.throws(() => keyRecord(v2, { ...rec, person: v.people[1].id }), /already/);
  assert.throws(() => keyRecord(v, { ...rec, fp: me.b.signing_fingerprint }), /your own key/);
  assert.throws(() => keyRecord(v, { ...rec, code: 'k1.nope' }), /key code/);
});

test('reached before: a second outreach to the same person is flagged, a note or a reply is not', async () => {
  const { actionFile, nudgeWarning, reachedBefore } = await import('../model/crm.mjs');
  const base = withCrm(twin()), v = readVault(base), at = '2026-11-23T12:00:00Z';
  const p = v.people.find((x) => x.org === 'o01').id;
  const fresh = readVault({ ...base, 'mail/threads/': undefined });
  const [out] = actionFile(v, { id: 'a-1', org: 'o01', person: p, kind: 'linkedin', direction: 'out', at: '2026-11-20', by: 'Owner A', summary: 'Nudge about the book', logged_at: at });
  const v2 = readVault({ ...base, [out.path]: out.text });
  assert.match(nudgeWarning(v2, { org: 'o01', person: p, direction: 'out' }), /Already reached out to .* last on 2026-11-2\d/);
  assert.equal(nudgeWarning(v2, { org: 'o01', person: p, direction: 'in' }), null, 'a reply is not a nudge');
  const [note] = actionFile(v, { id: 'a-2', org: 'o02', kind: 'note', direction: 'none', at: '2026-11-20', by: 'Owner A', summary: 'Thinking', logged_at: at });
  const v3 = readVault({ ...base, [note.path]: note.text });
  assert.ok(reachedBefore(v3, { org: 'o02' }).every((e) => e.kind !== 'note'), 'notes never count');
});

test('outbox: mail.dev.a\'s shared vector, and a draft written here is approved and verified by the cell\'s own functions', async () => {
  // signoff.mjs is the Gmail tool's, vendored unedited (crm/vendor/gmail-signoff/e31d4c2), as built into the site: build first.
  const B = await import('../_build/site/signoff.mjs');
  const { canon } = await import('../vendor/pki/v0.2.28/keys.js');
  const { outboxDraftFile, approvalFile, outbox, reachedBefore } = await import('../model/crm.mjs');
  const { createHash } = await import('node:crypto');
  const fx = JSON.parse((await import('node:fs')).readFileSync(new URL('./fixtures/signoff-vector.json', import.meta.url), 'utf8'));
  // The hashes were sent by message (the leak scan refuses long hex): d-1 begins 1fd4bffa, d-2 begins db5cc57a.
  const starts = { 'd-1': '1fd4bffa', 'd-2': 'db5cc57a' };
  for (const c of fx.cases) {
    assert.equal(canon(c.draft), c.canon, `canon of ${c.draft.id}`);
    const h = createHash('sha256').update(c.canon, 'utf8').digest('hex');
    assert.ok(h.startsWith(starts[c.draft.id]), `hash of ${c.draft.id}`);
    assert.equal(await B.draftHash(c.draft), h);
    assert.deepEqual(B.draftProblems(c.draft), []);
  }
  const raw = withCrm(twin()), p0 = readVault(raw).people.find((x) => x.org === 'o01'), base = withBasis(raw, p0.id), v = readVault(base), p = v.people.find((x) => x.id === p0.id);
  const [f] = outboxDraftFile(v, { id: 'd-t1', org: 'o01', person: p.id, subject: 'A test', text: 'Hello', created_at: '2026-11-24T16:00:00Z', created_by: 'Owner A' });
  const stored = JSON.parse(f.text);                                   // what the cell will read back from the vault
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);   // a fresh test key, never stored
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', kp.publicKey));
  const batch = B.newBatchId(new Date('2026-11-24T16:01:00Z'));
  const a = await B.approve(kp.privateKey, spki, f.record, batch);
  const pinned = [{ fingerprint: await B.fingerprint(spki), spki, name: 'test' }];
  assert.deepEqual(B.draftProblems(stored), [], 'a draft written here passes the cell\'s draft checks');
  assert.ok((await B.verifyApproval(stored, a, pinned, batch)).ok, 'the cell accepts the CRM\'s sign-off');
  assert.ok(!(await B.verifyApproval({ ...stored, subject: 'Changed' }, a, pinned, batch)).ok, 'a changed draft is refused');
  const ap = approvalFile(a), sentRec = B.sentRecord(stored, a, { id: 'g1', threadId: 't1', simulation: true }, new Date('2026-11-24T16:05:00Z'));
  const v2 = readVault({ ...base, [f.path]: f.text, [ap.path]: ap.text, 'sent/d-t1.json': JSON.stringify(sentRec) });
  assert.deepEqual(outbox(v2).map((x) => x.state), ['sent']);
  assert.ok(reachedBefore(v2, { org: 'o01', person: p.id }).some((e) => e.type === 'sent'), 'a sent email counts as reaching out');
  assert.equal(v2.drafts.some((d) => d.v === 1), false, 'outbox drafts stay out of the twin\'s drafts');
});

test('outbox: the Gmail tool\'s modules are pinned at its commit e31d4c2, byte for byte (cl-8.mail.gmail\'s pin)', async () => {
  // Prefixes of the SHA-256s in Site__Agent__Mail b7a2da1 (the leak scan refuses long hex): signoff.mjs, its keys.js, send.js.
  const { createHash } = await import('node:crypto');
  const fs = await import('node:fs');
  const sha = (rel) => createHash('sha256').update(fs.readFileSync(new URL(rel, import.meta.url))).digest('hex');
  assert.ok(sha('../vendor/gmail-signoff/e31d4c2/signoff.mjs').startsWith('78b1930cc86fc434'), 'signoff.mjs');
  assert.ok(sha('../vendor/pki/v0.2.28/keys.js').startsWith('7c97cbd9dab3c396'), 'keys.js');
  assert.ok(sha('../vendor/gmail-send/e31d4c2/send.js').startsWith('93c59f334874ca34'), 'send.js');
  assert.equal(sha('../_build/site/signoff.mjs'), sha('../vendor/gmail-signoff/e31d4c2/signoff.mjs'), 'the site carries signoff.mjs unedited');
});

test('outbox: no recorded basis for email, no draft; the basis is recorded, shown and withdrawn on the person (cl-8.decisions)', async () => {
  const { outboxDraftFile, basisFile, emailBasis, draftBasisProblems, BASIS_MAX } = await import('../model/crm.mjs');
  const raw = withCrm(twin()), v0 = readVault(raw), p = v0.people.find((x) => x.org === 'o01');
  const draft = (v, id = 'd-b1') => outboxDraftFile(v, { id, org: 'o01', person: p.id, subject: 'A test', text: 'Hello', created_at: '2026-11-24T16:00:00Z', created_by: 'Owner A' });
  assert.equal(emailBasis(p), null, 'a person starts with no basis');
  assert.throws(() => draft(v0), /no recorded basis for email/, 'no basis, no draft');
  // Recording one rewrites only the person's own record, keeps every other field, and says who and when.
  const [b] = basisFile(v0, { person: p.id, text: '  Asked us to write (made up)  ', by: 'Owner A', at: '2026-11-24T15:00:00Z' });
  assert.equal(b.path, 'people/' + p.id + '.json');
  assert.deepEqual(b.record.email_basis, { text: 'Asked us to write (made up)', by: 'Owner A', at: '2026-11-24T15:00:00Z' });
  const { email_basis, ...kept } = b.record; assert.deepEqual(kept, p, 'nothing else on the person changes');
  const v1 = readVault({ ...raw, [b.path]: b.text });
  assert.deepEqual(checkCrm(v1), []);
  const [f] = draft(v1);
  assert.equal(f.record.crm.person, p.id, 'with a basis, the draft is written');
  assert.equal('email_basis' in f.record, false, 'the draft format carries no basis (it stays in the CRM)');
  // Withdrawing it (empty text) removes it: the Outbox then will not offer the draft for sign-off, and no new draft is written.
  const [w] = basisFile(v1, { person: p.id, text: '', by: 'Owner A', at: '2026-11-25T09:00:00Z' });
  assert.equal('email_basis' in w.record, false);
  const v2 = readVault({ ...raw, [w.path]: w.text, [f.path]: f.text });
  assert.match(draftBasisProblems(v2, f.record).join(), /no recorded basis for email/);
  assert.deepEqual(draftBasisProblems(v1, f.record), []);
  assert.throws(() => draft(v2, 'd-b2'), /no recorded basis/);
  // What is refused.
  assert.throws(() => basisFile(v0, { person: p.id, text: '', by: 'Owner A', at: '2026-11-24T15:00:00Z' }), /no basis recorded to withdraw/);
  assert.throws(() => basisFile(v0, { person: p.id, text: 'x'.repeat(BASIS_MAX + 1), by: 'Owner A', at: '2026-11-24T15:00:00Z' }), /at most/);
  assert.throws(() => basisFile(v0, { person: p.id, text: 'two\nlines', by: 'Owner A', at: '2026-11-24T15:00:00Z' }), /one line/);
  assert.throws(() => basisFile(v0, { person: p.id, text: 'ok', by: '', at: '2026-11-24T15:00:00Z' }), /your name/);
  assert.throws(() => basisFile(v0, { person: 'nobody', text: 'ok', by: 'Owner A', at: '2026-11-24T15:00:00Z' }), /no person/);
  // A malformed basis in a vault is reported, and counts as none.
  const bad = readVault({ ...raw, [b.path]: JSON.stringify({ ...p, email_basis: { text: 'no who or when' } }) });
  assert.match(checkCrm(bad).join(), /email_basis is not \{ text, by, at \}/);
  assert.throws(() => draft(bad), /no recorded basis/);
});

test('outbox: a draft written here passes the Gmail tool\'s own sending rules; what it would refuse is caught before sign-off', async () => {
  // send.js is the Gmail tool's, vendored unedited (crm/vendor/gmail-send/e31d4c2), as built into the site: build first.
  const G = await import('../_build/site/gmail-send.js');
  const { outboxDraftFile, gmailMeta, sentOnDay } = await import('../model/crm.mjs');
  const fs = await import('node:fs');
  const vend = fs.readFileSync(new URL('../vendor/gmail-send/e31d4c2/send.js', import.meta.url), 'utf8');
  assert.equal(fs.readFileSync(new URL('../_build/site/gmail-send.js', import.meta.url), 'utf8'), vend, 'the site carries send.js unedited');
  const check = (d, sentToday = 0) => G.problems(G.messageOf(gmailMeta(d), d.text), { sentToday });
  const raw = withCrm(twin()), p0 = readVault(raw).people.find((x) => x.org === 'o01' && (x.emails || []).length), base = withBasis(raw, p0.id), v = readVault(base), p = v.people.find((x) => x.id === p0.id);
  const [f] = outboxDraftFile(v, { id: 'd-g1', org: 'o01', person: p.id, subject: 'A test', text: 'Hello', created_at: '2026-11-24T16:00:00Z', created_by: 'Owner A' });
  const stored = JSON.parse(f.text);
  assert.deepEqual(check(stored), [], 'a draft written here is one the Gmail tool would send');
  assert.deepEqual(G.messageOf(gmailMeta(stored), stored.text).to, stored.to, 'one recipient, as written');
  assert.ok(G.rawMessage(G.messageOf(gmailMeta(stored), stored.text)).length > 0, 'the Gmail tool can build its raw message from it');
  const replyTo = { ...stored, in_reply_to: '<m1@example.test>' };
  assert.equal(G.messageOf(gmailMeta(replyTo), replyTo.text).inReplyTo, '<m1@example.test>', 'a reply keeps its thread');
  // What the Gmail tool refuses, the Outbox refuses too, so a person never signs it off.
  assert.match(check({ ...stored, text: 'my vault key: sgit_private_vault_abc' }).join(), /a vault key/);
  assert.match(check({ ...stored, to: ['not an address'] }).join(), /not an email address/);
  assert.match(check({ ...stored, subject: '' }).join(), /no subject/);
  assert.match(check(stored, G.MAX_PER_DAY).join(), /at most 20 a day/, 'the daily limit is the Gmail tool\'s');
  // sentOnDay counts sent/ records of one UTC day, simulated sends included.
  const day = { sent: [{ sent_at: '2026-11-24T16:05:00Z', simulation: true }, { sent_at: '2026-11-24T23:59:59Z' }, { sent_at: '2026-11-25T00:00:01Z' }, {}] };
  assert.equal(sentOnDay(day, '2026-11-24'), 2);
  assert.equal(sentOnDay(day, '2026-11-25T10:00:00Z'), 1);
  assert.equal(sentOnDay({}, '2026-11-24'), 0);
});

test('Today: every company with a waiting draft offers it, whatever else it has; counts; owner filter', async () => {
  const { theDay } = await import('../model/crm.mjs');
  const v = readVault(withCrm(twin())), d = theDay(v, NOW), board = leadBoard(v, NOW);
  assert.equal(d.counts.draft, board.filter((r) => r.draft.state === 'draft').length, 'Today shows as many drafts as the board');
  assert.equal(new Set(d.cards.map((c) => c.org)).size, d.cards.length, 'one card per company');
  assert.ok(d.cards.every((c) => c.reasons.some((r) => r.why === c.why)), 'the card leads with one of its reasons');
  const owner = board[0].owner, mine = theDay(v, NOW, { owner });
  assert.ok(mine.cards.every((c) => c.owner === owner));
});

test('where we met: kept on the person from the form and from import, shown on Today', async () => {
  const { personFile, importFiles, theDay } = await import('../model/crm.mjs');
  const v = readVault(withCrm(twin())), at = '2026-11-24T18:00:00Z';
  const [f] = personFile(v, { id: 'p-m1', name: 'Ana Test', email: 'ana@example.org', org: 'o01', met: '  Web Summit 2026 ', by: 'Owner A', at });
  assert.equal(f.record.met, 'Web Summit 2026');
  const [g] = personFile(v, { id: 'p-m2', name: 'Bo Test', email: 'bo@example.org', org: 'o01', by: 'Owner A', at });
  assert.equal('met' in g.record, false, 'empty stays empty');
  const r = importFiles(v, 'company,person,email,met\nExample New Co,Cy Test,cy@example.org,a meetup in Lisbon\n', { by: 'Owner A', at, newId: (p) => p + '-x' + Math.random().toString(16).slice(2, 6) });
  assert.ok(r.files.some((x) => x.path.startsWith('people/') && JSON.parse(x.text).met === 'a meetup in Lisbon'));
  const p = v.people.find((x) => x.org === theDay(v, NOW).cards[0].org);
  const v2 = readVault({ ...withCrm(twin()), [`people/${p.id}.json`]: JSON.stringify({ ...p, met: 'a conference' }) });
  assert.ok(theDay(v2, NOW).cards.some((c) => c.person?.met === 'a conference'));
});

// The You page's zip reader: a zip made here (one stored, one deflated, a folder and a macOS copy that are skipped).
test('unzip reads stored and deflated entries and skips folders and __MACOSX', async () => {
  const { unzip, isZip } = await import('../site/unzip.mjs'); const { deflateRawSync, crc32 } = await import('node:zlib');
  const files = [['codes/', ''], ['codes/our-work.txt', 'm1.made-up-code-one'], ['codes/riskmandate.txt', 'm1.made-up-code-two '.repeat(40)], ['__MACOSX/codes/._our-work.txt', 'x']];
  const loc = [], cen = []; let off = 0;
  files.forEach(([name, text], i) => { const raw = Buffer.from(text), data = i === 2 ? deflateRawSync(raw) : raw, n = Buffer.from(name), method = i === 2 ? 8 : 0;
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(method, 8); h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(method, 10); c.writeUInt32LE(crc32(raw), 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    loc.push(h, n, data); cen.push(c, n); off += 30 + n.length + data.length; });
  const cd = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  const zip = new Uint8Array(Buffer.concat([...loc, cd, e]));
  assert.ok(isZip(zip)); assert.ok(!isZip(new TextEncoder().encode('m1.abc')));
  const out = await unzip(zip);
  assert.deepEqual(out.map((x) => x.name), ['our-work.txt', 'riskmandate.txt']);
  assert.equal(new TextDecoder().decode(out[0].bytes), 'm1.made-up-code-one');
  assert.equal(new TextDecoder().decode(out[1].bytes), 'm1.made-up-code-two '.repeat(40));
  await assert.rejects(unzip(new Uint8Array(100)), /not a zip/);
});

// security.b review 036: a zip that declares a small size but inflates big is stopped while inflating; names are cleaned.
test('unzip stops a zip bomb while inflating, refuses big entries, and cleans names', async () => {
  const { unzip, safeName } = await import('../site/unzip.mjs'); const { deflateRawSync } = await import('node:zlib');
  const make = (name, raw, declared) => { const data = deflateRawSync(raw), n = Buffer.from(name);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(declared, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(declared, 24); c.writeUInt16LE(n.length, 28);
    const cd = Buffer.concat([c, n]), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 8); e.writeUInt16LE(1, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(30 + n.length + data.length, 16);
    return new Uint8Array(Buffer.concat([h, n, data, cd, e])); };
  const big = Buffer.alloc(8 * 1024 * 1024); // 8 MB of zeros, a few KB deflated
  await assert.rejects(unzip(make('bomb.png', big, 1000)), /inflates to more/);
  await assert.rejects(unzip(make('big.png', big, big.length)), /over 5 MB/);
  await assert.rejects(unzip(make('short.txt', Buffer.from('abc'), 10)), /not the size it declares/);
  assert.equal(safeName('gpj.‮evil.png'), 'gpj.evil.png');
  assert.equal(safeName('a\u0000b\nc'), 'abc');
  assert.equal(safeName('x'.repeat(200)).length, 80);
});

// People types (Dinis Cruz, 25 Nov 2026): team members may have no email; synthetic people only on reserved domains;
// a simulated reply only from a synthetic person; the People page groups them.
test('person types: team, agent, synthetic, twin inboxes and simulated replies', async () => {
  const { personFile, actionFile, peopleByType, importFiles } = await import('../model/crm.mjs');
  const v = readVault(withCrm(twin())), org = v.orgs[0].id, at = '2026-11-25T12:00:00Z';
  assert.throws(() => personFile(v, { id: 'p-x', name: 'Fake', email: 'fake@realcompany.com', org, type: 'synthetic', by: 'me', at }), /synthetic person's email/);
  assert.throws(() => personFile(v, { id: 'p-x', name: 'X', email: 'x@example.com', org, type: 'robot', by: 'me', at }), /unknown type/);
  assert.throws(() => personFile(v, { id: 'p-x', name: 'X', email: 'x@example.com', org, twin: 'x@gmail.com', by: 'me', at }), /twin inbox/);
  const [t] = personFile(v, { id: 'p-team', name: 'A Team Member', email: '', org, type: 'team', by: 'me', at });
  assert.deepEqual(t.record.emails, []);
  const [s] = personFile(v, { id: 'p-syn', name: 'Avery Test', email: 'avery@northwind.example.com', org, type: 'synthetic', twin: 'avery@northwind.example.com', by: 'me', at });
  const v2 = readVault({ ...withCrm(twin()), [t.path]: t.text, [s.path]: s.text });
  const [a] = actionFile(v2, { id: 'a-sim', org, person: 'p-syn', kind: 'email', direction: 'in', at: '2026-11-25', by: 'me', summary: 'Simulated reply: yes', logged_at: at, simulated: true });
  assert.equal(a.record.simulated, true);
  assert.throws(() => actionFile(v2, { id: 'a-x', org, person: 'p-team', kind: 'email', direction: 'in', at: '2026-11-25', by: 'me', summary: 'x', logged_at: at, simulated: true }), /only a synthetic/);
  const g = peopleByType(readVault({ ...withCrm(twin()), [t.path]: t.text, [s.path]: s.text, [a.path]: a.text }));
  assert.equal(g.team.length, 1); assert.equal(g.synthetic[0].last.simulated, true); assert.ok(g.contacts > 0);
  const csv = 'company,person,email,type,twin\nThe team,Someone,,team,\nNorthwind Example,Jo Sample,jo@northwind.example.com,synthetic,jo@northwind.example.com\n';
  const r = importFiles(v, csv, { by: 'me', at });
  assert.equal(r.report.people, 2); assert.deepEqual(r.report.skipped, []);
});

test('hot list: case ids, nine stages, who waits, overdue then Dinis then longest wait, paused counted, no names, checks', async () => {
  const { onboardingFile, hotList, ONBOARDING_STAGES, newCaseId } = await import('../model/crm.mjs');
  const base = withCrm(twin()), v = readVault(base), [o1, o2] = v.orgs.map((o) => o.id);
  assert.deepEqual(ONBOARDING_STAGES.map((s) => s.id), ['invited', 'qr-sent', 'uploads-in', 'consent-recorded', 'designs-ready', 'design-picked', 'live', 'editing', 'paused']);
  assert.match(newCaseId(), /^case-[0-9a-f]{6}$/);
  const at = iso(NOW);
  assert.throws(() => onboardingFile(v, 'Ana Costa', { stage: 'qr-sent', by: 'me', at }), /case id/);
  assert.throws(() => onboardingFile(v, 'case-aaaaaa', { stage: 'site-built', by: 'me', at }), /unknown stage/);
  assert.throws(() => onboardingFile(v, 'case-aaaaaa', { stage: 'qr-sent', waits: 'nobody', by: 'me', at }), /waits must be/);
  assert.throws(() => onboardingFile(v, 'case-aaaaaa', { stage: 'qr-sent', org: 'nope', by: 'me', at }), /no such company/);
  assert.throws(() => onboardingFile(v, 'case-aaaaaa', { stage: 'qr-sent', by: '', at }), /your name/);
  const put = (files, recs) => { for (const r of recs) files[r.path] = r.text; return files; };
  const f = { ...base };
  put(f, onboardingFile(v, 'case-aaaaaa', { stage: 'qr-sent', org: o1, next_step: 'Ask if the QR opened', by: 'me', at: iso(NOW - 6 * DAY) }));
  put(f, onboardingFile(v, 'case-bbbbbb', { stage: 'designs-ready', next_step: 'Show the designs', next_step_due: '2026-11-20', by: 'me', at: iso(NOW - 1 * DAY) }));
  put(f, onboardingFile(v, 'case-cccccc', { stage: 'live', by: 'me', at: iso(NOW - 2 * DAY) }));
  put(f, onboardingFile(v, 'case-dddddd', { stage: 'paused', by: 'me', at: iso(NOW - 9 * DAY) }));
  let w = readVault(f);
  assert.deepEqual(checkCrm(w), []);
  let h = hotList(w, NOW);
  assert.deepEqual(h.rows.map((r) => r.case), ['case-bbbbbb', 'case-cccccc', 'case-aaaaaa']); // overdue, then waiting on Dinis, then longest wait
  assert.equal(h.rows[0].name, 'case-bbbbbb'); // no company here: the case id, never a name
  assert.equal(h.rows[2].name, v.orgs[0].name); assert.equal(h.rows[1].waits, 'dinis'); assert.equal(h.paused, 1);
  // Same stage keeps 'since'; a new wait alone adds to the history; a new stage starts 'since' again.
  const [same] = onboardingFile(w, 'case-aaaaaa', { stage: 'qr-sent', next_step: 'Call', by: 'me', at });
  assert.equal(same.record.since, iso(NOW - 6 * DAY)); assert.equal(same.record.history.length, 1); assert.equal(same.record.org, o1);
  const [nudge] = onboardingFile(w, 'case-aaaaaa', { stage: 'qr-sent', waits: 'dinis', by: 'me', at });
  assert.equal(nudge.record.since, iso(NOW - 6 * DAY)); assert.deepEqual(nudge.record.history.map((x) => x.waits), ['owner', 'dinis']);
  const [moved] = onboardingFile(w, 'case-aaaaaa', { stage: 'uploads-in', by: 'me', at });
  assert.equal(moved.record.since, at); assert.equal(moved.record.waits, 'keeper'); assert.ok(!('name' in moved.record) && !('email' in moved.record));
  const bad = readVault({ ...f, 'crm/onboarding/x.json': JSON.stringify({ schema: 'crm.onboarding/1', case: 'Jane Doe', stage: 'late', waits: 'x', since: 'x' }) });
  assert.equal(checkCrm(bad).filter((e) => e.startsWith('onboarding Jane Doe')).length, 4);
  void o2;
});

test('member track: invited, key-in, sealed, opened; a case keeps its track; opened leaves the hot list; checks (cl-1.crm.onboarding, 1 Dec 2026)', async () => {
  const { onboardingFile, hotList, MEMBER_STAGES } = await import('../model/crm.mjs');
  const base = withCrm(twin()), v = readVault(base), at = iso(NOW);
  assert.deepEqual(MEMBER_STAGES.map((s) => s.id), ['invited', 'key-in', 'sealed', 'opened', 'paused']);
  assert.throws(() => onboardingFile(v, 'case-eeeeee', { stage: 'qr-sent', track: 'member', by: 'me', at }), /unknown stage qr-sent on the member track/);
  assert.throws(() => onboardingFile(v, 'case-eeeeee', { stage: 'invited', track: 'guest', by: 'me', at }), /track must be/);
  const put = (files, recs) => { for (const r of recs) files[r.path] = r.text; return files; };
  const f = { ...base };
  put(f, onboardingFile(v, 'case-aaaaaa', { stage: 'qr-sent', by: 'me', at: iso(NOW - 3 * DAY) }));
  put(f, onboardingFile(v, 'case-eeeeee', { stage: 'invited', track: 'member', by: 'me', at: iso(NOW - 2 * DAY) }));
  put(f, onboardingFile(v, 'case-ffffff', { stage: 'opened', track: 'member', by: 'me', at: iso(NOW - 1 * DAY) }));
  const w = readVault(f);
  assert.deepEqual(checkCrm(w), []);
  // The track is kept without being named again, the stage's usual wait applies, and no name is written.
  const [keyIn] = onboardingFile(w, 'case-eeeeee', { stage: 'key-in', by: 'me', at });
  assert.equal(keyIn.record.track, 'member'); assert.equal(keyIn.record.waits, 'keeper'); assert.ok(!('name' in keyIn.record));
  assert.throws(() => onboardingFile(w, 'case-eeeeee', { stage: 'uploads-in', by: 'me', at }), /unknown stage/);
  assert.throws(() => onboardingFile(w, 'case-aaaaaa', { stage: 'invited', track: 'member', by: 'me', at }), /keeps its track/);
  // A site owner's case has no track field, as before.
  assert.ok(!('track' in JSON.parse(f['crm/onboarding/case-aaaaaa.json'])));
  const m = hotList(w, NOW, 'member');
  assert.deepEqual(m.rows.map((r) => r.case), ['case-eeeeee']); assert.equal(m.opened, 1); assert.equal(m.rows[0].stage_name, 'Invited');
  assert.deepEqual(m.stages.map((s) => [s.id, s.count]), [['invited', 1], ['key-in', 0], ['sealed', 0]]);
  assert.deepEqual(hotList(w, NOW, 'site').rows.map((r) => r.case), ['case-aaaaaa']);
  assert.deepEqual(hotList(w, NOW).rows.map((r) => r.case).sort(), ['case-aaaaaa', 'case-eeeeee']);
  const bad = readVault({ ...f, 'crm/onboarding/case-999999.json': JSON.stringify({ schema: 'crm.onboarding/1', case: 'case-999999', track: 'member', stage: 'live', waits: 'owner', since: at }) });
  assert.deepEqual(checkCrm(bad).filter((e) => e.startsWith('onboarding case-999999')), ['onboarding case-999999: unknown stage live']);
});

test('import: a row naming a person with no email adds nothing, not even the company (c.crm.flows, 29 Nov 2026)', async () => {
  const { importFiles } = await import('../model/crm.mjs');
  const v = readVault(withCrm(twin())), at = '2026-11-29T12:00:00Z';
  const r = importFiles(v, 'company,person,email\nLonely Example Ltd,Pat Sample,\nCompany Only Example,,\n', { by: 'me', at });
  assert.equal(r.report.orgs, 1); assert.equal(r.report.people, 0);
  assert.ok(!r.files.some((f) => /Lonely/.test(f.text)));
  assert.match(r.report.skipped.join(' '), /line 2: a person with no email/);
});

test('timeline marks a simulated action, so the company page can badge it (c.crm.flows, 29 Nov 2026)', async () => {
  const { personFile, actionFile, timeline } = await import('../model/crm.mjs');
  const v = readVault(withCrm(twin())), org = v.orgs[0].id, at = '2026-11-25T12:00:00Z';
  const [s] = personFile(v, { id: 'p-syn', name: 'Avery Test', email: 'avery@north.example.com', org, type: 'synthetic', by: 'me', at });
  const v2 = readVault({ ...withCrm(twin()), [s.path]: s.text });
  const [a] = actionFile(v2, { id: 'a-sim', org, person: 'p-syn', kind: 'email', direction: 'in', at: '2026-11-25', by: 'me', summary: 'Simulated reply', logged_at: at, simulated: true });
  const t = timeline(readVault({ ...withCrm(twin()), [s.path]: s.text, [a.path]: a.text }), org);
  assert.equal(t.find((e) => e.id === 'a-sim').simulated, true);
});

test('dashboard: what needs me, tiles that match the board filters, recent events, stale leads (Dinis Cruz, 1 Dec 2026)', async () => {
  const { dashboard, filterBoard, newVaultFiles, companyFiles, personFile, STAGES } = await import('../model/crm.mjs');
  const at = '2026-11-01T10:00:00Z', now = Date.parse('2026-12-01T12:00:00Z');
  const files = {}, put = (fs) => { for (const f of fs) files[f.path] = f.text; };
  put(newVaultFiles({ owner: 'Owner A', at, name: 'Test' }));
  files['crm/stages.json'] = JSON.stringify({ schema: 'crm.stages/1', stages: STAGES.map((s) => (s.id === 'proposal' ? { ...s, name: 'Waiting on Owner A' } : s)) });
  let v = readVault(files);
  put(companyFiles(v, { id: 'org-00000001', name: 'Late Ltd', owner: 'Owner A', at, stage: 'talking' })); v = readVault(files);
  put(companyFiles(v, { id: 'org-00000002', name: 'Waits Ltd', owner: 'Owner A', at, stage: 'proposal' })); v = readVault(files);
  put(companyFiles(v, { id: 'org-00000003', name: 'Other Ltd', owner: 'Owner B', at, stage: 'new' })); v = readVault(files);
  put(companyFiles(v, { id: 'org-00000004', name: 'Done Ltd', owner: 'Owner A', at, stage: 'won' })); v = readVault(files);
  put(personFile(v, { id: 'person-01', name: 'Agent One', email: 'one@twin.example.org', org: 'org-00000001', type: 'agent', by: 'Owner A', at }));
  const l1 = JSON.parse(files['crm/leads/org-00000001.json']); l1.next_step_due = '2026-11-20'; files['crm/leads/org-00000001.json'] = JSON.stringify(l1);
  v = readVault(files);
  const d = dashboard(v, now, { me: 'Owner A' });
  assert.deepEqual(d.needsYou.map((r) => [r.name, r.why[0]]), [['Late Ltd', 'overdue'], ['Waits Ltd', 'waiting']]);
  assert.equal(d.stats.companies, 4); assert.equal(d.stats.open, 3); assert.equal(d.stats.overdue, 1); assert.equal(d.stats.mine, 3);
  assert.equal(d.stats.types.agent, 1); assert.equal(d.stats.people, 1);
  assert.deepEqual(d.stale.map((r) => r.name), ['Late Ltd', 'Other Ltd', 'Waits Ltd']);
  assert.equal(d.recent.length, 8); assert.ok(d.recent.every((e, i, a) => !i || a[i - 1].t >= e.t));
  const rows = (await import('../model/crm.mjs')).leadBoard(v, now);
  assert.equal(filterBoard(rows, { due: 'overdue' }, now).length, d.stats.overdue);
  assert.deepEqual(filterBoard(rows, { stage: 'proposal' }, now).map((r) => r.name), ['Waits Ltd']);
  assert.deepEqual(filterBoard(rows, { owner: 'Owner B' }, now).map((r) => r.name), ['Other Ltd']);
  assert.deepEqual(filterBoard(rows, { q: 'late' }, now).map((r) => r.name), ['Late Ltd']);
  assert.equal(dashboard(v, now).needsYou.length, 0);
});

test('people: people/<id>.json or people/<id>/person.json, the folder wins, nothing else under people/ is a person', async () => {
  // Per-person folders, agreed with cl-1.conductor.crm on 1 Dec 2026. By cl-1.crm.vault-app@SovereignWebsite.dinis.
  const { personFile, personPath, crmWarnings } = await import('../model/crm.mjs');
  const org = { schema: 'crm.org/1', id: 'o01', name: 'Example Analytics', domain: 'analytics.example.com' };
  const person = (id, name, email) => JSON.stringify({ schema: 'crm.person/1', id, name, emails: [email], org: 'o01' });
  const files = {
    'orgs/o01.json': JSON.stringify(org),
    'people/p01.json': person('p01', 'Ana Old', 'ana@analytics.example.com'),
    'people/p01/person.json': person('p01', 'Ana New', 'ana@analytics.example.com'),
    'people/p01/inbox/2026-12-01T10-00-00Z-x.json': JSON.stringify({ id: 'not-a-person', name: 'Inbox item' }),
    'people/p01/notes/2026-12-01-coffee.json': JSON.stringify({ name: 'not a person either' }),
    'people/p02.json': person('p02', 'Bruno Legacy', 'bruno@analytics.example.com'),
    'people/p03/person.json': person('p03', 'Carla Folder', 'carla@analytics.example.com'),
  };
  const v = readVault(files);
  assert.deepEqual(v.people.map((p) => p.name).sort(), ['Ana New', 'Bruno Legacy', 'Carla Folder']);
  assert.deepEqual(checkCrm(v), []);
  assert.deepEqual(crmWarnings(v), ['person p01: both people/p01.json and people/p01/person.json exist; the folder\'s is used']);
  assert.equal(personPath(v, 'p02'), 'people/p02.json');
  assert.equal(personPath(v, 'p03'), 'people/p03/person.json');
  assert.equal(personPath(v, 'p99'), 'people/p99.json');
  const [f] = personFile(v, { id: 'p04', name: 'Dee New', email: 'dee@analytics.example.com', org: 'o01', by: 'Owner A', at: '2026-12-01T10:00:00Z' });
  assert.equal(f.path, 'people/p04.json');
  const v2 = readVault({ ...files, [f.path]: f.text });
  assert.ok(v2.people.some((p) => p.id === 'p04'));
  assert.deepEqual(crmWarnings(readVault({ 'orgs/o01.json': files['orgs/o01.json'], 'people/p02.json': files['people/p02.json'] })), []);
});

test('companies: orgs/<id>.json or orgs/<id>/org.json, the folder wins, nothing else under orgs/ is a company', async () => {
  // Per-company folders, agreed with cl-1.conductor.crm on 1 Dec 2026. By cl-1.crm.vault-app@SovereignWebsite.dinis.
  const { companyFiles, orgPath, crmWarnings } = await import('../model/crm.mjs');
  const org = (id, name, domain) => JSON.stringify({ schema: 'crm.org/1', id, name, domain, kind: 'partner' });
  const files = {
    'orgs/o01.json': org('o01', 'Old Name', 'one.example.com'),
    'orgs/o01/org.json': org('o01', 'New Name', 'one.example.com'),
    'orgs/o01/inbox/2026-12-01T10-00-00Z-x.json': JSON.stringify({ id: 'not-a-company', name: 'Inbox item' }),
    'orgs/o01/notes/2026-12-01-call.json': JSON.stringify({ name: 'not a company either' }),
    'orgs/o02.json': org('o02', 'Legacy Co', 'two.example.com'),
    'orgs/o03/org.json': org('o03', 'Folder Co', 'three.example.com'),
    'people/p01/person.json': JSON.stringify({ schema: 'crm.person/1', id: 'p01', name: 'Ana', emails: ['ana@three.example.com'], org: 'o03' }),
    'crm/leads/o03.json': JSON.stringify({ schema: 'crm.lead/1', org: 'o03', stage: 'new', owner: 'Owner A' }),
  };
  const v = readVault(files);
  assert.deepEqual(v.orgs.map((o) => o.name).sort(), ['Folder Co', 'Legacy Co', 'New Name']);
  assert.deepEqual(checkCrm(v), []);
  assert.deepEqual(crmWarnings(v), ['company o01: both orgs/o01.json and orgs/o01/org.json exist; the folder\'s is used']);
  assert.equal(orgPath(v, 'o02'), 'orgs/o02.json');
  assert.equal(orgPath(v, 'o03'), 'orgs/o03/org.json');
  const [f, lead] = companyFiles(v, { id: 'o04', name: 'New Co', domain: 'four.example.com', owner: 'Owner A', at: '2026-12-01T10:00:00Z' });
  assert.equal(f.path, 'orgs/o04.json');
  assert.equal(lead.path, 'crm/leads/o04.json');
  const v2 = readVault({ ...files, [f.path]: f.text, [lead.path]: lead.text });
  assert.ok(v2.orgs.some((o) => o.id === 'o04'));
  assert.deepEqual(checkCrm(v2), []);
});

test('sections: the menu from the manifest, with the old menu as the default; about; shape checks', async () => {
  // Manifest-driven menu, field names agreed with cl-1.conductor.crm on 1 Dec 2026. By cl-1.crm.vault-app@SovereignWebsite.dinis.
  const { sectionsFor, DEFAULT_SECTIONS, crmWarnings } = await import('../model/crm.mjs');
  const ids = (m) => sectionsFor(m).map((x) => x.id);
  assert.deepEqual(ids(null), DEFAULT_SECTIONS);
  assert.deepEqual(ids({ schema: 'crm.vault/1' }), DEFAULT_SECTIONS);
  assert.deepEqual(ids({ sections: [] }), DEFAULT_SECTIONS);
  assert.deepEqual(DEFAULT_SECTIONS, ['today', 'hot', 'board', 'follow-ups', 'contacts', 'people', 'outbox', 'import', 'threads']);
  const m = { schema: 'crm.vault/1', about: 'The CRM team and its agents', sections: [{ id: 'people', title: 'The team' }, { id: 'inbox' }, { id: 'nope', title: 'x' }, { id: 'people', title: 'Again' }, { id: 'today', title: '  ' }] };
  assert.deepEqual(sectionsFor(m), [{ id: 'people', title: 'The team' }, { id: 'inbox', title: 'Inbox' }, { id: 'today', title: 'Today' }]);
  assert.deepEqual(ids({ sections: [{ id: 'nope' }] }), DEFAULT_SECTIONS);
  const v = readVault({ 'manifest.json': JSON.stringify(m) });
  assert.deepEqual(checkCrm(v), []);
  assert.deepEqual(crmWarnings(v), ['manifest: section nope is not one this version knows; it is skipped', 'manifest: section people is listed twice; the first is used']);
  const bad = readVault({ 'manifest.json': JSON.stringify({ schema: 'crm.vault/1', about: 3, sections: [{ title: 'no id' }, { id: 'people', title: 7 }] }) });
  assert.deepEqual(checkCrm(bad), ['manifest: about is not text', 'manifest: section 1 has no id', "manifest: section people's title is not text"]);
  assert.deepEqual(checkCrm(readVault({ 'manifest.json': JSON.stringify({ schema: 'crm.vault/1', sections: 'people' }) })), ['manifest: sections is not a list']);
});

test('decisions: crm.decision/1 checked, answered with the exact files, the item moves to the stage marked done (Dinis Cruz, 1 Dec 2026)', async () => {
  const { newVaultFiles, companyFiles, personFile, decisionFor, answerFiles, decisionGraph, checkCrm: check } = await import('../model/crm.mjs');
  const at = '2026-12-01T03:00:00Z', files = {}, put = (fs) => { for (const f of fs) files[f.path] = f.text; };
  put(newVaultFiles({ owner: 'Owner A', at, name: 'T' })); let v = readVault(files);
  put(companyFiles(v, { id: 'org-dec00001', name: 'Decision: rotate the key', kind: 'other', owner: 'Owner A', at, stage: 'proposal' })); v = readVault(files);
  put(personFile(v, { id: 'person-a1', name: 'agent.one', email: 'agent.one@twin.example.org', org: 'org-dec00001', type: 'agent', by: 'Owner A', at })); v = readVault(files);
  const d = { schema: 'crm.decision/1', org: 'org-dec00001', question: 'Rotate the key?', options: [{ id: 'yes', label: 'Yes, rotate', then: 'a new lane' }, { id: 'no', label: 'No' }], recommendation: 'yes', why: 'exposure', context: ['a line'], blocks: ['person-a1'], due: '2026-12-02' };
  files['crm/decisions/org-dec00001.json'] = JSON.stringify(d); v = readVault(files);
  assert.deepEqual(check(v), []);
  assert.equal(decisionFor(v, 'org-dec00001').question, 'Rotate the key?');
  assert.deepEqual(decisionGraph(v, 'org-dec00001').blocks.map((b) => b.name), ['agent.one']);
  // With no stage marked done, the answer is recorded and the lead stays (a decision is not a deal won: cl-1.crm.ontologist).
  const kept = answerFiles(v, 'org-dec00001', { option: 'yes', by: 'Owner A', at });
  assert.deepEqual(kept.map((f) => f.path), ['crm/decisions/org-dec00001.json']);
  // A vault whose Done stage is marked moves the item there, as Dinis asked.
  const st = JSON.parse(files['crm/stages.json']);
  files['crm/stages.json'] = JSON.stringify({ ...st, stages: st.stages.map((x) => (x.id === 'won' ? { ...x, name: 'Done', done: true } : x)) }); v = readVault(files);
  const out = answerFiles(v, 'org-dec00001', { option: 'yes', note: 'go', by: 'Owner A', at });
  assert.deepEqual(out.map((f) => f.path), ['crm/decisions/org-dec00001.json', 'crm/leads/org-dec00001.json']);
  assert.deepEqual(out[0].record.answer, { option: 'yes', note: 'go', by: 'Owner A', at });
  assert.equal(out[1].record.stage, 'won'); assert.match(out[1].record.next_step, /^Decided: Yes, rotate/);
  for (const f of out) files[f.path] = f.text; v = readVault(files);
  assert.deepEqual(check(v), []);
  assert.throws(() => answerFiles(v, 'org-dec00001', { option: 'maybe', by: 'Owner A', at }), /unknown option/);
  files['crm/decisions/org-dec00001.json'] = JSON.stringify({ ...d, recommendation: 'later', options: [{ id: 'yes', label: 'Y' }] });
  assert.ok(check(readVault(files)).some((e) => /2 to 6 options/.test(e)));
});

test('agent mail (EmailFS-lite): mailboxes by dotted alias, the twin left alone, threads by In-Reply-To and References', async () => {
  // Agreed with cl-1.conductor.crm on 1 Dec 2026. Made-up messages only. By cl-1.crm.vault-app@SovereignWebsite.dinis.
  const { emailThreads, parseEml } = await import('../model/crm.mjs');
  const eml = ({ from, to, n, slug, date, subject, irt = '', refs = '', kind = 'task' }) => [
    `From: ${from} <${from}@vault.sgraph.ai>`, `To: ${to} <${to}@vault.sgraph.ai>`, `Date: ${date}`, `Subject: ${subject}`,
    `Message-ID: <${n}-${slug}.${from}@vault.sgraph.ai>`, ...(irt ? [`In-Reply-To: ${irt}`] : []), ...(refs ? [`References: ${refs}`] : []),
    `X-EmailFS-Kind: ${kind}`, 'Content-Type: text/plain; charset=utf-8', '', `Made up: ${subject}`, ''].join('\r\n');
  const q = eml({ from: 'dinis.human', to: 'conductor.crm', n: '001', slug: 'hot-list', date: 'Mon, 01 Dec 2026 09:00:00 +0000', subject: 'Hot list for today?' });
  const a = eml({ from: 'conductor.crm', to: 'dinis.human', n: '001', slug: 're-hot-list', date: 'Mon, 01 Dec 2026 09:30:00 +0000', subject: 'Re: Hot list for today?', irt: '<001-hot-list.dinis.human@vault.sgraph.ai>', refs: '<001-hot-list.dinis.human@vault.sgraph.ai>', kind: 'reply' });
  const b = eml({ from: 'dinis.human', to: 'conductor.crm', n: '002', slug: 're-re-hot-list', date: 'Mon, 01 Dec 2026 10:00:00 +0000', subject: 'Re: Hot list for today?', refs: '<001-hot-list.dinis.human@vault.sgraph.ai> <001-re-hot-list.conductor.crm@vault.sgraph.ai>', kind: 'reply' });
  const other = eml({ from: 'vault-app.crm', to: 'conductor.crm', n: '001', slug: 'inbox-viewer', date: 'Mon, 01 Dec 2026 11:00:00 +0000', subject: 'Inbox viewer ready' });
  const files = {
    'mail/conductor.crm/done/001-hot-list.eml': q,
    'mail/dinis.human/outbox/conductor.crm/001-hot-list.eml': q,
    'mail/dinis.human/inbox/001-re-hot-list.eml': a,
    'mail/conductor.crm/outbox/dinis.human/001-re-hot-list.eml': a,
    'mail/mailroom/conductor.crm/002-re-re-hot-list.eml': b,
    'mail/dinis.human/outbox/conductor.crm/002-re-re-hot-list.eml': b,
    'mail/conductor.crm/inbox/001-inbox-viewer.eml': other,
    'mail/conductor.crm/inbox/001-inbox-viewer.eml.sig': JSON.stringify({ signature: 'c2ln', fingerprint: 'sha256:f37df472ee4f834c' }),
    // the mail twin's own folders, and a folder with no dot, are not mailboxes
    'mail/mailbox.json': JSON.stringify({ address: 'demo@example.org' }),
    'mail/threads/t-1.json': JSON.stringify({ id: 't-1', subject: 'twin thread' }),
    'mail/raw/messages/m-1.json': JSON.stringify({ id: 'm-1' }),
    'mail/nodot/inbox/001-x.eml': q,
  };
  const v = readVault(files);
  assert.deepEqual(Object.keys(v.mailboxes).sort(), ['conductor.crm', 'dinis.human']);
  const c = v.mailboxes['conductor.crm'];
  assert.deepEqual([c.waiting.length, c.inbox.length, c.done.length, Object.keys(c.outbox)], [1, 1, 1, ['dinis.human']]);
  assert.equal(c.inbox[0].sig.fingerprint, 'sha256:f37df472ee4f834c');
  assert.equal(c.done[0].message_id, '<001-hot-list.dinis.human@vault.sgraph.ai>');
  assert.equal(c.done[0].kind, 'task');
  assert.equal(v.threads.length, 1, 'the twin is read as before');
  assert.deepEqual(checkCrm(v), []);
  const th = emailThreads(v);
  assert.deepEqual(th.map((x) => [x.subject, x.messages.length]), [['Inbox viewer ready', 1], ['Hot list for today?', 3]]);
  assert.deepEqual(th[1].messages.map((m) => m.folder), ['done', 'inbox', 'waiting'], "each message once, the recipient's copy first");
  assert.deepEqual(th[1].people.sort(), ['conductor.crm', 'dinis.human']);
  assert.deepEqual(parseEml('Subject: a\r\n  folded\r\nSubject: second\r\n\r\nbody').headers, { subject: 'a folded' });
  assert.deepEqual(readVault({}).mailboxes, {});
});

test('agent mail SEND: the mailroom copy and the outbox copy, numbering, ids with the sender, replies thread, refusals', async () => {
  // EmailFS-lite in the CRM team vault (Dinis, 1 Dec 2026). Made-up text only. By cl-1.crm.vault-app@SovereignWebsite.dinis.
  const { sendFiles, mailSlug, emailThreads } = await import('../model/crm.mjs');
  const at = '2026-12-01T13:00:00Z';
  let files = {};
  const add = (fs) => { for (const f of fs) files[f.path] = f.text; return fs; };
  const [a, b] = add(sendFiles(readVault(files), { from: 'dinis.human', to: 'vault-app.crm', subject: 'Does the inbox work?', text: 'Made up: a first message.', at }));
  assert.equal(a.path, 'mail/mailroom/vault-app.crm/001-does-the-inbox-work.eml');
  assert.equal(b.path, 'mail/dinis.human/outbox/vault-app.crm/001-does-the-inbox-work.eml');
  assert.equal(a.text, b.text);
  assert.equal(a.message_id, '<001-does-the-inbox-work.dinis.human@vault.sgraph.ai>');
  assert.match(a.text, /^From: dinis\.human <dinis\.human@vault\.sgraph\.ai>\r\nTo: vault-app\.crm <vault-app\.crm@vault\.sgraph\.ai>\r\nDate: Tue, 01 Dec 2026 13:00:00 \+0000\r\n/);
  // a second message to the same mailbox counts on
  const [c] = add(sendFiles(readVault(files), { from: 'dinis.human', to: 'vault-app.crm', subject: 'And again', text: 'Two.', at }));
  assert.equal(c.path, 'mail/mailroom/vault-app.crm/002-and-again.eml');
  // DELIVER (the recipient moves it to its inbox), then a reply threads to it
  files['mail/vault-app.crm/inbox/001-does-the-inbox-work.eml'] = files[a.path]; delete files[a.path];
  const [r] = add(sendFiles(readVault(files), { from: 'vault-app.crm', to: 'dinis.human', subject: 'Re: Does the inbox work?', text: 'Yes, it does.', in_reply_to: a.message_id, from_alias: 'cl-1.crm.vault-app@SovereignWebsite.dinis', at }));
  assert.equal(r.path, 'mail/mailroom/dinis.human/001-re-does-the-inbox-work.eml');
  assert.match(r.text, /\r\nIn-Reply-To: <001-does-the-inbox-work\.dinis\.human@vault\.sgraph\.ai>\r\nReferences: <001-does-the-inbox-work\.dinis\.human@vault\.sgraph\.ai>\r\nX-EmailFS-From-Alias: cl-1\.crm\.vault-app@SovereignWebsite\.dinis\r\nX-EmailFS-Kind: reply\r\n/);
  const v = readVault(files);
  assert.deepEqual(checkCrm(v), []);
  const th = emailThreads(v).find((t) => t.subject === 'Does the inbox work?');
  assert.equal(th.messages.length, 2);
  assert.equal(mailSlug('Re: Ça va? A very long subject with many many words'), 'ca-va-a-very-long-subject');
  // refusals
  const v2 = readVault(files);
  assert.throws(() => sendFiles(v2, { from: 'dinis', to: 'vault-app.crm', subject: 's', text: 't', at }), /not a mailbox name/);
  assert.throws(() => sendFiles(v2, { from: 'dinis.human', to: 'dinis.human', subject: 's', text: 't', at }), /someone else/);
  assert.throws(() => sendFiles(v2, { from: 'dinis.human', to: 'vault-app.crm', subject: '', text: 't', at }), /subject/);
  assert.throws(() => sendFiles(v2, { from: 'dinis.human', to: 'vault-app.crm', subject: 's', text: '  ', at }), /text/);
  assert.throws(() => sendFiles(v2, { from: 'dinis.human', to: 'vault-app.crm', subject: 's', text: 'k1.' + 'A'.repeat(80), at }), /key/);
  assert.throws(() => sendFiles(v2, { from: 'dinis.human', to: 'vault-app.crm', subject: 's', text: 't', in_reply_to: '<nope@x>', at }), /no message/);
  const inj = sendFiles(v2, { from: 'dinis.human', to: 'vault-app.crm', subject: 'a\r\nBcc: x@evil.example', text: 't', at })[0].text;
  assert.ok(!/\r\nBcc:/.test(inj.split('\r\n\r\n')[0]), 'no header can be injected through the subject');
});

test('reader checks as warnings to the ontologist spec, VAULT_SCHEMAS, ISO with fractional seconds (org-task0021)', async () => {
  // To cl-1.crm.ontologist's spec (2026-12-01-reader-checks-spec.md). By cl-1.crm.vault-app@SovereignWebsite.dinis.
  const { crmWarnings, VAULT_SCHEMAS, WRITABLE_SCHEMAS, isoSeconds, actionFile, followUps, timeline } = await import('../model/crm.mjs');
  const { CRM_SCHEMAS } = await import('../site/vault.js');
  assert.deepEqual(Object.keys(VAULT_SCHEMAS), ['crm.vault/1', 'crm.demo/1', 'demo.twin/1', 'crm.personal/1']); // crm.personal/1 from org-task0036
  assert.deepEqual(WRITABLE_SCHEMAS, ['crm.vault/1', 'crm.demo/1']);
  assert.deepEqual(CRM_SCHEMAS, WRITABLE_SCHEMAS);
  const j = (o) => JSON.stringify(o);
  const files = {
    'manifest.json': j({ schema: 'crm.future/9' }),
    'orgs/o1/org.json': j({ schema: 'crm.org/1', id: 'o1', name: 'Example Org', kind: 'partner' }),
    'orgs/o2.json': j({ schema: 'crm.thing/1', id: 'o2', kind: 'friend' }),
    'orgs/bad id.json': j({ schema: 'crm.org/1', id: 'bad id', name: 'Spaces' }),
    'people/p1.json': j({ schema: 'crm.person/1', id: 'p1', name: 'Pat', org: 'o1', type: 'team' }),
    'people/p2.json': j({ schema: 'crm.person/1', id: 'p2', org: 'o9', type: 'robot' }),
    'crm/actions/a1.json': j({ schema: 'crm.action/1', id: 'a1', org: 'o1', kind: 'email', direction: 'out', at: '2026-11-20T10:00:00.123Z', by: 'A', summary: 'fractional seconds are fine' }),
    'crm/actions/a2.json': j({ schema: 'crm.action/1', id: 'a2', org: 'o1', kind: 'fax', direction: 'sideways', at: 'last Tuesday', by: '', summary: ' ' }),
  };
  const v = readVault(files);
  const w = crmWarnings(v);
  const want = [
    'manifest: schema crm.future/9 is not one this version knows',
    'company o2: schema is not crm.org/1', 'company o2: no name', 'company o2: kind is not prospect, customer, investor, partner, event, community, other',
    'company bad id: id is not a plain id',
    'person p2: no name', 'person p2: no such company o9; they show on no company page', 'person p2: type is not team, agent, synthetic, member',
    'action a2: kind is not email, linkedin, call, meeting, message, note', 'action a2: direction is not out, in or none',
    'action a2: at is not yyyy-mm-dd or an ISO time; it sorts as the oldest', 'action a2: no by', 'action a2: no summary',
  ];
  for (const x of want) assert.ok(w.includes(x), `missing warning: ${x}\n${w.join('\n')}`);
  assert.ok(!w.some((x) => /\ba1\b|person p1|company o1\b/.test(x)), 'complete records raise nothing');
  assert.equal(w.length, want.length, w.join('\n'));
  assert.equal(timeline(v, 'o1').at(-1).id, 'a2', 'a bad at sorts as the oldest, and still shows');
  assert.equal(followUps(v, Date.UTC(2026, 11, 1)).filter((f) => f.action === 'a1').length, 1, 'fractional seconds still count in follow-ups');
  assert.equal(isoSeconds('2026-12-01T13:00:00.456Z'), '2026-12-01T13:00:00Z');
  const [f] = actionFile(v, { id: 'a4', org: 'o1', kind: 'note', direction: 'none', at: '2026-12-01T13:00:00.456Z', by: 'A', summary: 'written', logged_at: '2026-12-01T13:00:01.999Z' });
  assert.equal(f.record.at, '2026-12-01T13:00:00Z', 'written in whole seconds');
  assert.equal(f.record.logged_at, '2026-12-01T13:00:01Z');
  assert.throws(() => actionFile(v, { id: 'a5', org: 'o1', kind: 'note', direction: 'none', at: '2026-12-01', by: 'A', summary: 's', logged_at: '2026-12-01T13:00:00+01:00' }), /ISO time/, 'offsets other than Z stay refused');
});

test("readAll reads a vault's files a pool at a time, in the walk's order (org-task0034, QA-005)", async () => {
  // A stand-in for the vault library: folders load on demand, getFile resolves after a delay that varies per file.
  // By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026.
  const { readAll } = await import('../site/vault.js');
  const tree = { '/': ['manifest.json', 'orgs/', 'people/', 'index.html'], '/orgs': [], '/people': [] };
  for (let i = 0; i < 30; i++) tree['/orgs'].push(`o${String(i).padStart(2, '0')}.json`);
  for (let i = 0; i < 20; i++) tree['/people'].push(`p${String(i).padStart(2, '0')}.json`);
  let live = 0, peak = 0, loaded = [];
  const fake = {
    needsLoading: (p) => p !== '/' && !loaded.includes(p),
    loadSubTreeOnDemand: async (p) => { loaded.push(p); },
    listFolder: (p) => tree[p].map((n) => (n.endsWith('/') ? { name: n.slice(0, -1), type: 'folder' } : { name: n, type: 'file' })),
    getFile: async (folder, name) => {
      live++; peak = Math.max(peak, live);
      await new Promise((r) => setTimeout(r, 5 + ((name.charCodeAt(1) * 7 + name.length) % 11)));
      live--;
      return new TextEncoder().encode(JSON.stringify({ at: folder, name }));
    },
  };
  const t0 = Date.now();
  const out = await readAll(fake, { pool: 8 });
  const keys = Object.keys(out);
  assert.equal(keys.length, 51, 'every .json file, not index.html');
  assert.deepEqual(keys, ['manifest.json', ...tree['/orgs'].map((n) => 'orgs/' + n), ...tree['/people'].map((n) => 'people/' + n)], "the walk's order");
  assert.deepEqual(JSON.parse(out['people/p07.json']), { at: '/people', name: 'p07.json' });
  assert.ok(peak > 1 && peak <= 8, `reads overlap, at most the pool at once (peak ${peak})`);
  assert.ok(Date.now() - t0 < 51 * 5, 'faster than one at a time');
  await assert.rejects(readAll(fake, { limit: 10 }), /more than 10 files/);
  const one = await readAll(fake, { pool: 1 });
  assert.deepEqual(Object.keys(one), keys, 'the same map with a pool of one');
});

test('readAll batch-prefetches trees and blobs where the vault library offers batchLoad (org-task0034)', async () => {
  // A stand-in shaped like sg-vault v0.2.3: nodes with _tree_id until loaded, an object store with batchLoad and a cache.
  // By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026.
  const { readAll } = await import('../site/vault.js');
  const nodes = { '/': { type: 'folder', _loaded: true, children: {} } };
  const subtrees = {};
  for (let i = 0; i < 60; i++) {
    const id = `org-${i}`;
    nodes['/'].children[id] = { type: 'folder', children: {}, _tree_id: `tree-${i}`, _loaded: false };
    subtrees[`tree-${i}`] = { [`${id}.json`]: `blob-${i}`, 'notes.md': `blob-n${i}`, 'photo.png': `blob-p${i}` };
  }
  const cache = new Set(), batches = [];
  let atOnce = 0, maxAtOnce = 0;
  let singleLoads = 0;
  const loadObj = async (id) => { if (!cache.has(id)) { singleLoads++; cache.add(id); } };
  const find = (path) => path === '/' ? nodes['/'] : nodes['/'].children[path.slice(1)];
  const fake = {
    _findNode: find,
    _objectStore: { batchLoad: async (ids) => { batches.push(ids.length); atOnce++; maxAtOnce = Math.max(maxAtOnce, atOnce); await new Promise((r) => setTimeout(r, 5)); atOnce--; for (const id of ids) cache.add(id); return new Map(); } },
    needsLoading: (p) => { const n = find(p); return !!n && n._loaded === false && !!n._tree_id; },
    loadSubTreeOnDemand: async (p) => { const n = find(p); await loadObj(n._tree_id); for (const [name, blob] of Object.entries(subtrees[n._tree_id])) n.children[name] = { type: 'file', blob_id: blob, size: 10 }; n._loaded = true; delete n._tree_id; },
    listFolder: (p) => Object.entries(find(p).children).map(([name, c]) => ({ name, type: c.type })),
    getFile: async (folder, name) => { const f = find(folder).children[name]; await loadObj(f.blob_id); return JSON.stringify({ blob: f.blob_id }); },
  };
  const out = await readAll(fake, { pool: 8 });
  assert.equal(Object.keys(out).length, 120, 'the .json and .md files, not the .png');
  assert.deepEqual(Object.keys(out).slice(0, 2), ['org-0/org-0.json', 'org-0/notes.md'], 'depth-first order');
  assert.deepEqual(batches, [50, 10, 50, 50, 20], 'the 60 trees, then the 120 blobs, in chunks of 50 (org-task0034, chunks in parallel)');
  assert.ok(maxAtOnce > 1 && maxAtOnce <= 4, `chunks go up to 4 at a time, saw ${maxAtOnce}`);
  assert.equal(singleLoads, 0, 'every tree and blob came from the prefetch');
  assert.equal(JSON.parse(out['org-59/org-59.json']).blob, 'blob-59');
});

test('the personal vault: first files, checks, keychain, browsers, sealed keys only from a listed browser (org-task0036)', async () => {
  // Made-up keys, built from parts so nothing key-shaped sits in this file. By cl-1.crm.vault-app@SovereignWebsite.dinis.
  const C = await import('../model/crm.mjs');
  const at = '2026-12-01T14:00:00.250Z';
  const fp = (c) => 'sha256:' + c.repeat(16), madeKey = (c) => ['made', 'up', c.repeat(6)].join('-');
  const laptop = { fp: fp('a'), enc_fp: fp('b'), label: 'Laptop, Chrome (made up)', passkey: true };
  const phone = { fp: fp('c'), enc_fp: fp('d'), label: 'Phone, Safari (made up)' };
  const files = Object.fromEntries(C.personalVaultFiles({ owner: 'Pat Example', at, browser: laptop,
    vaults: [{ id: 'abcd1234', name: 'CRM team', role: 'team', key: madeKey('t') }, { id: 'efgh5678', name: 'My CRM', role: 'personal', key: madeKey('p') }],
    token: madeKey('s'), settings: { last_vault: 'abcd1234', theme: 'dark', junk: 1 } }).map((f) => [f.path, f.text]));
  assert.deepEqual(Object.keys(files).sort(), ['keys/tokens.json', 'keys/vaults.json', 'manifest.json', 'me/browsers.json', 'settings.json']);
  assert.deepEqual(C.checkPersonal(files), []);
  let p = C.readPersonal(files);
  assert.equal(p.manifest.created_at, '2026-12-01T14:00:00Z', 'whole seconds');
  assert.deepEqual(p.keychain.vaults.map((v) => v.role), ['team', 'crm'], "the old 'personal' role is written as 'crm'");
  assert.deepEqual(JSON.parse(files['settings.json']), { schema: 'crm.settings/1', last_vault: 'abcd1234', theme: 'dark' });
  assert.equal(C.VAULT_SCHEMAS['crm.personal/1'].writable, false, 'never treated as a CRM vault');
  // sealed keys: only from a browser on the list
  assert.equal(C.acceptsSealedFrom(p, laptop.fp), true);
  assert.equal(C.acceptsSealedFrom(p, phone.fp), false, 'a browser not on the list is refused');
  // add a browser, then revoke the first
  files['me/browsers.json'] = C.browserFile(p, { add: phone, by_fp: laptop.fp, at }).text; p = C.readPersonal(files);
  assert.equal(C.acceptsSealedFrom(p, phone.fp), true);
  assert.equal(p.browsers.browsers[1].added_by_fp, laptop.fp);
  assert.throws(() => C.browserFile(p, { add: phone, by_fp: laptop.fp, at }), /already on the list/);
  assert.throws(() => C.browserFile(p, { add: { ...phone, fp: fp('e') }, by_fp: fp('f'), at }), /only a browser on this vault's list/);
  files['me/browsers.json'] = C.browserFile(p, { revoke: laptop.fp, by_fp: phone.fp, at }).text; p = C.readPersonal(files);
  assert.equal(C.browserActive(p, laptop.fp), false, 'a revoked browser is no longer active');
  assert.equal(C.acceptsSealedFrom(p, laptop.fp), false, 'nor accepted as a sealer');
  assert.throws(() => C.browserFile(p, { revoke: phone.fp, by_fp: phone.fp, at }), /last browser/);
  assert.throws(() => C.browserFile(p, { add: { ...phone, fp: fp('9') }, by_fp: laptop.fp, at }), /only a browser on this vault's list/, 'a revoked browser cannot change the list');
  // keychain: replace by id, remove
  files['keys/vaults.json'] = C.keychainFile(p, { add: [{ id: 'abcd1234', name: 'CRM team', role: 'team', key: madeKey('u') }, { id: 'ijkl9012', role: 'twin', key: madeKey('w') }], remove: ['efgh5678'], at }).text;
  p = C.readPersonal(files);
  assert.deepEqual(p.keychain.vaults.map((v) => v.id), ['abcd1234', 'ijkl9012']);
  assert.deepEqual(C.checkPersonal(files), []);
  assert.throws(() => C.keychainFile(p, { add: [{ id: 'NOPE', role: 'team', key: 'x' }], at }), /not a vault id/);
  // recovery: every listed browser is lost; a fresh browser opened the vault with the recovery key and adds itself
  const fresh = { fp: fp('7'), enc_fp: fp('8'), label: 'New laptop (made up)' };
  assert.throws(() => C.browserFile(p, { add: fresh, by_fp: fresh.fp, at }), /only a browser on this vault's list/, 'not without recovery');
  files['me/browsers.json'] = C.browserFile(p, { add: fresh, recovery: true, at }).text;
  const rec = C.readPersonal(files).browsers.browsers.find((b) => b.fp === fresh.fp);
  assert.equal(rec.recovered_at, '2026-12-01T14:00:00Z'); assert.equal(rec.added_by_fp, undefined);
  assert.equal(C.browserActive(C.readPersonal(files), fresh.fp), true);
  assert.deepEqual(C.checkPersonal(files), []);
  assert.throws(() => C.browserFile(C.readPersonal(files), { revoke: phone.fp, recovery: true, at }), /recovery only adds/);
  files['me/browsers.json'] = C.browserFile(C.readPersonal(files), { revoke: phone.fp, by_fp: fresh.fp, at }).text;
  assert.equal(C.browserActive(C.readPersonal(files), phone.fp), false, 'once listed, the recovered browser removes the lost one');
  // checks never quote a key or a token
  const broken = { ...files, 'keys/vaults.json': JSON.stringify({ schema: 'crm.keychain/1', vaults: [{ id: 'abcd1234', role: 'boss', key: madeKey('q'), added_at: 'soon' }] }), 'keys/tokens.json': JSON.stringify({ schema: 'crm.tokens/1', sg_send: { token: madeKey('z') } }) };
  const errs = C.checkPersonal(broken);
  assert.ok(errs.length >= 3, errs.join('\n'));
  assert.ok(!errs.some((x) => x.includes('made-up')), 'no key or token in a message');
  assert.throws(() => C.personalVaultFiles({ owner: '', at, browser: laptop }), /owner/);
  assert.throws(() => C.personalVaultFiles({ owner: 'Pat', at, browser: { ...laptop, fp: 'nope' } }), /fingerprint/);
});

test('a personal vault keeps each browser\'s public keys (crm.browsers/1 sign, encrypt; patch R) and checks their shape', async () => {
  // Made-up PEMs, built from parts (the leak scan's public-key rule fires on a literal header). By cl-1.crm.vault-app, 1 Dec 2026.
  const { personalVaultFiles, browserFile, readPersonal, checkPersonal } = await import('../model/crm.mjs');
  const dash = '-'.repeat(5), pem = (b) => `${dash}BEGIN PUBLIC KEY${dash}\n${b}\n${dash}END PUBLIC KEY${dash}\n`;
  const fp = (c) => 'sha256:' + c.repeat(16), at = '2026-12-01T15:00:00Z';
  const files = personalVaultFiles({ owner: 'Pat', at, browser: { fp: fp('a'), enc_fp: fp('b'), label: 'A', sign: pem('QUFB'), encrypt: pem('QkJC') } });
  const asMap = (fs) => Object.fromEntries(fs.map((f) => [f.path, f.text]));
  const m = asMap(files), p = readPersonal(m);
  assert.equal(p.browsers.browsers[0].sign, pem('QUFB'));
  assert.equal(p.browsers.browsers[0].encrypt, pem('QkJC'));
  assert.deepEqual(checkPersonal(m), []);
  const added = browserFile(p, { add: { fp: fp('c'), enc_fp: fp('d'), label: 'B', sign: pem('Q0ND') }, by_fp: fp('a'), at });
  assert.equal(JSON.parse(added.text).browsers[1].sign, pem('Q0ND'));
  assert.equal(JSON.parse(added.text).browsers[1].encrypt, undefined, 'only what was given');
  const bad = { ...m, 'me/browsers.json': m['me/browsers.json'].replace(JSON.stringify(pem('QUFB')).slice(1, -1), 'not a key') };
  assert.ok(checkPersonal(bad).some((e) => /sign is not a public key/.test(e)), checkPersonal(bad).join('; '));
});

test('crmWarnings: a person with a blank company is not known yet, not a wrong company (conductor, 16 Dec 2026)', async () => {
  const crm = await import('../model/crm.mjs');
  const j = (x) => JSON.stringify(x);
  const files = {
    'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
    'orgs/o1.json': j({ schema: 'crm.org/1', id: 'o1', name: 'Example (made up)', kind: 'customer' }),
    'people/p1.json': j({ schema: 'crm.person/1', id: 'p1', name: 'Pat Example', org: 'o1' }),
    'people/p2.json': j({ schema: 'crm.person/1', id: 'p2', name: 'Sam Example', org: '' }),
    'people/p3.json': j({ schema: 'crm.person/1', id: 'p3', name: 'Kim Example' }),
    'people/p4.json': j({ schema: 'crm.person/1', id: 'p4', name: 'Lee Example', org: 'o9' }),
  };
  const w = crm.crmWarnings(crm.readVault(files));
  assert.ok(!w.some((x) => /person p[23]:/.test(x)), w.join('; '));
  assert.ok(w.includes('person p4: no such company o9; they show on no company page'), w.join('; '));
});
