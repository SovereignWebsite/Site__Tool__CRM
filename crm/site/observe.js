// The observability lane (Dinis Cruz, 1 Dec 2026, via cl-1.crm.onboarding: "you should have observability on the site ...
// Even when I click on copy, you should have received an event ... on the append lane of observability"; board item
// org-task0055, assigned by cl-1.conductor.crm). Each step a browser takes is a crm.event/1 record, built and checked by
// the model's eventFile (no names, no free text: any other field is refused there), batched in the page, sealed to the
// keeper and appended to the lane the way send/inbox.json takes requests. No third-party analytics.
// - OFF for real users (a vault opened by key, or any browser outside the demo) until Dinis answers org-dec00044, the
//   /rules/ wording on what is logged. ON in demo mode, so the team can test. Do not turn ON_FOR_REAL_USERS on without his
//   yes.
// - The lane is observe/lane.json, set by the keeper ({ vault_id, append_token, endpoint, recipient: { encrypt } }); it
//   ships empty, so nothing is sent until it is set. Without it the events stay in this tab (pending(), for tests).
// - The page sets this browser's signing fingerprint once logged in (setBrowser) and the invite's case id (setInvite);
//   page is '/#/' and the page's name only (never a record id or a query); ms is since the page loaded; tab is a random id
//   for this tab (not kept); an error is its name only, never its message; v is the build; platform and browser are coarse
//   names read from the user agent, which is never kept. A batch is a crm.event-batch/1 (eventBatchFile checks it whole).
// Sealing is async and a hidden page may not wait for it, so the batch is sealed ahead, after each event, and pagehide
// (or the page going hidden) sends what is already sealed, with fetch keepalive.
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { seal } from './vendor/pki/v0.2.28/keys.js';
import { eventFile, eventBatchFile, EVENT_REASONS, EVENT_BATCH_MAX } from './crm.mjs';

const ON_FOR_REAL_USERS = false;
const ENDPOINT = 'https://dev.send.sgraph.ai';
const MAX_EVENTS = EVENT_BATCH_MAX;
let mode = 'demo', events = [], sealed = null, cfg, sealing = Promise.resolve(), v = 'dev', fp = 'none', invite = null;
const tab = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
const ua = String(navigator.userAgent || '');
const platform = /iPhone|iPad|iPod/.test(ua) ? 'ios' : /Android/.test(ua) ? 'android' : /Mac OS X|Macintosh/.test(ua) ? 'macos' : /Windows/.test(ua) ? 'windows' : /Linux/.test(ua) ? 'linux' : 'other';
const browser = /Edg\//.test(ua) ? 'edge' : /Firefox\/|FxiOS/.test(ua) ? 'firefox' : /Chrome\/|CriOS/.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : 'other';
const ONBOARDING = ['login', 'key-shown', 'copy-qr', 'share-opened', 'paste', 'drop', 'open-ok', 'open-fail'];

export const isOn = () => mode === 'demo' || ON_FOR_REAL_USERS;
// The page tells it the mode: 'demo' (on) or 'vault' (a real user's vault: off for now). Leaving demo drops what is pending.
export function setMode(m) { const was = mode; mode = m === 'vault' ? 'vault' : 'demo'; if (was !== mode && !isOn()) { events = []; sealed = null; } }
export function setBrowser(signingFp) { fp = /^sha256:[0-9a-f]{16}$/.test(signingFp || '') ? signingFp : 'none'; }
export function setInvite(caseId) { invite = /^(case-[0-9a-f]{6,16}|demo-\d{4})$/.test(caseId || '') ? caseId : null; }
export const pending = () => events.map((e) => ({ ...e }));

// Record one step: an EVENT_NAMES name, the page's name, for open-fail a reason, for error the Error's name. Anything the
// model refuses is dropped.
export function record(event, { page = '', reason = null, error = '' } = {}) {
  if (!isOn()) return;
  const name = String(page || '').replace(/[^a-z-]/g, '').slice(0, 20) || 'today';
  const kind = ONBOARDING.includes(event) || name === 'me' || invite ? 'onboarding' : 'app';
  try {
    const { record: rec } = eventFile({ kind, at: new Date().toISOString(), fp, ...(invite ? { invite } : {}), page: '/#/' + name, event,
      ...(event === 'open-fail' ? { reason: EVENT_REASONS.includes(reason) ? reason : 'unknown' } : {}),
      ...(event === 'error' ? { error: /^[A-Z][A-Za-z]{2,40}$/.test(error || '') ? error : 'Error' } : {}), ms: Math.round(performance.now()), tab, v, platform, browser });
    events.push(rec);
  } catch { return; }
  if (events.length > MAX_EVENTS) events = events.slice(-MAX_EVENTS);
  reseal();
}
// Why a sealed code did not open, as one of EVENT_REASONS, from the page's own message (the message itself is never kept).
export function reasonOf(message) {
  const m = String(message || '');
  return /another browser|other browser/i.test(m) ? 'other-browser' : /does not know|not signed by a trusted|untrusted/i.test(m) ? 'untrusted-sender'
    : /no vault key/i.test(m) ? 'no-key' : /refused|not a sealed|neither a pki|not in its shape|cut short/i.test(m) ? 'not-a-code'
    : /vault key|does not check|not a vault/i.test(m) ? 'bad-key' : /network|fetch|failed to fetch|answered \d/i.test(m) ? 'network' : 'unknown';
}

async function lane() {
  if (cfg !== undefined) return cfg;
  try {
    const c = await (await fetch('observe/lane.json', { cache: 'no-store' })).json();
    cfg = c && c.vault_id && c.append_token && c.recipient?.encrypt && (c.endpoint || ENDPOINT) === ENDPOINT ? c : null;
  } catch { cfg = null; }
  return cfg;
}
fetch('/version.json', { cache: 'no-store' }).then((r) => r.json()).then((x) => { if (/^[A-Za-z0-9._-]{1,32}$/.test(x?.commit || '')) v = x.commit; }).catch(() => {});
function reseal() {
  sealing = sealing.then(async () => {
    const c = await lane(); if (!c || !events.length) { sealed = null; return; }
    // a crm.event-batch/1, checked whole by the model (each event takes the batch's v: the build may have loaded since)
    const { record: batch } = eventBatchFile({ v, mode, events: pending().map((e) => ({ ...e, v })) });
    sealed = { body: JSON.stringify({ append_token: c.append_token, payload: btoa(await seal({ encrypt: c.recipient.encrypt }, JSON.stringify(batch))) }), url: `${ENDPOINT}/api/vault/append/write/${c.vault_id}`, n: events.length };
  }).catch(() => { sealed = null; });
  return sealing;
}
// Send what is sealed. Only events already in the sealed batch are dropped; any newer ones wait for the next send.
export function flush() {
  if (!isOn() || !sealed) return false;
  const s = sealed; sealed = null;
  try { fetch(s.url, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: s.body }).catch(() => {}); } catch { return false; }
  events = events.slice(s.n);
  if (events.length) reseal();
  return true;
}
export const ready = () => sealing.then(() => !!sealed); // for tests: the batch is sealed and would go on pagehide
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
