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
export function mountAsk({ llm, provider, getView, noModelHint = '', usage = null, speech = globalThis.speechSynthesis, doc = globalThis.document }) {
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

  panel.replaceChildren(
    el('div', { class: 'ask-head' }, el('h2', {}, 'Ask about this page'), el('button', { type: 'button', class: 'quiet small', onclick: close, 'aria-label': 'Close the Ask panel' }, 'Close')),
    who, status, download,
    gateLine, sent, el('details', { id: 'ask-details' }, el('summary', {}, 'Show what is sent'), shown),
    el('form', { class: 'ask-form', onsubmit: (e) => { e.preventDefault(); run(); } }, q, el('div', { class: 'ask-buttons' }, go, stop)),
    answers, total,
    el('details', { class: 'ask-voice' }, el('summary', {}, 'Reading aloud'), voicePick, voiceNote),
  );

  function close() { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); doc.body.classList.remove('ask-open'); }
  function open() { panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); doc.body.classList.add('ask-open'); refresh(); q.focus(); }
  toggle.addEventListener('click', () => (panel.hidden ? open() : close()));

  async function checkProvider() {
    who.textContent = `Model: ${provider.label}. Who sees what you send: ${provider.sees}`;
    try { state = await provider.available(); } catch (e) { state = { ok: false, reason: e.message }; }
    download.hidden = !state.canDownload;
    go.disabled = !state.ok || blocked;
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
    const view = getView() || { title: 'nothing open', records: [] };
    const key = `${view.title}|${view.vault}|${view.view || ''}`;
    if (key !== viewKey) { viewKey = key; history = []; answers.replaceChildren(); }
    const c = buildContext(view);
    sent.textContent = c.records ? `What is sent with your first question on this page: ${c.records} record${c.records === 1 ? '' : 's'} (${kindsOf(view.records, c.records)}; ${c.chars.toLocaleString('en-GB')} characters)${c.truncated ? `, ${c.of - c.records} left out for size` : ''}, from ${view.vault || 'this vault'}. Secrets and keys are replaced with [hidden].`
      : 'This page has no records to ask about.';
    shown.textContent = c.text;
    const g = gateOf(view);
    blocked = !!g.refuse;
    gateLine.textContent = g.refuse || g.caution || '';
    gateLine.hidden = !gateLine.textContent;
    q.disabled = !c.records || blocked;
    go.disabled = !state?.ok || blocked;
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
    if (!question || !state?.ok || blocked) return;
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
      controller = null; go.disabled = !state?.ok || blocked; stop.hidden = true;
      const t = book.total();
      let line = t.n ? `This panel: ${t.n} question${t.n === 1 ? '' : 's'}, ${formatCost({ usd: t.usd, estimated: t.estimated })}${t.unknown ? `, ${t.unknown} of unknown cost` : ''}. Kept in this tab only.` : '';
      if (usage) { try { const u = await usage(); if (u) line += (line ? ' ' : '') + u; } catch {} }
      total.textContent = line;
    }
  }

  checkProvider();
  return { refresh: () => { if (!panel.hidden) refresh(); }, open, close, book };
}
