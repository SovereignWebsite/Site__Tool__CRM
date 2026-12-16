// F9 (Dinis Cruz, 15 Dec 2026: the Lead board flow "does not fit: everything should be about deciding to reach out").
// One decision per lead, on the Lead board and on Today: Reach out now (the person's page, Write to them: a draft only,
// nothing is sent from the CRM), Later (the date to decide again), Not now (the lead is parked). Leads not decided yet
// come first. Pure: the rule and the HTML, so node tests read them; app.js wires the buttons to its sign-off step.
// By cl-2.crm.dev@dinis gen 2, 16 Dec 2026. Apache-2.0.
import { leadEditFile } from './crm.mjs';

const DAY = 864e5;
const CLOSED = new Set(['won', 'parked']);
export const ASK_STEP = 'Decide whether to reach out';
export const LATER_DAYS = 7;
export const SHOW = 5;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;
export const isoDay = (t) => new Date(t).toISOString().slice(0, 10);

// Whether anyone has reached out to this company yet: an outbound action logged, an outbound message last, or a sent draft.
function reached(v, r) {
  return (v.actions || []).some((a) => a.org === r.org && a.direction === 'out') || r.last_contact?.direction === 'outbound' || r.draft?.state === 'sent';
}

// The leads waiting on a reach-out decision, from leadBoard(v, now): open (not Won or Parked), not reached out to yet, and
// with no next-step date or one that has come (today or before). A lead already reached out to and overdue is a follow-up,
// not this decision: it stays in Needs you as before. Oldest date first (no date last), then the name. Each row adds
// undecided (always true here) and person (the first person at the company, for Reach out now).
export function reachOutQueue(v, rows, now = Date.now()) {
  const today = isoDay(now);
  const due = (r) => !r.next_step_due || String(r.next_step_due).slice(0, 10) <= today;
  return rows.filter((r) => !CLOSED.has(r.stage) && due(r))
    .map((r) => ({ ...r, undecided: !reached(v, r), person: (v.people || []).find((p) => p.org === r.org) || null }))
    .filter((r) => r.undecided)
    .sort((a, b) => String(a.next_step_due || '9999').localeCompare(String(b.next_step_due || '9999')) || a.name.localeCompare(b.name));
}

// Later: the same lead, its next step kept (or "Decide whether to reach out"), due on the chosen day. Not now: Parked, the
// date cleared so it is no longer overdue. Both go through leadEditFile, so the usual checks hold; the owner stays.
export function laterFiles(v, r, { date, by, at, now = Date.now() }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) throw new Error('Pick the day to decide again.');
  if (date <= isoDay(now)) throw new Error('Pick a day after today.');
  return leadEditFile(v, r.org, { stage: r.stage, owner: r.owner || by, next_step: r.next_step || ASK_STEP, next_step_due: date, at });
}
export function notNowFiles(v, r, { by, at }) {
  if (!v.stages.some((s) => s.id === 'parked')) throw new Error('This vault has no Parked stage.');
  return leadEditFile(v, r.org, { stage: 'parked', owner: r.owner || by, next_step: r.next_step || '', next_step_due: '', at });
}

export const CONSEQUENCES = 'Reach out now opens Write to them on their page: it makes a draft only, and you send it from Gmail. '
  + 'Later sets the day you decide again; the lead leaves this list until then. Not now parks the lead: it leaves this list and the open board, and stays under Parked.';

function row(r, { canEdit, now }) {
  const state = `<span class="badge ro-new">Not decided yet</span>${r.overdue ? ` <span class="small warn">was due ${esc(r.next_step_due)}</span>` : ''}`;
  const step = r.next_step ? `<div class="small muted">${esc(r.next_step)}</div>` : '';
  const people = r.person ? ` <span class="small muted">with <a href="#/person/${enc(r.person.id)}">${esc(r.person.name)}</a></span>` : '';
  if (!canEdit) return `<li class="ro-row" data-org="${esc(r.org)}"><a href="#/company/${enc(r.org)}">${esc(r.name)}</a>${people} ${state}${step}</li>`;
  const now_ = r.person ? `<a class="button small" href="#/person/${enc(r.person.id)}?write=1">Reach out now</a>`
    : `<a class="button small quiet" href="#/company/${enc(r.org)}">Add a person to reach out</a>`;
  const later = isoDay(now + LATER_DAYS * DAY), min = isoDay(now + DAY);
  return `<li class="ro-row" data-org="${esc(r.org)}"><a href="#/company/${enc(r.org)}">${esc(r.name)}</a>${people} ${state}${step}
    <div class="ro-actions">${now_}
    <details class="ro-later"><summary>Later</summary><form class="ro-later-form inline" data-org="${esc(r.org)}" autocomplete="off"><label class="small">Decide again on <input type="date" name="day" value="${later}" min="${min}" required></label> <button type="submit" class="small">Show what will be written</button></form></details>
    <button type="button" class="small quiet" data-ronot="${esc(r.org)}">Not now</button></div></li>`;
}

// The strip: a heading with the count, the consequences in one line, the rows (the first SHOW unless all), and a link to all.
export function strip(queue, { canEdit = false, all = false, now = Date.now(), allHref = '#/board?decide=1', heading = 'h2' } = {}) {
  if (!queue.length) return '';
  const n = queue.length, late = queue.filter((r) => r.overdue).length, shown = all ? queue : queue.slice(0, SHOW);
  const count = `${n} ${n === 1 ? 'lead' : 'leads'} not reached out to yet${late ? `, ${late} past ${late === 1 ? 'its' : 'their'} date` : ''}`;
  return `<section class="reach-out" id="reach-out" aria-labelledby="reach-out-head"><${heading} id="reach-out-head">Decide who to reach out to <span class="count">${n}</span></${heading}>
  <p class="small">${esc(count)}. ${canEdit ? esc(CONSEQUENCES) : 'Open the vault with a key that can write to decide here.'}</p>
  <ol class="ro-list">${shown.map((r) => row(r, { canEdit, now })).join('')}</ol>
  ${!all && n > shown.length ? `<p><a href="${esc(allHref)}">All ${n} to decide</a></p>` : ''}</section>`;
}
