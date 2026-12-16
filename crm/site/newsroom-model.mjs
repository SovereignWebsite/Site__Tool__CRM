// One synthetic thread per person. Times are on the same London demo day.
export const stories = [
  {
    id: 'maya', name: 'Maya Chen', company: 'Northstar Labs', role: 'COO',
    title: 'Offer two pilot dates', due: '12:00', group: 'mine',
    why: 'You promised two options yesterday. Her board pack closes at noon.',
    met: 'Leo Ortiz introduced you at Web Summit in November.',
    messages: [['15 Dec, 16:20', 'You', 'I’ll send two possible dates tomorrow.'],
      ['08:42', 'Maya', 'Could you send both options before noon? I’m putting the board pack together.']]
  },
  {
    id: 'leo', name: 'Leo Ortiz', company: 'Fieldwork', role: 'Founder',
    title: 'Send the revised scope', due: '14:00', group: 'mine',
    why: 'Leo needs the shorter scope for the team review.',
    messages: [['08:05', 'Leo', 'Can you shorten the scope for our review?'], ['08:14', 'You', 'Yes, I’ll send it by 14:00.']]
  },
  {
    id: 'nina', name: 'Nina Patel', company: 'Relay', role: 'Producer',
    title: 'Confirm the speakers', due: '17:00', group: 'mine',
    why: 'The programme goes to print this evening.',
    messages: [['08:20', 'Nina', 'We go to print tonight.'], ['08:23', 'You', 'I’ll confirm the speakers by 17:00.']]
  },
  {
    id: 'sam', name: 'Sam Reed', company: 'River', role: 'Director',
    title: 'Pricing approval', group: 'waiting', why: 'Sam is reviewing the price.',
    messages: [['12 Dec, 11:30', 'Sam', 'I’ll review the price and get back to you.']]
  },
  {
    id: 'asha', name: 'Asha Iyer', company: 'Pier', role: 'Partner',
    title: 'Asha sent the signed agreement', group: 'check', why: 'No explicit request for a reply.',
    messages: [['08:56', 'Asha', 'Here is the signed agreement.']]
  }
]

export function queue(records, completed) {
  const unique = new Map(records.map(item => [item.id, item]))
  return [...unique.values()].filter(item => item.group === 'mine' && !completed.has(item.id))
    .sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id))
}

export const revision = item => JSON.stringify([item.id, item.messages])
