// Plain https links in refs (slice 3 of the outside team's requests; signed record 2026-12-04__crm-feature-requests-final,
// item 3): only https:, escaped, rel="noopener noreferrer", never fetched. All data and hosts are made up (example.org
// and example.com are reserved for examples). By cl-8.crm.vault-share@dinis, 4 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../model/crm.mjs';
import * as CRUD from '../site/crud.mjs';

const AT = (h) => `2026-12-04T${String(h).padStart(2, '0')}:00:00Z`;

test('only https: is a link; every other scheme, credentials, spaces, quotes and brackets are refused', () => {
  assert.deepEqual(M.parseHttpsRef('https://example.org/a?b=1&c=2#d'), { kind: 'https', url: 'https://example.org/a?b=1&c=2#d' });
  assert.equal(M.parseHttpsRef('https://EXAMPLE.org').url, 'https://example.org/');
  for (const bad of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:text/html,<b>x</b>', 'http://example.org', 'ftp://example.org', 'vbscript:x', 'file:///etc/hosts',
    '//example.org', 'https:example.org', 'HTTPS://example.org', ' https://example.org', 'https://example.org/a b', 'https://example.org/"onmouseover="x', "https://example.org/'x",
    'https://example.org/<script>', 'https://user:pass@example.org/', 'https://user@example.org/', 'https://', 'https://exa\nmple.org', 'https://example.org/é', 'https://example.org/a\\b',
    'https://' + 'a'.repeat(2000), '', null, undefined]) assert.equal(M.parseHttpsRef(bad), null, String(bad));
});

test('a record ref is any ref or an https link; commit trailers and decision targets stay strict', () => {
  assert.equal(M.parseRecordRef('crm:abcd1234/task/t-1').kind, 'crm');
  assert.equal(M.parseRecordRef('https://example.org/').kind, 'https');
  assert.equal(M.parseRecordRef('http://example.org/'), null);
  assert.equal(M.parseRef('https://example.org/'), null, 'parseRef (trailers, objectives, decision targets) does not take links');
});

test('links typed one per line: checked, de-duplicated; a bad one is named; the other refs stay', () => {
  assert.deepEqual(M.httpsLinks('https://example.org/a\n\n  https://example.com/b  \nhttps://example.org/a'), ['https://example.org/a', 'https://example.com/b']);
  assert.throws(() => M.httpsLinks('https://example.org/a\njavascript:alert(1)'), /"javascript:alert\(1\)" is not a plain https link/);
  assert.deepEqual(M.withLinks(['crm:abcd1234/task/t-1', 'https://example.org/old'], ['https://example.org/new']), ['crm:abcd1234/task/t-1', 'https://example.org/new']);
});

function vault() {
  const files = Object.fromEntries(M.newVaultFiles({ owner: 'Pat Maker', at: AT(6), name: 'Made up' }).map((f) => [f.path, f.text]));
  let v = M.readVault(files);
  const put = (fs) => { for (const f of fs) files[f.path] = f.text; v = M.readVault(files); return fs; };
  put(M.companyFiles(v, { id: 'o-madeup01', name: 'Made Up Ltd', owner: 'Pat Maker', at: AT(6) }));
  put(M.initiativeFile(v, { id: 'i-madeup01', title: 'Made-up outreach', owner: 'Pat Maker', stage: 'open', at: AT(6) }));
  return { get v() { return v; }, put };
}
let n = 0; const newId = (p) => `${p}-made${String(++n).padStart(4, '0')}`;

test('tasks, initiatives and leads take links by edit; history names "refs"; no warnings; a stage change keeps them', () => {
  const x = vault();
  const [t] = x.put(M.newTaskFiles(x.v, { title: 'A made-up task', newId, by: 'Pat Maker', at: AT(7) }));
  const [e] = x.put(M.editTaskFiles(x.v, t.record.id, { links: 'https://example.org/brief' }, { by: 'Pat Maker', at: AT(8) }));
  assert.deepEqual(e.record.refs, ['https://example.org/brief']); assert.deepEqual(e.record.history.at(-1).fields, ['refs']);
  assert.throws(() => M.editTaskFiles(x.v, t.record.id, { links: 'javascript:alert(1)' }, { by: 'Pat Maker', at: AT(9) }), /not a plain https link/);
  assert.throws(() => M.editTaskFiles(x.v, t.record.id, { links: 'https://example.org/brief' }, { by: 'Pat Maker', at: AT(9) }), /nothing changed/);
  const [i] = x.put(M.editInitiativeFiles(x.v, 'i-madeup01', { links: 'https://example.com/plan' }, { by: 'Pat Maker', at: AT(9) }));
  assert.deepEqual(i.record.refs, ['https://example.com/plan']);
  const ini = x.v.initiatives[0]; x.put(M.initiativeFile(x.v, { ...ini, stage: 'parked', at: AT(10) }));
  assert.deepEqual(x.v.initiatives[0].refs, ['https://example.com/plan'], 'a stage change keeps refs');
  x.put(M.leadEditFile(x.v, 'o-madeup01', { stage: x.v.stages[0].id, owner: 'Pat Maker', links: 'https://example.org/lead', at: AT(11) }));
  assert.deepEqual(x.v.leads.find((l) => l.org === 'o-madeup01').refs, ['https://example.org/lead']);
  x.put(M.leadEditFile(x.v, 'o-madeup01', { stage: x.v.stages[0].id, owner: 'Pat Maker', at: AT(12) }));
  assert.deepEqual(x.v.leads.find((l) => l.org === 'o-madeup01').refs, ['https://example.org/lead'], 'links not given: refs unchanged');
  assert.deepEqual(M.checkCrm(x.v), []);
  assert.deepEqual(M.crmWarnings(x.v).filter((w) => /refs|not a ref/.test(w)), []);
  x.put(M.editTaskFiles(x.v, t.record.id, { title: 'A made-up task, renamed' }, { by: 'Pat Maker', at: AT(13) }));
  assert.deepEqual(x.v.tasks.find((q) => q.id === t.record.id).refs, ['https://example.org/brief'], 'an edit without links keeps them');
});

test('the page: an https ref is an escaped link with rel="noopener noreferrer" and no referrer; other refs are text; nothing loads', () => {
  const html = CRUD.linksSection({ refs: ['https://example.org/a?b=1&c=2', 'crm:abcd1234/task/t-1', 'javascript:alert(1)'] });
  assert.match(html, /<a href="https:\/\/example\.org\/a\?b=1&amp;c=2" rel="noopener noreferrer" referrerpolicy="no-referrer">https:\/\/example\.org\/a\?b=1&amp;c=2<\/a>/);
  assert.match(html, /<li class="mono small">crm:abcd1234\/task\/t-1<\/li>/);
  assert.ok(!/href="javascript/i.test(html) && (html.match(/<a /g) || []).length === 1, 'only the https ref is a link');
  assert.ok(!/<(img|iframe|link|script|object|embed)\b/i.test(html), 'no element that loads anything');
  assert.equal(CRUD.linksSection({}), '');
  assert.match(CRUD.taskEditSection({ people: [], initiatives: [] }, { id: 't-1', title: 'x', stage: 'asked', refs: ['crm:abcd1234/task/t-2', 'https://example.org/z'] }), /<textarea id="te-links"[^>]*>https:\/\/example\.org\/z<\/textarea>/);
});
