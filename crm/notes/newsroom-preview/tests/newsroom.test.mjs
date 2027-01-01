import test from 'node:test'
import assert from 'node:assert/strict'
import { introductionFor, introductionsBy, changedRange, stories, briefingCoverage, queue, revision, contacts, resolveTask, resolveEmail, taskLabel } from '../site/newsroom-model.mjs'

test('one row per confirmed promise, earliest deadline first', () => {
  const captures = [...stories, stories[0]].reverse()
  assert.deepEqual(queue(captures, new Set()).map(s => s.id), ['maya', 'leo', 'maya-agenda', 'nina'])
})
test('completion advances the lead and retains history', () => {
  assert.equal(queue(stories, new Set(['maya']))[0].id, 'leo')
  assert.deepEqual(queue(stories, new Set(['maya', 'leo', 'maya-agenda', 'nina'])), [])
  assert.equal(stories[0].messages.length, 2)
})
test('a new message changes the read identity', () => {
  const original = stories[0]
  const next = { ...original, messages: [...original.messages, ['09:00', 'Maya', 'Thanks']] }
  assert.notEqual(revision(original), revision(next))
})

test('two tasks belong to one person and keep independent state', () => {
  const tasks = queue(stories, new Set())
  assert.equal(contacts(tasks).length, 3)
  const second = resolveTask(tasks, 'maya-agenda')
  assert.notEqual(revision(second), revision(tasks[0]))
  assert.notEqual(second.draft, tasks[0].draft)
  assert.ok(queue(stories, new Set(['maya'])).includes(second))
})
test('missing and ambiguous task references stay unresolved', () => {
  assert.equal(resolveTask(stories, 'missing'), undefined)
  assert.equal(resolveTask([...stories, stories[0]], 'maya'), undefined)
})

test('equivalent titles for one person have distinct labels without changing the evidence', () => {
  const a = { ...stories[0], title: 'Review café' }
  const b = { ...stories[3], title: 'Review  café'.normalize('NFD'), due: a.due }
  const items = [a, b]
  const original = JSON.stringify(items)
  assert.equal(taskLabel(a, items), a.title + ' · maya')
  assert.equal(taskLabel(b, items), b.title + ' · maya-agenda')
  assert.equal(JSON.stringify(items), original)
})

test('distinct accents and separate contacts keep their plain titles', () => {
  const a = { ...stories[0], title: 'Review café' }
  const b = { ...stories[3], title: 'Review cafe' }
  const c = { ...stories[1], title: a.title }
  for (const item of [a,b,c]) assert.equal(taskLabel(item, [a,b,c]), item.title)
})

test('email links survive reordering and corrections without crossing tasks', () => {
  const task = { messages: stories[0].messages.map(row => [...row]).reverse() }
  const email = resolveEmail(task, 'pilot-request')
  assert.equal(email[0], '08:42')
  email[2] = 'Corrected text'
  assert.equal(resolveEmail(task, 'pilot-request')[2], 'Corrected text')
  assert.equal(resolveEmail(stories[3], 'pilot-request'), undefined)
})

test('missing and duplicate email IDs never select a substitute', () => {
  const message = stories[0].messages[0]
  const task = { messages: [message, [...message], ['08:20', 'You', 'No ID']] }
  for (const id of [message[3], 'unknown', '', undefined]) assert.equal(resolveEmail(task, id), undefined)
})

test('a refresh needs matching revisions before it can report even an empty list', () => {
  for (const list of [stories, [null], []]) {
    assert.deepEqual(briefingCoverage(list, {before:'r2', after:'r3'}), {kind:'changed'})
    for (const invalid of [null, {before:'r2'}, {before:' ', after:' '}]) {
      assert.deepEqual(briefingCoverage(list, invalid), {kind:'unverified'})
    }
    assert.deepEqual(briefingCoverage(list, {before:'r3', after:'r3'}), briefingCoverage(list))
  }
})

test('an empty list and unreadable threads are distinct from a completed queue', () => {
  const [one, two] = stories
  assert.deepEqual(briefingCoverage([]), { total:0, loaded:0, kind:'empty' })
  assert.deepEqual(briefingCoverage([null,null]), { total:2, loaded:0, kind:'incomplete' })
  for (const missing of [null, { ...one, messages:[] }, { ...one, messages:undefined },
    { ...one, messages:[['09:00']] }, { ...one, due:'' }]) {
    assert.deepEqual(briefingCoverage([missing,two]), { total:2, loaded:1, kind:'incomplete' })
  }
  assert.equal(briefingCoverage([one,one]).kind, 'incomplete')
  assert.deepEqual(queue([one], new Set([one.id])), [])
  assert.deepEqual(briefingCoverage([one]), { total:1, loaded:1, kind:'ready' })
})

test('a correction in the same minute keeps its previous wording and excludes unchanged neighbours', () => {
  const [a,b] = stories[0].messages
  const updated = [a[0], a[1], 'Revised', a[3]]
  assert.deepEqual(changedRange([b,a,b], [b,updated,b]), {before:[a], after:[updated]})
  assert.deepEqual(changedRange([a,b], [a,b]), {before:[], after:[]})
})

test('insertion and removal leave one side empty without substituting an adjacent quote', () => {
  const [a,b] = stories[0].messages
  assert.deepEqual(changedRange([b], [a,b]), {before:[], after:[a]})
  assert.deepEqual(changedRange([a,b], [b]), {before:[a], after:[]})
})

test('both threads cite the same meeting note without adding an email', () => {
  const first = introductionFor(stories[0], stories)
  const second = introductionFor(resolveTask(stories, 'maya-agenda'), stories)
  assert.equal(first.source, second.source)
  assert.equal(first.introducer.id, 'leo')
  assert.equal(introductionFor(first.introducer, stories), undefined)
})

test('incomplete evidence and ambiguous profiles never create a guessed introduction link', () => {
  const [maya, leo] = stories
  assert.equal(introductionFor(maya, [maya, maya, leo]), undefined)
  for (const field of ['date','event','note']) {
    const copy = { ...maya, introduction:{ ...maya.introduction, [field]:' ' } }
    assert.equal(introductionFor(copy, [copy, leo]), undefined)
  }
  for (const records of [[maya], [maya, leo, leo], [maya, { ...leo, person:'maya' }]]) {
    const record = introductionFor(maya, records)
    assert.equal(record.source.note, maya.introduction.note)
    assert.equal(record.introducer, undefined)
  }
})

test('reverse links use the contact ID once even when a second thread comes first', () => {
  const [maya, leo] = stories
  const agenda = resolveTask(stories, 'maya-agenda')
  const other = { ...leo, id:'other' }
  assert.deepEqual(introductionsBy(leo, [agenda, other, maya, leo]), [maya])
  assert.deepEqual(introductionsBy(other, [other, ...stories]), [])
  assert.deepEqual(introductionsBy({ ...leo, person:'leo', id:'scope' }, stories), [maya])
})

test('reverse links require a unique profile on both sides and a complete note', () => {
  const [maya, leo] = stories
  for (const records of [[leo, maya, maya], [leo, leo, maya], [leo, { ...maya, name:' ' }],
    [leo, { ...maya, introduction:{ ...maya.introduction, note:'' } }], [leo, { ...maya, person:'leo' }]]) {
    assert.deepEqual(introductionsBy(leo, records), [])
  }
})
