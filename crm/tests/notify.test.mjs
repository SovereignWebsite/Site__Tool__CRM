// Notifications, slice 1 (crm/site/notify.mjs; signed record 2026-12-04__crm-feature-requests-final, item 1). All data
// below is made up. By cl-8.crm.vault-share@dinis, 4 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as NT from '../site/notify.mjs';

const SAM = 'p-sam00001', PAT = 'p-pat00001', JO = 'p-jo000001';
const SECRET = 'MADE-UP TEXT THAT MUST NEVER BE IN A NOTIFICATION';
const v = {
  people: [{ id: SAM, name: 'Sam Member' }, { id: PAT, name: 'Pat Maker' }, { id: JO, name: 'Jo Sample' }],
  comments: [
    { id: 'c1', on: { type: 'task', id: 't1' }, kind: 'comment', text: SECRET, by: 'Pat Maker', by_id: PAT, at: '2026-12-04T10:00:00Z', tagged: [SAM] },
    { id: 'c2', on: { type: 'task', id: 't2' }, kind: 'blocker', text: SECRET, by: 'Jo Sample', by_id: JO, at: '2026-12-04T11:00:00Z' }, // on Sam's task: Sam is told
    { id: 'c3', on: { type: 'initiative', id: 'i1' }, kind: 'call', text: SECRET, by: 'Pat Maker', by_id: PAT, at: '2026-12-04T12:00:00Z', call: { with: [SAM] } },
    { id: 'c4', on: { type: 'task', id: 't1' }, kind: 'comment', text: SECRET, by: 'Sam Member', by_id: SAM, at: '2026-12-04T13:00:00Z', tagged: [SAM] }, // Sam's own: left out
    { id: 'c5', on: { type: 'task', id: 't1' }, kind: 'comment', text: SECRET, by: 'Pat Maker', by_id: PAT, at: '2026-12-04T14:00:00Z', tagged: [JO] }, // not Sam
  ],
  tasks: [
    { id: 't1', title: SECRET, stage: 'accepted', owner: 'Jo Sample', owner_id: JO, tagged: [SAM], created_at: '2026-12-04T09:00:00Z',
      history: [{ stage: 'asked', owner: 'Pat Maker', at: '2026-12-04T09:00:00Z', by: 'Pat Maker' }, { stage: 'accepted', owner: 'Jo Sample', at: '2026-12-04T09:30:00Z', by: 'Jo Sample' }] },
    { id: 't2', title: SECRET, stage: 'accepted', owner: 'Sam Member', owner_id: SAM, created_at: '2026-12-04T08:00:00Z',
      history: [{ stage: 'accepted', owner: 'Sam Member', at: '2026-12-04T08:00:00Z', by: 'Pat Maker' }] }, // given to Sam by Pat
    { id: 't3', title: SECRET, stage: 'accepted', owner: 'Sam Member', owner_id: SAM, created_at: '2026-12-04T07:00:00Z',
      history: [{ stage: 'accepted', owner: 'Sam Member', at: '2026-12-04T07:00:00Z', by: 'Sam Member' }] }, // Sam took it: nothing
  ],
  initiatives: [{ id: 'i1', title: SECRET, owner: 'Pat Maker', owner_id: PAT, stage: 'open', tagged: [SAM], created_at: '2026-12-04T06:00:00Z', updated_at: '2026-12-04T06:00:00Z' }],
};

test('tags, a task given, a claim, a blocker and a call reach the person named, newest first; their own acts do not', () => {
  const list = NT.notificationsFor(v, SAM, { myName: 'Sam Member' });
  assert.deepEqual(list.map((n) => n.key), ['call:c3', 'blocker:c2', 'tag:c1', 'claimed:t1:2026-12-04T09:30:00Z', 'tag:task:t1', 'assigned:t2:2026-12-04T08:00:00Z', 'tag:initiative:i1']);
  assert.deepEqual(list.map((n) => n.kind), ['call', 'blocker', 'tag', 'claimed', 'tag', 'assigned', 'tag']);
  assert.equal(list.find((n) => n.key === 'blocker:c2').href, '#/task/t2');
  assert.equal(list.find((n) => n.key === 'call:c3').href, '#/initiative/i1');
});

test('a notification carries ids and a fixed label only, never a record\'s text or title', () => {
  const list = NT.notificationsFor(v, SAM, { myName: 'Sam Member' });
  const json = JSON.stringify(list);
  assert.ok(!json.includes(SECRET) && !json.includes('Pat Maker') && !json.includes('Jo Sample'));
  for (const n of list) assert.deepEqual(Object.keys(n).sort(), ['about', 'at', 'href', 'key', 'kind', 'label', 'ref']);
  const html = NT.notificationsSection(list, '');
  assert.ok(!html.includes(SECRET));
});

test('someone named nowhere gets nothing; no person or no vault gives an empty list', () => {
  assert.deepEqual(NT.notificationsFor(v, 'p-nobody01', {}), []);
  assert.deepEqual(NT.notificationsFor(v, null), []);
  assert.deepEqual(NT.notificationsFor(null, SAM), []);
});

test('new since last looked: kept as a time in this browser only, per vault and person', () => {
  const box = new Map(), storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, x) => box.set(k, String(x)) };
  const list = NT.notificationsFor(v, SAM, { myName: 'Sam Member' });
  assert.equal(NT.newCount(list, NT.lastSeen(storage, 'vault001', SAM)), 7);
  NT.markSeen(storage, 'vault001', SAM, '2026-12-04T10:30:00Z');
  assert.equal(NT.newCount(list, NT.lastSeen(storage, 'vault001', SAM)), 2); // the blocker at 11:00 and the call at 12:00
  assert.equal(NT.lastSeen(storage, 'vault002', SAM), ''); // another vault starts fresh
  assert.deepEqual([...box.values()], ['2026-12-04T10:30:00Z']); // only a time is kept
  assert.match(NT.todayLine(list, '2026-12-04T10:30:00Z'), /2 new notifications for you/);
  assert.equal(NT.todayLine(list, '2026-12-05T00:00:00Z'), '');
  const html = NT.notificationsSection(list, '2026-12-04T10:30:00Z');
  assert.equal((html.match(/>New</g) || []).length, 2);
  assert.match(NT.notificationsSection([], ''), /Nothing yet/);
  // A visit sees up to now, or up to the newest one shown if a clock put it later.
  assert.equal(NT.seenUpTo(list, '2026-12-04T10:30:00Z'), '2026-12-04T12:00:00Z');
  assert.equal(NT.seenUpTo(list, '2026-12-05T00:00:00Z'), '2026-12-05T00:00:00Z');
  assert.equal(NT.seenUpTo([], '2026-12-05T00:00:00Z'), '2026-12-05T00:00:00Z');
});

test('nothing about a deleted task or initiative', () => {
  const t2 = v.tasks.find((t) => t.id === 't2'), i1 = v.initiatives[0];
  const w = { ...v, tasks: v.tasks.filter((t) => t.id !== 't2'), initiatives: [], gone: { task: [{ ...t2, deleted: { at: '2026-12-04T15:00:00Z', by: 'Pat Maker' } }], initiative: [{ ...i1, deleted: { at: '2026-12-04T15:00:00Z', by: 'Pat Maker' } }] } };
  const keys = NT.notificationsFor(w, SAM, { myName: 'Sam Member' }).map((n) => n.key);
  assert.ok(!keys.includes('blocker:c2') && !keys.includes('call:c3') && !keys.includes('tag:initiative:i1') && !keys.includes('assigned:t2:2026-12-04T08:00:00Z'), keys.join(','));
  assert.ok(keys.includes('tag:c1'));
});
