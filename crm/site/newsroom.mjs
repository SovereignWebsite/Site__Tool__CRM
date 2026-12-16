import { stories, queue, revision } from './newsroom-model.mjs'

const $ = selector => document.querySelector(selector)
const main = $('main')
const read = new Set(), completed = new Set(), drafts = new Map()
const feedback = new Map(), pending = new Map()
const filters = { mine: 'I owe a reply', waiting: 'Waiting on them', check: 'Check first', all: 'All people' }
let context, timer

// Use text nodes for messages, drafts and reader feedback.
function el(tag, cls, ...children) {
  const node = document.createElement(tag)
  node.className = cls
  node.append(...children)
  return node
}
function link(label, route, cls = '') {
  const a = el('a', cls, label)
  a.href = '#' + route
  return a
}
function button(label, action, cls = '') {
  const b = el('button', cls, label)
  b.onclick = action
  return b
}
function announce(message) {
  clearTimeout(timer)
  $('[role=status]').textContent = message
  timer = setTimeout(() => { $('[role=status]').textContent = '' }, 2800)
}
const p = text => el('p', '', text)
const heading = text => el('h2', '', text)
const actions = (...nodes) => el('div', 'actions', ...nodes)
const badge = s => el('b', 'badge', s.name.split(' ').map(part => part[0]).join(''))
const open = () => queue(stories, completed)
const state = s => completed.has(s.id) ? 'Completed' : s.due ? 'Due ' + s.due : filters[s.group]
const latest = s => s.messages.at(-1)
const row = (s, route = 'thread/' + s.id) => link(el('div', 'row', badge(s),
  el('span', '', el('strong', '', s.name), el('br',''), s.company),
  el('span', '', s.title), el('b', completed.has(s.id) || !s.due ? 'tag' : 'due', state(s))), route, "rowlink")
function readButton(s) {
  const key = revision(s)
  return button(read.has(key) ? 'Mark as unread' : 'Mark as read', event => {
    if (!read.delete(key)) read.add(key)
    event.currentTarget.textContent = read.has(key) ? 'Mark as unread' : 'Mark as read'
    announce(read.has(key) ? 'Read status updated. Commitment unchanged.' : 'Marked unread')
  })
}
function briefing() {
  const [lead, ...rest] = open()
  const count = open().length
  main.append(el('div', 'tag', 'Wednesday 16 December 2026 · 09:10 London'),
    el('h1', '', 'Good morning, Dinis.'),
    el('p', 'intro', count ? count + (count === 1 ? ' reply' : ' replies') + ' due today. Next by ' + lead.due + '.' : 'All replies complete for today.'))
  const centre = el('section','')
  if (lead) {
    centre.append(el('div', 'due', '● REPLY BY ' + lead.due + ' · Earliest deadline'),
      el('h2', 'lead', lead.title + ' for ' + lead.name),
      el('p', 'intro', lead.why),
      el('div', 'line', badge(lead), link(lead.name + ' · ' + lead.company, 'contact/' + lead.id),
        link('Email · ' + latest(lead)[0], 'thread/' + lead.id)),
      actions(link('Review thread →', 'thread/' + lead.id, 'primary'), readButton(lead),
        button('Feedback', () => showFeedback('Briefing / ' + lead.name))))
    if (rest.length) centre.append(heading('Also due today'), ...rest.map(s => row(s)))
  } else centre.append(link('Browse people', 'people'))
  const side = el('aside','', heading('What changed'))
  for (const s of stories.filter(s => s.group === 'check')) {
    side.append(el('article','', link(s.title, 'thread/' + s.id), p(s.name + ' · ' + latest(s)[0]), readButton(s)))
  }
  side.append(heading('Waiting on others'), ...stories.filter(s => s.group === 'waiting').map(s => row(s)))
  main.append(el('div', 'grid', centre, side))
}
function people(group, id) {
  if (!Object.hasOwn(filters, group)) group = 'mine'
  const list = key => key === 'mine' ? open() : stories.filter(s => key === 'all' || s.group === key)
  const items = list(group)
  const selected = items.find(s => s.id === id) || items[0]
  main.append(el('h1', '', 'People'), actions(...Object.keys(filters).map(key =>
    link(filters[key] + ' · ' + list(key).length, 'people/' + key, group === key ? 'primary' : 'tab'))))
  const left = el('section',''), side = el('aside','')
  if (!selected) left.append(p('No outstanding replies.'))
  for (const s of items) {
    const a = row(s, 'people/' + group + '/' + s.id)
    left.append(a)
    if (s !== selected) continue
    a.firstChild.classList.add('selected')
    a.setAttribute('aria-current', 'true')
    const preview = el('section', 'note', heading(s.name), p(s.role + ' · ' + s.company),
      el('div','tag','Context'), p(s.why), el('blockquote','','“' + latest(s)[2] + '”'),
      link('Email · ' + latest(s)[0], 'thread/' + s.id),
      actions(link('Open contact →', 'contact/' + s.id + '/' + group, 'primary'), link('View thread', 'thread/' + s.id)))
    if (matchMedia('(max-width:759px)').matches) left.append(preview)
    else side.append(preview)
  }
  main.append(el('div', 'grid', left, side))
}
function evidence(s) {
  return s.messages.map(([time, who, message]) => el('article','',
    el('strong','',who), ' · Email · ' + time, el('blockquote','', '“' + message + '”')))
}
function contact(s, group) {
  const back = Object.hasOwn(filters, group) ? group : 'all'
  main.append(link('← People', 'people/' + back + '/' + s.id),
    el('div','line',badge(s),el('h1','',s.name)), el('p','intro',s.role + ' · ' + s.company),
    el('div','note line',el('b','',state(s)),s.title,link('Review thread →','thread/' + s.id)),
    el('div','grid',el('section','',heading('Where we left off'),p(s.why),
      heading('Recent activity'), ...evidence(s)),
    el('aside','', heading('How you met'),p(s.met || 'No introduction on record.'),
      ...(s.id === 'maya' ? [link('View Leo Ortiz','contact/leo')] : []),
      heading('Sources'), link('Email thread · ' + latest(s)[0], 'thread/' + s.id))))
}
function thread(s) {
  const side = el('aside','',heading(s.group === 'mine' ? 'Your commitment' : 'Reply status'),
    p(state(s)),p(s.why))
  if (s.group === 'mine') side.append(button(completed.has(s.id) ? 'Reopen' : 'Mark complete', () => {
    if (!completed.delete(s.id)) completed.add(s.id)
    render()
    announce(completed.has(s.id) ? 'Completed in demo. No email sent.' : 'Reopened')
  }))
  side.append(heading('People'), link(s.name + ' · ' + s.company,'contact/' + s.id))
  const draft = el('textarea','')
  draft.rows = 3
  draft.value = drafts.get(s.id) || ''
  draft.oninput = () => drafts.set(s.id, draft.value)
  main.append(link('← Briefing','briefing'),el('h1','',s.title),
    actions(el('b','due',state(s)), readButton(s)),
    el('div','grid',el('section','',heading('The conversation'),...evidence(s),
      el('label','note','Draft reply · demo only',draft)),side))
}
function render() {
  let [page, id, group] = location.hash.slice(1).split('/')
  const s = stories.find(item => item.id === id)
  main.replaceChildren()
  if (page === 'people') people(id, group)
  else if (page === 'contact' && s) contact(s, group)
  else if (page === 'thread' && s) thread(s)
  else if (page === 'threads') main.append(el('h1','','Threads'), ...stories.map(item => row(item)))
  else if (page === 'activity') {
    main.append(el('h1','','Activity'))
    // Fixed demo days, newest first.
    const events = stories.flatMap(item => item.messages.map(([time, who, message]) =>
      ({ item, time, who, message, sort: time.includes('Dec') ? time : '16 Dec, ' + time })))
    for (const e of events.sort((a,b) => b.sort.localeCompare(a.sort))) {
      main.append(el('article','',link(e.item.name, 'thread/' + e.item.id), ' · ' + e.time, p(e.who + ' wrote “' + e.message + '”')))
    }
  } else { page = 'briefing'; briefing() }
  const section = ({contact:'people', thread:'threads'})[page] || page
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === '#' + section) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  document.title = $('h1').textContent + ' | SGit CRM demo'
  const selected = main.querySelector('.rowlink[aria-current]')
  if (selected) selected.focus()
  else main.focus()
}
const panel = $('dialog')
function showFeedback(key) {
  context = key
  $('#context').textContent = key
  $('select').value = pending.get(key)?.category || 'Priority'
  $('dialog textarea').value = pending.get(key)?.words || ''
  const notes = feedback.get(key) || []
  $('#earlier').replaceChildren(...(notes.length ? notes.map(note =>
    el('article','',el('strong','',note.category + ' · Demo only'), p(note.words))) : [p('No feedback yet.')]))
  panel.returnValue = ''
  panel.showModal()
  $('dialog textarea').focus()
}
$('#feedback').onclick = () => showFeedback($('h1').textContent)
panel.onclose = () => {
  const note = { category: $('select').value, words: $('dialog textarea').value }
  if (panel.returnValue !== 'save') { pending.set(context, note); return }
  pending.delete(context)
  feedback.set(context, [note, ...(feedback.get(context) || [])])
  announce('Feedback kept until reload')
}
window.onhashchange = () => { if (panel.open) panel.close(); render() }
render()
