import { introductionFor, introductionsBy, changedRange, stories, briefingCoverage, queue, revision, contacts, personId, resolveTask, resolveEmail, taskLabel } from './newsroom-model.mjs'

const $ = selector => document.querySelector(selector)
const main = $('main')
const read = new Set(), completed = new Set(), drafts = new Map()
// The sample suggestions originate with the initial thread, even if first opened later.
const suggestionVersions = new Map(stories.filter(s => s.draft).map(s => [s.id, revision(s)]))
const productFeedback = new Map(), taskNotes = new Map()
const filters = { mine: 'I owe a reply', waiting: 'Waiting on them', check: 'Check first', all: 'All people' }
let timer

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
function announce(message, { inline = false } = {}) {
  clearTimeout(timer)
  // The persistent note count already confirms the save beside the action.
  $('[role=status]').classList.toggle('spoken-only', inline)
  $('[role=status]').textContent = message
  timer = setTimeout(() => { $('[role=status]').textContent = '' }, 2800)
}
const p = text => el('p', '', text)
const heading = text => el('h2', '', text)
const actions = (...nodes) => el('div', 'actions', ...nodes)
const badge = s => el('b', 'badge', s.name.split(' ').map(part => part[0]).join(''))
const open = () => queue(stories, completed)
const state = s => completed.has(s.id) ? 'Completed' : s.due ? 'Due ' + s.due : filters[s.group]
const labelFor = task => taskLabel(task, stories)
const latest = s => s.messages.at(-1)
const row = (s, route = 'thread/' + s.id, count = 1) => link(el('div', 'row', badge(s),
  el('span', '', el('strong', '', s.name), el('br',''), s.company),
  el('span', '', labelFor(s), el('br',''), el('small','',count > 1 ? count + ' replies due' : read.has(revision(s)) ? 'Read' : 'Unread')), el('b', completed.has(s.id) || !s.due ? 'tag' : 'due', state(s))), route, "rowlink")
function readButton(s, indicator) {
  const key = revision(s)
  return button(read.has(key) ? 'Mark as unread' : 'Mark as read', event => {
    if (!read.delete(key)) read.add(key)
    event.currentTarget.textContent = read.has(key) ? 'Mark as unread' : 'Mark as read'
    if (indicator) indicator.textContent = read.has(key) ? 'Read' : 'Unread'
    else announce(read.has(key) ? 'Read status updated. Commitment unchanged.' : 'Marked unread')
  })
}
// Dates in this synthetic inbox are all in December, with bare times for today.
const demoDate = time => time.includes('Dec') ? time : '16 Dec, ' + time

// Link only to a unique source within this task. The thread has its own action.
function emailSource(task, message = latest(task)) {
  const [time, who, , id] = message
  const direction = who === 'You' ? 'to ' + task.name : 'from ' + who
  // A minute can contain more than one message from the same sender.
  const peers = task.messages.filter(([at, sender]) => sender === who && demoDate(at) === demoDate(time))
  const position = peers.length > 1 ? ' · ' + (peers.indexOf(message) + 1) + ' of ' + peers.length : ''
  const label = 'Email ' + direction + ' · ' + demoDate(time) + position
  return resolveEmail(task, id)
    ? link(label, 'thread/' + task.id + '/email/' + id, 'email-link')
    : el('small', '', label + ' · Email link unavailable')
}

function completedTasks() {
  return [...completed].reverse().map(id => resolveTask(stories,id)).filter(Boolean)
}

function appendCompleted(centre) {
  const history = completedTasks()
  if (!history.length) return
  const items = history.map(task => {
    const evidence = threadEvidence(task, 'Latest email · ' + demoDate(latest(task)[0]))
    return el('li', '', row(task), evidence)
  })
  centre.append(el('section','completed',heading('Completed replies · ' + history.length),
    p('Marking a reply complete sends no email. To reopen a reply, select its thread.'),
    el('ol', 'completed-list', ...items)))
}

function latestEvidence(task) {
  const message = latest(task)
  const quote = el('blockquote', '', '“' + message[2] + '”')
  const citation = emailSource(task, message)
  if (citation.matches('a')) describeSource(citation, quote, 'latest-quote-' + task.id)
  return el('figure', 'latest-evidence', quote, el('figcaption', '', citation))
}

function briefingUpdate(s) {
  const indicator = el('span', 'update-state', read.has(revision(s)) ? 'Read' : 'Unread')
  indicator.setAttribute('aria-live', 'polite')
  const title = el('h3', '', link(labelFor(s), 'thread/' + s.id))
  title.id = 'update-' + s.id
  const toggle = readButton(s, indicator)
  toggle.setAttribute('aria-describedby', title.id)
  const article = el('article', 'briefing-update', title)
  if (s.group === 'waiting') article.append(el('strong', '', s.name + ' · ' + s.company))
  article.append(p(s.why),
    latestEvidence(s),
    el('div', 'line', indicator, toggle))
  return article
}

function waitingSection() {
  return el('section', 'waiting', heading('Waiting on others'),
    ...stories.filter(s => s.group === 'waiting').map(briefingUpdate))
}

function afterReplies() {
  const centre = el('section', 'after-replies')
  const side = el('aside', '', waitingSection())
  const changes = stories.filter(s => s.group === 'check' && !read.has(revision(s)))
    .sort((a,b) => demoDate(latest(b)[0]).localeCompare(demoDate(latest(a)[0])))
  const [first, ...rest] = changes
  if (first) {
    const [time, who, words, id] = latest(first)
    const thread = 'thread/' + first.id
    const source = resolveEmail(first, id)
    centre.append(el('div','tag','Unread update'),
      el('h2','lead',labelFor(first)), p(first.why),
      el('figure','',el('blockquote','', '“' + words + '”'),
        el('figcaption','',who + ' · Email · ' + demoDate(time))),
      actions(source ? link('Review email →',thread + '/email/' + id,'primary')
        : link('Review thread →',thread,'primary')))
    if (rest.length) centre.append(heading('More updates'), ...rest.map(s => row(s)))
  } else {
    centre.append(el('h2','lead','Nothing new in Check first'),
      p(completed.size ? 'Review earlier messages in Activity or open a completed thread below.' : 'Review earlier messages in Activity.'))
  }
  centre.append(actions(link('Browse all people','people/all',first ? 'tab' : 'primary'),
    link('View activity','activity','tab')))
  appendCompleted(centre)
  main.append(el('div','grid',centre,side))
}

const edition = 'Wednesday 16 December 2026 · 09:10 London'
let lastComplete

function clearNotice() {
  clearTimeout(timer)
  $('[role=status]').textContent = ''
}

// A demo refresh brackets the read with two synthetic revision labels.
function refreshBriefing(snapshot, before = 'r3', after = 'r3') {
  clearNotice()
  main.replaceChildren()
  briefing(snapshot, { before, after })
  const title = main.querySelector('h1')
  document.title = title.textContent + ' | SGit CRM demo'
  title.tabIndex = -1
  title.focus()
  window.scrollTo(0, 0)
}

function briefing(snapshot = stories, revisions) {
  const { kind, loaded, total } = briefingCoverage(snapshot, revisions)
  if (kind !== 'ready') {
    const empty = kind === 'empty'
    const title = el('h1', '', empty ? 'No threads found' : 'Reply total unavailable')
    const reasons = {
      empty: 'The briefing loaded an empty list. Your reply status is unchanged.',
      changed: 'Threads changed while the briefing loaded. Retry to check all deadlines together. Your drafts are still here.',
      unverified: 'We could not check the thread revision. Retry to check all deadlines together.'
    }
    const detail = el('p', 'intro', reasons[kind] ??
      (loaded + ' of ' + total + ' threads loaded. The earliest deadline may be missing.'))
    detail.id = 'coverage'
    title.setAttribute('aria-describedby', detail.id)
    main.append(el('div', 'tag', 'Briefing · Demo refresh'), title, detail,
      button(empty ? 'Restore demo threads' : 'Retry briefing', () => refreshBriefing(stories), 'primary'),
      el('p', 'notice', lastComplete ? 'Last complete briefing · ' + lastComplete : 'No complete briefing yet.'))
    return
  }
  lastComplete = edition
  readyBriefing()
  main.append(el('details', 'demo-checks', el('summary', '', 'Try a briefing refresh'),
    p('Simulate a result for this view only. Your demo threads and drafts stay intact.'),
    actions(button('One thread missing', () => refreshBriefing(stories.map((item,i) => i ? item : null))),
      button('All reads failed', () => refreshBriefing(stories.map(() => null))),
      button('Threads changed during refresh', () => refreshBriefing(stories, 'r2', 'r3')),
      button('Empty list', () => refreshBriefing([])))))
}

function editedDraft(task) {
  const entry = drafts.get(task.id)
  // Opening a suggestion alone does not make it the reader's draft.
  return entry && entry.words !== (task.draft ?? '') ? entry : null
}

// Acknowledging an email and revising a reply are separate actions.
function draftCheck(task, entry) {
  if (!entry || !entry.words.trim()) return ''
  const current = revision(task)
  if (entry.source.version !== current) return 'Email changed'
  return entry.wordsVersion !== current ? 'Check wording' : ''
}

function draftAction(task) {
  const entry = editedDraft(task)
  const check = draftCheck(task, entry)
  const changed = check === 'Email changed'
  const reason = !check ? '' : changed ? 'Email changed since you drafted' : 'Draft predates the reviewed email change'
  const label = changed ? 'Review draft' : check || (entry?.words.trim() ? 'Resume draft' : 'Inspect draft')
  return { review: link(label, 'draft/' + task.id), reason }
}

function appendDraftWarning(container, task) {
  const { review, reason } = draftAction(task)
  if (!reason) return
  review.setAttribute('aria-label', [review.textContent, reason, task.name, labelFor(task)].join(' · '))
  container.append(el('div', 'draft-warning', el('strong', 'due', reason), review))
}

// Reply shortcuts can skip the draft list. Repeat its status, never its text.
function appendDraftStatus(container, task) {
  const check = draftCheck(task, editedDraft(task))
  if (check) container.append(el('small', 'queue-draft-status due', 'Draft · ' + check))
}

function threadEvidence(task, question) {
  const summary = el('summary', '', question)
  summary.setAttribute('aria-label', question + ' · ' + task.name + ' · ' + labelFor(task))
  // A past deadline explains the request, not why the reader closed it.
  const done = completed.has(task.id)
  const details = el('details', 'deadline-evidence', summary,
    latestEvidence(task))
  if (!done) summary.after(p(task.why))
  details.dataset.task = task.id
  details.dataset.view = (done ? 'completed/' : 'active/') + task.id
  details.open = history.state?.expandedDeadlines?.includes(details.dataset.view) ?? false
  // Only a direct activation should move the page. Back may restore several open items.
  summary.addEventListener('click', () => requestAnimationFrame(() => {
    if (!details.isConnected || !details.open) return
    const { height } = details.getBoundingClientRect()
    details.scrollIntoView({ block: height + 16 <= innerHeight ? 'nearest' : 'start' })
  }))
  return details
}
function deadlineItem(task, showDraftWarning) {
  const item = el('li', '', row(task))
  if (showDraftWarning) appendDraftWarning(item, task)
  else appendDraftStatus(item.querySelector('.row span:last-of-type'), task)
  item.append(threadEvidence(task, 'Why it’s due'))
  return item
}

function readyBriefing() {
  const due = open()
  const [lead, ...rest] = due
  const count = due.length
  main.append(el('div', 'tag', edition),
    el('h1', '', 'Good morning, Dinis.'),
    el('p', 'intro', count ? count + (count === 1 ? ' reply' : ' replies') + ' due today. Next by ' + lead.due + '.' : stories.some(s => s.group === 'mine') ? 'All replies complete for today.' : 'No replies due today.'))
  if (!lead) return afterReplies()
  const peopleCount = contacts(due).length
  main.append(link(peopleCount + (peopleCount === 1 ? ' person' : ' people') + ' with replies due', 'people/mine'))
  const centre = el('section','')
  centre.append(el('div', 'due', '● REPLY BY ' + lead.due + ' · Earliest deadline'),
    el('h2', 'lead', labelFor(lead) + ' for ' + lead.name),
    el('p', 'intro', lead.why),
    el('div', 'line', badge(lead), link(lead.name + ' · ' + lead.company, 'contact/' + lead.id),
      emailSource(lead)),
    actions(link('Review thread →', 'thread/' + lead.id, 'primary'), readButton(lead),
      noteButton(lead)))
  appendDraftWarning(centre, lead)
  if (rest.length) centre.append(heading('Also due today'), el('ol', 'later-replies', ...rest.map(task => deadlineItem(task, true))))
  appendCompleted(centre)
  const side = el('aside','', heading('What changed'))
  side.append(...stories.filter(s => s.group === 'check').map(briefingUpdate), waitingSection())
  main.append(el('div', 'grid', centre, side))
}
// Keep the evidence with its focused citation when the pair fits.
function revealSource(link) {
  const evidence = link.closest('figure, .contact-email')
  if (evidence && evidence.getBoundingClientRect().height + 16 <= innerHeight) {
    evidence.scrollIntoView({block:'nearest'})
  } else {
    // A long contact quotation follows the link. Leave room to start reading.
    link.scrollIntoView({block:evidence?.matches('.contact-email') ? 'start' : 'nearest'})
  }
}
function describeSource(citation, quote, id, label) {
  quote.id = id
  citation.classList.add('quoted-source')
  if (label) citation.setAttribute('aria-label', label)
  citation.setAttribute('aria-describedby', id)
  citation.onfocus = () => {
    if (citation.matches(':focus-visible')) revealSource(citation)
  }
}

function replyList(tasks) {
  const list = el('ol', 'replies')
  for (const task of tasks) {
    const message = latest(task)[2]
    const status = read.has(revision(task)) ? 'Read' : 'Unread'
    const done = completed.has(task.id)
    const title = link(el('b', done ? 'tag' : 'due', state(task)), 'thread/' + task.id, 'reply')
    title.append(el('span', '', labelFor(task)))
    if (!done) appendDraftStatus(title, task)
    title.dataset.person = personId(task)
    const quote = el('blockquote', '', '“' + message + '”')
    const citation = emailSource(task)
    if (citation.matches('a')) {
      // A contact can send requests on different threads in the same minute.
      const id = (done ? 'completed-quote-' : 'reply-quote-') + list.childElementCount
      describeSource(citation, quote, id, citation.textContent + ' · ' + labelFor(task))
    }
    const source = el('figure', '', quote, el('figcaption', '', citation, ' · ' + status))
    const item = el('li', '', title)
    if (!done) item.append(p(task.why))
    item.append(source)
    list.append(item)
  }
  return list
}
function people(group, id, coverage = briefingCoverage(stories)) {
  if (coverage.kind !== 'ready') {
    const { loaded, total } = coverage
    const title = heading(total ? 'Reply counts unavailable' : 'No threads found')
    title.id = 'people-status'
    const detail = p(total
      ? loaded + ' of ' + total + ' threads verified. A person or deadline may be missing.'
      : 'The list came back empty. We cannot tell who needs a reply.')
    detail.id = 'people-detail'
    const notice = el('section', 'note person-return', title, detail,
      actions(button('Retry People', () => render(), 'primary'), link('View briefing', 'briefing')))
    notice.tabIndex = -1
    notice.setAttribute('aria-labelledby', title.id)
    notice.setAttribute('aria-describedby', detail.id)
    main.append(el('h1', '', 'People'), notice)
    return
  }
  if (!Object.hasOwn(filters, group)) group = 'mine'
  const due = open()
  const list = key => contacts(key === 'mine' ? due : stories.filter(s => key === 'all' || s.group === key))
  const items = list(group)
  // A saved person may have left this queue since their thread was opened.
  const selected = id ? items.find(s => personId(s) === id) : items[0]
  const person = selected || list('all').find(s => personId(s) === id)
  const tabs = Object.keys(filters).map(key => {
    const rows = list(key)
    const keep = person && rows.some(s => personId(s) === personId(person))
    const route = 'people/' + key + (keep ? '/' + personId(person) : '')
    return link(filters[key] + ' · ' + rows.length, route, group === key ? 'primary' : 'tab')
  })
  const filterBar = actions(...tabs)
  filterBar.setAttribute('role', 'group')
  filterBar.setAttribute('aria-label', 'Filter people')
  const currentFilter = filterBar.querySelector('.primary')
  currentFilter.id = 'current-filter'
  currentFilter.setAttribute('aria-current', 'true')
  main.append(el('h1', '', 'People'), filterBar)
  if (id && !selected) {
    const title = !person ? 'Person unavailable' : group === 'mine'
      ? 'No replies due to ' + person.name : person.name + ' is outside this filter'
    const notice = el('section', 'note person-return', heading(title),
      person ? link('View ' + person.name + ' in All people', 'people/all/' + personId(person))
        : link('Browse all people', 'people/all'))
    notice.tabIndex = -1
    notice.firstChild.id = 'return-title'
    notice.setAttribute('aria-labelledby', 'return-title')
    main.append(notice)
  }
  // Keep the preview next in reading and tab order at every width.
  let rows = el('div','')
  const grid = el('div', 'grid people-grid', rows)
  if (!items.length && !id) rows.append(p('No outstanding replies.'))
  const history = group === 'all' ? completedTasks() : []
  for (const s of items) {
    const replies = group === 'mine' || group === 'all' ? due.filter(task => personId(task) === personId(s)) : []
    const finished = history.filter(task => personId(task) === personId(s))
    const next = replies[0] || finished[0] || s
    const a = row(next, 'people/' + group + '/' + personId(s), replies.length)
    rows.append(a)
    if (s !== selected) continue
    a.firstChild.classList.add('selected')
    a.setAttribute('aria-current', 'true')
    a.setAttribute('aria-describedby', 'current-filter')
    const preview = el('section', 'note', heading(s.name), p(s.role + ' · ' + s.company))
    if (replies.length) {
      preview.append(el('h3', '', replies.length === 1 ? 'You owe one reply' : 'You owe ' + replies.length + ' replies'),
        replyList(replies))
    }
    if (finished.length) {
      preview.append(el('h3', '', 'Completed replies · ' + finished.length),
        p('Marking a reply complete sends no email.'), replyList(finished))
    } else if (!replies.length) {
      preview.append(el('div','tag','Context'), p(s.why), el('blockquote','','“' + latest(s)[2] + '”'),
        emailSource(s))
    }
    const links = actions(link('Open contact →', 'contact/' + next.id + '/' + group, 'primary'))
    if (!replies.length && !finished.length) links.append(link('View thread', 'thread/' + s.id))
    // Move within this view without changing the selected person or browser history.
    const back = button('Back to filters', () => {
      currentFilter.focus({preventScroll:true})
      filterBar.scrollIntoView({block:'center'})
    }, 'filter-return')
    back.setAttribute('aria-describedby', 'current-filter')
    preview.append(links, el('div', 'people-filter-return', el('small', '', filters[group]), back))
    grid.append(el('aside', '', preview))
    rows = el('div','')
    if (s !== items.at(-1)) grid.append(rows)
  }
  const simulate = records => render(undefined, briefingCoverage(records))
  main.append(grid, el('details', 'demo-checks', el('summary', '', 'Try a People refresh'),
    p('Simulate a failed or empty read. Retry to return to the same filter and person.'),
    actions(button('One thread missing', () => simulate(stories.map((s, i) => i ? s : null))),
      button('All reads failed', () => simulate(stories.map(() => null))),
      button('Empty list', () => simulate([])))))
}

// A phone can rotate without crossing the column breakpoint.
let peopleWidth = innerWidth
window.addEventListener('resize', () => {
  const crossed = (peopleWidth < 760) !== (innerWidth < 760)
  const changed = peopleWidth !== innerWidth
  peopleWidth = innerWidth
  const current = document.activeElement
  if (changed && current.matches('.quoted-source:focus-visible')) revealSource(current)
  else if (crossed && current.matches('.people-grid :focus-visible')) current.scrollIntoView({block:'nearest'})
})
// All targets share one newest-first, append-only history per task.
function noteNumber(history, index) {
  return 'Note ' + (history.length - index)
}
function noteButton(task, id, { description, onSaved } = {}) {
  if (id !== undefined && !resolveEmail(task, id)) {
    return el('small', '', 'Private note unavailable for this email.')
  }
  const inline = Boolean(description)
  const scope = id === undefined ? 'task' : 'email'
  const note = button('', () => {
    showPanel(task, id, saved => {
      refresh()
      if (saved) onSaved?.()
    })
    // A new count can make the button taller while the dialog has focus.
    if (panel.open) panel.addEventListener('close', () => {
      if (document.activeElement === note) note.scrollIntoView({block:'nearest'})
    }, {once:true})
  }, inline ? 'email-note' : 'private-note')
  function refresh() {
    const entry = taskNotes.get(task.id)
    const draft = entry?.drafts.get(id)
    // A task note also quotes an email, but belongs to the task alone.
    const history = entry?.saved ?? []
    const matches = item => item.emailId === id
    const count = history.filter(matches).length
    const label = inline
      ? (draft ? 'Resume private note' : 'Private note on this email')
      : (draft ? 'Resume private ' : 'Private ') + scope + ' note'
    // The latest save for this button can precede saves on other emails.
    const saved = count ? count + (count === 1 ? ' note' : ' notes')
      + ' saved in this tab · Latest is ' + noteNumber(history, history.findIndex(matches)) : ''
    note.replaceChildren(el('span', '', label))
    if (saved) note.append(' ', el('small', '', saved))
    note.setAttribute('aria-label', [[label, saved].filter(Boolean).join(' '), description].filter(Boolean).join(' · '))
  }
  refresh()
  return note
}

function evidence(s, emailId, { inlineNotes = false } = {}) {
  const selected = resolveEmail(s, emailId)
  const entries = s.messages.map((message, index) => {
    const [time, who, words, id] = message
    const byline = el('span', '', el('strong','',who), ' · Email · ' + demoDate(time))
    const quote = el('blockquote','', '“' + words + '”')
    const item = el('article', '', byline, quote)
    if (inlineNotes) {
      // A missing ID must never fall through to a task-level note.
      if (resolveEmail(s, id) === message) {
        const description = who + ' · ' + demoDate(time) + ' · ' + (index + 1) + ' of ' + s.messages.length
        item.append(noteButton(s, id, { description }))
      } else {
        item.append(el('small', '', 'Private note unavailable for this email.'))
      }
    }
    if (message === selected) {
      item.className = 'email-target note'
      item.prepend(el('div','tag','Selected email'))
      item.setAttribute('aria-label', 'Selected email · ' + who + ' · ' + demoDate(time))
      quote.id = 'email-quote'
      item.setAttribute('aria-describedby', quote.id)
      item.tabIndex = -1
      // The citation receives focus on arrival. Tab goes straight to its note.
      byline.id = 'email-byline'
      const note = noteButton(s, id)
      note.setAttribute('aria-describedby', byline.id)
      item.append(note)
    }
    return item
  })
  if (emailId !== undefined && !selected) {
    const missing = el('p', 'email-target note', 'Selected email unavailable. Showing the current thread.')
    missing.append(' ', noteButton(s, emailId))
    missing.tabIndex = -1
    entries.unshift(missing)
  }
  return entries
}
// All demo timestamps are in December. Retain the original message for same-minute citations.
function emailHistory(tasks) {
  return tasks.flatMap(task => task.messages.map(message =>
    ({task, message, date: demoDate(message[0])})))
    .sort((a,b) => b.date.localeCompare(a.date, 'en-GB', {numeric:true}))
}

// Show only the state of notes attached directly to this identified email.
// A task note can quote the same message without belonging to it.
function activityNoteStatus(task, id) {
  const entry = taskNotes.get(task.id)
  if (!entry) return
  const draft = entry.drafts.get(id)
  const saved = entry.saved.filter(note => note.emailId === id)
  if (!draft && !saved.length) return
  const parts = []
  if (draft) parts.push('Unfinished private note')
  if (saved.length) parts.push(saved.length + (saved.length === 1 ? ' private note' : ' private notes') + ' saved')
  const status = el('span', 'event-notes', parts.join(' · ') + ' · This tab only')
  if (sourceIssues(task, draft ? [draft, ...saved] : saved).some(Boolean)) {
    status.append(el('span', 'due', 'Email changed · Check the original in your notes'))
  }
  return status
}

// Each Activity visit has its own search. Only an opaque key survives in history.
const activityVisits = new Map()
// Capture the citation as displayed, even if the data changes before the click.
const activitySources = new WeakMap()
function activity(coverage = briefingCoverage(stories)) {
  main.append(el('h1','','Activity'))
  if (coverage.kind !== 'ready') {
    const { loaded, total } = coverage
    const title = heading(total ? 'Email history incomplete' : 'No threads found')
    title.id = 'activity-status'
    const detail = p(total
      ? loaded + ' of ' + total + ' threads verified. Search results may be missing.'
      : 'The thread list came back empty. We cannot check your email history.')
    detail.id = 'activity-detail'
    const retry = button('Retry Activity', () => {
      render()
      // Keep the restored citation focused when returning from a thread.
      if (document.activeElement === main) $('#email-search')?.focus()
    }, 'primary')
    const notice = el('section', 'note activity-return', title, detail, retry)
    notice.tabIndex = -1
    notice.setAttribute('aria-labelledby', title.id)
    notice.setAttribute('aria-describedby', detail.id)
    main.append(notice)
    return
  }
  main.append(el('p','intro','Email history · London time'))
  const search = el('input', '')
  search.type = 'search'
  search.id = 'email-search'
  search.autocomplete = 'off'
  const visit = history.state?.activityVisit ?? crypto.getRandomValues(new Uint32Array(4)).join('-')
  const saved = activityVisits.get(visit)
  search.value = saved?.query ?? ''
  let direction = saved?.direction ?? 'all'
  search.placeholder = 'Name, date, due time or words'
  const label = el('label', '', 'Find an email')
  label.htmlFor = search.id
  const count = el('output', 'notice')
  count.id = 'email-count'
  count.setAttribute('aria-live', 'polite')
  const hint = el('small', 'notice')
  const target = 'a.event-link, button.show-matches'
  hint.id = 'email-hint'
  const clear = button('Clear search', reset)
  const results = el('div', '')
  const options = el('div', 'mail-direction')
  options.setAttribute('role', 'radiogroup')
  options.setAttribute('aria-label', 'Email direction')
  for (const name of ['All', 'Received', 'Sent']) {
    const radio = el('input', '')
    radio.type = 'radio'
    radio.name = 'direction'
    radio.value = name.toLowerCase()
    radio.checked = radio.value === direction
    radio.onchange = () => {
      direction = radio.value
      updateSearch()
    }
    options.append(el('label', '', radio, name))
  }
  const noted = el('input', '')
  noted.type = 'checkbox'
  noted.checked = Boolean(saved?.noted)
  noted.onchange = updateSearch
  const simulate = records => render(undefined, briefingCoverage(records))
  main.append(el('div', 'email-search', label, search, clear), options, count, hint, results,
    el('details', 'demo-checks', el('summary', '', 'Try an Activity refresh'),
      p('Simulate a failed or empty read. Retry to recover your search.'),
      actions(button('One thread missing', () => simulate(stories.map((s, i) => i ? s : null))),
        button('All reads failed', () => simulate(stories.map(() => null))),
        button('Empty list', () => simulate([])))))
  const events = emailHistory(stories)
  const rows = []
  let outside
  for (const {task, message, date} of events) {
    const [, who, words, id] = message
    const address = (who === 'You' ? 'To ' : 'From ') + task.name
    const route = 'thread/' + task.id
    const source = resolveTask(stories, task.id) === task && resolveEmail(task, id)
    const sameMinute = events.some(other => other.task === task && other.date === date &&
      other.message[1] === who && other.message[3] !== id)
    const title = labelFor(task) + (source && sameMinute ? ' · ' + id : '')
    const headline = source ? link('', route + '/email/' + id, 'event-link') : el('div','event-link')
    const contact = el('strong', '', address)
    const company = task.company?.trim()
    if (company) contact.append(el('small', '', company))
    headline.append(el('span','',date), contact, el('span','',title))
    const deadline = task.group === 'mine' && task.due && !completed.has(task.id) ? state(task) : ''
    const due = deadline && el('span', '', deadline)
    const next = completed.has(task.id) ? 'Completed in this demo. No email sent.' :
      task.group === 'mine' ? 'Your reply · ' :
      task.group === 'waiting' ? 'Waiting on ' + task.name :
      [state(task), task.why].filter(Boolean).join(' · ')
    const info = el('small', 'event-status', next, due, source ? '' : ' · Email link unavailable')
    const notes = source && activityNoteStatus(task, id)
    if (notes) info.append(notes)
    const quote = el('blockquote', '')
    quote.id = 'event-quote-' + rows.length
    // Match whole display tokens by substring so highlighting never splits
    // original spelling, combining characters or emoji at a normalised offset.
    const parts = words.split(/(\s+)/u)
    function showEvidence(terms) {
      if (due) {
        const hit = terms.some(term => deadline.toLowerCase().includes(term))
        due.replaceChildren(hit ? el('mark', '', deadline) : deadline)
      }
      let matched = false
      const tokens = parts.map(part => {
        const key = part.normalize('NFC').toLowerCase()
        if (!terms.some(term => key.includes(term))) return part
        matched = true
        return el('mark', '', part)
      })
      quote.replaceChildren('“', ...tokens, '”')
      // A changed citation already describes both versions in reading order.
      if (source && quote.id !== 'current-quote') {
        headline.setAttribute('aria-describedby', matched ? info.id + ' ' + quote.id : info.id)
      }
    }
    const article = el('article','event',headline, info, quote)
    if (source) {
      info.id = 'event-state-' + rows.length
      headline.setAttribute('aria-describedby', info.id)
      headline.onfocus = () => {
        if (!headline.matches(':focus-visible')) return
        const fits = quote.getBoundingClientRect().bottom - headline.getBoundingClientRect().top <= innerHeight - 16
        const end = fits && quote.querySelector('mark') ? quote : info
        if (end.getBoundingClientRect().bottom > innerHeight) end.scrollIntoView({block:'nearest'})
      }
      activitySources.set(headline, { visit, date, address, words })
      const prior = saved?.source
      const returning = prior && history.state?.hash === headline.hash
      if (returning) outside = { headline, task, message }
      if (returning && (prior.words !== words || prior.date !== date || prior.address !== address)) {
        const change = el('div', 'email-change',
          el('strong', 'due', 'Email changed since you opened it'),
          el('small', '', 'Earlier · ' + prior.address + ' · ' + prior.date),
          el('blockquote', '', '“' + prior.words + '”'),
          el('strong', '', 'Current email'))
        change.id = 'email-change'
        quote.id = 'current-quote'
        headline.setAttribute('aria-describedby', info.id + ' email-change current-quote')
        quote.before(change)
      }
    }
    rows.push({
      direction: who === 'You' ? 'sent' : 'received',
      text: [date, address, company, title, words, deadline].join(' ').normalize('NFC').toLowerCase(),
      article, showEvidence, hasNote: Boolean(notes)
    })
  }
  // Keep the filter reachable if the last unfinished note was cleared while away.
  if (noted.checked || rows.some(row => row.hasNote)) {
    options.after(el('label', 'contact-filter activity-notes', noted, 'With private notes'))
  }
  function filter() {
    const terms = search.value.normalize('NFC').toLowerCase().split(/\s+/).filter(Boolean)
    const inScope = row => direction === 'all' || row.direction === direction
    const total = rows.filter(inScope).length
    const byText = rows.filter(row => terms.every(term => row.text.includes(term)))
    const found = noted.checked ? byText.filter(row => row.hasNote) : byText
    const matches = found.filter(inScope)
    for (const row of matches) row.showEvidence(terms)
    results.replaceChildren(...matches.map(row => row.article))
    clear.disabled = !search.value
    const kind = direction === 'all' ? 'emails' : direction + ' emails'
    if (matches.length) {
      count.textContent = matches.length + ' of ' + total + ' ' + kind + (noted.checked ? ' · With private notes' : '')
    } else if (found.length || (byText.length && !byText.some(inScope))) {
      // Prefer keeping private notes selected. Relax both filters only if
      // neither change alone could reveal a matching email.
      const includeUnnoted = !found.length
      const other = direction === 'sent' ? 'received' : 'sent'
      const size = includeUnnoted ? byText.length : found.length
      const summary = size + ' ' + other + (size === 1 ? ' email' : ' emails') +
        (includeUnnoted ? ' without notes' : '')
      count.textContent = 'No matching ' + kind + (noted.checked ? ' with private notes' : '') + '. ' + summary + ' found.'
      results.append(button('Show ' + summary, () => {
        const radio = options.querySelector('input[value="' + other + '"]')
        if (includeUnnoted) noted.checked = false
        radio.click()
        radio.focus()
      }, 'show-matches'))
    } else if (noted.checked && byText.length) {
      count.textContent = 'No matching emails with private notes.'
      results.append(button('Include emails without notes', () => {
        noted.click()
        noted.focus()
      }, 'show-matches'))
    } else {
      count.textContent = 'No matching emails. Try fewer words or clear the search.'
    }
    const first = results.querySelector(target)
    hint.hidden = !first
    hint.textContent = first?.matches('button')
      ? 'Enter moves to the suggested filter change. Escape returns to search.'
      : 'Enter moves to the first email link. Escape returns to search.'
    search.setAttribute('aria-describedby', hint.hidden ? count.id : count.id + ' ' + hint.id)
  }
  // Move focus without opening a message or changing the current search.
  results.onkeydown = event => {
    if (event.isComposing || !event.target.matches(target)) return
    // Holding Enter in the field should not open an email or change a filter.
    if (event.key === 'Enter' && event.repeat) event.preventDefault()
    if (event.key === 'Escape') {
      event.preventDefault()
      search.focus()
    }
  }
  function updateSearch() {
    main.querySelector('.outside-search')?.remove()
    // Editing after Back retires the old selection. A later visit must not
    // mistake an intentional filter change for a missing email.
    if (history.state?.activityVisit !== visit || history.state?.hash) {
      history.replaceState({ internal:history.state?.internal, activityVisit:visit }, '')
    }
    if (search.value || direction !== 'all' || noted.checked) {
      activityVisits.set(visit, { query:search.value, direction, noted: noted.checked })
    } else activityVisits.delete(visit)
    filter()
  }
  function reset() {
    search.value = ''
    updateSearch()
    search.focus()
  }
  search.oninput = updateSearch
  search.onkeydown = event => {
    if (event.isComposing) return
    if (event.key === 'Enter' && !event.repeat) {
      event.preventDefault()
      results.querySelector(target)?.focus()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      if (!event.repeat) reset()
    }
  }
  filter()
  // Keep a changed citation separate from the count and the matching rows.
  if (outside && !outside.headline.isConnected) {
    const citation = emailSource(outside.task, outside.message)
    activitySources.set(citation, { ...activitySources.get(outside.headline), recovered:true })
    count.prepend('The selected email is no longer in these results. ')
    count.after(el('div', 'outside-search',
      el('strong', '', 'Open the selected email outside this search'), citation))
  }
}
function contactEmail({task, message}, onSaved, index = 0) {
  const title = labelFor(task)
  const citation = emailSource(task, message)
  const status = el('b', task.due && !completed.has(task.id) ? 'due' : 'tag', state(task))
  const quote = el('blockquote', '', '“' + message[2] + '”')
  const item = el('article', 'contact-email', el('h3', '', title),
    el('div', 'line', status, citation), quote)
  // Only a uniquely identified email can own a note. Never substitute the selected task.
  if (citation.matches('a')) {
    const description = citation.textContent + ' · ' + title
    describeSource(citation, quote, 'contact-quote-' + index, description)
    item.append(noteButton(task, message[3], { description, onSaved }))
  } else {
    citation.append(' · Private note unavailable')
  }
  return item
}

function contactHistory(selected, related) {
  const historyHeading = heading('Recent activity')
  const events = emailHistory(related)
  if (events.length < 2) return [historyHeading, ...events.map(event => contactEmail(event))]

  const multiple = related.length > 1
  const outgoing = event => event.message[1] === 'You'
  const mixed = events.some(outgoing) && events.some(event => !outgoing(event))
  const sent = el('input', '')
  sent.type = 'checkbox'
  sent.checked = mixed && Boolean(history.state?.contactSent)
  const sentFilter = el('label', 'contact-filter', sent, 'Emails I sent')
  const only = el('input', '')
  only.type = 'checkbox'
  only.checked = multiple && Boolean(history.state?.contactOnly)
  const name = el('span', '', labelFor(selected))
  name.id = 'contact-filter-name'
  const title = el('small', '', 'Selected thread · ', name)
  title.id = 'contact-filter-title'
  only.setAttribute('aria-describedby', name.id)
  const filter = el('label', 'contact-filter', only, 'Only this thread')
  const noted = el('input', '')
  noted.type = 'checkbox'
  const notesFilter = el('label', 'contact-filter', noted, 'With saved notes')
  const count = el('output', 'notice')
  count.id = 'contact-count'
  const controls = el('div', 'line contact-scope', ...(mixed ? [sentFilter] : []), ...(multiple ? [filter] : []), count)
  const list = el('div', '')

  function hasNote({task, message}) {
    const id = message[3]
    return resolveEmail(task, id) === message &&
      taskNotes.get(task.id)?.saved.some(note => note.emailId === id)
  }
  count.hidden = !multiple && !mixed
  // Reveal the filter on first save without replacing the button that regains focus.
  function offerNotes() {
    count.hidden = false
    if (!notesFilter.parentNode) count.before(notesFilter)
  }
  if (events.some(hasNote)) {
    offerNotes()
    noted.checked = Boolean(history.state?.contactNoted)
  }
  function update() {
    const candidates = noted.checked ? events.filter(hasNote) : events
    const matches = sent.checked ? candidates.filter(outgoing) : candidates
    const withinThread = rows => only.checked ? rows.filter(event => event.task === selected) : rows
    const shown = withinThread(matches)
    list.replaceChildren(...shown.map((event, index) => contactEmail(event, offerNotes, index)))
    count.textContent = shown.length + ' of ' + events.length + ' emails'
    if (shown.length) return

    // Widen the thread first when a sent match exists elsewhere. Keep saved notes in scope.
    const clearSent = sent.checked && !matches.length
    const available = clearSent ? candidates : matches
    const across = only.checked && !withinThread(available).length
    const total = across ? available.length : withinThread(available).length
    const direction = sent.checked ? ' sent' : ''
    const scope = noted.checked ? ' with saved notes' : ''
    count.textContent = 'No' + direction + ' emails' + scope + (only.checked ? ' in this thread.' : '.')
    const label = 'Show ' + total + (clearSent ? ' received' : direction) +
      (total === 1 ? ' email' : ' emails') + scope + (across ? ' across threads' : '')
    list.append(button(label, () => {
      if (clearSent) sent.checked = false
      if (across) only.checked = false
      applyFilters()
      const first = list.querySelector('a.email-link')
      if (first) first.focus()
      else (clearSent ? sent : only).focus()
    }, 'show-matches'))
  }
  only.onchange = noted.onchange = sent.onchange = applyFilters
  function applyFilters() {
    history.replaceState({ ...history.state, contactOnly: only.checked, contactNoted: noted.checked,
      contactSent: sent.checked }, '')
    update()
  }
  update()
  return [historyHeading, ...(multiple ? [title] : []), controls, list]
}

// Keep each private reply beside the commitment it belongs to.
function contactDraft(task) {
  if (!editedDraft(task)?.words.trim()) return []
  const { review, reason } = draftAction(task)
  review.className = 'contact-draft'
  review.replaceChildren(el('span', '', review.textContent))
  if (reason) review.append(' ', el('small', 'due', reason))
  review.setAttribute('aria-label', [review.textContent, labelFor(task), state(task)].join(' · '))
  return [review]
}

function meetingQuote(source) {
  return el('figure', '', el('blockquote', '', '“' + source.note + '”'),
    el('figcaption', '', 'Your note · ' + source.event + ' · ' + source.date))
}

function connections(task) {
  const people = introductionsBy(task, stories)
  if (!people.length) return []
  return [heading('Introductions by ' + task.name), ...people.map(person =>
    el('div', 'introduction', meetingQuote(person.introduction),
      link('View ' + person.name, 'contact/' + person.id)))]
}

function introduction(task) {
  const record = introductionFor(task, stories)
  if (!record) return p('No note about how you met ' + task.name + '.')
  const { source, introducer } = record
  const summary = el('summary', '', 'Meeting note · ' + source.date)
  const note = el('details', '', summary, meetingQuote(source))
  note.open = Boolean(history.state?.introductionOpen)
  summary.onclick = () => requestAnimationFrame(() => {
    if (note.isConnected && note.open) {
      note.scrollIntoView({block:note.offsetHeight + 16 <= innerHeight ? 'nearest' : 'start'})
    }
  })
  const caption = introducer ? introducer.name + ' introduced you at ' + source.event + '.' : source.event
  return el('div', 'introduction', p(caption), note,
    introducer ? link('View ' + introducer.name, 'contact/' + introducer.id)
      : el('small', '', 'Introducer profile unavailable'))
}

function contact(s, group) {
  const back = Object.hasOwn(filters, group) ? group : 'all'
  const related = stories.filter(task => personId(task) === personId(s))
  // Keep the selected thread and its private note together, even when another reply is due first.
  const [next] = briefingCoverage(related).kind === 'ready' ? queue(related, completed) : []
  const others = related.filter(task => task !== s && task !== next)
  main.append(link('← People', 'people/' + back + '/' + personId(s)),
    el('div','line',badge(s),el('h1','',s.name)), el('p','intro',s.role + ' · ' + s.company))
  if (next && next !== s) {
    const reply = link(el('b', 'due', 'Your next reply · ' + state(next)), 'thread/' + next.id, 'contact-next')
    reply.append(el('span', '', labelFor(next)))
    main.append(reply, ...contactDraft(next))
  }
  const title = el('span', '', labelFor(s))
  title.id = 'contact-thread'
  const review = link('Review thread →', 'thread/' + s.id)
  const note = noteButton(s)
  for (const control of [review, note]) control.setAttribute('aria-describedby', title.id)
  main.append(
    el('div', 'note line', el('b', '', state(s)), title, review, ...contactDraft(s), note),
    el('div','grid',el('section','',heading('Where we left off'),p(s.why),
      ...contactHistory(s, related)),
    el('aside','', heading('How you met'), introduction(s), ...connections(s),
      ...(others.length ? [heading('Other tasks'), ...others.map(t => row(t))] : []))))
}
// A keyboard can cover the page without changing its layout viewport.
const replySizes = new WeakMap()
// A review can resize the draft before the reader returns to it.
const reviewingEnd = new WeakMap()
let replyFrame

// Shift+Left and Ctrl+Shift+Left can select a final character or word.
// Keep longer backward selections anchored at the reader’s active end.
function atReplyEnd(editor) {
  const { value, selectionStart, selectionEnd, selectionDirection } = editor
  if (!value || selectionEnd !== value.length) return false
  if (selectionDirection !== 'backward' || selectionStart === selectionEnd) return true
  if (!Intl.Segmenter) return selectionStart === selectionEnd - 1
  const characters = new Intl.Segmenter(undefined, { granularity:'grapheme' }).segment(value)
  if (characters.containing(selectionEnd - 1).index === selectionStart) return true
  // Ctrl+Shift+Left also selects trailing spaces. Exclude line breaks and
  // keep the active end in place if a single long reference wraps over lines.
  const words = new Intl.Segmenter(undefined, { granularity:'word' }).segment(value)
  const first = words.containing(selectionStart)
  if (!first.isWordLike || first.index !== selectionStart) return false
  const selected = value.slice(selectionStart)
  if (/[^ ]/.test(selected.slice(first.segment.length))) return false
  const style = getComputedStyle(editor)
  const available = editor.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  const context = document.createElement('canvas').getContext('2d')
  if (!context || !style.font) return false
  context.font = style.font
  return context.measureText(selected).width <= available
}

function nearReplyEnd(editor) {
  const gap = editor.scrollHeight - editor.clientHeight - editor.scrollTop
  return gap <= parseFloat(getComputedStyle(editor).lineHeight) / 2
}

function rememberReplyScroll() {
  const size = replySizes.get(this)
  // Ignore scroll events from reflow until the new dimensions are measured.
  if (size && size.width === this.clientWidth && size.height === this.clientHeight) {
    size.follow = nearReplyEnd(this)
  }
}

function scheduleReplyView() {
  if (replyFrame || !$('#reply')) return
  replyFrame = requestAnimationFrame(() => {
    replyFrame = null
    const editor = $('#reply')
    if (!editor) return
    const view = window.visualViewport
    const form = editor.closest('.reply-editor')
    if (view && view.scale !== 1) {
      form.style.removeProperty('--reply-height')
      return
    }
    const top = view?.offsetTop ?? 0
    const height = view?.height ?? innerHeight
    form.style.setProperty('--reply-height', height + 'px')
    const prior = replySizes.get(editor)
    const size = { width:editor.clientWidth, height:editor.clientHeight }
    if (reviewingEnd.has(editor)) {
      // Stop following the ending if the reader scrolled away during review.
      if (editor.scrollTop === reviewingEnd.get(editor)) {
        editor.scrollTop = editor.scrollHeight
        reviewingEnd.set(editor, editor.scrollTop)
      } else reviewingEnd.delete(editor)
      if (document.activeElement === editor) reviewingEnd.delete(editor)
    }
    const focused = document.activeElement === editor
    if (focused && prior?.follow && (size.width < prior.width || size.height < prior.height) && atReplyEnd(editor)) {
      editor.scrollTop = editor.scrollHeight
    }
    size.follow = nearReplyEnd(editor)
    replySizes.set(editor, size)
    if (!focused) return
    const box = editor.getBoundingClientRect()
    // Include the focus outline and leave already-visible drafts in place.
    if (box.top < top + 8 || box.bottom > top + height - 8) {
      scrollBy(0, box.top + box.height / 2 - top - height / 2)
    }
  })
}
window.addEventListener('resize', scheduleReplyView)
window.visualViewport?.addEventListener('resize', scheduleReplyView)
window.visualViewport?.addEventListener('scroll', scheduleReplyView)

function focusReply() {
  const editor = $('#reply')
  editor.focus({preventScroll:true})
  editor.scrollIntoView({block:'center'})
}

function inspectDraft(s, notice) {
  // Keep the original email snapshot until the reader reviews a changed thread.
  const snapshot = () => ({ version: revision(s), messages: s.messages.map(message => [...message]) })
  const entry = drafts.get(s.id) ?? { words: s.draft ?? '', source: snapshot() }
  drafts.set(s.id, entry)
  const current = snapshot()
  const changed = entry.source.version !== current.version
  // Native Undo can restore the opening draft after a newer edit. Keep its
  // provenance only for this editor's lifetime, without a draft history.
  const openingWords = entry.words.trim()
  const openingVersion = entry.words === s.draft ? suggestionVersions.get(s.id) : entry.wordsVersion
  const editor = el('textarea', '')
  editor.rows = 6
  editor.id = 'reply'
  editor.onfocus = scheduleReplyView
  editor.onscroll = rememberReplyScroll
  editor.value = entry.words
  // Carry only the position across a review of this draft. Navigation to
  // another task and a reload must never inherit the previous selection.
  function refreshDraft(message) {
    const { selectionStart, selectionEnd, selectionDirection, scrollTop } = editor
    const follow = nearReplyEnd(editor) && atReplyEnd(editor)
    render(message)
    const next = $('#reply')
    if (!next || next.value !== editor.value) return
    next.setSelectionRange(selectionStart, selectionEnd, selectionDirection)
    next.scrollTop = follow ? next.scrollHeight : scrollTop
    if (follow) reviewingEnd.set(next, next.scrollTop)
  }
  // Reviewing a thread updates the evidence snapshot, not the wording of a reply.
  const origin = el('p', '')
  origin.id = 'reply-origin'
  origin.setAttribute('aria-live', 'polite')
  function describeReply() {
    const suggested = entry.words === s.draft
    const version = suggested ? suggestionVersions.get(s.id) : entry.wordsVersion
    const earlier = Boolean(entry.words.trim()) && version !== current.version
    const wording = suggested ? 'Suggested reply' : 'Your edits'
    const text = !entry.words.trim() ? 'Write your own reply' : earlier
      ? wording + ' · The thread changed. Check the wording.'
      : suggested ? 'Suggested reply · Check before use.' : wording
    // Announce a change of status only, never the text being typed.
    if (origin.textContent !== text) {
      origin.className = earlier ? 'due' : 'reply-origin'
      origin.textContent = text
      if (document.activeElement === editor) scheduleReplyView()
    }
  }
  describeReply()
  editor.oninput = () => {
    entry.words = editor.value
    entry.wordsVersion = openingWords && entry.words.trim() === openingWords
      ? openingVersion : current.version
    describeReply()
  }
  editor.setAttribute('aria-describedby', 'reply-topic reply-context reply-status reply-origin reply-notice')
  const label = el('label', '', 'Private reply draft')
  label.htmlFor = editor.id
  const actor = completed.has(s.id) ? 'Completed' :
    s.group === 'mine' ? 'Your reply · ' + state(s) : state(s)
  const topic = el('h1', '', labelFor(s))
  topic.id = 'reply-topic'
  const recipient = [s.name, s.company].filter(Boolean).join(' · ')
  const context = p(recipient + ' · ' + actor)
  context.id = 'reply-context'
  const status = el('p', changed ? 'due' : 'tag',
    changed ? 'Email changed · Review before replying' : 'Latest email')
  status.id = 'reply-status'
  status.tabIndex = -1
  if (changed && notice) status.setAttribute('aria-describedby', 'reply-notice')
  const quotes = new Map()
  function quote(message) {
    const [time, who, words] = message
    const text = el('span', '', words)
    const figure = el('figure', '', el('figcaption', '', who + ' · Email · ' + demoDate(time)),
      el('blockquote', '', '“', text, '”'))
    quotes.set(message, { figure, text })
    return figure
  }
  const source = el('section', 'reply-source', status)
  if (!changed) {
    source.append(quote(current.messages.at(-1)))
    // Keep the latest quote in sight and show the preceding conversation once.
    if (current.messages.length > 1) {
      const earlier = el('details', 'earlier-emails',
        el('summary', '', 'Earlier emails (' + (current.messages.length - 1) + ')'),
        ...evidence(s).slice(0, -1),
        button('Return to draft', () => {
          earlier.open = false
          focusReply()
        }))
      source.append(earlier)
    }
  }
  if (changed) {
    const previous = entry.source.messages
    const range = changedRange(previous, current.messages)
    const latestChanged = JSON.stringify(current.messages.at(-1)) !== JSON.stringify(previous.at(-1))
    // Only a single edit at the end can be explained by the two latest quotes alone.
    if (latestChanged && range.before.length <= 1 && range.after.length <= 1) {
      source.append(quote(current.messages.at(-1)),
        el('p', 'tag', 'Previous email reference'), quote(previous.at(-1)))
    } else {
      const group = (label, messages) => el('div', 'revision-group', el('b', '', label),
        ...(messages.length ? messages.map(quote) : [p('No email here in this version.')]))
      if (latestChanged) {
        status.textContent = 'Email changed · Review multiple changes before replying'
        source.append(p('Compare both versions. Emails between changes are included for context.'))
      } else {
        source.append(quote(current.messages.at(-1)), p('An earlier message changed. The latest email is the same.'))
      }
      source.append(group('Current version', range.after), group('Previous version', range.before))
    }
    // Only compare a unique ID shown in both versions. Adjacent quotes can
    // belong to different emails, even with the same sender and timestamp.
    for (const message of current.messages) {
      const id = message[3]
      const prior = resolveEmail(entry.source, id)
      if (!prior || resolveEmail(current, id) !== message) continue
      const before = quotes.get(prior), after = quotes.get(message)
      if (!before || !after) continue
      const [time, who, words] = prior
      const fields = markEmailChanges({ time, who, quote: words }, message, before.text, after.text)
      if (fields.length) after.figure.querySelector('figcaption').after(
        el('small', 'changed-fields', 'Changed · ' + fields.join(', ')))
    }
    source.append(el('details', '', el('summary', '', 'Full conversation'), ...evidence(s)),
      actions(button('I reviewed the thread', () => {
        // A second change during review must not be acknowledged sight unseen.
        const unchanged = revision(s) === current.version
        if (unchanged) entry.source = current
        refreshDraft(unchanged ? 'Review recorded in this tab. Draft kept.' : 'Email changed again. Check the latest version.')
        if (unchanged) focusReply()
        else $('#reply-status').focus()
      }), button('Keep editing', focusReply)))
  } else if (s.id === 'maya' && current.messages.at(-1)[0] === '08:42') {
    const promise = resolveEmail(s, 'pilot-promise')
    function simulate({ correct, incoming }) {
      if (revision(s) === current.version) {
        if (correct) promise[2] = 'I’ll send one possible date tomorrow.'
        if (incoming) s.messages.push(['09:10', 'Maya', 'Thursday is no longer possible.', 'pilot-change'])
      }
      refreshDraft()
      $('#reply-status').focus()
    }
    if (promise && promise[2].includes('two possible dates')) {
      source.append(
        button('Simulate correction and new email', () => simulate({ correct:true, incoming:true })),
        button('Simulate earlier correction', () => simulate({ correct:true })))
    }
    source.append(button('Simulate new email', () => simulate({ incoming:true })))
  }
  // When the evidence stacks above the editor, the heading can be far offscreen.
  // The field already references the originals for assistive technology.
  const reminder = el('p', 'reply-reminder', el('strong', '', recipient), el('br', ''), topic.textContent)
  reminder.setAttribute('aria-hidden', 'true')
  const form = el('section', 'reply-editor', label, reminder, origin, editor,
    el('small', '', notice || 'Only in this tab until reload. Nothing is sent.'),
    actions(readButton(s), noteButton(s)))
  // Editing changes the wording's provenance, but review is still pending.
  // Move focus in place so the browser keeps the selection and undo history.
  if (changed) {
    const review = button('Review email changes', () => {
      status.focus({preventScroll:true})
      status.scrollIntoView({block:'start'})
    }, 'review-changes')
    review.setAttribute('aria-controls', status.id)
    editor.before(review)
  }
  form.querySelector('small').id = 'reply-notice'
  main.append(backLink('thread/' + s.id), topic, context,
    el('div','grid reply-review',source,form))
}
function nextReply() {
  if (briefingCoverage(stories).kind !== 'ready') {
    return link('Check briefing coverage', 'briefing', 'next-reply')
  }
  const [next] = open()
  if (!next) return link('All replies complete · View briefing →', 'briefing', 'next-reply')
  const summary = el('span', '', el('b', 'tag', 'Next reply · Due ' + next.due),
    el('br', ''), labelFor(next) + ' for ' + next.name + ' →')
  appendDraftStatus(summary, next)
  return link(summary, 'thread/' + next.id, 'next-reply')
}

function threadSummary(s) {
  const stamp = 'Latest email · ' + demoDate(latest(s)[0])
  const status = read.has(revision(s)) ? 'Read' : 'Unread'
  const thread = link(el('div', 'row', badge(s),
    el('span', '', el('strong', '', s.name), ' · ' + s.company, el('br', ''),
      labelFor(s), el('br', ''), el('small', '', stamp + ' · ' + status))),
    'thread/' + s.id, 'rowlink')
  const question = s.group === 'waiting' ? 'Why you’re waiting' : 'Why check first'
  return el('article', '', thread, threadEvidence(s, question))
}

function appendEditedDrafts(tasks, title, detail) {
  const list = el('ul', 'draft-links')
  for (const task of tasks) {
    const entry = editedDraft(task)
    if (!entry) continue
    const check = draftCheck(task, entry)
    const resume = link(el('span', '', task.name + ' · ' + labelFor(task)), 'draft/' + task.id)
    resume.append(el('small', check ? 'due' : '',
      state(task) + (check ? ' · ' + check : '')))
    list.append(el('li', '', resume))
  }
  if (list.childElementCount) main.append(el('section', 'edited-drafts',
    heading(title), p(detail + ' Edits stay in this tab until reload. Nothing is sent.'), list))
}

// Compare the captured email independently of the rest of its thread.
function compareEmail(task, original) {
  const now = resolveEmail(task, original.id)
  if (!now) return { status: 'The current email cannot be identified.' }
  const [time, who, words] = now
  if (time === original.time && who === original.who && words === original.quote) {
    return { status: 'This email is unchanged.', unchanged: true }
  }
  return { status: 'Email changed', current: now }
}

function markEmailChanges(original, [time, who, words], priorQuote, quote) {
  const fields = []
  if (original.who !== who) fields.push('sender')
  if (original.time !== time) fields.push('time')
  if (original.quote !== words) {
    fields.push('wording')
    // Keep complete quotes. Mark the span from the first to the last edit,
    // including any intervening context, without splitting a word or emoji.
    const before = original.quote.split(/(\s+)/u)
    const after = words.split(/(\s+)/u)
    const limit = Math.min(before.length, after.length)
    let start = 0, end = 0
    while (start < limit && before[start] === after[start]) start++
    while (end < limit - start && before.at(-1 - end) === after.at(-1 - end)) end++
    function highlight(node, parts) {
      const stop = parts.length - end
      if (start === stop) return
      node.replaceChildren(parts.slice(0, start).join(''),
        el('mark', '', parts.slice(start, stop).join('')), parts.slice(stop).join(''))
    }
    highlight(priorQuote, before)
    highlight(quote, after)
  }
  return fields
}

function currentEmail(original, message, priorQuote) {
  const [time, who, words] = message
  const quote = el('q', '', words)
  const fields = markEmailChanges(original, message, priorQuote, quote)
  return el('span', 'note-source current-email',
    el('span', 'changed-fields', 'Changed · ' + fields.join(', ')),
    'Current · ' + who + ' · ' + demoDate(time), quote)
}

// A later reply alone does not invalidate the email a note cites.
function sourceIssues(task, saved) {
  const version = revision(task)
  return saved.map(({source}) => {
    if (source.version === version) return ''
    const result = compareEmail(task, source)
    if (result.unchanged) return ''
    return result.current ? 'Changed email' : 'Unidentified email'
  })
}

// Only the totals belong on Threads. Notes on a task can cite an email too.
function updateSavedNotes(row, task) {
  const saved = taskNotes.get(task?.id)?.saved
  if (!saved?.length) return
  const tasks = saved.filter(note => note.emailId === undefined).length
  const emails = saved.length - tasks
  const count = (n, type) => n + ' ' + type + (n === 1 ? ' note' : ' notes')
  const totals = [tasks && count(tasks, 'task'), emails && count(emails, 'email')].filter(Boolean)
  const receipt = row.querySelector('.saved-notes') || el('small', 'saved-notes')
  receipt.textContent = 'Saved in this tab · ' + totals.join(', ')
  const issues = sourceIssues(task, saved)
  for (const label of new Set(issues.filter(Boolean))) {
    const n = issues.filter(issue => issue === label).length
    receipt.append(el('small', 'due note-warning', label + ' · ' + n + (n === 1 ? ' note' : ' notes')))
  }
  if (!receipt.parentNode) row.querySelector('.row span:last-of-type').append(receipt)
}

// Only the captured draft belongs here. The live email may be gone or ambiguous.
function viewUnmatchedNote(title, { source, words }) {
  const dialog = el('dialog', 'unmatched-note')
  const name = heading('Private note · Read only')
  name.id = 'unmatched-title'
  const warning = p('Cannot identify the original email. Copy your note before reloading this tab.')
  warning.id = 'unmatched-warning'
  dialog.setAttribute('aria-labelledby', name.id)
  dialog.setAttribute('aria-describedby', warning.id)
  const field = el('textarea', '')
  field.readOnly = true
  field.rows = 4
  field.value = words
  const select = button('Select note text', () => {
    field.focus()
    field.select()
  })
  const close = button('Close', () => dialog.close())
  dialog.append(close, name, p(title), warning, el('label', '', 'Unfinished note', field), select,
    el('details', 'note-source',
      el('summary', '', 'Original email · ' + source.who + ' · ' + demoDate(source.time)),
      el('q', '', source.quote), el('small', '', source.id)))
  document.body.append(dialog)
  dialog.addEventListener('close', () => dialog.remove(), {once:true})
  dialog.showModal()
}

function appendUnfinishedNotes() {
  const list = el('ul', 'draft-links')
  const section = el('section', 'edited-drafts unfinished-notes',
    heading('Resume a private note'), p('Unfinished notes stay in this tab until reload.'), list)
  for (const task of stories) {
    const entry = taskNotes.get(task.id)
    if (!entry) continue
    for (const [id, draft] of entry.drafts) {
      const email = id !== undefined
      const title = task.name + ' · ' + labelFor(task)
      if (email && !resolveEmail(task, id)) {
        const view = button('', () => viewUnmatchedNote(title, draft))
        view.setAttribute('aria-haspopup', 'dialog')
        view.append(el('span', '', 'View private note · ' + title),
          el('small', '', draft.source.who + ' · ' + demoDate(draft.source.time) + ' · ' + id),
          el('small', 'due', 'Cannot identify the original email · Read only'))
        list.append(el('li', '', view))
        continue
      }
      const { time, who, version } = draft.source
      const sameMinute = email && task.messages.filter(([at, sender]) =>
        sender === who && demoDate(at) === demoDate(time)).length > 1
      const source = email ? who + ' · ' + demoDate(time) + (sameMinute ? ' · ' + id : '') : 'Task note'
      const resume = button('', () => {
        const row = [...main.querySelectorAll('.rowlink')].find(a => a.hash === '#thread/' + task.id)
        showPanel(task, id, row && (saved => {
          if (saved) updateSavedNotes(row, task)
        }))
        if (!panel.open) return
        // Wait for native dialog focus restoration before removing the shortcut.
        panel.addEventListener('close', () => {
          if (!resume.isConnected || entry.drafts.has(id)) return
          resume.parentElement.remove()
          if (!list.childElementCount) {
            // If notes were the only section above the queue, the shortcut goes too.
            const previous = section.previousElementSibling
            if (previous?.matches('.queue-jump')) previous.remove()
            section.remove()
          }
          row?.focus({preventScroll:true})
          row?.scrollIntoView({block:'center'})
        }, {once:true})
      })
      resume.append(el('span', '', title), el('small', '', source))
      if (version !== revision(task)) {
        const { status, unchanged } = compareEmail(task, draft.source)
        resume.append(unchanged
          ? el('small', '', 'Thread changed · Cited email unchanged')
          : el('small', 'due', status))
      }
      list.append(el('li', '', resume))
    }
  }
  if (list.childElementCount) main.append(section)
}

function threads() {
  main.append(el('h1', '', 'Threads'))
  if (briefingCoverage(stories).kind !== 'ready') {
    main.append(p('Thread list unavailable. Check the briefing before relying on reply totals.'),
      link('View briefing', 'briefing'))
    return
  }
  const due = open()
  appendEditedDrafts(due, 'Resume a draft', 'Your replies, earliest deadline first.')
  appendUnfinishedNotes()
  const people = contacts(due).length
  const replies = el('section', 'thread-queue', heading('I owe a reply · ' + due.length),
    p(people ? people + (people === 1 ? ' person' : ' people') + ' · Earliest deadline first' : 'No replies due today.'))
  // Edited drafts already have a section above the queue.
  if (due.length) replies.append(el('ol', 'later-replies', ...due.map(task => deadlineItem(task, false))))
  // Drafts and private notes can push the first deadline several screens down.
  const pendingWork = main.querySelector('.edited-drafts')
  // Keep the first Tab on the editor when the only draft is already the lead.
  const edited = due.filter(editedDraft)
  const leadOnly = edited.length === 1 && edited[0] === due[0]
  if (due.length && pendingWork && !leadOnly) {
    const next = due[0]
    const first = replies.querySelector('.rowlink')
    const jump = button('', () => {
      first.focus({preventScroll:true})
      first.scrollIntoView({block:'center'})
    }, 'queue-jump')
    const commitment = el('span', '', next.name + ' · ' + labelFor(next))
    appendDraftStatus(commitment, next)
    jump.append(el('strong', '', 'Next reply by ' + next.due), commitment,
      el('span', 'queue-action', 'View in queue'))
    pendingWork.before(jump)
  }
  appendCompleted(replies)
  const side = el('aside', '')
  for (const group of ['waiting', 'check']) {
    const items = stories.filter(s => s.group === group)
    if (items.length) side.append(el('section', '', heading(filters[group] + ' · ' + items.length),
      ...items.map(threadSummary)))
  }
  main.append(el('div', 'grid', replies, side))
  for (const row of main.querySelectorAll('.rowlink[href^="#thread/"]')) {
    updateSavedNotes(row, resolveTask(stories, row.hash.slice('#thread/'.length)))
  }
  // Keep private wording available when a task leaves the reader's queue.
  const dueIds = new Set(due.map(task => task.id))
  appendEditedDrafts(stories.filter(task => !dueIds.has(task.id)), 'Other drafts',
    'These threads are outside your reply queue.')
}

function thread(s, emailId) {
  const badge = el('b', 'thread-status', s.group === 'waiting' ? 'Waiting on ' + s.name : state(s))
  const context = el('div', 'thread-context',
    el('div', 'line', link(s.name + ' · ' + s.company, 'contact/' + s.id), badge), p(s.why))
  const status = p(state(s))
  const { review, reason } = draftAction(s)
  review.className = 'primary'
  const side = el('aside', '', heading(s.group === 'mine' ? 'Your commitment' : 'Reply status'), status)
  if (reason) {
    const warning = el('p', 'due', reason)
    warning.id = 'thread-draft-warning'
    review.setAttribute('aria-describedby', warning.id)
    side.append(warning)
  }
  side.append(actions(review))
  if (s.group === 'mine') {
    const result = el('div', 'commitment-result')
    result.setAttribute('aria-live', 'polite')
    result.setAttribute('aria-atomic', 'true')
    const toggle = button('', () => {
      clearNotice()
      if (!completed.delete(s.id)) completed.add(s.id)
      update()
      // Keep the same control in place, including on an email deep link.
      toggle.focus({preventScroll:true})
      toggle.scrollIntoView({block:'nearest'})
    }, 'commitment-toggle')
    function update() {
      const done = completed.has(s.id)
      status.textContent = state(s)
      badge.textContent = done ? 'Completed' : 'Your reply · ' + state(s)
      badge.className = done ? 'thread-status' : 'due'
      toggle.textContent = done ? 'Reopen' : 'Mark complete'
      if (done) result.replaceChildren(p('Completed in this demo. No email sent.'), nextReply())
      else result.replaceChildren()
    }
    update()
    side.append(toggle, result)
  }
  const controls = actions(readButton(s))
  if (emailId === undefined) controls.append(noteButton(s))
  main.append(backLink(emailId === undefined ? 'briefing' : 'activity'),el('h1','',labelFor(s)),
    context, controls,
    el('div','grid',el('section','',heading('The conversation'),
      ...evidence(s, emailId, { inlineNotes: emailId === undefined })),side))
}
function feedbackPage() {
  return location.hash || '#briefing'
}

// Feedback is prepended and never reordered or removed within a page's tab history.
function feedbackNumber(history, index) {
  return 'Feedback ' + (history.length - index)
}

function updateFeedbackState() {
  const entry = productFeedback.get(feedbackPage())
  const state = $('#feedback-state')
  const labels = []
  if (entry?.drafts.get(undefined)?.words.trim()) labels.push('Draft')
  if (entry?.saved.length) labels.push(entry.saved.length + ' saved')
  state.textContent = labels.join(' · ')
  state.hidden = !labels.length
}

function render(notice, coverage) {
  updateFeedbackState()
  let [page, id, group, emailId] = location.hash.slice(1).split('/')
  // In People the second route segment is a filter, not a task ID.
  const s = id && ['contact', 'thread', 'draft'].includes(page) && resolveTask(stories, id)
  main.replaceChildren()
  if (page === 'people') people(id, group || history.state?.person, coverage)
  else if (page === 'contact' && s) contact(s, group)
  else if (page === 'thread' && s) thread(s, group === 'email' ? emailId || '' : undefined)
  else if (page === 'draft' && s) inspectDraft(s, notice)
  else if (['draft','thread','contact'].includes(page)) main.append(el('h1','','Record unavailable'), link('Briefing','briefing'))
  else if (page === 'threads') threads()
  else if (page === 'activity') activity(coverage)
  else { page = 'briefing'; briefing() }
  const section = ({contact:'people', thread:'threads', draft:'threads'})[page] || page
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === '#' + section) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  document.title = $('h1').textContent + ' | SGit CRM demo'
  const returned = main.querySelector('.person-return, .activity-return')
  if (returned) {
    returned.focus()
    returned.scrollIntoView({block:'nearest'})
    return
  }
  const selected = main.querySelector('.rowlink[aria-current]')
  const saved = history.state
  // After another completion the same link can lead to a different reply or the briefing.
  const next = page === 'thread' && saved?.nextReply && main.querySelector('.next-reply')
  if (next) {
    next.focus({preventScroll:true})
    scrollTo(0, saved.y)
    next.scrollIntoView({block:'nearest'})
    return
  }
  const email = main.querySelector('.email-target')
  const cleared = Boolean(main.querySelector('.after-replies'))
  if (saved?.hash && cleared !== saved.cleared && (page === 'briefing' || !page)) {
    // When the last reply closes or a task reopens, start at the new briefing.
    main.focus()
    return
  }
  // A thread can move between the lead, remaining deadlines, other contact tasks and completed replies.
  const returningThread = (page === 'briefing' || page === 'threads' || page === 'contact') && saved?.hash?.startsWith('#thread/')
  // If an edit removes the shortcut, keep focus on its thread.
  const returningDraft = (page === 'threads' || page === 'briefing' || page === 'contact') && saved?.hash?.startsWith('#draft/')
  if (saved?.hash && (returningThread || returningDraft || page === 'activity' || cleared || saved.hash.includes('/email/'))) {
    // New mail can move a link. Reading an update can remove it altogether.
    const links = [...main.querySelectorAll('a')]
    // A cited deadline can move to Completed or acquire a newer email.
    const match = links.find(a => a.hash === saved.hash)
    // A source that moved into a closed disclosure cannot receive focus.
    const hidden = match?.closest('.deadline-evidence:not([open])')
    const entry = hidden?.closest('li')?.querySelector('.rowlink') ?? match ??
      (returningDraft ? links.find(a => a.hash === saved.hash.replace('#draft/', '#thread/'))
        : saved.deadline && links.find(a => a.hash === '#thread/' + saved.deadline))
    if (entry?.closest('.outside-search') && !activityVisits.get(saved.activityVisit)?.source?.recovered) {
      $('#email-search').focus()
      if (entry.getBoundingClientRect().bottom > innerHeight) {
        $('.email-search').scrollIntoView({block:'start'})
      }
    } else if (entry) {
      entry.focus({preventScroll:true})
      scrollTo(0, saved.y)
      if (entry.matches('.quoted-source')) revealSource(entry)
      else entry.scrollIntoView({block:'nearest'})
      const event = entry.closest('.event')
      // A new note status can push the matching quote below the saved scroll position.
      const current = event?.querySelector('#current-quote, blockquote:has(mark)') || event?.querySelector('.event-status')
      if (current && current.getBoundingClientRect().bottom > innerHeight) {
        entry.scrollIntoView({block:'start'})
      }
    } else if (page === 'activity' && activityVisits.has(saved.activityVisit)) {
      $('#email-count').prepend('The selected email is unavailable. ')
      $('#email-search').focus()
    } else main.focus()
    return
  }
  // A completed task can change both the order of people and the number of links.
  const origin = saved?.person && saved.hash.startsWith('#thread/')
    ? [...main.querySelectorAll('.reply')].find(a => a.hash === saved.hash)
    : saved && main.querySelectorAll('a')[saved.index]
  if (origin && origin.hash === saved.hash) {
    origin.focus({preventScroll:true})
    scrollTo(0, saved.y)
    // New messages or a warning can push the action below a stacked conversation.
    if (saved.person || origin.closest('.introduction') || (page === 'thread' && origin.hash.startsWith('#draft/'))) {
      origin.scrollIntoView({ block: 'nearest' })
    }
  } else if (email) {
    email.focus({preventScroll:true})
    email.scrollIntoView({block:'center'})
  } else if (selected) selected.focus()
  else if (page === 'contact' || page === 'thread') {
    main.focus({preventScroll:true})
    main.scrollIntoView({block:'start'})
  } else main.focus()
}
const panel = $('dialog')
// Reflow can move a focused decision and its audience off screen.
// Remember the action's position in the dialog before the text wraps.
let minimumReviewScroll = 0
function rememberReview() {
  const action = panel.querySelector('#review button:focus')
  minimumReviewScroll = action ? action.getBoundingClientRect().bottom + panel.scrollTop - innerHeight : 0
}
panel.addEventListener('focusin', rememberReview)
window.addEventListener('resize', () => {
  const action = panel.querySelector('#review button:focus')
  if (!panel.open || !action) return
  const { top, bottom } = action.getBoundingClientRect()
  const bounds = panel.getBoundingClientRect()
  const gap = 10
  const delta = top < bounds.top + gap ? top - bounds.top - gap
    : Math.max(0, bottom - bounds.bottom + gap)
  // If the reader scrolled back to the wording, leave them there.
  const reading = panel.scrollTop + 1 < minimumReviewScroll
  minimumReviewScroll = bottom + panel.scrollTop - bounds.bottom
  if (!reading && delta) panel.scrollTop += delta
})
function showPanel(task, emailId, onFinish) {
  clearNotice()
  const selected = emailId !== undefined
  const message = task && (selected ? resolveEmail(task, emailId) : latest(task))
  if (task && !message) return announce('Email unavailable. Reopen the thread to check the source.')
  // The local lookup key stays outside the product feedback entry.
  const store = task ? taskNotes : productFeedback
  const key = task ? task.id : feedbackPage()
  // One history per task. A note started on a citation stays with that email.
  const entry = store.get(key) || { saved: [], drafts: new Map() }
  const field = panel.querySelector('textarea')
  const category = panel.querySelector('select')
  const draft = entry.drafts.get(emailId)
  const current = task && { version: revision(task), time: message[0], who: message[1],
    quote: message[2], id: message[3] }
  const source = draft?.source || current
  $('#destination').textContent = task ? 'Private · Contacts vault (demo)' : 'Public · CRM feedback vault (demo)'
  let reviewed
  const keep = panel.querySelector('[value=keep]')
  const confirm = panel.querySelector('[value=confirm]')
  confirm.setAttribute('aria-describedby', 'context destination review-category review-text notice')
  // Long reviews can scroll the destination out of view. The accessible
  // description already includes the full destination and local-only notice.
  const scope = el('small', 'review-scope', task ? 'Private note · This tab only' : 'Public feedback · Nothing published')
  scope.setAttribute('aria-hidden', 'true')
  const actionLabel = el('span', '', task ? 'Save with original email' : 'Confirm in demo')
  confirm.replaceChildren(actionLabel, scope)
  $('#edit-feedback').textContent = task ? 'Edit note' : 'Edit feedback'
  // A task note keeps the email captured when writing began, even if the
  // thread now has a newer message. Use the same evidence before and after save.
  function originalEmail(original) {
    const { who, time, quote, id } = original
    const summary = el('summary', '', 'Original email · ' + who + ' · ' + demoDate(time))
    const priorQuote = el('q', '', quote)
    const details = el('details', 'note-source', summary,
      priorQuote, el('small', '', id || 'Email ID unavailable'))
    if (original.version !== revision(task)) {
      const { status, current: changed } = compareEmail(task, original)
      summary.append(el('span', 'source-status', status))
      if (changed) details.append(currentEmail(original, changed, priorQuote))
    }
    return details
  }
  // Match the review and saved heading even when the sender and minute coincide.
  const noteTarget = id => id === undefined ? 'Task note' : 'Email note · ' + id
  function reviewSource(previous) {
    const { status, current: changed } = compareEmail(task, source)
    const context = $('#context')
    // A task note and an email note can cite the same original message.
    context.replaceChildren(
      el('strong', 'note-source', noteTarget(emailId) + ' · ' + task.name + ' · ' + labelFor(task)),
      previous ? 'Saving keeps the original email shown below.'
        : 'The thread changed. This note will keep the original email shown below.')
    if (previous) {
      const reason = previous.version !== reviewed.version
        ? 'The thread changed during review. Check the evidence again before saving.'
        : 'The note changed during review. Check your wording before saving.'
      context.prepend(el('strong', 'due note-warning', reason))
    }
    const priorQuote = el('q', '', source.quote)
    context.append(el('span', 'note-source', 'Original · ' + source.who + ' · ' + demoDate(source.time),
      priorQuote), changed ? currentEmail(source, changed, priorQuote) : status)
  }
  const sameFeedback = snapshot => item =>
    item.category === snapshot.category && item.words === snapshot.words
  const viewMatch = $('#view-match')
  function focusEntry(item) {
    item.focus({preventScroll:true})
    item.scrollIntoView({block:'start'})
  }
  // Only the entry opened from a duplicate review offers a way back.
  const backToReview = button('Return to review', () => $('#proceed').click(), 'back-to-review')
  backToReview.type = 'button'
  function step(snapshot, target) {
    backToReview.remove()
    const previous = reviewed
    reviewed = snapshot
    // Hidden, required fields must not trap validation on the review screen.
    field.disabled = category.disabled = Boolean(snapshot)
    $('#compose').hidden = $('#past').hidden = Boolean(snapshot)
    $('#review').hidden = !snapshot
    $('#review-category').textContent = snapshot?.category ?? ''
    $('#review-text').textContent = snapshot?.words ?? ''
    // Keep the shortcut out of private notes and ordinary feedback reviews.
    const matches = !task && snapshot ? entry.saved.filter(sameFeedback(snapshot)) : []
    viewMatch.hidden = keep.hidden = !matches.length
    viewMatch.onclick = null
    viewMatch.textContent = ''
    confirm.classList.toggle('primary', !matches.length)
    if (!task) {
      $('#panel').textContent = matches.length ? 'Already saved here' : snapshot ? 'Review feedback' : 'Product feedback'
      actionLabel.textContent = matches.length ? 'Save another copy' : 'Confirm in demo'
      $('#context').textContent = snapshot
        ? 'Check for names, messages and contact details. Only the category and text below would be public.'
        : 'Describe the product only. Leave out names, messages and contact details.'
      if (matches.length) {
        const copies = matches.length === 1 ? 'one copy' : matches.length + ' copies'
        // Match the newest exact save even if another category now heads the list.
        const index = entry.saved.indexOf(matches[0])
        const latest = feedbackNumber(entry.saved, index)
        viewMatch.textContent = 'View ' + latest
        viewMatch.onclick = () => step(undefined, history[index])
        $('#context').prepend(el('strong', 'due note-warning',
          'You already saved ' + copies + ' with this category and wording here. Latest match on this page · ' + latest + '. Clearing the draft keeps all saved feedback in this tab.'))
      }
      $('#proceed').textContent = 'Review feedback'
    } else if (snapshot) {
      $('#panel').textContent = previous ? 'Note not saved' : 'Review private note'
      reviewSource(previous)
    } else {
      const stale = source.version !== revision(task)
      $('#panel').textContent = 'Private note'
      $('#proceed').textContent = stale ? 'Review note' : 'Save in demo'
      $('#context').textContent = task.name + ' · ' + labelFor(task)
        + (stale ? ' · Draft from an earlier revision' : '')
      if (selected) {
        $('#context').append(el('span', 'note-source', noteTarget(emailId) + ' · ' + source.who + ' · ' + demoDate(source.time),
          el('q', '', source.quote)))
      } else {
        $('#context').append(originalEmail(source))
      }
    }
    panel.scrollTop = 0
    if (target) {
      // An exact match can be outside the selected history category.
      showAllFeedback?.()
      target.append(backToReview)
      focusEntry(target)
    } else if (panel.open) (snapshot ? $('#panel') : field).focus()
  }
  step()
  $('#edit-feedback').onclick = () => step()
  $('#proceed').value = task ? 'save' : 'review'
  $('#category').hidden = Boolean(task)
  $('#prompt').textContent = selected ? 'Note about this email' : task ? 'Note about this task' : 'Your feedback'
  $('#history').textContent = task ? 'Notes on this task' : 'Earlier feedback here'
  if (entry.saved.length > 1) {
    $('#history').append(el('small', task ? 'note-order' : 'feedback-order', 'Newest first'))
  }
  category.value = draft?.category || 'Priority'
  field.value = draft?.words || ''
  const history = entry.saved.map((note, index) => {
    const label = task
      ? noteTarget(note.emailId) + (note.emailId === undefined ? '' : ' · ' + note.source.who)
        + ' · ' + demoDate(note.source.time) + (note.source.version === current.version ? '' : ' · Earlier revision')
      : note.category
    const item = el('article', '', el('strong', '', label), p(note.words))
    // The task history is append-only, displayed newest first. Keep the same
    // number when another note is saved or a filter hides intervening saves.
    const receipt = task ? noteNumber(entry.saved, index) + ' · Saved in this tab'
      : feedbackNumber(entry.saved, index) + ' · Saved in this tab · Nothing published'
    const words = item.lastChild
    words.id = 'saved-text-' + index
    item.className = task ? 'note-entry' : 'feedback-entry'
    item.tabIndex = 0
    item.setAttribute('aria-label', label + ' · ' + receipt)
    item.setAttribute('aria-describedby', words.id)
    // Start at the heading even when the saved text fills the panel.
    item.onfocus = () => {
      if (item.offsetHeight > panel.clientHeight) item.scrollIntoView({block:'start'})
    }
    if (task) {
      item.prepend(el('span', 'note-receipt', receipt))
      item.append(originalEmail(note.source))
    } else {
      item.prepend(el('small', '', receipt))
    }
    return item
  })
  $('#earlier').replaceChildren(...(history.length ? history : [p(task ? 'No notes yet.' : 'No feedback yet.')]))
  const checkSaved = $('#check-feedback')
  // Match the count on the button that opened this panel, even when the
  // newest entry in the combined history belongs to another email.
  const matching = history.filter((_, i) => !task || entry.saved[i].emailId === emailId)
  let narrowHistory, showAllFeedback, historyFilter
  if (!task && history.length > 1) {
    // Search only this page's saved words, independently of the editor.
    const controls = el('div', 'feedback-filters')
    const categories = new Set(entry.saved.map(note => note.category))
    const categoryFilter = el('select', '', new Option('All categories', ''))
    if (categories.size > 1) {
      for (const option of category.options) {
        if (categories.has(option.value)) categoryFilter.add(new Option(option.text, option.value))
      }
      controls.append(el('label', '', 'Filter saved feedback', categoryFilter))
    }
    const search = el('input', '')
    search.type = 'search'
    search.id = 'saved-words'
    const label = el('label', '', 'Find saved words')
    label.htmlFor = search.id
    const clear = button('Clear search', resetSearch)
    clear.type = 'button'
    const count = el('small', 'feedback-count')
    count.id = 'saved-count'
    count.setAttribute('aria-live', 'polite')
    search.setAttribute('aria-describedby', count.id)
    // Broaden only the history search. Keep the draft and query intact.
    const broaden = button('', () => {
      categoryFilter.value = ''
      filterHistory()
      const first = history.find(item => !item.hidden)
      focusEntry(first || search)
    }, 'show-other-feedback')
    broaden.type = 'button'
    const texts = entry.saved.map(note => note.words.normalize('NFC').toLowerCase())
    function filterHistory() {
      const terms = search.value.normalize('NFC').toLowerCase().split(/\s+/).filter(Boolean)
      const filter = categoryFilter.value
      let shown = 0, elsewhere = 0
      history.forEach((item, i) => {
        const found = terms.every(term => texts[i].includes(term))
        item.hidden = !found || Boolean(filter && entry.saved[i].category !== filter)
        if (!item.hidden) shown++
        else if (found) elsewhere++
      })
      clear.disabled = !search.value
      count.textContent = shown ? shown + ' of ' + history.length + ' saved entries'
        : elsewhere ? 'No matches in ' + filter + '.'
        : 'No matches on this page. Try fewer words.'
      broaden.hidden = shown > 0 || !elsewhere
      if (!broaden.hidden) {
        broaden.textContent = 'Show ' + elsewhere + (elsewhere === 1 ? ' match' : ' matches') + ' across all categories'
      }
    }
    function resetSearch() {
      search.value = ''
      filterHistory()
      search.focus()
    }
    search.oninput = categoryFilter.onchange = filterHistory
    search.onkeydown = event => {
      if (event.isComposing) return
      if (event.key === 'Escape' && search.value) {
        event.preventDefault()
        resetSearch()
      } else if (event.key === 'Enter') {
        // A search inside the editor form must never submit the draft.
        event.preventDefault()
        const first = history.find(item => !item.hidden)
        if (first) focusEntry(first)
      }
    }
    historyFilter = categories.size > 1 ? categoryFilter : search
    showAllFeedback = () => {
      categoryFilter.value = search.value = ''
      filterHistory()
    }
    filterHistory()
    controls.append(label, el('div', 'saved-search', search, clear), count, broaden)
    $('#earlier').prepend(controls)
  }
  checkSaved.hidden = !matching.length
  if (matching.length) {
    const action = !task ? 'Check saved feedback' : selected ? 'Check notes on this email' : 'Check saved task notes'
    checkSaved.textContent = action + ' (' + matching.length + ')'
    checkSaved.onclick = () => {
      narrowHistory?.()
      focusEntry(historyFilter || matching[0])
    }
  }
  if (history.length) {
    const resume = button('Return to editor', () => {
      field.focus({ preventScroll: true })
      field.scrollIntoView({ block: 'center' })
    })
    resume.type = 'button'
    $('#earlier').append(resume)
  }
  // A task note can quote the very same message as an email note. Match the
  // saved attachment, never the quote, timestamp or position in the thread.
  const otherTargets = task && entry.saved.some(note => note.emailId !== emailId)
  const issues = task ? sourceIssues(task, entry.saved) : []
  const affected = issues.filter(Boolean).length
  if (otherTargets || affected) {
    const count = el('span', 'note-count')
    count.setAttribute('aria-live', 'polite')
    const controls = el('div', 'line')
    const filters = new Map()
    function addFilter(label, mode) {
      const toggle = button(label, () => {
        update(toggle.getAttribute('aria-pressed') === 'true' ? 'all' : mode)
      }, mode === 'target' ? 'note-filter' : 'source-filter')
      toggle.type = 'button'
      filters.set(mode, toggle)
      controls.append(toggle)
    }
    if (otherTargets) addFilter(selected ? 'Only this email' : 'Task notes only', 'target')
    if (affected) addFilter('Check sources (' + affected + ')', 'sources')
    function update(mode) {
      for (const [key, toggle] of filters) toggle.setAttribute('aria-pressed', String(mode === key))
      let shown = 0
      history.forEach((item, i) => {
        item.hidden = mode === 'sources' ? !issues[i] : mode === 'target' && entry.saved[i].emailId !== emailId
        if (!item.hidden) shown++
      })
      count.textContent = shown + ' of ' + history.length + (history.length === 1 ? ' note' : ' notes')
    }
    narrowHistory = () => update('target')
    update('all')
    controls.append(count)
    $('#earlier').prepend(controls)
  }
  const feedback = () => ({ category: category.value, words: field.value })
  function finish(saved) {
    if (saved) {
      entry.saved.unshift(selected ? { ...saved, emailId } : saved)
      entry.drafts.delete(emailId)
    } else if (field.value) {
      entry.drafts.set(emailId, task ? { source, words: field.value } : feedback())
    } else {
      entry.drafts.delete(emailId)
    }
    store.set(key, entry)
    if (!task) updateFeedbackState()
    onFinish?.(Boolean(saved))
    if (saved) {
      announce(task ? noteNumber(entry.saved, 0) + ' saved in this tab until reload.'
        : feedbackNumber(entry.saved, 0) + ' saved on this page in this tab. Nothing published.',
        { inline: Boolean(onFinish) })
    }
    field.value = ''
    field.setCustomValidity('')
    $('#review-text').textContent = ''
    $('#review-category').textContent = ''
    $('#context').textContent = ''
    viewMatch.onclick = null
    viewMatch.textContent = ''
    viewMatch.hidden = true
    checkSaved.onclick = null
    checkSaved.textContent = ''
    checkSaved.hidden = true
    $('#earlier').replaceChildren()
  }
  field.oninput = () => {
    field.setCustomValidity('')
    backToReview.remove()
  }
  category.onchange = () => backToReview.remove()
  panel.querySelector('form').onsubmit = event => {
    const action = event.submitter?.value
    if (action === 'cancel') return finish()
    if (task && field.value.trim()) {
      const version = revision(task)
      const words = field.value
      if (action === 'save' && version === source.version) return finish({ source, words })
      if (action === 'confirm' && reviewed?.version === version && reviewed.words === words) {
        return finish({ source, words })
      }
      event.preventDefault()
      step({ version, words, category: 'Your private note' })
      return
    }
    if (!task && reviewed && sameFeedback(reviewed)(feedback())) {
      if (action === 'confirm') return finish(reviewed)
      // Recheck the exact page-local match before clearing the editor.
      if (action === 'keep' && entry.saved.some(sameFeedback(reviewed))) {
        field.value = ''
        finish()
        announce('Draft cleared. Saved feedback unchanged. Nothing published.')
        return
      }
    }
    event.preventDefault()
    if (!field.value.trim()) {
      step()
      field.setCustomValidity(task ? 'Enter a note before saving.' : 'Enter feedback before reviewing.')
      field.reportValidity()
      return
    }
    step(feedback())
  }
  panel.oncancel = () => finish()
  panel.showModal()
  panel.scrollTop = 0
  field.focus()
}
$('#feedback').onclick = () => showPanel()
// Store the exact queue link, including when several links target the same task.
history.scrollRestoration = 'manual'
let navigating = false
main.addEventListener('click', event => {
  const a = event.target.closest('a')
  if (!a || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || a.hash === location.hash) return
  const source = activitySources.get(a)
  if (source) activityVisits.set(source.visit, { ...activityVisits.get(source.visit), source })
  const person = a.dataset.person || main.querySelector('.reply')?.dataset.person
  const cleared = Boolean(main.querySelector('.after-replies'))
  const expandedDeadlines = [...main.querySelectorAll('.deadline-evidence[open]')].map(d => d.dataset.view)
  const deadline = a.closest('.deadline-evidence')?.dataset.task
  history.replaceState({ ...history.state, activityVisit:source?.visit, person, cleared, deadline, expandedDeadlines,
    introductionOpen:Boolean(main.querySelector('.introduction details[open]')),
    nextReply:a.matches('.next-reply'),
    index:[...main.querySelectorAll('a')].indexOf(a), hash:a.hash, y:scrollY }, '')
  navigating = true
})
function backLink(fallback) {
  return history.state?.internal ? button('← Back', () => history.back()) : link('← Back',fallback)
}
window.onhashchange = () => {
  // The previous screen's confirmation can obscure the next action on phones.
  clearNotice()
  if (navigating) history.replaceState({ internal:true }, '')
  navigating = false
  if (panel.open) panel.querySelector('[value=cancel]').click()
  render()
}
render()
