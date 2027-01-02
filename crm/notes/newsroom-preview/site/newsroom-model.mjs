// One synthetic dataset. Each task has its own thread. Each email has a stable ID independent of its text, date and position.
export const stories = [
  {
    id: 'maya', draft: 'Would Tuesday or Thursday suit the pilot?', name: 'Maya Chen', company: 'Northstar Labs', role: 'COO',
    title: 'Offer two pilot dates', due: '12:00', group: 'mine',
    why: 'You promised two options yesterday. Her board pack closes at noon.',
    introduction: {
      by: 'leo', date: '12 Nov 2026', event: 'Web Summit',
      note: 'Leo Ortiz introduced me to Maya Chen after the session. We discussed a pilot.'
    },
    messages: [['15 Dec, 16:20', 'You', 'I’ll send two possible dates tomorrow.', 'pilot-promise'],
      ['08:42', 'Maya', 'Could you send both options before noon? I’m putting the board pack together.', 'pilot-request']]
  },
  {
    id: 'leo', name: 'Leo Ortiz', company: 'Fieldwork', role: 'Founder',
    title: 'Send the revised scope', due: '14:00', group: 'mine',
    why: 'Leo needs the shorter scope for the team review.',
    messages: [['08:05', 'Leo', 'Can you shorten the scope for our review?', 'scope-request'], ['08:14', 'You', 'Yes, I’ll send it by 14:00.', 'scope-promise']]
  },
  {
    id: 'nina', name: 'Nina Patel', company: 'Relay', role: 'Producer',
    title: 'Confirm the speakers', due: '17:00', group: 'mine',
    why: 'The programme goes to print this evening.',
    messages: [['08:20', 'Nina', 'We go to print tonight.', 'speakers-request'], ['08:23', 'You', 'I’ll confirm the speakers by 17:00.', 'speakers-promise']]
  },
  {
    id: 'maya-agenda', person: 'maya', name: 'Maya Chen', company: 'Northstar Labs', role: 'COO',
    title: 'Share the workshop agenda', due: '16:00', group: 'mine',
    why: 'Maya needs the outline before the workshop.',
    draft: 'The workshop opens with a short introduction.',
    messages: [['08:50', 'Maya', 'Can you share the workshop agenda by four?', 'agenda-request']]
  },
  {
    id: 'sam', name: 'Sam Reed', company: 'River', role: 'Director',
    title: 'Pricing approval', group: 'waiting', why: 'Sam is reviewing the price.',
    messages: [['12 Dec, 11:30', 'Sam', 'I’ll review the price and get back to you.', 'price-review']]
  },
  {
    id: 'asha', name: 'Asha Iyer', company: 'Pier', role: 'Partner',
    title: 'Asha sent the signed agreement', group: 'check', why: 'No explicit request for a reply.',
    messages: [['08:56', 'Asha', 'Here is the signed agreement.', 'signed']]
  }
]

// Each expected thread has one slot. An unreadable slot cannot count as a closed reply.
export function briefingCoverage(records, revisions) {
  const present = value => typeof value === 'string' && value.trim().length > 0
  if (revisions !== undefined) {
    if (!present(revisions?.before) || !present(revisions?.after)) return { kind:'unverified' }
    if (revisions.before !== revisions.after) return { kind:'changed' }
  }
  const total = records.length
  const loaded = records.filter(item => {
    if (!item || ![item.id, item.title, item.name].every(present)) return false
    if (!['mine','waiting','check'].includes(item.group)) return false
    if (item.group === 'mine' && !present(item.due)) return false
    if (!Array.isArray(item.messages) || !item.messages.length) return false
    return item.messages.every(email => Array.isArray(email) && [0,1,2,3].every(i => present(email[i]))) &&
      records.filter(other => other?.id === item.id).length === 1
  }).length
  return { total, loaded, kind: !total ? 'empty' : loaded === total ? 'ready' : 'incomplete' }
}

export function queue(records, completed) {
  const unique = new Map(records.map(item => [item.id, item]))
  return [...unique.values()].filter(item => item.group === 'mine' && !completed.has(item.id))
    .sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id))
}

export const revision = item => JSON.stringify([item.id, item.messages])

export const personId = item => item.person || item.id
export function contacts(items) {
  const seen = new Map()
  for (const item of items) {
    if (!seen.has(personId(item))) seen.set(personId(item), item)
  }
  return [...seen.values()]
}
export function resolveTask(items, id) {
  const matches = items.filter(item => item.id === id)
  return matches.length === 1 ? matches[0] : undefined
}

// An introduction belongs to the contact across all their threads.
// Keep the original note even if the introducer's profile is no longer available.
export function introductionFor(task, records) {
  const id = personId(task)
  const contact = resolveTask(records, id)
  const source = contact?.introduction
  if (!source || personId(contact) !== id ||
      ![source.date, source.event, source.note].every(s => typeof s === 'string' && s.trim())) return
  const by = source.by && source.by !== id ? resolveTask(records, source.by) : undefined
  const introducer = by?.name && personId(by) === source.by ? by : undefined
  return { source, introducer }
}

// Only the primary contact owns the note. Other threads can appear first.
export function introductionsBy(task, records) {
  const id = personId(task)
  if (!id) return []
  return records.filter(contact =>
    contact.id === personId(contact) && typeof contact.name === 'string' && contact.name.trim() &&
    introductionFor(contact, records)?.introducer?.id === id)
}

// Use the same label throughout the demo, including after a task is completed.
// Only the comparison key changes. Links and read state still use the original task.
export function taskLabel(item, records) {
  const key = title => title.normalize('NFC').trim().replace(/\s+/g, ' ')
  const title = key(item.title)
  const shared = records.some(other => other.id !== item.id &&
    personId(other) === personId(item) && key(other.title) === title)
  return shared ? item.title + ' · ' + item.id : item.title
}

// Resolve only within the requested task. Never substitute a nearby message.
export function resolveEmail(task, id) {
  if (!id) return undefined
  const matches = task.messages.filter(message => message[3] === id)
  return matches.length === 1 ? matches[0] : undefined
}

// Compare runs of messages, without assuming that a time or sender identifies a message.
// Keep intervening context if several changes happened between reviews.
export function changedRange(before, after) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const limit = Math.min(before.length, after.length)
  let start = 0, end = 0
  while (start < limit && same(before[start], after[start])) start++
  while (end < limit - start && same(before.at(-1 - end), after.at(-1 - end))) end++
  return {
    before: before.slice(start, before.length - end),
    after: after.slice(start, after.length - end)
  }
}
