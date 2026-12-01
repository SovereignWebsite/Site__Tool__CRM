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
export function mountAsk({ llm, provider, getView, noModelHint = '', usage = null, sources = [], getTeam = null, speech = globalThis.speechSynthesis, doc = globalThis.document }) {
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
  const q = el('textarea', { id: 'ask-q', rows: '3', placeholder: 'Ask about this page, for example: summarise this, or what should I do next?', 'aria-label': 'Your question' });
  const go = el('button', { type: 'submit', id: 'ask-go' }, 'Ask');
  const stop = el('button', { type: 'button', class: 'quiet', id: 'ask-stop', hidden: true, onclick: () => controller?.abort() }, 'Stop');
  const answers = el('ol', { class: 'ask-answers', id: 'ask-answers' });
  const total = el('p', { class: 'small muted', id: 'ask-total' });
  const voicePick = el('select', { id: 'ask-voice', 'aria-label': 'Voice for reading aloud' });
  const voiceNote = el('p', { class: 'small muted', id: 'ask-voice-note' });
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
  const canSearch = () => !state?.ok && ticked().length > 0;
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
    for (const s of loaded()) { if (s.touched) continue; const on = s.def.words.test(q.value); if (on !== s.box.checked) { s.box.checked = on; changed = true; } }
    if (changed) refresh();
  });

  panel.replaceChildren(
    el('div', { class: 'ask-head' }, el('h2', {}, 'Ask about this page'), el('button', { type: 'button', class: 'quiet small', onclick: close, 'aria-label': 'Close the Ask panel' }, 'Close')),
    who, status, download,
    gateLine, sent, el('details', { id: 'ask-details' }, el('summary', {}, 'Show what is sent'), shown),
    el('form', { class: 'ask-form', onsubmit: (e) => { e.preventDefault(); run(); } }, q, ...srcs.map((s) => s.wrap), el('div', { class: 'ask-buttons' }, go, stop)),
    answers, total,
    el('details', { class: 'ask-voice' }, el('summary', {}, 'Reading aloud'), voicePick, voiceNote),
  );

  function close() { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); doc.body.classList.remove('ask-open'); }
  function open() { panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); doc.body.classList.add('ask-open'); refresh(); q.focus(); loadSources(); }
  toggle.addEventListener('click', () => (panel.hidden ? open() : close()));

  async function checkProvider() {
    who.textContent = `Model: ${provider.label}. Who sees what you send: ${provider.sees}`;
    try { state = await provider.available(); } catch (e) { state = { ok: false, reason: e.message }; }
    download.hidden = !state.canDownload;
    refresh();
    status.className = 'small ' + (state.ok ? 'ok' : 'warn');
    status.textContent = state.ok ? 'Ready. Nothing is sent until you press Ask.' : `No model is available here: ${state.reason}${noModelHint ? ' ' + noModelHint : ''}`;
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
    if (key !== viewKey) { viewKey = key; history = []; answers.replaceChildren(); }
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

  async function run() {
    const question = q.value.trim();
    if (!question || blocked) return;
    if (canSearch()) {
      // No model: a plain search of the ticked data, labelled as such. Nothing is sent anywhere.
      const on = ticked();
      const parts = on.map((s) => { const t = llm.dataSearchText(s.def, llm.searchData(s.def, s.data, question)); return on.length > 1 ? `${s.def.title}:\n${t}` : t; });
      answers.append(el('li', { class: 'ask-search' }, el('p', { class: 'ask-q' }, question), el('p', { class: 'ask-text' }, parts.join('\n\n')), el('p', { class: 'small muted ask-label' }, llm.searchLabel(on.map((s) => s.def)))));
      q.value = '';
      return;
    }
    if (!state?.ok) return;
    const { view } = refresh();
    const text = el('p', { class: 'ask-text' }, '…');
    const label = el('p', { class: 'small muted ask-label' }, `Asking ${provider.label}…`);
    const item = el('li', {}, el('p', { class: 'ask-q' }, question), text, label);
    answers.append(item);
    controller = new AbortController(); go.disabled = true; stop.hidden = false; q.value = '';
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

  checkProvider();
  return { refresh: () => { if (!panel.hidden) refresh(); }, open, close, book };
}
