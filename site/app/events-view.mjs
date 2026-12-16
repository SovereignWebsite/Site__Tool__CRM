// R38-2: the event batch view (S1) and one person's Communication block (S2), read only (cl-2.crm.ux gen 4's flows,
// Site__Agent__UX 8ba86a5, section 2). HTML from the vault as read; nothing here reads the page, the network or writes.
// app.js routes #/events, #/event/<id> and #/event/<id>/<slug> here. By cl-2.crm.llm-dev@dinis gen 6, 9 Dec 2026. Apache-2.0.
import { gatherings, gatheringPeople, gatheringWarnings, dayData, strands, eventBatch, dueFor, pickItems, picksFor, assembleFollowUp, firstSent, eventArticles, WAIT_SECOND, STRANDS, STRAND_STATES, materialRequests, MATERIAL_KINDS } from './events.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const day = (d) => { const t = Date.parse(d || ''); return t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
const dates = (g) => (g.starts === g.ends ? day(g.starts) : `${day(g.starts)} to ${day(g.ends)}`);
const stateLabel = (id) => STRAND_STATES.find((s) => s.id === id)?.label || id;
// R39-1a (ux gen 1): "day 2, Wed 9 Dec" for the debrief link; the day number only when the event is a record.
const debriefDay = (g, x) => { const w = new Date(Date.parse(x)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); return g.derived ? w : `day ${Math.round((Date.parse(x) - Date.parse(g.starts)) / 86400000) + 1}, ${w}`; };
const WHO = { you: 'you', agent: 'an agent', them: 'them' };
export const FILTERS = [{ id: '', label: 'Everyone' }, { id: 'waiting', label: 'Waiting for me' }, { id: 'overdue', label: 'Overdue' }, { id: 'not-started', label: 'Not started' }];
export const SORTS = [{ id: '', label: 'Who it waits on' }, { id: 'due', label: 'Due date' }];
const enc = encodeURIComponent;
// R38-3, ux gen 5 (9 Dec 15:03 UTC): the date, then its state in words; "overdue" also carries a mark (never colour alone).
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export function dueWords(d) {
  if (!d?.counts) return '';
  const st = d.state === 'overdue' ? `overdue by ${plural(d.days, 'day', 'days')}` : d.state === 'today' ? 'due today' : d.state === 'tomorrow' ? 'due tomorrow' : '';
  return `${day(d.date)}${st ? `, ${st}` : ''}`;
}
const dueHtml = (d) => (d?.counts ? `<span class="due due-${esc(d.state)}">${d.state === 'overdue' ? '<span class="due-mark" aria-hidden="true">!</span> ' : ''}${esc(dueWords(d))}</span>` : '');
const dueSource = (d) => (d.from === 'set' ? `set by ${d.by}${d.at ? `, ${day(d.at)}` : ''}${d.carried_from ? ', before this event had a record' : ''}` : `worked out from: met ${day(d.met)} plus ${plural(d.gap.due_after, d.gap.unit === 'working days' ? 'working day' : 'day', d.gap.unit)}`);
// Error names are for agents (ux gen 5 W1, as patch V): to the console once each, never on the page.
const LOGGED = new Set();
const logOnce = (msg) => { if (LOGGED.has(msg)) return; LOGGED.add(msg); if (typeof window !== 'undefined') console.warn(msg); };

// The five marks of one row: a letter and its state, each with its words for a screen reader (never colour alone).
function marks(s) {
  return `<span class="strand-marks">${STRANDS.map((k) => { const st = k.id === 'status' ? s.status.state : s[k.id].state;
    return `<span class="strand-mark st-${esc(st)}" title="${esc(k.label)}: ${esc(stateLabel(st))}"><span aria-hidden="true">${esc(k.label[0])}</span><span class="sr-only">${esc(k.label)}: ${esc(stateLabel(st))}</span></span>`; }).join('')}</span>`;
}

// What could not be used under days/ or crm/gatherings/, said under the lead line so nothing drops silently (qa Q11, Q12).
function warningsHtml(v) {
  const w = gatheringWarnings(v);
  for (const u of dayData(v).unreadable) logOnce(`events: ${u.path} could not be read (${u.error})`);
  if (!w.length) return '';
  return `<details class="event-warnings"><summary class="warn">${w.length} ${w.length === 1 ? 'thing' : 'things'} in the vault not shown here</summary><ul class="small">${w.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>`;
}

// #/events: every event in the vault, with its counts. One event opens straight into its batch view (app.js).
const overdueCount = (rows) => rows.filter((r) => r.due?.counts && r.due.state === 'overdue').length;
export function eventsPage(v, { now = Date.now() } = {}) {
  const gs = gatherings(v);
  if (!gs.length) return `<h1>Events</h1>${warningsHtml(v)}<p class="muted">No events yet. They show here once an event agent records the people met on a day.</p>`;
  return `<h1>Events</h1>${warningsHtml(v)}<ul class="event-list">${gs.map((g) => { const rows = eventBatch(v, g.id, { now }), mine = rows.filter((r) => r.next.who === 'you').length, late = overdueCount(rows);
    return `<li><a href="#/event/${enc(g.id)}">${esc(g.name)}</a> <span class="muted">${esc(dates(g))}: ${rows.length} ${rows.length === 1 ? 'person' : 'people'}, ${mine} waiting for you${late ? `, ${late} overdue` : ''}</span></li>`; }).join('')}</ul>`;
}

// #/event/<id>: S1, one row per person met; Dinis's waits first; filters waiting for me and not started; cards on phones.
export function eventPage(v, id, { filter = '', sort = '', now = Date.now() } = {}) {
  const g = gatherings(v).find((x) => x.id === id);
  if (!g) return `<h1>No such event</h1><p><a href="#/events">All events</a></p>`;
  filter = FILTERS.some((f) => f.id === filter) ? filter : ''; sort = SORTS.some((f) => f.id === sort) ? sort : '';
  const all = eventBatch(v, id, { now }), rows = eventBatch(v, id, { filter, sort, now }), mine = all.filter((r) => r.next.who === 'you').length, late = overdueCount(all);
  const q = (f, so) => { const p = new URLSearchParams(); if (f) p.set('show', f); if (so) p.set('sort', so); const t = p.toString(); return `#/event/${enc(id)}${t ? `?${t}` : ''}`; };
  const derived = g.derived ? `<p class="small muted" id="event-derived">Named by its dates: there is no event record yet. Ask the event agent to add one to give it a name.</p>` : '';
  const chips = `<p class="filters" role="group" aria-label="Show">${FILTERS.map((f) => `<a href="${q(f.id, sort)}"${f.id === filter ? ' class="on" aria-current="true"' : ''}>${esc(f.label)}</a>`).join(' ')}</p>
  <p class="filters" role="group" aria-label="Sort by">Sort by: ${SORTS.map((f) => `<a href="${q(filter, f.id)}"${f.id === sort ? ' class="on" aria-current="true"' : ''}>${esc(f.label)}</a>`).join(' ')}</p>`;
  const row = (r) => `<tr><td><a href="#/event/${enc(id)}/${enc(r.slug)}">${esc(r.name)}</a></td><td>${esc(r.org)}</td><td>${marks(r.strands)}</td><td>${esc(r.next.step)} <span class="small muted">(${esc(WHO[r.next.who])})</span></td><td>${dueHtml(r.due)}</td></tr>`;
  const card = (r) => `<li class="event-card"><a href="#/event/${enc(id)}/${enc(r.slug)}">${esc(r.name)}</a><span class="small muted"> ${esc(r.org)}</span><br><strong>${esc(r.next.step)}</strong> <span class="small muted">(${esc(WHO[r.next.who])})</span>${r.due?.counts ? `<br>Due ${dueHtml(r.due)}` : ''}<br>${marks(r.strands)}</li>`;
  const arts = eventArticles(v, id), nArts = arts.articles.length + arts.unlinked.length;
  return `<h1>${esc(g.name)}</h1>
  <p class="lead">${esc(dates(g))}${g.where ? `, ${esc(g.where)}` : ''}: ${all.length} ${all.length === 1 ? 'person' : 'people'}, ${mine} waiting for you${late ? `, ${late} overdue` : ''}. Nothing is sent from here.</p>${derived}${nArts ? `<p><a href="#/event/${enc(id)}/_articles">Articles at this event (${arts.articles.length})</a></p>` : ''}${warningsHtml(v)}
  ${chips}
  <p class="small muted">Marks: D debrief, A articles, F follow-up, M materials, S status. Due: the date the follow-up should go by; "!" marks one overdue.</p>
  ${rows.length ? `<div class="scroll event-table"><table class="grid"><thead><tr><th>Name</th><th>Company</th><th>Strands</th><th>Next step</th><th>Due</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div>
  <ul class="event-cards">${rows.map(card).join('')}</ul>` : `<p class="muted">Nobody here for this filter.</p>`}`;
}

// #/event/<id>/<slug>: S2, the Communication block for one person met at the event, strands folded to one line each.
export function eventPersonPage(v, id, slug, { now = Date.now(), canSet = true } = {}) {
  const g = gatherings(v).find((x) => x.id === id), m = g ? gatheringPeople(v, id).find((x) => x.slug === slug) : null;
  if (!m) return `<h1>Not found</h1><p><a href="#/event/${enc(id || '')}">Back to the event</a></p>`;
  const s = strands(v, m), name = String(m.person?.name || m.record?.name || m.slug);
  for (const e of m.errors || []) logOnce(`events: days/${e.split(':')[0]}/people/${m.slug}/record.json could not be read (${e.split(': ')[1] || 'error'})`);
  const src = (x) => (x.source?.by ? `<span class="small muted"> (from ${esc(x.source.by)}${x.source.at ? `, ${esc(day(x.source.at))}` : ''})</span>` : '');
  const files = (x) => (x.files?.length ? `<ul class="small">${x.files.map((f) => `<li><code>${esc(f)}</code></li>`).join('')}</ul>` : '');
  const line = (k) => { const x = s[k.id];
    return `<details class="strand"><summary><span class="strand-name">${esc(k.label)}</span>: <span class="st-${esc(x.state)}">${esc(stateLabel(x.state))}</span></summary><p>${esc(x.why)}${k.id === 'status' ? ` (waits on ${esc(WHO[x.who])})` : ''}${src(x)}</p>${files(x)}</details>`; };
  const org = m.person?.org ? `<a href="#/company/${enc(m.person.org)}">${esc((v.orgs || []).find((o) => o.id === m.person.org)?.name || m.person.org)}</a>` : esc(m.record?.org || '');
  return `<h1>${esc(name)}</h1>
  <p class="lead">${org}${org ? '. ' : ''}Met at <a href="#/event/${enc(id)}">${esc(g.name)}</a>, ${esc(m.days.map(day).join(', '))}.</p>
  <p><a href="#/person/${enc(m.slug)}">Everything we captured about them</a></p>
  ${m.days.filter((x) => `days/${x}/people/${m.slug}/notes.md` in (v.day_text || {})).map((x) => `<p class="small"><a href="#/debrief/${enc(x)}/person/${enc(m.slug)}">Read the debrief (${esc(debriefDay(g, x))})</a></p>`).join('')}
  <p class="next-step"><strong>Next: ${esc(s.status.step)}</strong> <span class="muted">(waits on ${esc(WHO[s.status.who])})</span></p>
  ${dueBlock(v, g, m, s, { now, canSet })}
  ${picksBlock(v, g, m, s, { canSet })}
  ${materialsBlock(v, g, m, { canSet })}
  <section aria-labelledby="comm-h"><h2 id="comm-h">Communication</h2>${STRANDS.map(line).join('')}</section>
  <p class="small muted">Nothing goes out without your tick; the follow-up stays a draft you send yourself.</p>`;
}

// R38-3: the due date on one person's page, its source, and Dinis's own date (Save writes one sidecar; Clear deletes it).
// Once the follow-up is sent the date no longer counts; it is said as "was due" here only (ux gen 5).
function dueBlock(v, g, m, s, { now, canSet }) {
  const d = dueFor(v, g, m, s, now), own = d?.from === 'set';
  if (d && !d.counts) return `<p class="due-line small muted" id="due-line">Was due ${esc(day(d.date))} (${esc(dueSource(d))}).</p>`;
  const line = d ? `<p class="due-line" id="due-line"><strong>Due:</strong> ${dueHtml(d)} <span class="small muted">(${esc(dueSource(d))})</span></p>`
    : `<p class="due-line muted" id="due-line">No due date yet. Set one here, or set the follow-up gap for the vault.</p>`;
  if (!canSet) return line;
  return `${line}<form class="due-form" id="due-form" data-event="${esc(g.id)}" data-slug="${esc(m.slug)}"><label for="due-date">Due date</label> <input type="date" id="due-date" name="due" required value="${esc(own ? d.date : '')}"> <button type="submit">Save</button>${own ? ' <button type="button" id="due-clear">Clear</button>' : ''} <span class="warn" id="form-error" role="alert"></span></form>`;
}

// R38-4 (ux gen 5's words, 9 Dec 15:19 UTC): each article or material the agent left, Send or Skip, its link's host or
// why there is none; order among the Send items with Move up and Move down; the first-or-second question, asked once per
// person and kept; "Make the follow-up with N links", disabled with its reason. Writes go through the confirm step.
export function picksBlock(v, g, m, s, { canSet = true } = {}) {
  const items = pickItems(v, m);
  if (!items.length) return '';
  const pk = picksFor(v, m), placement = pk?.placement || '', a = assembleFollowUp(v, g.id, m.slug);
  const sends = items.filter((i) => i.choice === 'send'), id = (i) => `pick-${items.indexOf(i)}`;
  const item = (i) => { const k = sends.indexOf(i), t = esc(i.title);
    const link = (i.link.error ? `<p class="small warn">${esc(i.link.error)}</p>` : `<p class="small muted">goes to: ${esc(i.link.host)}</p>`) + (i.kind === 'article' ? `<p class="small why">${i.link.why ? `Why: ${esc(i.link.why)}` : 'No reason given yet.'}</p>` : '');
    const moves = canSet && i.choice === 'send' ? `${k > 0 ? ` <button type="button" class="quiet" data-move="up" aria-label="Move ${t} up">Move up</button>` : ''}${k >= 0 && k < sends.length - 1 ? ` <button type="button" class="quiet" data-move="down" aria-label="Move ${t} down">Move down</button>` : ''}` : '';
    return `<fieldset class="pick" data-file="${esc(i.file)}" role="radiogroup" aria-label="${t}"><legend>${t}</legend>${['send', 'skip'].map((c) => `<label><input type="radio" name="${id(i)}" value="${c}"${i.choice === c ? ' checked' : ''}${canSet ? '' : ' disabled'}> ${c === 'send' ? 'Send' : 'Skip'}</label>`).join(' ')}${moves}${link}</fieldset>`; };
  const n = sends.length, ask = `<p>Put these links in this follow-up, or keep them for a second message?</p>
    <p><button type="button" data-place="first"${placement === 'first' ? ' aria-pressed="true"' : ' aria-pressed="false"'}>In this follow-up</button> <button type="button" data-place="second"${placement === 'second' ? ' aria-pressed="true"' : ' aria-pressed="false"'}>In a second message</button></p>
    <p class="small muted">Asked once for this person; change it here.</p>`;
  const why = a.problems?.[0] || '';
  const make = placement === 'first' ? `<p><button type="button" id="fu-make"${why ? ' disabled aria-describedby="fu-why"' : ''}>Make the follow-up with ${n} ${n === 1 ? 'link' : 'links'}</button>${why ? ` <span class="small warn" id="fu-why">${esc(why)}</span>` : ''}</p>`
    : placement === 'second' && !firstSent(v, m, g.id) ? '<p class="small muted">The links wait for a second message, made once the follow-up is sent.</p>'
    : placement === 'second' ? secondButton(assembleFollowUp(v, g.id, m.slug, { second: true }), n) : '';
  // crm.security R38-4-1: characters that do not show stop the follow-up; said in full beside the button even when
  // another reason is first.
  const hid = (a.problems || []).find((p) => /you cannot see/.test(p)), hidden = placement === 'first' && hid && hid !== why ? `<p class="warn hidden-chars">${esc(hid)}</p>` : '';
  return `<section aria-labelledby="picks-h" class="picks"><h2 id="picks-h">Articles and materials</h2>
  <form id="picks-form" data-event="${esc(g.id)}" data-slug="${esc(m.slug)}">${items.map(item).join('')}${canSet ? '<p><button type="submit">Save these ticks</button> <span class="warn" role="alert"></span></p>' : ''}</form>
  ${canSet ? `<div class="picks-place" data-event="${esc(g.id)}" data-slug="${esc(m.slug)}">${ask}${make}${hidden}</div>` : ''}</section>`;
}

// R38-4c: once the first follow-up is sent, "Make the second message with N links", off with its reason (ux gen 5: while
// the agent's text is missing, "Second message: waiting for the event agent's text").
function secondButton(a, n) {
  const why = a.problems?.[0] || '';
  return `<p><button type="button" id="fu2-make"${why ? ' disabled aria-describedby="fu2-why"' : ''}>Make the second message with ${n} ${n === 1 ? 'link' : 'links'}</button>${why ? ` <span class="small warn" id="fu2-why">${esc(why)}</span>` : ''}</p>`;
}

// ux gen 5 (R38-5 addition 2): "2 send, 1 skip, 2 not decided", each part only when there is one.
const decided = (ps) => [['send', 'send'], ['skip', 'skip'], ['', 'not decided']].map(([c, w]) => [ps.filter((p) => (p.choice || '') === c).length, w]).filter(([n]) => n).map(([n, w]) => `${n} ${w}`).join(', ');

// R38-5 (ux S3): "Articles at this event": each article once, who it is for and why, and each person's tick. A press
// writes that one person's ticks file through the confirm step (only that article's item changes).
export function eventArticlesPage(v, id, { canSet = true } = {}) {
  const g = gatherings(v).find((x) => x.id === id);
  if (!g) return `<h1>No such event</h1><p><a href="#/events">All events</a></p>`;
  const { articles, unlinked } = eventArticles(v, id), CH = { send: 'Send', skip: 'Skip', '': 'not decided' };
  const person = (a, p) => `<li data-slug="${esc(p.slug)}" data-file="${esc(p.file)}"><a href="#/event/${enc(id)}/${enc(p.slug)}">${esc(p.name)}</a>: ${p.why ? `${esc(p.why)}` : '<span class="muted">No reason given yet.</span>'} <span class="small">(${esc(CH[p.choice] || CH[''])})</span>${canSet ? ` ${['send', 'skip'].filter((c) => c !== p.choice).map((c) => `<button type="button" class="quiet small" data-tick="${c}" aria-label="${c === 'send' ? 'Send' : 'Skip'} ${esc(a)} for ${esc(p.name)}">${c === 'send' ? 'Send' : 'Skip'}</button>`).join(' ')}` : ''}</li>`;
  const art = (a) => `<section class="article-row" aria-labelledby="art-${esc(String(articles.indexOf(a)))}"><h2 id="art-${esc(String(articles.indexOf(a)))}">${esc(a.name)}</h2><p class="small muted">goes to: ${esc(a.host)}; for ${a.people.length} ${a.people.length === 1 ? 'person' : 'people'} (${decided(a.people)})</p><ul>${a.people.map((p) => person(a.name, p)).join('')}</ul></section>`;
  return `<h1>Articles at ${esc(g.name)}</h1>
  <p class="lead">Each article once, who it is for and why. Send or Skip here is the same tick as on their page; nothing is sent from here.</p>
  <p><a href="#/event/${enc(id)}">Back to the event</a></p><span class="warn" id="art-error" role="alert"></span>
  ${articles.length ? articles.map(art).join('') : '<p class="muted">No articles with a link at this event yet.</p>'}
  ${unlinked.length ? `<section aria-labelledby="art-nolink"><h2 id="art-nolink">Articles with no link yet</h2><ul>${unlinked.map((p) => `<li><a href="#/event/${enc(id)}/${enc(p.slug)}">${esc(p.name)}</a>: ${esc(p.title)}. <span class="small warn">${esc(p.error)}</span></li>`).join('')}</ul></section>` : ''}`;
}

// Today's one line (R38): each event, how many met and how many wait for Dinis; nothing when the vault has no events.
export function todayLine(v, { now = Date.now() } = {}) {
  const gs = gatherings(v);
  if (!gs.length) return '';
  return `<p class="today-events">Events: ${gs.map((g) => { const rows = eventBatch(v, g.id, { now }), mine = rows.filter((r) => r.next.who === 'you').length, late = overdueCount(rows);
    return `<a href="#/event/${enc(g.id)}${late ? '?show=overdue' : ''}">${esc(g.name)}</a> (${rows.length} met, ${mine} waiting for you${late ? `, ${late} overdue` : ''})`; }).join('; ')}.</p>`;
}

// What Ask may be given on these pages: the rows the page shows, nothing else.
export function eventAskRecords(v, id, { now = Date.now() } = {}) {
  return eventBatch(v, id, { now }).map((r) => ({ kind: 'person met', data: { name: r.name, company: r.org, next_step: r.next.step, waits_on: WHO[r.next.who], due: dueWords(r.due), ...Object.fromEntries(['debrief', 'articles', 'follow-up', 'materials'].map((k) => [k, stateLabel(r.strands[k].state)])), materials_asked: materialRequests(v, id, r.slug).length } }));
}

// R38-6 (ux S4; crm.security gen 4's rules): what was asked for this person, its state, Cancel for Dinis's own open ones,
// and "Ask for an infographic, a deck or a page" (what, why; for whom is this person). Each write through the confirm step.
export function materialsBlock(v, g, m, { canSet = true } = {}) {
  const rs = materialRequests(v, g.id, m.slug), K = Object.fromEntries(MATERIAL_KINDS.map((k) => [k.id, k.label]));
  const row = (r) => `<li class="mat-req" data-id="${esc(r.id)}"><strong>${esc(K[r.kind])}</strong>: ${esc(r.what)} <span class="small muted">(why: ${esc(r.why)}; asked by ${esc(r.by)}, ${esc(day(r.at))})</span>
    ${r.delivered ? `<p class="small">Delivered: <code>${esc(r.delivered.file)}</code> (by ${esc(r.delivered.by)}, ${esc(day(r.delivered.at))}). Tick it under Articles and materials.</p>` : `<p class="small">Asked; the designer agent makes it.${canSet ? ` <button type="button" class="quiet small" data-mat-cancel="${esc(r.id)}">Cancel this request</button>` : ''}</p>`}</li>`;
  const form = canSet ? `<details class="mat-ask"><summary>Ask for an infographic, a deck or a page</summary>
  <form id="mat-form" data-event="${esc(g.id)}" data-slug="${esc(m.slug)}">
    <fieldset><legend>What kind</legend>${MATERIAL_KINDS.map((k, i) => `<label><input type="radio" name="mat-kind" value="${k.id}"${i ? '' : ' checked'}> ${esc(k.label)}</label>`).join(' ')}</fieldset>
    <p><label for="mat-what">What it should show</label><br><textarea id="mat-what" name="what" maxlength="500" rows="3" required></textarea></p>
    <p><label for="mat-why">Why it helps them</label><br><textarea id="mat-why" name="why" maxlength="500" rows="2" required></textarea></p>
    <p class="small muted">Spend: none until Dinis has a quote and says yes. Anything paid is quoted to Dinis first.</p>
    <p><button type="submit">Ask for it</button> <span class="warn" role="alert"></span></p></form></details>` : '';
  if (!rs.length && !form) return '';
  return `<section aria-labelledby="mat-h" class="materials" data-event="${esc(g.id)}" data-slug="${esc(m.slug)}"><h2 id="mat-h">Materials asked for</h2>
  ${rs.length ? `<ul>${rs.map(row).join('')}</ul>` : '<p class="muted">Nothing asked for yet.</p>'}<span class="warn" id="mat-error" role="alert"></span>${form}</section>`;
}

// F12 (Dinis, 15 Dec 2026, of the Black Hat vault's Today: "this is not a bad view. This should be quite presented"; his
// priority: "I want to send an email ... I also want to understand everything I know about a particular person"): Today
// for a vault with events, by event, newest first. Each event says who was met, how many wait for you, how many are
// overdue, follow-ups sent and still to send; then the people waiting for you (at most perEvent), each linked to their
// row at the event, with the next step and its due date. The first `open` events start open, the rest folded. Read only.
// By cl-2.crm.dev@dinis gen 1, 16 Dec 2026. Apache-2.0.
export function todayByEvent(v, { now = Date.now(), open = 2, perEvent = 6 } = {}) {
  const gs = gatherings(v).slice().sort((a, b) => String(b.starts).localeCompare(String(a.starts)) || a.name.localeCompare(b.name));
  return gs.map((g) => {
    const rows = eventBatch(v, g.id, { now });
    const fu = (st) => rows.filter((r) => r.strands['follow-up'].state === st).length;
    const yours = rows.filter((r) => r.next.who === 'you');
    return { id: g.id, name: g.name, when: dates(g), met: rows.length, yours: yours.length, overdue: overdueCount(rows),
      sent: fu('sent'), toSend: rows.length - fu('sent'), drafts: fu('waiting'),
      people: yours.slice(0, perEvent).map((r) => ({ slug: r.slug, name: r.name, org: r.org, step: r.next.step, due: r.due })), more: Math.max(0, yours.length - perEvent) };
  }).map((e, i) => ({ ...e, open: i < open }));
}

export function todayByEventHtml(list) {
  if (!list.length) return '';
  const n = (x, one, many) => `${x} ${x === 1 ? one : many}`;
  return `<section class="today-by-event" aria-labelledby="tbe-h"><h2 id="tbe-h">By event</h2>
  ${list.map((e) => `<details class="tbe"${e.open ? ' open' : ''}><summary><strong>${esc(e.name)}</strong> <span class="small muted">${esc(e.when)}</span></summary>
    <p class="tbe-counts small">${[`<a href="#/event/${enc(e.id)}">${n(e.met, 'person met', 'people met')}</a>`,
      e.yours ? `<a href="#/event/${enc(e.id)}?show=waiting">${e.yours} waiting for you</a>` : '0 waiting for you',
      e.overdue ? `<a href="#/event/${enc(e.id)}?show=overdue"><span class="due-mark" aria-hidden="true">!</span> ${e.overdue} overdue</a>` : '',
      `follow-ups: ${e.sent} sent, ${e.toSend} to send${e.drafts ? ` (${n(e.drafts, 'draft', 'drafts')} waiting for your approval)` : ''}`].filter(Boolean).join(' · ')}</p>
    ${e.people.length ? `<ul class="tbe-people">${e.people.map((p) => `<li><a href="#/event/${enc(e.id)}/${enc(p.slug)}">${esc(p.name)}</a>${p.org ? ` <span class="small muted">${esc(p.org)}</span>` : ''}<br><span>${esc(p.step)}</span>${p.due?.counts ? ` ${dueHtml(p.due)}` : ''}</li>`).join('')}</ul>${e.more ? `<p class="small"><a href="#/event/${enc(e.id)}?show=waiting">${e.more} more waiting for you</a></p>` : ''}` : '<p class="small muted">Nothing here waits for you.</p>'}
  </details>`).join('')}</section>`;
}
