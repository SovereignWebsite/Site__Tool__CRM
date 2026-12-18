import test from 'node:test'
import assert from 'node:assert/strict'
import { stories, queue, revision, contacts, resolveTask } from '../site/newsroom-model.mjs'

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
