// The Ask panel, shared by the CRM tool site (crm/site/ask.js) and the CRM vault app (inlined by crm/vault-app/build.mjs).
// No imports and no DOM until mountAsk is called: the caller passes the llm.mjs functions and its provider. Asks a model about
// the records the current page shows, labels every answer as a model's with its cost, and reads answers aloud with voices on
// the device only. Answers are text, never markup. Its CSS lives with each page (classes ask-*).
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.

export function kindsOf(records, max) {
  const n = {};
  for (const r of (records || []).slice(0, max ?? Infinity)) n[r.kind || 'record'] = (n[r.kind || 'record'] || 0) + 1;
  return Object.entries(n).map(([k, c]) => `${c} ${k}`).join(', ');
}

// opts: { llm, provider, getView, noModelHint, usage, speech, doc }
//   llm: { ask, buildContext, ledger, formatCost, narrationText, localVoices }; usage: optional async () => text for a
//   session total kept by the host (sg.llm.usage), shown instead of the panel's own.
//   sources: optional [{ def, load }]: the site's public data (def from llm.DATA_SOURCES: the team, the decisions, the
//   repositories; load: async () => the file or null). Each gets a tickbox that adds its rows to what is sent, ticked by
//   itself for a question in its words; without a model the panel offers a labelled search of the ticked ones instead.
//   getTeam: the older form for the team alone (org-task0002), kept for callers that pass it.
//   agent: optional { create: () => an agent (agent.mjs createAgent), describe: describeEvent, greet: the question behind the
//   "Say hello" button, or null, onConfirm: async (proposal) => { done, copy } }. Nothing is sent until the person presses a
//   button: the greeting is a button, not automatic (cl-1.crm.vault-app's condition: show what is sent before the first send). When given, a tickbox runs questions through the
//   agent: a model with tools on a loop, every step shown as it happens, replayable and exportable (org-task0043, step 4b).
export function mountAsk({ llm, provider, getView, noModelHint = '', usage = null, sources = [], getTeam = null, agent = null, speech = globalThis.speechSynthesis, doc = globalThis.document, onOpen = null, onClose = null }) {
  const { ask, buildContext, ledger, formatCost, narrationText, localVoices } = llm;
  const gateOf = (view) => (llm.confidentialGate ? llm.confidentialGate(view, provider) : { refuse: null, caution: null });
  const panel = doc.getElementById('ask'), toggle = doc.getElementById('ask-toggle');
  if (!panel || !toggle) return null;
  const el = (tag, attrs = {}, ...kids) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (v === false || v == null) continue; if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }
    for (const k of kids.flat()) if (k != null && k !== false) n.append(k);
    return n;
  };
  const book = ledger();
  let history = [], viewKey = '', controller = null, state = null;

  const status = el('p', { class: 'small', id: 'ask-status', role: 'status' });
  const who = el('p', { class: 'small ask-who', id: 'ask-who' });
  const sent = el('p', { class: 'small muted', id: 'ask-sent' });
  const gateLine = el('p', { class: 'small warn', id: 'ask-gate', hidden: true });
  let blocked = false;
  const shown = el('pre', { class: 'ask-context', id: 'ask-context' });
  // The agent (org-task0043): one instance per panel, so a session's turns, limits and log carry across questions.
  let agentInstance = null, greeted = false;
  const agentBox = el('input', { type: 'checkbox', id: 'ask-agent', onchange: () => refresh() });
  const agentWrap = el('label', { class: 'small ask-agent', hidden: !agent }, agentBox, ' ', 'Let it look things up (an agent: a model with tools on a loop; every step is shown)');
  const useAgent = () => !!(agent && agentBox.checked);
  const hello = el('button', { type: 'button', class: 'quiet small', id: 'ask-hello', hidden: true, onclick: () => { agentBox.checked = true; greeted = true; hello.hidden = true; run(agent.greet, { greeting: true }); } }, 'Say hello');
  const q = el('textarea', { id: 'ask-q', rows: '3', placeholder: 'Ask about this page, for example: summarise this, or what should I do next?', 'aria-label': 'Your question' });
  const go = el('button', { type: 'submit', id: 'ask-go' }, 'Ask');
  const stop = el('button', { type: 'button', class: 'quiet', id: 'ask-stop', hidden: true, onclick: () => controller?.abort() }, 'Stop');
  function beginRequest() {
    controller = new AbortController();
    if (doc.activeElement === go) q.focus();
    go.disabled = true;
    stop.hidden = false;
  }
  const answers = el('ol', { class: 'ask-answers', id: 'ask-answers', 'aria-live': 'polite', 'aria-label': 'Answers' }); // a screen reader hears each answer arrive (ux gen 3); a list keeps its own role (axe: role=log is not allowed on ol)
  const total = el('p', { class: 'small muted', id: 'ask-total' });
  const voicePick = el('select', { id: 'ask-voice', 'aria-label': 'Voice for reading aloud' });
  const voiceNote = el('p', { class: 'small muted', id: 'ask-voice-note' });
  const why = el('details', { class: 'small ask-why', hidden: true }, el('summary', {}, 'Why no model here?'), el('p', {}, noModelHint || 'This browser has no model built in.'));
  // D1c: Enter sends, Shift+Enter makes a new line (not while an input method is composing).
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!go.disabled) e.target.form?.requestSubmit(); } });
  const download = el('button', { type: 'button', class: 'quiet', hidden: true, id: 'ask-download', onclick: downloadModel }, 'Download the browser\'s model');
  // The site's public data (org-task0002 for the team; then the decisions and the repositories): each loaded once, on first
  // open, and shown as a tickbox only if it loads.
  const list = [...(sources || [])];
  if (getTeam && llm.dataSource && !list.some((s) => s.def?.id === 'team')) list.unshift({ def: llm.dataSource('team'), load: getTeam });
  const srcs = list.filter((s) => s && s.def && typeof s.load === 'function').map((s) => {
    const id = s.def.id === 'team' ? 'ask-team' : `ask-${s.def.id}`;
    const src = { def: s.def, load: s.load, data: null, tried: false, touched: false };
    src.box = el('input', { type: 'checkbox', id, onchange: () => { src.touched = true; refresh(); } });
    src.labelEl = el('span', { id: `${id}-label` }, `Include ${s.def.noun}`);
    src.wrap = el('label', { class: 'small ask-team ask-src', hidden: true }, src.box, ' ', src.labelEl);
    return src;
  });
  const loaded = () => srcs.filter((s) => s.data);
  const ticked = () => srcs.filter((s) => s.data && s.box.checked);
  const pageRecords = () => (getView() || {}).records || [];
  // D1b: on a page with records, site data goes only when the person ticks it. A tick made by the words of a question on
  // another page is not the person's tick, so it is undone here: on typing, on a new page and on Ask (cl-2.crm.conductor gen 12,
  // 15 Dec 2026). Returns whether anything changed.
  function untickAuto() {
    if (!pageRecords().length) return false;
    let changed = false;
    for (const s of loaded()) if (!s.touched && s.box.checked) { s.box.checked = false; changed = true; }
    return changed;
  }
  // No model: the page's own records are searched first (D1b), and any ticked site data after, each part labelled.
  const canSearch = () => !state?.ok && (pageRecords().length > 0 || ticked().length > 0);
  async function loadSources() {
    await Promise.all(srcs.filter((s) => !s.tried).map(async (s) => {
      s.tried = true;
      try { s.data = await s.load(); } catch { s.data = null; }
      const n = s.data ? s.def.count(s.data) : 0;
      if (!n) { s.data = null; return; }
      s.wrap.hidden = false;
      s.labelEl.textContent = s.def.label(n);
    }));
    refresh();
  }
  q.addEventListener('input', () => {
    let changed = false;
    // D1b: site data is ticked by the words of the question only on a page with no records of its own (Admin, guides);
    // on a page with records (the demo, a vault) it goes only when the person ticks it.
    if (pageRecords().length) { if (untickAuto()) refresh(); return; }
    for (const s of loaded()) { if (s.touched) continue; const on = s.def.words.test(q.value); if (on !== s.box.checked) { s.box.checked = on; changed = true; } }
    if (changed) refresh();
  });

  const copyNotice = el('p', { id: 'ask-copy-notice', class: 'ask-earlier', hidden: true });
  // Number proposals in panel order, not by completion time or suggested ID.
  // Adapted from cg-2.crm.dev's t-0004 round 21 study.
  let draftNumber = 0;
  // Keep only redacted text for the lifetime of the corresponding copy.
  const draftInfo = new WeakMap();
  // Adapted from Dev round 26. Follow the end only if this focused copy
  // already overflowed and the reader was at its last line before shrinking.
  function watchDraftEnd(copy) {
    if (typeof ResizeObserver !== 'function') return;
    const size = () => ({ width: copy.clientWidth, height: copy.clientHeight, total: copy.scrollHeight });
    let previous = size();
    const observer = new ResizeObserver(() => {
      if (doc.activeElement !== copy || !copy.isConnected) {
        observer.disconnect();
        return;
      }
      const old = previous;
      previous = size();
      const end = old.total - old.height;
      if (previous.height < old.height && previous.width === old.width && previous.total === old.total &&
          end > 1 && Math.abs(copy.scrollTop - end) <= 1) {
        copy.scrollTop = previous.total;
      }
      if (!draftObserver) copy.scrollIntoView?.({ block: 'nearest' });
    });
    observer.observe(copy);
    // A directly focused copy can stay at its height cap while the drawer
    // shrinks around it. Reopened drafts already have a drawer observer.
    if (!draftObserver) observer.observe(panel);
    copy.addEventListener('blur', () => observer.disconnect(), { once: true });
  }
  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
  function characters(text) {
    return segmenter ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text);
  }
  function compact(chars, limit) {
    return chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : chars.join('');
  }
  // Adapted from cg-2.crm.dev's round 22. When prefixes collide, show
  // context around the first difference. Exact repeats retain draft numbers.
  function excerpts(steps) {
    const parts = steps.map(characters);
    const labels = parts.map(chars => compact(chars, 48));
    const unique = new Map(steps.map((step, i) => [step, i]));
    const sorted = [...unique.values()].sort((a, b) => steps[a] < steps[b] ? -1 : 1);
    const shared = new Map();
    // Only the adjacent distinct steps can extend the longest common prefix.
    for (let j = 1; j < sorted.length; j++) {
      const left = sorted[j - 1], right = sorted[j];
      if (labels[left] !== labels[right]) continue;
      let n = 0;
      while (n < parts[left].length && parts[left][n] === parts[right][n]) n++;
      shared.set(steps[left], Math.max(shared.get(steps[left]) || 0, n));
      shared.set(steps[right], n);
    }
    return labels.map((label, i) => {
      const n = shared.get(steps[i]);
      if (!n) return label;
      const chars = parts[i];
      let start = Math.max(0, n - 12);
      while (start > 0 && n - start < 20 && !/\s/u.test(chars[start - 1])) start--;
      start = Math.max(0, Math.min(start, chars.length - 47));
      return start ? '…' + compact(chars.slice(start), 47) : label;
    });
  }
  function draftLabel({ number, title }, next) {
    return [`Draft ${number}`, title, next && `Next step · ${next}`].filter(Boolean).join(' · ');
  }
  const reviewCopy = el('div', { class: 'ask-copy-choices', hidden: true });
  let backToDrafts = null;
  let draftObserver = null;
  function showCopyNotice(show) {
    if (copyNotice.hidden === !show) return;
    copyNotice.hidden = !show;
    backToDrafts?.remove();
    backToDrafts = null;
    draftObserver?.disconnect();
    draftObserver = null;
    reviewCopy.replaceChildren();
    reviewCopy.hidden = true;
    if (!show) {
      q.removeAttribute('aria-describedby');
      copyNotice.textContent = '';
      return;
    }
    const ready = Array.from(answers.querySelectorAll('.ask-copy[data-draft-label]')).reverse();
    let message = 'You closed Ask before the task text was ready. Nothing was saved. Ask again for a new draft.';
    if (ready.length) {
      const rows = ready.map(target => draftInfo.get(target));
      const steps = rows.map(row => row.step);
      const short = excerpts(steps);
      function labelCopy(target, i, full = false) {
        const label = draftLabel(rows[i], full ? steps[i] : short[i]);
        target.setAttribute('data-draft-label', label);
        target.setAttribute('aria-label', 'Task path and draft JSON · ' + label);
        return label;
      }
      ready.forEach((target, i) => labelCopy(target, i));
      message = ready.length === 1
        ? `${ready[0].getAttribute('data-draft-label')} is ready to copy. Nothing was saved.`
        : `${ready.length} drafts are ready to review. Closing Ask dismissed unfinished drafts. Nothing was saved.`;
      // Dev round 23. Keep the numbered return target and its outline in
      // view. A step taller than the drawer can be read below the button.
      const details = new Map();
      let expanded = false;
      function fitSteps() {
        if (!expanded || !reviewCopy.contains(choices[0]) || !panel.clientHeight) return;
        const available = Math.max(0, panel.clientHeight - 16);
        // Read sizes together before changing layout. Recheck on disclosure.
        const oversized = [];
        choices.forEach((choice, i) => {
          if (!details.has(choice) && choice.offsetHeight > available) oversized.push(i);
        });
        for (const i of oversized) {
          const choice = choices[i];
          const id = 'ask-next-step-' + rows[i].number;
          const detail = el('p', { id, class: 'ask-step-detail' }, 'Next step · ' + steps[i]);
          choice.textContent = 'Review ' + labelCopy(ready[i], i);
          choice.after(detail);
          choice.setAttribute('aria-describedby', id);
          details.set(choice, detail);
        }
      }
      const choices = ready.map((target, i) => el('button', {
        type: 'button', class: 'quiet', id: i === 0 ? 'ask-review-copy' : null,
        onclick: (event) => {
          if (!answers.contains(target) || !reviewCopy.contains(event.currentTarget)) return;
          if (ready.length > 1) {
            const choice = event.currentTarget;
            backToDrafts?.remove();
            backToDrafts = el('button', { type: 'button', class: 'quiet ask-back-to-drafts',
              onclick: event => {
                if (event.currentTarget !== backToDrafts || !reviewCopy.contains(choice)) return;
                const group = choice.closest('details');
                if (group) group.open = true;
                fitSteps();
                choice.focus();
                choice.scrollIntoView?.({ block: 'nearest' });
              } }, 'Back to drafts');
            target.after(backToDrafts);
          }
          target.focus();
        },
      }, ready.length === 1 ? 'Review draft' : 'Review ' + target.getAttribute('data-draft-label')));
      reviewCopy.append(...choices.slice(0, 2));
      if (choices.length > 2) reviewCopy.append(el('details', {},
        el('summary', {}, `Earlier drafts (${choices.length - 2})`), ...choices.slice(2)));
      if (ready.length > 1 && steps.some((step, i) => step !== short[i])) {
        reviewCopy.querySelector('details')?.addEventListener('toggle', fitSteps);
        const expand = el('button', { type: 'button', class: 'quiet ask-full-steps', 'aria-expanded': 'false',
          onclick: () => {
            if (!reviewCopy.contains(expand)) return;
            expanded = !expanded;
            expand.setAttribute('aria-expanded', String(expanded));
            expand.textContent = expanded ? 'Shorten next steps' : 'Show full next steps';
            for (const [choice, detail] of details) {
              choice.removeAttribute('aria-describedby');
              detail.remove();
            }
            details.clear();
            choices.forEach((choice, i) => {
              choice.textContent = 'Review ' + labelCopy(ready[i], i, expanded);
            });
            if (expanded) fitSteps();
            if (doc.activeElement === expand) expand.scrollIntoView?.({ block: 'nearest' });
          } }, 'Show full next steps');
        reviewCopy.append(expand);
      }
      reviewCopy.hidden = false;
      // Reflow can move the focused copy or return button off screen even
      // when steps are compact. Keep the same focus and inner reading position.
      if (typeof ResizeObserver === 'function') {
        draftObserver = new ResizeObserver(() => {
          if (!reviewCopy.contains(choices[0]) || panel.hidden) return;
          fitSteps();
          const active = doc.activeElement;
          if (reviewCopy.contains(active) || ready.includes(active) || active === backToDrafts) {
            active?.scrollIntoView?.({ block: 'nearest' });
          }
        });
        draftObserver.observe(panel);
      }
    }
    copyNotice.textContent = message;
    q.setAttribute('aria-describedby', copyNotice.id);
  }
  panel.replaceChildren(
    el('div', { class: 'ask-head' }, el('h2', {}, 'Ask about this page'), el('button', { type: 'button', class: 'quiet small', onclick: () => close({ focus: true }), 'aria-label': 'Close the Ask panel' }, 'Close')),
    status, download, why, who,
    gateLine, sent, el('details', { id: 'ask-details' }, el('summary', {}, 'Show what is sent'), shown),
    copyNotice,
    el('form', { class: 'ask-form', onsubmit: (e) => { e.preventDefault(); run(); } }, el('div', { class: 'ask-row' }, q, el('div', { class: 'ask-buttons' }, go, stop)), hello, agentWrap, ...srcs.map((s) => s.wrap)),
    answers, total,
    el('details', { class: 'ask-voice' }, el('summary', {}, 'Reading aloud'), voicePick, voiceNote),
  );

  // Keep the site form intact. In the viewer, Tab from the question reaches
  // the available drafts first (Dev round 40).
  if (agent?.taskCopySignal) go.before(reviewCopy);

  // The vault viewer opts in only for read-only task text. Closing a panel
  // must never cancel or imply the outcome of a write.
  const pendingCopies = new Map();
  function close({ focus = false } = {}) {
    if (panel.hidden) return;
    panel.hidden = true;
    showCopyNotice(pendingCopies.size > 0);
    for (const [result, check] of pendingCopies) {
      check?.abort();
      result.textContent = 'Task text dismissed. Nothing was saved. Ask again for a new draft.';
    }
    pendingCopies.clear();
    toggle.setAttribute('aria-expanded', 'false');
    doc.body.classList.remove('ask-open');
    onClose?.();
    if (focus) toggle.focus();
  }
  function open() { panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); doc.body.classList.add('ask-open'); onOpen?.(); refresh(); q.focus(); loadSources(); }
  toggle.addEventListener('click', () => (panel.hidden ? open() : close()));

  async function checkProvider() {
    who.textContent = `Model: ${provider.label}. Who sees what you send: ${provider.sees}`;
    try { state = await provider.available(); } catch (e) { state = { ok: false, reason: e.message }; }
    download.hidden = !state.canDownload;
    refresh();
    status.className = 'small ' + (state.ok ? 'ok' : 'warn');
    status.textContent = llm.headLine ? llm.headLine(state, provider) : state.ok ? 'Ready. Nothing is sent until you press Ask.' : `No model is available here: ${state.reason}${noModelHint ? ' ' + noModelHint : ''}`;
    why.hidden = !llm.headLine || state.ok; who.hidden = !!llm.headLine && !state.ok; // no model: no "who sees it" line to puzzle over
  }

  async function downloadModel() {
    status.textContent = 'Downloading the browser\'s model. This can take some minutes, and happens once.';
    try { const s = await globalThis.LanguageModel.create({ monitor(m) { m.addEventListener('downloadprogress', (e) => { status.textContent = `Downloading the browser's model: ${Math.round((e.loaded || 0) * 100)}%`; }); } }); s.destroy?.(); }
    catch (e) { status.textContent = 'The download did not finish: ' + e.message; }
    checkProvider();
  }

  function refresh() {
    const page = getView() || { title: 'nothing open', records: [] };
    const key = `${page.title}|${page.vault}|${page.view || ''}`;
    // A new page starts a new plain conversation; the agent's turns stay, since its session spans pages (open_page).
    if (key !== viewKey) { viewKey = key; history = []; untickAuto(); for (const li of [...answers.children]) if (!li.classList.contains('ask-agent-turn')) li.remove(); }
    // The site's data goes after the page's own records, so the page is never crowded out by it.
    const on = ticked();
    const view = on.length ? { ...page, records: [...(page.records || []), ...on.flatMap((s) => s.def.records(s.data))] } : page;
    const c = buildContext(view);
    const extra = on.map((s) => s.def.short);
    sent.textContent = c.records ? `What is sent with your first question on this page: ${c.records} record${c.records === 1 ? '' : 's'} (${kindsOf(view.records, c.records)}; ${c.chars.toLocaleString('en-GB')} characters)${c.truncated ? `, ${c.of - c.records} left out for size` : ''}, from ${view.vault || 'this vault'}${extra.length ? ` and the site's public ${extra.join(' and ')}` : ''}. Secrets and keys are replaced with [hidden].`
      : loaded().length ? `This page has no records to ask about. Tick ${loaded().map((s) => s.def.noun).join(', ')} below to ask about ${loaded().length === 1 ? 'it' : 'them'}.` : 'This page has no records to ask about.';
    shown.textContent = c.text;
    const g = gateOf(page);
    blocked = !!g.refuse;
    gateLine.textContent = g.refuse || g.caution || '';
    gateLine.hidden = !gateLine.textContent;
    q.disabled = (!c.records && !loaded().length) || blocked;
    go.disabled = blocked || !(state?.ok || canSearch());
    hello.hidden = !(agent?.greet && state?.ok && !blocked && !greeted);
    go.textContent = state?.ok || !loaded().length ? 'Ask' : on.length === 1 ? `Search ${on[0].def.noun}` : on.length > 1 ? 'Search the site\'s data' : 'Search';
    return { view };
  }

  function speak(text) {
    if (!speech) return;
    const v = localVoices(speech.getVoices(), '').find((x) => x.voiceURI === voicePick.value);
    if (!v) { voiceNote.textContent = 'No voice on this device is chosen, so nothing is read aloud.'; return; }
    speech.cancel();
    const u = new globalThis.SpeechSynthesisUtterance(narrationText(text)); u.voice = v; u.lang = v.lang;
    speech.speak(u);
  }

  function loadVoices() {
    if (!speech) { voiceNote.textContent = 'This browser cannot read aloud.'; return; }
    const all = speech.getVoices(), mine = localVoices(all, 'en');
    voicePick.replaceChildren(...mine.map((v) => el('option', { value: v.voiceURI }, `${v.name} (${v.lang})`)));
    const gb = mine.find((v) => /en-GB/i.test(v.lang)); if (gb) voicePick.value = gb.voiceURI;
    const remote = all.filter((v) => v.localService === false).length;
    voiceNote.textContent = mine.length ? `Only voices on this device are offered${remote ? `; ${remote} voice${remote === 1 ? '' : 's'} that would send the text to a server ${remote === 1 ? 'is' : 'are'} left out` : ''}.`
      : 'No English voice on this device, so reading aloud is off. Voices that send the text to a server are not offered.';
  }
  if (speech) { loadVoices(); speech.addEventListener?.('voiceschanged', loadVoices); } else loadVoices();

  const searchedLabel = (on, page) => {
    const mine = (page.records || []).length && llm.searchPage;
    if (!on.length) return 'Not a model: a search of this page\'s records, by the words of your question.';
    const l = llm.searchLabel(on.map((s) => s.def));
    return mine ? l.replace('a search of ', 'a search of this page\'s records and ') : l;
  };
  async function run(asked, { greeting = false } = {}) {
    const question = (typeof asked === 'string' ? asked : q.value).trim();
    if (!question || blocked) return;
    if (untickAuto()) refresh();
    if (canSearch()) {
      // No model: a plain search of the ticked data, labelled as such. Nothing is sent anywhere.
      const on = ticked(), page = getView() || {};
      const parts = on.map((s) => { const t = llm.dataSearchText(s.def, llm.searchData(s.def, s.data, question)); return llm.readLabel ? `${llm.readLabel(s.def, s.data)}:\n${t}` : on.length > 1 ? `${s.def.title}:\n${t}` : t; });
      if (llm.searchPage && (page.records || []).length) parts.unshift(`On this page (${page.title || 'this page'}):\n${llm.pageSearchText(llm.searchPage(page, question))}`);
      answers.append(el('li', { class: 'ask-search' }, el('p', { class: 'ask-q' }, question), el('p', { class: 'ask-text' }, parts.join('\n\n')), el('p', { class: 'small muted ask-label' }, searchedLabel(on, page))));
      q.value = '';
      return;
    }
    if (!state?.ok) return;
    if (useAgent()) return runAgent(question, { greeting });
    const { view } = refresh();
    const text = el('p', { class: 'ask-text' }, '…');
    const label = el('p', { class: 'small muted ask-label' }, `Asking ${provider.label}…`);
    const item = el('li', {}, el('p', { class: 'ask-q' }, question), text, label);
    answers.append(item);
    beginRequest(); q.value = '';
    try {
      const res = await ask({ provider, view, question, history, book, signal: controller.signal, onDelta: (t) => { text.textContent = t; } });
      text.textContent = res.content || '(The model gave no answer.)';
      label.textContent = res.label;
      item.append(el('button', { type: 'button', class: 'quiet small', onclick: () => speak(res.content) }, 'Read aloud'));
      history.push({ role: 'user', content: question }, { role: 'assistant', content: res.content });
    } catch (e) {
      text.textContent = e.name === 'AbortError' || e.code === 'EABORT' ? 'Stopped.' : e.code === 'ECONSENT' ? 'Not sent: you declined the host\'s consent prompt.' : 'No answer: ' + e.message;
      label.textContent = '';
    } finally {
      controller = null; stop.hidden = true; refresh();
      const t = book.total();
      let line = t.n ? `This panel: ${t.n} question${t.n === 1 ? '' : 's'}, ${formatCost({ usd: t.usd, estimated: t.estimated })}${t.unknown ? `, ${t.unknown} of unknown cost` : ''}. Kept in this tab only.` : '';
      if (usage) { try { const u = await usage(); if (u) line += (line ? ' ' : '') + u; } catch {} }
      total.textContent = line;
    }
  }

  // ---------- the agent's turn: every step as it happens, then the answer, its label and cost, Replay and Export ----------
  async function runAgent(question, { greeting = false } = {}) {
    showCopyNotice(false);
    agentInstance = agentInstance || agent.create();
    const steps = el('ol', { class: 'ask-steps small muted' });
    const text = el('p', { class: 'ask-text' }, '…');
    const label = el('p', { class: 'small muted ask-label' }, `Asking ${provider.label}, with tools…`);
    const item = el('li', { class: 'ask-agent-turn' }, el('p', { class: 'ask-q' }, greeting ? 'Hello (asked by the panel when you opened it)' : question), el('details', { class: 'ask-steps-box', open: true }, el('summary', {}, 'What it did'), steps), text, label);
    answers.append(item);
    const events = [];
    beginRequest(); if (!greeting) q.value = '';
    try {
      const r = await agentInstance.turn(question, { signal: controller.signal, onEvent: (e) => {
        events.push(e);
        if (e.type === 'question' || e.type === 'answer') return;
        steps.append(stepItem(e));
        if (e.type === 'proposal' && e.proposal) item.insertBefore(proposalBlock(e.proposal, e.args), label);
      } });
      text.textContent = r.answer || '(The model gave no answer.)';
      const models = [...new Set(events.filter((e) => e.type === 'model').map((e) => e.model).filter(Boolean))];
      const calls = events.filter((e) => e.type === 'model').length;
      const usd = events.filter((e) => e.type === 'model').reduce((a, e) => a + (typeof e.cost?.usd === 'number' ? e.cost.usd : 0), 0);
      const est = events.some((e) => e.type === 'model' && e.cost?.estimated !== false);
      const when = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
      const cost = { usd, estimated: est, source: provider.id };
      book.add({ at: new Date().toISOString(), provider: provider.id, model: models.join(', '), cost, agent: true });
      label.textContent = `Written by a model with tools: ${models.join(', ') || 'unknown model'} via ${provider.label}, ${when}, ${calls} model call${calls === 1 ? '' : 's'}, ${formatCost(cost)}`;
      item.append(el('div', { class: 'ask-buttons' },
        el('button', { type: 'button', class: 'quiet small', onclick: () => speak(r.answer) }, 'Read aloud'),
        el('button', { type: 'button', class: 'quiet small ask-replay-btn', onclick: () => replay(item) }, 'Replay'),
        el('button', { type: 'button', class: 'quiet small ask-export-btn', onclick: () => exportLog(item) }, 'Export the log')));
    } catch (e) {
      text.textContent = e.name === 'AbortError' || e.code === 'EABORT' ? 'Stopped.' : e.code === 'ECONSENT' ? 'Not sent: you declined the host\'s consent prompt.' : 'No answer: ' + e.message;
      label.textContent = '';
    } finally {
      controller = null; stop.hidden = true; refresh();
      const t = book.total();
      let line = t.n ? `This panel: ${t.n} question${t.n === 1 ? '' : 's'}, ${formatCost({ usd: t.usd, estimated: t.estimated })}${t.unknown ? `, ${t.unknown} of unknown cost` : ''}. Kept in this tab only.` : '';
      if (usage) { try { const u = await usage(); if (u) line += (line ? ' ' : '') + u; } catch {} }
      total.textContent = line;
    }
  }
  // One step, in words; a tool's step also holds the exact text that went back to the model, folded (show what is sent).
  function stepItem(e) {
    const li = el('li', {}, (agent.describe || ((x) => x.type))(e));
    if (e.type === 'tool' && typeof e.result === 'string') li.append(el('details', { class: 'ask-sent' }, el('summary', {}, 'What went to the model'), el('pre', { class: 'ask-context' }, e.result)));
    return li;
  }
  // Only task drafts with a copy signal promise a read-only action.
  // Other hosts keep their own confirmation behaviour.
  function proposalBlock(p, args) {
    const signal = p.kind === 'task' ? agent.taskCopySignal?.(p) : null;
    const number = signal ? ++draftNumber : 0;
    const preview = signal && agent.taskCopyPreview?.(p, args, number);
    const heading = el('p', { class: 'small' },
      el('strong', {}, signal ? `Draft ${number} · Not saved` : 'Proposed, not done: '));
    if (!preview) {
      if (signal) heading.append(el('span', { class: 'ask-draft-path' }, p.path || ''));
      else heading.append(p.path ? `a change to ${p.path}` : 'a change');
    }
    const box = el('div', { class: 'ask-proposal' }, heading,
      preview || el('pre', { class: 'ask-context' }, p.words || ''));
    // Disabling a focused button can drop focus onto the document. Move it
    // before awaiting the task result, so a late reply never takes focus back.
    const result = el('p', { class: 'small ask-result', tabindex: p.kind === 'task' ? '-1' : null });
    function taskResult(button, text) {
      result.textContent = text;
      if (p.kind === 'task' && doc.activeElement === button) result.focus();
    }
    // A check is read-only. Give each attempt its own identity so a late
    // reply cannot populate the card or clear a retry's pending state.
    function startCheck() {
      const controller = new AbortController();
      const meter = el('progress', { 'aria-label': `Listing folders for Draft ${number}` });
      const count = el('span', {}, 'Listing folders…');
      const stopCheck = el('button', { type: 'button', class: 'quiet ask-check-stop',
        'aria-label': `Stop checking · Draft ${number}`, onclick: () => {
          result.textContent = 'Check stopped. Nothing was saved. Show draft text to check again.';
          confirm.disabled = later.disabled = false;
          if (doc.activeElement === stopCheck) confirm.focus();
          pendingCopies.delete(result);
          controller.abort();
        } }, 'Stop checking');
      const line = el('div', { class: 'ask-check-progress small', 'aria-live': 'off' }, meter, count);
      box.append(line, stopCheck);
      const clear = () => {
        if (doc.activeElement === stopCheck && !panel.hidden) result.focus();
        line.remove();
        stopCheck.remove();
      };
      controller.signal.addEventListener('abort', clear, { once: true });
      return {
        abort: () => controller.abort(),
        options: {
          cancelled: controller.signal,
          // The host can return a whole tree or one folder per call. There
          // is no denominator until the listing finishes. Keep paths private.
          onFolder(listed) {
            if (controller.signal.aborted) return;
            count.textContent = listed === 1 ? '1 folder listed' : `${listed} folders listed`;
            meter.setAttribute('aria-label', `Draft ${number} · ${count.textContent}`);
          },
          progress(done, total) {
            if (controller.signal.aborted) return;
            if (!done) meter.setAttribute('aria-label', `Checking files for Draft ${number}`);
            meter.max = total;
            meter.value = done;
            count.textContent = `${done} of ${total} checked`;
            meter.setAttribute('aria-valuetext', count.textContent);
          },
        },
      };
    }
    const confirm = el('button', { type: 'button', class: 'small ask-confirm', onclick: async () => {
      const check = signal && agent.checkTaskCopy ? startCheck() : null;
      if (signal) pendingCopies.set(result, check);
      const dismissed = () => signal && pendingCopies.get(result) !== check;
      if (p.kind === 'task') taskResult(confirm, check
        ? 'Checking task files before showing the draft…' : 'Preparing task text…');
      confirm.disabled = true; later.disabled = true;
      try {
        const r = check ? await agent.checkTaskCopy(p, check.options) : await agent.onConfirm?.(p);
        if (dismissed()) return;
        // A delayed copy can push a later dismissal out of the drawer.
        // Only anchor a decision the reader still has in view.
        const active = doc.activeElement;
        const anchor = signal && r?.copy && active?.matches('.is-dismissed .ask-result') && panel.contains(active);
        const before = anchor && active.getBoundingClientRect();
        const drawer = anchor && panel.getBoundingClientRect();
        check?.abort();
        if (r?.done) result.textContent = r.message || 'Done: written to the vault.';
        else if (r?.message) result.textContent = r.message;
        else if (r?.copy && signal) {
          result.textContent = 'Task not saved. Check active and deleted tasks in crm/tasks and board/tasks before using this ID.';
          const copy = el('pre', { class: 'ask-context ask-copy', tabindex: '0', role: 'region',
            'aria-label': 'Task path and draft JSON' }, r.copy);
          if (signal) {
            const clean = value => llm.unsecret(value ?? '').replace(/\s+/gu, ' ').trim();
            const info = { number, title: compact(characters(clean(p.after?.title)), 42) || 'Task',
              step: clean(p.after?.next_step) };
            draftInfo.set(copy, info);
            copy.addEventListener('focus', () => watchDraftEnd(copy));
            const label = draftLabel(info, compact(characters(info.step), 48));
            copy.setAttribute('data-draft-label', label);
            copy.setAttribute('aria-label', 'Task path and draft JSON · ' + label);
          }
          box.append(copy);
          if (agent.taskCopyShown) {
            agent.taskCopyShown(p);
            result.id = 'ask-shown-' + number;
            result.classList.add('is-shown');
            result.replaceChildren(el('strong', {}, `Draft ${number} · Task not saved`),
              'This page skips this ID on refresh. It is not reserved. Ask the owner to check active and deleted tasks in crm/tasks and board/tasks before saving.');
            copy.setAttribute('aria-describedby', result.id);
          }
          if (doc.activeElement === result) result.scrollIntoView?.({ block: 'center' });
          else if (anchor && doc.activeElement === active && before.top >= drawer.top && before.bottom <= drawer.bottom) {
            const after = active.getBoundingClientRect();
            if (after.bottom > drawer.bottom || after.top < drawer.top) panel.scrollTop += after.top - before.top;
          }
        }
        else if (r?.copy) { result.textContent = 'Not written: this vault does not allow writes from the panel yet. Copy this and add it yourself:'; box.append(el('pre', { class: 'ask-context ask-copy' }, r.copy)); }
        else result.textContent = 'Not written.';
      } catch (e) {
        if (!dismissed()) result.textContent = 'Not written: ' + e.message;
      } finally {
        check?.abort();
        if (!dismissed()) pendingCopies.delete(result);
      }
    } }, signal ? 'Show draft text' : 'Confirm');
    let expire;
    const later = el('button', { type: 'button', class: 'quiet small', onclick: () => {
      if (signal) {
        // Dismissal is final for this read-only draft. A later refresh
        // must not turn it into an expired proposal with recovery actions.
        signal.removeEventListener('abort', expire);
        const hadFocus = box.contains(doc.activeElement);
        const title = compact(characters(llm.unsecret(p.after?.title ?? '').trim()), 42);
        result.replaceChildren(el('strong', {}, `Draft ${number} dismissed`), title, title ? ' · ' : '', 'Nothing was saved.');
        box.classList.add('is-dismissed');
        box.replaceChildren(result);
        if (hadFocus) result.focus();
        return;
      }
      taskResult(later, 'Left as it was.');
      confirm.disabled = true; later.disabled = true;
    } }, signal ? 'Dismiss' : 'Not now');
    if (signal) {
      confirm.setAttribute('aria-label', `Show draft text · Draft ${number}`);
      later.setAttribute('aria-label', `Dismiss · Draft ${number}`);
    }
    box.append(el('div', { class: 'ask-buttons' }, confirm, later), result);
    if (signal) {
      expire = () => {
        // Keep Escape working when a refresh removes the focused card or review list.
        // Leave focus alone if the reader has already moved elsewhere.
        const inCard = box.contains(doc.activeElement);
        const inReview = reviewCopy.contains(doc.activeElement) || (backToDrafts && doc.activeElement === backToDrafts);
        showCopyNotice(false);
        pendingCopies.get(result)?.abort();
        pendingCopies.delete(result);
        confirm.disabled = later.disabled = true;
        const recovery = agent.taskCopyRecovery?.(p);
        const shown = agent.taskCopyShown && box.querySelector('.ask-copy');
        const notice = el('p', { role: 'status', class: 'ask-earlier', tabindex: '-1' },
          `Earlier proposal · Draft ${number} expired. Nothing was saved. `,
          recovery ? recovery.reason + ' Refresh tasks before asking again.' :
          shown ? 'Text was shown. Check with the owner before sharing it again.' : 'Check the task list before asking again.');
        box.replaceChildren(notice);
        if (recovery) box.append(el('button', { type: 'button', class: 'ask-review-tasks',
          onclick: recovery.review }, 'Go to Refresh tasks'));
        if (!panel.hidden && (inCard || inReview)) (inReview ? q : notice).focus();
      };
      if (signal.aborted) expire();
      else signal.addEventListener('abort', expire, { once: true });
    }
    return box;
  }
  // Replay: the session's log again, one step per press, calling nothing.
  function replay(item) {
    const log = agentInstance ? agentInstance.log.slice() : [];
    let i = 0;
    const list = el('ol', { class: 'ask-steps small' });
    const next = el('button', { type: 'button', class: 'quiet small ask-replay-next' }, 'Next step');
    const box = el('div', { class: 'ask-replay' }, el('p', { class: 'small' }, `Replay of this session: ${log.length} steps. Nothing is sent.`), list, next);
    next.addEventListener('click', () => { if (i < log.length) list.append(stepItem(log[i++])); if (i >= log.length) { next.disabled = true; next.textContent = 'End of the log'; } });
    item.append(box);
  }
  // Export: the log as JSON (crm.agent-log/1), to copy into a board item or a bug report. Stays in the page.
  function exportLog(item) {
    const json = JSON.stringify(agentInstance.export(), null, 1);
    const pre = el('pre', { class: 'ask-context ask-export' }, json);
    item.append(el('details', { open: true }, el('summary', {}, 'The log, as JSON (crm.agent-log/1)'), pre));
    // The clipboard may refuse (no permission): the log is on screen either way, so a refusal is not an error.
    try { Promise.resolve(globalThis.navigator?.clipboard?.writeText(json)).catch(() => {}); } catch {}
  }

  checkProvider();
  return { refresh: () => { if (!panel.hidden) refresh(); }, open, close, book, get agent() { return agentInstance; } };
}
