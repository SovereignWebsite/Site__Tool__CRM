// Workshop piece: The Board, columns by stage (org-task0019, org-task0061). cl-1.crm.design's The Board (the-board/ in
// its prototypes, 1 Dec 2026), already in the app's style.css under [data-design=board]: here on made-up companies, so the
// design can be tried apart from a vault. Design The Board: one column per stage, a card per company (Question for you,
// next step and due, Overdue in words, days since the last contact as dot and words, owner, draft), the one-line answer
// (open deals, how many look stuck), Move with a confirm in a sentence. Design The Day: the same rows as the table.
// Owner filter and search. Nothing is written anywhere. By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { STAGES, ROWS } from './data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DAY = 864e5;
const day = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const stageName = (id) => STAGES.find((s) => s.id === id)?.name || id;
const ageClass = (d) => (d == null ? 'age-none' : d <= 7 ? 'age-fresh' : d <= 14 ? 'age-cooling' : 'age-cold');
const isOpen = (r) => !['won', 'parked'].includes(r.stage);

export function render(main, { design }) {
  const rows = ROWS.map((r) => ({ ...r }));
  let owner = '', q = '', confirm = null;
  main.replaceChildren();
  const root = document.createElement('div');
  root.className = 'ws-board';
  main.append(root);
  const quiet = (r) => (r.last == null ? null : -r.last);
  const overdue = (r) => r.due != null && r.due < 0 && isOpen(r);
  const shown = () => rows.filter((r) => (!owner || (owner === '-' ? !r.owner : r.owner === owner)) && (!q || `${r.name} ${r.owner || ''} ${r.next_step || ''}`.toLowerCase().includes(q.toLowerCase())));
  const owners = [...new Set(rows.map((r) => r.owner).filter(Boolean))].sort();
  const due = (r) => (r.due == null ? '' : ` <span class="${overdue(r) ? 'warn' : 'muted'}">${overdue(r) ? '<b>Overdue</b> ' : 'due '}${day(r.due)}</span>`);
  const contact = (r) => { const d = quiet(r); return d == null ? 'No contact yet' : `${d} ${d === 1 ? 'day' : 'days'} since ${r.last_dir === 'outbound' ? 'we wrote' : 'they wrote'}`; };
  const qBadge = (r) => (r.question ? `<span class="badge q-wait${overdue(r) ? ' q-overdue' : ''}">${overdue(r) ? 'Question for you, overdue' : 'Question for you'}</span>` : '');

  function tools() {
    const btn = (v, text) => `<button type="button" class="quiet small${owner === v ? ' on' : ''}" data-owner="${esc(v)}" aria-pressed="${owner === v}">${esc(text)}</button>`;
    return `<div class="board-tools"><p class="board-search"><label for="bq">Search the board</label> <input id="bq" type="search" value="${esc(q)}" placeholder="Search company, owner, next step"></p>
    <p class="filters">Owner: ${btn('', 'all')} ${owners.map((o) => btn(o, o)).join(' ')}${rows.some((r) => !r.owner) ? ' ' + btn('-', 'no owner') : ''}</p></div>`;
  }
  // What needs you next, under the heading (sherpa walk 13): the companies with a question for you.
  function needsLine(list) {
    const q = list.filter((r) => r.question);
    return `<p class="ws-needs">${q.length ? `Needs you: ${esc(q[0].name)}, a question${q.length > 1 ? `, and ${q.length - 1} more` : ''}` : 'Nothing needs you'}</p>`;
  }
  function card(r) {
    const d = quiet(r);
    const ask = confirm?.org === r.org ? `<div class="ws-confirm" role="group" aria-label="Confirm the move"><p>Move ${esc(r.name)} to ${esc(stageName(confirm.to))}?${r.owner ? '' : ' You become its owner.'}</p><button type="button" data-yes>Move it</button> <button type="button" class="quiet" data-no>Keep it here</button></div>` : '';
    return `<li class="bcard ${ageClass(d)}${overdue(r) ? ' is-overdue' : ''}">
      <span class="bname">${esc(r.name)}</span>
      ${qBadge(r)}
      <p class="bnext">${r.next_step ? esc(r.next_step) : '<span class="muted">No next step</span>'}${due(r)}</p>
      <p class="bmeta"><span class="age"><i aria-hidden="true"></i>${contact(r)}</span>${r.owner ? ` · ${esc(r.owner)}` : ' · <span class="warn">no owner</span>'}${r.draft ? ' · <span class="badge">Draft waiting</span>' : ''}</p>
      <label class="move"><span class="vh">Move ${esc(r.name)} to</span><select data-move="${esc(r.org)}">${STAGES.map((s) => `<option value="${esc(s.id)}"${s.id === r.stage ? ' selected' : ''}>${s.id === r.stage ? 'Move…' : esc(s.name)}</option>`).join('')}</select></label>${ask}</li>`;
  }
  function columns(list) {
    const open = list.filter(isOpen).length, stuck = list.filter((r) => isOpen(r) && (overdue(r) || (quiet(r) ?? 0) > 14)).length;
    return `<div class="board-head"><h1>Lead board</h1>${needsLine(list)}
    <p class="board-answer"><b>${open}</b> open ${open === 1 ? 'deal' : 'deals'}; <b>${stuck}</b> ${stuck === 1 ? 'looks' : 'look'} stuck (overdue, or quiet for more than two weeks).</p></div>
    ${tools()}
    <div class="columns" tabindex="0" role="region" aria-label="Stages, side by side">${STAGES.map((s) => {
      const items = list.filter((r) => r.stage === s.id), late = items.filter(overdue).length;
      return `<section class="col col-${esc(s.id)}${isOpen({ stage: s.id }) ? '' : ' col-closed'}" aria-labelledby="col-${esc(s.id)}">
        <h2 id="col-${esc(s.id)}"><span>${esc(s.name)}</span> <b>${items.length}</b>${late ? ` <span class="late">${late} overdue</span>` : ''}</h2>
        <ol class="bcards">${items.map(card).join('') || '<li class="empty muted">None</li>'}</ol></section>`;
    }).join('')}</div>`;
  }
  function table(list) {
    return `<h1>Lead board</h1>${needsLine(list)}${tools()}
    <div class="scroll" tabindex="0" role="region" aria-label="The lead board as a table"><table class="grid"><thead><tr><th>Company</th><th>Stage</th><th>Owner</th><th>Last contact</th><th>Next step</th></tr></thead>
    <tbody>${list.length ? list.map((r) => `<tr><td>${esc(r.name)} ${qBadge(r)}</td><td><span class="stage s-${esc(r.stage)}">${esc(stageName(r.stage))}</span></td><td>${esc(r.owner || '–')}</td><td>${r.last == null ? '–' : day(r.last)} <span class="muted small">${r.last == null ? '' : r.last_dir === 'outbound' ? 'we wrote' : 'they wrote'}</span></td><td>${esc(r.next_step || '–')}<div class="small">${r.due == null ? '' : `<span class="${overdue(r) ? 'warn' : 'muted'}">${overdue(r) ? 'overdue, ' : 'due '}${day(r.due)}</span>`}</div></td></tr>`).join('')
      : '<tr><td colspan="5" class="muted">Nothing matches.</td></tr>'}</tbody></table></div>`;
  }
  function draw(focus) {
    const list = shown();
    root.innerHTML = `<p class="ws-band">Synthetic demo: every company here is made up. Nothing is written anywhere; a move changes this page only.</p>${design === 'board' ? columns(list) : table(list)}`;
    if (focus) root.querySelector(focus)?.focus();
  }
  root.addEventListener('click', (e) => {
    const o = e.target.closest('[data-owner]');
    if (o) { owner = o.dataset.owner; draw(`[data-owner="${CSS.escape(owner)}"]`); return; }
    if (e.target.closest('[data-yes]') && confirm) { const r = rows.find((x) => x.org === confirm.org); r.stage = confirm.to; if (!r.owner) r.owner = 'you'; const org = r.org; confirm = null; draw(`[data-move="${CSS.escape(org)}"]`); return; }
    if (e.target.closest('[data-no]') && confirm) { const org = confirm.org; confirm = null; draw(`[data-move="${CSS.escape(org)}"]`); }
  });
  root.addEventListener('change', (e) => {
    const s = e.target.closest('[data-move]'); if (!s) return;
    const r = rows.find((x) => x.org === s.dataset.move);
    if (!r || s.value === r.stage) return;
    confirm = { org: r.org, to: s.value }; draw('[data-yes]');
  });
  root.addEventListener('input', (e) => { if (e.target.id === 'bq') { q = e.target.value; const at = e.target.selectionStart; draw('#bq'); const i = root.querySelector('#bq'); i.setSelectionRange(at, at); } });
  draw();
}
