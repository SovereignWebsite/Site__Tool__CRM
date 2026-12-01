// The Ask panel on the CRM tool site: ask a model about the records on the page you are looking at, and have the
// answer read aloud. On this site the only provider is the model built into the browser (Chrome's Prompt API), which
// runs on this device: nothing leaves the browser and no key exists. OpenRouter runs in the CRM vault app, where the
// SG/Vault host holds the key (crm/notes/2026-12-01-llm-findings-and-design.md, option A, cl-1.conductor.crm, 1 Dec 2026).
// Answers are shown as text, never as markup. By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import { chromeLocal, ask, buildContext, ledger, formatCost, narrationText, localVoices } from './llm.mjs';

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v === false || v == null) continue; if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k);
  return n;
};

export function mountAsk({ getView, provider = chromeLocal(), speech = globalThis.speechSynthesis }) {
  const book = ledger();
  let history = [], viewKey = '', controller = null, state = null;
  const panel = document.getElementById('ask'), toggle = document.getElementById('ask-toggle');
  if (!panel || !toggle) return null;

  const status = el('p', { class: 'small', id: 'ask-status', role: 'status' });
  const who = el('p', { class: 'small ask-who' });
  const sent = el('p', { class: 'small muted', id: 'ask-sent' });
  const shown = el('pre', { class: 'ask-context', id: 'ask-context' });
  const q = el('textarea', { id: 'ask-q', rows: '3', placeholder: 'Ask about this page, for example: summarise this company, or what should I do next?', 'aria-label': 'Your question' });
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
    sent, el('details', {}, el('summary', {}, 'Show what is sent'), shown),
    el('form', { class: 'ask-form', onsubmit: (e) => { e.preventDefault(); run(); } }, q, el('div', { class: 'ask-buttons' }, go, stop)),
    answers, total,
    el('details', { class: 'ask-voice' }, el('summary', {}, 'Reading aloud'), voicePick, voiceNote),
  );

  function close() { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); document.body.classList.remove('ask-open'); }
  function open() { panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); document.body.classList.add('ask-open'); refresh(); q.focus(); }
  toggle.addEventListener('click', () => (panel.hidden ? open() : close()));

  async function checkProvider() {
    who.textContent = `Model: ${provider.label}. Who sees what you send: ${provider.sees}`;
    try { state = await provider.available(); } catch (e) { state = { ok: false, reason: e.message }; }
    download.hidden = !state.canDownload;
    go.disabled = !state.ok;
    status.className = 'small ' + (state.ok ? 'ok' : 'warn');
    status.textContent = state.ok ? 'Ready. Nothing is sent until you press Ask.'
      : `No model is available in this browser: ${state.reason} On this site, the only model is one built into the browser, on this device (Chrome's built-in model). Models through OpenRouter are in the CRM vault app, opened in SG/Vault.`;
  }

  async function downloadModel() {
    status.textContent = 'Downloading the browser\'s model. This can take some minutes, and happens once.';
    try { const LM = globalThis.LanguageModel; const s = await LM.create({ monitor(m) { m.addEventListener('downloadprogress', (e) => { status.textContent = `Downloading the browser's model: ${Math.round((e.loaded || 0) * 100)}%`; }); } }); s.destroy?.(); }
    catch (e) { status.textContent = 'The download did not finish: ' + e.message; }
    checkProvider();
  }

  function refresh() {
    const view = getView();
    const key = view.title + '|' + view.vault;
    if (key !== viewKey) { viewKey = key; history = []; answers.replaceChildren(); }
    const c = buildContext(view);
    sent.textContent = c.records ? `What is sent with a question: ${c.records} record${c.records === 1 ? '' : 's'} from this page (${c.chars.toLocaleString('en-GB')} characters)${c.truncated ? `, ${c.of - c.records} left out for size` : ''}, from ${view.vault}. Secrets and keys are replaced with [hidden].`
      : 'This page has no records to ask about. Open a company, the lead board, Today, Follow-ups or Contacts.';
    shown.textContent = c.text;
    q.disabled = !c.records;
    return { view, c };
  }

  function speak(text) {
    if (!speech) return;
    const v = localVoices(speech.getVoices(), '').find((x) => x.voiceURI === voicePick.value);
    if (!v) { voiceNote.textContent = 'No voice on this device is chosen, so nothing is read aloud.'; return; }
    speech.cancel();
    const u = new SpeechSynthesisUtterance(narrationText(text)); u.voice = v; u.lang = v.lang;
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
    if (!question || !state?.ok) return;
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
      text.textContent = e.name === 'AbortError' ? 'Stopped.' : 'No answer: ' + e.message;
      label.textContent = '';
    } finally {
      controller = null; go.disabled = !state?.ok; stop.hidden = true;
      const t = book.total();
      total.textContent = t.n ? `This session: ${t.n} question${t.n === 1 ? '' : 's'}, ${formatCost({ usd: t.usd, estimated: t.estimated })}${t.unknown ? `, ${t.unknown} of unknown cost` : ''}. Kept in this tab only.` : '';
    }
  }

  checkProvider();
  return { refresh: () => { if (!panel.hidden) refresh(); }, open, close, book };
}
