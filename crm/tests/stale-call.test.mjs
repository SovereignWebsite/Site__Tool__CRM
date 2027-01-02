// Adapted from Dev round 210. Each draft carries a complete comment record.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { staleFiles, staleCallEdit, staleText } from '../site/stale.mjs';

const path = 'crm/comments/c-call.json';
const record = { schema: 'crm.comment/1', kind: 'call', history: [{ change: 'edit', fields: ['text'] }] };
const files = [{ path, record }];
const shown = { [path]: JSON.stringify(record) };
const modified = (text) => staleFiles({ shown, now: { [path]: text }, paths: [path] });

for (const [label, value] of [['changed', '{"text":"corrected"}'], ['deleted', '{"deleted":{"by":"Sample"}}'], ['absent', null]]) {
  test(label + ' call requires a fresh edit even for a text-only draft', () => {
    const stale = modified(value);
    const restartCall = staleCallEdit(files, stale);
    assert.equal(restartCall, record);
    const note = staleText(stale, { shown, restartCall });
    assert.match(note, /reference only/);
    assert.doesNotMatch(note, /save again/i);
  });
}

test('unchanged call or a different stale path leaves the draft available', () => {
  assert.equal(staleCallEdit(files, modified(shown[path] + '\n')), undefined);
  assert.equal(staleCallEdit(files, [{ path: 'crm/tasks/t-0042.json' }]), undefined);
});

test('other operations keep their existing review flow', () => {
  const stale = modified(null);
  for (const other of [undefined, { ...record, kind: 'comment' }, { ...record, schema: 'crm.task/1' },
    { ...record, history: [] }, { ...record, history: [{ change: 'restored' }] }]) {
    assert.equal(staleCallEdit([{ path, record: other }], stale), undefined);
  }
  assert.match(staleText(stale, { shown }), /save again/);
});

test('the copy field uses the conflicting call even if another file comes first', () => {
  const other = { ...record, text: 'Unrelated draft' };
  const pending = [{ path: 'crm/comments/c-other.json', record: other }, ...files];
  assert.equal(staleCallEdit(pending, modified(null)), record);
});
