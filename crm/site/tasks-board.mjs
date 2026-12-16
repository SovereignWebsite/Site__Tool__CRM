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
const dueFirst = (a, b) => String(a.next_step_due || '9999').localeCompare(String(b.next_step_due || '9999')) || String(a.title || a.id).localeCompare(String(b.title || b.id));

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
  const overdue = t.next_step_due && today && t.next_step_due < today && !FOLDED.has(t.stage);
  const due = t.next_step_due ? ` <span class="kb-due${overdue ? ' kb-overdue' : ''}">${overdue ? 'overdue, ' : ''}due ${esc(shortDay(t.next_step_due))}</span>` : '';
  const move = movable ? `<form class="kb-move" data-kb-task="${esc(t.id)}">
    <select name="stage" aria-label="Move “${esc(t.title || t.id)}” to">${stages.map((s) => `<option value="${esc(s.id)}"${s.id === t.stage ? ' selected' : ''}>${s.id === t.stage ? esc(s.name) + ' (now)' : esc(s.name)}</option>`).join('')}</select>
    <button type="submit" class="small quiet">Move</button></form>` : '';
  return `<li class="kb-card"${movable ? ` draggable="true" data-kb-drag="${esc(t.id)}"` : ''}>
  <a class="kb-title" href="#/task/${esc(t.id)}">${esc(t.title || t.id)}</a>
  <span class="kb-meta small">${esc(t.owner || 'nobody yet')}</span>
  ${t.next_step ? `<span class="kb-next small">Next: ${esc(t.next_step)}${due}</span>` : due ? `<span class="kb-next small">${due.trim()}</span>` : ''}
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
  return `${head}
  <div class="kb">${cols.map((c) => `<section class="kb-col" aria-labelledby="kb-h-${esc(c.id)}" data-kb-stage="${esc(c.id)}">
    <h2 id="kb-h-${esc(c.id)}">${esc(c.name)} <span class="kb-count small">${c.total}</span></h2>
    ${c.tasks.length ? `<ul class="kb-cards">${c.tasks.map((t) => card(t, stages, { esc, shortDay, today, movable: canMove(t) })).join('')}</ul>` : '<p class="kb-empty small muted">None</p>'}
    ${c.more ? `<p class="small"><a href="#/tasks?all=1">and ${c.more} more</a></p>` : ''}
  </section>`).join('')}</div>`;
}
