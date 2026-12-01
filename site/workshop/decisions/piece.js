// Workshop piece: Decisions, with decisions made for you (org-task0061). cl-1.crm.design's prototype decided-for-you.html
// (1 Dec 2026), its behaviour and words: Waiting for you (one way; not five agreeing) above Decided for you (pending,
// in effect, reversed), "5 of 5 agreed" with each backer's reason, Reverse this with a confirm, Show the record. Made-up
// data only (data.js); nothing is written anywhere. Every value is escaped; bar widths are set through the DOM, as the
// site's CSP refuses style attributes. By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { decisions, RULE } from './data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (t) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dur = (ms) => { const m = Math.max(0, Math.round(ms / 60e3)); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`; };
const opt = (d, id) => d.options.find((o) => o.id === id);
const other = (d, id) => d.options.find((o) => o.id !== id);
const V = { agree: ['agree', '✓', 'Agrees'], 'agree-with-conditions': ['cond', '✓', 'Agrees, with a condition'], disagree: ['disagree', '✕', 'Disagrees'], noanswer: ['noanswer', '–', 'No answer in 24 h'] };
const state = (d) => (d.reversed ? 'reversed' : d.effective > Date.now() ? 'pending' : 'effect');
const agreeing = (d) => d.backings.filter((b) => b.verdict === 'agree' || b.verdict === 'agree-with-conditions').length;

function chipList(d) {
  return `<ul class="backers" aria-label="The backings">${d.backings.map((b, i) => { const v = V[b.verdict];
    return `<li><button class="chip ${v[0]}" type="button" aria-expanded="false" aria-controls="w-${esc(d.id)}" data-why="${i}" title="${esc(v[2])}"><span class="v" aria-hidden="true">${v[1]}</span><span class="role">${esc(b.role)}</span>${b.alt ? ' <span class="alt">(a stand-in)</span>' : ''}${b.verdict === 'noanswer' ? ' <span class="alt">no answer in 24 h</span>' : ''}</button></li>`; }).join('')}</ul>
    <div class="why-one" id="w-${esc(d.id)}" hidden></div>`;
}
function chips(d) {
  const agree = agreeing(d), n = d.backings.length, all = agree === n;
  return `<details class="agreed"${all ? '' : ' open'}><summary>${agree} of ${n} agreed${all ? '' : ': see who did not'}</summary>${chipList(d)}</details>`;
}
const options = (d) => `<div class="opts">${d.options.map((o) => `<button class="act${o.id === d.recommendation ? ' primary' : ''}" type="button" data-answer="${esc(o.id)}">${esc(o.label)}</button>`).join('')}</div>`;
const decided = (d) => `<p class="outcome">You decided: <b>${esc(opt(d, d.answer).label)}</b>. Then ${esc(opt(d, d.answer).then)}.</p>`;

function waitingCard(d) {
  const ans = d.answer;
  if (d.kind === 'oneway') return `<article class="card${ans ? ' mine' : ''}" id="${esc(d.id)}">
    <div class="top">${ans ? '<span class="pill p-you">You decided</span>' : '<span class="pill p-oneway">One way: only you can decide this</span>'}</div>
    <h3 class="q" tabindex="-1">${esc(d.q)}</h3>
    ${ans ? decided(d) : `<p class="why">${esc(d.why)} Recommended: <b>${esc(opt(d, d.recommendation).label)}</b>.</p>${options(d)}
    <p class="meta">If ${esc(opt(d, 'yes').label.toLowerCase())}: ${esc(opt(d, 'yes').then)}. If ${esc(opt(d, 'no').label.toLowerCase())}: ${esc(opt(d, 'no').then)}.</p>`}
  </article>`;
  const agree = agreeing(d), against = d.backings.filter((b) => b.verdict === 'disagree').length, none = d.backings.filter((b) => b.verdict === 'noanswer').length, n = d.backings.length;
  return `<article class="card${ans ? ' mine' : ''}" id="${esc(d.id)}">
    <div class="top">${ans ? '<span class="pill p-you">You decided</span>' : `<span class="pill p-split">Not five agreeing: ${agree} for ${esc(opt(d, d.recommendation).label)}, ${against} against${none ? ', ' + none + ' no answer' : ''}</span>`}</div>
    <h3 class="q" tabindex="-1">${esc(d.q)}</h3>
    ${ans ? decided(d) : `
    <div class="split" role="img" aria-label="${agree} agree, ${against} disagree, ${none} no answer, of ${n}"><span class="yes" data-w="${agree / n * 100}"></span><span class="no" data-w="${against / n * 100}"></span><span class="none" data-w="${none / n * 100}"></span></div>
    <p class="why">${esc(d.why)} Tap an agent to read its reason.</p>${chips(d)}${options(d)}`}
  </article>`;
}
function delegatedCard(d) {
  const s = state(d), o = opt(d, d.option), left = d.effective - Date.now();
  const st = s === 'pending' ? `Takes effect in ${dur(left)}; reversing now cancels it` : s === 'effect' ? `In effect since ${fmt(d.effective)}` : `Reversed by you, ${fmt(d.reversed.at)}`;
  const iso = (t) => new Date(t).toISOString().slice(0, 16) + 'Z';
  return `<article class="card delegated ${s}" id="${esc(d.id)}">
    <div class="top"><span class="pill p-for-you">Decided for you</span><span class="state"><i aria-hidden="true"></i>${st}</span></div>
    <h3 class="q" tabindex="-1">${esc(d.q)}</h3>
    <p class="outcome">Decided for you: <b>${esc(o.label)}</b>. Then ${esc(o.then)}.</p>
    ${s === 'reversed' ? `<p class="meta">Your note: “${esc((d.reversed.note || 'none').replace(/\.$/, ''))}”. The other option stands: ${esc(other(d, d.option).then)}.</p>` : ''}
    <p class="meta">Decided for you by your decisions agent, ${d.backings.length} of ${d.backings.length} agreed. Chose the recommended option on ${fmt(d.at)}, under ${esc(RULE)}.</p>
    ${chips(d)}
    <p class="why"><b>Why:</b> ${esc(d.why)}</p>
    <details><summary>Why (${d.evidence.length})</summary><ul>${d.evidence.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></details>
    <details><summary>Show the record</summary><p class="mono">${esc(d.id)} · decided by cl-1.crm.decisions under rule r-001 (reversible decisions, recommended option only) · backers ${esc(d.backings.map((b) => `${b.role} ${b.by}${b.alt ? ` (in place of ${b.alt.for})` : ''}`).join(', '))} · crm/decisions/${esc(d.id)}.json · delegated.option = "${esc(d.option)}" · at ${iso(d.at)} · effective_at ${iso(d.effective)} · under r-001 · 5 backings, each with ref, key_fp and sig${d.reversed ? ' · reversed by you' : ''} (made up)</p></details>
    <div class="foot" data-foot>${s === 'reversed' ? '<span class="meta">Reversed. To bring it back, answer it again from Waiting for you.</span>' : `<button class="act" type="button" data-reverse>Reverse this</button><span class="meta undo"><b>Reversing:</b> ${esc(d.undo)}. ${s === 'pending' ? 'It has not taken effect, so it is simply cancelled.' : 'A new decision undoes it, linked to this one.'}</span>`}</div>
  </article>`;
}

export function render(main) {
  const D = decisions(Date.now());
  main.replaceChildren();
  const root = document.createElement('div');
  root.className = 'ws-dec ws-tokens';
  root.innerHTML = `<p class="ws-band">Synthetic demo: every decision here is made up. Nothing is written anywhere; reversing or answering changes this page only.</p>
<div class="wrap">
  <header><h1>Decisions</h1><p class="lead">What only you can decide, and what was decided for you under the rule that let it decide for you. Anything decided for you can be reversed.</p></header>
  <p class="today" data-today></p>
  <section class="group" aria-labelledby="h-wait"><h2 id="h-wait">Waiting for you <b data-n-wait></b></h2><div data-wait class="group"></div></section>
  <section class="group" aria-labelledby="h-for"><h2 id="h-for">Decided for you <b data-n-for></b></h2><div data-for class="group"></div></section>
  <p class="note">Rules shown on every card: only reversible decisions can be delegated, and only to the recommended option; five agreeing backings from Security, the conductor, the PM, the maestro and the historian (an alternate stands in for the asker, the decider or a blocked agent), or it comes to you, as does a backer who has not answered in 24 hours; a 4-hour wait before it takes effect; "Decided for you" never looks like "You decided". Data shape from cl-1.crm.decisions' proposal 06 (the delegated block). Design: cl-1.crm.design, 1 Dec 2026.</p>
</div>`;
  main.append(root);
  const $ = (s) => root.querySelector(s);
  const card = (id) => [...root.querySelectorAll('article')].find((a) => a.id === id);
  function draw() {
    const wait = D.filter((d) => d.kind !== 'delegated'), dele = D.filter((d) => d.kind === 'delegated').sort((a, b) => b.at - a.at);
    $('[data-wait]').innerHTML = wait.map(waitingCard).join('');
    $('[data-for]').innerHTML = dele.map(delegatedCard).join('');
    for (const s of root.querySelectorAll('[data-w]')) s.style.width = `${Number(s.dataset.w) || 0}%`;
    const open = wait.filter((d) => !d.answer).length;
    $('[data-n-wait]').textContent = open;
    $('[data-n-for]').textContent = dele.length;
    // The same set as the section's count (sherpa walk 13: Today said 2 while the section showed 3).
    const reversed = dele.filter((d) => d.reversed).length;
    $('[data-today]').innerHTML = `<span class="lbl">Today</span><span>${open} ${open === 1 ? 'decision waits' : 'decisions wait'} for you; ${dele.length} decided for you${reversed ? `, ${reversed} of them reversed` : ''}.</span><button type="button" class="link" data-review>Review and answer</button>`;
  }
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-review]')) { const h = $('#h-for'); h.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); return; }
    const el = e.target.closest('article'); if (!el) return; const d = D.find((x) => x.id === el.id); if (!d) return;
    const chip = e.target.closest('[data-why]');
    if (chip) {
      const box = el.querySelector('.why-one'), b = d.backings[+chip.dataset.why], open = chip.getAttribute('aria-expanded') === 'true';
      el.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-expanded', 'false'));
      if (open) { box.hidden = true; return; }
      chip.setAttribute('aria-expanded', 'true'); box.hidden = false;
      box.innerHTML = `<span class="who">${esc(b.role)}${b.alt ? ', a stand-in (' + esc(b.alt.why) + ')' : ''} · ${esc(V[b.verdict][2])}</span><span>${esc(b.reason)}</span><span class="who">${b.verdict === 'noanswer' ? 'No signed backing: counts as not agreeing.' : 'Signed backing file, key sha256:… (demo)'}</span>`;
      return;
    }
    if (e.target.closest('[data-answer]')) { d.answer = e.target.closest('[data-answer]').dataset.answer; draw(); card(d.id)?.querySelector('h3')?.focus(); return; }
    if (e.target.closest('[data-reverse]')) {
      const foot = el.querySelector('[data-foot]'), pending = state(d) === 'pending';
      const box = document.createElement('div'); box.className = 'confirm'; box.dataset.foot = '';
      box.innerHTML = `<p><b>Reverse this?</b> ${pending ? 'It has not taken effect, so it is simply cancelled.' : 'A new decision undoes it, linked to this one.'} Reversing: ${esc(d.undo)}.</p>
      <label for="note-${esc(d.id)}">A note for the agents (optional)</label><textarea id="note-${esc(d.id)}" placeholder="Why you reversed it"></textarea>
      <div class="opts"><button class="act danger" type="button" data-do-reverse>Reverse it</button><button class="act" type="button" data-keep>Keep it</button></div>`;
      foot.replaceWith(box); box.querySelector('textarea').focus(); return;
    }
    if (e.target.closest('[data-keep]')) { draw(); card(d.id)?.querySelector('[data-reverse]')?.focus(); return; }
    if (e.target.closest('[data-do-reverse]')) { d.reversed = { at: Date.now(), note: el.querySelector('textarea').value.trim() }; draw(); card(d.id)?.querySelector('h3')?.focus(); }
  });
  draw();
  setInterval(() => { if (!root.querySelector('.confirm')) draw(); }, 60e3);
}
