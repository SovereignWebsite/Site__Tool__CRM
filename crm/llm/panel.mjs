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
  const answers = el('ol', { class: 'ask-answers', id: 'ask-answers', 'aria-live': 'polite', 'aria-label': 'Answers' }); // a screen reader hears each answer arrive (ux gen 3); a list keeps its own role (axe: role=log is not allowed on ol)
  const total = el('p', { class: 'small muted', id: 'ask-total' });
  const voicePick = el('select', { id: 'ask-voice', 'aria-label': 'Voice for reading aloud' });
  const voiceNote = el('p', { class: 'small muted', id: 'ask-voice-note' });
  const why = el('details', { class: 'small ask-why', hidden: true }, el('summary', {}, 'Why no model here?'), el('p', {}, noModelHint || 'This browser has no model built in.'));
  // D1c: Enter sends, Shift+Enter makes a new line (not while an input method is composing).
  // While a question runs, Ask is disabled; a disabled button that holds focus drops it to the page (Chromium 131), and then
  // the drawer hears no Escape (crm.security T2-1). So focus moves to the question box first.
  const busy = () => { if (doc.activeElement === go) q.focus(); go.disabled = true; stop.hidden = false; };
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

  panel.replaceChildren(
    el('div', { class: 'ask-head' }, el('h2', {}, 'Ask about this page'), el('button', { type: 'button', class: 'quiet small', onclick: close, 'aria-label': 'Close the Ask panel' }, 'Close')),
    status, download, why, who,
    gateLine, sent, el('details', { id: 'ask-details' }, el('summary', {}, 'Show what is sent'), shown),
    el('form', { class: 'ask-form', onsubmit: (e) => { e.preventDefault(); run(); } }, el('div', { class: 'ask-row' }, q, el('div', { class: 'ask-buttons' }, go, stop)), hello, agentWrap, ...srcs.map((s) => s.wrap)),
    answers, total,
    el('details', { class: 'ask-voice' }, el('summary', {}, 'Reading aloud'), voicePick, voiceNote),
  );

  // onOpen and onClose: the page's drawer slot (crm/site/drawers.mjs), when it has one; focus: back to the toggle (Escape).
  function close({ focus = false } = {}) { if (panel.hidden) return; panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); doc.body.classList.remove('ask-open'); onClose?.(); if (focus) toggle.focus(); }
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
    controller = new AbortController(); busy(); q.value = '';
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
    agentInstance = agentInstance || agent.create();
    const steps = el('ol', { class: 'ask-steps small muted' });
    const text = el('p', { class: 'ask-text' }, '…');
    const label = el('p', { class: 'small muted ask-label' }, `Asking ${provider.label}, with tools…`);
    const item = el('li', { class: 'ask-agent-turn' }, el('p', { class: 'ask-q' }, greeting ? 'Hello (asked by the panel when you opened it)' : question), el('details', { class: 'ask-steps-box', open: true }, el('summary', {}, 'What it did'), steps), text, label);
    answers.append(item);
    const events = [];
    controller = new AbortController(); busy(); if (!greeting) q.value = '';
    try {
      const r = await agentInstance.turn(question, { signal: controller.signal, onEvent: (e) => {
        events.push(e);
        if (e.type === 'question' || e.type === 'answer') return;
        steps.append(stepItem(e));
        if (e.type === 'proposal' && e.proposal) item.insertBefore(proposalBlock(e.proposal), label);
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
        el('button', { type: 'button', class: 'quiet small ask-replay-btn', 'aria-expanded': 'false', onclick: () => replay(item) }, 'Replay session'),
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
  // A task read can expire while Ask is closed. Offer one way back to the
  // affected evidence, even when several open replays show the same draft.
  const warning = el('strong', { id: 'ask-expiry-warning' }, 'Draft source expired.');
  const review = el('button', { type: 'button', class: 'quiet', id: 'ask-review-expiry' });
  const reminder = el('div', { class: 'ask-expiry small', hidden: true }, warning, review);
  panel.querySelector('.ask-form').before(reminder);
  let reviewNote = null;
  let advanceCount = 0;
  function clearDescription() {
    if (q.getAttribute('aria-describedby') === warning.id) q.removeAttribute('aria-describedby');
  }
  q.addEventListener('blur', clearDescription);
  function clearReview() {
    clearDescription();
    reminder.hidden = true;
    reviewNote = null;
  }
  function offerReview(key) {
    if (!panel.hidden) return;
    // Dev round 77: prefer navigation order over the order of answer cards.
    // Within each replay only the last revealed draft from this read qualifies.
    let latest = 0;
    for (const box of answers.querySelectorAll('.ask-replay')) {
      const order = Number(box.dataset.lastAdvance);
      if (!(order > latest)) continue;
      const notes = box.querySelectorAll(`.ask-task-step [data-task-read="${key}"]`);
      if (!notes.length) continue;
      reviewNote = notes[notes.length - 1];
      latest = order;
    }
    if (!latest) return;
    review.textContent = `Review step ${reviewNote.closest('li').value}`;
    reminder.hidden = false;
    // Describe the problem once on reentry. The adjacent button names the action.
    q.setAttribute('aria-describedby', warning.id);
  }
  review.addEventListener('click', () => {
    if (!reviewNote) return;
    const note = reviewNote;
    clearReview();
    note.tabIndex = -1;
    note.focus();
    note.scrollIntoView({ block: 'center' });
  });

  // A suggestion can appear in several replays. Watch each task read once, without
  // retaining closed replays or tying the source to a potentially reused task ID.
  const taskReads = new WeakMap();
  let readNumber = 0;
  function taskStep(e) {
    const heading = el('strong', {}, `Turn ${e.turn} · Task draft suggested`);
    const note = el('p', { class: 'small' }, 'Check the task list to verify a save.');
    const signal = agent.proposalSignal?.(e.proposal);
    function markExpired(line) {
      line.classList.add('ask-earlier');
      line.textContent = 'Source expired. Refresh tasks and check for a saved copy before asking again.';
    }
    if (signal?.aborted) markExpired(note);
    else if (signal) {
      if (!taskReads.has(signal)) {
        const key = String(++readNumber);
        taskReads.set(signal, key);
        signal.addEventListener('abort', () => {
          for (const line of answers.querySelectorAll(`[data-task-read="${key}"]`)) markExpired(line);
          offerReview(key);
        }, { once: true });
      }
      note.setAttribute('data-task-read', taskReads.get(signal));
    }
    // Match only earlier suggestions in this session. A shared path says nothing
    // about which read expired, which draft was reviewed or whether either was saved.
    const log = agentInstance.log;
    const index = log.indexOf(e);
    const { path, after } = e.proposal;
    const row = el('li', { class: 'ask-task-step' }, heading, ` by ${e.tool}${e.why ? ' · ' + e.why : ''}`);
    if (index >= 0) {
      const id = after?.id ? ` · Suggested ID ${after.id}` : '';
      row.append(el('p', { class: 'small' }, `Step ${index + 1}${id}`));
      const earlier = log.slice(0, index).findLastIndex(event =>
        path && event.type === 'proposal' && event.proposal?.kind === 'task' && event.proposal.path === path);
      if (earlier >= 0) {
        row.append(el('p', { class: 'small ask-reused-path' },
          el('strong', {}, `Step ${earlier + 1} suggested the same path. `),
          'Compare the drafts before saving.'));
      }
    }
    row.append(note);
    return row;
  }
  // One step, in words; a tool's step also holds the exact text that went back to the model, folded (show what is sent).
  function stepItem(e) {
    const li = e.type === 'proposal' && e.proposal?.kind === 'task'
      ? taskStep(e) : el('li', {}, (agent.describe || ((x) => x.type))(e));
    // The live list omits questions and answers. Keep its markers aligned with the full replay.
    const index = agentInstance.log.indexOf(e);
    if (index >= 0) li.value = index + 1;
    if (e.type === 'tool' && typeof e.result === 'string') li.append(el('details', { class: 'ask-sent' }, el('summary', {}, 'What went to the model'), el('pre', { class: 'ask-context' }, e.result)));
    return li;
  }
  // A proposal: what would change, in words, and Confirm or Not now. Nothing changes until Confirm, and Confirm only does what
  // the page's onConfirm allows (today: show the exact text to copy, until the vault grants a write).
  function proposalBlock(p) {
    const box = el('div', { class: 'ask-proposal' }, el('p', { class: 'small' }, el('strong', {}, 'Proposed, not done: '), p.path ? `a change to ${p.path}` : 'a change'), el('pre', { class: 'ask-context' }, p.words || ''));
    const signal = agent.proposalSignal?.(p);
    const taskDraft = signal && p.kind === 'task';
    const result = el('p', { class: 'small', tabindex: '-1' });
    // Escape is handled by the drawer. A disabled button that holds focus drops it to the page, so move focus to the result
    // line before disabling Confirm or Not now (every proposal, as T2-1 did for Ask), and never take it back when a delayed
    // answer arrives.
    function showResult(button, text) {
      result.textContent = text;
      if (doc.activeElement === button) result.focus();
    }
    const confirm = el('button', { type: 'button', class: 'small ask-confirm', onclick: async () => {
      showResult(confirm, taskDraft ? 'Preparing draft text…' : 'Working…');
      confirm.disabled = true; later.disabled = true;
      try {
        const r = agent.onConfirm ? await agent.onConfirm(p) : null;
        if (signal?.aborted) return;
        if (r?.done) result.textContent = r.message || 'Done: written to the vault.';
        else if (r?.message) result.textContent = r.message;
        else if (r?.copy && taskDraft) {
          result.textContent = 'Nothing was saved. This ID is not reserved. Ask the owner to check active and deleted tasks in a fresh copy before saving.';
          box.append(el('pre', { class: 'ask-context ask-copy', tabindex: '0', role: 'region',
            'aria-label': 'Task path and draft JSON' }, r.copy));
        }
        else if (r?.copy) { result.textContent = 'Not written: this vault does not allow writes from the panel yet. Copy this and add it yourself:'; box.append(el('pre', { class: 'ask-context ask-copy' }, r.copy)); }
        else result.textContent = 'Not written.';
      } catch (e) { result.textContent = 'Not written: ' + e.message; }
    } }, 'Confirm');
    const later = el('button', { type: 'button', class: 'quiet small', onclick: () => {
      showResult(later, taskDraft ? 'Draft dismissed. Nothing was saved.' : 'Left as it was.');
      confirm.disabled = true; later.disabled = true;
    } }, 'Not now');
    box.append(el('div', { class: 'ask-buttons' }, confirm, later), result);
    if (signal) {
      const expire = () => {
        // If focus was on the card's buttons, keep it in the card (crm.security T2-1): else it falls to the body and the
        // drawer no longer hears Escape.
        const hadFocus = box.contains(doc.activeElement);
        confirm.disabled = later.disabled = true;
        const line = el('p', { role: 'status', class: 'ask-earlier', tabindex: '-1' },
          'Earlier proposal · Nothing was written. Check the refreshed tasks and ask again for a new draft.');
        box.replaceChildren(line);
        if (hadFocus) line.focus();
      };
      if (signal.aborted) expire();
      else signal.addEventListener('abort', expire, { once: true });
    }
    return box;
  }
  // Replay: the session's log again, one step per press, calling nothing.
  function replay(item) {
    const trigger = item.querySelector('.ask-replay-btn');
    const open = item.querySelector('.ask-replay');
    if (open) {
      if (open.contains(reviewNote)) clearReview();
      open.remove();
      trigger.setAttribute('aria-expanded', 'false');
      trigger.focus();
      trigger.scrollIntoView({ block: 'nearest' });
      return;
    }
    // All answer buttons share one session. Freeze its steps at open, even if a turn is still running.
    const log = agentInstance?.log?.slice() ?? [];
    const questions = log.filter(event => event.type === 'question').length;
    let i = 0;
    const list = el('ol', { class: 'ask-steps small' });
    const progress = el('p', { class: 'small', role: 'status' }, log.length
      ? `${log.length} ${log.length === 1 ? 'step' : 'steps'} in this session.`
      : 'No steps recorded yet.');
    const next = el('button', { type: 'button', class: 'quiet small ask-replay-next' }, 'Next step');
    const closeReplay = el('button', { type: 'button', class: 'quiet small ask-replay-close', onclick: () => replay(item) }, 'Close replay');
    const drafts = log.flatMap((event, index) =>
      event.type === 'proposal' && event.proposal?.kind === 'task' ? [index] : []);
    const jump = drafts.length ? el('button', { type: 'button', class: 'quiet small ask-replay-draft' }, 'Next task draft') : null;
    const controls = el('div', { class: 'ask-buttons' }, next, jump, closeReplay);
    const box = el('div', { class: 'ask-replay' },
      log.length ? el('p', { class: 'small' },
        `This replay covers the whole session up to the moment you opened it (${questions} ${questions === 1 ? 'question' : 'questions'}). Replay sends nothing and makes no changes.`) : null,
      log.length ? list : null, progress, controls);
    next.disabled = log.length === 0;
    // Reveal intervening steps in order under their original numbers. Replay never runs a tool.
    function advance(target) {
      if (target == null || target < i || target >= log.length) return;
      while (i <= target) list.append(stepItem(log[i++]));
      box.dataset.lastAdvance = String(++advanceCount);
      const last = i === log.length;
      const draft = drafts.indexOf(target);
      const position = draft < 0 ? '' : ` · Task draft ${draft + 1} of ${drafts.length}`;
      progress.textContent = `Step ${i} of ${log.length}${position}` + (last ? ' · End of the log' : '');
      // Move focus before disabling the active button so Escape stays in the drawer.
      const active = doc.activeElement;
      if (last && (active === next || active === jump)) closeReplay.focus();
      if (jump && i > drafts.at(-1)) {
        if (!last && active === jump) next.focus();
        jump.disabled = true;
      }
      next.disabled = last;
      controls.scrollIntoView({ block: 'nearest' });
    }
    next.addEventListener('click', () => advance(i));
    jump?.addEventListener('click', () => advance(drafts.find(index => index >= i)));
    item.append(box);
    trigger.setAttribute('aria-expanded', 'true');
    (log.length ? next : closeReplay).focus();
    controls.scrollIntoView({ block: 'nearest' });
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
