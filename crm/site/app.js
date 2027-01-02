// The CRM tool site's page: lead board, company, follow-ups and contacts, over a vault read in the
// browser. Demo mode (the default, always one press away) loads the synthetic twin bundle
// (demo/twin.json). "Open with a vault key" reads a CRM vault, and the mail twin it points at, with the
// person's own keys, in this browser only (vault.js); remembered keys are sealed to this browser's
// own key with the Email Cell's pki.js keep/recall, unedited.
// By crm.dev.a@AgentiCCells.dinis, 2026-11-23. Apache-2.0.
import { nextForYou, challengedDecisions, decisionFor, answerFiles, decisionGraph, decisionQueue, decisionDueAt, sectionsFor, crmWarnings, dashboard, filterBoard, BOARD_FILTERS, peopleByType, hotList, onboardingFile, ONBOARDING_STAGES, WAITS, newCaseId } from './crm.mjs';
import { personalVaultFiles, readPersonal, checkPersonal, browserFile, browserActive, keychainFile, rotatePersonalFiles, movedFiles } from './crm.mjs';
import { readVault, checkCrm, leadBoard, followUps, company, contacts, unlinkedThreads, linkFile, companyFiles, personFile, newVaultFiles, newId, KINDS, actionFile, leadEditFile, timeline, ACTION_KINDS, importFiles, IMPORT_COLUMNS, theDay, FOLLOW_UP_DAYS, keyRecord, keyFile, personKey, nudgeWarning, outbox, outboxDraftFile, approvalFile, gmailMeta, sentOnDay, emailBasis, basisFile, draftBasisProblems, BASIS_MAX, DAY } from './crm.mjs';
import { messageOf, problems as gmailProblems, MAX_PER_DAY } from './gmail-send.js'; // the Gmail tool's sending rules, unedited (crm/vendor/gmail-send/)
import { keyKind, openVault, readAll, readWithCopy, merge, whyNotWritable, writeFiles, readBack, freshen, createCrmVault } from './vault.js';
import * as STALE from './stale.mjs'; // no silent overwrite: the vault is checked before each write (R17 S4)
import * as WR from './writeresult.mjs'; // whether a write went through, said where it was pressed (Dinis, 8 Dec)
import { identity, existingIdentity, keep, recall, forget, kept } from './pki.js';
import * as LLMQ from './llm.mjs'; // F8-2: fenceNotes, quoting notes for Ask and the agent
import { isAgentName as isAgentName_ } from './crm.mjs'; // L3: who counts as an agent, the page's rule
import * as PM from './person-more.mjs'; // F8: notes and research on a person, and who they are connected to
import { taskFile as taskFile_ } from './crm.mjs';
import * as TE from './task-evidence.mjs'; // F17a: a task's screenshots, notes and mail
import { taskPath as taskPath_ } from './crm.mjs';
import * as AD from './admin-view.mjs'; // F1(a): the Admin page, the vault mappings
import { allDebriefs as allDebriefs_, debriefDays as debriefDays_ } from './debriefs.mjs';
import * as VP from './vault-view.mjs'; // F15: the Vault page
import * as KB from './tasks-board.mjs'; // F16: the Tasks board
import * as CACHE from './vault-cache.mjs'; // C1: this browser's sealed copy of a remembered vault, so a reload does not read it all again
import * as ME from './me.js';
import * as OBS from './observe.js'; // the observability lane (crm.event/1): on in demo, off for real users (see observe.js)
import { isZip, unzip, safeName, MAX_FILE } from './unzip.mjs';
import { mountAsk } from './ask.js';
import * as DR from './drawers.mjs'; // Ask and Feedback: one right-hand drawer at a time, pushing the page aside (Dinis, 8 Dec 23:51 UTC)
import { pageView, viewMarkdown, VIEW_PAGES, uxFor, UX_DESIGNS, UX_THEMES } from './crm.mjs';
import { boardMigration, boardLayout, TASK_STAGES, joinCode, newTaskFiles, editTaskFiles, editInitiativeFiles, editCommentFiles, deleteRecordFiles, restoreRecordFiles, claimCommentFiles, goneRecord } from './crm.mjs';
import * as AB from './about-page.mjs'; // P2a: About this page, and Admin's Pages, from /data/pages.json
import * as PF from './page-feedback.mjs'; // P2b: the feedback box in About this page (crm.security 47423cf)
import { FEEDBACK_VAULT_ID } from './feedback-vault.mjs'; // P2b Q1: the one vault it writes to, a constant here
import * as RO from './reach-out.mjs'; // F9: one reach-out decision per lead, on the Lead board and Today
import * as BI from './board-items.mjs'; // board items read the same under both layouts (board/1)
import * as FV from './firstvisit.mjs'; // the first visit: profile, menu, welcome, Next for you (org-task0064)
import * as FB_ from './feedback.mjs'; // Feedback with pasted screenshots (org-task0089)
import * as FBD from './feedback-drawer.js'; // Feedback in the drawer slot, its form and sending (shared with Admin pages, patch Z)
import * as OWNER from './owner-here.mjs'; // crm.owner-here: Ask and Feedback shown on Admin pages to the owner (hides, never protects)
import * as AV from './agentview.mjs'; // the one queue, and each page's agent view in the order an agent reads it (org-task0079)
import * as JN from './join.mjs'; // the self-serve join on You: Send my key, Show it is you, Waiting, Ready (org-task0063)
import * as DV from './devices.mjs'; // Your devices on You: add your iPhone's key from its picture (org-task0066)
import * as CV_ from './create.mjs';
import * as NT from './notify.mjs';
import * as TK from './token.mjs'; // the access token: asked once, then kept sealed to this browser (Dinis, 8 Dec)
import { setHTML, addHTML } from './tt.mjs'; // every HTML write goes through one Trusted Types policy (R2-1)
import * as CRUD from './crud.mjs'; // create, edit, delete (a tombstone) and restore on task and initiative pages (slice 2)
import qrcode from './vendor/qrcode-generator/2.0.4/qrcode.mjs'; // a shared vault's picture at level L when M is too small (create.mjs) // make a vault, then share it: #/create (org-task0081)
import './debriefs.mjs'; // qa Q38: loaded here by name, before any readVault call, so v.day_text is there (it registers its reader on load)
import * as ADD from './debrief-add.mjs'; // R39-0c: Add a detail, signed, one new file (crm.security A1 to A6, C1 to C6)
let ADD_KEEP = { ref: '', text: '' }, ASK_KEEP = { ref: '', text: '' }; // the detail or question being made, in this tab's memory only (A5, D5)
import * as DBV from './debriefs-view.mjs'; // R39-1: the mini debriefs, read only (never given to Ask)
import * as PD from './person.mjs'; import * as PV from './person-view.mjs'; import * as PP from './person-photos.mjs'; // F5: one person's page, everything captured, read only; P2 its pictures, on opening it only
import * as SV from './search-view.mjs'; import * as HV from './home-view.mjs'; // S2: #/home, the whole vault at a glance // S1: the header search, live, and #/search
let BQ_LIVE = null, BQ_TIMER = null; // F13 (Dinis 15 Dec 2026: the Lead board's search "needs to be in real time"): the caret to put back after the board redraws
let PICTURE_URLS = []; // blob: URLs of the person page's pictures, revoked on every route (P2)
import * as EV from './events.mjs'; import * as EVV from './events-view.mjs'; // R38: events, the batch view and one person's Communication block, read only
const safeDecode = (s) => { try { return decodeURIComponent(s || ''); } catch { return ''; } }; // a malformed escape reads as no id (security R38-a)
import * as FU from './followup.mjs'; // the lead follow-up screens: comments, initiatives, taking a task, Tagged you (org-task0025)

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const day = (iso) => (iso ? iso.slice(0, 10) : '–');
let V = null, NOW = 0, MODE = 'demo', OPENED = null, SYNTHETIC = true, VAULT_NAME = 'Demo';
// The open CRM vault (never the twin), its manifest, and the access token for writing: memory only.
let VAULT_ROLE = '', VAULT_ID = null, OWNS = null; // OWNS: ME.ownsVault for the open vault ('owner', 'root', 'created' or null) // the open vault's role in this browser's list and its id (org-task0064)
let TOKEN_WHERE = 'browser'; // where the held TOKEN lives: 'browser' (sealed, saved) or 'tab' (typed here, not sealed); R2-2
let STALE_NOTE = ''; // said once after a write was stopped because the vault had changed (R17 S4)
let TOKEN_NOTE = ''; // said once after a typed token is kept (token.mjs)
let WRITE_RESULT = null; // { ok, text, page }: the last write's line, shown on its page until the next action (writeresult.mjs)
let CRMV = null, CRM_MANIFEST = null, TOKEN = '', PENDING = null, FILES = {}, NEWKEY = null, JUST_ADDED = null;
// The access token comes with the hand-over (Dinis Cruz, about 16:57 UTC 1 Dec 2026, via cl-1.crm.onboarding: the token
// "you should had received already from the other QR code, so this is a bug"; org-dec00045/46): the sealed hand-over
// carries it (crm/tools/seal-for.mjs --token-file, as a pki.sgit.ai grant), ME.receive keeps it sealed to this browser, and
// no page asks a person for a token. OFF until Dinis says yes; on for one browser, for testing, with localStorage
// crm.flag.token-from-handover = '1'. When he says yes, set it to true and drop the old fields.
const TOKEN_FROM_HANDOVER = (() => { try { return localStorage.getItem('crm.flag.token-from-handover') === '1'; } catch { return false; } })();
const NO_TOKEN = 'This browser has no access token yet. Only a QR picture from a keeper brings one: ask your keeper. A vault a person shared with you needs none to read, and cannot be changed without one.';
let PICKUP_TIMER = 0; // the 30 s check for a hand-over at for/<fp>/ while You is open
let PV_NEW = null; // the personal vault just made: { id, key }, shown once on You, then dropped
let PV_ROT = null, PV_NOTE = ''; // a rotation just done (new id, recovery key, codes, exposed), shown once; a note for the section
const nowIso = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const canEdit = () => MODE === 'demo' || !whyNotWritable(CRMV, CRM_MANIFEST);
// Who is using this browser, for "by" on what they log: kept in this browser only (a convenience, not a record).
const NAME_KEY = 'crm.name';
const myName = () => { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } };
const setMyName = (n) => { try { localStorage.setItem(NAME_KEY, n); } catch {} };
// The demo seen as a member is always the demo member, whatever name this browser keeps (sherpa walk 16).
const me = () => (demoMemberOn() ? DEMO_MEMBER : (MODE === 'vault' && OWNS && String(CRM_MANIFEST?.owner || '').trim()) || myName() || (MODE === 'demo' ? 'Owner A' : CRM_MANIFEST?.owner || ''));
const today = () => new Date(MODE === 'demo' ? NOW : Date.now()).toISOString().slice(0, 10);
const idOf = (key) => (String(key).trim().match(/:([a-z0-9]{4,32})$/) || [])[1] || '?';
// The Email Cell's send screen, where a draft is reviewed and sent. In demo mode it opens the same
// synthetic contact (person id) in its own demo. Parameters agreed with mail.dev.a@AgentiCCells.dinis:
// ?demo&contact=<person-id>. The send screen is not live yet, so the link may be dead until it lands.
// "Review and send" opens the draft here, read only (cl-1.crm.qa, QA-004: the Email Cell's send.html never existed, so every
// demo draft led to a 404). Sending stays with the Email Cell's own page and its checks, through the Outbox sign-off.
// Synthetic data (the demo, or a vault marked synthetic) only ever links to the send screen's demo.
const sendLink = (person) => `#/draft/${encodeURIComponent(person)}`;
// The Gmail tool (SovereignWebsite/Site__Tool__Google__Gmail): where an email signed off in the Outbox is sent from.
const GMAIL_TOOL = 'https://gmail.google.tool.sovereignweb.site/';

function askName() {
  const n = prompt('Your name, as the team knows you (it goes on what you log):', myName());
  if (n != null && n.trim()) { setMyName(n.trim()); showName(); }
}
function showName() { const b = $('#me'); if (b) b.textContent = demoMemberOn() ? `You: ${DEMO_MEMBER} (demo)` : myName() ? `You: ${myName()}` : 'Set your name'; }

function setMode(mode, label, synthetic) {
  MODE = mode; OBS.setMode(mode);
  SYNTHETIC = mode === 'demo' || !!synthetic;
  $('#mode').textContent = 'Vault: ' + (mode === 'demo' ? 'Demo' : VAULT_NAME) + ' ▾';
  $('#mode').title = label + ' (press to switch vault)';
  $('#mode').className = 'mode' + (mode === 'vault' ? ' mode-vault' : '');
  // The yellow band is for the demo only; an open vault gets one quiet line in the footer (org-task0064, crm-ux-033).
  $('#banner').hidden = mode !== 'demo';
  // PR #3 item 1 (the ChatGPT team's design review): the demo's clock is fixed (the twin's generated_at, loadDemo), so say
  // which day it is; every "overdue" and "5 days ago" here counts from it.
  const clock = mode === 'demo' && NOW ? new Date(NOW).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
  $('#banner').textContent = mode === 'demo' ? `Synthetic demo: every company, person and email here is made up, at reserved example domains.${clock ? ` Demo clock: ${clock}; dates here count from it.` : ''}` : '';
  const line = $('#foot-vault');
  if (line) line.textContent = mode === 'demo' ? '' : synthetic ? 'Read in this browser only. Its manifest says it is synthetic.' : 'Read in this browser only.';
}

async function loadDemo() {
  const b = await (await fetch('demo/twin.json')).json();
  if (!b.synthetic) throw new Error('the demo bundle is not marked synthetic');
  FILES = { ...b.files };
  V = readVault(FILES);
  // The demo's clock is the twin's, so "5 days" means the same on every visit.
  NOW = Date.parse(V.manifest.generated_at);
  OPENED = null; VAULT_ROLE = ''; VAULT_ID = null; OWNS = null; CRMV = null; CRM_MANIFEST = null; TOKEN = ''; PENDING = null; VAULT_NAME = 'Demo';
  DM_APPLIED = false;
  setMode('demo', 'Demo mode');
}

// Open the person's vaults with their keys. The keys live only in this call's memory, and are kept
// only if `remember` is set, sealed to this browser's own key.
async function loadVault(crmKey, twinKey, remember, status, token = '', where = null, { fresh = false } = {}) { // where: 'browser' when the caller passes the saved token (R2-2 line)
  status('Opening the CRM vault…');
  // C1: a vault this browser remembers (ticked now, kept as the open page's vault, or one of You's vaults) is read through its
  // sealed copy, after the same unlock that gives its key (crm.security C1 rule 1); any other in full. fresh: a full read.
  if (remember) await identity('crm tool page, ' + location.host); // the keys are sealed to it below; made first so the copy is bound to it
  const store = CACHE.isOff(globalThis.localStorage) ? null : copyStore(), idTag = store ? await identityTag() : null;
  const keepCrm = !!idTag && (remember || await rememberedHere('vault:crm', crmKey));
  const crmTags = { keyTag: await CACHE.tagOf(crmKey), idTag };
  LAST_OPEN = { crmKey, twinKey, token, where }; // for "Read again from the vault": the keys are in this page's memory already (the open vault holds them)
  const crmVault = await openVault(crmKey);
  const crmRead = await readWithCopy(crmVault, idOf(crmKey), { store: keepCrm ? store : null, fresh, tags: crmTags, onProgress: (n) => status(`Reading the CRM vault: ${n} files…`) });
  crmRead.tags = crmTags;
  const crmFiles = crmRead.files;
  let twinFiles = null, twinRead = null;
  if (twinKey) {
    status('Opening the mail twin…');
    const keepTwin = !!idTag && (remember || await rememberedHere('vault:twin', twinKey));
    const twinTags = { keyTag: await CACHE.tagOf(twinKey), idTag };
    twinRead = await readWithCopy(await openVault(twinKey), idOf(twinKey), { store: keepTwin ? store : null, fresh, tags: twinTags, onProgress: (n) => status(`Reading the mail twin: ${n} files…`) });
    twinRead.keep = keepTwin; twinRead.tags = twinTags; twinFiles = twinRead.files;
  }
  const m = merge(crmFiles, twinFiles);
  const want = m.crmManifest?.twin?.vault;
  if (want && !twinKey) throw new Error(`this CRM vault points at mail twin ${want}: add that vault's key too`);
  if (want && twinKey && idOf(twinKey) !== want) throw new Error(`this CRM vault points at mail twin ${want}, but the second key opens ${idOf(twinKey)}`);
  const v = readVault(m.files, { vault_id: idOf(crmKey) });
  const errors = checkCrm(v);
  if (errors.length) throw new Error('the CRM records do not check out: ' + errors.slice(0, 5).join('; '));
  if (remember) {
    status('Keeping the keys, sealed to this browser…');
    const id = await identity('crm tool page, ' + location.host);
    await keep(id, 'vault:crm', crmKey);
    if (twinKey) await keep(id, 'vault:twin', twinKey); else await forget('vault:twin');
    if (token) await keep(id, 'token:sg-send', token); else await forget('token:sg-send');
  }
  // A vault marked confidential asks for the passkey every time (org-task0035); others were unlocked once for the session.
  if (m.crmManifest?.confidential === true) await ME.unlock({ step: true });
  keepCopies(m.crmManifest, [[idOf(crmKey), crmRead, keepCrm], ...(twinRead ? [[idOf(twinKey), twinRead, twinRead.keep]] : [])], store); // not awaited
  const hows = [crmRead, twinRead].filter(Boolean).map((r) => r.how); // any full read: no line; else a copy, with or without changes
  READ_LINE = hows.includes('full') ? '' : CACHE.readLine(hows.includes('changes') ? 'changes' : 'copy', new Date());
  COPY_KEPT = !!store && (keepCrm || !!twinRead?.keep) && !CACHE.whyNoCopy({ remembered: true, manifest: m.crmManifest });
  // No token given: the one kept sealed to this browser, if any, so a write does not ask again (token.mjs).
  TOKEN_WHERE = where || (token && !remember ? 'tab' : 'browser'); // typed now and not kept: this tab only (R2-2's line says which; J-1)
  if (!token) token = await ME.savedToken().catch(() => '');
  CRMV = crmVault; CRM_MANIFEST = m.crmManifest; TOKEN = token || ''; PENDING = null;
  const synthetic = !!(v.manifest?.synthetic || m.crmManifest?.synthetic);
  FILES = m.files;
  V = v;
  NOW = synthetic && v.manifest?.generated_at ? Date.parse(v.manifest.generated_at) : Date.now();
  OPENED = idOf(crmKey) + (twinKey ? ' + ' + idOf(twinKey) : '');
  VAULT_NAME = m.crmManifest?.name || idOf(crmKey); VAULT_ID = idOf(crmKey); VAULT_ROLE = '';
  OWNS = await ME.ownsVault(m.crmManifest, VAULT_ID).catch(() => null); // who reads as the owner (vault-app's rule)
  if (!synthetic) rememberKeys(v, VAULT_NAME); // not awaited: the vault opens at once
  setMode('vault', 'Your vault' + (synthetic ? ' (synthetic)' : ''), synthetic);
  drawCopyLine(); // C1: never a silent copy
  OBS.record('vault-opened', { page: 'today' }); // off for real users until Dinis answers org-dec00044 (observe.js)
}
// C1: the copies (vault-cache.mjs). Kept only for a remembered vault, never a confidential one; the demo never comes here.
let READ_LINE = '', COPY_KEPT = false, LAST_OPEN = null;
const copyStore = () => { try { return typeof indexedDB === 'undefined' ? null : CACHE.idbStore(); } catch { return null; } };
async function identityTag() { try { const id = await existingIdentity(); return id ? await CACHE.tagOf(id.bundle.signing_fingerprint) : null; } catch { return null; } }
// Remembered: the open page's kept vault, or one of You's vaults, holding this very key. Both go through the unlock first.
async function rememberedHere(name, key) {
  try {
    const id = await existingIdentity(); if (!id) return false;
    await ME.unlock();
    if ((await recall(id, name)) === key) return true;
    return name === 'vault:crm' && (await ME.vaultKey(idOf(key)).catch(() => null)) === key;
  } catch { return false; }
}
// The footer's line for an open vault: how it was read, how the copy is protected, and the two actions (conductor 00:11 UTC
// 16 Dec: a way to force a full read; crm.security C1 rule 4: a switch to keep no copy).
function drawCopyLine() {
  const foot = $('#foot-vault'); if (!foot || MODE !== 'vault') return;
  const parts = [READ_LINE, COPY_KEPT ? CACHE.PROFILE_LINE : ''].filter(Boolean);
  if (!parts.length && !COPY_KEPT) return;
  const extra = document.createElement('span'); extra.className = 'copy-line';
  extra.append(' ' + parts.join(' ') + ' ');
  const btn = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'linkish small'; b.textContent = text; b.addEventListener('click', fn); extra.append(b, ' '); };
  if (LAST_OPEN) btn('copy-reread', 'Read again from the vault', () => rereadVault());
  if (COPY_KEPT) btn('copy-off', 'Do not keep a copy on this browser', async () => { CACHE.setOff(globalThis.localStorage, true); const s = copyStore(); if (s) await CACHE.clear(s).catch(() => {}); COPY_KEPT = false; extra.replaceChildren(' No copy is kept on this browser from now on; the next open reads the vault in full.'); });
  foot.append(extra);
}
async function rereadVault() {
  const o = LAST_OPEN; if (!o) return;
  const st = (t) => { const el = $('#foot-vault'); if (el) el.textContent = t; };
  try { await loadVault(o.crmKey, o.twinKey, false, st, o.token, o.where, { fresh: true }); route(); } catch (e) { st('Could not read the vault again: ' + e.message); }
}
function keepCopies(manifest, reads, store) {
  if (!store) return;
  for (const [vaultId, r, remembered] of reads) {
    const why = CACHE.whyNoCopy({ remembered, demo: false, manifest, off: CACHE.isOff(globalThis.localStorage) });
    const done = why ? CACHE.clear(store, vaultId) : r.how === 'copy' || !r.tags?.idTag ? null : CACHE.save(store, { vaultId, head: r.head, files: r.files, blobs: r.blobs, ...r.tags });
    done?.catch?.(() => {}); // a copy that cannot be kept only means the next open reads the vault in full
  }
}
// Keys this browser has seen (Dinis, about 15:35 UTC 2 Dec 2026; design's 15:45 spec): each vault opened here adds its
// verified keys (public keys, names, which vault) to one list kept locked to this browser's key, so Share it can offer
// everyone this browser already knows, whichever vault is open. Never sent anywhere.
const KNOWN_KEYS = 'known-keys';
async function knownKeys() { try { const id = await existingIdentity(); return id ? JSON.parse((await recall(id, KNOWN_KEYS)) || '[]') : []; } catch { return []; } }
async function rememberKeys(v, vaultName) {
  try {
    const add = CV_.keysOfVault(v, vaultName); if (!add.length) return;
    const id = await existingIdentity(); if (!id) return;
    await keep(id, KNOWN_KEYS, JSON.stringify(CV_.mergeKnown(await knownKeys(), add).slice(0, 500)));
  } catch { /* nothing kept: the open vault still counts */ }
}
// The public team page's keys (built by build-admin from the profiles' key_ref): agents, and people who said yes.
// Replaced agent keys are left out and their newer key offered (teamKeysView); TEAM_LEFT_OUT counts them for Share it.
let TEAM_LEFT_OUT = 0;
async function teamKeys() { try { const r = await fetch('/team/keys.json', { cache: 'no-store' }); if (!r.ok) return []; const v = CV_.teamKeysView((await r.json()).keys); TEAM_LEFT_OUT = v.leftOut; return v.known; } catch { return []; } }

async function openPage() {
  const remembered = await kept('vault:crm').catch(() => false);
  return `<h1>Open with a vault key</h1>
  <p class="lead"><strong>Invited by someone?</strong> You do not need anything on this page. Go to <a href="#/me">You</a>, log in with your name and send your key; the vault opens when you drop what comes back.</p>
  <p>Read your own CRM vault in this browser. The keys are used here only: they are never sent to this site or kept in the clear. ${MODE === 'vault' ? `<strong>Open now: ${esc(OPENED)}.</strong>` : 'You are in the demo.'}</p>
  ${MODE === 'vault' ? '<p><button type="button" id="to-demo">Back to the demo</button> <span class="muted">closes your vault in this tab</span></p>' : ''}
  ${remembered ? '<p><button type="button" id="recall">Open the vault this browser remembers</button> <button type="button" id="forget" class="quiet">Forget it</button></p>' : ''}
  <form id="open" class="open" autocomplete="off">
    <label>CRM vault key <input id="k-crm" type="password" spellcheck="false" placeholder="sgit_private_vault_… or sgit_private_read_…:id" required></label>
    <label>Mail twin key <span class="muted">(if the CRM vault points at one)</span> <input id="k-twin" type="password" spellcheck="false" placeholder="sgit_private_read_…:id"></label>
    ${TOKEN_FROM_HANDOVER ? '' : '<label>SG/Send access token <span class="muted">(only needed to write links)</span> <input id="k-token" type="password" spellcheck="false"></label>'}
    <label class="check"><input id="remember" type="checkbox"> Remember on this device, sealed to this browser's own key</label>
    <button type="submit">Open</button>
  </form>
  ${CACHE.isOff(globalThis.localStorage) ? '<p class="small muted" id="copy-off-line">This browser keeps no copy of your vaults, so each open reads the whole vault. <button type="button" id="copy-on" class="linkish small">Keep a copy again</button></p>' : '<p class="small muted">A remembered vault keeps a sealed copy here, so a reload reads only what changed.</p>'}
  <p id="status" class="muted" role="status"></p>
  <h2 id="create-head">Start a new CRM vault</h2>
  <p><a class="button" href="#/create">Make a vault and share it</a> <span class="muted small">the simple way, in three steps</span></p>
  <p>Makes an empty, encrypted CRM vault on the vault service with your access token, marked as yours. Your companies and contacts then live there, not on this site. If you are logged in (You), it is added to your vaults, locked to this browser; you also see its key once: keep it in your password manager too.</p>
  <form id="create" class="open" autocomplete="off">
    <label>Your name <span class="muted">(owner of the vault and its leads)</span> <input id="c-owner" type="text" value="${esc(myName())}" required></label>
    <label>Vault name <input id="c-name" type="text" placeholder="for example: My CRM"></label>
    ${TOKEN_FROM_HANDOVER ? '' : '<label>SG/Send access token <input id="c-token" type="password" spellcheck="false" required></label>'}
    <label class="check"><input id="c-remember" type="checkbox"> Remember the vault on this device, sealed to this browser's own key</label>
    <button type="submit">Create my CRM vault</button>
  </form>
  <p id="c-status" class="muted" role="status"></p>`;
}

function newKeyPanel() {
  if (!NEWKEY) return '';
  return `<section class="pending" id="newkey"><h2>Your new CRM vault: ${esc(idOf(NEWKEY))}</h2>
  <p>This is its key. It is the only way back into the vault, and this page will not show it again. Copy it somewhere safe (a password manager) now.</p>
  <p><input id="nk" type="text" readonly value="${esc(NEWKEY)}" class="key"> <button type="button" id="nk-copy" class="quiet">Copy</button></p>
  <p><button type="button" id="nk-done">I have saved it</button></p></section>`;
}

function wireOpen() {
  const status = (t, bad) => { const el = $('#status'); if (el) { el.textContent = t; el.className = bad ? 'warn' : 'muted'; } };
  // VK (Dinis, 16 Dec 2026: "I was able to add the vault via the vault key, but ... the vault is not added to the list of
  // vaults"): a vault opened here with Remember ticked joins this browser's kept vaults (You, the header's vault menu) and
  // is the one a later visit opens, as a made vault already did. Not ticked: nothing is kept, as before.
  // Role 'opened': not made here, so You says it is also with whoever gave the key; an entry already in the list (a vault
  // this browser made) is left as it is.
  const keepIt = async (crm) => { if (!crm || !VAULT_ID) return; try { const have = (await ME.vaults()).some((x) => x.id === VAULT_ID); if (have || await ME.addVault(crm, VAULT_NAME, 'opened')) ME.setLastVault(VAULT_ID); } catch { /* the vault is open; only the list missed it */ } };
  // VK: Forget it also drops the list entry an open by key added (role 'opened'), and the last vault if it was that one.
  const forgetOpened = async () => { try { const id = await existingIdentity(); const vid = id ? idOf((await recall(id, 'vault:crm')) || '') : ''; if (!vid || vid === '?') return; if ((await ME.vaults()).some((x) => x.id === vid && x.role === 'opened')) await ME.forgetVault(vid); if (ME.lastVault() === vid) ME.setLastVault(null); } catch { /* nothing more to forget */ } };
  const go = (crm, twin, remember, token, where = null) => loadVault(crm, twin, remember, status, token, where).then(async () => { if (remember) await keepIt(crm); location.hash = '#/today'; route(); }).catch((e) => status('Could not open: ' + e.message, true));
  $('#open')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const crm = $('#k-crm').value.trim(), twin = $('#k-twin').value.trim();
    if (!keyKind(crm)) return status('That does not look like a vault key or a read key.', true);
    if (twin && !keyKind(twin)) return status('The mail twin key does not look like a vault key or a read key.', true);
    const typed = ($('#k-token')?.value || '').trim();
    $('#k-crm').value = ''; $('#k-twin').value = ''; if ($('#k-token')) $('#k-token').value = '';
    const remember = $('#remember').checked;
    (!typed ? ME.savedToken().catch(() => '') : Promise.resolve(typed)).then((token) => go(crm, twin || null, remember, token, typed ? null : 'browser')); // empty: the kept one
  });
  $('#recall')?.addEventListener('click', async () => {
    try {
      const id = await existingIdentity();
      if (!id) throw new Error("this browser's key is gone");
      go(await recall(id, 'vault:crm'), await recall(id, 'vault:twin'), false, (await recall(id, 'token:sg-send')) || '', 'browser');
    } catch (e) { status('Could not open: ' + e.message, true); }
  });
  $('#copy-on')?.addEventListener('click', () => { CACHE.setOff(globalThis.localStorage, false); route(); }); // C1a: undo "Do not keep a copy"
  $('#forget')?.addEventListener('click', async () => { await forgetOpened(); await forget('vault:crm'); await forget('vault:twin'); await forget('token:sg-send'); const s = copyStore(); if (s) await CACHE.clear(s).catch(() => {}); route(); }); // C1: and every vault copy
  $('#create')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const st = (t, bad) => { $('#c-status').textContent = t; $('#c-status').className = bad ? 'warn' : 'muted'; };
    const owner = $('#c-owner').value.trim(), remember = $('#c-remember').checked;
    const token = TOKEN_FROM_HANDOVER ? await ME.savedToken().catch(() => '') : ($('#c-token')?.value || '').trim();
    if (!owner) return st('Your name is needed.', true);
    if (!token) return st(TOKEN_FROM_HANDOVER ? NO_TOKEN : 'Your name and your access token are both needed.', true);
    if ($('#c-token')) $('#c-token').value = '';
    try {
      st('Making your vault…');
      const name = ($('#c-name')?.value || '').trim() || `${owner}'s CRM`;
      const { key } = await createCrmVault(token, newVaultFiles({ owner, at: nowIso(), name }), { name });
      st('Opening it…');
      await loadVault(key, null, remember, st, token, TOKEN_FROM_HANDOVER ? 'browser' : null);
      if (await ME.loggedIn()) { await ME.addVault(key, name, 'personal', { created: true }); ME.setLastVault(key.split(':').pop()); }
      NEWKEY = key; location.hash = '#/today'; route();
    } catch (e) { st('Not made: ' + e.message, true); }
  });
  $('#to-demo')?.addEventListener('click', () => loadDemo().then(() => { ME.setLastVault(null); location.hash = '#/today'; route(); }));
}

const stageName = (id) => V.stages.find((s) => s.id === id)?.name || id;
const orgName = (id) => V.orgs.find((o) => o.id === id)?.name || id;
// The first draft waiting for a company, if any.
const draftFor = (orgId) => V.drafts.find((x) => x.status === 'draft' && (x.org ?? V.people.find((p) => p.id === x.person)?.org) === orgId) || null;
function draftBadge(d, orgId) {
  const label = { draft: 'Draft waiting', sent: 'Sent', none: 'No draft' }[d.state];
  const first = d.state === 'draft' && draftFor(orgId);
  return first ? `<a class="badge d-draft" href="${esc(sendLink(first.person))}" title="Review the draft">${label} →</a>` : `<span class="badge d-${d.state}">${label}</span>`;
}

// The board: every value is a link to the rows that share it (Dinis Cruz, 1 Dec 2026: "everything should be clicked").
const boardQuery = () => Object.fromEntries([...new URLSearchParams(location.hash.split('?')[1] || '')].filter(([k]) => BOARD_FILTERS.includes(k)));
const boardHref = (f) => { const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString(); return '#/board' + (q ? '?' + q : ''); };
const FILTER_LABEL = { stage: 'Stage', owner: 'Owner', kind: 'Kind', draft: 'Draft', due: 'Due', waiting: 'Waiting on a reply', q: 'Search' };
function filterValue(k, v) { return k === 'stage' ? stageName(v) : k === 'owner' && v === '-' ? 'no owner' : k === 'due' ? (v === 'overdue' ? 'overdue' : 'this week') : k === 'waiting' ? 'yes' : k === 'draft' ? { draft: 'draft waiting', sent: 'sent', none: 'no draft' }[v] || v : v; }
function boardTable() {
  const rows = leadBoard(CV(), NOW), f = boardQuery(), shown = filterBoard(rows, f, NOW);
  const link = (patch, text, cls = '') => `<a class="${cls}" href="${esc(boardHref({ ...f, ...patch }))}">${text}</a>`;
  const counts = V.stages.map((s) => ({ ...s, n: rows.filter((r) => r.stage === s.id).length })), overdue = rows.filter((r) => r.overdue).length, soon = filterBoard(rows, { due: 'soon' }, NOW).length; // PR #3 item 4: urgency apart from the stages
  const owners = [...new Set(rows.map((r) => r.owner).filter(Boolean))].sort(), kinds = [...new Set(rows.map((r) => r.kind).filter(Boolean))].sort();
  const active = Object.entries(f);
  return `<h1>${esc(boardTitle())}</h1>
  <p class="stages" aria-label="Stages">${counts.map((s) => link({ stage: f.stage === s.id ? '' : s.id }, `${esc(s.name)} <strong>${s.n}</strong>`, `stage s-${esc(s.id)}${f.stage === s.id ? ' on' : ''}`)).join(' ')}</p>
  <form class="board-search" id="board-search" role="search"><label for="bq">Search the board</label> <input id="bq" name="q" value="${esc(f.q || '')}" placeholder="company, owner, next step"> <button type="submit" class="quiet">Search</button></form>
  <p class="filters urgency">Urgency: ${link({ due: f.due === 'overdue' ? '' : 'overdue' }, `Overdue <strong>${overdue}</strong>`, 'warn' + (f.due === 'overdue' ? ' on' : ''))} ${link({ due: f.due === 'soon' ? '' : 'soon' }, `Due soon <strong>${soon}</strong>`, f.due === 'soon' ? 'on' : '')}</p>
  <p class="filters active-filters" id="board-total">Showing ${shown.length} of ${rows.length}${active.length ? `: ${active.map(([k, v]) => link({ [k]: '' }, `${esc(FILTER_LABEL[k])}: ${esc(filterValue(k, v))} <span aria-hidden="true">×</span><span class="vh">remove</span>`, 'chip-on')).join(' ')} <a href="#/board">Clear all</a>` : ''}</p>
  ${addCompanyForm()}
  <p class="filters">Owner: ${link({ owner: '' }, 'all', f.owner ? '' : 'on')} ${owners.map((o) => link({ owner: f.owner === o ? '' : o }, esc(o), o === f.owner ? 'on' : '')).join(' ')}${rows.some((r) => !r.owner) ? ' ' + link({ owner: f.owner === '-' ? '' : '-' }, 'no owner', f.owner === '-' ? 'on' : '') : ''}</p>
  ${kinds.length > 1 ? `<p class="filters">Kind: ${link({ kind: '' }, 'all', f.kind ? '' : 'on')} ${kinds.map((k) => link({ kind: f.kind === k ? '' : k }, esc(k), k === f.kind ? 'on' : '')).join(' ')}</p>` : ''}
  <div class="scroll"><table class="grid">
  <thead><tr><th>Company</th><th>Stage</th><th>Owner</th><th>Draft</th><th>Last contact</th><th>Next step</th></tr></thead>
  <tbody>${shown.length ? shown.map((r) => `<tr>
    <td><a href="#/company/${esc(r.org)}">${esc(r.name)}</a>${(() => { const x = openDecisions().find((y) => y.org === r.org); return x ? ` <a class="badge q-wait${x.overdue ? ' q-overdue' : ''}" href="#/company/${esc(r.org)}">${x.overdue ? 'Question for you, overdue' : 'Question for you'}</a>` : ''; })()}<div class="muted small">${link({ kind: r.kind }, esc(r.kind))} · <a href="#/company/${esc(r.org)}">${r.people} ${r.people === 1 ? 'person' : 'people'}</a> · ${r.threads} ${r.threads === 1 ? 'thread' : 'threads'}</div></td>
    <td>${link({ stage: r.stage }, esc(stageName(r.stage)), `stage s-${esc(r.stage)}`)}</td>
    <td class="owner">${r.owner ? link({ owner: r.owner }, esc(r.owner)) : link({ owner: '-' }, '–')}</td>
    <td>${r.draft.state === 'draft' ? draftBadge(r.draft, r.org) : link({ draft: r.draft.state }, { sent: 'Sent', none: 'No draft' }[r.draft.state] || esc(r.draft.state), `badge d-${esc(r.draft.state)}`)}</td>
    <td>${day(r.last_contact?.date)} <span class="muted small">${r.last_contact ? (r.last_contact.direction === 'outbound' ? 'we wrote' : 'they wrote') : ''}</span>${r.waiting ? `<div class="small">${link({ waiting: '1' }, `${r.waiting.count === 1 ? '1 thread' : r.waiting.count + ' threads'} waiting, ${r.waiting.days} days`, 'warn')}</div>` : ''}</td>
    <td>${esc(r.next_step || '–')}<div class="small">${r.next_step_due ? link({ due: r.overdue ? 'overdue' : 'soon' }, (r.overdue ? 'overdue, ' : 'due ') + r.next_step_due, r.overdue ? 'warn' : 'muted') : ''}</div></td>
  </tr>`).join('') : `<tr><td colspan="6" class="muted">Nothing matches. <a href="#/board">Clear the filters</a>.</td></tr>`}</tbody></table></div>`;
}

function companyPage(id) {
  // A board item in the old layout is not a company: its own page, as after the move to board/ (board-items.mjs).
  if (BI.isBoardDecisionId(id) && decisionFor(V, id)) { location.replace(`#/decision/${id}`); return ''; }
  if (BI.isBoardTaskId(id) && allTasks().some((t) => t.id === id)) { location.replace(`#/task/${id}`); return ''; }
  const c = company(V, id, NOW);
  if (!c) return `<p>No such company. <a href="#/board">Back to the board</a></p>`;
  const who = (pid) => V.people.find((p) => p.id === pid)?.name || '';
  const back = trailBack(), dec = decisionFor(V, c.org);
  return `<p><a href="${esc(back.h)}">← ${esc(back.t)}</a></p>
  <h1>${esc(c.name)}</h1>
  ${dec ? decisionPanel(c.org, dec) : ''}
  <p class="muted">${esc(c.domain)} · ${esc(c.kind)}</p>
  <dl class="facts">
    <dt>Stage</dt><dd><span class="stage s-${esc(c.stage)}">${esc(stageName(c.stage))}</span></dd>
    <dt>Owner</dt><dd>${esc(c.owner || '–')}</dd>
    <dt>Next step</dt><dd>${esc(c.next_step || '–')} ${c.next_step_due ? `<span class="${c.overdue ? 'warn' : 'muted'}">(${c.overdue ? 'overdue, ' : 'due '}${c.next_step_due})</span>` : ''}</dd>
    <dt>Draft</dt><dd>${draftBadge(c.draft, c.org)}</dd>
    ${FU.leadInitiatives(V, c.org, { canEdit: canEdit() })}
  </dl>
  ${CRUD.linksSection(V.leads.find((l) => l.org === c.org))}
  ${editLeadForm(c)}
  ${FU.commentsSection(V, 'lead', c.org, { canEdit: canEdit(), who: readerWho() })}
  <h2>Activity</h2>${logActionForm(c)}
  <ul class="list timeline">${timeline(V, c.org).map((e) => `<li><span class="when">${day(e.at)}</span> <span class="badge">${esc(e.kind)}</span> ${e.direction === 'out' ? 'we reached out' : e.direction === 'in' ? '<strong>they replied</strong>' : 'note'}${e.person ? ' · ' + esc(who(e.person)) : ''} · ${esc(e.summary)}${e.simulated ? ' <span class="badge">simulated</span>' : ''}${e.by ? ` <span class="muted small">(${esc(e.by)})</span>` : ''}</li>`).join('') || '<li class="muted">Nothing logged yet.</li>'}</ul>
  <h2>People</h2>${addPersonForm(c.org)}
  <ul class="list">${c.contacts.map((p) => `<li><a href="${esc(PD.personHref(p.id))}">${esc(p.name)}</a> <span class="muted">${esc(p.role || '')} · ${esc((p.emails || [])[0] || '')}${p.met ? ` · met: ${esc(p.met)}` : ''}</span> ${keyMark(p)} ${basisMark(p)}</li>`).join('') || '<li class="muted">None yet</li>'}</ul>${basisForm(c)}
  <h2>Mail threads</h2>
  <ul class="list">${c.threads.map((t) => `<li id="t-${esc(t.id)}"><strong>${esc(t.subject)}</strong> <span class="muted">${day(t.last_date)} · ${t.direction === 'outbound' ? 'we wrote last' : 'they wrote last'} · ${esc(who(t.person))} · ${t.linked ? 'linked' : 'matched by address'}</span> ${linkButton(t.id, t.linked ? null : c.org, t.person)}</li>`).join('') || '<li class="muted">None</li>'}</ul>
  <h2>Drafts</h2>${writeEmailForm(c)}${outbox(V, c.org).length ? `<p><a href="#/outbox">${outbox(V, c.org).length} in the Outbox →</a></p>` : ''}
  <ul class="list">${c.drafts.map((d) => `<li><strong>${esc(d.subject)}</strong> <span class="muted">to ${esc((d.to || []).join(', '))} · ${esc(d.status)}</span>${d.status === 'draft' ? ` <a href="${esc(sendLink(d.person))}">Review the draft →</a>` : ''}</li>`).join('') || '<li class="muted">None</li>'}</ul>`;
}


// A decision's page (Dinis Cruz, 1 Dec 2026): the question, a big button per option, the recommendation, the context and
// the graph of who waits on it. Pressing a button prepares the answer; "Write it" in the panel above records it.
function decisionGraphSvg(g) {
  if (!g) return '';
  const nodes = [...(g.owner ? [{ name: g.owner, type: 'owner' }] : []), ...g.blocks.map((b) => ({ ...b, type: b.type || 'contact' }))];
  const W = 640, H = Math.max(220, 120 + nodes.length * 18), cx = W / 2, cy = H / 2, r = Math.min(cx, cy) - 40;
  const pos = nodes.map((n, i) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, nodes.length); return { ...n, x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }; });
  const label = (t) => esc(String(t).length > 22 ? String(t).slice(0, 21) + '…' : t);
  return `<figure class="dgraph"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Who this decision involves: ${esc(nodes.map((n) => n.name).join(', ') || 'nobody listed')}">
    ${pos.map((n) => `<line class="edge ${n.type === 'owner' ? 'e-owner' : 'e-block'}" x1="${cx}" y1="${cy}" x2="${n.x.toFixed(1)}" y2="${n.y.toFixed(1)}"/>`).join('')}
    <circle class="n-center${g.center.answered ? ' answered' : ''}" cx="${cx}" cy="${cy}" r="34"/><text class="t-center" x="${cx}" y="${cy + 4}" text-anchor="middle">${g.center.answered ? 'decided' : 'decide'}</text>
    ${pos.map((n) => `<circle class="node n-${esc(n.type)}" cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="9"/><text class="t-node" x="${n.x.toFixed(1)}" y="${(n.y + (n.y < cy ? -14 : 24)).toFixed(1)}" text-anchor="middle">${label(n.name)}</text>`).join('')}
  </svg><figcaption class="small muted">${g.owner ? `Owner: ${esc(g.owner)}. ` : ''}${g.blocks.length ? `Waiting on it: ${g.blocks.map((b) => esc(b.name)).join(', ')}.` : 'Nobody listed as waiting on it.'}</figcaption></figure>`;
}
function decisionPanel(key, d) {
  const opt = (id) => (d.options || []).find((o) => o.id === id);
  const answered = d.answer && opt(d.answer.option), closed = !answered && d.closed;
  const ctx = (d.context || []).filter((x) => String(x).trim());
  const CLOSED = { stale: 'Closed as stale', merged: 'Merged', withdrawn: 'Withdrawn by its asker' };
  const into = closed && d.closed.into ? decisionFor(V, d.closed.into) : null;
  return `<section class="decision${answered ? ' is-answered' : ''}${closed ? ' is-closed' : ''}" aria-label="The decision">
    ${d.one_way ? '<p class="d-oneway"><span class="badge">One way</span> It cannot be undone: only your own answer counts.</p>' : ''}
    <p class="d-question">${esc(d.question)}</p>
    ${d.due && !answered && !closed ? (decisionDueAt(d) < NOW ? `<p class="small warn"><span class="badge q-overdue">Overdue</span> needed by ${esc(dueLabel(d.due))}</p>` : `<p class="small muted">Needed by ${esc(dueLabel(d.due))}</p>`) : ''}
    ${d.if_you_wait && !answered && !closed ? `<p class="d-wait"><strong>If you wait:</strong> ${esc(d.if_you_wait)}</p>` : ''}
    ${answered ? `<p class="d-answer">Decided: <strong>${esc(answered.label)}</strong>${d.answer.note ? ` · ${esc(d.answer.note)}` : ''} <span class="small muted">by ${esc(d.answer.by)}, ${esc(shortDay(d.answer.at))}</span></p>${d.answer.source ? `<blockquote class="d-source">${esc(d.answer.source.words)}<footer class="small muted">Given in ${esc(d.answer.source.session)}${d.answer.source.event ? `, event ${esc(d.answer.source.event)}` : ''}</footer></blockquote>` : ''}` : ''}
    ${closed ? `<p class="d-answer">${esc(CLOSED[d.closed.reason] || 'Closed')}${d.closed.into ? `: see <a href="${esc(decisionHref(d.closed.into))}">${esc(into?.question || d.closed.into)}</a>` : ''}${d.closed.note ? ` · ${esc(d.closed.note)}` : ''} <span class="small muted">by ${esc(d.closed.by)}, ${esc(shortDay(d.closed.at))}. Not an answer.</span></p>` : ''}
    ${closed ? '' : `<form id="decide" data-org="${esc(key)}" class="d-options" autocomplete="off">
      ${answered ? '' : `<label class="d-note">A note with your answer (optional; write it before you choose) <input id="d-note" maxlength="500" placeholder="for example: yes, but only after the rotation"></label>`}
      ${(d.options || []).map((o, i) => `<button type="submit" name="option" value="${esc(o.id)}" class="d-opt d-opt-${i === 0 ? 'first' : i === 1 ? 'second' : 'other'}${o.id === d.recommendation ? ' recommended' : ''}${answered && answered.id === o.id ? ' chosen' : ''}"><span class="d-label">${esc(o.label)}</span>${o.then ? `<span class="d-then">${esc(o.then)}</span>` : ''}${o.id === d.recommendation ? '<span class="d-rec">recommended</span>' : ''}</button>`).join('')}
      <p id="d-error" class="warn" role="alert"></p>
    </form>`}
    ${d.why ? `<h2>Why the recommendation</h2><p>${esc(d.why)}</p>` : ''}
    ${ctx.length ? `<h2>What you need to know</h2><ul class="list">${ctx.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${d.checked_on ? `<p class="small muted">Facts last checked ${esc(shortDay(d.checked_on))}.</p>` : ''}` : ''}
    <h2>Who it involves</h2>${decisionGraphSvg(decisionGraph(V, key))}
  </section>
  <h2 class="d-details">The record</h2>`;
}
// Where a decision lives: a company's on its company page; a task's on its own page (#/decision/<task id>), since tasks
// have no page of their own yet (cl-1.crm.decisions, 1 Dec 2026: a task's decision was on no page and not on Today).
const decisionHref = (id) => BI.decisionHome(V, id, decisionFor);
// Board items (board-items.mjs): the company pages read the vault without them; tasks from both layouts.
const CV = () => BI.companiesOnly(V, { boardLayout });
const dTitle = (d) => FV.plainTitle(withBoardTitle(d));
const withBoardTitle = (d) => (d && !d.title ? { ...d, title: decisionFor(boardV(), decisionKeyOf(d))?.title } : d);
const decisionKeyOf = (d) => d?.id ?? d?.task ?? d?.org;
// The board items as the move to board/ would write them (boardView: the model's boardMigration, in memory), read once
// per vault as read; tasks and decision titles come from it, so the pages read the same before and after the move.
let BV = null, BV_OF = null;
const boardV = () => { if (BV_OF !== V) { BV_OF = V; BV = BI.boardView(FILES, V, { boardLayout, boardMigration, readVault, at: new Date(NOW || Date.now()).toISOString().replace(/\.\d+Z$/, 'Z') }); } return BV; };
const allTasks = () => boardV()?.tasks || [];
const taskStage = (id) => TASK_STAGES.find((x) => x.id === id)?.name || id || '–';
// A task on its own page (#/task/<id>), the same in both layouts: what it is, where it stands, its decision if any.
function taskPage(id) {
  const t = allTasks().find((x) => x.id === id), back = trailBack();
  if (!t) { const g = V ? goneRecord(V, 'task', id) : null; return g ? CRUD.gonePage('task', g, { canEdit: canEdit(), back }) : `<p>No such task. <a href="#/today">Back to Today</a></p>`; }
  const d = decisionFor(V, id);
  const due = KB.invalidDeadline(t.next_step_due) ? '<strong class="warn">Check due date</strong>' :
    t.next_step_due ? esc(shortDay(t.next_step_due)) : '';
  // Comments and Take this task need the task's own record; a board item (org-task...) shows neither, in either layout, so
  // its page reads the same before and after the move to board/ (board-items.mjs).
  const ini = t.initiative ? (V.initiatives || []).find((i) => i.id === t.initiative) : null, own = (V.tasks || []).some((x) => x.id === id) && !BI.isBoardTaskId(id);
  return `<p><a href="${esc(back.h)}">← ${esc(back.t)}</a></p>
  <h1>${esc(t.title || id)}</h1>
  <dl class="facts"><dt>Stage</dt><dd>${esc(taskStage(t.stage))}${t.waiting_on ? `: on ${esc(t.waiting_on)}` : ''}</dd><dt>Owner</dt><dd>${esc(t.owner || '–')} ${FU.takenLine(t)}</dd>${t.next_step ? `<dt>Next</dt><dd>${esc(t.next_step)}</dd>` : ''}${due ? `<dt>Due</dt><dd>${due}</dd>` : ''}${ini ? `<dt>Initiative</dt><dd><a href="#/initiative/${esc(ini.id)}">${esc(ini.title)}</a></dd>` : ''}</dl>
  ${own ? FU.claimPanel(V, t, myPersonId(), { canEdit: canEdit() }) : ''}
  ${d ? `<p><a class="button" href="#/decision/${esc(id)}">${d.answer ? 'See the decision' : 'Answer its decision'}</a></p>` : ''}
  ${CRUD.linksSection(t)}
  ${TE.evidenceSection(taskEvidenceFolder(id), FILES, t.refs, { esc })}
  ${own && canEdit() ? CRUD.taskEditSection(V, t) : ''}
  ${own ? FU.commentsSection(V, 'task', id, { canEdit: canEdit(), who: readerWho() }) : ''}
  ${own ? CRUD.historySection(t) : ''}
  <details class="record"><summary>Show the record</summary><p class="small mono">${esc(id)}${(t.refs || []).length ? ` · refs ${t.refs.map(esc).join(', ')}` : ''}</p></details>`;
}
function decisionPage(id) {
  const d = decisionFor(V, id), back = trailBack();
  if (!d) return `<p>No such decision. <a href="#/today">Back to Today</a></p>`;
  if (decisionHref(id) !== `#/decision/${id}`) { location.replace(decisionHref(id)); return ''; }
  // A task's decision is named after its task; one on its own (an org-dec board item, or under board/decisions/) by its title.
  const t = d.task ? allTasks().find((x) => x.id === d.task) || {} : {};
  return `<p><a href="${esc(back.h)}">← ${esc(back.t)}</a></p>
  <h1>${esc(d.task ? t.title || d.task : dTitle(d))}</h1>
  ${decisionPanel(id, d)}
  <dl class="facts">${d.task ? `<dt>Task</dt><dd><a href="#/task/${esc(d.task)}">${esc(t.title || d.task)}</a></dd><dt>Stage</dt><dd>${esc(taskStage(t.stage))}</dd><dt>Owner</dt><dd>${esc(t.owner || '–')}</dd>` : ''}${d.asked_by ? `<dt>Asked by</dt><dd>${esc(d.asked_by)}${d.asked_at ? `, ${esc(shortDay(d.asked_at))}` : ''}</dd>` : ''}</dl>`;
}

// The hot list (Dinis Cruz, 26 Nov 2026): the site owners he is working with now, each one's stage and his next step.
// Overdue next steps first, then the longest wait. Names come from the open vault only; nothing here is sent anywhere.
// cl-2.mail.dev's onboarding drafts, one per stage id (Site__Tool__Google__Gmail a5d2360, 26 Nov 2026). Designs with a
// made-up owner; the person fills in the names and sends it themselves. Nothing from the vault goes in the link.
const DRAFTS_URL = 'https://gmail.google.tool.sovereignweb.site/designs/onboarding/';
// The stages that have a draft (cl-2.mail.dev, 26 Nov 2026, 18:24 UTC); the others wait on the keeper or are paused.
const DRAFT_STAGES = ['invited', 'qr-sent', 'uploads-in', 'designs-ready', 'live', 'editing'];
function hotPage(query) {
  const h = hotList(V, NOW), editing = (new URLSearchParams(query || '').get('edit')) || '';
  const WHO = { owner: 'the owner', keeper: 'the site keeper', dinis: 'you' };
  const opts = (list, sel, label) => list.map((x) => `<option value="${esc(x)}"${x === sel ? ' selected' : ''}>${esc(label(x))}</option>`).join('');
  const rec = (c) => (V.onboarding || []).find((o) => o.case === c) || {};
  const stageName = (id) => ONBOARDING_STAGES.find((s) => s.id === id)?.name || id;
  const form = (c) => { const o = rec(c); return `<form id="edit-hot" data-case="${esc(c)}" class="stack">
    <label>Stage <select id="h-stage">${opts(ONBOARDING_STAGES.map((s) => s.id), o.stage || 'qr-sent', stageName)}</select></label>
    <label>Waiting on <select id="h-waits"><option value="" selected>the stage's usual</option>${opts(WAITS, '', (w) => WHO[w])}</select></label>
    <p class="muted small">Now waiting on ${esc(WHO[o.waits] || o.waits || '')}.</p>
    <label>Your next step <input id="h-next" value="${esc(o.next_step || '')}" maxlength="200"></label>
    <label>By <input id="h-due" type="date" value="${esc(o.next_step_due || '')}"></label>
    <p class="muted small">Choose Paused to take a case off the list; it is kept.</p>
    <p><button type="submit">Prepare the change</button> <a class="button quiet" href="#/hot">Cancel</a></p><p id="form-error" class="warn" role="alert"></p></form>`; };
  const add = canEdit() ? (() => { const used = new Set((V.onboarding || []).map((o) => o.org)); const left = V.orgs.filter((o) => !used.has(o.id));
    return `<form id="add-hot" class="inline-form"><label>Start a case <select id="h-org"><option value="">with no company (names stay in the contacts vault)</option>${left.map((o) => `<option value="${esc(o.id)}">for ${esc(o.name)}</option>`).join('')}</select></label> <button type="submit">Add as invited</button><p id="form-error" class="warn" role="alert"></p></form>`; })() : '';
  return `<h1>Hot list</h1>
  <p class="muted">Site owners you are working with now: where each one is, who it waits on, and your next step. Overdue steps first, then the ones waiting on you, then the longest wait.${SYNTHETIC ? ' These are made-up owners (demo).' : ''}</p>
  <p class="stages">${h.stages.map((s, i) => `<span class="stage">${i + 1}. ${esc(s.name)} <strong>${s.count}</strong></span>`).join(' ')}${h.paused ? ` <span class="muted small">${h.paused} paused</span>` : ''}</p>
  ${h.rows.length ? `<div class="scroll"><table class="grid"><thead><tr><th>Owner</th><th>Stage</th><th>Days</th><th>Your next step</th><th>Waiting on</th><th><span class="sr-only">Action</span></th></tr></thead>
  <tbody>${h.rows.map((r) => `<tr><td>${r.org ? `<a href="#/company/${esc(r.org)}">${esc(r.name)}</a>` : `<code>${esc(r.case)}</code>`}${r.person ? `<div class="muted small">${esc(r.person.name)}</div>` : ''}</td>
    <td>${r.step}. ${esc(r.stage_name)}<div class="muted small">since ${day(r.since)}</div></td><td class="num">${r.days}</td>
    <td>${r.next_step ? esc(r.next_step) : '<span class="muted small">none set</span>'}${r.next_step_due ? `<div class="small${r.overdue ? ' warn' : ' muted'}">${r.overdue ? 'overdue since' : 'by'} ${esc(r.next_step_due)}</div>` : ''}</td>
    <td>${r.waits === 'dinis' ? '<strong>you</strong>' : WHO[r.waits] || esc(r.waits)}</td><td>${DRAFT_STAGES.includes(r.stage) ? `<a class="button small quiet" href="${esc(DRAFTS_URL + '#' + r.stage)}" title="cl-2.mail.dev's draft for this stage (a design, with a made-up owner): you fill it in and send it yourself">Draft</a> ` : ''}${canEdit() ? `<a class="button small" href="#/hot?edit=${esc(r.case)}">Change</a>` : ''}</td></tr>
    ${editing === r.case ? `<tr><td colspan="6">${form(r.case)}</td></tr>` : ''}`).join('')}</tbody></table></div>` : '<p class="muted">No one on the hot list yet.</p>'}
  ${editing && !h.rows.some((r) => r.case === editing) && rec(editing).case ? form(editing) : ''}
  ${add}`;
}

function followUpsPage() {
  const list = followUps(V, NOW);
  return `<h1>Follow-ups</h1><p class="muted">Where we reached out last (by email, or a logged email, LinkedIn message, call or meeting) and there has been no reply in ${FOLLOW_UP_DAYS} days or more.</p>
  <div class="scroll"><table class="grid"><thead><tr><th>Days</th><th>Company</th><th>Person</th><th>What we sent</th><th>Sent</th><th><span class="sr-only">Action</span></th></tr></thead>
  <tbody>${list.map((f) => `<tr><td class="num">${f.days}</td><td>${f.org ? `<a href="#/company/${esc(f.org)}">${esc(orgName(f.org))}</a>` : '–'}</td><td>${esc(V.people.find((p) => p.id === f.person)?.name || '–')}</td><td>${esc(f.subject)}</td><td>${day(f.sent)}</td><td>${f.org ? `<a class="button small" href="#/company/${esc(f.org)}?log=1">Log the follow-up</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

// The outbox (demo until Dinis approves C9): drafts written here in the signed-batch format, signed off with this
// browser's key for one batch, and sent later by the Gmail tool's page, which checks each sign-off again.
// Before sign-off, each draft goes through the Gmail tool's own sending rules (its send.js): a draft it would refuse
// says why and cannot be signed off. The daily limit counts at send time, so it is only shown.
// The CRM's own gate comes first: no recorded basis for emailing the person, no sign-off (cl-8.decisions, 4 Dec 2026).
const refusals = (d) => [...draftBasisProblems(V, d), ...gmailProblems(messageOf(gmailMeta(d), d.text), { sentToday: 0 })];
let BATCH_ID = null;
// crm.security R38-4a-1: characters that do not show, at sign-off, where the approval happens: how many, on which lines,
// and shown in the email as [U+202E] marks (the preview only; the draft is never changed).
const hiddenText = (d) => `Subject: ${d.subject}\n\n${d.text}`;
const hiddenWords = (d) => { const n = EV.hiddenChars(hiddenText(d)), l = EV.hiddenLines(hiddenText(d)); return n ? `This email has ${n === 1 ? '1 character' : `${n} characters`} you cannot see, which can change how the text reads (${l.length === 1 ? 'line' : 'lines'} ${l.join(', ')}). They show as [U+…] marks under Show the email. Sign off only if you mean them; the follow-up maker refuses such drafts.` : ''; };
const hiddenNote = (d) => (hiddenWords(d) ? `<tr class="sub"><td colspan="5"><p class="warn small hidden-chars">${esc(hiddenWords(d))}</p></td></tr>` : '');
function outboxPage() {
  const rows = outbox(V), who = (pid) => V.people.find((p) => p.id === pid)?.name || pid, org = (id) => V.orgs.find((o) => o.id === id)?.name || id;
  const label = { draft: 'Not signed off', approved: 'Signed off', sent: 'Sent' };
  const sentToday = sentOnDay(V, today());
  return `<h1>Outbox</h1>
  <p>Emails written here wait for your sign-off. You sign each one with this browser's key, for one batch; the <a href="${GMAIL_TOOL}">Gmail tool</a>'s page checks every signature again and sends the batch on one press, from your own Gmail. Write a new email from a company's page.</p>
  <p class="muted small">${MODE === 'demo' ? 'Demo: nothing is written anywhere and nothing is sent.' : 'Sending from the Gmail tool waits for Dinis\'s decision (C9); until then the outbox only holds drafts and sign-offs.'}${BATCH_ID ? ` This batch: <code>${esc(BATCH_ID)}</code>.` : ''} Sent today: ${sentToday} of the Gmail tool's ${MAX_PER_DAY} a day.</p>
  <div class="scroll"><table class="grid"><thead><tr><th>To</th><th>Company</th><th>Subject</th><th>State</th><th></th></tr></thead>
  <tbody>${rows.map((r) => `<tr id="ob-${esc(r.draft.id)}-head"><td>${esc(who(r.draft.crm?.person))}</td><td><a href="#/company/${esc(r.draft.crm?.org)}">${esc(org(r.draft.crm?.org))}</a></td><td>${esc(r.draft.subject)}</td>
    <td><span class="badge d-${r.state}" data-apcheck="${esc(r.draft.id)}">${label[r.state]}${r.sent?.simulation ? ' (simulated)' : ''}</span>${r.state === 'sent' || !refusals(r.draft).length ? '' : `<p class="warn small" data-refused="${esc(r.draft.id)}">Not ready to sign off: ${esc(refusals(r.draft).join('; '))}.</p>`}</td>
    <td>${r.state === 'sent' || refusals(r.draft).length ? '' : `<button type="button" class="small" data-approve="${esc(r.draft.id)}">${r.state === 'approved' ? 'Sign off again' : 'Sign off'}</button>`}</td></tr>
    ${hiddenNote(r.draft)}<tr class="sub"><td colspan="5"><details><summary>Show the email</summary><pre>${esc(EV.markHidden('To: ' + r.draft.to.join(', ') + '\nSubject: ' + r.draft.subject + '\n\n' + r.draft.text))}</pre></details></td></tr>`).join('') || '<tr><td colspan="5" class="muted">No emails yet.</td></tr>'}</tbody></table></div>
  <p id="ob-status" class="muted" role="status"></p>`;
}
// The basis for emailing a person (cl-8.decisions, 4 Dec 2026): shown on the People list, recorded or withdrawn here, and
// needed before an email can be written to them. Which bases count is Dinis's call with counsel, not this page's.
const basisMark = (p) => (emailBasis(p) ? `<span class="badge" data-basis="${esc(p.id)}" title="Recorded by ${esc(p.email_basis.by)}, ${esc(day(p.email_basis.at))}">basis for email: ${esc(p.email_basis.text)}</span>` : `<span class="badge muted" data-basis="${esc(p.id)}">no basis for email</span>`);
function basisForm(c) {
  if (!canEdit() || !c.contacts.length) return '';
  return `<details class="add"><summary>Record a basis for email</summary><form id="basis-form" class="open" autocomplete="off">
    <label>Person <select id="b-person">${c.contacts.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}${emailBasis(p) ? ' (has one)' : ''}</option>`).join('')}</select></label>
    <label>Basis, in a line <input id="b-text" maxlength="${BASIS_MAX}"></label>
    <button type="submit">Show what will be written</button>
    <p class="muted small">Why we may email this person (for example, they asked us to). Which bases count is Dinis's decision, with counsel: this only records it, with your name and the time. Leave it empty to withdraw one. No email can be written to a person without one.</p></form></details>`;
}
// E2 (F10, Dinis 15 Dec 2026: every such line must link to the draft or thread): a What changed line's words link to what it
// is about: a logged action to the person it names; a lead's step to the company's open email in the Outbox (the newest not
// sent); else the words stay plain (the company name before them links to the company).
function recentHref(e) {
  if (e.person && (V.people || []).some((p) => p.id === e.person)) return PD.personHref(e.person);
  if (e.what === 'lead') { const r = outbox(V, e.org).find((x) => x.state !== 'sent'); if (r) return `#/outbox#ob-${encodeURIComponent(r.draft.id)}`; }
  return '';
}
// How long ago, in words (module level: S2's recentList runs outside dashboardPanel; a bare when() there threw in Chromium 131
// and in newer Chromium reached the browser's own global when(), the Observable API, printing "[object Observable]").
const agoWords = (iso) => { const days = Math.floor((NOW - Date.parse(iso)) / DAY); return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`; };
const recentList = (rs) => `<ol class="recent">${rs.map((e) => `<li><span class="small muted">${esc(agoWords(e.at))}</span> <a href="#/company/${esc(e.org)}">${esc(e.name)}</a>: ${recentWhat(e)}${e.simulated ? ' <span class="badge">simulated</span>' : ''}${e.by ? ` <span class="small muted">by ${esc(e.by)}</span>` : ''}</li>`).join('')}</ol>`; // S2: Today and Home
function recentWhat(e) {
  const words = esc(e.what === 'added' ? 'added' : e.what === 'lead' ? e.text : `${e.what}${e.text ? ', ' + e.text : ''}`), href = recentHref(e);
  return href ? `<a href="${esc(href)}">${words}</a>` : words;
}
// E1: write to one person from their page. The company page's form and handler (#write-email), for this person only: a new
// Outbox draft through the confirm step, then the same sign-off and Gmail tool; nothing is sent from here.
function personWriteBox(id) {
  if (!canEdit()) return '';
  const p = (V.people || []).find((x) => x.id === id);
  if (!p) return '<p class="small muted">To write to them, add them to Contacts first, with their company and email.</p>';
  if (!p.org || !(V.orgs || []).some((o) => o.id === p.org)) return '<p class="small muted">To write to them, give them a company first.</p>';
  if (!(p.emails || [])[0]) return `<p class="small muted">There is no email address for them yet. Add it on <a href="#/company/${esc(p.org)}">their company's page</a>.</p>`;
  if (!emailBasis(p)) return `<p class="small muted" id="write-email-none">No basis for email is recorded for them yet: record one under People on <a href="#/company/${esc(p.org)}">their company's page</a> before writing.</p>`;
  return `<details class="add"><summary>Write to them</summary><form id="write-email" data-org="${esc(p.org)}" class="open" autocomplete="off">
    <input type="hidden" id="e-person" value="${esc(p.id)}"><p class="small">To ${esc(p.name)} (${esc(p.emails[0])})</p>
    <label>Subject <input id="e-subject" required></label>
    <label>Text <textarea id="e-text" rows="6" required></textarea></label>
    <button type="submit">Show what will be written</button> <span id="form-error" class="warn"></span>
    <p class="muted small">It goes to the Outbox, to be signed off and added to your Gmail drafts with the Gmail tool; you send it from Gmail. Nothing is sent from here.</p></form></details>
  <p class="small"><a href="${esc(FV.MAILBOX_URL)}" target="_blank" rel="noopener noreferrer" id="write-in-mail">Or open your Gmail in Sovereign Mail ↗</a> <span class="muted">(in a new tab; press New message there and copy the address: ${esc(p.emails[0])}. You send it yourself, and the CRM does not know of it)</span></p>`;
}
function writeEmailForm(c) {
  if (!canEdit() || !c.contacts.length) return '';
  const ok = c.contacts.filter((p) => emailBasis(p));
  if (!ok.length) return `<p class="muted small" id="write-email-none">No one here has a recorded basis for email yet: record one under People before writing an email.</p>`;
  return `<details class="add"><summary>Write an email</summary><form id="write-email" data-org="${esc(c.org)}" class="open" autocomplete="off">
    <label>To <select id="e-person">${ok.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} (${esc((p.emails || [])[0] || 'no email')})</option>`).join('')}</select></label>
    <label>Subject <input id="e-subject" required></label>
    <label>Text <textarea id="e-text" rows="6" required></textarea></label>
    <button type="submit">Show what will be written</button> <span id="form-error" class="warn"></span>
    <p class="muted small">It goes to the Outbox, to be signed off and sent later from the Gmail tool, from your own Gmail. Nothing is sent from here.</p></form></details>`;
}

// "For you": decisions sealed to this browser's key (crm/tools/seal-decision.mjs), answered here, signed with it.
// Notifications (slice 1, signed record 2026-12-04__crm-feature-requests-final): worked out here from the open vault, ids
// and fixed labels only; opening For you marks them seen in this browser (a time, nothing else).
function notifyNow() { const pid = V ? myPersonId() : null; if (!pid) return null; return { pid, list: NT.notificationsFor(V, pid, { myName: me() }), seen: NT.lastSeen(store(), VAULT_ID, pid) }; }
async function forYouPage() {
  const nt = notifyNow(), notes = nt ? NT.notificationsSection(nt.list, nt.seen) : '';
  if (nt) NT.markSeen(store(), VAULT_ID, nt.pid, NT.seenUpTo(nt.list));
  const r = await ME.forYou();
  if (!r.loggedIn) return `<h1>For you</h1>${notes}<p>Log in on <a href="#/me">You</a> first: questions for you are sealed to your browser's key, and only it can open them.</p>`;
  const groupsOf = (opts) => { const g = new Map(); opts.forEach((o, i) => { const m = /^(\w+)\s+([a-z])\)\s*(.*)$/s.exec(o); const k = m ? m[1] : 'choice', letter = m ? m[2] : String.fromCharCode(97 + i), text = m ? m[3] : o; if (!g.has(k)) g.set(k, []); g.get(k).push({ letter, text }); }); return g; };
  const one = (it) => {
    if (it.error) return `<section class="decision"><h2>${esc(it.id)}</h2><p class="warn">Could not open: ${esc(it.error)}</p></section>`;
    const d = it.decision, groups = groupsOf(d.options || []);
    return `<section class="decision" id="dec-${esc(d.id)}"><h2>${esc(d.title)}</h2>
    <p class="muted small">Asked by ${esc(d.agent || 'an agent')} on ${shortDay(d.asked_at || '')}${d.needed_by ? ` · needed by ${shortDay(d.needed_by)}` : ''} · ${esc(it.from)}</p>
    ${it.answered ? '<p class="added-note">You answered this from this browser. Answer again to change it.</p>' : ''}
    <p>${esc(d.why || '')}</p>
    <form class="open decide" data-dec="${esc(d.id)}" autocomplete="off">
    ${[...groups].map(([k, opts]) => `<fieldset><legend>${esc(k === 'choice' ? 'Choose one' : k[0].toUpperCase() + k.slice(1))}</legend>${opts.map((o) => `<label class="option"><input type="radio" name="g-${esc(k)}" value="${esc(o.letter)}" required> <strong>${esc(o.letter)})</strong> ${esc(o.text)}</label>`).join('')}</fieldset>`).join('')}
    ${d.recommendation ? `<details><summary>The recommendation</summary><p>${esc(typeof d.recommendation === 'string' ? d.recommendation : JSON.stringify(d.recommendation))}</p></details>` : ''}
    ${(d.links || []).length ? `<details><summary>Evidence (${d.links.length} ${d.links.length === 1 ? "link" : "links"})</summary><ul>${d.links.map((l) => `<li><a href="${esc(l)}" rel="noopener" target="_blank">${esc(l.replace(/^https:\/\//, ''))}</a></li>`).join('')}</ul></details>` : ''}
    <label>Anything to add <span class="muted">(optional)</span> <textarea rows="2" data-note="${esc(d.id)}"></textarea></label>
    <button type="submit">Sign and send my answer</button> <span class="muted small" data-decst="${esc(d.id)}" role="status"></span></form></section>`;
  };
  const open = r.items.filter((x) => !x.answered && !x.error).length;
  return `<h1>For you</h1>${notes}${notes ? '<h2>Questions for you</h2>' : ''}<p>${r.items.length ? `${open} waiting for your answer.` : 'Nothing waiting for this browser.'}</p><p class="muted small">Questions are sealed to one browser's key. This browser's key is <code>${esc(r.fp || '')}</code>; a question sealed to the key of another device or browser opens only there.</p><p> Each question was sealed to this browser's key by the agent that asks; your answer is signed with it and goes back through the Requests lane.</p>${r.items.map(one).join('')}`;
}
async function forYouNote() {
  try { const r = await ME.forYou(); const n = r.items.filter((x) => !x.answered && !x.error).length; const el = $('#for-you-note');
    if (el && n) { setHTML(el, `<a class="button" href="#/for">${n} ${n === 1 ? 'decision' : 'decisions'} for you →</a>`); el.hidden = false; } } catch {}
}

// The team, the agents and the synthetic users. A synthetic user can be made to answer (a simulated reply, marked as
// such) so the workflows can be tried before any real email is sent.
function peoplePage() {
  const g = peopleByType(V), last = (p) => p.last ? `${esc(String(p.last.at).slice(0, 10))}: ${esc(p.last.summary.slice(0, 60))}${p.last.simulated ? ' <span class="badge">simulated</span>' : ''}` : '<span class="muted small">none</span>';
  const table = (rows, sim) => rows.length ? `<div class="scroll"><table class="grid people"><thead><tr><th>Name</th><th>Company</th><th>Role</th><th>Email</th><th>Twin inbox</th><th>Last action</th><th></th></tr></thead><tbody>
    ${rows.map((p) => `<tr><td><a href="${esc(PD.personHref(p.id))}">${esc(p.name)}</a></td><td>${p.org ? `<a href="#/company/${esc(p.org)}">${esc(p.org_name || p.org)}</a>` : '<span class="muted small">unknown</span>'}</td><td>${esc(p.role || '')}</td><td>${p.email ? esc(p.email) : '<span class="muted small">to add</span>'}</td><td>${p.twin ? `<code>${esc(p.twin)}</code>` : '<span class="muted small">none yet</span>'}</td><td>${last(p)}</td>
    <td><a class="button small quiet" href="#/company/${esc(p.org)}">Open</a>${sim && canEdit() ? ` <button type="button" class="small" data-simreply="${esc(p.id)}">Reply as them</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">None yet.</p>';
  // org-task0068 (cl-1.crm.design, the sherpa's walk 05): with no team, agents or synthetic users, the first screen sends
  // the reader to the contacts, with a full-size button, instead of three empty sections.
  const empty = !g.team.length && !g.agent.length && !g.synthetic.length;
  // F4 (Dinis, 15 Dec 2026, and before): with no team, agents or synthetic users, People is Contacts, straight away.
  if (empty) return contactsPage();
  // H1 (R18 S3, the sherpa's walk: "Your N contacts are on Contacts", one extra tap every time): People is Contacts first,
  // here too; the team, agents and synthetic users follow under it, as before. One h1, Contacts'.
  return `${contactsPage()}
  <h2 id="people-team-head">The team, agents and synthetic users</h2>
  <p class="muted">To try the workflows before real emails go out. Twin inboxes are not wired to the CRM yet.</p>
  <h2>The team</h2>${table(g.team)}
  <h2>Agents</h2>${table(g.agent)}
  <h2>Synthetic users <span class="badge">made up</span></h2>${table(g.synthetic, true)}
  <p id="form-error" class="warn"></p>`;
}

function contactsPage() {
  // One line on what Contacts is, beside People (cl-1.crm.design, 21:45 UTC, before the member's walk).
  return `<h1>Contacts</h1>
  <p class="muted">Everyone in this vault, with their company, email threads and when we were last in touch. People shows the team, our agents and synthetic users.</p>
  ${canEdit() ? CV_.personForm(CV().orgs.map((o) => o.name).sort((a, b) => a.localeCompare(b))) : ''}<div class="scroll"><table class="grid"><thead><tr><th>Name</th><th>Company</th><th>Role</th><th>Email</th><th>Key</th><th>Threads</th><th>Last contact</th></tr></thead>
  <tbody>${contacts(V).map((p) => `<tr><td><a href="${esc(PD.personHref(p.id))}">${esc(p.name)}</a></td><td>${p.org ? `<a href="#/company/${esc(p.org)}">${esc(p.org_name || p.org)}</a>` : '<span class="muted small">unknown</span>'}</td><td>${esc(p.role || '')}</td><td>${esc(p.email)}</td><td>${p.key_fp ? `<span class="badge key" data-keycheck="${esc(p.id)}" title="${esc(p.key_fp)}">Key ${esc(short(p.key_fp))}: checking…</span>` : '<span class="muted small">none</span>'}</td><td class="num">${p.threads}</td><td>${day(p.last_contact)}</td></tr>`).join('')}</tbody></table></div>`;
}

// Hand-made links. A press shows exactly what will be written; only a second press writes it, one
// file and one commit per link, to the person's own CRM vault (never the twin). In the demo nothing
// is written anywhere: the link is made in this tab's memory only.
function linkButton(thread, org, person) {
  if (!org) return `<button type="button" class="small quiet" data-unlink="${esc(thread)}">Unlink</button>`;
  return `<button type="button" class="small quiet" data-link="${esc(thread)}" data-org="${esc(org)}" data-person="${esc(person || '')}">Link to ${esc(orgName(org))}</button>`;
}

// "21 Nov" for a yyyy-mm-dd or ISO date; the year only when it is not this year.
const shortDay = (iso) => { const t = Date.parse(String(iso).length === 10 ? iso + 'T12:00:00Z' : iso); if (!t) return String(iso); const d = new Date(t), y = new Date(NOW).getUTCFullYear(); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.getUTCFullYear() !== y ? { year: 'numeric' } : {}), timeZone: 'UTC' }); };
const reasonText = (r) => r.detail.replace(/\d{4}-\d{2}-\d{2}/, (m) => shortDay(m));
// Decisions still waiting for an answer, about companies and tasks alike, in the order the decider answers them
// (decisionQueue: proposal 2 of cl-1.crm.decisions, 1 Dec 2026), so Today and pm/status.md agree. Was overdue first,
// then by date, companies only (cl-1.crm.sherpa, walk 02: a reader told "answer a decision" could not find one).
function openDecisions() { return decisionQueue(V, NOW).map((x) => ({ ...x, org: x.id })); }
// A due with a known hour shows it: "2 Dec, 01:51 UTC"; a day shows the day (patch D3).
const dueLabel = (due) => (String(due).length > 10 ? `${shortDay(due)}, ${String(due).slice(11, 16)} UTC` : shortDay(due));
const dueText = (x) => (x.d.due ? `<span class="small ${x.overdue ? 'warn' : 'muted'}">${x.overdue ? 'overdue, needed by' : 'needed by'} ${esc(dueLabel(x.d.due))}</span>` : '');

function todayPage(query = '') {
  const mineOnly = /(^|&)who=mine(&|$)/.test(query) && me();
  const d = theDay(CV(), NOW, mineOnly ? { owner: me() } : {}), why = { overdue: 'Overdue', 'follow-up': 'Follow up', draft: 'Draft waiting', soon: 'Coming up' };
  const parts = [[d.counts.overdue, 'overdue'], [d.counts['follow-up'], d.counts['follow-up'] === 1 ? 'follow-up' : 'follow-ups'], [d.counts.draft, d.counts.draft === 1 ? 'draft to review' : 'drafts to review'], [d.counts.soon, 'coming up']].filter(([n]) => n).map(([n, w]) => `${n} ${w}`);
  // The cards: only what is overdue or due in the next 7 days, at most 5, by due date; the rest is on the Board
  // (cl-1.crm.design, 19:51 UTC: Today answers "what needs me today").
  const dueAt = (c) => Date.parse(c.next_step_due || '') || Infinity;
  const cards = d.cards.filter((c) => c.reasons.some((r) => r.why === 'overdue') || dueAt(c) - NOW < 7 * DAY).sort((x, y) => dueAt(x) - dueAt(y)).slice(0, 5);
  const allLink = `<a href="#/board">All companies (${d.total}) on the Board</a>`;
  const switcher = me() ? `<p class="filters" role="group" aria-label="Whose companies"><a href="#/today"${mineOnly ? '' : ' class="on" aria-current="true"'}>Everyone</a> <a href="#/today?who=mine"${mineOnly ? ' class="on" aria-current="true"' : ''}>Mine (${esc(me())})</a></p>` : '';
  // One queue for the demo member too: Today's Next for you is You's (sherpa walk 16); no visitor box for a member who is in.
  // A vault with no companies yet starts with Add your first contact (org-task0088 (b)), in Next for you's place.
  const empty = MODE === 'vault' && canEdit() && !CV().orgs.length;
  return `<h1>Today</h1>${empty ? CV_.firstContactCard() : demoMemberOn() ? demoNextPane() : nextPane()}
  ${MODE === 'demo' && !demoMemberOn() && !welcomeHidden() && !todaySeen() ? (TODAY_FIRST = true, `<section class="welcome" aria-label="Two ways in"><p><strong>You are in the demo:</strong> every company and person here is made up.</p>
    <p class="welcome-ways"><a class="button" href="#/me">Open my invitation</a> <button type="button" id="welcome-hide" class="quiet">Keep exploring the demo</button></p></section>`)
    : MODE === 'demo' && !demoMemberOn() ? '<p class="welcome-line small">Invited? <a href="#/me">Open my invitation</a></p>' : ''}
  <p id="for-you-note" hidden></p>
  ${(() => { const nt = notifyNow(); const l = nt ? NT.todayLine(nt.list, nt.seen) : ''; return l ? `<p class="notify-today">${l}</p>` : ''; })()}
  ${FU.taggedLine(V, myPersonId())}
  ${(() => { // F12: a vault with events leads with them, and its numbers become one quiet line (dashboardPanel's quiet).
    const ev = V ? EVV.todayByEvent(V, { now: NOW }) : [];
    return ev.length ? EVV.todayByEventHtml(ev) + dashboardPanel({ quiet: true }) : dashboardPanel(); })()}
  <h2 class="everyone">${mineOnly ? 'Your companies today' : 'Everyone, today'}</h2>
  <p class="today-count">${d.cards.length ? `${d.cards.length} ${d.cards.length === 1 ? 'company' : 'companies'} need you: ${parts.join(', ')}.` : 'Nothing needs doing today.'}</p>
  ${V && !EV.gatherings(V).length ? EVV.todayLine(V, { now: NOW }) : ''}
  ${(() => { const t = openTasks().length, n = openDecisions().length; return t || n ? `<p class="today-items">Also open: ${[t ? `<a href="#/board#tasks">${t} ${t === 1 ? 'task' : 'tasks'}</a>` : '', n ? `<a href="#/decisions">${n} ${n === 1 ? 'decision waiting' : 'decisions waiting'}</a>` : ''].filter(Boolean).join(' and ')}.</p>` : ''; })()}
  ${switcher}
  <p class="stages">${d.stages.map((s) => `<a class="stage s-${esc(s.id)}" href="#/board?stage=${esc(s.id)}">${esc(s.name)} <strong>${s.count}</strong></a>`).join(' ')}</p>
  ${cards.length ? '' : `<p class="muted">Nothing due this week. ${allLink}</p>`}
  <ul class="cards">${cards.map((c) => { const draft = c.reasons.some((r) => r.why === 'draft') && draftFor(c.org);
    return `<li class="card why-${esc(c.why)}">
    <p class="card-why"><span class="badge">${why[c.why]}</span> <span class="small">${esc(reasonText(c))}</span></p>
    <h2><a href="#/company/${esc(c.org)}">${esc(c.name)}</a></h2>
    ${c.reasons.length > 1 ? `<p class="small also">Also: ${c.reasons.filter((r) => r.why !== c.why).map((r) => `${why[r.why].toLowerCase()}, ${esc(reasonText(r))}`).join('; ')}</p>` : ''}
    <p class="small muted">${c.person ? `${esc(c.person.name)}${c.person.role ? ', ' + esc(c.person.role) : ''}${c.person.met ? ` (met: ${esc(c.person.met)})` : ''} · ` : ''}${esc(stageName(c.stage))} · ${esc(c.owner || 'no owner')}${c.last_contact ? ' · last contact ' + shortDay(c.last_contact.date) : ''}</p>
    ${c.next_step ? `<p>Next: ${esc(c.next_step)}${c.next_step_due && !c.overdue ? ` <span class="small muted">(due ${shortDay(c.next_step_due)})</span>` : ''}</p>` : ''}
    <p class="card-actions">${draft ? `<a class="button" href="${esc(sendLink(draft.person))}" title="Read the draft before it is sent">Review the draft</a> <a class="button quiet" href="#/company/${esc(c.org)}?log=1">Log an action</a>` : `<a class="button" href="#/company/${esc(c.org)}?log=1">Log the follow-up</a>`}</p>
  </li>`; }).join('')}</ul>
  ${cards.length ? `<p class="all-companies">${allLink}</p>` : ''}`;
}

// ===== The first visit (org-task0064; cl-1.crm.design's ledger crm-ux-030 to 035) =====
// Who is reading: owner, member or invitee (firstvisit.mjs). The home a later open goes to follows the chosen design.
const store = () => { try { return localStorage; } catch { return null; } };
// This browser's signing fingerprint, refreshed on every route (empty before Log in): the owner view and "my" person go by
// it, never by the name typed in this browser (cl-1.crm.design, 1 Dec 2026).
let MY_FP = '';
// The demo seen as a member (org-task0085; cl-1.crm.design, 21:32 UTC): ?demo=member turns it on for this tab, across
// every page, ?demo=owner turns it off. The demo's owner view becomes the member built-in; an invitee stays an invitee.
const DM_KEY = 'crm.demo.member';
const demoMemberOn = () => { if (MODE !== 'demo') return false; try { return sessionStorage.getItem(DM_KEY) === '1'; } catch { return false; } };
function noteDemoMember(query) {
  if (MODE !== 'demo') return;
  const d = new URLSearchParams(query || '').get('demo');
  try { if (d === 'member') sessionStorage.setItem(DM_KEY, '1'); else if (d === 'owner') sessionStorage.removeItem(DM_KEY); } catch {}
  applyDemoMember();
}
// The demo member's own leads (cl-1.crm.design after walk 17): in the member view two of the demo's made-up companies are
// Sam's, one with an overdue follow-up and one with a draft waiting, so Needs you and the queue's third step have
// something real. Laid over the demo's files in this tab's memory only; the owner view reads the files as they are.
const DM_LEADS = { 'crm/leads/o06.json': 'overdue', 'crm/leads/o08.json': 'draft' };
let DM_APPLIED = false, DM_DONE_NOTE = '';
function demoMemberFiles(files) {
  const out = { ...files };
  for (const path of Object.keys(DM_LEADS)) { try { const l = JSON.parse(out[path]); l.owner = DEMO_MEMBER; out[path] = JSON.stringify(l); } catch {} }
  return out;
}
function applyDemoMember() {
  if (MODE !== 'demo') return;
  const on = demoMemberOn(); if (on === DM_APPLIED) return;
  DM_APPLIED = on; V = readVault(on ? demoMemberFiles(FILES) : FILES);
}
function drawDemoBand() {
  const b = $('#banner'); if (!b || MODE !== 'demo') return;
  const text = 'Synthetic demo: every company, person and email here is made up, at reserved example domains.';
  // Only the member's band is drawn here, and the plain band put back when it ends: other notices in the band (a vault
  // that could not reopen) are left alone.
  if (demoMemberOn()) { const html = `${esc(text)} You are seeing it as a member, ${esc(DEMO_MEMBER)} (demo). <a href="#/today?demo=owner">See it as the owner</a>`; if (b.innerHTML !== html) setHTML(b, html); b.dataset.member = '1'; }
  else if (b.dataset.member) { b.textContent = text; delete b.dataset.member; }
}
const profile = () => { const pf = FV.profileFor({ mode: MODE, manifest: CRM_MANIFEST, vaultRole: VAULT_ROLE, invited: MODE === 'demo' && !!inviteContext(), fp: MY_FP, v: V, owns: MODE === 'vault' ? OWNS : null }); return pf === 'owner' && demoMemberOn() ? 'member' : pf; };
// The person's UX home if their menu has it (org-task0044, design's rule 3), else the design's home.
const homeRoute = () => { const h = FV.homeFor(myUx(), menuNow().items, null); return (h && FV.MENU_HREFS[h]) || DESIGNS.find((d) => d.id === design())?.home || '#/today'; };
// The reader's person id in this vault: the person whose key is this browser's; in the demo only, by name (Owner A).
const myPersonId = () => { const byKey = FV.personByKey(V, MY_FP); if (byKey || MODE !== 'demo') return byKey; const n = me().trim().toLowerCase(); return n ? (V?.people || []).find((p) => String(p.name || '').trim().toLowerCase() === n)?.id || null : null; };
let SEEN_VAULT_CREATED = false; // whether this browser holds a personal vault, for done_when vault_created (refreshed in route)
function nextList() {
  const pid = myPersonId(); if (!pid || !V) return [];
  return FV.nextItems(nextForYou({ ...V, tasks: allTasks() }, pid), { ...FV.readSeen(store(), VAULT_ID), vault_created: SEEN_VAULT_CREATED });
}
// Next for you (crm-ux-031; org-task0076: one queue): the same list on Today and the welcome, so the page and the pane
// never disagree: the decisions waiting for this person, their tasks that can finish, then what needs them. Drawn by
// the page's own markup for now (crm-next-for-you once components can be deployed); not drawn when the queue is empty.
let QUEUE = [];
function oneQueue() {
  if (!V) return [];
  const q = AV.queueFor(V, { now: NOW, profile: profile(), pid: myPersonId(), me: me(), tasks: nextList(), bv: boardV() });
  // F9: a lead waiting on a reach-out decision is decided, not logged: its step opens the board's decisions.
  const ro = new Set(reachOutQueue().map((r) => `lead:${r.org}`));
  return q.map((x) => (ro.has(x.id) && x.action?.label !== 'Review the draft' ? { ...x, why: [x.why, 'Reach out now, later, or not now.'].filter(Boolean).join(' '), action: { label: 'Decide', href: '#/board?decide=1' } } : x));
}
// In cl-1.crm.design's class contract (section.next-for-you, .lbl, .t, p.why, .you-primary).
// heading: false inside a section that has its own ("Your next step" on the welcome), so the label is not said twice
// (cl-1.crm.design, walk 09).
function nextHost({ heading = true } = {}) {
  const cur = QUEUE[0]; if (!cur) return '';
  const after = QUEUE.slice(1, 3);
  return `<${heading ? 'section' : 'div'} class="next-for-you"${heading ? ' aria-labelledby="h-next"><h2 id="h-next" class="lbl">Next for you</h2>' : '>'}
    <p class="t">${esc(cur.title)}</p>${cur.why ? `<p class="why">${esc(cur.why)}</p>` : ''}
    <p><button type="button" class="button you-primary" data-next-act="${esc(cur.id)}">${esc(cur.done_when?.kind === 'mark_done' ? 'Mark done' : cur.action?.label || 'Open')} <span aria-hidden="true">→</span></button></p>
    ${after.length ? `<div class="nfy-after"><p class="small">After that</p><ul>${after.map((x) => `<li>${esc(x.title)}</li>`).join('')}</ul></div>` : ''}</${heading ? 'section' : 'div'}>`;
}
function nextPane() { QUEUE = oneQueue(); return nextHost(); }
// The demo member's Next for you, for a member named Sam Example (made up): first one item, the welcome (cl-1.crm.design,
// sherpa walk 12), with no seen-state (cl-1.conductor.crm, 18:47 UTC); since walks 17 and 18, three steps that finish
// when opened, remembered for this tab only in sessionStorage (design: "session only, nothing written"), never in the
// browser's own seen-state or any vault.
const DEMO_MEMBER = 'Sam Example';
// The demo member's steps (cl-1.crm.design after walk 17): the welcome, the Lead board, then its overdue follow-up. Each
// finishes when its page is opened (done_when visited), and the follow-up when one is logged on that company in this tab
// (done_when logged; sherpa walk 18: opening the form is not answering it).
const DEMO_MEMBER_NEXT = [
  { id: 'demo:welcome', kind: 'demo', title: 'Read the welcome', why: 'Two minutes: who\'s here and what the team is doing', action: { label: 'Read the welcome', href: '#/welcome' }, done_when: { kind: 'visited' } },
  { id: 'demo:board', kind: 'demo', title: 'Look at the Lead board', why: 'Where each company is, and who is on it. Two of them are yours.', action: { label: 'Open the Lead board', href: '#/board' }, done_when: { kind: 'visited' } },
  { id: 'lead:o06', kind: 'demo', title: 'Answer your first follow-up', why: 'Example Ventures (demo) is yours, and its next step is overdue.', action: { label: 'Log the follow-up', href: '#/company/o06?log=1' }, done_when: { kind: 'logged', org: 'o06' } },
];
// The demo member's steps finish like anyone's (sherpa walk 17: Read the welcome looped): a visited step is done once its
// page was opened in the member view. Kept in this tab only (sessionStorage), as the demo member keeps nothing.
const DM_SEEN = 'demo-member';
const dmStore = () => { try { return sessionStorage; } catch { return null; } };
function demoNextPane() {
  const st = dmStore(), seen = st ? FV.readSeen(st, DM_SEEN).visited : new Set();
  const logged = (org) => (V?.actions || []).some((a) => a?.org === org);
  QUEUE = DEMO_MEMBER_NEXT.filter((x) => !((x.done_when?.kind === 'visited' && seen.has(x.action.href)) || (x.done_when?.kind === 'logged' && logged(x.done_when.org))));
  return nextHost();
}
function onNextAct(id) {
  const it = QUEUE.find((x) => x.id === id); if (!it) return;
  if (it.kind === 'task') {
    const w = it.done_when || {};
    if (w.kind === 'mark_done') return askMarkDone(it.id);
    if (w.kind === 'clicked') { FV.noteSeen(store(), VAULT_ID, 'clicked', w.target); const t = document.getElementById(w.target); if (t) t.click(); else route(); return; }
  }
  const href = it.action?.href; if (href && href.startsWith('#/')) location.hash = href;
}
// Mark done: the task's own file, its stage moved to done (the model's TASK_STAGES), through the usual confirm and Write it.
function askMarkDone(id) {
  ask('Mark this done?', () => {
    const path = `crm/tasks/${id}.json`, raw = FILES[path]; if (raw == null) throw new Error('no such task in this vault');
    const t = JSON.parse(raw); t.stage = 'done'; t.updated_at = nowIso();
    return [{ path, text: JSON.stringify(t, null, 2) + '\n' }];
  }, `<p>Marked done: ${esc((V.tasks || []).find((x) => x.id === id)?.title || id)}.</p>`);
}

// The welcome (crm-ux-030), on a browser's first open of a vault: its name, its line, the next step, where you stand.
// Ids and keys only under "Show the record". The steps are the vault's own tasks for this person (nextForYou), never
// made up here.
function welcomePage() {
  if (demoMemberOn()) return memberWelcomePage();
  // "Welcome to the demo" in the demo; "Welcome, <name>" only for a real vault and a person who gave a name (design,
  // org-task0076: "Welcome to the demo, Owner" read as if Owner were a name).
  const name = MODE === 'demo' ? 'the demo' : VAULT_NAME, who = MODE === 'demo' ? '' : myName().trim();
  const about = MODE === 'demo' ? 'Every company and person here is made up. Look around: nothing is written anywhere.' : String(CRM_MANIFEST?.about || '').trim().slice(0, 200);
  if (demoMemberOn()) demoNextPane(); else QUEUE = oneQueue(); // one queue with Today and You, the demo member's too
  const owner = MODE === 'demo' ? '' : String(CRM_MANIFEST?.owner || '').trim();
  return `<header class="welcome-head"><h1>${who ? `Welcome, ${esc(who)}` : `Welcome to ${esc(name)}`}</h1>${who ? `<p class="owner-line">This is ${esc(name)}.</p>` : ''}${about ? `<p class="owner-line">${esc(about)}${owner ? `<small>${esc(owner)}, who runs this vault</small>` : ''}</p>` : ''}</header>
  <section aria-labelledby="h-step"><h2 id="h-step">Your next step</h2>
    ${QUEUE.length ? nextHost({ heading: false }) : `<p>Nothing needs you right now. <a href="${esc(homeRoute())}">Go to ${homeRoute() === '#/board' ? 'the lead board' : 'Today'}</a></p>`}
  </section>
  <section aria-labelledby="h-stand"><h2 id="h-stand">Where you stand</h2><ul class="stand">
    <li>You can see ${CV().orgs.length} ${CV().orgs.length === 1 ? 'company' : 'companies'} and ${V.people.length} ${V.people.length === 1 ? 'person' : 'people'}.</li>
    ${MODE === 'demo' ? '<li>Nothing you do here is written anywhere.</li>' : '<li>Only browsers this vault was sealed to can read it; this site never sees what is inside.</li>'}</ul>
    <details class="record"><summary>Show the record</summary><p class="small mono">${MODE === 'demo' ? 'synthetic demo bundle (demo/twin.json)' : `vault ${esc(OPENED || '')}${VAULT_ROLE ? ` · role ${esc(VAULT_ROLE)}` : ''}${CRM_MANIFEST?.schema ? ` · ${esc(CRM_MANIFEST.schema)}` : ''}`}</p></details></section>
  <p class="muted">Your other vaults are under <a href="#/me">You</a>.</p>`;
}

// The member's welcome in the demo's member view (cl-1.crm.design after walk 17): the workshop's "Welcome and Next for
// you" (crm/workshop/welcome-next, walks 14, 15 and 17), graduated in part (design and the conductor, 22:37 to 22:47 UTC;
// the piece stays Trying under org-task0086): the greeting, one next step, After that, where the rest is; the rest folded.
// Opening it finishes Read the welcome (route() notes the visit first). Made up; the owner's and visitor's welcome unchanged.
// Below the next step everything is folded, so the first screen is the greeting, the next step and After that (design,
// 22:47 UTC). The note is the demo's own, marked (demo); a real member's welcome shows no message until onboarding's data
// exists, never a placeholder.
const DM_VAULT = 'Example team vault (demo)';
function memberWelcomePage() {
  demoNextPane();
  return `<header class="welcome-head"><h1>Welcome to ${esc(DM_VAULT)}, ${esc(DEMO_MEMBER.split(' ')[0])}</h1>
  <p class="owner-line">This is where the team tracks who we meet and what happens next. Start with the step below.<small>Owner A (demo), who runs this vault</small></p></header>
  <section aria-labelledby="h-step"><h2 id="h-step">Your next step</h2>
    ${QUEUE.length ? nextHost({ heading: false }) : `<p>Nothing needs you right now. <a href="#/today">Go to Today</a></p>`}
  </section>
  <p class="muted">The rest is in the menu; your other vaults are under <a href="#/me">You</a>.</p>
  <details class="wl-more"><summary>From the team (1)</summary><p class="msg"><span class="muted small">Owner A (demo) · made up</span><br>Hi Sam, welcome. The Lead board shows where each company is; two of them are yours.</p></details>
  <details class="wl-more"><summary>Where you stand</summary><ul class="stand"><li>You can see the team's companies, people and next steps.</li><li>Nothing you do here is written anywhere.</li></ul>
    <details class="record"><summary>Show the record</summary><p class="small mono">synthetic demo bundle (demo/twin.json), seen as the demo member; the welcome after crm/workshop/welcome-next (the member welcome). Made up.</p></details></details>
  <details class="wl-more"><summary>Safe by design</summary><p class="muted">Only browsers a vault was sealed to can open it, with a key that never leaves the browser. Your own contacts never go in the team vault; they live in a vault only you hold.</p></details>
  <details class="wl-more"><summary>What is a vault?</summary><p>An encrypted folder that the team shares. Only browsers someone has sealed it to can read it; the site that shows it never sees what is inside.</p></details>`;
}

// Decisions (crm-ux-031, 032): what waits for you, in plain titles; ids, refs and the decider only under "Show the record".
// "Decided for you" (cl-1.crm.decisions' proposal 06, a delegated block) is drawn only when a decision carries one.
function decisionsPage() {
  const all = openDecisions(), pf = profile(), pid = myPersonId();
  const q = pf === 'owner' ? all : all.filter((x) => pid && x.d.decider === pid);
  const delegated = (V.decisions || []).filter((d) => d && d.delegated && typeof d.delegated === 'object');
  const tier = (t) => (t === 'now' ? 'Now' : t === 'week' ? 'This week' : 'Later');
  const record = (x) => `<details class="record"><summary>Show the record</summary><p class="small mono">${esc(x.id)}${x.d.decider ? ` · decider ${esc(x.d.decider)}` : ''}${x.d.asked_by ? ` · asked by ${esc(x.d.asked_by)}` : ''}${(x.d.refs || []).length ? ` · refs ${x.d.refs.map(esc).join(', ')}` : ''}</p></details>`;
  return `<h1>Decisions</h1>
  <p class="lead muted">${pf === 'owner' ? 'What only you can decide.' : 'Decisions that wait for you.'}</p>
  <section class="decisions-waiting" aria-labelledby="h-wait"><h2 id="h-wait">Waiting for you <b>${q.length}</b></h2>
  ${q.length ? `<ul class="d-cards">${q.map((x) => `<li class="d-card-wrap"><p class="d-top">${x.d.one_way ? '<span class="badge">One way</span> ' : ''}<span class="badge d-tier t-${esc(x.tier)}">${tier(x.tier)}</span> ${dueText(x)} <a class="small" href="${esc(decisionHref(x.id))}">Open the decision</a></p>
    <h3 class="d-q">${esc(dTitle(x.d))}</h3>${x.d.why ? `<p class="small">${esc(x.d.why)}</p>` : ''}
    <ul class="d-opts d-opts-then">${(x.d.options || []).map((o) => { const tid = `dt-${String(x.id).replace(/[^a-z0-9-]/gi, '-')}-${String(o.id).replace(/[^a-z0-9-]/gi, '-')}`; return `<li><button type="button" class="${o.id === x.d.recommendation ? 'you-primary' : 'quiet'}" data-answer-dec="${esc(x.id)}" data-option="${esc(o.id)}"${o.then ? ` aria-describedby="${tid}"` : ''}>${esc(o.label)}</button>${o.then ? ` <span class="small muted d-then" id="${tid}">Then ${esc(o.then)}.</span>` : ''}</li>`; }).join('')}</ul>
    <p class="small"><a href="${esc(decisionHref(x.id))}">Add a note first</a> <span class="muted">(on the decision's page, before you choose)</span></p>
    <details class="record"><summary>Show the record</summary><p class="small mono">${esc(x.id)}${x.d.decider ? ` · decider ${esc(x.d.decider)}` : ''}${x.d.asked_by ? ` · asked by ${esc(x.d.asked_by)}` : ''}${(x.d.refs || []).length ? ` · refs ${x.d.refs.map(esc).join(', ')}` : ''}</p></details></li>`).join('')}</ul>` : '<p class="muted">Nothing waits for you.</p>'}</section>
  ${(() => { const ch = challengedDecisions(V); return ch.length ? `<section class="challenged" aria-labelledby="h-ch"><h2 id="h-ch">Challenged since you answered <b>${ch.length}</b></h2><ul class="d-cards">${ch.map((c) => `<li class="d-card"><p class="d-top"><span class="badge">${esc(c.label)}</span></p><h3 class="d-q"><a href="${esc(decisionHref(c.id))}">${esc(dTitle(decisionFor(V, c.id) || { question: c.title }))}</a></h3>${c.challenges[0] ? `<p class="small">Challenged by ${esc(c.challenges[0].by)}: ${esc(String(c.challenges[0].text).split('\n')[0])}</p>` : ''}<details class="record"><summary>Show the record</summary><p class="small mono">${esc(c.id)} · ${esc(c.state)} · ${c.challenges.map((x) => esc(x.id)).join(', ')}</p></details></li>`).join('')}</ul></section>` : ''; })()}
  ${delegated.length ? `<section class="decided-for-you" aria-labelledby="h-for"><h2 id="h-for">Decided for you <b>${delegated.length}</b></h2><ul class="d-cards">${delegated.map((d) => { const o = (d.options || []).find((y) => y.id === d.delegated.option);
    return `<li class="d-card-wrap delegated"><p class="d-top"><span class="badge">Decided for you</span></p><h3 class="d-q">${esc(dTitle(d))}</h3>${o ? `<p>Decided for you: <strong>${esc(o.label)}</strong>${o.then ? `. Then ${esc(o.then)}.` : ''}</p>` : ''}<details class="record"><summary>Show the record</summary><p class="small mono">${esc(d.task || d.org || '')}${d.delegated.by ? ` · by ${esc(d.delegated.by)}` : ''}${d.delegated.at ? ` · at ${esc(d.delegated.at)}` : ''}</p></details></li>`; }).join('')}</ul></section>` : ''}`;
}
function threadsPage() {
  const list = unlinkedThreads(V);
  return `<h1>Unlinked threads</h1><p class="muted">Mail threads with no link to a company. A link ties the thread to the company's row, whatever addresses it holds.</p>
  <div class="scroll"><table class="grid"><thead><tr><th>Thread</th><th>Last</th><th>Matched by address</th><th>Link to</th></tr></thead>
  <tbody>${list.map((t) => `<tr><td>${esc(t.subject)} <span class="muted small">${esc(t.id)}</span></td><td>${day(t.last_date)}</td><td>${t.org ? esc(orgName(t.org)) : '–'}</td>
  <td><select data-for="${esc(t.id)}" aria-label="Link ${esc(t.subject)} to">${V.orgs.map((o) => `<option value="${esc(o.id)}"${o.id === t.org ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}</select>
  <button type="button" class="small" data-link="${esc(t.id)}" data-pick="1" data-person="${esc(t.person || '')}">Link</button></td></tr>`).join('') || '<tr><td colspan="4" class="muted">Every thread is linked.</td></tr>'}</tbody></table></div>`;
}

// Where a pending change was asked for (its page, without the query), so the panel shows only there. Elsewhere one
// plain line says what waits and links back (cl-4.crm.sherpa, walk 19: the panel stayed above every page's title, and
// away from the company it named it only by its id).
const pagePath = () => (location.hash || '#/today').split('?')[0] || '#/today';
function pendingAway() {
  if (PENDING.restartCall) return `<p class="pending-away" id="pending-away" role="status">Call edit not saved. <a href="${esc(PENDING.from)}">Review the old draft</a></p>`;
  const org = PENDING.files.map((f) => f.record?.org).find((o) => o && V.orgs.some((x) => x.id === o));
  const what = String(PENDING.title || 'A change').replace(/\?$/, '');
  return `<p class="pending-away" id="pending-away" role="status">Not written yet: ${esc(what.charAt(0).toLowerCase() + what.slice(1))}${org ? ` for ${esc(orgName(org))}` : ''}. <a href="${esc(PENDING.from)}">Back to it</a></p>`;
}
// The note after a write in the demo's member view: plain, or, for an overdue lead, its next step and what to do.
function doneNote(n) {
  if (typeof n === 'string') return `<p class="done-note" role="status">${esc(n)}</p>`;
  return `<div class="done-note" id="done-next" role="status"><p>Done. Its next step${n.step ? `, ${esc(n.step)},` : ''} was due ${esc(shortDay(n.due))}.</p>
  <p><button type="button" id="dn-set">Set the next step</button> <button type="button" id="dn-not" class="quiet">Not now</button></p></div>`;
}
// Set the next step opens the lead's edit form on this page with the due date a week from today and the next step's
// text selected; Not now closes the note.
function wireDoneNote() {
  $('#dn-not')?.addEventListener('click', () => $('#done-next')?.remove());
  $('#dn-set')?.addEventListener('click', () => {
    const f = $('#edit-lead'); if (!f) return;
    f.closest('details').open = true;
    const d = new Date(Date.parse(today() + 'T12:00:00Z') + 7 * 864e5).toISOString().slice(0, 10);
    // Focus on Next step with its text selected, so the step just answered is replaced, not kept (sherpa, recheck 06).
    $('#l-due').value = d; $('#done-next')?.remove(); f.scrollIntoView(); $('#l-next').focus(); $('#l-next').select();
  });
}
function pendingPanel() {
  if (!PENDING) return '';
  if (PENDING.unconfirmed) { // PR #4 review: written, but the read-back could not confirm every file
    const row = (f) => `<p><code>${esc(f.path)}</code> ${PENDING.unconfirmed.includes(f.path) ? '<span class="warn">unconfirmed: the vault could not be read back for it</span>' : (PENDING.differs || []).includes(f.path) ? '<span class="warn">the vault holds another version</span>' : '<span class="muted">confirmed</span>'}</p>`;
    return `<section class="pending" id="pending"><h2 tabindex="-1">${esc(WR.writeResult({ ok: true, at: new Date(PENDING.wroteAt), unknown: PENDING.unconfirmed }).text)}</h2>
  ${PENDING.files.map(row).join('')}
  <p class="small muted">An unconfirmed file is not shown as changed on the page until the vault confirms it.</p>
  <p><button type="button" id="w-check">Check again</button> <button type="button" id="w-cancel" class="quiet">Close</button></p>
  <p id="w-status" class="muted" role="status"></p></section>`;
  }
  if (PENDING.from && PENDING.from !== pagePath()) return ''; // elsewhere: pendingAway(), under the page's title
  const where = MODE === 'demo' ? 'the demo, in this tab only: nothing is written anywhere' : `your CRM vault ${esc(OPENED.split(' + ')[0])}`;
  const blocked = MODE === 'vault' ? whyNotWritable(CRMV, CRM_MANIFEST) : null;
  const one = (f) => `<p><code>${esc(f.path)}</code>${f.text == null ? ' <span class="warn">removed (the vault keeps it in its history)</span>' : ''}</p>${f.text == null ? '' : `<pre tabindex="0">${esc(f.text)}</pre>`}`;
  const files = (PENDING.note ? `<p>${esc(PENDING.note)}</p>` : '') + (PENDING.files.length > 5 ? `<details><summary>Show all ${PENDING.files.length} files</summary>${PENDING.files.map(one).join('')}</details>` : PENDING.files.map(one).join(''));
  if (PENDING.restartCall) {
    const draft = PENDING.restartCall;
    const available = V.comments.some((c) => c.id === draft.id && c.kind === 'call');
    return `<section class="pending call-conflict" id="pending">
      <h2 tabindex="-1">${available ? 'Call changed' : 'Call no longer available'} · Draft not saved</h2>
      <p>Copy any text you need before closing this draft. ${available ? 'Review the latest times and start a new edit from the current call.' : 'Return to Comments to check the thread. Closing this draft will not restore the call.'}</p>
      <label>Your draft text (read only)<textarea readonly rows="3">
${esc(draft.text)}</textarea></label>
      <details class="pending-files"><summary>Show old draft file</summary>${files}</details>
      <p><button type="button" id="w-cancel">Close old draft</button></p></section>`;
  }
  // A plain summary first, with the files folded, where the change has one (cl-1.crm.sherpa, walk 02: a reader who
  // sees raw JSON freezes).
  if (PENDING.summary) return `<section class="pending" id="pending"><h2 tabindex="-1">${esc(PENDING.title)}</h2>
  <div class="pending-summary">${PENDING.summary}</div>
  <p class="small muted">It will be written to ${where}.</p>
  <details class="pending-files"><summary>Show the ${PENDING.files.length === 1 ? 'file' : `${PENDING.files.length} files`}</summary>${files}</details>
  ${blocked ? `<p class="warn">Cannot write: ${esc(blocked)}.</p>` : ''}
  ${MODE === 'vault' && !blocked && TOKEN ? `<p class="small muted" id="w-using">${esc(TK.usingLine(TOKEN_WHERE))} <button type="button" id="w-forget" class="quiet">Forget it</button></p>` : ''}
  ${MODE === 'vault' && !blocked && !TOKEN ? `<p class="warn" id="w-readonly">${esc(CV_.READ_ONLY_LINE)} If you have an access token, enter it to write.</p><label>SG/Send access token, for this write <input id="w-token" type="password" spellcheck="false"></label>` : ''}
  <p><button type="button" id="w-go"${blocked ? ' disabled' : ''}>${esc(PENDING.words?.go || 'Write it')}</button> <button type="button" id="w-cancel" class="quiet">${esc(PENDING.words?.back || 'Cancel')}</button></p>
  <p id="w-status" class="muted" role="status"></p></section>`;
  return `<section class="pending" id="pending"><h2 tabindex="-1">${esc(PENDING.title)}</h2>
  <p>${PENDING.files.length === 1 ? 'This file' : `These ${PENDING.files.length} files`} will be written to ${where}:</p>${files}
  ${blocked ? `<p class="warn">Cannot write: ${esc(blocked)}.</p>` : ''}
  ${MODE === 'vault' && !blocked && TOKEN ? `<p class="small muted" id="w-using">${esc(TK.usingLine(TOKEN_WHERE))} <button type="button" id="w-forget" class="quiet">Forget it</button></p>` : ''}
  ${MODE === 'vault' && !blocked && !TOKEN ? `<p class="warn" id="w-readonly">${esc(CV_.READ_ONLY_LINE)} If you have an access token, enter it to write.</p><label>SG/Send access token, for this write <input id="w-token" type="password" spellcheck="false"></label>` : ''}
  <p><button type="button" id="w-go"${blocked ? ' disabled' : ''}>${esc(PENDING.words?.go || 'Write it')}</button> <button type="button" id="w-cancel" class="quiet">${esc(PENDING.words?.back || 'Cancel')}</button></p>
  <p id="w-status" class="muted" role="status"></p></section>`;
}

function ask(title, make, summary = null) {
  WRITE_RESULT = null; // a new change: the last write's line has done its job
  try { const r = make(); PENDING = Array.isArray(r) ? { title, files: r, summary } : { title, files: r.files, note: r.note, summary }; PENDING.from = pagePath(); PENDING.focus = true; if (!PENDING.files.length) throw new Error(PENDING.note || 'nothing to write'); }
  catch (e) { const el = $('#form-error'); if (el) el.textContent = e.message; else alert(e.message); return; }
  route();
}
const askLink = (thread, org, person) => ask('Link this thread?', () => [linkFile(V, { thread, org, person: person || null, by: me(), at: nowIso() })]);
const askUnlink = (thread) => ask('Remove this link?', () => [{ path: `crm/links/${thread}.json`, text: null }]);

// After a write's read-back: a confirmed path takes what was written, a path that reads differently takes what the vault
// holds, an unknown one keeps what the page had (never the unconfirmed value). Then the vault read is made again.
function applyBack(written, back, sorted) {
  for (const f of written) {
    const v = sorted.confirmed.includes(f.path) ? f.text : sorted.differs.includes(f.path) ? back[f.path] : FILES[f.path];
    if (v == null) delete FILES[f.path]; else FILES[f.path] = v;
  }
  V = readVault(FILES, { vault_id: V?.vault_id });
}
// "Check again" on the unconfirmed rows: read only those back; settle each one that now reads.
async function checkAgain() {
  const p = PENDING; if (!p?.unconfirmed?.length) return;
  const st = (t, bad) => { $('#w-status').textContent = t; $('#w-status').className = bad ? 'warn' : 'muted'; };
  st('Checking the vault again…');
  const files = p.files.filter((f) => p.unconfirmed.includes(f.path)).map(({ path, text }) => ({ path, text }));
  const back = await readBack(CRMV, files).catch(() => ({})), sorted = WR.sortBack(files, back);
  applyBack(files, back, sorted);
  const differs = [...(p.differs || []), ...sorted.differs];
  if (sorted.unknown.length) { PENDING = { ...p, unconfirmed: sorted.unknown, differs }; route(); st(`Still unconfirmed: ${sorted.unknown.join(', ')}. Check again in a moment.`, true); return; }
  WRITE_RESULT = { ...WR.writeResult({ ok: true, at: new Date(p.wroteAt), wrong: differs }), page: p.from || pagePath() };
  PENDING = null; route();
}
async function doPending() {
  const p = PENDING;
  if (!p || p.restartCall) return;
  const st = (t, bad) => { $('#w-status').textContent = bad && p?.words?.fail ? p.words.fail(t) : t; $('#w-status').className = bad ? 'warn' : 'muted'; };
  if (p.files.some((f) => f.create && FILES[f.path] != null)) return st(ADD_EXISTS, true); // R39-0c: create only (A2)
  if (MODE === 'vault') {
    const { token, source } = TK.pickToken({ held: TOKEN, saved: TOKEN ? '' : await ME.savedToken().catch(() => ''), typed: $('#w-token')?.value });
    if (p !== PENDING || p.restartCall) return;
    if (!token) return st('Not written. ' + CV_.READ_ONLY_LINE, true);
    $('#w-go').disabled = true; st('Checking the vault for newer changes…');
    // R17 S4: the note-taking agent writes this vault too. If it changed a file this write would replace, stop and show theirs.
    // R32 (cl-2.crm.qa): if the check itself fails, nothing is written: a failure is never read as "nothing changed".
    const watch = p.files.flatMap((f) => f.watch || []); // crm.security R38-6-1: files that stop this write if they appeared
    const paths = [...p.files.map((f) => f.path), ...watch];
    let fresh;
    try { fresh = await freshen(CRMV, paths, token); } catch (e) {
      if (p !== PENDING || p.restartCall || !$('#w-go')) return;
      $('#w-go').disabled = false; return st(STALE.checkFailedText(e), true);
    }
    if (p !== PENDING || p.restartCall) return;
    if (p.files.some((f) => f.create && fresh.now?.[f.path] != null)) { $('#w-go').disabled = false; return st(ADD_EXISTS, true); } // R39-0c (A2)
    const stop = EV.watchStop(p.files, fresh.now);
    if (stop) { for (const w of watch) if (fresh.now[w] != null) FILES[w] = fresh.now[w]; V = readVault(FILES, { vault_id: V?.vault_id }); return st(stop, true); }
    if (fresh.behind) {
      const stale = STALE.staleFiles({ shown: FILES, now: fresh.now || {}, paths });
      if (stale.length) {
        const oldShown = Object.fromEntries(stale.map((x) => [x.path, FILES[x.path]]));
        for (const s of stale) { if (fresh.now[s.path] == null) delete FILES[s.path]; else FILES[s.path] = fresh.now[s.path]; }
        V = readVault(MODE === 'demo' && demoMemberOn() ? demoMemberFiles(FILES) : FILES, { vault_id: V?.vault_id });
        // A call preview contains the entire old record. A retry would replace the newer call.
        p.restartCall = STALE.staleCallEdit(p.files, stale);
        const names = { person: (id) => V.people?.find((x) => x.id === id)?.name, org: (id) => V.orgs?.find((x) => x.id === id)?.name };
        STALE_NOTE = STALE.staleText(stale, { shown: oldShown, names, restartCall: p.restartCall }); PENDING.focus = true; route(); return;
      }
    }
    st('Writing to your vault…');
    const written = p.files.map(({ path, text }) => ({ path, text }));
    try { await writeFiles(CRMV, token, written); } catch (e) { $('#w-go').disabled = false; return st(WR.writeResult({ ok: false, error: e }).text, true); }
    st('Saved. Checking what the vault holds now…');
    // PR #4 review (crm.workflow): a path that could not be read back is unknown, never "removed" (a whole read-back that
    // throws leaves every path unknown); only what the vault confirms, or shows it holds, goes into the page.
    const back = await readBack(CRMV, written).catch(() => ({})), sorted = WR.sortBack(written, back), at = new Date();
    applyBack(written, back, sorted);
    if (sorted.unknown.length) { PENDING = { ...p, unconfirmed: sorted.unknown, wroteAt: at.toISOString(), differs: sorted.differs, focus: true }; route(); return; }
    WRITE_RESULT = { ...WR.writeResult({ ok: true, at, wrong: sorted.differs }), page: p.from || pagePath() };
    if (!sorted.differs.length && p.words?.done) WRITE_RESULT.text = p.words.done; // ux A5
    // It went through: a typed token is kept, sealed to this browser's key (never in a file or a vault), and used from now on.
    const id = source === 'typed' ? await existingIdentity().catch(() => null) : null;
    const plan = TK.keepPlan({ source, ok: true, canSeal: !!id });
    if (plan === 'browser') { try { await keep(id, TK.TOKEN_SLOT, token); } catch { /* kept in this tab below either way */ } }
    if (plan !== 'none') TOKEN_WHERE = plan;
    TOKEN = token; TOKEN_NOTE = TK.KEPT_NOTE[plan] || '';
  }
  if (MODE !== 'vault') for (const f of p.files) { if (f.text == null) delete FILES[f.path]; else FILES[f.path] = f.text; } // in the vault, applyBack did it
  if (p.files.some((f) => f.create && /\/added\//.test(f.path))) ADD_KEEP = { ref: '', text: '' }; // R39-0c: saved, so the box is empty again
  if (p.files.some((f) => f.create && /\/research\/asks\//.test(f.path))) ASK_KEEP = { ref: '', text: '' }; // R39-0d
  // In the demo's member view Sam's leads stay Sam's after a write (the overlay is laid again; the files stay as written).
  V = readVault(MODE === 'demo' && demoMemberOn() ? demoMemberFiles(FILES) : FILES, { vault_id: V?.vault_id });
  // The member did it (design, walk 18): say once, on the page where it was done, that the demo keeps nothing.
  // After a logged follow-up on a lead whose next step is overdue, say so and offer to set it (cl-4.crm.design, on
  // sherpa's walk 19): "Done. Its next step, <step>, was due <date>." with Set the next step and Not now.
  if (MODE === 'demo' && demoMemberOn()) {
    const org = p.files.find((f) => /^crm\/actions\//.test(f.path))?.record?.org, c = org ? company(V, org, NOW) : null;
    DM_DONE_NOTE = c?.overdue ? { org, step: c.next_step || '', due: c.next_step_due } : 'Done. In the demo nothing is saved.';
  }
  // A hot-list change closes its form once written.
  if (location.hash.startsWith('#/hot?')) history.replaceState(null, '', '#/hot');
  PENDING = null; route();
}

// Forms to add a company (with its lead row) and a person. They only prepare the files: the panel
// above shows them, and only "Write it" writes.
function addCompanyForm() {
  if (!canEdit()) return '';
  return `<details class="add"><summary>Add a company</summary><form id="add-org" class="open" autocomplete="off">
    <label>Name <input id="o-name" required></label>
    <label>Domain <span class="muted">(optional, like example.com)</span> <input id="o-domain"></label>
    <label>Kind <select id="o-kind">${KINDS.map((k) => `<option>${k}</option>`).join('')}</select></label>
    <label>Next step <span class="muted">(optional)</span> <input id="o-next"></label>
    <button type="submit">Show what will be written</button> <span id="form-error" class="warn"></span></form></details>`;
}

// Invites by WhatsApp and email (cl-1.crm.onboarding's workflow, 1 Dec 2026; Dinis Cruz: "can we have a WhatsApp and
// email workflow?"). An invite link carries its context in the fragment, which never reaches a server:
// #/me?invite=<case id>&by=<who invited>&wa=<their WhatsApp number, digits>&mail=<their email>. A sealed hand-over can
// come as #/me?open=<sealed code>: the page opens it (its signature is checked against the trusted list as usual) and
// clears it from the address. Nothing is ever sent by the page: each button opens WhatsApp or the mail app with the text
// filled in, and the person presses send.
const INVITE_KEY = 'crm.invite';
function inviteContext() {
  const q = new URLSearchParams((location.hash.split('?')[1]) || '');
  let c = null; try { c = JSON.parse(sessionStorage.getItem(INVITE_KEY) || 'null'); } catch {}
  if (q.get('invite') || q.get('by')) {
    c = { invite: /^case-[a-z0-9]{2,16}$|^demo-\d{4}$/.test(q.get('invite') || '') ? q.get('invite') : '', by: String(q.get('by') || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60),
      to: q.get('to') === 'onboarding' ? 'onboarding' : '', wa: String(q.get('wa') || '').replace(/\D/g, '').slice(0, 15), mail: /^[^\s@<>"]{1,64}@[a-z0-9.-]{1,190}$/i.test(q.get('mail') || '') ? q.get('mail') : '' };
    try { sessionStorage.setItem(INVITE_KEY, JSON.stringify(c)); } catch {}
  }
  return c && (c.by || c.invite) ? c : null;
}
const waLink = (num, text) => `https://wa.me/${num || ''}?text=${encodeURIComponent(text)}`;
const mailLink = (to, subject, body) => `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

// One three-step path, the same words on the home page and here (cl-1.crm.design, cold walk fix 4).
const SENT_KEY = 'crm.key-sent';
const keySent = () => { try { return localStorage.getItem(SENT_KEY) === '1'; } catch { return false; } };
function stepper(now, by) {
  const steps = ['Make your key', `Send it to ${esc(by)}`, 'Open what comes back'];
  return `<ol class="stepper" aria-label="Three steps">${steps.map((t, i) => `<li class="${i + 1 === now ? 'now' : i + 1 < now ? 'done' : ''}"${i + 1 === now ? ' aria-current="step"' : ''}><span class="n">${i + 1}</span> ${t}</li>`).join('')}</ol>`;
}
const OPEN_LINK = '<p class="small open-link"><a href="#/open">Open with a vault key</a> <span class="muted">only if someone gave you a vault key directly; an invitee never needs it</span></p>';

// Requests moved from the menu to You (org-task0064, crm-ux-035).
const REQUESTS_LINK = '<p><a href="send/">Requests</a> <span class="muted small">ask the CRM\'s keeper for a change, contacts or a fix</span></p>';
// The member's You in the demo (#/me?demo=member), so a walk can see it cold: a made-up key and one made-up vault shared
// with this browser, nothing read from or kept in this browser. &token=1 shows it as a browser that holds an access token.
const DEMO_FP = 'sha256:0000000000de0000';
const demoMember = (query) => MODE === 'demo' && (new URLSearchParams(query || '').get('demo') === 'member' || demoMemberOn());
async function mePage(query) {
  // The demo member's You reads nothing of the real browser (cl-1.conductor.crm, 18:47 UTC): the demo check comes first.
  const dm = demoMember(query), dmToken = dm && new URLSearchParams(query || '').get('token') === '1';
  const invited = dm ? null : inviteContext();
  const by0 = invited?.by || 'Dinis';
  if (!dm && !(await ME.loggedIn())) return `<h1>Open the vault you were invited to</h1>
  ${invited?.by ? `<p class="invited"><strong>${esc(invited.by)} invited you to the CRM team.</strong> Three steps, all in this browser.</p>` : '<p>Three steps, all in this browser.</p>'}
  ${stepper(1, by0)}
  <h2>Step 1 of 3: make your key</h2>
  <p>Your key is this browser's own. Its private half never leaves this browser and cannot be copied out. If this device has a passkey (Touch ID, Face ID, Windows Hello), the page also makes one for this site and asks for it before it uses any vault key.</p>
  <form id="login" class="open" autocomplete="off"><label>Your full name (so ${esc(by0)} knows who sent it) <input id="li-name" value="${esc(myName())}" required></label><button type="submit">Make my key</button> <span id="form-error" class="warn"></span></form>
  <p class="small">Nothing leaves this browser; there is no password.</p>
  <p class="muted small">${(await ME.passkeyAvailable()) ? 'This device can use a passkey.' : 'This device has no passkey: the key is tied to this browser only.'}</p>
  ${OPEN_LINK}${invited ? '' : designChooser() + REQUESTS_LINK}`;
  const k = dm ? { fp: DEMO_FP, text: 'demo: not a real key', qr: ME.qrImage('demo: not a real key') } : await ME.myKey();
  const list = dm ? [{ id: 'demo0001', name: 'Example team vault (demo)', role: null, added: '2026-12-01' }] : await ME.vaults();
  const ja = dm ? null : JUST_ADDED; if (!dm) JUST_ADDED = null;
  if (!dm) OBS.setBrowser(k.fp);
  // An invitee who holds no vault yet sees only the steps: How it looks and Requests wait until a vault is open
  // (cl-1.crm.onboarding, 1 Dec 2026, 16:37 UTC; sherpa walk 07; the me page record, once you-invitee).
  const bare = !dm && profile() === 'invitee' && !list.length;
  const inv = dm ? null : inviteContext(), keyMsg = `My public key for the CRM${inv?.invite ? ' (' + inv.invite + ')' : ''}, from ${dm ? 'Sam Example' : myName() || 'me'}. It is safe to share: only a code sealed to it can open anything.\n\n${k.text}`;
  const worked = ja && inv?.by ? `It worked: ${ja.vaults.map((v) => v.name).join(', ')} opened in my browser${inv.invite ? ' (' + inv.invite + ')' : ''}. Thank you.` : '';
  const added = ja ? `<section class="added" role="status"><h2>${ja.vaults.map((v) => esc(v.name)).join(', ')} added</h2>
    <p>${ja.vaults.length > 1 ? 'They were' : 'It was'} sealed to this browser and signed by ${esc(ja.from)}. It is kept here, locked to this browser's key.${ja.token ? ' An access token came with it and is kept too.' : ''}</p>
    <p>${ja.vaults.map((v) => `<button type="button" class="big" data-openv="${esc(v.id)}">Open ${esc(v.name)} now</button>`).join(' ')}</p>
    ${ja.failed?.length ? `<p class="warn">Not opened: ${ja.failed.map((f) => esc(f)).join('; ')}.</p>` : ''}
    ${ja.pv ? `<p class="small pv-sync">${esc(ja.pv)}</p>` : ''}
    ${worked ? `<p class="small">Tell ${esc(inv.by)} it worked: <a href="${esc(waLink('', worked))}" target="_blank" rel="noopener noreferrer">on WhatsApp</a> · <a href="${esc(mailLink('', 'It worked', worked))}">by email</a></p>` : ''}</section>` : '';
  const handover = `<div class="handover">
    <section class="give">
      <h2>Step 2 of 3: send your key to ${esc(inv?.by || 'Dinis')}</h2>
      <p>Send your key to ${esc(inv?.by || 'Dinis')} on WhatsApp or by email. It is public: only a sealed code made for this browser can open anything.</p>
      ${inv?.by || inv?.invite ? `<p class="join-listing">${esc(JN.JOIN_LISTING)}</p>` : ''}
      <img src="${k.qr}" alt="QR code of this browser's public key" class="qr">
      <p class="send-key"><a class="button" href="${esc(waLink(inv?.wa, keyMsg))}" target="_blank" rel="noopener noreferrer">Send on WhatsApp</a> <a class="button quiet" href="${esc(mailLink(inv?.mail, 'My CRM key' + (inv?.invite ? ' (' + inv.invite + ')' : ''), keyMsg))}">Send by email</a></p>
      ${inv?.wa ? '' : `<p class="small wa-note">WhatsApp opens: choose ${esc(inv?.by || 'Dinis')} and press send.</p>`}
      <p class="small device-note"><strong>Do this in the browser you will use the CRM in:</strong> ${esc(inv?.by || 'Dinis')} sends back a link that opens only in this browser.</p>
      <p><button type="button" id="copyqr">Copy QR image</button> <button type="button" id="copykey" class="quiet">Copy as text</button></p>
      <p id="copy-status" class="muted small" role="status"></p>
      <textarea id="mykey" rows="2" readonly spellcheck="false" aria-label="Your public key as text">${esc(k.text)}</textarea>
    </section>
    <section class="take">
      <h2>Step 3 of 3: open what comes back</h2>
      <p class="sent-state">${(!dm && keySent()) ? `Waiting for ${esc(inv?.by || 'Dinis')}. This can take a few hours; you can close this page.` : `When ${esc(inv?.by || 'Dinis')} sends your link back, open it in this browser, or come back here and paste it.`}</p>
      <details class="step3"${(!dm && keySent()) ? ' open' : ''}><summary>${(!dm && keySent()) ? 'Paste the link or code' : 'I already have it: paste the link or code'}</summary>
      <p>Open the link ${esc(inv?.by || 'Dinis')} sent you in this browser. It opens your vault here.</p>
      <form id="receive" class="open" autocomplete="off"><label class="small">Or paste it here <textarea id="rc-text" rows="2" spellcheck="false"></textarea></label><button type="submit" class="small">Open it</button></form>
      <details class="other-ways"><summary>Other ways: a QR picture or a zip</summary>
      <div id="drop" class="drop" tabindex="0" role="button" aria-label="Drop or tap to choose the QR picture you were sent, or several, or a zip">Drop or tap to choose the QR picture<br><span class="small muted">several pictures or a zip for more than one vault</span></div>
      <p><button type="button" id="pasteqr">Paste QR code</button> <label class="small">Choose the picture <input id="qrfile" type="file" accept="image/*,.zip,application/zip,.txt,text/plain" multiple></label></p>
      <p class="muted small">On an iPad or a phone, save the picture from WhatsApp to Photos, then Choose the picture.</p>
      </details>
      </details>
      <p id="rc-status" class="muted" role="status"></p>
    </section>
  </div>`;
  const keyLine = dm ? `<p class="muted small">The demo member's key: <code>${esc(k.fp)}</code> (made up).</p>` : `<p class="muted small">This browser's key: <code>${esc(k.fp)}</code>. ${ME.hasPasskey() ? 'Locked with a passkey.' : 'No passkey on this device: the key is tied to this browser.'} Its private half never leaves this browser.${ME.hasPasskey() ? ' <button type="button" id="passkey-off" class="linkish small">Turn off the passkey</button>' : ''}</p>`;
  if (!list.length) return `<h1>You${myName() ? ': ' + esc(myName()) : ''}</h1>
  ${added}
  <section id="pickup" class="pending" hidden aria-live="polite"></section>
  ${keyLine}
  ${JN.selfServe(inv) && JN.readStep(store()).step !== 'manual' ? JN.joinSection({ step: JN.readStep(store()), by: inv.by || 'Dinis', code: joinCode(k.fp) || '', qr: ME.qrImage(k.fp), now: Date.now() })
    : (JN.selfServe(inv) ? `<p class="warn">Not sent: the sign-up route is not open yet. Send your QR code to ${esc(inv.by || 'Dinis')} instead.</p>` : '') + stepper((!dm && keySent()) ? 3 : 2, inv?.by || 'Dinis') + handover}
  ${dm ? '' : '<p class="small muted new-team">Starting your own team instead? <a href="#/create">Make a new vault</a></p>'}
  <h2>Your vaults</h2>
  <ul class="list vaults">${JN.selfServe(inv) && JN.readStep(store()).step !== 'manual' ? `<li class="muted">None yet: your vault arrives here once ${esc(inv.by || 'Dinis')} confirms it's you.</li>` : `<li class="muted">None yet: send your key (step 2), then open the link ${esc(inv?.by || 'Dinis')} sends back (step 3).</li>`}</ul>
  ${bare ? '' : designChooser()}
  ${await personalSection(list, !!inv?.by || !!inv?.invite)}
  <p id="v-status" class="muted" role="status"></p>
  ${OPEN_LINK}
  ${bare ? '' : REQUESTS_LINK}
  ${FB_.yourFeedbackHtml(FB_.sentList(localStorage))}
  <p class="you-foot"><button type="button" id="logout" class="linkish small">Log out</button> <span class="muted small">removes the vault keys kept here; your vaults themselves are not touched</span></p>`;
  // With a vault held (the me record's states M and MM; cl-1.crm.design crm-ux-037 to 039; org-task0080): Next for you,
  // Your vaults, a closed More fold, Log out at the foot. Make a new vault only for a browser that holds an access token.
  const hasToken = dm ? dmToken : await kept('token:sg-send').catch(() => false);
  const dmBar = dm ? `<section class="demo-member" aria-label="Demo"><p class="small"><strong>This is a demo of a member's You page.</strong> The person, the key and the vault are made up, and nothing is kept.
    ${dmToken ? '<a href="#/me?demo=member">Without one</a>' : '<a href="#/me?demo=member&amp;token=1">With an access token</a>'} · <a href="#/me?demo=owner">Back to your own You</a></p></section>` : '';
  // A quiet Share it on every vault this browser holds (cl-1.conductor.crm, from onboarding's live check, 2 Dec 2026:
  // Dinis must share vaults he was given, not only ones he made); the amber where-line already carries one; never the
  // personal vault, which is only this person's.
  const openBtn = (v) => dm ? '<a class="button small" href="#/today">Open</a>' : MODE === 'vault' && VAULT_ID === v.id ? '<span class="badge ok">Open now</span>' : `<button type="button" class="small" data-openv="${esc(v.id)}">Open</button>`;
  return `<h1>You${dm ? `: ${DEMO_MEMBER} (demo)` : myName() ? ': ' + esc(myName()) : ''}</h1>
  ${dm ? demoNextPane() : nextPane()}
  ${dmBar}
  ${added}
  ${dm ? '' : '<section id="pickup" class="pending" hidden aria-live="polite"></section>'}
  <h2>Your vaults</h2>
  <ul class="list vaults">${list.map((v) => { const where = CV_.whereItLives(v, dm ? [] : CV_.sharedWith(store(), v.id), { inKeys: !dm && !!ME.personalVault() }), share = !dm && where.tone !== 'warn' && v.id !== ME.personalVault()?.id;
    return `<li><strong>${esc(v.name)}</strong>${!dm && v.created === true ? ` <span class="muted small holders">${esc(CV_.holdersLine(CV_.sharedWith(store(), v.id)))}</span>` : ''} ${openBtn(v)}${share ? ` <a class="button small quiet share-it" href="#/create?share=${esc(v.id)}">Share it</a>` : ''}${CV_.whereHtml(where, v.id)}</li>`; }).join('')}</ul>
  ${dm ? (hasToken ? '<p><a class="button quiet" href="#/create?demo=member">Make a new vault</a></p>' : '') : '<p><a class="button you-primary" href="#/create">Make a new vault</a></p>'}
  ${dm ? '' : FB_.yourFeedbackHtml(FB_.sentList(localStorage))}
  <p id="v-status" class="muted" role="status"></p>
  <details class="you-more"><summary>More</summary>
    ${dm ? `<section class="ux-demo" aria-labelledby="h-ux-demo"><h2 id="h-ux-demo">How it looks</h2><p class="muted small ux-line">${esc(FV.uxLine(null, 'member'))}</p></section>` : designChooser()}
    ${dm ? '' : await personalSection(list, !!inv?.by || !!inv?.invite)}
    ${dm ? '' : `<details class="add"><summary>Add another vault (from someone else)</summary>${handover}</details>`}
    ${dm ? '' : CV_.changeTokenSection(hasToken)}
    ${OPEN_LINK}
    ${REQUESTS_LINK}
    ${!dm && V && canEdit() && myPersonId() ? DV.devicesSection(V.people.find((p) => p.id === myPersonId()), MY_FP) : ''}
    <section aria-labelledby="h-vdetail"><h2 id="h-vdetail">Your vaults in detail</h2>
    <ul class="list">${list.map((v) => `<li><strong>${esc(v.name)}</strong>${CV_.whereHtml(CV_.whereItLives(v, dm ? [] : CV_.sharedWith(store(), v.id), { inKeys: !dm && !!ME.personalVault() }))} <button type="button" class="small quiet" data-vaultapp="${esc(v.id)}" title="Open this vault in the SG/Send vault app, in a new tab"${dm ? ' disabled' : ''}>Open in the vault app ↗</button> <button type="button" class="small quiet" data-forgetv="${esc(v.id)}"${dm ? ' disabled' : ''}>Forget</button></li>`).join('')}</ul>
    <details class="record"><summary>Show the record</summary>
      <ul class="list small">${list.map((v) => `<li>${esc(v.name)}: <code>${esc(v.id)}</code>, added ${esc(v.added)}</li>`).join('')}</ul>
      ${keyLine}
    </details></section>
  </details>
  <p class="you-foot">${dm ? '<a class="linkish small" href="#/me?demo=owner">Log out</a> <span class="muted small">(in the demo, back to your own You)</span>' : '<button type="button" id="logout" class="linkish small">Log out</button>'}</p>`;
}

// Open a personal vault by its key and read it: { vault, p } (p is readPersonal). Refuses one whose files do not check.
async function openPersonal(key, { allowMoved = false } = {}) {
  if (!key) throw new Error('this browser does not hold a personal vault');
  const vault = await openVault(key), files = await readAll(vault), bad = checkPersonal(files);
  if (bad.length) throw new Error('that is not a personal vault, or its files do not check: ' + bad.slice(0, 3).join('; '));
  const p = readPersonal(files);
  if (p.manifest?.moved_to && !allowMoved) {
    if (ME.personalVault()?.id === idOf(key)) { await ME.dropMovedPersonal(); PV_NOTE = `Your personal vault was replaced by ${p.manifest.moved_to}. Paste the code your other browser made for this one under Already have a personal vault.`; route(); }
    throw new Error(`that personal vault was replaced by ${p.manifest.moved_to}: open the new one with the code your other browser made for this one`);
  }
  return { vault, p };
}
// The access token for writing to the personal vault: the one it keeps, else the one kept in this browser.
const pvToken = async (p) => { const t = p.tokens?.sg_send?.token || await ME.savedToken(); if (!t) throw new Error('an SG/Send access token is needed to write to your personal vault'); return t; };
// Step 4 (org-task0036): keep the personal vault current when this browser takes in, or forgets, a vault key or a token.
// Best effort: what was done here stands if the vault cannot be reached; the line returned says which, for the page.
async function syncPersonal({ add = [], remove = [], token = false } = {}) {
  if (!ME.personalVault()) return '';
  try {
    const { vault, p } = await openPersonal(await ME.personalKey()), at = nowIso(), files = [];
    if (add.length || remove.length) files.push(keychainFile(p, { add: await ME.keychainEntries(add), remove, at }));
    const t = token ? await ME.savedToken() : '';
    if (t && t !== p.tokens?.sg_send?.token) files.push({ path: 'keys/tokens.json', text: JSON.stringify({ schema: 'crm.tokens/1', sg_send: { token: t, added_at: at } }, null, 2) + '\n' });
    if (!files.length) return '';
    await writeFiles(vault, await pvToken(p), files);
    return 'Your personal vault is updated too, for your other browsers.';
  } catch (e) { return `Your personal vault was not updated (${e.message}). Your other browsers will not see this change until it is.`; }
}

// Your personal vault (org-task0036 step 2). Provisional until org-dec00010 and org-dec00011 are decided.
// The personal vault on You (org-task0036). Its design is PROVISIONAL until Dinis decides org-dec00010 (one personal vault
// per person) and org-dec00011 (who holds the recovery key): that is said here, never to a person on the page. Hidden on the
// invitee path (cl-1.crm.sherpa, recheck 04); for everyone else folded under "Keep your vaults on a new browser". Keys move
// as QR pictures only (Dinis, 1 Dec 2026: "Hand-overs and keys move as QR pictures only. Never give a person a long link or
// code text."): the recovery key and the sealed codes are shown as pictures to save, never as text.
const qrSave = (text, name, alt) => { const src = ME.qrImage(text); return `<img src="${src}" alt="${esc(alt)}" class="qr"><p><a class="button quiet" href="${src}" download="${esc(name)}.gif">Save the picture</a></p>`; };
const qrPick = (id, label) => `<label class="small">${esc(label)} <input id="${id}" type="file" accept="image/*"></label>`;
async function personalSection(list, invited) {
  const pv = ME.personalVault(), made = PV_NEW, rot = PV_ROT, note = PV_NOTE; PV_NEW = null; PV_ROT = null; PV_NOTE = '';
  // Your keys (the personal key-keeping vault) are not offered to a member until Dinis says: their vaults are kept safe by
  // being shared, with no recovery key to save (org-task0081; crm/notes/2026-12-01-create-and-share-a-vault.md).
  if (!pv && !made && !rot && profile() === 'member') return '';
  if (rot) return `<section class="pending" id="pv-rot"><h2>Your keys are replaced</h2>
    <p>This picture is your new recovery key. The old one no longer opens your vaults' keys. This page will not show it again: save the picture somewhere only you can open, such as your password manager.</p>
    ${qrSave(rot.key, 'recovery-key', 'QR picture of your new recovery key')}
    ${rot.codes.map((c) => c.error ? `<p class="warn">${esc(c.label)}: ${esc(c.error)}</p>` : `<h3>For ${esc(c.label)}</h3><p class="small">Open this picture on that browser: You, Keep your vaults on a new browser, Already have a personal vault. It works for 24 hours, only there.</p>${qrSave(c.qrText, 'personal-vault-for-' + c.label.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase(), `QR picture of your new personal vault, sealed to ${c.label}`)}`).join('')}
    <p class="small"><strong>What replacing does not do.</strong> A vault keeps its history, so a lost browser that held the old key can still read the old copy. ${rot.exposed.team_vaults.length ? `These vaults stay open to it until their keepers rotate them: ${rot.exposed.team_vaults.map(esc).join(', ')}.` : 'No vault keys were in the old copy.'} ${rot.exposed.token ? 'Your SG/Send access token too, until it is replaced at the vault service.' : ''}</p>
    <p><button type="button" id="pv-done">I have saved it</button></p></section>`;
  if (made) return `<section class="pending" id="pv-new"><h2>Your keys are set up</h2>
    <p>This picture is its recovery key. If you lose every browser on your list, it is the only way back to your vaults. This page will not show it again: save the picture somewhere only you can open, such as your password manager.</p>
    ${qrSave(made.key, 'recovery-key', 'QR picture of your recovery key')}
    <p class="small">It holds ${made.vaults} vault key${made.vaults === 1 ? '' : 's'}, this browser and your settings${made.token ? ', and your access token' : ''}.</p>
    <p><button type="button" id="pv-done">I have saved it</button></p></section>`;
  if (invited && !pv) return '';
  const noteP = note ? `<p class="warn pv-note">${esc(note)}</p>` : '';
  const fold = (inner) => `<section class="personal" id="personal"><details id="pv-fold"${note ? ' open' : ''}><summary>Keep your vaults on a new browser</summary>${noteP}${inner}
    <p id="pv-status" class="muted" role="status"></p></details></section>`;
  if (pv) return fold(`<h2>Your keys</h2>
    <p>Set up ${esc(String(pv.created_at || '').slice(0, 10))}. It keeps your vault keys, your browsers and your settings, encrypted; only you hold its key.</p>
    <p><button type="button" id="pv-load">Bring my vaults from it</button> <span class="muted small">puts the vault keys it keeps into this browser</span></p>
    <details id="pv-add"><summary>Add a browser</summary>
      <p class="small">On the new browser or device: open You and Log in; it shows a QR picture under 1. Choose that picture here. This browser seals your personal vault to it and adds it to your list.</p>
      <form id="pv-add-form" class="open" autocomplete="off"><p>${qrPick('pv-add-pic', "The new browser's QR picture")}</p><textarea id="pv-add-key" rows="2" spellcheck="false" hidden aria-label="The new browser's key"></textarea>
      <label>A name for it <input id="pv-add-name" type="text" placeholder="for example: iPad"></label><button type="submit">Seal my vault for it</button></form>
      <div id="pv-add-out"></div></details>
    <details id="pv-browsers"><summary>Your browsers</summary><div id="pv-blist"><button type="button" id="pv-bshow" class="small">Show them</button></div></details>
    <details id="pv-rotate"><summary>Replace this vault (a browser is lost)</summary>
      <p class="small">First remove the lost browser under Your browsers. Replacing makes a new personal vault with your vault keys, settings and token, seals it to each browser still on your list, shows you a new recovery key once, and marks this one as moved. It asks for your passkey.</p>
      <p><button type="button" id="pv-rotate-go">Replace Your keys</button></p></details>`);
  const have = `<details id="pv-have"${list.length ? '' : ' open'}><summary>Already set up Your keys in another browser?</summary>
      <form id="pv-code-form" class="open" autocomplete="off"><p class="small">From another of your browsers: choose the QR picture it made for this one.</p><p>${qrPick('pv-code-pic', 'The picture')}</p>
      <textarea id="pv-code" rows="2" spellcheck="false" hidden aria-label="The sealed code"></textarea>
      <p id="pv-code-from" class="small" hidden></p>
      <label class="check"><input id="pv-mine" type="checkbox" required> My other browser's You page shows this same key, and I brought this from it</label><button type="submit">Open Your keys</button></form>
      <form id="pv-rec-form" class="open" autocomplete="off"><p class="small">Lost every browser? Choose the picture of your recovery key.</p><p>${qrPick('pv-rec-pic', 'The picture')}</p><input id="pv-rec" type="password" spellcheck="false" hidden aria-label="Recovery key"><button type="submit">Recover</button></form></details>`;
  if (!list.length) return fold(have);
  return fold(`<h2>Set up Your keys</h2>
    <p>One vault that is only yours. It keeps the keys to your vaults, the browsers you use and your settings, encrypted, so a new browser can get them back. You see its recovery key once, as a picture to save.</p>
    <form id="pv-setup" class="open" autocomplete="off"><div id="pv-token-slot"></div><button type="submit">Set up Your keys</button></form>
    ${have}`);
}

function importPage() {
  if (!canEdit()) return `<h1>Import</h1><p>Open your CRM vault with a key that can write to import into it.</p>`;
  return `<h1>Import contacts</h1>
  <p>Fill in a spreadsheet, one line per person (or per company), save it as CSV and paste it below or choose the file. <a href="template.csv" download>Download the template</a>.</p>
  <p class="muted small">Columns: ${IMPORT_COLUMNS.map(esc).join(', ')}. Only <strong>company</strong> is required. Empty cells stay empty: nothing is guessed. Companies already here are matched by domain, then name; people by email; existing records are not changed. A date in <em>last_contact_date</em> (yyyy-mm-dd) logs that contact as an action.</p>
  <p class="muted small">Enter only people you have a reason to keep in touch with, and only what they shared with you. In demo mode nothing is written anywhere.</p>
  <form id="import" class="open" autocomplete="off">
    <label>CSV file <input id="i-file" type="file" accept=".csv,text/csv"></label>
    <label>Or paste it <textarea id="i-text" rows="8" spellcheck="false"></textarea></label>
    <button type="submit">Show what will be written</button> <span id="form-error" class="warn"></span>
  </form>`;
}

function editLeadForm(c) {
  if (!canEdit()) return '';
  return `<details class="add"><summary>Edit stage, owner and next step</summary><form id="edit-lead" data-org="${esc(c.org)}" class="open" autocomplete="off">
    <label>Stage <select id="l-stage">${V.stages.map((s) => `<option value="${esc(s.id)}"${s.id === c.stage ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <label>Owner <input id="l-owner" value="${esc(c.owner || me())}" required></label>
    <label>Next step <input id="l-next" value="${esc(c.next_step || '')}"></label>
    <label>Due <input id="l-due" type="date" value="${esc(c.next_step_due || '')}"></label>
    ${CRUD.linksField('l-links', V.leads.find((l) => l.org === c.org)?.refs)}
    <button type="submit">Show what will be written</button> <span id="form-error" class="warn"></span></form></details>`;
}
function logActionForm(c) {
  if (!canEdit()) return '';
  return `<details class="add" open><summary>Log an action</summary><form id="log-action" data-org="${esc(c.org)}" class="open inline" autocomplete="off">
    <label>What <select id="a-kind">${ACTION_KINDS.map((k) => `<option>${k}</option>`).join('')}</select></label>
    <label>Which way <select id="a-dir"><option value="out">We reached out</option><option value="in">They replied</option><option value="none">A note</option></select></label>
    <label>When <input id="a-at" type="date" value="${today()}" required></label>
    <label>Who <select id="a-person"><option value="">(the company)</option>${c.contacts.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>
    <label class="wide">What happened <input id="a-sum" required placeholder="for example: sent a LinkedIn note after the summit"></label>
    <button type="submit">Show what will be written</button> <span id="form-error" class="warn"></span></form></details>`;
}

// A person's key: the mark (checked after the page is drawn, see checkKeys) and, for a vault that can be written to,
// a place to drop or paste the QR code or key text they sent. The record is signed with this browser's key.
const short = (fp) => String(fp || '').replace('sha256:', '').slice(0, 8);
function keyMark(p) {
  const k = personKey(V, p.id);
  const mark = k ? `<span class="badge key" data-keycheck="${esc(p.id)}" title="${esc(k.fp)}">Key ${esc(short(k.fp))}: checking…</span>` : '<span class="badge key-none">No key yet</span>';
  if (!canEdit()) return mark;
  return `${mark} <details class="add inline"><summary>${k ? 'Change their key' : 'Add their key'}</summary><form class="open add-key" data-person="${esc(p.id)}" autocomplete="off">
    <p class="small">Drop or paste the QR code ${esc(p.first || p.name)} sent you from the You page, or paste its key text. Only add a key you got from them directly.</p>
    <label class="small">Their QR code picture <input type="file" accept="image/*" data-keyfile="${esc(p.id)}"></label>
    <label class="small">or its text <textarea rows="2" spellcheck="false" data-keytext="${esc(p.id)}"></textarea></label>
    <label class="small">How it reached you <select data-keyhow="${esc(p.id)}"><option value="qr">their QR code</option><option value="text">their key text</option></select></label>
    <button type="submit" class="small">Check it and show what will be written</button> <span class="warn" data-keyerr="${esc(p.id)}"></span></form></details>`;
}
async function checkKeys() {
  for (const el of document.querySelectorAll('[data-keycheck]')) {
    const k = personKey(V, el.dataset.keycheck); if (!k) continue;
    const r = await ME.checkKeyRecord(k);
    if (r.ok && (r.mine || r.trusted)) { el.textContent = `Verified key ✓ ${short(k.fp)}`; el.className = 'badge key-ok'; el.title = `${k.fp}, verified by ${r.mine ? 'you' : k.verified_by} on ${k.verified_at.slice(0, 10)}, from their ${k.how === 'qr' ? 'QR code' : k.how === 'join' ? 'signed join' : 'key text'}`; }
    else if (r.ok) { el.textContent = `Key ${short(k.fp)}, signed by ${k.verified_by}`; el.className = 'badge key-other'; el.title = `${k.fp}. Signed by ${k.verifier_fp}, a key this browser does not know: check with ${k.verified_by}.`; }
    else { el.textContent = `Key ${short(k.fp)} does not check`; el.className = 'badge key-bad'; el.title = r.why; }
  }
}

function addPersonForm(org) {
  if (!canEdit()) return '';
  return `<details class="add"><summary>Add a person</summary><form id="add-person" data-org="${esc(org)}" class="open" autocomplete="off">
    <label>Name <input id="p-name" required></label>
    <label>Who they are <select id="p-type"><option value="">a contact</option><option value="team">our team (email optional)</option><option value="agent">one of our agents</option><option value="synthetic">a synthetic user (example domains only)</option></select></label>
    <label>Email <input id="p-email" type="email"></label>
    <label>Twin inbox <span class="muted">(optional, reserved example domains only)</span> <input id="p-twin" type="email"></label>
    <label>Role <span class="muted">(optional)</span> <input id="p-role"></label>
    <label>Where we met <span class="muted">(optional, e.g. Web Summit 2026)</span> <input id="p-met" maxlength="120"></label>
    <button type="submit">Show what will be written</button> <span id="form-error" class="warn"></span></form></details>`;
}

// A QR picture's text: the browser's BarcodeDetector where there is one, else jsQR (vendored, from the Email Cell).
async function qrFromPicture(file) {
  const bmp = await createImageBitmap(file); let t = null;
  if ('BarcodeDetector' in window) { try { const c = await new BarcodeDetector({ formats: ['qr_code'] }).detect(bmp); if (c.length) t = c[0].rawValue; } catch {} }
  // jsQR on a white margin, at the picture's size (at most 2000 px), then, for a small picture, at twice its size
  // with sharp edges: a QR code straight from this page is small and jsQR misses its fine modules.
  const big = Math.max(bmp.width, bmp.height), scales = [Math.min(1, 2000 / big), ...(big < 1000 ? [2] : [])];
  for (const k of scales) { if (t || !window.jsQR) break;
    const pad = 48, cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k) + 2 * pad; cv.height = Math.round(bmp.height * k) + 2 * pad;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.imageSmoothingEnabled = k < 1; cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, pad, pad, cv.width - 2 * pad, cv.height - 2 * pad);
    const r = window.jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height); if (r) t = r.data; }
  if (!t) throw new Error('no QR code found in that picture: try a sharper picture, or paste its text');
  return t;
}

// The paste box's messages lead with the link, as the person was sent one (cl-1.crm.sherpa walk 03; cl-1.crm.design's words).
const inviter = () => inviteContext()?.by || 'Dinis';
const EMPTY_CODE = () => `Paste the link ${inviter()} sent you first.`;
const NOT_A_CODE = () => `That is not a link or code from ${inviter()}. Copy the whole link from their message and paste it again.`;

// Answer a decision: the files are prepared and shown in a plain summary; only Write it records them.
function askAnswer(org, option, note) {
  // Who answers is the name this browser was given (You, top right), never a fallback: not 'unnamed', and not the vault's
  // owner just because nobody said who is at the keyboard (cl-1.crm.decisions, 1 Dec 2026). The demo keeps Owner A.
  const by = myName() || (MODE === 'demo' ? 'Owner A' : '');
  if (!by) { const e = $('#d-error'); if (e) e.textContent = 'Say who you are first (your name, top right); an answer is recorded with it.'; else alert('Say who you are first (your name, top right); an answer is recorded with it.'); return; }
  const d = decisionFor(V, org), o = (d?.options || []).find((x) => x.id === option), lead = V.leads.find((l) => l.org === org);
  let files = null, err = null;
  try { files = answerFiles(V, org, { option, note, by, at: nowIso() }); } catch (e) { err = e; }
  ask('Record this decision?', () => { if (err) throw err; return files; }, (() => {
    const to = files && files.find((f) => f.path.startsWith('crm/leads/'))?.record?.stage;
    return `<p><strong>You answered: ${esc(o?.label || option)}.</strong>${o?.then ? ` ${esc(o.then)}.` : ''}</p>`
      + (lead && to && to !== lead.stage ? `<p>The lead moves from ${esc(stageName(lead.stage))} to ${esc(stageName(to))}.</p>` : '')
      + `<p>${note ? `Your note: ${esc(note)}` : 'No note.'}</p>`
      + `<p class="small muted">${MODE === 'demo' && !myName() ? 'Recorded as yours (Owner A in the demo).' : `Recorded by ${esc(by)}.`}</p>`;
  })());
}
// Make a vault, then share it (org-task0081, create.mjs). CREATE: { vault: { id, name, role }, added, codes } for the
// vault being shared in this tab; the step comes from the address: #/create, ?share=<id>, ?where=<id>.
let CREATE = null;
async function createPage(query) {
  const q = new URLSearchParams(query || ''), sid = q.get('share') || q.get('where');
  // From the demo member's You, #/create stays in the demo whatever else the address asks (share=, where=): cl-1.conductor.crm.
  if (q.get('demo') === 'member') return CV_.nameScreen({ demo: true });
  if (!sid) return CV_.nameScreen({ hasToken: await kept('token:sg-send').catch(() => false), loggedIn: await ME.loggedIn(), noToken: NO_TOKEN });
  const v = (await ME.vaults()).find((x) => x.id === sid);
  if (!v) return `<h1>Share it</h1><p>This browser does not hold that vault. <a href="#/me">Back to You</a></p>`;
  if (CREATE?.vault?.id !== sid) CREATE = { vault: { id: v.id, name: v.name, role: v.role, created: v.created === true }, added: [], codes: null };
  if (q.get('where')) return CV_.whereScreen({ vault: CREATE.vault, where: CV_.whereItLives(v, CV_.sharedWith(store(), v.id), { inKeys: !!ME.personalVault() }) });
  const shared = CV_.sharedWith(store(), sid), merged = CV_.mergeKnown(MODE === 'vault' ? CV_.keysOfVault(V, VAULT_NAME) : [], await knownKeys(), await teamKeys());
  const known = CV_.offerList(merged, { myFp: MY_FP, shared, peopleOnly: CREATE.vault.created });
  // Members of the open vault with a fingerprint but no code anywhere known: listed, not offered (keyNotHere).
  const waiting = MODE === 'vault' ? CV_.keyNotHere(CV_.keylessOfVault(V, VAULT_NAME), merged, { myFp: MY_FP, shared, peopleOnly: CREATE.vault.created }) : [];
  CREATE.known = known;
  const readOnly = !(await kept('token:sg-send').catch(() => false)); // no token here: read-only, said before anything is tried
  return CV_.shareScreen({ vault: CREATE.vault, known, added: CREATE.added, codes: CREATE.codes, shareFrom: CV_.canShare(ME.shareFrom()), waiting, leftOut: TEAM_LEFT_OUT, readOnly });
}
// A shared vault's code carries the sharer's public key (vault-app's sealVaultFor), which overflows a level-M picture:
// level L holds it. A very dense picture; scan it from a screen or the saved file.
const shareQr = (text) => { try { return ME.qrImage(text); } catch { const qr = qrcode(0, 'L'); qr.addData(text); qr.make(); return qr.createDataURL(3, 8); } };
function wireCreate() {
  const st = (t, bad) => { const el = $('#cv-status'); if (el) { el.textContent = t; el.className = bad ? 'warn' : 'muted'; } };
  $('#cv-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    // In the demo nothing is made, whether or not the form is switched off (cl-1.conductor.crm's review).
    if (new URLSearchParams(location.hash.split('?')[1] || '').get('demo') === 'member') { st('In the demo nothing is made.', true); return; }
    const name = $('#cv-name').value.trim(); if (!name) return;
    $('#cv-make').disabled = true; st('Making your vault…');
    try {
      const saved = await ME.savedToken(), typed = $('#cv-token')?.value.trim() || '', token = saved || typed;
      if (!token) throw new Error(NO_TOKEN);
      // People only (org-task0088): the manifest says confidential; no agent is given its key.
      const ownerFp = (await existingIdentity())?.bundle?.signing_fingerprint || null; // owner_fp: ownsVault then reads this browser as owner
      const { key } = await createCrmVault(token, CV_.peopleOnly(newVaultFiles({ owner: myName() || 'me', at: nowIso(), name, owner_fp: ownerFp, access: 'people' })), { name });
      await ME.addVault(key, name, 'crm', { created: true }); // made here: ownsVault reads this browser as its owner
      if (!saved && typed) { const id = await existingIdentity(); if (id) await keep(id, 'token:sg-send', typed); } // asked once, kept locked to the key
      CREATE = null; location.hash = `#/create?share=${encodeURIComponent(String(key).trim().split(':').pop())}`; // the id, as addVault keeps it
    } catch (e) { $('#cv-make').disabled = false; st('Not made: ' + e.message, true); }
  });
  const addPicture = async (file) => {
    if (!file) return; st('Reading the picture…');
    try { const text = await qrFromPicture(file); CREATE.added.push({ code: text, label: $('#cv-label')?.value.trim() || 'Someone', fp: '' }); route(); }
    catch { st('No QR code found in that picture. Try a sharper picture.', true); }
  };
  $('#cv-file')?.addEventListener('change', (ev) => addPicture(ev.target.files?.[0]));
  $('#cv-paste')?.addEventListener('click', async () => {
    try { for (const it of await navigator.clipboard.read()) { const t = it.types.find((x) => x.startsWith('image/')); if (t) return addPicture(await it.getType(t)); } st('There is no picture to paste. Copy the picture itself, then press Paste again.', true); }
    catch { st('Pasting pictures does not work in this browser. Choose the picture instead.', true); }
  });
  const count = () => { const n = document.querySelectorAll('input[name="cv-who"]:checked').length, b = $('#cv-share'); if (b) { b.textContent = n ? `Share with ${n} ${n === 1 ? 'person' : 'people'}` : 'Share'; b.disabled = !n; } };
  for (const c of document.querySelectorAll('input[name="cv-who"]')) c.addEventListener('change', count);
  $('#cv-search')?.addEventListener('input', (e) => { const q = e.target.value.trim().toLowerCase(); for (const r of document.querySelectorAll('.cv-row')) r.hidden = !!q && !r.dataset.q.includes(q); });
  $('#cv-share')?.addEventListener('click', async (ev) => {
    const all = [...(CREATE.known || []), ...CREATE.added], picked = [...document.querySelectorAll('input[name="cv-who"]:checked')].map((c) => all[+c.value]).filter(Boolean);
    ev.target.disabled = true; st('Opening the vault…');
    // Always with the open vault (org-task0088, cl-1.crm.vault-app): a people-only vault is never sealed to an agent's key,
    // and who holds it goes in its crm/holders.json. Nothing is sealed if the vault cannot be opened or written.
    let vault, files, v, token;
    try {
      token = await ME.savedToken(); if (!token) { ev.target.disabled = false; return st('Not shared. ' + CV_.READ_ONLY_SHARE, true); }
      vault = await openVault(await ME.vaultKey(CREATE.vault.id)); files = await readAll(vault); v = readVault(files);
    } catch (e) { ev.target.disabled = false; return st('Not shared: could not open the vault (' + (e?.message || e) + ').', true); }
    st('Sealing…');
    const confirmKind = async (label) => (window.confirm(`Is ${label} a person?\n\nOK: a person. Cancel: an agent, which this vault is not shared with.`) ? 'person' : 'agent');
    const codes = [], done = [], failed = []; let holders = null;
    for (const p of picked) {
      try {
        const who = await ME.readTheirKey(p.code).catch(() => null), label = p.label && p.label !== 'Someone' ? p.label : who?.label || p.label || 'Someone';
        const askKind = p.kind ? async () => p.kind : confirmKind; // a known key's kind is already known: no question
        const r = await CV_.shareOne({ seal: ME.sealVaultFor, code: p.code, vaultId: CREATE.vault.id, name: CREATE.vault.name, v, label, askKind }); // { code, qrText, to, kind, holders }
        codes.push({ label, src: shareQr(r.qrText) }); done.push({ fp: r.to, label });
        // the next person's holders file builds on this one
        if (r.holders?.[0]) { holders = r.holders[0]; files = { ...files, [holders.path]: holders.text }; v = readVault(files); }
      }
      catch (e) { failed.push(`${p.label}: ${e?.message || e}`); }
    }
    if (holders) { try { await writeFiles(vault, token, [{ path: holders.path, text: holders.text }]); } catch (e) { failed.push(`who holds it was not saved in the vault: ${e?.message || e}`); } }
    if (done.length) CV_.noteShared(store(), CREATE.vault.id, done);
    if (!codes.length) { ev.target.disabled = false; return st('Not shared. ' + failed.join('; '), true); }
    CREATE.codes = codes; CREATE.added = []; route();
    if (failed.length) setTimeout(() => st('Not shared with ' + failed.join('; '), true), 0);
  });
  const toWhere = () => { const vid = CREATE?.vault?.id; CREATE = null; if (vid) location.hash = `#/create?where=${encodeURIComponent(vid)}`; };
  $('#cv-done')?.addEventListener('click', toWhere);
  $('#cv-skip')?.addEventListener('click', toWhere);
}
// The follow-up screens' forms (org-task0025, followup.mjs). Each prepares files for the panel; only "Write it" writes.
// An initiative's page with slice 2's Edit, Add a task and Delete under it; a deleted one shows its tombstone and Restore.
function initiativePageCrud(id) {
  const i = (V.initiatives || []).find((x) => x.id === id);
  if (!i) { const g = goneRecord(V, 'initiative', id); if (g) return CRUD.gonePage('initiative', g, { canEdit: canEdit(), back: trailBack() }); }
  return FU.initiativePage(V, id, { canEdit: canEdit(), back: trailBack(), orgName, taskStage, who: readerWho() }) + (i ? CRUD.linksSection(i) : '') + (i && canEdit() ? CRUD.initiativeEditSection(V, i, { me: me() }) : '') + (i ? CRUD.historySection(i) : '');
}
const readerWho = () => ({ pid: myPersonId() || '', name: me(), owner: MODE === 'vault' && OWNS === 'owner' }); // owner: by owner_fp only
function wireCrud() {
  // A previous "nothing changed" message is stale as soon as the reader edits.
  for (const form of document.querySelectorAll('#t-edit, #i-edit, form[data-c-edit]')) {
    const status = form.querySelector('#form-error, .warn[role=status]');
    if (status) form.addEventListener('input', () => { status.textContent = ''; });
  }
  const prep = (el, title, make, what) => { let files; try { if (!me()) return askName(); files = make(); } catch (e) { const w = el?.querySelector?.('#form-error') || el?.querySelector?.('.warn') || $('#form-error'); if (w) w.textContent = e.message; else alert(e.message); return; } ask(title, () => files, CRUD.changeSummary(V, files, what)); };
  const editedTags = (form, name, record) => CRUD.tagDelta(record?.tagged, form.querySelectorAll(`input[name="${name}"]`));
  const ticked = (name) => [...document.querySelectorAll(`input[name="${name}"]:checked`)].map((x) => x.value);
  const w = () => ({ by: me(), by_id: myPersonId() || '', at: nowIso() });
  $('#t-edit')?.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target;
    // A blank date input can represent an invalid stored day. An unchanged
    // booking can also contain a time that its date control cannot show.
    const changedDay = (input) => input.value === input.defaultValue ? undefined : input.value;
    prep(f, 'Change this task?', () => editTaskFiles(V, f.dataset.task, { title: $('#te-title').value, stage: $('#te-stage').value, scheduled_for: changedDay($('#te-booked')), next_step_due: changedDay($('#te-due')), initiative: $('#te-ini').value, tagged: editedTags(f, 'te-tag', V.tasks.find((t) => t.id === f.dataset.task)), links: $('#te-links').value }, w()), 'edit'); });
  $('#i-edit')?.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target;
    prep(f, 'Change this initiative?', () => editInitiativeFiles(V, f.dataset.ini, { title: $('#ie-title').value, about: $('#ie-about').value, tagged: editedTags(f, 'ie-tag', V.initiatives.find((i) => i.id === f.dataset.ini)), links: $('#ie-links').value }, w()), 'edit'); });
  $('#i-task')?.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target;
    prep(f, 'Add this task?', () => newTaskFiles(V, { title: $('#it-title').value, owner: $('#it-owner').value, initiative: f.dataset.ini, scheduled_for: $('#it-booked').value, tagged: ticked('it-tag'), newId, ...w() }), 'new'); });
  for (const f of document.querySelectorAll('form[data-c-edit]')) {
    const id = f.dataset.cEdit, slot = f.querySelector('[name="ce-slot"]');
    const remove = f.querySelector('[name="ce-remove-invalid"]');
    if (remove && slot) {
      // Keep replacement and removal mutually exclusive, including on keyboard input.
      const sync = () => {
        remove.disabled = !!slot.value;
        slot.disabled = remove.checked && !remove.disabled;
      };
      slot.addEventListener('input', sync);
      remove.addEventListener('change', sync);
      sync();
    }
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const comment = V.comments.find((c) => c.id === id);
      prep(f, 'Change this comment?', () => editCommentFiles(V, id, {
        text: f.querySelector('[name="ce-text"]').value,
        tagged: editedTags(f, `ce-tag-${id}`, comment),
        call_with: CRUD.tagDelta(comment?.call?.with, f.querySelectorAll(`input[name="ce-with-${id}"]`)),
        call_slots: CRUD.changedSlots(comment?.call?.slots, slot, remove?.checked),
      }, w()), 'edit');
    });
  }
  for (const f of document.querySelectorAll('form[data-c-claim]')) f.addEventListener('submit', (ev) => { ev.preventDefault();
    prep(f, 'Say whose this comment is?', () => claimCommentFiles(V, f.dataset.cClaim, { person: f.querySelector('[name="cc-person"]').value }, { by: me(), by_id: myPersonId() || '', at: nowIso(), fp: MY_FP }), 'claim'); });
  for (const b of document.querySelectorAll('[data-delete]')) b.addEventListener('click', () => prep(b.closest('details'), `Delete this ${b.dataset.delete}?`, () => deleteRecordFiles(V, b.dataset.delete, b.dataset.id, w()), 'delete'));
  // R38-3: Dinis's own due date for one person at one event (crm/follow-up/<event-id>/<slug>.json); Clear deletes it.
  const dueAsk = (f, title, make, line) => { let files; try { if (!me()) return askName(); files = make(); } catch (e) { const el = f.querySelector('.warn'); if (el) el.textContent = e.message; return; } ask(title, () => files, `<p>${esc(line)}</p>`); };
  // R38-5: a tick on the articles page; the confirm step shows the whole resulting ticks file (crm.security gen 4).
  for (const b of document.querySelectorAll('.article-row [data-tick]')) b.addEventListener('click', () => { const li = b.closest('li'), e = safeDecode((location.hash.split('/')[2] || '').split('?')[0]);
    let files; try { if (!me()) return askName(); files = [EV.articleTickFile(V, e, li.dataset.slug, li.dataset.file, b.dataset.tick, { by: me(), at: nowIso() })]; } catch (err) { $('#art-error').textContent = err.message; return; }
    ask(b.dataset.tick === 'send' ? 'Send this article to them?' : 'Skip this article for them?', () => files, `<p>Only their ticks file changes; every other tick and the first-or-second choice stay as they are.</p>${EV.followUpMade(V, e, li.dataset.slug) ? `<p>${esc(EV.MADE_NOTE)}</p>` : ''}<pre tabindex="0">${esc(files[0].text)}</pre>`); });
  $('#due-form')?.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target, due = $('#due-date').value;
    const was = EV.dueSet(V, f.dataset.event, f.dataset.slug), bad = EV.dueBad(V, f.dataset.event, f.dataset.slug); // security gen 4 (2), R38-3-1: say what it replaces
    dueAsk(f, 'Set this due date?', () => [EV.dueFile(V, f.dataset.event, f.dataset.slug, { due, by: me(), at: nowIso() })], `Due date ${due}, set by ${me()}.${was ? ` It replaces ${was.due}, set by ${was.by} at ${was.at}.` : ''}${bad ? ` It replaces a file there that is not a due date (${bad.why}).` : ''} Only this file is written.`); });
  // R38-4: ticks (Save these ticks), their order (Move up and down, in the page until saved), the first-or-second answer
  // and the new follow-up draft; each through the confirm step, the draft shown whole with where each link goes.
  const pickItemsNow = (form) => [...form.querySelectorAll('fieldset.pick')].map((fs, order) => ({ file: fs.dataset.file, choice: fs.querySelector('input:checked')?.value || '', order })).filter((i) => i.choice);
  const picksNow = (e, slug) => { const m = EV.gatheringPeople(V, e).find((x) => x.slug === slug); return (m && EV.picksFor(V, m)) || null; };
  $('#picks-form')?.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target, e = f.dataset.event, slug = f.dataset.slug, items = pickItemsNow(f);
    dueAsk(f, 'Save these ticks?', () => [EV.picksFile(V, e, slug, { items, placement: picksNow(e, slug)?.placement || '', by: me(), at: nowIso() })], `${items.filter((i) => i.choice === 'send').length} to send, ${items.filter((i) => i.choice === 'skip').length} to skip. Only this file is written.${EV.followUpMade(V, e, slug) ? ` ${EV.MADE_NOTE}` : ''}`); });
  // R38-6: a materials request (one new file, shown whole) and Cancel (deletes Dinis's own open one), each through the confirm step.
  $('#mat-form')?.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target, e = f.dataset.event, slug = f.dataset.slug;
    let files; try { if (!me()) return askName(); files = [EV.materialRequestFile(V, e, slug, { id: newId('mr'), kind: f.querySelector('input[name="mat-kind"]:checked')?.value || '', what: $('#mat-what').value, why: $('#mat-why').value, by: me(), at: nowIso() })]; } catch (err) { f.querySelector('.warn').textContent = err.message; return; }
    ask('Ask for this?', () => files, `<p>A request for the designer agent. Anything paid is quoted to Dinis first. Only this file is written.</p><pre tabindex="0">${esc(files[0].text)}</pre>`); });
  for (const b of document.querySelectorAll('[data-mat-cancel]')) b.addEventListener('click', () => { const sec = b.closest('section');
    let files; try { if (!me()) return askName(); files = [EV.cancelMaterialFile(V, sec.dataset.event, sec.dataset.slug, b.dataset.matCancel, { by: me() })]; } catch (err) { sec.querySelector('#mat-error').textContent = err.message; return; }
    ask('Cancel this request?', () => files, '<p>The request is removed; the vault keeps it in its history. Only this file changes.</p>'); });
  for (const b of document.querySelectorAll('#picks-form [data-move]')) b.addEventListener('click', () => { const fs = b.closest('fieldset'), up = b.dataset.move === 'up';
    const sib = up ? fs.previousElementSibling : fs.nextElementSibling; if (sib?.matches('fieldset.pick')) { up ? sib.before(fs) : sib.after(fs); b.focus(); } });
  for (const b of document.querySelectorAll('.picks-place [data-place]')) b.addEventListener('click', () => { const box = b.closest('.picks-place'), e = box.dataset.event, slug = box.dataset.slug, form = $('#picks-form');
    dueAsk(box, b.dataset.place === 'first' ? 'Put the links in this follow-up?' : 'Keep the links for a second message?', () => [EV.picksFile(V, e, slug, { items: picksNow(e, slug)?.items || pickItemsNow(form), placement: b.dataset.place, by: me(), at: nowIso() })], 'Kept for this person; you can change it on their page. Only this file is written.'); });
  for (const [sel, second] of [['#fu-make', false], ['#fu2-make', true]]) $(sel)?.addEventListener('click', () => { const box = $('.picks-place'), e = box.dataset.event, slug = box.dataset.slug, a = EV.assembleFollowUp(V, e, slug, { second });
    const whole = `<p><strong>${esc(a.subject)}</strong></p><pre tabindex="0">${esc(a.text)}</pre><ul>${a.links.map((l) => `<li>${esc(l.label || l.title)}: goes to ${esc(l.host)}</li>`).join('')}</ul><p class="small muted">A new draft for you to read and approve as any other; nothing is sent from here.</p>`;
    let files; try { if (!me()) return askName(); files = EV.followUpDraftFiles(V, e, slug, { id: newId(second ? 'fu2' : 'fu'), at: nowIso(), by: me(), second }); } catch (err) { const w = box.querySelector('.warn') || $('#form-error'); if (w) w.textContent = err.message; return; }
    ask(second ? 'Make this second message?' : 'Make this follow-up draft?', () => files, whole); });
  $('#due-clear')?.addEventListener('click', (ev) => { const f = ev.target.closest('form');
    dueAsk(f, 'Clear this due date?', () => [EV.clearDueFile(V, f.dataset.event, f.dataset.slug)], 'Your due date is removed; the vault keeps it in its history. The follow-up gap applies again, if the vault has one.'); });
  for (const b of document.querySelectorAll('[data-restore]')) b.addEventListener('click', () => prep(b.closest('main') || null, `Restore this ${b.dataset.restore}?`, () => restoreRecordFiles(V, b.dataset.restore, b.dataset.id, w()), 'restore'));
}
function wireFollowUp() {
  const form = $('#c-form');
  // Errors go beside the form that made them (a page can hold several forms).
  const prep = (el, title, make, summary) => { let files; try { files = make(); } catch (e) { const w = el?.querySelector?.('.warn'); if (w) w.textContent = e.message; else alert(e.message); return; } ask(title, () => files, summary ? summary(files) : null); };
  const ticked = (name) => [...document.querySelectorAll(`input[name="${name}"]:checked`)].map((x) => x.value);
  const showKind = () => { const k = $('#c-kind')?.value; if (!k) return; $('#c-call').hidden = k !== 'call'; $('#c-book').hidden = k !== 'book'; };
  const setReply = (cid, open, as) => {
    const parent = (V.comments || []).find((c) => c.id === cid); if (!form || !parent) return;
    $('#c-reply').value = cid;
    const r = $('#c-replying'); r.hidden = false; r.textContent = `Replying to ${parent.by}: ${String(parent.text).split('\n')[0].slice(0, 80)}`;
    const opts = [['comment', 'Reply'], ...(open ? [['resolved', 'Mark resolved']] : []), ...(open === 'call' ? [['book', 'Book the call']] : [])];
    setHTML($('#c-kind'), opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''));
    $('#c-kind').value = as || 'comment'; $('#c-cancel-reply').hidden = false; showKind();
    $('#c-add').open = true; $('#c-text').focus();
  };
  $('#c-kind')?.addEventListener('change', showKind);
  for (const b of document.querySelectorAll('[data-c-reply]')) b.addEventListener('click', () => setReply(b.dataset.cReply, b.dataset.cOpen, b.dataset.cAs));
  $('#c-cancel-reply')?.addEventListener('click', () => route());
  form?.addEventListener('submit', (ev) => {
    ev.preventDefault(); if (!me()) return askName();
    const pid = myPersonId(), alias = (V.people || []).find((p) => p.id === pid)?.alias || '';
    const f = { type: form.dataset.onType, id: form.dataset.onId, kind: $('#c-kind').value, text: $('#c-text').value, reply_to: $('#c-reply').value, tagged: ticked('c-tag'), with: ticked('c-with'), slot: $('#c-slot').value, booked: $('#c-booked').value };
    prep(form, f.kind === 'resolved' ? 'Mark it resolved?' : f.kind === 'book' ? 'Book the call?' : 'Add this comment?', () => FU.commentFormFiles(V, f, { newId, by: me(), by_id: pid || '', at: nowIso(), from: alias, base: location.href.split('#')[0] }), (files) => FU.commentSummary(V, files));
  });
  $('#ini-join')?.addEventListener('submit', (ev) => { ev.preventDefault(); prep(ev.target, 'Join this initiative?', () => FU.joinFiles(V, ev.target.dataset.org, $('#ini-pick').value, nowIso()), (f) => FU.initiativeSummary(V, f, 'join')); });
  for (const b of document.querySelectorAll('[data-ini-leave]')) b.addEventListener('click', () => prep(null, 'Leave this initiative?', () => FU.leaveFiles(V, b.dataset.org, b.dataset.iniLeave, nowIso()), (f) => FU.initiativeSummary(V, f, 'leave')));
  $('#ini-new')?.addEventListener('submit', (ev) => { ev.preventDefault(); prep(ev.target, 'Start this initiative?', () => FU.newInitiativeFiles(V, { title: $('#ini-title').value, about: $('#ini-about').value, owner: $('#ini-owner').value, newId, at: nowIso() }), (f) => FU.initiativeSummary(V, f, 'new')); });
  $('#ini-stage')?.addEventListener('submit', (ev) => { ev.preventDefault(); prep(ev.target, 'Change its stage?', () => FU.initiativeStageFiles(V, ev.target.dataset.ini, $('#ini-stage-pick').value, nowIso(), { by: me(), by_id: myPersonId() || '' }), (f) => FU.initiativeSummary(V, f, 'stage')); });
  $('#task-claim')?.addEventListener('click', (ev) => prep(null, 'Take this task?', () => FU.claimFiles(V, ev.target.dataset.task, myPersonId(), nowIso()), (f) => FU.claimSummary(V, f)));
}
// Copy a QR picture to the clipboard as a PNG, twice the size with a white margin (WhatsApp keeps it readable).
async function copyPicture(imgEl) {
  const [head, data] = imgEl.src.split(','), type = (head.match(/data:([^;]+)/) || [])[1] || 'image/gif';
  const bin = atob(data), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const png = await new Promise((ok, no) => { const img = new Image(); img.onload = () => { const m = 48, c = document.createElement('canvas'); c.width = img.width * 2 + 2 * m; c.height = img.height * 2 + 2 * m; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, m, m, img.width * 2, img.height * 2); c.toBlob((b) => (b ? ok(b) : no(new Error('no image'))), 'image/png'); }; img.onerror = () => no(new Error('no image')); img.src = URL.createObjectURL(new Blob([bytes], { type })); });
  await navigator.clipboard.write([new ClipboardItem({ [png.type || 'image/png']: png })]);
}
// R39-0c: "Add a detail" signs the record (passkey step, C5), then the usual confirm step shows the text whole (A3) and
// the usual write path writes one new file, created only (A2). Each signed addition shown is checked here (C4, A6).
const ADD_EXISTS = 'Not written: a file is already at that place. Nothing was written.';
window.addEventListener('beforeunload', (ev) => { const a = String($('#add-text')?.value || '').trim(), q = String($('#ask-what')?.value || '').trim(); if (a || q) { ev.preventDefault(); ev.returnValue = a ? 'Leave without adding? What you wrote is not kept.' : 'Leave without asking? What you wrote is not kept.'; } });
function wireAdd() {
  $('#add-detail')?.addEventListener('submit', async (ev) => {
    ev.preventDefault(); const f = ev.target, err = $('#add-error'), text = $('#add-text').value;
    ADD_KEEP = { ref: `days/${f.dataset.date}/people/${f.dataset.slug}`, text };
    if (!me()) return askName();
    try {
      const mine = await ME.mySigner();
      const { path, record } = ADD.additionFile(V, { date: f.dataset.date, slug: f.dataset.slug, text, by: me(), at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), stem: ADD.addStem(), signer: mine?.fp });
      err.className = 'muted'; err.textContent = 'Signing with this browser\'s key…';
      const signed = await ME.signRecord(record);
      ask('Add this detail to the debrief?', () => ({ files: [{ path, text: ADD.additionText(signed), create: true }] }), ADD.confirmHtml(signed));
      if (PENDING) PENDING.words = ADD.addWords(signed); // ux A4 to A6
    } catch (e) { err.className = 'warn'; err.textContent = `Could not add this detail: ${String(e.message).replace(/\.$/, '')}. Nothing was written; what you wrote is still in the box.`; }
  });
  // ux A1, A3: a live count, the button off when empty or too long; A7: leaving the tab with text in the box asks first.
  $('#add-text')?.addEventListener('input', (ev) => { const t = ev.target.value; ADD_KEEP = { ref: `days/${ev.target.form.dataset.date}/people/${ev.target.form.dataset.slug}`, text: t }; $('#add-count').textContent = ADD.countLine(t); $('#add-detail button[type=submit]').disabled = !ADD.canAdd(t); });
  // R39-0d: "Ask the researcher", the same way (B1, D4): sign, the usual confirm with the question whole, one new file.
  $('#ask-research')?.addEventListener('submit', async (ev) => {
    ev.preventDefault(); const f = ev.target, err = $('#ask-error'), what = $('#ask-what').value;
    ASK_KEEP = { ref: `days/${f.dataset.date}/people/${f.dataset.slug}`, text: what };
    if (!me()) return askName();
    try {
      const mine = await ME.mySigner();
      const { path, record } = ADD.askFile(V, { date: f.dataset.date, slug: f.dataset.slug, what, by: me(), at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), stem: ADD.addStem(), signer: mine?.fp });
      err.className = 'muted'; err.textContent = 'Signing with this browser\'s key…';
      const signed = await ME.signRecord(record);
      ask('Ask the researcher this?', () => ({ files: [{ path, text: ADD.additionText(signed), create: true }] }), ADD.askConfirmHtml(signed));
      if (PENDING) PENDING.words = ADD.askWords(); // ux Q4, Q6
    } catch (e) { err.className = 'warn'; err.textContent = `Could not send this question: ${String(e.message).replace(/\.$/, '')}. Nothing was written; your question is still in the box.`; }
  });
  $('#ask-what')?.addEventListener('input', (ev) => { const t = ev.target.value; ASK_KEEP = { ref: `days/${ev.target.form.dataset.date}/people/${ev.target.form.dataset.slug}`, text: t }; $('#ask-count').textContent = ADD.askCountLine(t); $('#ask-research button[type=submit]').disabled = !ADD.canAsk(t); });
  const els = [...document.querySelectorAll('[data-addcheck]')];
  if (!els.length || !V) return;
  (async () => {
    const mine = await ME.mySigner(), keys = CV_.mergeKnown(MODE === 'vault' ? CV_.keysOfVault(V, VAULT_NAME) : [], await knownKeys());
    for (const a of ADD.shownAdditions(V, els.map((el) => el.dataset.addcheck))) {
      const s = await ADD.additionState(a.rec, { stem: a.stem, ref: a.ref, mine, keyFor: (fp) => ME.signerKey(fp, keys), verify: ME.verifyRecord });
      const head = document.querySelector(`[data-addhead="${CSS.escape(a.path)}"]`), isAsk = head?.dataset.kind === 'ask';
      const w = ADD.stateWords(s, String(a.rec.by || '').slice(0, 100) || 'someone not named', isAsk ? 'ask' : 'addition', head?.dataset.when || '');
      const el = els.find((x) => x.dataset.addcheck === a.path);
      if (el) { el.textContent = w.line; el.className = s.state === 'bad' ? 'small warn' : 'small muted'; }
      if (head && w.head) head.textContent = isAsk ? w.head : `${w.head}, ${head.dataset.when}`;
    }
  })().catch(() => { for (const el of els) { el.textContent = 'The signature could not be checked here.'; el.className = 'small warn'; } });
}
function wireActions() {
  if ($('.give img.qr')) OBS.record('key-shown', { page: 'me' });
  document.querySelectorAll('.send-key a').forEach((a) => a.addEventListener('click', () => { OBS.record('share-opened', { page: 'me' }); try { localStorage.setItem(SENT_KEY, '1'); } catch {} setTimeout(route, 300); }));
  wireBoard();
  $('#login')?.addEventListener('submit', async (ev) => { ev.preventDefault(); const n = $('#li-name').value.trim(); if (!n) return; setMyName(n); showName(); $('#form-error').textContent = 'Making this browser\'s key (a few seconds)…'; try { await ME.logIn(n); OBS.setBrowser((await ME.myKey())?.fp); OBS.record('login', { page: 'me' }); await route(); } catch (e) { $('#form-error').textContent = 'Not logged in: ' + e.message; } });
  const copied = (t) => { const el = $('#copy-status'); if (el) el.textContent = t; };
  $('#copykey')?.addEventListener('click', async () => { $('#mykey').select(); try { await navigator.clipboard.writeText($('#mykey').value); copied('Key text copied: paste it into WhatsApp.'); } catch { copied('Select the text and copy it.'); } });
  $('#copyqr')?.addEventListener('click', async () => { OBS.record('copy-qr', { page: 'me' });
    try { await copyPicture($('img.qr')); copied('QR image copied: paste it into WhatsApp.'); }
    catch { copied('Copying pictures does not work in this browser. Press and hold the QR code and choose Copy, or use Copy as text.'); } });
  // The self-serve join (org-task0063, join.mjs): Send my key, then Share this with the inviter, then Waiting.
  const joinSt = (t, bad) => { const el = $('#join-status'); if (el) { el.textContent = t; el.className = bad ? 'warn' : 'muted'; } };
  $('#join-send')?.addEventListener('click', async (ev) => {
    const inv = inviteContext(), by = inv?.by || 'Dinis'; ev.target.disabled = true; joinSt('Sending…');
    let r; try { r = await ME.sendJoin({ by, name: myName() }); } catch (e) { r = e; }
    const res = JN.sendResult(r, by); joinSt(res.text, !res.ok);
    if (res.ok) { setTimeout(() => { JN.setStep(store(), 'show'); route(); }, 900); }
    else if (res.manual) { JN.setStep(store(), 'manual'); route(); }
    else ev.target.disabled = false;
  });
  $('#join-share')?.addEventListener('click', async () => {
    const img = $('img.qr-mini'), by = inviteContext()?.by || 'Dinis';
    try {
      const file = new File([JN.dataUrlBlob(img.src)], 'my-crm-code.gif', { type: 'image/gif' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'My CRM code' });
      else { await copyPicture(img); joinSt(`Copied. Now paste it to ${by} on WhatsApp.`); await new Promise((ok) => setTimeout(ok, 1200)); }
      JN.setStep(store(), 'wait'); route();
    } catch (e) { if (e?.name !== 'AbortError') joinSt('Sharing did not work here. Save the picture and send it to ' + by + '.', true); }
  });
  // Your devices (org-task0066, devices.mjs): a device-key picture, read, checked here, then the usual confirm.
  const devSt = (t, bad) => { const el = $('#dev-status'); if (el) { el.textContent = t; el.className = bad ? 'warn' : 'muted'; } };
  const devPicture = async (file) => {
    if (!file) return; devSt('Reading the picture…');
    let text; try { text = await qrFromPicture(file); } catch (e) { return devSt('No QR code found in that picture. Try a sharper picture.', true); }
    const r = await DV.readDeviceKey(text); if (!r.ok) return devSt(r.why, true);
    devSt(''); const el = $('#dev-add');
    let files; try { files = DV.addDeviceFiles(V, myPersonId(), r, nowIso()); } catch (e) { return devSt(e.message, true); }
    if (el) el.open = false; ask('Add this device?', () => files, DV.addDeviceSummary(r));
  };
  $('#dev-file')?.addEventListener('change', (ev) => devPicture(ev.target.files?.[0]));
  const dd = $('#dev-drop');
  if (dd) { dd.addEventListener('click', () => $('#dev-file')?.click()); dd.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#dev-file')?.click(); } });
    dd.addEventListener('dragover', (e) => e.preventDefault()); dd.addEventListener('drop', (e) => { e.preventDefault(); devPicture(e.dataTransfer?.files?.[0]); }); }
  $('#dev-paste')?.addEventListener('click', async () => {
    try { for (const it of await navigator.clipboard.read()) { const t = it.types.find((x) => x.startsWith('image/')); if (t) return devPicture(await it.getType(t)); } devSt('There is no picture to paste. Copy the picture itself, then press Paste again.', true); }
    catch { devSt('Pasting pictures does not work in this browser. Choose the picture instead.', true); }
  });
  $('#join-again')?.addEventListener('click', () => { JN.setStep(store(), 'show'); route(); });
  $('#join-sent-other')?.addEventListener('click', () => { JN.setStep(store(), 'wait'); route(); });
  // Open one or more codes (sealed messages), then show everything added in one place. items: [{ label, text } | { label, error }].
  const openCodes = async (items) => { const st = $('#rc-status'), all = [], froms = [], failed = []; let token = false, note = '';
    st.className = 'muted';
    for (const [i, it] of items.entries()) {
      st.textContent = items.length > 1 ? `Opening ${i + 1} of ${items.length}…` : 'Opening…';
      const why = (m) => (items.length > 1 ? `${it.label}: ${m}` : m); // one code: the reason alone, no "the text:" in front
      if (it.error) { failed.push(why(it.error)); continue; }
      // A vault shared browser to browser (org-task0088 (c); Dinis answered org-dec00058 "both": known first, confirm
      // otherwise; cl-1.crm.vault-app's receive rules): a sender whose key this browser already verified in the open
      // vault opens at once; any other asks the person, never automatically, to compare the key with the sender.
      // In the page, never a browser dialog (cl-1.crm.design, 13:17 UTC): resolves true only on "Open it".
      const confirmSender = ({ groups }) => new Promise((resolve) => {
        const at = $('#rc-status') || $('#main h1'); if (!at) return resolve(false);
        addHTML(at, at.id === 'rc-status' ? 'beforebegin' : 'afterend', CV_.checkSenderPanel(groups));
        const box = document.querySelector('.check-sender'), done = (yes) => { box.remove(); document.removeEventListener('keydown', esc_); resolve(yes); };
        const esc_ = (e) => { if (e.key === 'Escape') done(false); };
        box.addEventListener('click', (e) => { const b = e.target.closest('[data-sender]'); if (b) done(b.dataset.sender === 'yes'); });
        document.addEventListener('keydown', esc_); box.scrollIntoView({ block: 'nearest' }); box.querySelector('[data-sender="no"]').focus();
      });
      // R2-2 (cl-2.crm.security): a token carried in the code is kept only on "Keep it"; the vaults open either way.
      const confirmToken = ({ from, replaces }) => new Promise((resolve) => {
        const at = $('#rc-status') || $('#main h1'); if (!at) return resolve(false);
        addHTML(at, at.id === 'rc-status' ? 'beforebegin' : 'afterend', `<section class="check-sender check-token" role="group" aria-labelledby="h-check-token"><h2 id="h-check-token">An access token came with it</h2><p>${esc(TK.grantQuestion({ from, replaces }))}</p><p><button type="button" data-token="yes">${replaces ? 'Use the new one' : 'Keep it'}</button> <button type="button" class="quiet" data-token="no">${replaces ? 'Keep mine' : 'Not now'}</button></p></section>`);
        const box = document.querySelector('.check-token'), done = (yes) => { box.remove(); document.removeEventListener('keydown', esc_); resolve(yes); };
        const esc_ = (e) => { if (e.key === 'Escape') done(false); };
        box.addEventListener('click', (e) => { const b = e.target.closest('[data-token]'); if (b) done(b.dataset.token === 'yes'); });
        document.addEventListener('keydown', esc_); box.scrollIntoView({ block: 'nearest' }); box.querySelector('[data-token="no"]').focus();
      });
      try { const r = await ME.receive(it.text, async (key) => JSON.parse((await readAll(await openVault(key)))['manifest.json'] || '{}').name, { confirm: confirmSender, confirmToken, knownKeys: MODE === 'vault' ? (V?.keys || []) : [] });
        if (!r.added.length && r.kept?.length) { const mine = await ME.vaults(); for (const k of r.kept) failed.push(`you already have ${mine.find((v) => v.id === k)?.name || 'that vault'}: kept yours`); continue; }
        if (!r.added.length) { OBS.record('open-fail', { page: 'me', reason: 'no-key' }); failed.push(why(`from ${r.from}, but there was no vault key in it`)); continue; }
        OBS.record('open-ok', { page: 'me' });
        for (const v of r.added) if (!all.some((x) => x.id === v.id)) all.push(v);
        if (!froms.includes(r.from)) froms.push(r.from); token = token || r.token; note = note || r.note;
      } catch (e) { OBS.record('open-fail', { page: 'me', reason: OBS.reasonOf(e.message) }); failed.push(why(e.message)); } }
    if (!all.length) { st.className = 'warn'; st.textContent = 'Not opened: ' + (failed.join('; ') || 'nothing to open'); return; }
    st.textContent = 'Opened. Updating your personal vault…';
    const pv = await syncPersonal({ add: all.map((v) => v.id), token });
    JUST_ADDED = { vaults: all, from: froms.join(', '), note, token, failed, pv }; route(); return true; };
  const openCode = (text) => openCodes([{ label: 'the text', text }]);
  // A hand-over waiting at for/<fp>/ (org-task0063): checked on each visit to You and every 30 s while here; shown as one
  // Open button (the passkey is asked only on a press). TODO with cl-1.crm.admin-dev and cl-1.crm.design: go on to their
  // welcome page (#/welcome) once it exists; until then the vault is shown as added here, as for any code.
  clearInterval(PICKUP_TIMER);
  if ($('#pickup') && !$('.demo-member')) { // never in the demo member's You: it would read this browser's real hand-over
    const check = async () => {
      if (!location.hash.startsWith('#/me') || !$('#pickup')) { clearInterval(PICKUP_TIMER); return; }
      const it = await ME.handoverWaiting(), box = $('#pickup'); if (!box) return;
      const ck = $('#join-checked'); if (ck) ck.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      if (!it) { box.hidden = true; return; }
      if (box.dataset.id === it.id && !box.hidden) return;
      box.dataset.id = it.id; box.hidden = false;
      const inv = inviteContext();
      if (JN.selfServe(inv)) { setHTML(box, JN.readyHtml(inv.by || 'Dinis')); const j = $('#join'); if (j) j.hidden = true; document.title = 'Ready: your vault'; }
      else setHTML(box, '<h2>Your vault is ready</h2><p>It was sealed for this browser. Open it here.</p><p><button type="button" class="big" id="pickup-open">Open it</button></p>');
      $('#pickup-open').addEventListener('click', async (ev) => { ev.target.disabled = true; if (!$('#rc-status')) addHTML(box, 'beforeend', '<p id="rc-status" class="muted" role="status"></p>'); if (await openCodes([{ label: 'the hand-over', text: it.sealed }])) ME.markPicked(it.id); else ev.target.disabled = false; });
    };
    check(); PICKUP_TIMER = setInterval(check, 30000);
  }
  // A sealed hand-over in the link (#/me?open=...): open it once, then take it out of the address and the history.
  const say = (t) => { const st = $('#rc-status'); st.className = 'warn'; st.textContent = t; };
  const fromLink = new URLSearchParams((location.hash.split('?')[1]) || '').get('open');
  if (fromLink && location.hash.startsWith('#/me') && $('#rc-status')) { history.replaceState(null, '', '#/me');
    // A link cut short (by WhatsApp, or half-copied) is not a code: say so plainly (cl-1.crm.sherpa, recheck 01).
    if (!ME.sealedTo(fromLink.slice(0, 20000))) { const by = inviteContext()?.by || 'Dinis'; say(`This link did not open a vault: it may have been cut short. Ask ${by} for a new link (step 3).`); }
    else openCode(fromLink.slice(0, 20000)); }
  // Files dropped, chosen or pasted: QR pictures, key texts (.txt) and zips of either, read in the order given.
  const fromFiles = async (files) => { OBS.record('drop', { page: 'me' }); const st = $('#rc-status'), items = [];
    st.className = 'muted'; st.textContent = 'Reading…';
    // inZip: an entry of a zip; a zip inside a zip is refused (security.b review 036, M2).
    const one = async (name, blob, inZip) => { name = safeName(name);
      if (blob.size > MAX_FILE) { items.push({ label: name, error: 'too big for a hand-over (over 20 MB)' }); return; }
      if (/^image\//.test(blob.type) || /\.(png|jpe?g|gif|webp|heic|bmp)$/i.test(name)) { try { items.push({ label: name, text: await qrFromPicture(blob) }); } catch (e) { items.push({ label: name, error: e.message }); } return; }
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (isZip(bytes)) { if (inZip) { items.push({ label: name, error: 'a zip inside a zip is not opened' }); return; } let ents; try { ents = await unzip(bytes); } catch (e) { items.push({ label: name, error: e.message }); return; }
        if (!ents.length) items.push({ label: name, error: 'the zip is empty' });
        for (const z of ents) await one(z.name, new Blob([z.bytes], { type: /\.png$/i.test(z.name) ? 'image/png' : /\.jpe?g$/i.test(z.name) ? 'image/jpeg' : '' }), true); return; }
      if (/\.(txt|json)$/i.test(name) || /^text\//.test(blob.type)) { items.push({ label: name, text: new TextDecoder().decode(bytes) }); return; }
      items.push({ label: name, error: 'not a picture, a text file or a zip' }); };
    for (const f of files) await one(f.name || 'the picture', f);
    st.textContent = `Read ${items.length} ${items.length === 1 ? 'code' : 'codes'}…`; await openCodes(items); };
  // The Paste button: the async clipboard API (Chrome, Edge, Safari, Firefox 127+), from the click itself. Safari shows a
  // small Paste bubble first. Where the API is missing or refused, the keyboard paste below still works.
  // Clipboard text goes to the parser only if it looks like a code (as for the keyboard paste); other text is never shown.
  const looksLikeCode = (t) => /pki\.sgit\.ai|m1\./.test(t || '');
  const notCode = () => { const st = $('#rc-status'); st.className = 'warn'; st.textContent = NOT_A_CODE(); };
  $('#pasteqr')?.addEventListener('click', async () => { OBS.record('paste', { page: 'me' }); const st = $('#rc-status'); st.className = 'muted'; st.textContent = 'Tap Paste when it appears.';
    try {
      if (navigator.clipboard?.read) { const files = [];
        for (const it of await navigator.clipboard.read()) { const t = it.types.find((x) => x.startsWith('image/'));
          if (t) { files.push(new File([await it.getType(t)], 'the pasted picture', { type: t })); continue; }
          if (it.types.includes('text/plain')) { const text = await (await it.getType('text/plain')).text(); if (looksLikeCode(text)) return openCode(text); if (text.trim()) return notCode(); } }
        if (files.length) return fromFiles(files);
      } else if (navigator.clipboard?.readText) { const text = await navigator.clipboard.readText(); if (looksLikeCode(text)) return openCode(text); if (text.trim()) return notCode(); }
      st.className = 'warn'; st.textContent = 'There is no QR picture or code on the clipboard: copy the picture first (in WhatsApp, press on it and choose Copy).';
    } catch (e) { st.className = 'warn'; st.textContent = 'This browser did not let the page read the clipboard: press and hold in the box below and choose Paste, or choose the picture.'; } });
  // The paste box: an empty box and text that is not a code each get their own plain message (cl-1.crm.sherpa, cold walk 01).
  $('#receive')?.addEventListener('submit', (ev) => { ev.preventDefault(); OBS.record('paste', { page: 'me' }); const t = $('#rc-text').value.trim();
    if (!t) return say(EMPTY_CODE());
    if (!looksLikeCode(t)) { OBS.record('open-fail', { page: 'me', reason: 'not-a-code' }); return say(NOT_A_CODE()); }
    openCode(t); });
  $('#qrfile')?.addEventListener('change', (ev) => { const f = [...ev.target.files]; if (f.length) fromFiles(f); ev.target.value = ''; });
  const drop = $('#drop');
  if (drop) {
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); const f = [...(e.dataTransfer?.files || [])]; if (f.length) fromFiles(f); else { const t = e.dataTransfer?.getData('text'); if (t) openCode(t); } });
    drop.addEventListener('click', () => $('#qrfile').click());
  }
  if (!window.__crmPaste) { window.__crmPaste = true; document.addEventListener('paste', (e) => { if (!location.hash.startsWith('#/me') || !$('#drop')) return; const f = [...(e.clipboardData?.items || [])].filter((i) => i.kind === 'file').map((i) => i.getAsFile()).filter(Boolean);
    if (f.length) { e.preventDefault(); fromFiles(f); return; }
    if (e.target.closest && e.target.closest('textarea, input')) return; const t = e.clipboardData?.getData('text'); if (t && /pki\.sgit\.ai|m1\./.test(t)) { e.preventDefault(); openCode(t); } }); }
  for (const b of document.querySelectorAll('[data-openv]')) b.addEventListener('click', async () => { const st = (t, bad) => { const el = $('#v-status') || $('#cv-status') || (() => { const p = document.createElement('p'); p.id = 'v-status'; p.setAttribute('role', 'status'); b.insertAdjacentElement('afterend', p); return p; })(); el.textContent = t; el.className = bad ? 'warn' : 'muted'; };
    try { await openKept(b.dataset.openv, st); } catch (e) { st('Could not open: ' + e.message, true); } });
  $('#vh-app')?.addEventListener('click', async () => { const s = $('#vh-app-st'); // F6: the vault header's button
    try { const key = await ME.vaultKey(VAULT_ID); if (!key) throw new Error('no key'); window.open(`https://dev.vault.sgraph.ai/en-gb/#${String(key).replace(/^sgit_private_vault_/, '')}`, '_blank', 'noopener'); if (s) s.textContent = ''; }
    catch { if (s) { s.className = 'small warn'; s.textContent = 'This browser does not keep this vault\'s key, so it cannot open it there: open the vault app and enter your key.'; } } });
  for (const b of document.querySelectorAll('[data-vaultapp]')) b.addEventListener('click', async () => {
    // The vault app takes the key after '#', which a browser never sends to a server. Opened in a new tab, without an opener.
    try { const key = await ME.vaultKey(b.dataset.vaultapp); const bare = String(key).replace(/^sgit_private_vault_/, ''); window.open(`https://dev.vault.sgraph.ai/en-gb/#${bare}`, '_blank', 'noopener'); }
    catch (e) { st('Could not open: ' + e.message, true); } });
  for (const b of document.querySelectorAll('[data-simreply]')) b.addEventListener('click', () => { if (!me()) return askName(); const p = V.people.find((x) => x.id === b.dataset.simreply); if (!p) return;
    const text = prompt(`What does ${p.name} (synthetic) reply? One line, it is logged as a simulated reply.`, 'Thanks, interested: can we talk next week?'); if (!text) return;
    ask(`Log a simulated reply from ${p.name}?`, () => actionFile(V, { id: newId('a'), org: p.org, person: p.id, kind: 'email', direction: 'in', at: nowIso().slice(0, 10), by: me(), summary: 'Simulated reply: ' + text, logged_at: nowIso(), simulated: true })); });
  for (const b of document.querySelectorAll('[data-forgetv]')) b.addEventListener('click', async () => { if (confirm('Forget this vault in this browser? The vault itself is not touched.' + (ME.personalVault() ? ' It is also taken out of your personal vault, so your other browsers forget it on their next Bring my vaults.' : ''))) { await ME.forgetVault(b.dataset.forgetv); { const s = copyStore(); if (s) await CACHE.clear(s, b.dataset.forgetv).catch(() => {}); } const pv = await syncPersonal({ remove: [b.dataset.forgetv] }); await route(); const st = $('#v-status'); if (st && pv) st.textContent = pv; } });
  $('#pv-setup')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const st = (t, bad) => { const el = $('#pv-status'); if (el) { el.textContent = t; el.className = bad ? 'warn' : 'muted'; } };
    // The token is asked for only once the person chose to set it up, and only if none is kept here.
    if (TOKEN_FROM_HANDOVER && !(await kept('token:sg-send').catch(() => false))) return st(NO_TOKEN, true);
    if (!$('#pv-token') && !(await kept('token:sg-send').catch(() => false))) { setHTML($('#pv-token-slot'), '<label>Your SG/Send access token, used once to make the vault <input id="pv-token" type="password" spellcheck="false" required></label>'); $('#pv-token').focus(); st('Your access token is needed once, to make the vault.'); return; }
    const token = ($('#pv-token')?.value || '').trim(); if ($('#pv-token')) $('#pv-token').value = '';
    const btn = ev.target.querySelector('button'); btn.disabled = true;
    try {
      st('Making your vault…');
      const r = await ME.setUpPersonalVault({ owner: myName() || 'me', token, at: nowIso(), build: personalVaultFiles, create: createCrmVault });
      PV_NEW = r; route();
    } catch (e) { btn.disabled = false; st('Not set up: ' + e.message, true); }
  });
  const pvSt = (t, bad) => { const el = $('#pv-status'); if (el) { el.textContent = t; el.className = bad ? 'warn' : 'muted'; } };
  const pvDone = (r, what) => `${what}: ${r.vaults} vault key${r.vaults === 1 ? '' : 's'}${r.token ? ' and your access token' : ''} now in this browser.${r.dropped ? ` ${r.dropped} no longer in your personal vault, so forgotten here.` : ''}`;
  const pvBusy = async (btn, work) => { if (btn) btn.disabled = true; try { await work(); } catch (e) { pvSt('Not done: ' + e.message, true); } finally { if (btn) btn.disabled = false; } };
  $('#pv-load')?.addEventListener('click', (ev) => pvBusy(ev.target, async () => {
    pvSt('Opening your personal vault…');
    const { p } = await openPersonal(await ME.personalKey());
    pvSt(pvDone(await ME.loadKeychain(p), 'Done'));
  }));
  const showBrowsers = async () => {
    const { p } = await openPersonal(await ME.personalKey()), me = (await ME.thisBrowser()).fp;
    const rows = (p.browsers?.browsers || []).map((x) => `<li><strong>${esc(x.label)}</strong> <code class="small">${esc(x.fp)}</code> <span class="muted small">added ${esc(String(x.added_at).slice(0, 10))}${x.recovered_at ? ', recovered' : ''}${x.revoked_at ? `, removed ${esc(String(x.revoked_at).slice(0, 10))}` : ''}</span>${x.fp === me ? ' <span class="small">(this browser)</span>' : !x.revoked_at ? ` <button type="button" class="small quiet" data-pvrevoke="${esc(x.fp)}">Remove</button>` : ''}</li>`);
    setHTML($('#pv-blist'), `<ul class="list browsers">${rows.join('')}</ul><p class="muted small">A removed browser forgets the keys it took from your personal vault the next time it opens it. To cut off a lost browser for good, the vault itself must be replaced (not built yet).</p>`);
    for (const btn of document.querySelectorAll('[data-pvrevoke]')) btn.addEventListener('click', () => pvBusy(btn, async () => {
      if (!confirm('Remove this browser from your personal vault?')) return;
      await ME.unlock({ step: true });
      const { vault, p: now } = await openPersonal(await ME.personalKey());
      await writeFiles(vault, await pvToken(now), [browserFile(now, { revoke: btn.dataset.pvrevoke, by_fp: me, at: nowIso() })]);
      await showBrowsers(); pvSt('Removed.');
    }));
  };
  $('#pv-bshow')?.addEventListener('click', (ev) => pvBusy(ev.target, showBrowsers));
  $('#pv-add-form')?.addEventListener('submit', (ev) => { ev.preventDefault(); pvBusy(ev.target.querySelector('button'), async () => {
    if (!$('#pv-add-key').value.trim()) throw new Error("choose the new browser's QR picture first");
    const r = await ME.sealPersonalFor($('#pv-add-key').value, $('#pv-add-name').value);
    pvSt('Adding it to your list…');
    const { vault, p } = await openPersonal(await ME.personalKey());
    const f = browserFile(p, { add: r.browser, by_fp: (await ME.thisBrowser()).fp, at: nowIso() });
    await writeFiles(vault, await pvToken(p), [f]);
    $('#pv-add-key').value = '';
    setHTML($('#pv-add-out'), `<p><strong>${esc(r.browser.label)} added.</strong> Open this picture on that browser: You, Keep your vaults on a new browser, Already have a personal vault. It works for 24 hours, only there.</p>
      ${qrSave(r.qrText, 'personal-vault-for-' + r.browser.label.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase(), 'QR picture of your personal vault, sealed to the new browser')}`);
    pvSt('');
  }); });
  // QR pictures in, for the new browser's key, a sealed code and the recovery key (keys move as pictures only).
  for (const [pic, field] of [['#pv-add-pic', '#pv-add-key'], ['#pv-code-pic', '#pv-code'], ['#pv-rec-pic', '#pv-rec']]) $(pic)?.addEventListener('change', async (ev) => {
    const f = ev.target.files?.[0]; if (!f) return;
    try { $(field).value = (await qrFromPicture(f)).trim(); $(field).dispatchEvent(new Event('input')); pvSt('Picture read.'); } catch (e) { pvSt('Not read: ' + e.message, true); }
  });
  $('#pv-code')?.addEventListener('input', () => { const fp = ME.sealedFrom($('#pv-code').value), el = $('#pv-code-from'); if (!el) return; el.hidden = !fp; el.textContent = fp ? `Sealed by the browser with the key ${fp}. On that browser, You shows "This browser's key": check it is the same.` : ''; });
  $('#pv-rotate-go')?.addEventListener('click', (ev) => pvBusy(ev.target, async () => {
    await ME.unlock({ step: true });
    pvSt('Opening your personal vault…');
    const { vault, p } = await openPersonal(await ME.personalKey()), me = (await ME.thisBrowser()).fp, at = nowIso();
    const others = (p.browsers?.browsers || []).filter((b) => !b.revoked_at && b.fp !== me);
    if (!confirm(`Replace your personal vault? ${others.length ? `These browsers stay on the new list and get a code: ${others.map((b) => b.label).join(', ')}. Remove any lost one first.` : 'Only this browser is on the list.'}`)) { pvSt(''); return; }
    const token = await pvToken(p), r = rotatePersonalFiles(p, { at, by_fp: me });
    pvSt('Making the new vault…');
    const { key } = await createCrmVault(token, r.files, { name: `${p.manifest.owner}'s personal vault`, description: 'A personal vault (crm.personal/1), made by the CRM tool site' });
    const newId = await ME.adoptRotated(key, at), codes = [];
    for (const b of r.seal_to) { const entry = (p.browsers?.browsers || []).find((x) => x.fp === b.fp); try { codes.push({ label: b.label, ...(await ME.sealPersonalToListed(entry)) }); } catch (e) { codes.push({ label: b.label, error: e.message }); } }
    pvSt('Marking the old vault as moved…');
    await writeFiles(vault, token, movedFiles(p, { to: newId, at, by_fp: me }));
    PV_ROT = { id: newId, key, codes, exposed: r.exposed }; route();
  }));
  $('#pv-code-form')?.addEventListener('submit', (ev) => { ev.preventDefault(); pvBusy(ev.target.querySelector('button'), async () => {
    if (!$('#pv-code').value.trim()) throw new Error('choose the picture your other browser made first');
    const o = await ME.openPersonalCode($('#pv-code').value);
    pvSt('Opening your personal vault…');
    const { p } = await openPersonal(o.key);
    const r = await ME.adoptPersonal(o.key, p, { signer: o.signer, envelope: o.envelope, at: nowIso() });
    $('#pv-code').value = ''; route(); pvSt(pvDone(r, 'Your personal vault is open here') + (r.verified ? ' The code\'s signature checked against the browser listed in it.' : ''));
  }); });
  $('#pv-rec-form')?.addEventListener('submit', (ev) => { ev.preventDefault(); pvBusy(ev.target.querySelector('button'), async () => {
    const key = $('#pv-rec').value.trim(); $('#pv-rec').value = '';
    if (!key) throw new Error('choose the picture of your recovery key first');
    if (keyKind(key) !== 'vault') throw new Error('that picture is not a recovery key');
    await ME.unlock({ step: true });
    pvSt('Opening your personal vault…');
    const { vault, p } = await openPersonal(key), me = await ME.thisBrowser(), at = nowIso();
    let q = p;
    if (!browserActive(p, me.fp)) { const f = browserFile(p, { add: me, recovery: true, at }); await writeFiles(vault, await pvToken(p), [f]); q = { ...p, browsers: JSON.parse(f.text) }; }
    const r = await ME.adoptPersonal(key, q, { recovered: true, at });
    route(); pvSt(pvDone(r, 'Recovered: this browser is on your list'));
  }); });
  $('#pv-copy')?.addEventListener('click', () => { $('#pv-key').select(); navigator.clipboard?.writeText($('#pv-key').value).catch(() => {}); });
  $('#pv-done')?.addEventListener('click', () => route());
  // The escape valve on You (Dinis Cruz, 2 Dec 2026; case-906d6e): turn the passkey lock off in this browser.
  $('#passkey-off')?.addEventListener('click', () => { if (confirm('Turn off the passkey in this browser? Your key and your vaults stay here; only the passkey lock is removed.')) { ME.forgetPasskey(); route(); } });
  $('#logout')?.addEventListener('click', async () => { if (confirm('Log out of this browser? The vault keys kept here are removed.')) { await ME.logOut(); { const s = copyStore(); if (s) await CACHE.clear(s).catch(() => {}); } JN.clearStep(store()); await loadDemo(); location.hash = '#/me'; route(); } });
  $('#i-file')?.addEventListener('change', async (ev) => { const f = ev.target.files[0]; if (f) $('#i-text').value = await f.text(); });
  $('#import')?.addEventListener('submit', (ev) => { ev.preventDefault(); if (!me()) return askName(); ask('Import these?', () => {
    const { files, report } = importFiles(V, $('#i-text').value, { by: me(), at: nowIso() });
    const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;
    const note = `${plural(report.orgs, 'new company (with its lead row)', 'new companies (each with its lead row)')}, ${plural(report.people, 'new person', 'new people')}, ${plural(report.actions, 'contact logged as an action', 'contacts logged as actions')}.` + (report.skipped.length ? ` Skipped ${report.skipped.length}: ${report.skipped.join('; ')}.` : '') + (report.unknown_columns.length ? ` Columns ignored: ${report.unknown_columns.join(', ')}.` : '');
    return { files, note };
  }); });
  // F9: Later and Not now on a reach-out decision, through the usual "what will be written" step.
  const roRow = (org) => reachOutQueue().find((r) => r.org === org);
  for (const f of document.querySelectorAll('.ro-later-form')) f.addEventListener('submit', (ev) => { ev.preventDefault(); if (!me()) return askName(); const r = roRow(f.dataset.org); if (!r) return; ask(`Decide about ${r.name} again later?`, () => RO.laterFiles(V, r, { date: f.elements.day.value, by: me(), at: nowIso(), now: NOW })); });
  for (const b of document.querySelectorAll('[data-ronot]')) b.addEventListener('click', () => { if (!me()) return askName(); const r = roRow(b.dataset.ronot); if (!r) return; ask(`Not now: park ${r.name}?`, () => ({ files: RO.notNowFiles(V, r, { by: me(), at: nowIso() }), note: 'Parked: it leaves the reach-out list and the open board, and stays under Parked. You can move it back from its page.' })); });
  $('#log-action')?.addEventListener('submit', (ev) => { ev.preventDefault(); if (!me()) return askName(); { const org = ev.target.dataset.org, person = $('#a-person').value || null, direction = $('#a-dir').value, warn = nudgeWarning(V, { org, person, direction }); const logDraft = Object.fromEntries(['a-kind', 'a-dir', 'a-at', 'a-person', 'a-sum'].map((k) => [k, $('#' + k)?.value ?? ''])); ask(warn ? 'Reached before: log this anyway?' : 'Log this action?', () => { const files = actionFile(V, { id: newId('a'), org, person, kind: $('#a-kind').value, direction, at: $('#a-at').value, by: me(), summary: $('#a-sum').value, logged_at: nowIso() }); return warn ? { files, note: warn + ' Check this is not a second nudge before writing it.' } : files; }); if (PENDING) PENDING.logDraft = logDraft; } });
  $('#edit-hot')?.addEventListener('submit', (ev) => { ev.preventDefault(); ask('Change this case?', () => onboardingFile(V, ev.target.dataset.case, { stage: $('#h-stage').value, waits: $('#h-waits').value, next_step: $('#h-next').value.trim(), next_step_due: $('#h-due').value, by: me(), at: nowIso() })); });
  $('#add-hot')?.addEventListener('submit', (ev) => { ev.preventDefault(); ask('Start a case?', () => onboardingFile(V, newCaseId(), { stage: 'invited', org: $('#h-org').value || null, by: me(), at: nowIso() })); });
  $('#welcome-hide')?.addEventListener('click', () => { try { localStorage.setItem(WELCOME_KEY, '1'); } catch {} $('.welcome')?.remove(); });
  $('#decide')?.addEventListener('submit', (ev) => { ev.preventDefault(); const option = ev.submitter?.value; if (!option) return; askAnswer(ev.target.dataset.org, option, ($('#d-note')?.value || '').trim()); });
  wireFollowUp(); wireCrud(); wireCreate(); wireAdd(); wireTasksBoard(); wireVaultPage();
  $('#person-ask-research')?.addEventListener('click', () => askResearch(safeDecode((location.hash.match(/^#\/person\/([^?#]+)/) || [])[1] || '')));
  $('#edit-lead')?.addEventListener('submit', (ev) => { ev.preventDefault(); ask('Change this lead?', () => leadEditFile(V, ev.target.dataset.org, { stage: $('#l-stage').value, owner: $('#l-owner').value.trim(), next_step: $('#l-next').value.trim(), next_step_due: $('#l-due').value, links: $('#l-links')?.value, at: nowIso() })); });
  $('#add-org')?.addEventListener('submit', (ev) => { ev.preventDefault(); ask('Add this company?', () => companyFiles(V, { id: newId('o'), name: $('#o-name').value, domain: $('#o-domain').value, kind: $('#o-kind').value, next_step: $('#o-next').value.trim(), owner: me(), at: nowIso() })); });
  checkKeys();
  if ($('#for-you-note')) forYouNote();
  for (const f of document.querySelectorAll('form.decide')) f.addEventListener('submit', async (ev) => { ev.preventDefault(); const id = f.dataset.dec, st = f.querySelector('[data-decst]');
    const choice = {}; for (const inp of f.querySelectorAll('input[type=radio]:checked')) choice[inp.name.slice(2)] = inp.value;
    try { st.className = 'muted small'; st.textContent = 'Signing and sending…'; const r = await ME.forYou(); const it = r.items.find((x) => x.id === id && x.decision);
      if (!it) throw new Error('the question is gone'); const a = await ME.answerDecision(it.decision, { choice, text: f.querySelector('[data-note]').value }, me());
      st.className = 'small'; st.textContent = `Sent: ${Object.entries(a.choice).map(([k, v]) => `${k} ${v}`).join(', ') || 'your note'}, signed with your key. The agent that asked will act on it.`; f.querySelector('button').textContent = 'Answer again'; }
    catch (e) { st.className = 'warn'; st.textContent = 'Not sent: ' + e.message; } });
  $('#basis-form')?.addEventListener('submit', (ev) => { ev.preventDefault(); if (!me()) return askName(); const person = $('#b-person').value, text = $('#b-text').value.trim();
    ask(text ? 'Record this basis for email?' : 'Withdraw this basis for email?', () => basisFile(V, { person, text, by: me(), at: nowIso() })); });
  $('#write-email')?.addEventListener('submit', (ev) => { ev.preventDefault(); if (!me()) return askName(); const org = ev.target.dataset.org, person = $('#e-person').value, warn = nudgeWarning(V, { org, person, direction: 'out' });
    ask(warn ? 'Reached before: write this email anyway?' : 'Write this email to the Outbox?', () => { const files = outboxDraftFile(V, { id: newId('d'), org, person, subject: $('#e-subject').value, text: $('#e-text').value, created_at: nowIso(), created_by: me() }); return warn ? { files, note: warn } : files; }); });
  for (const b of document.querySelectorAll('[data-approve]')) b.addEventListener('click', async () => { const st = $('#ob-status'); const d = V.outbox.find((x) => x.id === b.dataset.approve);
    try { st.className = 'muted'; st.textContent = 'Signing…'; BATCH_ID = BATCH_ID || ME.newBatchId(); const a = await ME.approveDraft(d, BATCH_ID); ask(`Sign off "${EV.markHidden(d.subject)}" for batch ${BATCH_ID}?`, () => ({ files: [approvalFile(a)], note: `${hiddenWords(d) ? hiddenWords(d) + ' ' : ''}Signed by your key ${a.key_fingerprint} over the draft's exact content (sha256 ${a.draft_sha256.slice(0, 16)}…). The Gmail tool sends it only in this batch, and only if your key is pinned there.` })); }
    catch (e) { st.className = 'warn'; st.textContent = 'Not signed: ' + e.message; } });
  for (const el of document.querySelectorAll('[data-apcheck]')) { const r = outbox(V).find((x) => x.draft.id === el.dataset.apcheck); if (r?.state === 'approved') ME.checkApproval(r.draft, r.approved).then((c) => { if (!c.hashOk) { el.textContent = 'Changed after sign-off'; el.className = 'badge d-approved key-bad'; } else if (c.ok && c.mine) { el.textContent = 'Signed off by you ✓'; el.className = 'badge d-approved key-ok'; } else { el.textContent = 'Signed off (another key)'; el.className = 'badge d-approved key-other'; } }); }
  // Each .grid cell carries its column's heading as data-label: on a phone the table stacks and the label prints first.
  for (const t of document.querySelectorAll('table.grid')) { const heads = [...t.querySelectorAll('thead th')].map((h) => h.textContent.trim());
    for (const tr of t.querySelectorAll('tbody tr')) [...tr.children].forEach((td, i) => { if (heads[i] && !td.hasAttribute('colspan')) td.dataset.label = heads[i]; }); }
  for (const f of document.querySelectorAll('[data-keyfile]')) f.addEventListener('change', async (ev) => { const file = ev.target.files[0], pid = f.dataset.keyfile; if (!file) return;
    try { $(`[data-keytext="${pid}"]`).value = await qrFromPicture(file); $(`[data-keyhow="${pid}"]`).value = 'qr'; } catch (e) { $(`[data-keyerr="${pid}"]`).textContent = e.message; } });
  for (const form of document.querySelectorAll('form.add-key')) form.addEventListener('submit', async (ev) => { ev.preventDefault(); const pid = form.dataset.person, err = $(`[data-keyerr="${pid}"]`);
    if (!me()) return askName();
    try { err.className = 'muted'; err.textContent = 'Checking…'; const got = await ME.readTheirKey($(`[data-keytext="${pid}"]`).value), mine = await ME.myVerifier();
      if (!mine) throw new Error('log in first, on the You page: the key is signed for with your own');
      const rec = await ME.signKeyRecord(keyRecord(V, { person: pid, ...got, how: $(`[data-keyhow="${pid}"]`).value, verified_by: me(), verified_at: nowIso(), ...mine }));
      ask(`Record ${V.people.find((p) => p.id === pid)?.name}'s key?`, () => ({ files: [keyFile(rec)], note: `Key ${rec.fp}${rec.label ? ` (${rec.label})` : ''}, signed for by you (${rec.verifier_fp}).` }));
    } catch (e) { err.className = 'warn'; err.textContent = 'Not added: ' + e.message; } });
  // Change token (design, 13:08 UTC): kept locked to this browser's key, never shown back or logged.
  $('#ct-form')?.addEventListener('submit', async (ev) => { ev.preventDefault(); const f = $('#ct-token'), t = f.value.trim(); f.value = ''; if (!t) return;
    try { const id = await existingIdentity(); if (!id) throw new Error('log in first'); await keep(id, 'token:sg-send', t); $('#ct-status').textContent = 'Kept in this browser.'; }
    catch (e) { $('#ct-status').textContent = 'Not kept: ' + e.message; } });
  // Add a person in one step (org-task0088, design): the company is matched by name, or made with them.
  $('#add-one-form')?.addEventListener('submit', (ev) => { ev.preventDefault(); if (!me()) return askName();
    ask('Add this person?', () => CV_.personWithCompany(CV(), { name: $('#ap-name').value, email: $('#ap-email').value, company: $('#ap-company').value, met: $('#ap-met').value, link: $('#ap-link').value }, { companyFiles, personFile, newId, owner: me(), at: nowIso() })); });
  $('#add-person')?.addEventListener('submit', (ev) => { ev.preventDefault(); ask('Add this person?', () => personFile(V, { id: newId('p'), name: $('#p-name').value, email: $('#p-email').value, type: $('#p-type').value, twin: $('#p-twin').value, role: $('#p-role').value, met: $('#p-met').value, org: ev.target.dataset.org, by: me(), at: nowIso() })); });
  $('#nk-copy')?.addEventListener('click', () => { $('#nk').select(); navigator.clipboard?.writeText($('#nk').value).catch(() => {}); });
  $('#nk-done')?.addEventListener('click', () => { NEWKEY = null; route(); });
  for (const b of document.querySelectorAll('[data-link]')) b.addEventListener('click', () => {
    const org = b.dataset.pick ? document.querySelector(`select[data-for="${b.dataset.link}"]`).value : b.dataset.org;
    const person = V.people.find((x) => x.id === b.dataset.person)?.org === org ? b.dataset.person : null;
    askLink(b.dataset.link, org, person);
  });
  for (const b of document.querySelectorAll('[data-unlink]')) b.addEventListener('click', () => askUnlink(b.dataset.unlink));
  $('#w-go')?.addEventListener('click', doPending);
  $('#w-check')?.addEventListener('click', checkAgain);
  $('#w-cancel')?.addEventListener('click', async () => {
    const draft = PENDING?.restartCall;
    if (PENDING?.unconfirmed) WRITE_RESULT = { ...WR.writeResult({ ok: true, at: new Date(PENDING.wroteAt), unknown: PENDING.unconfirmed }), page: PENDING.from || pagePath() };
    PENDING = null;
    await route();
    if (draft && !PENDING) {
      const call = document.getElementById(`c-${draft.id}`);
      const target = call?.querySelector(':scope > details.c-edit > summary') || call || $('#h-comments') || $('#main h1');
      if (target && target.tagName !== 'SUMMARY') target.tabIndex = -1;
      target?.focus();
    }
  });
  // R2-2: forget the token this write would use, here and in this tab; the panel then asks for one (the vault keys stay).
  $('#w-forget')?.addEventListener('click', async () => { await forget(TK.TOKEN_SLOT).catch(() => {}); TOKEN = ''; TOKEN_WHERE = 'browser'; PENDING.focus = true; route(); });
}


// Where you have been (Dinis Cruz, 1 Dec 2026: "breadcrumbs or even where I was, like trail ... I arrive here from the
// contacts ... but the only link back is to the lead board"). Kept for this tab only (sessionStorage), never sent.
const TRAIL_KEY = 'crm.trail', TRAIL_MAX = 8;
const PAGE_TITLES = { decisions: 'Decisions', welcome: 'Welcome', for: 'For you', today: 'Today', hot: 'Hot list', board: 'Lead board', 'follow-ups': 'Follow-ups', contacts: 'Contacts', people: 'People', outbox: 'Outbox', import: 'Import', threads: 'Unlinked threads', tasks: 'Tasks board', vault: 'Vault', admin: 'Admin', initiatives: 'Initiatives', me: 'You', open: 'Open with a vault key', draft: 'Draft', create: 'Make a vault' };
function readTrail() { try { const t = JSON.parse(sessionStorage.getItem(TRAIL_KEY) || '[]'); return Array.isArray(t) ? t.filter((e) => e && typeof e.h === 'string' && e.h.startsWith('#/')) : []; } catch { return []; } }
function pageTitle(page, id, query) {
  if (page === 'company') return V?.orgs.find((o) => o.id === id)?.name || 'Company';
  if (page === 'decision') { const d = decisionFor(V, id); return d ? `Decision: ${d.task ? allTasks().find((t) => t.id === d.task)?.title || dTitle(d) : dTitle(d)}` : 'Decision'; }
  if (page === 'task') return allTasks().find((t) => t.id === id)?.title || 'Task';
  if (page === 'initiative') return (V?.initiatives || []).find((i) => i.id === id)?.title || 'Initiative';
  if (page === 'board' && query) { const f = boardQuery(); const parts = Object.entries(f).map(([k, v]) => filterValue(k, v)); return parts.length ? `${boardTitle()}: ${parts.join(', ')}` : boardTitle(); }
  return PAGE_TITLES[page] || 'Today';
}
function stepTrail(page, id, query) {
  // Make a vault is one short path, not the history (design, 15:45 UTC: it read "Make a vault > You > Make a vault > Make
  // a vault"): "You > Make a vault", then "You > <vault name> > Share it" (or "Where it lives"). Not added to the trail.
  if (page === 'create') {
    const q = new URLSearchParams(query || ''), sid = q.get('share') || q.get('where'), name = sid && CREATE?.vault?.id === sid ? CREATE.vault.name : null;
    return name ? [{ h: '#/me', t: 'You' }, { h: '#/me', t: name }, { h: location.hash, t: q.get('share') ? 'Share it' : 'Where it lives' }] : [{ h: '#/me', t: 'You' }, { h: location.hash, t: 'Make a vault' }];
  }
  const h = location.hash || '#/today', t = pageTitle(page, id, query);
  let trail = readTrail();
  const i = trail.findIndex((e) => e.h === h);
  if (i >= 0) trail = trail.slice(0, i + 1); else trail.push({ h, t });
  trail[trail.length - 1].t = t;
  trail = trail.slice(-TRAIL_MAX);
  try { sessionStorage.setItem(TRAIL_KEY, JSON.stringify(trail)); } catch {}
  return trail;
}
function trailBack() { const t = readTrail(), cur = location.hash; const prev = [...t].reverse().find((e) => e.h !== cur); return prev || { h: '#/board', t: 'Lead board' }; }
function drawTrail(trail) {
  const el = $('#trail'); if (!el) return;
  el.hidden = trail.length < 2;
  setHTML(el, trail.length < 2 ? '' : `<ol>${trail.map((e, i) => i === trail.length - 1 ? `<li aria-current="page">${esc(e.t)}</li>` : `<li><a href="${esc(e.h)}">${esc(e.t)}</a></li>`).join('')}</ol>`);
}

// Five ways to see the CRM (Dinis Cruz, 1 Dec 2026: "5 very different ways to see this and different color schemes,
// including the night one, dark mode"), after a.crm.design's five designs. Kept in this browser only.
const THEME_KEY = 'crm.theme', THEMES = ['auto', 'day', 'board', 'ledger', 'map', 'night'];
// The theme moved from the top bar to You, beside How it looks (org-task0064, crm-ux-035).
const THEME_NAMES = { auto: 'Auto (Day or Night)', day: 'Day', board: 'Board', ledger: 'Ledger', map: 'Map', night: 'Night' };
function savedTheme() { try { const t = localStorage.getItem(THEME_KEY); return THEMES.includes(t) ? t : 'auto'; } catch { return 'auto'; } }
function applyTheme(t) {
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const sel = $('#theme'); if (sel) sel.value = t;
}

// ===== The Board: the first design after The Day (cl-1.crm.design, 1 Dec 2026; spec: designs-and-themes.html) =====
// A design changes layouts; a theme only colours (Dinis Cruz, 1 Dec 2026: "a design is very different from a theme").
// data-design sits beside data-theme on <html>; kept per browser (crm.design) and overridable with ?design=board.
// Adopted from Site__Agent__Design c58a9af (site/designs/crm-tool/adopt/the-board/) by cl-1.crm.admin-dev, with the
// Move confirm as a sentence; the table is boardTable(), and wireActions() calls wireBoard() first. Uses only app.js's own helpers: V, NOW, esc, day, stageName, draftBadge, openDecisions,
// boardQuery, boardHref, filterBoard, leadBoard, leadEditFile, ask, canEdit, me, nowIso, addCompanyForm.
const DESIGN_KEY = 'crm.design';
const DESIGNS = [
  { id: 'day', name: 'The Day', north: 'What needs me today?', home: '#/today' },
  { id: 'board', name: 'The Board', north: 'Where is each deal, and what is stuck?', home: '#/board' },
];
function savedDesign() {
  const q = new URLSearchParams(location.search).get('design');
  if (DESIGNS.some((d) => d.id === q)) return q;
  try { const t = localStorage.getItem(DESIGN_KEY); return DESIGNS.some((d) => d.id === t) ? t : 'day'; } catch { return 'day'; }
}
function applyDesign(id) { document.documentElement.dataset.design = id; }
const design = () => document.documentElement.dataset.design || 'day';
applyDesign(savedDesign());
function setDesign(id) { try { localStorage.setItem(DESIGN_KEY, id); } catch {} applyDesign(id); route(); }

// The design chooser, for the You page ("How it looks"): one card per design, each with its north.
function designChooser() {
  return `<section class="how-it-looks" aria-labelledby="h-design"><h2 id="h-design">How it looks</h2>
  <p class="muted small ux-line">${esc(uxLineNow())}</p>
  <fieldset class="designs"><legend>Design: what comes first</legend>${DESIGNS.map((d) => `<label class="design-card${design() === d.id ? ' on' : ''}"><input type="radio" name="design" value="${esc(d.id)}"${design() === d.id ? ' checked' : ''}> <b>${esc(d.name)}</b><span>${esc(d.north)}</span></label>`).join('')}</fieldset>
  <p class="theme-pick"><label for="theme">Theme</label> <select id="theme">${THEMES.map((t) => `<option value="${t}"${savedTheme() === t ? ' selected' : ''}>${esc(THEME_NAMES[t])}</option>`).join('')}</select></p></section>`;
}

// Days since the last contact, in words a person reads at a glance.
const quietDays = (r) => (r.last_contact ? Math.floor((NOW - Date.parse(r.last_contact.date)) / 864e5) : null);
const ageClass = (d) => (d == null ? 'age-none' : d <= 7 ? 'age-fresh' : d <= 14 ? 'age-cooling' : 'age-cold');

// The board's name as the menu says it (the vault's manifest sections; "Lead board" by default), so heading and menu agree.
const boardTitle = () => sectionsFor(MODE === 'demo' ? null : CRM_MANIFEST).find((x) => x.id === 'board')?.title || 'Lead board';
// Open tasks and waiting decisions on the board (QA-010, high: after board items left the lead rows in c4f8e5b, the team
// vault's 34 open tasks and 42 decisions were on no menu page). Tasks from boardView, so both layouts read the same.
const openTasks = () => allTasks().filter((t) => !['done', 'parked'].includes(t.stage));
function boardItemsSections() {
  const tasks = openTasks(), dec = openDecisions();
  if (!tasks.length && !dec.length) return '';
  const stages = TASK_STAGES.filter((st) => tasks.some((t) => t.stage === st.id));
  const item = (t) => `<li><a href="#/task/${esc(t.id)}">${esc(t.title || t.id)}</a> <span class="small muted">${esc(t.owner || 'nobody yet')}${t.next_step ? ' · next: ' + esc(t.next_step) : ''}${t.next_step_due ? ` (due ${esc(shortDay(t.next_step_due))})` : ''}</span></li>`;
  return `${tasks.length ? `<section class="board-tasks" aria-labelledby="tasks-head"><h2 id="tasks-head">Tasks <span class="small muted">${tasks.length} open</span></h2>
  <p><a class="button quiet" href="#/tasks">See them on the Tasks board</a></p>
  ${stages.map((st) => { const list = tasks.filter((t) => t.stage === st.id); const waits = st.id === 'waiting' ? [...new Set(list.map((t) => t.waiting_on).filter(Boolean))] : [];
    return `<h3>${esc(st.name)}${waits.length === 1 ? ` on ${esc(waits[0])}` : ''} <span class="small muted">${list.length}</span></h3>
<ul class="list">${list.map(item).join('')}</ul>`; }).join('')}</section>` : ''}
  ${dec.length ? `<section class="board-decisions" aria-labelledby="decisions-head"><h2 id="decisions-head">Decisions waiting <span class="small muted">${dec.length}</span></h2>
  <ul class="list">${dec.slice(0, 3).map((x) => `<li><a href="${esc(decisionHref(x.id))}">${esc(dTitle(x.d))}</a></li>`).join('')}</ul>
  <p><a class="button quiet" href="#/decisions">${dec.length > 3 ? `All ${dec.length} on Decisions` : 'Open Decisions'}</a></p></section>` : ''}`;
}
// P2a: /data/pages.json (built from crm/pages/, known fields only), read once; null when this build has none.
let PAGES;
async function pagesData() {
  if (PAGES !== undefined) return PAGES;
  try { const r = await fetch('data/pages.json', { cache: 'no-cache' }); PAGES = r.ok ? AB.sane(await r.json()) : null; } catch { PAGES = null; } // A-4
  return PAGES;
}
const pageHref = (p) => (/^#\/[a-z-]+$/.test(p.route) ? p.route : /^\/[a-z/-]+\/$/.test(p.route) ? p.route : null);
// "About this page": a drawer in the one drawer slot, beside Ask and Feedback, for the page now open.
async function drawAbout() {
  const el = $('#about'); if (!el || el.hidden) return;
  const page = (location.hash.slice(1).split('?')[0].split('#')[0].split('/')[1]) || 'today', data = await pagesData();
  const p = AB.byId(data, AB.pageIdFor(page, (data?.pages || []).map((x) => x.id)));
  setHTML(el, `<div class="ask-head"><h2 id="about-h" tabindex="-1">About this page${p ? `: ${esc(p.title)}` : ''}</h2><button type="button" class="quiet small" id="about-close">Close</button></div>
    ${data ? AB.aboutHtml(p, { esc }) : '<p class="muted">The pages list is not in this build.</p>'}<div id="pf-slot"></div>`);
  $('#about-close')?.addEventListener('click', closeAbout);
  if (p) { if (PF_.page !== p.id) PF_ = { page: p.id, title: p.title, state: 'start', why: '', keep: '' }; drawPf(); }
}
// P2b: the feedback box (page-feedback.mjs). Nothing is opened until "Write about this page" is pressed; then the box is
// offered only where this browser keeps the feedback vault's key and is its owner (ownsVault on that vault's manifest).
// It opens its own handle on FEEDBACK_VAULT_ID and writes there only: never CRMV, the vault open on the page (B-2).
let PF_ = { page: null, title: '', state: 'start', why: '', keep: '' }, PF_W = null, PF_BUSY = false;
function drawPf() {
  const slot = $('#pf-slot'); if (!slot) return;
  setHTML(slot, PF.sectionHtml({ esc, state: PF_.state, why: PF_.why, keep: PF_.keep, pageTitle: PF_.title }));
  $('#pf-check')?.addEventListener('click', async (ev) => {
    ev.target.disabled = true; const st = $('#pf-status'); if (st) st.textContent = 'Checking whether this browser writes to the feedback vault…';
    let o; try { o = await pfOffer(); } catch (e) { o = { ok: false, why: `The feedback vault could not be read: ${String(e.message || e).slice(0, 160)}` }; }
    PF_.state = o.ok ? 'box' : 'no'; PF_.why = o.why || ''; drawPf(); $(o.ok ? '#pf-text' : '#pf-why')?.focus?.();
  });
  $('#pf-text')?.addEventListener('input', (ev) => { PF_.keep = ev.target.value; $('#pf-count').textContent = PF.countLine(PF_.keep); $('#pf-form button[type=submit]').disabled = !PF.canSend(PF_.keep); });
  $('#pf-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault(); const st = $('#pf-status'); PF_.keep = $('#pf-text').value;
    try {
      const known = ((await pagesData())?.pages || []).map((x) => x.id), mine = await ME.mySigner();
      let version = 'unknown'; try { version = (await (await fetch('version.json', { cache: 'no-cache' })).json()).commit; } catch {}
      const { path, record } = PF.feedbackFile({ page: PF_.page, known, text: PF_.keep, at: nowIso(), id: PF.feedbackId(), signer: mine?.fp, version });
      st.className = 'muted small'; st.textContent = 'Signing with this browser\'s key…';
      const signed = await ME.signRecord(record);
      setHTML($('#pf-slot'), PF.confirmHtml(signed, path, { esc })); $('#pf-confirm pre')?.focus();
      $('#pf-back').addEventListener('click', () => { PF_.state = 'box'; drawPf(); $('#pf-text')?.focus(); });
      $('#pf-send').addEventListener('click', (e2) => pfSend(e2.target, signed, path));
    } catch (e) { st.className = 'warn'; st.textContent = PF.failLine(e.message); }
  });
}
async function pfOffer() {
  const held = (await ME.vaults()).some((v) => v.id === FEEDBACK_VAULT_ID), mine = await ME.mySigner();
  if (!held || !mine) return PF.offer({ held, signer: !!mine });
  const key = await ME.vaultKey(FEEDBACK_VAULT_ID);
  if (!key || String(key).trim().split(':').pop() !== FEEDBACK_VAULT_ID) return PF.offer({ held: false });
  const vault = await openVault(key), m = (await readBack(vault, [{ path: 'manifest.json' }]))['manifest.json'];
  let manifest = null; try { manifest = typeof m === 'string' ? JSON.parse(m) : null; } catch { manifest = null; }
  const owns = await ME.ownsVault(manifest, FEEDBACK_VAULT_ID).catch(() => null), token = TOKEN || await ME.savedToken().catch(() => '');
  const o = PF.offer({ held, signer: true, writable: !!vault.writable, owns, token: !!token });
  PF_W = o.ok ? { vault, token } : null;
  return o;
}
// One write per press: freshen, refuse if a file is there, write the one new file, read it back.
async function pfSend(btn, signed, path) {
  if (PF_BUSY || !PF_W) return; PF_BUSY = true; btn.disabled = true;
  const st = $('#pf-status'), text = PF.fileText(signed), { vault, token } = PF_W;
  try {
    st.textContent = 'Sending…';
    await freshen(vault, [path], token);
    if ((await readBack(vault, [{ path }]))[path] !== null) throw new Error('a file is already at that place');
    await writeFiles(vault, token, [{ path, text }]);
    if ((await readBack(vault, [{ path }]))[path] !== text) throw new Error('it did not read back the same from the feedback vault');
    PF_ = { ...PF_, state: 'box', keep: '' }; drawPf();
    const s2 = $('#pf-status'); s2.className = 'small muted'; s2.textContent = PF.doneLine(signed);
  } catch (e) { PF_.state = 'box'; drawPf(); const s2 = $('#pf-status'); s2.className = 'warn'; s2.textContent = PF.failLine(e.message); }
  finally { PF_BUSY = false; }
}
function closeAbout() { const el = $('#about'); if (!el || el.hidden) return; el.hidden = true; DR.drawerClosed('about'); $('#about-toggle')?.setAttribute('aria-expanded', 'false'); $('#about-toggle')?.focus(); }
async function openAbout() {
  let el = $('#about');
  if (!el) { el = document.createElement('aside'); el.id = 'about'; el.className = 'ask about'; el.setAttribute('aria-labelledby', 'about-h'); el.hidden = true; document.body.append(el); }
  el.hidden = false; DR.drawerOpened('about', el, closeAbout); $('#about-toggle')?.setAttribute('aria-expanded', 'true');
  await drawAbout(); $('#about-h')?.focus();
}
// F9: the reach-out decisions first, on both board designs; #/board?decide=1 shows them all.
const reachOutQueue = () => RO.reachOutQueue(V, leadBoard(CV(), NOW), NOW);
const decideAll = () => /(^|&)decide=1(&|$)/.test(location.hash.split('?')[1] || '');
function board() { const html = design() === 'board' ? boardColumns() : boardTable(), s = RO.strip(reachOutQueue(), { canEdit: canEdit(), all: decideAll(), now: NOW }), i = html.indexOf('</h1>'); return (i < 0 ? s + html : html.slice(0, i + 5) + s + html.slice(i + 5)) + boardItemsSections(); }
// F8: on a person's page, after what was captured: their notes and research (crm.comment/1 on the person, dated, never
// overwritten; people and agents add them the same way), Ask for research (a task for crm.workflow), and Connected.
const isClosed = (t) => ['done', 'parked'].includes(t.stage);
function personMore(id) {
  const d = PD.personDossier(V, id); if (!d) return '';
  const nameOf = (s) => (V.people || []).find((p) => p.id === s)?.name || '';
  const c = PM.connections({ id, org: d.org, events: d.events }, { people: V.people, atEvent: (g) => EV.gatheringPeople(V, g).map((m) => m.slug), nameOf: (s) => nameOf(s) || PD.personDossier(V, s)?.name || '' });
  const research = allTasks().filter((t) => t.title === PM.researchTitle(d.name) && !isClosed(t));
  return `<section aria-labelledby="notes-h" class="person-notes"><h2 id="notes-h">Details and research</h2>
  <p class="small muted">Dated notes on ${esc(d.name)}: add what you learn; agents add theirs the same way. Nothing here overwrites what was captured.</p>
  ${PM.researchHtml(d.name, research, { esc, canEdit: canEdit() })}</section>
  ${FU.commentsSection(V, 'person', id, { canEdit: canEdit(), who: readerWho() })}
  ${PM.connectedHtml(c, { esc })}`;
}
function askResearch(id) {
  const d = PD.personDossier(V, id); if (!d) return;
  if (!me()) return askName();
  const inPeople = (V.people || []).some((p) => p.id === id) && VAULT_ID;
  ask(`Ask for research on ${d.name}?`, () => taskFile_(V, { id: newId('t'), title: PM.researchTitle(d.name), stage: 'asked', owner: PM.RESEARCH_OWNER,
    next_step: `Find out who ${d.name} is and add it as notes on their page (#/person/${id})`.slice(0, 200), ...(inPeople ? { refs: [`crm:${VAULT_ID}/person/${id}`] } : {}),
    at: nowIso(), by: me(), by_id: myPersonId() || '' }), `<p>A task for ${esc(PM.RESEARCH_OWNER)}: ${esc(PM.researchTitle(d.name))}. It asks; nothing is looked up or sent from here.</p>`);
}
// F17a: where a task's evidence lives (beside its own file), or null.
const taskEvidenceFolder = (id) => { try { return TE.evidenceFolder(taskPath_(V, id), id); } catch { return null; } };
// F1(a): the Admin page (#/admin, admin-view.mjs): the vaults this browser keeps, the open vault's links, where its files live,
// and its days. Read only; never a key.
async function adminDetailsPage() {
  if (!V) return '<h1>Admin</h1><p class="muted">Open a vault first.</p>' + AB.pagesSection(await pagesData(), { esc, hrefOf: pageHref });
  const demo = MODE === 'demo', list = demo ? [] : await ME.vaults().catch(() => []);
  const deb = allDebriefs_(V), days = debriefDays_(V).map((day) => ({ day, people: [...new Set(deb.filter((d) => d.date === day && d.kind === 'person').map((d) => d.slug))] }));
  return AD.adminPage({ esc, demo, vaultName: VAULT_NAME, vaultId: VAULT_ID || '', manifest: CRM_MANIFEST, holders: V.holders, browserVaults: list.map((b) => ({ id: b.id, name: b.name, role: b.role })), paths: Object.keys(FILES || {}), days, events: EV.gatherings(V) }) + AB.pagesSection(await pagesData(), { esc, hrefOf: pageHref });
}
// F15: the Vault page (#/vault, vault-view.mjs): the open vault's details, read only; never a key.
function vaultDetailsPage() {
  if (!V) return '<h1>Vault</h1><p class="muted">Open a vault first.</p>';
  const c = HV.homeCounts(V), n = (x) => (Array.isArray(x) ? x.length : 0);
  const counts = { People: c.people, Companies: c.companies, 'Days captured': c.days, Debriefs: c.debriefs, Events: c.events, Tasks: n(allTasks()), Decisions: n(V.decisions), 'Emails not sent yet': c.emails.draft + c.emails.approved, 'Emails sent': c.emails.sent };
  return VP.vaultPage({ esc, shortDay, demo: MODE === 'demo', name: MODE === 'demo' ? 'Demo CRM' : VAULT_NAME, vaultId: VAULT_ID || '', manifest: CRM_MANIFEST, owns: OWNS, holders: V.holders, counts, files: Object.keys(FILES || {}).length, readLine: READ_LINE, warnings: MODE === 'demo' ? [] : crmWarnings(V), canWrite: canEdit(), appButton: MODE === 'vault' && !!VAULT_ID });
}
function wireVaultPage() {
  $('#vp-app')?.addEventListener('click', () => $('#vh-app')?.click()); // F6's own button and rules, in the header
  $('#vp-reread')?.addEventListener('click', () => rereadVault());
}
// F16: the Tasks board (#/tasks, tasks-board.mjs). A card can move when the vault can be written here and its file is one of
// the vault's own tasks (editTaskFiles writes only those); the demo moves nothing for real (its usual confirm step).
function tasksBoardPage(query) {
  if (!V) return '<h1>Tasks board</h1><p class="muted">Open a vault first.</p>';
  const own = new Set((V.tasks || []).map((t) => t.id)), writable = canEdit();
  const q = new URLSearchParams(query || ''), all = q.get('all') === '1';
  const title = sectionsFor(MODE === 'demo' ? null : CRM_MANIFEST).find((x) => x.id === 'tasks')?.title || 'Tasks board';
  // F17: the List view (issues-style rows, filters and a search) beside the Board.
  if (q.get('show') === 'list') return KB.listPage(allTasks(), TASK_STAGES, { esc, shortDay, title, writable, filters: { stage: q.get('stage') || 'open', owner: q.get('owner') || '', q: q.get('q') || '' } });
  return KB.boardPage(allTasks(), TASK_STAGES, { esc, shortDay, today: today(), all, writable, canMove: (t) => writable && own.has(t.id), title });
}
// Move a card: only its stage, through editTaskFiles and the confirm step (then Write it: freshen, write, read-back).
function askMoveTask(id, stage) {
  const t = allTasks().find((x) => x.id === id); if (!t || t.stage === stage || !TASK_STAGES.some((s) => s.id === stage)) return; // F16-1: a known stage only
  const name = TASK_STAGES.find((s) => s.id === stage)?.name || stage;
  if (!me()) return askName();
  ask(`Move this task to ${name}?`, () => editTaskFiles(V, id, { stage }, { by: me(), by_id: myPersonId() || '', at: nowIso() }), `<p>${esc(t.title || id)}: ${esc(taskStage(t.stage))} to ${esc(name)}. Nothing else on the task changes.</p>`);
}
function wireTasksBoard() {
  $('#kb-filter')?.addEventListener('submit', (ev) => { ev.preventDefault(); const f = ev.target; location.hash = KB.listHref({ stage: f.stage.value, owner: f.owner.value, q: f.q.value }); });
  for (const s of document.querySelectorAll('#kb-filter select')) s.addEventListener('change', () => $('#kb-filter').requestSubmit());
  for (const f of document.querySelectorAll('form.kb-move')) f.addEventListener('submit', (ev) => { ev.preventDefault(); askMoveTask(f.dataset.kbTask, f.querySelector('select').value); });
  let dragged = null;
  for (const c of document.querySelectorAll('[data-kb-drag]')) {
    c.addEventListener('dragstart', (ev) => { dragged = c.dataset.kbDrag; ev.dataTransfer?.setData('text/plain', dragged); });
    c.addEventListener('dragend', () => { dragged = null; document.querySelectorAll('.kb-over').forEach((x) => x.classList.remove('kb-over')); });
  }
  for (const col of document.querySelectorAll('.kb-col[data-kb-stage]')) {
    col.addEventListener('dragover', (ev) => { if (dragged) { ev.preventDefault(); col.classList.add('kb-over'); } });
    col.addEventListener('dragleave', () => col.classList.remove('kb-over'));
    col.addEventListener('drop', (ev) => { ev.preventDefault(); col.classList.remove('kb-over'); const id = dragged; dragged = null; if (id) askMoveTask(id, col.dataset.kbStage); }); // F16-1: only a card dragged from this board
  }
}

function boardColumns() {
  const rows = leadBoard(CV(), NOW), f = boardQuery(), { stage: _drop, ...rest } = f;
  const shown = filterBoard(rows, rest, NOW), decisions = openDecisions();
  const link = (patch, text, cls = '') => `<a class="${cls}" href="${esc(boardHref({ ...rest, ...patch }))}">${text}</a>`;
  const owners = [...new Set(rows.map((r) => r.owner).filter(Boolean))].sort();
  const isOpen = (r) => !['won', 'parked'].includes(r.stage);
  const stuck = shown.filter((r) => isOpen(r) && (r.overdue || (quietDays(r) ?? 0) > 14)).length;
  const open = shown.filter(isOpen).length;
  const card = (r) => {
    const q = decisions.find((x) => x.org === r.org), d = quietDays(r);
    const move = canEdit() ? `<label class="move"><span class="vh">Move ${esc(r.name)} to</span><select data-move="${esc(r.org)}" aria-label="Move ${esc(r.name)} to another stage">${V.stages.map((s) => `<option value="${esc(s.id)}"${s.id === r.stage ? ' selected' : ''}>${s.id === r.stage ? 'Move…' : esc(s.name)}</option>`).join('')}</select></label>` : '';
    return `<li class="bcard ${ageClass(d)}${r.overdue ? ' is-overdue' : ''}" data-org="${esc(r.org)}">
      <a class="bname" href="#/company/${esc(r.org)}">${esc(r.name)}</a>
      ${q ? `<a class="badge q-wait${q.overdue ? ' q-overdue' : ''}" href="#/company/${esc(r.org)}">${q.overdue ? 'Question for you, overdue' : 'Question for you'}</a>` : ''}
      <p class="bnext">${r.next_step ? esc(r.next_step) : '<span class="muted">No next step</span>'}${r.next_step_due ? ` <span class="${r.overdue ? 'warn' : 'muted'}">${r.overdue ? '<b>Overdue</b> ' : 'due '}${esc(r.next_step_due)}</span>` : ''}</p>
      <p class="bmeta"><span class="age" title="Last contact ${esc(day(r.last_contact?.date))}"><i aria-hidden="true"></i>${d == null ? 'No contact yet' : `${d} ${d === 1 ? 'day' : 'days'} since ${r.last_contact.direction === 'outbound' ? 'we wrote' : 'they wrote'}`}</span>${r.owner ? ` · ${esc(r.owner)}` : ' · <span class="warn">no owner</span>'}${r.draft.state === 'draft' ? ` · ${draftBadge(r.draft, r.org)}` : ''}</p>
      ${move}</li>`;
  };
  return `<div class="board-head"><h1>${esc(boardTitle())}</h1>
  <p class="board-answer"><b>${open}</b> open ${open === 1 ? 'deal' : 'deals'}; <b>${stuck}</b> ${stuck === 1 ? 'looks' : 'look'} stuck (overdue, or quiet for more than two weeks).</p></div>
  <div class="board-tools"><form class="board-search" id="board-search" role="search"><label for="bq" class="vh">Search the board</label><input id="bq" name="q" value="${esc(f.q || '')}" placeholder="Search company, owner, next step"> <button type="submit" class="quiet">Search</button></form>
  <p class="filters">Owner: ${link({ owner: '' }, 'all', f.owner ? '' : 'on')} ${owners.map((o) => link({ owner: f.owner === o ? '' : o }, esc(o), o === f.owner ? 'on' : '')).join(' ')}${rows.some((r) => !r.owner) ? ' ' + link({ owner: f.owner === '-' ? '' : '-' }, 'no owner', f.owner === '-' ? 'on' : '') : ''}</p>
  <a class="as-table" href="${esc(boardHref(f))}" data-design-switch="day">Show as a table</a></div>
  ${addCompanyForm()}
  <div class="columns">${V.stages.map((s) => {
    const items = shown.filter((r) => r.stage === s.id), late = items.filter((r) => r.overdue).length;
    return `<section class="col col-${esc(s.id)}${['won', 'parked'].includes(s.id) ? ' col-closed' : ''}" aria-labelledby="col-${esc(s.id)}">
      <h2 id="col-${esc(s.id)}"><span>${esc(s.name)}</span> <b>${items.length}</b>${late ? ` <span class="late">${late} overdue</span>` : ''}</h2>
      <ol class="bcards">${items.map(card).join('') || '<li class="empty muted">None</li>'}</ol></section>`;
  }).join('')}</div>`;
}

// Moving a card: the same lead edit the company page makes, through the same confirm step (ask).
function wireBoard() {
  for (const sel of document.querySelectorAll('select[data-move]')) sel.addEventListener('change', (e) => {
    const org = e.target.dataset.move, to = e.target.value, r = leadBoard(CV(), NOW).find((x) => x.org === org);
    if (!r || to === r.stage) return;
    const owner = r.owner || me();
    // The confirm is one sentence, the file under "Show the file" (cl-1.conductor.crm: "Move Example Bank from Talking to
    // Proposal? Owner stays Owner C.").
    ask(`Move ${r.name} from ${stageName(r.stage)} to ${stageName(to)}?`,
      () => leadEditFile(V, org, { stage: to, owner, next_step: r.next_step || '', next_step_due: r.next_step_due || '', at: nowIso() }),
      `<p>${r.owner ? `Owner stays ${esc(r.owner)}.` : `It has no owner, so you become its owner (${esc(owner)}).`}</p>`);
  });
  for (const a of document.querySelectorAll('[data-design-switch]')) a.addEventListener('click', () => setDesign(a.dataset.designSwitch));
  for (const i of document.querySelectorAll('.designs input[name=design]')) i.addEventListener('change', (e) => setDesign(e.target.value));
}
// ===== end The Board =====


// The menu follows the open vault (Dinis Cruz, 1 Dec 2026: "That level menu ... should be completely 100% controlled by
// the current vault that we're in"): manifest.sections, read by sectionsFor (the model, shared with the vault app).
// Sections this site has no page for yet (inbox, calendar, drive, files) are left out; You and Requests are always
// there. Open with a vault key is a quiet link on You (cl-1.crm.onboarding: an invitee never needs it).
const SITE_PAGES = FV.MENU_HREFS;
// A person's CRM UX, read only (org-task0044 slice 1; the conductor's yes, 20:38 UTC, and cl-1.crm.design's rules): the
// model's uxFor for the person this browser's key names, with the role's profile. No file: the built-in profile, which is
// today's menu. Nothing is written here (uxProposal is slice 2). Every value is checked against the model's lists, and
// the menu ids against the pages this site has (FV.menuFor); text is escaped where it is drawn.
function myUx() { if (!V) return null; try { return uxFor(V, myPersonId(), { profile: profile() }); } catch { return null; } }
// "The team" under a member's More only when the vault has team members or agents to show (cl-1.crm.design, walk 16).
const hasTeam = () => { if (!V) return false; try { const g = peopleByType(V); return g.team.length + g.agent.length > 0; } catch { return false; } };
const menuNow = () => FV.myMenu(profile(), myUx(), sectionsFor(MODE === 'demo' ? null : CRM_MANIFEST), { team: hasTeam() });
// Design and theme: a choice made in this browser (or ?design=) comes first; then the person's UX, if it names one on
// the model's lists that the app has; else the app's own (The Day, Auto: the browser's light or dark).
const kept_ = (k, list) => { try { const t = localStorage.getItem(k); return list.includes(t) ? t : null; } catch { return null; } };
function applyUxLook() {
  const look = FV.lookFor(myUx(), { designs: UX_DESIGNS.filter((x) => DESIGNS.some((d) => d.id === x)), themes: UX_THEMES.filter((x) => THEMES.includes(x)) });
  const q = new URLSearchParams(location.search).get('design');
  if (!DESIGNS.some((d) => d.id === q) && !kept_(DESIGN_KEY, DESIGNS.map((d) => d.id))) applyDesign(look.design || 'day');
  if (!kept_(THEME_KEY, THEMES)) applyTheme(look.theme || 'auto');
}
const uxLineNow = () => FV.uxLine(myUx(), profile(), { designs: UX_DESIGNS, themes: UX_THEMES, labels: { ...Object.fromEntries(DESIGNS.map((d) => [d.id, d.name])), auto: 'Auto' } });
function drawMenu(page = null) {
  const nav = document.querySelector('header.bar nav'); if (!nav) return;
  // By profile (org-task0064, crm-ux-035): an owner sees Decisions, Today, Board, People; a member the vault's sections;
  // both then You. Requests is on You.
  // From the person's UX (org-task0044): FV.menuFor's rules, FV.menuHtml's markup (More open, with aria-current, when
  // the page is under it). With no UX file this is navFor's menu.
  const html = FV.menuHtml(menuNow(), { hrefs: SITE_PAGES, esc, current: page || 'today', email: profile() === 'owner' && !demoMemberOn() }) + '\n<button type="button" class="fb-nav" data-fb-open>Feedback</button>'; // the drawer's last item on phones (org-task0089)
  if (nav.dataset.menu !== html) { setHTML(nav, html); nav.dataset.menu = html; }
}

// The open vault, large, on every page: the whole CRM is about the vault that is loaded (Dinis Cruz, 1 Dec 2026).
// On #/create the screen is about the vault being made or shared, not the one open (Dinis, 2 Dec, about 15:35 UTC: the
// header still said "CRM team" and its things to tidy while he shared another vault): its name, or no vault at all.
function drawVaultHead(page = null, query = '') {
  const el = $('#vaulthead'); if (!el) return;
  if (page === 'create') {
    const q = new URLSearchParams(query || ''), sid = q.get('share') || q.get('where'), name = sid && CREATE?.vault?.id === sid ? CREATE.vault.name : null;
    el.classList.add('vhead'); el.hidden = !name; setHTML(el, name ? `<p class="vh-name vhead-name">${esc(name)}</p>` : '');
    document.title = `${name || 'Make a vault'} · CRM`; return;
  }
  if (!V) return;
  const name = MODE === 'demo' ? 'Demo CRM' : VAULT_NAME, warns = MODE === 'demo' ? [] : crmWarnings(V);
  el.hidden = false; el.classList.toggle('vh-demo', MODE === 'demo'); // PR #3 item 2: the strip says demo; the band need not shout it
  // The vault's name only (org-task0064, crm-ux-033): its id and owner are under Show the record on the welcome.
  el.classList.add('vhead');
  // F6 (Dinis, 15 Dec 2026: "I don't see a link to open the vault in a new window ... I want to open the vault directly"): the
  // You page's "Open in the vault app" for the open vault, beside its name. The same way: the key goes after '#' (a browser
  // never sends it to a server), in a new tab without an opener; only for a vault this browser keeps (ME.vaultKey).
  const appBtn = MODE === 'vault' && VAULT_ID ? ` <button type="button" class="small quiet vh-app" id="vh-app" title="Open this vault in the SG/Send vault app, in a new tab. To share from there, enter your access token in its access key banner.">Open in the vault app ↗</button> <span id="vh-app-st" class="small" role="status"></span>` : '';
  setHTML(el, `<p class="vh-name vhead-name">${esc(name)}${appBtn}</p>${warns.length ? `<details class="vh-warn"><summary>${warns.length} ${warns.length === 1 ? 'thing' : 'things'} to tidy in this vault</summary><ul>${warns.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></details>` : ''}`);
  document.title = `${name} · CRM`;
}

// The welcome on the demo's Today (Dinis Cruz, 1 Dec 2026: walk a new user to "connect to one of our vaults" or "try a
// demo vault"). Hidden for this browser once dismissed.
const WELCOME_KEY = 'crm.welcome.hidden';
const welcomeHidden = () => { try { return localStorage.getItem(WELCOME_KEY) === '1'; } catch { return false; } };
// PR #3 item 2 (the ChatGPT team's design review): the full welcome on the first visit to the demo's Today only; once this
// browser has left that Today, one quiet line keeps the way in for invited members, and the decision leads the page.
const TODAY_SEEN = 'crm.today.seen';
let TODAY_FIRST = false;
const todaySeen = () => { try { return localStorage.getItem(TODAY_SEEN) === '1'; } catch { return false; } };
function leaveFirstToday() { if (!TODAY_FIRST) return; TODAY_FIRST = false; try { localStorage.setItem(TODAY_SEEN, '1'); } catch {} }
window.addEventListener('pagehide', leaveFirstToday);

// The dashboard at the top of Today: what needs you, the numbers, what changed, what has gone quiet.
const WHY_TEXT = AV.WHY_TEXT;
// Needs you lists only what Next for you and After that do not already show (cl-1.crm.design, walk 09: Today repeated
// its items); todayPage draws Next for you first, so QUEUE is this page's.
// PR #3 item 2: Needs you's heading says what its count covers ("1 follow-up and 1 draft waiting for Owner A"), so it does
// not read as the total of Next for you as well.
function needsScope(list, who) {
  const W = { overdue: ['overdue step', 'overdue steps'], 'follow-up': ['follow-up', 'follow-ups'], draft: ['draft waiting', 'drafts waiting'], soon: ['step coming up', 'steps coming up'] };
  const n = {}; for (const r of list) { const k = W[r.why?.[0]] ? r.why[0] : 'soon'; n[k] = (n[k] || 0) + 1; }
  const parts = Object.keys(W).filter((k) => n[k]).map((k) => `${n[k]} ${W[k][n[k] === 1 ? 0 : 1]}`);
  return `${parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts.at(-1) : parts[0]} for ${who}`;
}
function dashboardPanel({ quiet = false } = {}) {
  const d = dashboard(CV(), NOW, { me: me() }), s = d.stats;
  const inNext = new Set(QUEUE.slice(0, 3).map((x) => x.id)), all = d.needsYou.length;
  d.needsYou = d.needsYou.filter((r) => !inNext.has(`lead:${r.org}`));
  // F9: the leads waiting on a reach-out decision leave the list and come as one decision each, below it.
  const ro = me() ? reachOutQueue().filter((r) => (!r.owner || r.owner === me()) && !inNext.has(`lead:${r.org}`)) : [], roOrgs = new Set(ro.map((r) => r.org));
  d.needsYou = d.needsYou.filter((r) => !roOrgs.has(r.org));
  const tile = (n, label, href, cls = '') => `<li class="tile ${cls}${n ? '' : ' zero'}"><a href="${esc(href)}"><strong>${n}</strong><span>${esc(label)}</span></a></li>`;
  const when = agoWords;
  return `<section class="dash" aria-label="Dashboard">
  <div class="dash-you">
    <h2>${me() && d.needsYou.length ? esc(needsScope(d.needsYou, me())) : me() ? `Needs you, ${esc(me())}` : 'Needs you'}</h2>
    ${!me() ? `<p class="muted">Set your name (top right) to see what is yours.</p>` : !d.needsYou.length && all && !ro.length ? '<p class="muted">Everything that needs you is in Next for you, above.</p>' : d.needsYou.length ? `<ol class="need">${d.needsYou.map((r) => `<li class="need-${esc(r.why[0])}"><span class="badge">${esc(WHY_TEXT[r.why[0]])}</span> <a href="#/company/${esc(r.org)}">${esc(r.name)}</a>${r.next_step ? `<span class="muted"> · ${esc(r.next_step)}</span>` : ''}${r.next_step_due ? ` <span class="small ${r.overdue ? 'warn' : 'muted'}">(${r.overdue ? 'overdue since' : 'due'} ${shortDay(r.next_step_due)})</span>` : ''}</li>`).join('')}</ol>` : ro.length ? '' : `<p class="muted">Nothing of yours needs anything now.</p>`}
    ${RO.strip(ro, { canEdit: canEdit(), now: NOW, heading: 'h3' })}
  </div>
${quiet ? `<p class="dash-quiet small">${[[s.open, s.open === 1 ? 'open lead' : 'open leads', '#/board'], [s.overdue, 'past their next-step date', '#/board?due=overdue'], [s.soon, 'due this week', '#/board?due=soon'], [s.followUps, 'waiting on a reply', '#/board?waiting=1'], [s.drafts, s.drafts === 1 ? 'draft to review' : 'drafts to review', '#/board?draft=draft'], [s.people, 'people', '#/contacts']].filter(([n]) => n).map(([n, w, h]) => `<a href="${esc(h)}">${n} ${esc(w)}</a>`).join(' · ') || 'Nothing open yet.'}</p>` : `  <ul class="tiles" aria-label="This vault in numbers">
    ${tile(s.open, 'open leads', '#/board')}
    ${tile(s.overdue, 'overdue', '#/board?due=overdue', 'warn')}
    ${tile(s.soon, 'due this week', '#/board?due=soon')}
    ${tile(s.followUps, 'waiting on a reply', '#/board?waiting=1')}
    ${tile(s.drafts, 'drafts to review', '#/board?draft=draft')}
    ${tile(s.mine, me() ? 'yours' : 'yours (set your name)', me() ? '#/board?owner=' + encodeURIComponent(me()) : '#/board')}
    ${tile(s.people, 'people', '#/contacts')}
    ${tile(s.actionsWeek, 'actions this week', '#/board')}
  </ul>`}
  <div class="dash-cols">
    <div><h2>By stage</h2><ul class="bars">${d.stages.map((st) => `<li><a href="#/board?stage=${esc(st.id)}"><span class="bar-label">${esc(st.name)}</span><span class="bar-track"><span class="bar-fill w${Math.round((st.count / Math.max(1, s.companies)) * 10)}"></span></span><strong>${st.count}</strong></a></li>`).join('')}</ul>
      ${d.owners.length ? `<h2>By owner</h2><ul class="bars">${d.owners.map((o) => `<li><a href="#/board?owner=${esc(encodeURIComponent(o.owner))}"><span class="bar-label">${esc(o.owner)}</span><span class="bar-track"><span class="bar-fill w${Math.round((o.count / Math.max(1, s.companies)) * 10)}"></span></span><strong>${o.count}</strong></a></li>`).join('')}</ul>` : ''}
      <p class="small muted">People: ${['team', 'agent', 'synthetic', 'contact'].filter((k) => s.types[k]).map((k) => `<a href="${k === 'contact' ? '#/contacts' : '#/people#people-team'}">${s.types[k]} ${k === 'contact' ? (s.types[k] === 1 ? 'contact' : 'contacts') : k === 'synthetic' ? 'synthetic' : k + (s.types[k] === 1 ? '' : 's')}</a>`).join(' · ') || 'none yet'}</p></div>
    <div><h2>What changed</h2>${d.recent.length ? recentList(d.recent) : '<p class="muted">Nothing yet.</p>'}
      ${d.stale.length ? `<h2>Gone quiet</h2><ul class="recent">${d.stale.slice(0, 6).map((r) => `<li><a href="#/company/${esc(r.org)}">${esc(r.name)}</a> <span class="small muted">untouched ${r.days} days · ${esc(stageName(r.stage))}</span></li>`).join('')}</ul>` : ''}</div>
  </div>
  </section>`;
}

// What the Ask panel may give a model: the records the current page shows, from the demo or a vault opened here, and
// nothing else (cl-1.crm.llm, 1 Dec 2026). Only fields the page itself shows; secrets are hidden again in llm.mjs.
// F8-2: notes and comments reach Ask quoted from a named author (llm.mjs fenceNotes), with the vault's agents named.
const agentNames = () => (V?.people || []).filter((p) => p.type === 'agent').map((p) => p.name).filter(Boolean);
function askView() { const view = askViewPage(); return { ...view, agents: agentNames(), isAgent: isAgentBy }; }
const isAgentBy = (by) => !!V && isAgentName_(V, by); // L3: one rule with the page (crm.mjs isAgentName, crm.dev A1)
function askViewPage() {
  const [path, query] = (location.hash.slice(1) || '/today').split('?');
  const [, page, id] = path.split('/');
  const vault = MODE === 'demo' ? 'the demo (made-up records)' : `${VAULT_NAME}${SYNTHETIC ? ' (synthetic)' : ''}`;
  // The manifest's flag (true, false, or null when unsaid); the demo is made up, so not confidential. See llm.mjs confidentialGate.
  const confidential = MODE === 'demo' ? false : CRM_MANIFEST?.confidential === true ? true : CRM_MANIFEST?.confidential === false ? false : null;
  const name = (pid) => V.people.find((p) => p.id === pid)?.name || '';
  const rec = (kind, data) => ({ kind, data });
  if (!V) return { title: 'nothing open', vault, confidential, records: [] };
  if (page === 'company') {
    const c = company(V, id, NOW);
    if (!c) return { title: 'No such company', vault, confidential, records: [] };
    const dec = decisionFor(V, c.org);
    return { title: c.name, vault, confidential, records: [
      rec('company', { name: c.name, domain: c.domain, kind: c.kind, stage: stageName(c.stage), owner: c.owner || '', next_step: c.next_step || '', next_step_due: c.next_step_due || '', overdue: !!c.overdue, draft: c.draft }),
      ...(dec ? [rec('decision', dec)] : []),
      ...timeline(V, c.org).map((e) => rec('activity', { at: e.at, kind: e.kind, direction: e.direction, person: e.person ? name(e.person) : '', summary: e.summary, by: e.by || '', simulated: !!e.simulated })),
      ...c.contacts.map((p) => rec('person', { name: p.name, role: p.role || '', email: (p.emails || [])[0] || '', met: p.met || '' })),
      ...c.threads.map((t) => rec('mail thread', { subject: t.subject, last: t.last_date, who_wrote_last: t.direction === 'outbound' ? 'we did' : 'they did', person: name(t.person) })),
      ...c.drafts.map((d) => rec('draft', { subject: d.subject, to: d.to || [], status: d.status })),
    ] };
  }
  // The decisions waiting in this vault (or the demo), so Ask answers "which decisions are waiting on me?" from them first
  // (cl-2.crm.sherpa walk 02, S13; ux gen 3 D1b). The owner sees all; anyone else the ones they decide.
  const waiting = () => { const pid = myPersonId(), all = openDecisions(); return (profile() === 'owner' ? all : all.filter((x) => pid && x.d.decider === pid)).map((x) => rec('decision waiting', { title: x.d.title || x.d.question || x.id, question: x.d.question || '', decider: x.d.decider ? name(x.d.decider) || x.d.decider : '', due: x.d.due || '', overdue: !!x.overdue, recommendation: x.d.recommendation || '' })); };
  if (page === 'decisions' || page === 'for') return { title: page === 'for' ? 'For you' : 'Decisions', vault, confidential, records: waiting() };
  if (page === 'follow-ups') return { title: 'Follow-ups', vault, confidential, records: followUps(V, NOW).map((f) => rec('follow-up', f)) };
  if (page === 'contacts') return { title: 'Contacts', vault, confidential, records: contacts(V).map((p) => rec('contact', { name: p.name, company: p.org_name, role: p.role || '', email: p.email, threads: p.threads, last_contact: p.last_contact || '' })) };
  if (page === 'today' || !page) {
    const d = dashboard(CV(), NOW, { me: me() });
    return { title: 'Today', vault, confidential, records: [rec('numbers', d.stats), ...waiting(), ...d.needsYou.map((r) => rec('needs you', r)), ...d.recent.map((e) => rec('what changed', e)), ...d.stale.map((r) => rec('gone quiet', r))] };
  }
  if (page === 'event' && id) return { title: 'Event', vault, confidential, records: EVV.eventAskRecords(V, safeDecode(id), { now: NOW }) };
  // R39-1: a debrief's text is never given to Ask or the agent (cl-8.crm.security's R38 rule kept): these pages give no records.
  if (page === 'debriefs' || page === 'debrief') return { title: 'Debriefs', vault, confidential, records: [] };
  if (page === 'home') { const c = HV.homeCounts(V); return { title: 'Home', vault, confidential, records: [rec('numbers', { people: c.people, companies: c.companies, days: c.days, debriefs: c.debriefs, events: c.events, emails_not_sent: c.emails.draft + c.emails.approved, emails_sent: c.emails.sent })] }; } // counts only
  if (page === 'thread' && id) { const r = PD.threadAskRecord(V, safeDecode(id)); return { title: 'Thread', vault, confidential, records: r ? [rec('thread', r)] : [] }; } // headers only, never mail text
  if (page === 'person' && id) { const r = PD.personAskRecord(V, safeDecode(id)); return { title: 'Person', vault, confidential, records: r ? [rec('person', r)] : [] }; } // counts only, never a day file's text
  if (page === 'board') return { title: 'Lead board', vault, confidential, records: filterBoard(leadBoard(CV(), NOW), boardQuery(), NOW).map((r) => rec('lead', { ...r, stage: stageName(r.stage) })) };
  return { title: page || 'page', vault, confidential, records: [] };
}
// What the agent's page_view returns: the page's agent view (crm.view/1, as Markdown) where the model has one, else the
// Ask panel's records for this page. Secrets are hidden by the tool before the model sees it.
function agentPageText() {
  if (!V) return '';
  const [path] = (location.hash.slice(1) || '/today').split('?');
  const page = path.split('/')[1] || 'today';
  if (VIEW_PAGES.includes(page)) {
    try { return viewMarkdown(LLMQ.fenceNotes(pageView(V, page, { now: NOW, filters: page === 'board' ? boardQuery() : {}, me: me() }), { agents: agentNames(), isAgent: isAgentBy })); } catch {} // F8-2
  }
  // One field per line, so the agent's cap (capText, by rows and characters) trims rows, never the whole page.
  return JSON.stringify(LLMQ.fenceNotes(askView(), { agents: agentNames(), isAgent: isAgentBy }), null, 1); // F8-2
}
const ASK = mountAsk({ getView: askView, agent: { getVault: () => V, getNow: () => NOW, getMe: () => me(), getPageText: agentPageText,
  // The person's own menu (shown and under More): open_page offers only these.
  getPages: () => { try { const m = menuNow(); return [...m.items, ...m.more]; } catch { return null; } } },
  onOpen: () => DR.drawerOpened('ask', $('#ask'), () => ASK.close({ focus: true })), onClose: () => DR.drawerClosed('ask') });
DR.installDrawerKeys();

// R38: #/events lists the vault's events (one opens straight into its batch view); #/event/<id> is the batch view,
// ?show=waiting, overdue or not-started and ?sort=due; #/event/<id>/<slug> is one person's Communication block, where
// Dinis sets or clears a due date (R38-3: one sidecar, written through the usual confirm step in wireCrud).
function eventsRoute() {
  if (!V) return '<h1>Events</h1><p class="muted">Open a vault first.</p>';
  const gs = EV.gatherings(V);
  return gs.length === 1 ? EVV.eventPage(V, gs[0].id, { now: NOW }) : EVV.eventsPage(V, { now: NOW }); // either page says what was not shown (qa Q11)
}
function eventRoute(id, slug, query) {
  if (!V) return '<h1>Events</h1><p class="muted">Open a vault first.</p>';
  id = safeDecode(id);
  const q = new URLSearchParams(query || '');
  if (slug === '_articles') return EVV.eventArticlesPage(V, id, { canSet: canEdit() }); // R38-5: '_' is never a person's slug
  return slug ? EVV.eventPersonPage(V, id, safeDecode(slug), { now: NOW, canSet: canEdit() }) : EVV.eventPage(V, id, { filter: q.get('show') || '', sort: q.get('sort') || '', now: NOW });
}

// R39-1: #/debriefs (the days), #/debriefs/<date> (the day page) and #/debrief/<date>/person/<slug> (one debrief), read only;
// R39-2: #/debrief/<date>/company/<slug> (a company's debrief, days/<date>/orgs/<slug>.md).
function debriefsRoute(date) {
  if (!V) return '<h1>Debriefs</h1><p class="muted">Open a vault first.</p>';
  return date ? DBV.debriefListPage(V, safeDecode(date)) : DBV.debriefDaysPage(V);
}
function debriefRoute(date, kind, slug) {
  if (!V) return '<h1>Debriefs</h1><p class="muted">Open a vault first.</p>';
  const dt = safeDecode(date || ''), sl = safeDecode(slug || ''), ref = `days/${dt}/people/${sl}`;
  const add = kind === 'person' && canEdit() ? ADD.formFor(V, dt, sl, ADD_KEEP.ref === ref ? ADD_KEEP.text : '') : ''; // R39-0c
  const ask = kind === 'person' && canEdit() ? ADD.askFormFor(V, dt, sl, ASK_KEEP.ref === ref ? ASK_KEEP.text : '') : ''; // R39-0d
  return kind === 'person' || kind === 'company' ? DBV.debriefPage(V, dt, sl, kind, { add, ask }) : DBV.debriefPage(V, '', '');
}

// One draft, read only: who it is to, the subject and the text, and how it would be sent.
function draftPage(person) {
  const d = V.drafts.find((x) => x.person === person);
  if (!d) return `<h1>Draft</h1><p class="warn">No draft for this person.</p><p><a href="#/today">Back to Today</a></p>`;
  const org = d.org ?? V.people.find((p) => p.id === d.person)?.org, o = V.orgs.find((x) => x.id === org);
  return `<h1>Review the draft</h1>
  <p class="lead">${MODE === 'demo' ? '<strong>Demo:</strong> this draft is made up, and nothing is sent from here.' : 'Read it here. Nothing is sent from this page.'}</p>
  <dl class="draft-meta"><dt>To</dt><dd>${esc((d.to || []).join(', ') || 'nobody yet')}</dd><dt>Subject</dt><dd>${esc(d.subject || '(no subject)')}</dd><dt>Status</dt><dd>${esc(d.status || 'draft')}</dd>${o ? `<dt>Company</dt><dd><a href="#/company/${esc(o.id)}">${esc(o.name)}</a></dd>` : ''}</dl>
  <pre class="draft-text">${esc(d.text || '')}</pre>
  <h2>Sending it</h2>
  <p>Emails go out from the <a href="${GMAIL_TOOL}">Gmail tool</a>'s own page, in your browser, after its checks and your sign-off. To send one from the CRM, write it on the company's page; it waits in the <a href="#/outbox">Outbox</a> until you sign it off.</p>
  ${o ? `<p><a class="button" href="#/company/${esc(o.id)}">Back to ${esc(o.name)}</a></p>` : ''}`;
}

// The agent view of a page (org-task0046 with cl-1.crm.ontologist's pageView, org-task0045; Dinis Cruz, 1 Dec 2026: "every
// page on the CRM should have both a human and an agent view"): #/<page>?view=agent is crm.view/1 as JSON, ?view=md the
// same as Markdown. The page's other query keys are its filters. Waiting, Flows and Tasks have no human page yet, so they
// open as Markdown. Shown in the page only: nothing is sent anywhere.
const NO_HUMAN_PAGE = ['waiting', 'flows']; // tasks: F16 gives it the Tasks board; ?view=md and ?view=agent stay for agents
// Who Waiting is for. waits (whose onboarding cases wait on them) is set only when the person's role in this vault is one
// of the model's WAITS values, never guessed from a first name (cl-1.crm.ontologist, 1 Dec 2026; it becomes decider later).
function viewWho() {
  const name = me(), p = (V.people || []).find((x) => x.name === name), role = String(p?.role || '').trim().toLowerCase();
  return { name, ...(p ? { person: p.id } : {}), ...(WAITS.includes(role) ? { waits: role } : {}) };
}
// The page records (crm/admin/page-workflows), as the build writes them beside the static views: route, name, question
// and UX level for each page's agent view. Fetched once; a missing file leaves those out.
let RECORDS = null;
const records = async () => (RECORDS ??= await fetch('agent/records.json').then((r) => (r.ok ? r.json() : {}), () => ({})).catch(() => ({})));
const AGENT_ONLY = (page) => AV.AGENT_PAGES.includes(page) && !VIEW_PAGES.includes(page);
async function agentView(page, query, kind) {
  const filters = Object.fromEntries([...new URLSearchParams(query || '')].filter(([k]) => k !== 'view'));
  const base = location.href.split('#')[0];
  const doc = AV.agentDoc(V, page, { now: NOW, profile: profile(), pid: myPersonId(), me: me(), tasks: nextList(), bv: boardV(), records: await records(), base, who: page === 'waiting' ? viewWho() : null, filters, menu: FV.menuDoc(menuNow()) });
  const text = kind === 'agent' ? JSON.stringify(doc, null, 1) : AV.agentMarkdown(doc);
  const q = (k) => `#/${page}?${new URLSearchParams({ ...filters, view: k })}`;
  const human = NO_HUMAN_PAGE.includes(page) ? '' : `<a href="${esc(doc.links?.human || '#/' + page)}">the page</a>, `;
  const stat = AV.AGENT_PAGES.includes(page) && MODE === 'demo' ? ` Without a browser: <a href="agent/${page}.json">agent/${page}.json</a> and <a href="agent/${page}.md">agent/${page}.md</a> (the demo).` : '';
  return `<h1>${esc(doc.name)}: agent view</h1>
  <p class="muted small">The same data as ${human ? 'the page' : 'this section'}, for agents: ${human}<a href="${esc(q('agent'))}"${kind === 'agent' ? ' aria-current="page"' : ''}>JSON</a> (crm.view/1) or <a href="${esc(q('md'))}"${kind === 'md' ? ' aria-current="page"' : ''}>Markdown</a>.${stat}${doc.confidential ? ' <strong class="warn">This vault is confidential: redact before you send this anywhere.</strong>' : ''}</p>
  <pre class="agent-view" tabindex="0" aria-label="${esc(doc.name)} as ${kind === 'agent' ? 'JSON' : 'Markdown'}">${esc(text)}</pre>`;
}
const agentViewLinks = (page) => ((VIEW_PAGES.includes(page) || AGENT_ONLY(page)) && !NO_HUMAN_PAGE.includes(page) ? `<p class="agent-view-links muted small">For agents: this page as <a href="#/${page}?view=agent">JSON</a> or <a href="#/${page}?view=md">Markdown</a>.</p>` : '');

// The pages a route can name; anything else is "That page is not here", never a silent Lead board.
const KNOWN_PAGES = ['', 'today', 'open', 'welcome', 'decisions', 'company', 'decision', 'task', 'create', 'initiatives', 'initiative', 'draft', 'threads', 'import', 'me', 'follow-ups', 'contacts', 'people', 'hot', 'outbox', 'for', 'board', 'events', 'event', 'debriefs', 'debrief', 'person', 'thread', 'search', 'home', 'tasks', 'vault', 'admin'];
const knownPage = (page) => KNOWN_PAGES.includes(page || '') || AV.AGENT_PAGES.includes(page) || NO_HUMAN_PAGE.includes(page);
const notHerePage = (path) => { const shown = path.length > 40 ? path.slice(0, 39) + '…' : path;
  return `<h1>That page is not here</h1>
  <p>There is no page at <code class="not-here">#${esc(shown)}</code>. It may have moved, or the link may be cut short.</p>
  <p><a class="button you-primary" href="#/today">Today</a> <a href="#/me">You</a></p>`; };
// Each move to another page starts at its top, with the focus on its heading (for a screen reader); a redraw of the same
// page (after Write it, a filter) keeps where you were.
let LAST_PATH = null;
// Open a vault this browser keeps, by its id: the key comes from this browser's sealed store (ME.vaultKey), never typed.
async function openKept(vid, st) {
  const key = await ME.vaultKey(vid); if (!key) throw new Error('this browser does not hold that vault');
  await loadVault(key, null, false, st, await ME.savedToken(), 'browser'); ME.setLastVault(vid);
  VAULT_ROLE = (await ME.vaults()).find((x) => x.id === vid)?.role || '';
  // The first open of this vault in this browser goes to its welcome; later opens go home (crm-ux-030).
  const first = FV.firstOpen(store(), vid); FV.markOpened(store(), vid);
  location.hash = FV.landingFor(first, homeRoute()); route();
}

function closeVaultMenu() { $('#vault-menu')?.remove(); $('#mode')?.setAttribute('aria-expanded', 'false'); }

async function vaultMenu() {
  if ($('#vault-menu')) return closeVaultMenu();
  const mk = (tag, attrs = {}, text = '') => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; return e; };
  const menu = mk('div', { id: 'vault-menu', class: 'vault-menu', role: 'region', 'aria-label': 'Your vaults' });
  const status = mk('p', { class: 'small muted', role: 'status' });
  menu.append(mk('p', { class: 'small muted' }, 'The vaults this browser keeps:'), status);
  $('#mode').insertAdjacentElement('afterend', menu); $('#mode').setAttribute('aria-expanded', 'true');
  let list = [];
  try { list = MODE === 'demo' && demoMemberOn() ? [] : await ME.vaults(); } catch (e) { status.textContent = 'Could not read them: ' + e.message; status.className = 'small warn'; }
  const ul = mk('ul', { class: 'vault-list' });
  for (const v of list) {
    const li = mk('li');
    if (MODE === 'vault' && v.id === VAULT_ID) li.append(mk('span', { class: 'current' }, `${v.name || 'Unnamed vault'} (open now)`));
    else { const b = mk('button', { type: 'button', class: 'quiet', 'data-menuv': v.id }, `Open ${v.name || 'Unnamed vault'}`); li.append(b);
      b.addEventListener('click', async () => { const st = (t, bad) => { status.textContent = t; status.className = bad ? 'small warn' : 'small muted'; };
        b.disabled = true; try { await openKept(v.id, st); closeVaultMenu(); } catch (e) { b.disabled = false; st('Could not open: ' + e.message, true); } }); }
    ul.append(li);
  }
  if (list.length) menu.append(ul); else if (!status.textContent) status.textContent = 'None yet: add one on You.';
  const you = mk('a', { href: '#/me' }, 'Add or manage vaults on You'); you.addEventListener('click', () => closeVaultMenu());
  menu.append(mk('p', { class: 'small' })); menu.lastChild.append(you);
  (menu.querySelector('button') || you).focus();
}

// VK-1: route() awaits before it draws, so two calls can overlap (a hash change while a vault read's route() is still
// waiting); only the latest one draws, else an older page (Today) could land over a newer one (#/open).
let ROUTE_SEQ = 0;
async function route() {
  const seq = ++ROUTE_SEQ, stale = () => seq !== ROUTE_SEQ;
  // A second # in the route names a part of the page (#/open#create): the page is what comes before it.
  const [path0, query] = (location.hash.slice(1) || '/today').split('?');
  const [path, part] = path0.split('#');
  const [, page, id] = path.split('/');
  noteDemoMember(query); drawDemoBand(); showName(); // the demo as a member, across pages (org-task0085)
  OWNER.sync(localStorage, { mode: MODE, profile: MODE === 'vault' ? profile() : '', vaultId: VAULT_ID }); // Admin pages' Ask and Feedback: the owner's open vault only; hides, never protects (patch Z)
  applyUxLook(); // the person's design and theme, unless this browser chose one (org-task0044)
  const viewKind = new URLSearchParams(query || '').get('view') || (NO_HUMAN_PAGE.includes(page) ? 'md' : null);
  // The role decides what may appear, menu and route alike (cl-1.crm.design after walk 17): a member's barred page is an
  // unknown page, by address too.
  const barred = profile() === 'member' && FV.MEMBER_NEVER.includes(page);
  if (V && !barred && ['agent', 'md'].includes(viewKind) && (VIEW_PAGES.includes(page) || AGENT_ONLY(page))) {
    const av = await agentView(page, query, viewKind); if (stale()) return;
    setHTML($('#main'), av); $('#main').classList.remove('has-nfy');
    drawMenu(page); drawVaultHead(page, query); const trail = stepTrail(page, id, query); drawTrail(FV.isTopPage(page) ? [] : trail); wireActions();
    for (const a of document.querySelectorAll('nav a')) a.classList.toggle('on', a.getAttribute('href') === `#/${page}`);
    return;
  }
  OBS.setInvite(inviteContext()?.invite);
  OBS.record('view', { page: page || 'today' }); // the page's name only, never the id or the query
  MY_FP = await ME.thisBrowser().then((b) => b.fp || '', () => '');
  if (page && demoMemberOn()) { const st = dmStore(); if (st && page !== 'me') FV.noteSeen(st, DM_SEEN, 'visited', '#' + path); }
  else if (page && !(page === 'me' && demoMember(query))) FV.noteSeen(store(), VAULT_ID, 'visited', '#' + path); // for done_when visited (Next for you); never from the demo member's You
  if (!page || page === 'today' || page === 'welcome') SEEN_VAULT_CREATED = (await ME.vaults().catch(() => [])).some((x) => x.role === 'crm' || x.role === 'personal');
  const body = barred ? notHerePage(path) : page === 'open' ? await openPage() : page === 'welcome' ? welcomePage() : page === 'decisions' ? decisionsPage() : page === 'company' ? companyPage(id) : page === 'decision' ? decisionPage(id) : page === 'task' ? taskPage(id) : page === 'tasks' ? tasksBoardPage(query) : page === 'vault' ? vaultDetailsPage() : page === 'admin' ? await adminDetailsPage() : page === 'create' ? await createPage(query) : page === 'initiatives' ? FU.initiativesPage(V, { canEdit: canEdit(), me: me() }) + CRUD.deletedSection(V) : page === 'initiative' ? initiativePageCrud(id) : page === 'draft' ? draftPage(decodeURIComponent(id || '')) : page === 'today' ? todayPage(query) : page === 'threads' ? threadsPage() : page === 'import' ? importPage() : page === 'me' ? await mePage(query) : page === 'follow-ups' ? followUpsPage() : page === 'contacts' ? contactsPage() : page === 'people' ? peoplePage() : page === 'hot' ? hotPage(query) : page === 'outbox' ? outboxPage() : page === 'for' ? await forYouPage() : page === 'events' ? eventsRoute() : page === 'event' ? eventRoute(id, path.split('/')[3], query) : page === 'debriefs' ? debriefsRoute(id) : page === 'debrief' ? debriefRoute(id, path.split('/')[3], path.split('/')[4]) : page === 'home' ? (V ? HV.homePage(V, { name: VAULT_NAME, recent: (() => { const r = dashboard(CV(), NOW, { me: me() }).recent.slice(0, 5); return r.length ? recentList(r) : ''; })() }) : '<h1>Home</h1><p class="muted">Open a vault first.</p>') : page === 'search' ? (V ? SV.searchPage(V, new URLSearchParams(query || '').get('q') || '', { dayName: (d) => DBV.dayName(V, d) }) : '<h1>Search</h1><p class="muted">Open a vault first.</p>') : page === 'thread' ? (V ? PV.threadPage(V, safeDecode(id || '')) : '<h1>Thread</h1><p class="muted">Open a vault first.</p>') : page === 'person' ? (V ? (PV.personPage(V, safeDecode(id || ''), { write: personWriteBox(safeDecode(id || '')), gmail: GMAIL_TOOL }) + personMore(safeDecode(id || ''))) : '<h1>Person</h1><p class="muted">Open a vault first.</p>') : knownPage(page) ? board() : notHerePage(path);
  if (stale()) return;
  setHTML($('#main'), newKeyPanel() + pendingPanel() + body + (knownPage(page) ? agentViewLinks(page || 'today') : ''));
  if (PENDING && !$('#pending')) ($('#main h1') ? addHTML($('#main h1'), 'afterend', pendingAway()) : addHTML($('#main'), 'afterbegin', pendingAway()));
  // Coming back to the change's own page, the Log form holds its draft again, once (cl-4.crm.design, 3 Dec 2026).
  if (PENDING && !$('#pending')) PENDING.away = true;
  else if (PENDING?.away) { PENDING.away = false; if (PENDING.logDraft && $('#log-action')) for (const [k, v] of Object.entries(PENDING.logDraft)) { const el = $('#' + k); if (el) el.value = v; } }
  if (DM_DONE_NOTE) { addHTML($('#main h1'), 'afterend', doneNote(DM_DONE_NOTE)); DM_DONE_NOTE = ''; wireDoneNote(); }
  if (WRITE_RESULT) { if (WRITE_RESULT.page === pagePath() && !PENDING) { const h = WR.resultHtml(WRITE_RESULT, esc); $('#main h1') ? addHTML($('#main h1'), 'afterend', h) : addHTML($('#main'), 'afterbegin', h); } else WRITE_RESULT = null; } // kept on its page until the next action
  if (STALE_NOTE) { addHTML($('#main'), 'afterbegin', `<p class="warn" id="stale-note" role="alert">${esc(STALE_NOTE)}</p>`); STALE_NOTE = ''; } // once, after a write stopped (R17 S4): above his kept change
  if (TOKEN_NOTE) { addHTML($('#main h1'), 'afterend', `<p class="small muted" id="token-kept" role="status">${esc(TOKEN_NOTE)}</p>`); TOKEN_NOTE = ''; } // once, after a typed token is kept
  // Admin's Experiments "Ask to promote" (R13 E4) comes here with ?feedback=open and its words already in the draft.
  // An Admin page whose Feedback could not load sends the person here with from= (its path, nothing else), so "Sent
  // with it" names that page (patch Z1, ux gen 4). The name is read from the page itself (its crm-page meta), never from
  // the address; an unknown path is left out and the route is named as usual.
  const fq = new URLSearchParams(query || '');
  if (fq.get('feedback') === 'open') {
    const fromPath = fq.get('from') || '';
    history.replaceState(null, '', location.hash.replace(/([?&])(feedback|from|fromname)=[^&]*/g, '$1').replace(/[?&]+$/, '').replace(/\?&+/, '?').replace(/&&+/g, '&'));
    FBD.adminPage(fromPath).then((from) => openFeedback(null, from));
  }
  if ((page || 'today') !== 'today') leaveFirstToday();
  // PR #3 item 2: on Today, Next for you leads the main column at every width (the side column stays for other pages).
  $('#main').classList.toggle('has-nfy', !!$('#main > .next-for-you') && (page || 'today') !== 'today');
  document.body.classList.toggle('setup', page === 'me' && MODE === 'demo');
  drawMenu(page); drawVaultHead(page, query); const trail = knownPage(page) ? stepTrail(page || 'today', id, query) : readTrail(); drawTrail(FV.isTopPage(page) || !knownPage(page) ? [] : trail); // recorded on top pages, drawn below them
  if (page === 'open') wireOpen();
  wireActions();
  for (const u of PICTURE_URLS.splice(0)) URL.revokeObjectURL(u);
  if (page === 'task' && V && $('#task-evidence')) { const at = location.hash, folder = taskEvidenceFolder(id); TE.fillEvidence($('#main'), MODE === 'vault' ? CRMV : null, folder, TE.captionsFrom(FILES[folder + 'README.md']), { stillHere: () => location.hash === at }).then((u) => { if (location.hash === at) PICTURE_URLS.push(...u); else u.forEach((x) => URL.revokeObjectURL(x)); }, () => {}); }
  if (page === 'person' && V && $('#person-pictures')) { const at = location.hash; PP.fillPictures($('#main'), MODE === 'vault' ? CRMV : null, PD.personDossier(V, safeDecode(id || '')), { stillHere: () => location.hash === at }).then((u) => { if (location.hash === at) PICTURE_URLS.push(...u); else u.forEach((x) => URL.revokeObjectURL(x)); }, () => {}); }
  const moved = LAST_PATH !== null && LAST_PATH !== path; LAST_PATH = path;
  // After "Show what will be written", focus goes to the panel's heading, once (sherpa, walk 19: it stayed on the body).
  if (PENDING && $('#pending')) { $('#pending').scrollIntoView(); if (PENDING.focus) { PENDING.focus = false; $('#pending h2')?.focus(); } }
  else if (part && document.getElementById(`${part}-head`)) document.getElementById(`${part}-head`).scrollIntoView();
  else if (page === 'person' && /(^|&)write=1(&|$)/.test(query || '') && $('#write-email')) { const d = $('#write-email').closest('details'); if (d) d.open = true; $('#write-email').scrollIntoView(); $('#e-subject')?.focus(); } // F9: Reach out now
  else if (page === 'board' && decideAll() && $('#reach-out')) { $('#reach-out').scrollIntoView(); $('#reach-out-head')?.setAttribute('tabindex', '-1'); $('#reach-out-head')?.focus({ preventScroll: true }); }
  else if (page === 'company' && /(^|&)log=1/.test(query || '')) { $('#log-action')?.scrollIntoView(); $('#a-sum')?.focus(); }
  else if (page === 'contacts' && /(^|&)add=1(&|$)/.test(query || '')) { const d = $('#add-one'); if (d) { d.open = true; d.scrollIntoView(); $('#ap-name')?.focus(); } }
  else if (page === 'board' && /(^|&)add=1(&|$)/.test(query || '')) { const d = $('#add-org')?.closest('details'); if (d) { d.open = true; d.scrollIntoView(); $('#o-name')?.focus(); } }
  else if (moved) { window.scrollTo(0, 0); const h = $('#main h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }
  if (BQ_LIVE !== null && page === 'board' && $('#bq')) { const i = $('#bq'); i.focus(); i.setSelectionRange(BQ_LIVE, BQ_LIVE); } BQ_LIVE = null; // F13: typing goes on where it was
  setPhoneMenu(false);
  for (const a of document.querySelectorAll('nav a')) a.classList.toggle('on', a.getAttribute('href') === `#/${page || 'today'}`);
  ASK?.refresh();
  drawAbout().catch(() => {}); // P2a: the open About drawer follows the page (A-4: never throws into route)
}

$('#me')?.addEventListener('click', askName); showName();
applyTheme(savedTheme());
document.addEventListener('change', (e) => { if (e.target.id !== 'theme') return; const t = THEMES.includes(e.target.value) ? e.target.value : 'auto'; try { localStorage.setItem(THEME_KEY, t); } catch {} applyTheme(t); });
document.addEventListener('input', (e) => { if (e.target.id !== 'bq') return; clearTimeout(BQ_TIMER); const t = e.target; BQ_TIMER = setTimeout(() => { const href = boardHref({ ...boardQuery(), q: t.value.trim() }); if (location.hash === href) return; BQ_LIVE = t.selectionStart ?? t.value.length; location.hash = href; }, 300); });
document.addEventListener('submit', (e) => { if (e.target.id === 'page-search') { e.preventDefault(); location.hash = `#/search?q=${encodeURIComponent(e.target.q.value.trim())}`; return; } if (e.target.id !== 'board-search') return; e.preventDefault(); location.hash = boardHref({ ...boardQuery(), q: e.target.q.value.trim() }); });
// Next for you (org-task0064, 0076): its button acts on the queue's first item; a press on any button with an id counts
// for done_when clicked. A decision card's option goes through the usual confirm.
document.addEventListener('click', (e) => {
  const n = e.target.closest?.('[data-next-act]'); if (n) { onNextAct(n.dataset.nextAct); return; }
  const ans = e.target.closest?.('[data-answer-dec]'); if (ans) { askAnswer(ans.dataset.answerDec, ans.dataset.option, ''); return; }
  const b = e.target.closest?.('button[id]'); if (b && !document.querySelector('.demo-member')) FV.noteSeen(store(), VAULT_ID, 'clicked', b.id);
});
// The phone Menu (ChatGPT team, Site__Tool__CRM PR #11): one place opens and closes it, so the toggle's aria-expanded and
// its name (its text, Menu or Close menu) always match; Escape closes it and focus goes back to the toggle (not while
// More's panel is open, which takes Escape first, nor when the toggle is not shown, above 640 px).
function setPhoneMenu(open) {
  document.body.classList.toggle('menu-open', open);
  const t = $('#menu-toggle'); if (!t) return;
  t.setAttribute('aria-expanded', String(open)); t.textContent = open ? 'Close menu' : 'Menu';
}
$('#menu-toggle')?.addEventListener('click', () => setPhoneMenu(!document.body.classList.contains('menu-open')));
$('.bar')?.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || !document.body.classList.contains('menu-open')) return;
  if ($('.nav-more-btn[aria-expanded="true"]') || !$('#menu-toggle')?.getClientRects().length) return;
  e.preventDefault(); setPhoneMenu(false); $('#menu-toggle').focus();
});
// ===== Feedback with pasted screenshots (org-task0089; cl-1.crm.design's spec; Dinis Cruz, 2 Dec 2026) =====
// A Feedback button in the header on every page (on phones: the Menu's last item), opening Feedback in the drawer slot.
// The form and its sending live in feedback-drawer.js, shared with the Admin pages (patch Z).
addHTML($('#ask-toggle'), 'afterend', ' <button type="button" id="fb-open" class="quiet small fb-btn" data-fb-open aria-controls="fb-dialog" aria-expanded="false">' + FV.icon('feedback') + '<span class="lbl">Feedback</span></button>'); // R5: icon, name as text (cl-2.crm.designer's patch C)
addHTML($('#fb-open'), 'afterend', ' <button type="button" id="about-toggle" class="quiet small ask-btn about-btn" aria-controls="about" aria-expanded="false">' + FV.icon('about') + '<span class="lbl">About this page</span></button>'); // P2a
$('#about-toggle')?.addEventListener('click', () => ($('#about') && !$('#about').hidden ? closeAbout() : openAbout()));
// No floating Feedback button (cl-4.crm.design, 3 Dec 2026): on phones (up to 640 px) Feedback is the Menu's last item.
const fbPeopleOnly = () => MODE === 'vault' && ((CRM_MANIFEST?.access ?? 'people') === 'people' || CRM_MANIFEST?.confidential === true);
const openFeedback = (opener, page = null) => FBD.openFeedback(opener, { profile: profile(), peopleOnly: fbPeopleOnly(), from: me(), page, fallback: () => $('#menu-toggle') });
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-fb-open]'); if (!b) return; setPhoneMenu(false); if (FBD.isOpen()) FBD.close(); else openFeedback(b); }); // pressing Feedback again closes it
// More, as a dropdown (org-task0087): the button opens and closes its panel; Esc, a click outside and choosing an item
// close it, and focus goes back to the button (except when an item was chosen: the page then takes focus).
function moreOpen(open, { focus = false } = {}) {
  const btn = document.querySelector('.nav-more-btn'), panel = document.getElementById('nav-more-panel'); if (!btn || !panel) return;
  btn.setAttribute('aria-expanded', open ? 'true' : 'false'); panel.hidden = !open;
  if (open) panel.querySelector('a')?.focus(); else if (focus) btn.focus();
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest?.('.nav-more-btn');
  if (btn) { moreOpen(btn.getAttribute('aria-expanded') !== 'true'); return; }
  if (e.target.closest?.('.nav-more-panel a')) { moreOpen(false); return; }
  if (!e.target.closest?.('.nav-more')) moreOpen(false);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.querySelector('.nav-more-btn[aria-expanded="true"]')) moreOpen(false, { focus: true }); });
// V1 (Dinis, 16 Dec 2026: "the ability to ... open the vault in the UI. I want to see the Black Hat vault"): the header's
// vault button opens a menu of the vaults this browser keeps; one press opens one (the You page's own path, openKept).
// Names only: no key, id or fingerprint is shown. The demo keeps the old jump to You.
$('#mode')?.setAttribute('aria-haspopup', 'true'); $('#mode')?.setAttribute('aria-expanded', 'false');
$('#mode')?.addEventListener('click', () => vaultMenu());
document.addEventListener('click', (e) => { const m = $('#vault-menu'); if (m && !m.contains(e.target) && e.target !== $('#mode')) closeVaultMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#vault-menu')) { closeVaultMenu(); $('#mode')?.focus(); } });
SV.wireTopSearch($('#top-search'), { getV: () => V, dayName: (v, d) => DBV.dayName(v, d) });
loadDemo().then(async () => {
  addEventListener('hashchange', route);
  // Reopen the vault this browser last had open: at once if the session is unlocked, else on an Unlock press; the demo stays one press away.
  const last = ME.lastVault();
  if (last && await ME.loggedIn()) {
    const v = (await ME.vaults()).find((x) => x.id === last);
    if (v) {
      const reopen = async () => { $('#banner').textContent = `Opening ${v.name}…`; try { await loadVault(await ME.vaultKey(last), null, false, () => {}, await ME.savedToken(), 'browser'); VAULT_ROLE = v.role || ''; route(); } catch (e) { await loadDemo(); $('#banner').textContent = `Could not reopen ${v.name} (${e.message}); showing the demo. Open it again from You.`; route(); } };
      // The shell and the vault's name first; the passkey only on a press, never by itself on load (org-task0035).
      if (await ME.unlockedSession()) await reopen();
      else {
        const b = $('#banner'); b.textContent = `${v.name} is locked in this browser session. `;
        const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'unlock-vault'; btn.textContent = `Unlock to open ${v.name}`;
        btn.addEventListener('click', async () => { btn.disabled = true; try { await ME.unlock(); await reopen(); } catch (e) { btn.disabled = false; b.append(` (Not unlocked: ${e.message})`); } });
        b.append(btn);
      }
    }
  }
  route();
}).catch((e) => { setHTML($('#main'), `<p class="warn">Could not load the demo: ${esc(e.message)}</p>`); });
// Errors on the page, by the Error's name only (never its message), to the observability lane: on in demo, off for real users.
addEventListener('error', (e) => OBS.record('error', { page: (location.hash.split('/')[1] || 'today').split('?')[0], error: e.error?.name }));
addEventListener('unhandledrejection', (e) => OBS.record('error', { page: (location.hash.split('/')[1] || 'today').split('?')[0], error: e.reason?.name }));
