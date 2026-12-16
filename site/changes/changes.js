// What changed, readable (Dinis, 16 Dec 2026, of changes.json: "can you also add a page to see this in a consumable
// way"). Reads /changes.json (written by the deploy from the git history) and lists the changes by version, newest first,
// each with its date, its commit linked on GitHub and its note folded under "More". Text only, through textContent.
// By cl-2.crm.dev@dinis gen 1, 16 Dec 2026. Apache-2.0.
(function () {
  const $ = (s) => document.querySelector(s);
  const el = (tag, attrs, text) => { const e = document.createElement(tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
  const AREA = /^([a-z][a-z0-9./ -]{0,30}):\s+/i; // "crm: F8, ..." -> area "crm"
  const day = (d) => { const t = new Date(d + 'T12:00:00Z'); return isNaN(t) ? String(d || '') : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
  const safeRepo = (u) => (/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(u || '') ? u : '');
  let DATA = null;
  function draw() {
    const out = $('#ch-out'); out.replaceChildren();
    const q = ($('#ch-q').value || '').trim().toLowerCase();
    const list = (DATA.changes || []).filter((c) => !q || [c.what, c.detail, c.commit, c.version].join(' ').toLowerCase().includes(q));
    const repo = safeRepo(DATA.repository);
    const groups = [];
    for (const c of list) { const g = groups[groups.length - 1]; if (g && g.version === c.version) g.items.push(c); else groups.push({ version: c.version, items: [c] }); }
    for (const g of groups) {
      const dates = g.items.map((c) => c.date).filter(Boolean).sort();
      const h = el('h2', { class: 'ch-version' }, String(g.version || 'unreleased') + ' ');
      h.append(el('span', { class: 'ch-date' }, dates.length ? (dates[0] === dates[dates.length - 1] ? day(dates[0]) : `${day(dates[0])} to ${day(dates[dates.length - 1])}`) + ` · ${g.items.length} change${g.items.length === 1 ? '' : 's'}` : ''));
      const ul = el('ul', { class: 'ch-list' });
      for (const c of g.items) {
        const li = el('li');
        const m = String(c.what || '').match(AREA);
        const what = el('p', { class: 'ch-what' });
        if (m) what.append(el('span', { class: 'ch-area' }, m[1]));
        what.append(document.createTextNode(m ? c.what.slice(m[0].length) : String(c.what || '')));
        const meta = el('p', { class: 'ch-meta' }, day(c.date) + ' · ');
        if (repo && /^[0-9a-f]{7,40}$/.test(c.commit || '')) meta.append(el('a', { href: `${repo}/commit/${c.commit}` }, c.commit)); else meta.append(document.createTextNode(String(c.commit || '')));
        li.append(what, meta);
        if (c.detail) { const d = el('details'); d.append(el('summary', {}, 'More'), el('p', { class: 'ch-detail' }, c.detail)); li.append(d); }
        ul.append(li);
      }
      out.append(h, ul);
    }
    $('#ch-status').textContent = q ? `${list.length} of ${(DATA.changes || []).length} changes match.` : `Live: ${DATA.version}, built from ${DATA.commit} on ${day(DATA.date)}. The latest ${(DATA.changes || []).length} changes:`;
  }
  fetch('/changes.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d) => { DATA = d && typeof d === 'object' ? d : { changes: [] }; draw(); $('#ch-q').addEventListener('input', draw); })
    .catch((e) => { $('#ch-status').textContent = `The list could not be read (${e.message}). It is at changes.json.`; });
})();
