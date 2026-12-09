// The Add to Gmail page (G0 Connect, G1 Add to Gmail). Wiring only: the checks are in oauth.mjs, api.mjs and add.mjs.
// The Gmail token, the vault key and the write token live in this module's variables only: never in storage, never in
// the URL after the first line below runs. By cl-2.crm.gmail@dinis gen 2, 9 Dec 2026. Apache-2.0.
import { CONFIG } from './config.mjs';
import { authUrl, newState, keepState, takeState, parseFragment, tokenInfoProblems, accountProblems } from './oauth.mjs';
import * as API from './api.mjs';
import { pinnedKeys, addCheck, placedFile, unplacedFile, placedFor, readGmailVault as readVault } from './add.mjs';
import { openVault, readAll, writeFiles } from './vault.js';

// The fragment holds Google's answer: read it, then take it out of the address bar at once.
const HASH = location.hash;
if (HASH) history.replaceState(null, '', location.pathname + location.search);
// No framing: a meta policy cannot set frame-ancestors, so a framed page shows nothing (F-G1).
const FRAMED = window.top !== window.self;

const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.append(...kids); return e; };
const say = (sel, text, cls = 'muted') => { const e = $(sel); e.textContent = text; e.className = cls; };
const WANT = 'crm.gmail.draft';
let TOKEN = '', VAULT = null, V = null, PINNED = [];

function nowIso() { return new Date().toISOString().replace(/\.\d+Z$/, 'Z'); }

async function connect() {
  if (!CONFIG.client_id) return say('#g-status', 'Not set up yet: this page has no Google sign-in client. Nothing was sent to Google.', 'bad');
  const state = newState(crypto.getRandomValues(new Uint8Array(16)));
  keepState(sessionStorage, state);
  const id = $('#d-id').value.trim(); if (id) sessionStorage.setItem(WANT, id);
  location.assign(authUrl(CONFIG, state, 'compose'));
}

async function arrive() {
  const a = parseFragment(HASH, takeState(sessionStorage), 'compose');
  if (a.none) return;
  if (a.error) return say('#g-status', a.error, 'bad');
  say('#g-status', 'Checking the token with Google…');
  const bad = tokenInfoProblems(await API.tokenInfo(fetch, a.token), CONFIG, 'compose');
  if (!bad.length) { try { bad.push(...accountProblems(await API.profile(fetch, a.token), CONFIG)); } catch (e) { bad.push(e.message); } }
  if (bad.length) { await API.revoke(fetch, a.token).catch(() => {}); return say('#g-status', 'Not used, and revoked: ' + bad.join('; '), 'bad'); }
  TOKEN = a.token;
  say('#g-status', 'Connected: drafts only, for this tab. Disconnect when you are done.', 'ok');
  $('#g-connect').hidden = true; $('#g-disconnect').hidden = false;
}

async function disconnect() {
  const t = TOKEN; TOKEN = '';
  $('#g-connect').hidden = false; $('#g-disconnect').hidden = true;
  const r = t ? await API.revoke(fetch, t).catch(() => ({ ok: false })) : { ok: true };
  say('#g-status', r.ok ? 'Disconnected, and revoked at Google.' : 'Forgotten here; Google did not confirm the revoke: remove access at myaccount.google.com.', r.ok ? 'muted' : 'bad');
}

async function openIt() {
  const key = $('#v-key').value.trim(); $('#v-key').value = '';
  if (!key) return say('#v-status', 'Give the vault key first.', 'bad');
  say('#v-status', 'Reading your vault…');
  try { VAULT = await openVault(key); V = readVault(await readAll(VAULT)); PINNED = await pinnedKeys(V, CONFIG.approvers); }
  catch (e) { VAULT = null; V = null; return say('#v-status', 'Not opened: ' + e.message, 'bad'); }
  say('#v-status', `Open. ${V.outbox.length} Outbox drafts; ${PINNED.length} of ${CONFIG.approvers.length} pinned approvers' keys found.` + (CONFIG.approvers.length ? '' : ' No approver is pinned in this build yet, so no draft can be added.'), PINNED.length ? 'ok' : 'bad');
  drawPlaced();
}

function emailView(m) {
  return el('pre', {}, `To: ${m.to.join(', ')}\nSubject: ${m.subject}\n\n${m.text}`);
}

async function check() {
  const out = $('#d-out'); out.replaceChildren();
  if (!V) return out.append(el('p', { class: 'bad' }, 'Open your vault first.'));
  const c = await addCheck(V, $('#d-id').value.trim(), PINNED);
  if (c.message) out.append(el('p', {}, 'The exact email Gmail will hold:'), emailView(c.message));
  if (c.problems.length) return out.append(el('p', { class: 'bad' }, 'Not added: ' + c.problems.join('; ') + '.'));
  out.append(el('p', { class: 'ok' }, `Signed off by ${c.signer}; basis recorded; the Gmail tool's rules pass.`));
  const b = el('button', { type: 'button' }, 'Add to Gmail'); out.append(b);
  b.addEventListener('click', () => place(c, b));
}

async function place(c, b) {
  const out = $('#d-out');
  if (!TOKEN) return out.append(el('p', { class: 'bad' }, 'Connect Gmail first (step 1).'));
  b.disabled = true;
  let res; try { res = await API.createDraft(fetch, TOKEN, { raw: c.raw, threadId: c.message.threadId }); }
  catch (e) { b.disabled = false; return out.append(el('p', { class: 'bad' }, 'Not added: ' + e.message)); }
  out.append(el('p', { class: 'ok' }, 'In your Gmail drafts. '), el('a', { href: API.openInGmail(res.message.id), target: '_blank', rel: 'noopener noreferrer' }, 'Open in Gmail'));
  const f = await placedFile(c.row, res, { by: $('#v-me').value.trim() || 'unnamed', at: nowIso() });
  showThenWrite([f], 'Record where it went, in your vault:');
}

// The CRM's shown-then-written path: the files are shown as they will be written, then the person presses Write.
function showThenWrite(files, line) {
  const out = $('#d-out');
  out.append(el('p', {}, line));
  for (const f of files) out.append(el('pre', {}, `${f.path}\n${f.text == null ? '(removed)' : f.text}`));
  const w = el('button', { type: 'button' }, 'Write to my vault'); out.append(w);
  w.addEventListener('click', async () => {
    const token = $('#v-token').value.trim();
    if (!token) return out.append(el('p', { class: 'bad' }, 'Not written: give the write token (step 2).'));
    w.disabled = true;
    try { await writeFiles(VAULT, token, files.map(({ path, text }) => ({ path, text }))); V = readVault(await readAll(VAULT)); }
    catch (e) { w.disabled = false; return out.append(el('p', { class: 'bad' }, 'Not written: ' + e.message)); }
    out.append(el('p', { class: 'ok' }, 'Written.')); drawPlaced();
  });
}

function drawPlaced() {
  const out = $('#p-out'); out.replaceChildren();
  const rows = placedFor(V);
  if (!rows.length) return out.append(el('p', { class: 'muted' }, 'None yet.'));
  const ul = el('ul'); out.append(ul);
  for (const p of rows) {
    const li = el('li', {}, `${p.draft_id}, ${p.at}, by ${p.by} `);
    li.append(el('a', { href: API.openInGmail(p.ref.gmail_message_id), target: '_blank', rel: 'noopener noreferrer' }, 'Open in Gmail'), ' ');
    const rm = el('button', { type: 'button' }, 'Remove from Gmail'); li.append(rm);
    rm.addEventListener('click', async () => {
      if (!TOKEN) return li.append(el('span', { class: 'bad' }, ' Connect Gmail first.'));
      if (!confirm(`Remove draft ${p.draft_id} from your Gmail drafts?`)) return;
      try { await API.deleteDraft(fetch, TOKEN, p.ref.gmail_draft_id); } catch (e) { return li.append(el('span', { class: 'bad' }, ' ' + e.message)); }
      $('#d-out').replaceChildren(); showThenWrite([unplacedFile(p.draft_id)], 'Removed from Gmail. Take the record out of your vault:');
    });
    ul.append(li);
  }
}

if (!FRAMED) {
  $('#page').hidden = false;
  const want = new URLSearchParams(location.search).get('draft') || sessionStorage.getItem(WANT) || '';
  sessionStorage.removeItem(WANT);
  if (/^[A-Za-z0-9._-]{1,80}$/.test(want)) $('#d-id').value = want;
  $('#g-connect').addEventListener('click', connect);
  $('#g-disconnect').addEventListener('click', disconnect);
  $('#v-open').addEventListener('click', openIt);
  $('#d-check').addEventListener('click', check);
  addEventListener('pagehide', () => { TOKEN = ''; VAULT = null; V = null; });
  arrive();
}
