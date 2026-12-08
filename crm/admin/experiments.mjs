// /admin/experiments/ (R13, flows E1 to E4 by cl-2.crm.ux gen 3, Site__Agent__UX 90fbc8e section 8, 2b94153, 6d911f9):
// every experiment in crm/site/experiments.json, one row each (name, what it does, state, since, who builds it). The
// rows work without script; one same-origin script, /admin/experiments.js, adds the switches (aria-pressed, kept in
// this browser only, as crm.flag.<id> in localStorage, which the app reads) and "Ask to promote", which puts a draft in
// Feedback. Nothing here writes to a vault. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.
import { readFileSync } from 'node:fs';
import { checkList } from '../site/experiments.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function readExperiments(url = new URL('../site/experiments.json', import.meta.url)) {
  const list = JSON.parse(readFileSync(url, 'utf8'));
  const errs = checkList(list); if (errs.length) throw new Error('experiments.json: ' + errs.join('; '));
  return list;
}

// The one-line warning on an experiment whose code comes from a vault (cl-2.crm.security gen 1: a sandboxed frame can
// still carry what it was given out in its own address, which no CSP stops).
export const VAULT_WARNING = 'Its code comes from a vault: it runs apart from your vault keys and sees only what this page gives it, which it could still send elsewhere.';

const rowHtml = (x) => `<li class="exp" id="exp-${esc(x.id)}" data-exp="${esc(x.id)}" data-state="${esc(x.state)}" data-variants="${esc(JSON.stringify(x.variants))}" data-title="${esc(x.title)}">
<h2>${esc(x.title)}</h2>
<p>${esc(x.line)}</p>
<p class="exp-meta" title="crm.flag.${esc(x.id)}">${x.state === 'promoted' ? 'Promoted' : '<span class="exp-state">Off</span>'} · built by ${esc(x.owner)} · since ${esc(x.since)}</p>
${x.source === 'vault' ? `<p class="exp-warn">${esc(VAULT_WARNING)}</p>` : ''}
${x.state === 'promoted' ? '' : `<div class="exp-switch" role="group" aria-label="${esc(x.title)}" hidden>
<button type="button" data-v="" aria-pressed="true">Off</button>
${x.variants.map((v) => `<button type="button" data-v="${esc(v.id)}" aria-pressed="false">${esc(x.variants.length > 1 ? v.title : 'On for me')}</button>`).join('\n')}
<button type="button" class="exp-promote" data-promote>Ask to promote</button>
</div>`}</li>`;

export function experimentsPageArgs(list) {
  const xs = list.experiments, off = xs.filter((x) => x.state !== 'promoted');
  return {
    path: '/admin/experiments/', title: 'Experiments', mark: 'Admin · Experiments', h1: 'Experiments', css: '/admin/experiments.css', script: '/admin/experiments.js',
    description: 'Features being tried in the CRM tool: switch one on in this browser, try it, and ask for the good ones to be promoted.',
    next: off.length ? 'Switch one on for yourself, try it in the app, then ask to promote it or switch it off.' : 'Nothing is being tried just now.',
    body: `<p>Features being tried, ${xs.length} in all. A switch is kept in this browser only and never changes a vault; switching off puts the app back as it was. Code that comes from a vault runs in a sealed-off frame, apart from your vault keys.</p>
<p class="exp-noscript">Switching needs this page's script; without it the list is shown and every experiment stays off.</p>
<p id="exp-status" role="status" class="exp-status"></p>
<ul class="exp-list">
${xs.map(rowHtml).join('\n')}
</ul>`,
  };
}

export const experimentsIndexLine = (list) => `<a href="/admin/experiments/">Experiments: ${list.experiments.filter((x) => x.state !== 'promoted').length} to try →</a>`;

export const EXPERIMENTS_CSS = `/* /admin/experiments/ (crm/admin/experiments.mjs). Colours come from /policy/policy.css. */
.exp-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
.exp { border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; overflow-wrap: anywhere; }
.exp h2 { margin: 0 0 4px; font-size: 1.05rem; }
.exp p { margin: 4px 0; }
.exp-meta { font-size: 0.9rem; }
.exp-switch { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.exp-switch button { font: inherit; color: var(--fg); padding: 6px 12px; border-radius: 99px; border: 1px solid currentColor; background: transparent; cursor: pointer; min-height: 32px; }
.exp-switch button[aria-pressed="true"] { background: var(--fg); color: var(--bg); border-color: var(--fg); }
.exp-switch .exp-promote { border-style: dashed; margin-left: auto; }
.exp-status:empty { display: none; }
.exp-warn { font-size: 0.9rem; font-style: italic; }
`;

// Classic script, no imports: the same rules as experiments.mjs stateOf/setState (a test checks they agree).
export const EXPERIMENTS_JS = `// /admin/experiments/ only (crm/admin/experiments.mjs): the switches and Ask to promote. Kept in this browser only
// (localStorage crm.flag.<id>); never a vault write.
(function () {
  'use strict';
  var st = document.getElementById('exp-status');
  var ns = document.querySelector('.exp-noscript'); if (ns) ns.hidden = true;
  function get(id) { try { return localStorage.getItem('crm.flag.' + id); } catch (e) { return null; } }
  function set(id, v) { try { if (v) localStorage.setItem('crm.flag.' + id, v); else localStorage.removeItem('crm.flag.' + id); return true; } catch (e) { return false; } }
  var rows = document.querySelectorAll('.exp');
  for (var i = 0; i < rows.length; i++) (function (row) {
    var sw = row.querySelector('.exp-switch'); if (!sw) return;
    var id = row.getAttribute('data-exp'), variants = JSON.parse(row.getAttribute('data-variants') || '[]');
    function on() { var raw = get(id); for (var k = 0; k < variants.length; k++) if (variants[k].id === raw) return variants[k]; return null; }
    function show() {
      var v = on(), bs = sw.querySelectorAll('button[data-v]');
      for (var j = 0; j < bs.length; j++) bs[j].setAttribute('aria-pressed', (bs[j].getAttribute('data-v') || '') === (v ? v.id : '') ? 'true' : 'false');
      var s = row.querySelector('.exp-state'); if (s) s.textContent = v ? (variants.length > 1 ? 'On for you: ' + v.title : 'On for you') : 'Off';
    }
    sw.hidden = false; show();
    sw.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-promote')) {
        var v = on(), text = 'Please promote the experiment "' + row.getAttribute('data-title') + '" (' + id + (v && variants.length > 1 ? ', ' + v.title : '') + ') into the main UI.';
        try { sessionStorage.setItem('crm.feedback.draft', text); } catch (e2) {}
        location.href = '/app/#/today?feedback=open'; return;
      }
      var want = b.getAttribute('data-v') || '';
      if (!set(id, want)) { st.textContent = 'This browser would not keep the switch (storage is blocked).'; return; }
      show(); st.textContent = want ? 'On in this browser only. Open the app to try it.' : 'Off. The app is as before.';
    });
  })(rows[i]);
})();
`;
