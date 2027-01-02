// Based on Dev round 209. All records are synthetic.
import { changeSummary } from '../site/crud.mjs'
import { editCommentFiles } from '../model/crm.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validProposal,changedSlots} from '../site/crud.mjs'
import {commentsSection} from '../site/followup.mjs'

const alternatives=['2027-01-08T13:30:00.750Z','2027-01-08T13:30:40.125Z']
const slots=['2027-02-29T12:00:45Z',...alternatives]
test('calendar dates, clock ranges and stored precision',()=>{
  for(const iso of [slots[0],'0000-01-01T12:00:00Z','2027-12-01T24:00:00Z',
    '2028-02-29T23:60:00Z','2028-02-29T23:59:60Z',null,''])
    assert.equal(validProposal(iso),false)
  for(const iso of ['2028-02-29T23:59:59.123456789Z',...alternatives])
    assert.equal(validProposal(iso),true)
})
test('a sanitised input cannot drop an invalid first time',()=>{
  for(const defaultValue of ['',slots[0].slice(0,19)])
    assert.equal(changedSlots(slots,{value:'',defaultValue}),undefined)
})
test('an explicit replacement leaves both alternatives intact',()=>{
  const value='2028-02-29T12:00:45'
  assert.deepEqual(changedSlots(slots,{value,defaultValue:''}),[value+'.000Z',...alternatives])
})
test('deliberately clearing a valid time still works',()=>{
  assert.deepEqual(changedSlots(alternatives,{value:'',defaultValue:'2027-01-08T13:30'}),alternatives.slice(1))
})
test('the note shows the original value and explains how to keep it',()=>{
  const pid='p-00000003'
  const c={id:'c-call',kind:'call',on:{type:'task',id:'t-0043'},text:'Sample',by_id:pid,
    by:'Sample',at:'2026-12-16T09:00:00Z',call:{with:[pid],slots}}
  const v={comments:[c],people:[{id:pid,type:'agent',name:'Sample'}]}
  const html=commentsSection(v,'task',c.on.id,{canEdit:true,who:{pid}})
  assert.match(html,/name="ce-slot"[^>]*value="" aria-describedby="ce-times-c-call"/)
  assert.match(html,/id="ce-times-c-call".*Leave blank to keep 2027-02-29 12:00:45 UTC.*13:30:00\.750 UTC.*13:30:40\.125 UTC/)
})

const author = 'p-00000003';
const original = {
  schema: 'crm.comment/1', id: 'c-call', kind: 'call', on: { type: 'task', id: 't-0043' },
  text: 'Review dates', by_id: author, by: 'Sample', at: '2026-12-16T09:00:00Z',
  call: { with: [author], slots }, x_evidence: { revision: 'r2' },
};
const vault = {
  comments: [original], tasks: [original.on], people: [{ id: author, type: 'agent', name: 'Sample' }],
};
const actor = { by: 'Sample', by_id: author, at: '2027-01-02T12:00:00Z' };
const blank = { value: '', defaultValue: '' };

test('only the author gets an unchecked removal option for an invalid first time', () => {
  const render = (times, pid) => commentsSection({
    ...vault, comments: [{ ...original, call: { ...original.call, slots: times } }],
  }, 'task', original.on.id, { canEdit: true, who: { pid } });
  const html = render(slots, author);
  assert.match(html, /type="checkbox" name="ce-remove-invalid" aria-describedby="ce-times-c-call">/);
  assert.match(html, /2027-02-29 12:00:45 UTC \(check time\)/);
  assert.doesNotMatch(render(slots, 'another'), /ce-remove-invalid/);
  assert.doesNotMatch(render(alternatives, author), /ce-remove-invalid/);
  assert.doesNotMatch(render([], author), /ce-remove-invalid/);
});

test('only an explicit removal drops the invalid first proposal in the preview', () => {
  const call_slots = changedSlots(slots, blank, true);
  const [file] = editCommentFiles(vault, original.id, { call_slots }, actor);
  const preview = changeSummary(vault, [file], 'edit');
  assert.match(preview, /Remove first proposed time.*2027-02-29 12:00:45 UTC/);
  assert.doesNotMatch(preview.split('Proposed times after saving')[1], /2027-02-29/);
  const row = JSON.parse(file.text);
  assert.deepEqual(row.call, { with: [author], slots: alternatives });
  assert.deepEqual(row.history[0].fields, ['call.slots']);
  assert.deepEqual(row.x_evidence, original.x_evidence);
  assert.equal(original.call.slots.length, 3);
});

test('a text edit keeps all three times and flags the invalid entry in the summary', () => {
  const [file] = editCommentFiles(vault, original.id, {
    text: 'Updated agenda', call_slots: changedSlots(slots, blank),
  }, actor);
  assert.deepEqual(file.record.call, original.call);
  assert.deepEqual(file.record.history[0].fields, ['text']);
  assert.match(changeSummary(vault, [file], 'edit'), /2027-02-29 12:00:45 UTC \(check time\)/);
});

test('a replacement wins over a stale checkbox and valid untouched times stay', () => {
  const value = '2028-02-29T14:00';
  assert.deepEqual(changedSlots(slots, { value, defaultValue: '' }, true),
    ['2028-02-29T14:00:00.000Z', ...alternatives]);
  assert.equal(changedSlots(alternatives, { value, defaultValue: value }, true), undefined);
  assert.equal(changedSlots([], blank, true), undefined);
});

test('invalid alternatives are flagged and stored text is escaped', () => {
  const row = { ...original, call: { with: [author], slots: [alternatives[0], slots[0], '<bad>'] } };
  const html = commentsSection({ ...vault, comments: [row] }, 'task', original.on.id,
    { canEdit: true, who: { pid: author } });
  assert.match(html, /2027-02-29 12:00:45 UTC \(check time\)/);
  assert.doesNotMatch(html, /<bad>|ce-remove-invalid/);
  assert.match(html, /&lt;bad&gt;/);
});
