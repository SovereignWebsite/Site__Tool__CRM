// Based on Dev’s round 206 synthetic editor replay, extended for multi-field and stage edits.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readVault,editTaskFiles,BOARD_LAYOUT,TASK_STAGES} from '../model/crm.mjs'
import {taskEditSection} from '../site/crud.mjs'
import {card,columns,deadline,invalidDeadline} from '../site/tasks-board.mjs'

const who={by:'Sample',at:'2027-01-02T12:00:00Z'}
const before='2026-12-16T09:05:00Z'
const source={schema:'crm.task/1',id:'t-0043',stage:'waiting',owner:'Dev',title:'Original',
  updated_at:before,history:[{stage:'waiting',owner:'Dev',by:'Dev',at:before,x_revision:'r1'}],
  x_evidence:{revision:'r2'},x_flags:[false,null,0,{note:'two  spaces'}]}

for(const root of ['crm','board']){
  const path=root+'/tasks/t-0043.json'
  for(const [name,day,patch] of [
    ['keep invalid','2025-02-29',{title:'New',next_step_due:undefined}],
    ['correct year zero','0000-01-01',{next_step_due:'2028-02-29'}],
    ['remove valid','2027-01-02',{next_step_due:''}],
    ['keep leap day','2024-02-29',{title:'New'}],
    ['replace both','2026-04-31',{title:'New',next_step_due:'2027-04-30'}],
    ['leave absent',undefined,{title:'New',next_step_due:''}]
  ]){
    test(root+' '+name,()=>{
      const original={...source,...(day?{next_step_due:day}:{}),...(root==='board'?{created_at:before}:{})}
      const files={'manifest.json':JSON.stringify(root==='board'?{layout:BOARD_LAYOUT}:{}),[path]:JSON.stringify(original)}
      const v=readVault(files)
      const [f]=editTaskFiles(v,original.id,patch,who)
      assert.equal(f.path,path)
      const edit=f.record.history.at(-1)
      const fields=Object.keys(patch).filter(k=>patch[k]!==undefined && patch[k]!== (original[k]??''))
      assert.deepEqual(edit.fields,fields)
      assert.equal(edit.change,'edit')
      assert.equal(edit.at,who.at)
      const expected={...original,updated_at:who.at,history:[...original.history,edit]}
      for(const k of fields) if(patch[k]==='') delete expected[k]; else expected[k]=patch[k]
      assert.deepEqual(v.tasks[0],original)
      assert.deepEqual(JSON.parse(f.text),expected)
      assert.deepEqual(readVault({...files,[path]:f.text}).tasks,[expected])
    })
  }
}

test('Kanban and the edit form distinguish absent, impossible and real days',()=>{
  for(const day of ['0000-01-01','2025-02-29','<bad>',0,'2025-02-28T10:30Z',null,undefined,'','2024-02-29','0001-01-01','9999-12-31']){
    const task={...source,next_step_due:day}
    const form=taskEditSection({},task)
    const html=card(task,TASK_STAGES,{esc:String})
    const real=['2024-02-29','0001-01-01','9999-12-31'].includes(day)
    const invalid=!real && ![null,undefined,''].includes(day)
    assert.equal(deadline(day),real?day:null)
    assert.equal(invalidDeadline(day),invalid)
    assert.equal(form.includes('Check due date'),invalid)
    assert.equal(html.includes('Check due date'),invalid)
    assert.equal(form.match(/id="te-due"[^>]*value="([^"]*)"/)[1],real?day:'')
    assert.ok(!form.includes('<bad>'))
  }
})
test('title remains the Kanban tie-break for missing and invalid days',()=>{
  const tasks=[{...source,title:'Z',next_step_due:'0000-01-01'},
    {...source,id:'t-0044',title:'A'},{...source,id:'t-0045',title:'X',next_step_due:'9999-12-31'}]
  assert.deepEqual(columns(tasks,TASK_STAGES).find(c=>c.id==='waiting').tasks.map(t=>t.title),['X','A','Z'])
})

for (const root of ['crm', 'board']) {
  const path = root + '/tasks/t-0043.json';
  const original = { ...source, waiting_on: 'Sample', next_step_due: '2025-02-29',
    scheduled_for: '2027-01-03T14:35:00Z', refs: ['note-1', 'https://example.org/agenda'] };
  const files = { 'manifest.json': JSON.stringify(root === 'board' ? { layout: BOARD_LAYOUT } : {}),
    [path]: JSON.stringify(original) };

  test(root + ' moving and renaming keeps the booking, evidence and unchanged deadline', () => {
    const v = readVault(files);
    const [f] = editTaskFiles(v, original.id, { title: '  Revised agenda ', stage: 'working',
      next_step_due: undefined, scheduled_for: undefined }, who);
    const [move, edit] = f.record.history.slice(1);
    assert.equal(move.stage, 'working');
    assert.deepEqual(edit.fields, ['title']);
    const expected = { ...original, title: 'Revised agenda', stage: 'working', updated_at: who.at,
      history: [...original.history, move, edit] };
    delete expected.waiting_on;
    assert.deepEqual(readVault({ ...files, [path]: f.text }).tasks, [expected]);
    assert.deepEqual(v.tasks, [original]);
  });

  test(root + ' clearing a booking and links keeps unrelated references and evidence', () => {
    const [f] = editTaskFiles(readVault(files), original.id, {
      scheduled_for: '', links: '', next_step_due: '2028-02-29' }, who);
    const edit = f.record.history.at(-1);
    assert.deepEqual(edit.fields, ['scheduled_for', 'next_step_due', 'refs']);
    const expected = { ...original, next_step_due: '2028-02-29', updated_at: who.at,
      refs: ['note-1'], history: [...original.history, edit] };
    delete expected.scheduled_for;
    assert.deepEqual(JSON.parse(f.text), expected);
  });

  test(root + ' a stage-only move keeps portable fields and records just the move', () => {
    const [f] = editTaskFiles(readVault(files), original.id, { stage: 'working' }, who);
    assert.equal(f.record.history.length, 2);
    assert.equal(f.record.history[1].stage, 'working');
    assert.deepEqual(f.record.x_evidence, original.x_evidence);
    assert.deepEqual(f.record.x_flags, original.x_flags);
    assert.ok(!Object.hasOwn(f.record, 'waiting_on'));
  });
}

test('the date input explains the actual impossible day without echoing arbitrary content', () => {
  const html = taskEditSection({}, { ...source, next_step_due: '2025-02-29' });
  assert.match(html, /id="te-due"[^>]*aria-describedby="te-due-note"/);
  assert.match(html, /id="te-due-note".*2025-02-29.*keep the stored value/);
  assert.doesNotMatch(taskEditSection({}, { ...source, next_step_due: 'stray text' }), /stray text/);
});
