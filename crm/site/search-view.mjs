// S1 (F3, F13; Dinis 15 Dec 2026): the header's search, live as you type, and #/search?q= with the full lists. The box is a
// combobox (arrows move, Enter opens, Escape closes; the count is said); results are drawn with DOM calls only (Trusted Types),
// from the vault in memory (crm/model/search.mjs), nothing sent anywhere. By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026.
// Apache-2.0.
import { searchVault } from './search.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const GROUPS = [['people', 'People'], ['companies', 'Companies'], ['days', 'Days'], ['leads', 'Leads']];
const total = (r) => GROUPS.reduce((n, [k]) => n + r[k].length + r.more[k], 0);

// The full results page.
export function searchPage(v, q, { dayName } = {}) {
  const r = searchVault(v, q, { max: 50, dayName });
  const head = `<h1>Search</h1><form class="board-search" id="page-search" role="search"><label for="sq">Find a person, company, day or lead</label> <input id="sq" name="q" type="search" value="${esc(q || '')}"> <button type="submit" class="quiet">Search</button></form>`;
  if (!r.q) return `${head}<p class="muted">Type a name, a company, an email address or a day.</p>`;
  const n = total(r);
  const group = ([k, label]) => (r[k].length ? `<section aria-labelledby="sr-${k}"><h2 id="sr-${k}">${label} <span class="muted small">(${r[k].length + r.more[k]})</span></h2><ul class="list">${r[k].map((x) => `<li><a href="${esc(x.href)}">${esc(x.label)}</a>${x.sub ? ` <span class="small muted">${esc(x.sub)}</span>` : ''}</li>`).join('')}</ul>${r.more[k] ? `<p class="small muted">${r.more[k]} more not shown: add a word to narrow it.</p>` : ''}</section>` : '');
  return `${head}<p role="status">${n ? `${n} found for "${esc(q)}".` : `Nothing found for "${esc(q)}". Names, companies, roles, email addresses and days are searched; notes and emails are not.`}</p>${GROUPS.map(group).join('')}`;
}

// Wire the header box once. getV() gives the vault read now (null before one is open); dayName(v, date) names a day.
export function wireTopSearch(form, { getV, dayName, go = (h) => { location.hash = h; } } = {}) {
  if (!form || form.dataset.wired) return;
  form.dataset.wired = '1';
  const input = form.querySelector('input'), list = form.querySelector('[role="listbox"]'), count = form.querySelector('[aria-live]');
  let items = [], active = -1, timer = null;
  const close = () => { list.hidden = true; list.replaceChildren(); input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); items = []; active = -1; };
  const mark = (i) => {
    active = i;
    items.forEach((li, j) => li.setAttribute('aria-selected', j === i ? 'true' : 'false'));
    if (i >= 0) { input.setAttribute('aria-activedescendant', items[i].id); items[i].scrollIntoView?.({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
  };
  const open = (href) => { close(); input.value = ''; go(href); };
  const draw = () => {
    const v = getV(), q = input.value;
    if (!v || !q.trim()) { close(); count.textContent = ''; return; }
    const r = searchVault(v, q, { dayName: (d) => dayName(v, d) });
    list.replaceChildren(); items = []; active = -1;
    for (const [k, label] of GROUPS) {
      if (!r[k].length) continue;
      const h = document.createElement('li'); h.setAttribute('role', 'presentation'); h.className = 'tq-group'; h.textContent = label; list.append(h);
      for (const x of r[k]) {
        const li = document.createElement('li'); li.setAttribute('role', 'option'); li.id = `tq-o${items.length}`; li.dataset.href = x.href; li.setAttribute('aria-selected', 'false');
        const b = document.createElement('span'); b.className = 'tq-label'; b.textContent = x.label; li.append(b);
        if (x.sub) { const s = document.createElement('span'); s.className = 'tq-sub'; s.textContent = ` ${x.sub}`; li.append(s); }
        li.addEventListener('mousedown', (e) => { e.preventDefault(); open(x.href); });
        list.append(li); items.push(li);
      }
    }
    const n = total(r);
    const all = document.createElement('li'); all.setAttribute('role', 'option'); all.id = `tq-o${items.length}`; all.className = 'tq-all'; all.dataset.href = `#/search?q=${encodeURIComponent(q.trim())}`; all.setAttribute('aria-selected', 'false');
    all.textContent = n ? `See all ${n} results` : `Nothing found for "${q.trim()}"`;
    all.addEventListener('mousedown', (e) => { e.preventDefault(); open(all.dataset.href); });
    list.append(all); items.push(all);
    list.hidden = false; input.setAttribute('aria-expanded', 'true');
    count.textContent = n ? `${n} ${n === 1 ? 'result' : 'results'}. Use the arrow keys to choose.` : 'Nothing found.';
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 150); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (list.hidden) draw(); if (!items.length) return; e.preventDefault(); mark(e.key === 'ArrowDown' ? (active + 1) % items.length : (active <= 0 ? items.length : active) - 1); }
    else if (e.key === 'Escape') {
      // A queued redraw must not reopen dismissed results. Leave Escape to the menu if already closed.
      clearTimeout(timer);
      if (!list.hidden) { e.preventDefault(); close(); }
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault(); clearTimeout(timer);
    const q = input.value.trim();
    if (active >= 0 && items[active]) return open(items[active].dataset.href);
    if (q) open(`#/search?q=${encodeURIComponent(q)}`);
  });
  input.addEventListener('blur', () => setTimeout(close, 150));
}
