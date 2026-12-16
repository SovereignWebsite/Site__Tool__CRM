// Tests for the /admin/team/ model (crm/admin/team.mjs), cl-1.crm.design's rules. cl-1.crm.admin-dev, 1 Dec 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { phase, waitWho, onDinis, ago, teamModel } from '../admin/team.mjs';

test('phase comes from the agent\'s own words', () => {
  assert.deepEqual(phase({ state: 'handing over', active: true }), ['handover', 'Handing over']);
  assert.deepEqual(phase({ state: 'items 1 to 5 done; stopped', active: true }), ['stopped', 'Stopped']);
  assert.deepEqual(phase({ state: 'standing by', active: true }), ['waiting', 'Waiting']);
  assert.deepEqual(phase({ state: 'active', active: true }), ['working', 'Working']);
  // f19 Slice B (PR #6): a quiet repository or an unstated state is not proof an agent stopped.
  assert.deepEqual(phase({ state: 'active', active: false, last_activity: '2026-11-20T00:00Z' }), ['unchecked', 'Quiet: no recent commit, session not checked']);
  assert.deepEqual(phase({ state: 'not stated', active: false }), ['unchecked', 'Nothing recorded']);
  assert.deepEqual(phase({ state: 'not stated', active: true, last_activity: '2026-12-01T00:00Z' }), ['unchecked', 'State not stated']);
  assert.deepEqual(phase({ state: 'working', active: true, session_status: 'archived' }), ['stopped', 'Stopped']);
});

test('waits are on Dinis or on agents', () => {
  assert.equal(waitWho({ what: 'Dinis: session links' }), 'Dinis');
  assert.equal(waitWho({ what: 'x', who: 'Dinis Cruz' }), 'Dinis Cruz');
  assert.ok(onDinis({ what: 'Dinis Cruz: a go' }));
  assert.ok(!onDinis({ what: 'cl-1.conductor.crm: land it' }));
});

test('the model sorts working, waiting, handing over, stopped, newest first, and lists asks oldest first', () => {
  const now = Date.parse('2026-12-01T14:00:00Z');
  const m = teamModel([
    { name: 'a', state: 'standing by', active: true, last_activity: '2026-12-01T13:00Z', waiting_on: [{ what: 'Dinis: B', since: '2026-11-30T10:00Z' }] },
    { name: 'b', state: 'active', active: true, last_activity: '2026-12-01T12:00Z', waiting_on: [{ what: 'Dinis: A', since: '2026-11-25T10:00Z' }, { what: 'c: x' }] },
    { name: 'c', state: 'active', active: true, last_activity: '2026-12-01T13:30Z', waiting_on: [] },
    { name: 'd', state: 'handing over', active: false, last_activity: '2026-11-25T18:00Z', waiting_on: [] },
  ], now);
  assert.deepEqual(m.rows.map((r) => r.a.name), ['c', 'b', 'a', 'd']);
  assert.deepEqual(m.asks.map((x) => x.w.what), ['Dinis: A', 'Dinis: B']);
  assert.deepEqual([m.working, m.waiting, m.off, m.fresh], [2, 1, 1, 3]);
  assert.equal(ago('2026-12-01T13:30Z', now), '30 min ago');
  assert.equal(ago('2026-11-25T14:00Z', now), '6 days ago');
});
