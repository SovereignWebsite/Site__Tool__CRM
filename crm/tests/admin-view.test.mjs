// F1(a): the Admin page's markup and mappings (crm/site/admin-view.mjs). By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as AD from '../site/admin-view.mjs';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

test('folders: two levels, files by kind, what the CRM reads there', () => {
  const f = AD.folderMap(['manifest.json', 'crm/tasks/a.json', 'crm/tasks/b.json', 'crm/holders.json', 'days/2026-12-15/people/ada/record.json', 'days/2026-12-15/people/ada/debrief.md', 'notes.txt']);
  const by = Object.fromEntries(f.map((x) => [x.folder, x]));
  assert.equal(by['crm/tasks/'].json, 2); assert.equal(by['crm/tasks/'].reads, 'tasks (crm.task/1)');
  assert.equal(by['days/2026-12-15/'].json, 1); assert.equal(by['days/2026-12-15/'].md, 1); assert.match(by['days/2026-12-15/'].reads, /the days/);
  assert.equal(by['(top)'].json, 1); assert.equal(by['(top)'].other, 1);
  assert.equal(AD.readsFor('crm/holders.json'), 'who it was shared with (crm.holders/1)');
  assert.equal(AD.readsFor('elsewhere/x.json'), 'not read by the CRM');
});

test('days map to their folder, people and covering event, newest first', () => {
  const d = AD.dayMap([{ day: '2026-12-14', people: ['a'] }, { day: '2026-12-15', people: ['a', 'b'] }], [{ id: 'ev1', name: 'Made-up Summit', starts: '2026-12-15', ends: '2026-12-16' }, { id: 'days-2026-12-14', name: '14 Dec', starts: '2026-12-14', ends: '2026-12-14', derived: true }]);
  assert.deepEqual(d.map((x) => [x.day, x.folder, x.people.length, x.event.id, x.event.derived]), [['2026-12-15', 'days/2026-12-15/', 2, 'ev1', false], ['2026-12-14', 'days/2026-12-14/', 1, 'days-2026-12-14', true]]);
});

test('the page: browser vaults with the open one marked, links, holders, escaped; no key; the demo', () => {
  const h = AD.adminPage({ esc, vaultName: 'Made <up>', vaultId: 'v1', manifest: { twin: { vault: 'tw1' } }, holders: { holders: [{ name: 'Bo (made up)', kind: 'person', fp: 'sha256:1111111111111111' }, { name: 'note-taker', kind: 'agent' }] },
    browserVaults: [{ id: 'v1', name: 'Made <up>', role: 'crm' }, { id: 'p1', name: 'Mine', role: 'personal' }], paths: ['crm/tasks/a.json'], days: [], events: [] });
  assert.match(h, /<td>Made &lt;up&gt;<\/td><td class="mono small">v1<\/td><td>CRM vault<\/td><td>open now<\/td>/);
  assert.match(h, /your personal vault/);
  assert.match(h, /tw1/);
  assert.match(h, /Bo \(made up\) <span class="small muted">\(person\)<\/span>, note-taker <span class="small muted">\(agent\)<\/span>, and the owner/);
  assert.match(h, /No day folders/);
  assert.doesNotMatch(h, /sha256:|sgit_/);
  const d = AD.adminPage({ esc, demo: true, paths: ['manifest.json'] });
  assert.match(d, /it is built into this site/); assert.doesNotMatch(d, /its links/);
});
