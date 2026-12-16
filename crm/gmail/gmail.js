// The Add to Gmail page (G0 Connect, G1 Add to Gmail) and the inbox, read only (I1, cl-2.crm.dev, 16 Dec 2026). Wiring only: the checks are in oauth.mjs, api.mjs and add.mjs.
// The Gmail token, the vault key and the write token live in this module's variables only: never in storage, never in
// the URL after the first line below runs. By cl-2.crm.gmail@dinis gen 2, 9 Dec 2026. Apache-2.0.
import { CONFIG } from './config.mjs';
import { authUrl, newState, keepState, takeState, keepWant, takeWant, parseFragment, tokenInfoProblems, accountProblems } from './oauth.mjs';
import { threadRow, messageView, addressOf, crmSearch } from './inbox.mjs';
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
let TOKEN = '', READ = '', NEXT = '', VAULT = null, V = null, PINNED = [];

function nowIso() { return new Date().toISOString().replace(/\.\d+Z$/, 'Z'); }

async function connect() {
  if (!CONFIG.client_id) return say('#g-status', 'Not set up yet: this page has no Google sign-in client. Nothing was sent to Google.', 'bad');
  const state = newState(crypto.getRandomValues(new Uint8Array(16)));
  keepState(sessionStorage, state); keepWant(sessionStorage, 'compose');
  const id = $('#d-id').value.trim(); if (id) sessionStorage.setItem(WANT, id);
  location.assign(authUrl(CONFIG, state, 'compose'));
}

// I1: the inbox, read only, its own token on its own press.
function connectRead() {
  if (!CONFIG.client_id) return say('#i-status', 'Not set up yet: this page has no Google sign-in client. Nothing was sent to Google.', 'bad');
  const state = newState(crypto.getRandomValues(new Uint8Array(16)));
  keepState(sessionStorage, state); keepWant(sessionStorage, 'inbox');
  location.assign(authUrl(CONFIG, state, 'inbox'));
}

async function arrive() {
  const want = takeWant(sessionStorage);
  const at = want === 'inbox' ? '#i-status' : '#g-status';
  const a = parseFragment(HASH, takeState(sessionStorage), want);
  if (a.none) return;
  if (a.error) return say(at, a.error, 'bad');
  say(at, 'Checking the token with Google…');
  const bad = tokenInfoProblems(await API.tokenInfo(fetch, a.token), CONFIG, want);
  if (!bad.length) { try { bad.push(...accountProblems(await API.profile(fetch, a.token), CONFIG)); } catch (e) { bad.push(e.message); } }
  if (bad.length) { await API.revoke(fetch, a.token).catch(() => {}); return say(at, 'Not used, and revoked: ' + bad.join('; '), 'bad'); }
  if (want === 'inbox') { READ = a.token; say('#i-status', 'Connected: read only, for this tab. Disconnect when you are done.', 'ok'); $('#i-connect').hidden = true; $('#i-disconnect').hidden = false; $('#i-box').hidden = false; return listInbox(); }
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

async function disconnectRead() {
  const t = READ; READ = ''; NEXT = '';
  $('#i-connect').hidden = false; $('#i-disconnect').hidden = true; $('#i-box').hidden = true;
  $('#i-list').replaceChildren(); $('#i-thread').replaceChildren();
  const r = t ? await API.revoke(fetch, t).catch(() => ({ ok: false })) : { ok: true };
  say('#i-status', r.ok ? 'Disconnected, and revoked at Google.' : 'Forgotten here; Google did not confirm the revoke: remove access at myaccount.google.com.', r.ok ? 'muted' : 'bad');
}

async function listInbox(more = false) {
  if (!READ) return;
  if (!more) { NEXT = ''; $('#i-list').replaceChildren(); $('#i-thread').replaceChildren(); }
  say('#i-status', 'Reading your inbox…');
  let page;
  try { page = await API.listThreads(fetch, READ, { q: $('#i-q').value.trim(), pageToken: more ? NEXT : '' }); }
  catch (e) { return say('#i-status', 'Not read: ' + e.message, 'bad'); }
  const ids = (page.threads || []).map((t) => t.id);
  const rows = await Promise.all(ids.map((id) => API.threadHeads(fetch, READ, id).then(threadRow, () => null)));
  for (const r of rows.filter(Boolean)) {
    const li = el('li', { class: r.unread ? 'unread' : '' });
    const b = el('button', { type: 'button', class: 'thread', 'data-id': r.id }, el('strong', {}, r.subject), el('span', { class: 'small muted' }, ` ${r.from} · ${r.date}${r.count > 1 ? ` · ${r.count} messages` : ''}`));
    b.addEventListener('click', () => openThread(r.id));
    li.append(b, el('p', { class: 'small muted snippet' }, r.snippet));
    $('#i-list').append(li);
  }
  NEXT = page.nextPageToken || '';
  $('#i-more').hidden = !NEXT;
  const n = $('#i-list').children.length;
  say('#i-status', `Connected: read only. ${n} conversation${n === 1 ? '' : 's'} shown${NEXT ? '; press Older for more' : ''}.`, 'ok');
}

async function openThread(id) {
  const out = $('#i-thread'); out.replaceChildren(el('p', { class: 'muted' }, 'Opening…'));
  let t; try { t = await API.getThread(fetch, READ, id); } catch (e) { return out.replaceChildren(el('p', { class: 'bad' }, 'Not opened: ' + e.message)); }
  const msgs = (t.messages || []).map(messageView);
  const art = el('article', { 'aria-labelledby': 'i-subject' });
  art.append(el('h3', { id: 'i-subject' }, msgs[0]?.subject || '(no subject)'));
  for (const m of msgs) {
    const sec = el('section', { class: 'message' });
    sec.append(el('p', { class: 'small' }, `From: ${m.from}`), el('p', { class: 'small muted' }, `To: ${m.to}${m.cc ? `; Cc: ${m.cc}` : ''} · ${m.date}`));
    if (m.hidden) sec.append(el('p', { class: 'bad' }, 'This message holds hidden or direction-changing characters: read it with care.'));
    if (m.fromHtml) sec.append(el('p', { class: 'small muted' }, 'Shown as text from the HTML version; pictures and links are not loaded.'));
    sec.append(el('pre', { class: 'mail' }, m.text));
    if (m.cut) sec.append(el('p', { class: 'small muted' }, 'Cut at 64 KB here; open it in Gmail for the rest.'));
    if (m.attachments.length) sec.append(el('p', { class: 'small muted' }, 'Attachments (not opened here): ' + m.attachments.map((a) => `${a.name} (${Math.ceil(a.size / 1024)} KB)`).join(', ')));
    const addr = addressOf(m.from);
    if (addr) sec.append(el('a', { href: crmSearch(CONFIG.crm, addr), target: '_blank', rel: 'noopener noreferrer' }, `Find ${addr} in the CRM`));
    art.append(sec);
  }
  art.append(el('p', {}, el('a', { href: API.openThreadInGmail(id), target: '_blank', rel: 'noopener noreferrer' }, 'Open in Gmail')));
  out.replaceChildren(art);
  art.querySelector('h3').setAttribute('tabindex', '-1'); art.querySelector('h3').focus();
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
  $('#i-connect').addEventListener('click', connectRead);
  $('#i-disconnect').addEventListener('click', disconnectRead);
  $('#i-search').addEventListener('click', () => listInbox());
  $('#i-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') listInbox(); });
  $('#i-more').addEventListener('click', () => listInbox(true));
  $('#g-disconnect').addEventListener('click', disconnect);
  $('#v-open').addEventListener('click', openIt);
  $('#d-check').addEventListener('click', check);
  addEventListener('pagehide', () => { TOKEN = ''; READ = ''; VAULT = null; V = null; });
  arrive();
}
