// R38-2: the event batch view (S1) and one person's Communication block (S2), read only (cl-2.crm.ux gen 4's flows,
// Site__Agent__UX 8ba86a5, section 2). HTML from the vault as read; nothing here reads the page, the network or writes.
// app.js routes #/events, #/event/<id> and #/event/<id>/<slug> here. By cl-2.crm.llm-dev@dinis gen 6, 9 Dec 2026. Apache-2.0.
import { gatherings, gatheringPeople, gatheringWarnings, dayData, strands, eventBatch, STRANDS, STRAND_STATES } from './events.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const day = (d) => { const t = Date.parse(d || ''); return t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
const dates = (g) => (g.starts === g.ends ? day(g.starts) : `${day(g.starts)} to ${day(g.ends)}`);
const stateLabel = (id) => STRAND_STATES.find((s) => s.id === id)?.label || id;
const WHO = { you: 'you', agent: 'an agent', them: 'them' };
export const FILTERS = [{ id: '', label: 'Everyone' }, { id: 'waiting', label: 'Waiting for me' }, { id: 'not-started', label: 'Not started' }];
const enc = encodeURIComponent;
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
export function eventsPage(v) {
  const gs = gatherings(v);
  if (!gs.length) return `<h1>Events</h1>${warningsHtml(v)}<p class="muted">No events yet. They show here once an event agent records the people met on a day.</p>`;
  return `<h1>Events</h1>${warningsHtml(v)}<ul class="event-list">${gs.map((g) => { const rows = eventBatch(v, g.id), mine = rows.filter((r) => r.next.who === 'you').length;
    return `<li><a href="#/event/${enc(g.id)}">${esc(g.name)}</a> <span class="muted">${esc(dates(g))}: ${rows.length} ${rows.length === 1 ? 'person' : 'people'}, ${mine} waiting for you</span></li>`; }).join('')}</ul>`;
}

// #/event/<id>: S1, one row per person met; Dinis's waits first; filters waiting for me and not started; cards on phones.
export function eventPage(v, id, { filter = '' } = {}) {
  const g = gatherings(v).find((x) => x.id === id);
  if (!g) return `<h1>No such event</h1><p><a href="#/events">All events</a></p>`;
  filter = FILTERS.some((f) => f.id === filter) ? filter : '';
  const all = eventBatch(v, id), rows = filter ? eventBatch(v, id, { filter }) : all, mine = all.filter((r) => r.next.who === 'you').length;
  const derived = g.derived ? `<p class="small muted" id="event-derived">Named by its dates: there is no event record yet. Ask the event agent to add one to give it a name.</p>` : '';
  const chips = `<p class="filters" role="group" aria-label="Show">${FILTERS.map((f) => `<a href="#/event/${enc(id)}${f.id ? `?show=${f.id}` : ''}"${f.id === filter ? ' class="on" aria-current="true"' : ''}>${esc(f.label)}</a>`).join(' ')}</p>`;
  const row = (r) => `<tr><td><a href="#/event/${enc(id)}/${enc(r.slug)}">${esc(r.name)}</a></td><td>${esc(r.org)}</td><td>${marks(r.strands)}</td><td>${esc(r.next.step)} <span class="small muted">(${esc(WHO[r.next.who])})</span></td><td></td></tr>`;
  const card = (r) => `<li class="event-card"><a href="#/event/${enc(id)}/${enc(r.slug)}">${esc(r.name)}</a><span class="small muted"> ${esc(r.org)}</span><br><strong>${esc(r.next.step)}</strong> <span class="small muted">(${esc(WHO[r.next.who])})</span><br>${marks(r.strands)}</li>`;
  return `<h1>${esc(g.name)}</h1>
  <p class="lead">${esc(dates(g))}${g.where ? `, ${esc(g.where)}` : ''}: ${all.length} ${all.length === 1 ? 'person' : 'people'}, ${mine} waiting for you. Read only: nothing is sent from here.</p>${derived}${warningsHtml(v)}
  ${chips}
  <p class="small muted">Marks: D debrief, A articles, F follow-up, M materials, S status. Due dates come next.</p>
  ${rows.length ? `<div class="scroll event-table"><table class="grid"><thead><tr><th>Name</th><th>Company</th><th>Strands</th><th>Next step</th><th>Due</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div>
  <ul class="event-cards">${rows.map(card).join('')}</ul>` : `<p class="muted">Nobody here for this filter.</p>`}`;
}

// #/event/<id>/<slug>: S2, the Communication block for one person met at the event, strands folded to one line each.
export function eventPersonPage(v, id, slug) {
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
  <p class="next-step"><strong>Next: ${esc(s.status.step)}</strong> <span class="muted">(waits on ${esc(WHO[s.status.who])}; due date not set yet)</span></p>
  <section aria-labelledby="comm-h"><h2 id="comm-h">Communication</h2>${STRANDS.map(line).join('')}</section>
  <p class="small muted">Read only. Nothing goes out without your tick; the follow-up stays a draft you send yourself.</p>`;
}

// Today's one line (R38): each event, how many met and how many wait for Dinis; nothing when the vault has no events.
export function todayLine(v) {
  const gs = gatherings(v);
  if (!gs.length) return '';
  return `<p class="today-events">Events: ${gs.map((g) => { const rows = eventBatch(v, g.id), mine = rows.filter((r) => r.next.who === 'you').length;
    return `<a href="#/event/${enc(g.id)}">${esc(g.name)}</a> (${rows.length} met, ${mine} waiting for you)`; }).join('; ')}.</p>`;
}

// What Ask may be given on these pages: the rows the page shows, nothing else.
export function eventAskRecords(v, id) {
  return eventBatch(v, id).map((r) => ({ kind: 'person met', data: { name: r.name, company: r.org, next_step: r.next.step, waits_on: WHO[r.next.who], ...Object.fromEntries(['debrief', 'articles', 'follow-up', 'materials'].map((k) => [k, stateLabel(r.strands[k].state)])) } }));
}
