// F16: the tasks as a Kanban board (Dinis, 15 Dec 2026: "Now we need a nice Kanban board with this, and we need a nice way to
// visualize all of this stuff"; 16 Dec ~00:10 UTC: "ok, keep going with the Kanban board"). #/tasks: one column per stage of
// the model's TASK_STAGES, in its order, with a count; a card per crm.task/1 (title linking to #/task/<id>, owner, next step
// with its due day, waiting on). Someone who can write moves a card with its "Move to" control (keyboard and phone), or by
// dragging it to another column on a wide screen; either way only the stage changes, through editTaskFiles and the page's
// confirm step, then the vault's freshen and read-back. Read-only viewers see the board without controls.
// Pure: it returns markup; app.js wires it. By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.

export const DONE_SHOWN = 12; // Done and Parked show their newest cards first, this many unless ?all=1
const FOLDED = new Set(['done', 'parked']);
const newest = (a, b) => String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || ''));
// Match the vault viewer's calendar rule before sorting or formatting. Date.parse
// alone rolls 29 February into March in a non-leap year.
export function deadline(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith('0000')) return null;
  const date = new Date(day);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? day : null;
}
export function invalidDeadline(day) {
  return day != null && day !== '' && !deadline(day);
}
function dueFirst(a, b) {
  const left = deadline(a.next_step_due), right = deadline(b.next_step_due);
  if (left === right) return String(a.title || a.id).localeCompare(String(b.title || b.id));
  if (!left || !right) return left ? -1 : 1;
  return left < right ? -1 : 1;
}

// The board's columns: [{ id, name, tasks, more }]. Open stages are ordered by due day, then title; Done and Parked newest first.
export function columns(tasks, stages, { all = false } = {}) {
  return stages.map((s) => {
    const list = (tasks || []).filter((t) => t && t.stage === s.id).sort(FOLDED.has(s.id) ? newest : dueFirst);
    const cut = FOLDED.has(s.id) && !all ? DONE_SHOWN : Infinity;
    return { id: s.id, name: s.name, total: list.length, tasks: list.slice(0, cut), more: Math.max(0, list.length - cut) };
  });
}

// One card. movable: this task can be written from here (its file is in the open vault and the vault is writable).
export function card(t, stages, { esc, shortDay = (d) => d, today = '', movable = false }) {
  const day = deadline(t.next_step_due);
  const overdue = day && today && day < today && !FOLDED.has(t.stage);
  const invalid = invalidDeadline(t.next_step_due);
  const due = invalid ? '<strong class="kb-due warn">Check due date</strong>' :
    day ? `<span class="kb-due${overdue ? ' kb-overdue' : ''}">${overdue ? 'Overdue · ' : 'Due '}${esc(shortDay(day))}</span>` : '';
  const step = t.next_step ? 'Next: ' + esc(t.next_step) : '';
  const next = [step, due].filter(Boolean).join('<br>');
  const nextId = 'kb-next-' + esc(t.id);
  const move = movable ? `<form class="kb-move" data-kb-task="${esc(t.id)}">
    <select name="stage" aria-label="Move “${esc(t.title || t.id)}” to">${stages.map((s) => `<option value="${esc(s.id)}"${s.id === t.stage ? ' selected' : ''}>${s.id === t.stage ? esc(s.name) + ' (now)' : esc(s.name)}</option>`).join('')}</select>
    <button type="submit" class="small quiet">Move</button></form>` : '';
  return `<li class="kb-card"${movable ? ` draggable="true" data-kb-drag="${esc(t.id)}"` : ''}>
  <a class="kb-title"${next ? ` aria-describedby="${nextId}"` : ''} href="#/task/${esc(t.id)}">${esc(t.title || t.id)}</a>
  <span class="kb-meta small">${esc(t.owner || 'nobody yet')}</span>
  ${next ? `<span class="kb-next small" id="${nextId}">${next}</span>` : ''}
  ${t.stage === 'waiting' && t.waiting_on ? `<span class="kb-wait small">Waiting on ${esc(t.waiting_on)}</span>` : ''}
  ${move}</li>`;
}

// The whole page. canMove(t): may this card be moved here.
export function boardPage(tasks, stages, { esc, shortDay, today = '', canMove = () => false, all = false, writable = false, title = 'Tasks board' }) {
  const cols = columns(tasks, stages, { all });
  const open = (tasks || []).filter((t) => t && !FOLDED.has(t.stage)).length;
  const head = `<h1>${esc(title)}</h1>
  <p class="lead">${(tasks || []).length ? `${(tasks || []).length} ${(tasks || []).length === 1 ? 'task' : 'tasks'}, ${open} open.` : 'No tasks in this vault yet.'} ${writable ? 'Move a card with its Move to, or drag it to another column; only its stage changes, after you confirm.' : 'Read only: this vault cannot be written from here.'}</p>`;
  if (!(tasks || []).length) return head;
  return head.replace('</h1>', '</h1>\n  ' + tabs('board', esc)) + body(cols, stages, { esc, shortDay, today, canMove, title });
}
function body(cols, stages, { esc, shortDay, today, canMove, title }) {
  return `
<div class="kb">${cols.map((c) => `<section class="kb-col" aria-labelledby="kb-h-${esc(c.id)}" data-kb-stage="${esc(c.id)}">
    <h2 id="kb-h-${esc(c.id)}">${esc(c.name)} <span class="kb-count small">${c.total}</span></h2>
    ${c.tasks.length ? `<ul class="kb-cards">${c.tasks.map((t) => card(t, stages, { esc, shortDay, today, movable: canMove(t) })).join('')}</ul>` : '<p class="kb-empty small muted">None</p>'}
    ${c.more ? `<p class="small"><a href="#/tasks?all=1">and ${c.more} more</a></p>` : ''}
  </section>`).join('')}</div>`;
}

// F17 (Dinis, 16 Dec 2026 ~00:13 UTC: "this UI here should kind of look like, an issues management system, right? Like GitHub
// issues or GitLab"): the same tasks as an issues-style list, #/tasks?show=list. Rows: id, title, stage, owner, updated; open
// first (newest change first), then done and parked; filters by stage (or open / closed) and owner, and a search over the
// title, next step, waiting on and id. Pure, like the board.
export const isOpen = (t) => !FOLDED.has(t?.stage);
export function filterTasks(tasks, { stage = '', owner = '', q = '' } = {}) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  return (tasks || []).filter((t) => t
    && (!stage || stage === 'all' || (stage === 'open' ? isOpen(t) : stage === 'closed' ? !isOpen(t) : t.stage === stage))
    && (!owner || t.owner === owner)
    && words.every((w) => [t.id, t.title, t.next_step, t.waiting_on].some((x) => String(x || '').toLowerCase().includes(w))));
}
export function sortTasks(list) { return [...list].sort((a, b) => (isOpen(b) - isOpen(a)) || newest(a, b) || String(a.id).localeCompare(String(b.id))); }

export function tabs(show, esc, keep = '') {
  const tab = (id, label, href) => `<a href="${href}"${show === id ? ' aria-current="page" class="kb-tab here"' : ' class="kb-tab"'}>${esc(label)}</a>`;
  return `<nav class="kb-tabs" aria-label="Tasks views">${tab('board', 'Board', '#/tasks')}${tab('list', 'List', '#/tasks?show=list' + keep)}</nav>`;
}

export function listPage(tasks, stages, { esc, shortDay = (d) => d, filters = {}, title = 'Tasks board', writable = false }) {
  const all = tasks || [], f = { stage: filters.stage || 'open', owner: filters.owner || '', q: filters.q || '' };
  const shown = sortTasks(filterTasks(all, f));
  const owners = [...new Set(all.map((t) => t?.owner).filter(Boolean))].sort();
  const openN = all.filter(isOpen).length;
  const opt = (v, label, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(label)}</option>`;
  const stageName = (id) => stages.find((s) => s.id === id)?.name || id;
  return `<h1>${esc(title)}</h1>
  ${tabs('list', esc)}
  <p class="lead">${all.length} ${all.length === 1 ? 'task' : 'tasks'}: ${openN} open, ${all.length - openN} closed. ${writable ? 'Open one to change it, or move it on the Board.' : 'Read only.'}</p>
  <form class="kb-filter" id="kb-filter" role="search">
    <label>Stage <select name="stage">${opt('open', 'Open', f.stage)}${opt('closed', 'Done or parked', f.stage)}${opt('all', 'All', f.stage)}${stages.map((s) => opt(s.id, s.name, f.stage)).join('')}</select></label>
    <label>Owner <select name="owner">${opt('', 'Anyone', f.owner)}${owners.map((o) => opt(o, o, f.owner)).join('')}</select></label>
    <label>Search <input name="q" type="search" value="${esc(f.q)}" placeholder="title, next step, id"></label>
    <button type="submit" class="small">Show</button>
  </form>
  <p class="small muted" role="status">${shown.length === all.length ? `Showing all ${all.length}.` : `Showing ${shown.length} of ${all.length}.`}</p>
  ${shown.length ? `<table class="grid kb-list"><thead><tr><th scope="col">Id</th><th scope="col">Title</th><th scope="col">Stage</th><th scope="col">Owner</th><th scope="col">Updated</th></tr></thead><tbody>
  ${shown.map((t) => `<tr><td class="mono small">${esc(t.id)}</td><td><a href="#/task/${esc(t.id)}">${esc(t.title || t.id)}</a>${t.next_step ? `<br><span class="small muted">Next: ${esc(t.next_step)}</span>` : ''}</td><td>${esc(stageName(t.stage))}${t.stage === 'waiting' && t.waiting_on ? ` <span class="small muted">on ${esc(t.waiting_on)}</span>` : ''}</td><td>${esc(t.owner || '–')}</td><td class="small">${t.updated_at ? esc(shortDay(t.updated_at)) : '–'}</td></tr>`).join('')}
  </tbody></table>` : '<p class="muted">No task matches.</p>'}`;
}
// The list's filters as a route (empty ones left out; Open is the default stage).
export function listHref({ stage = 'open', owner = '', q = '' } = {}) {
  const p = new URLSearchParams({ show: 'list' });
  if (stage && stage !== 'open') p.set('stage', stage);
  if (owner) p.set('owner', owner);
  if (String(q).trim()) p.set('q', String(q).trim());
  return '#/tasks?' + p.toString();
}
