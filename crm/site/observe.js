// The observability lane (Dinis Cruz's observability note, 1 Dec 2026, about 15:05 UTC, via cl-1.crm.onboarding and
// cl-1.conductor.crm): how the site is used, appended to its own lane vault the way send/inbox.json takes requests (an
// append token, each batch sealed to the keeper's key), batched in the page and sent when the page is hidden. No
// third-party analytics; nothing leaves the page but to that lane.
// - OFF for real users (a vault opened by key) until Dinis answers the /rules/ wording on what is logged
//   (cl-1.crm.onboarding is putting it to him). ON in demo mode, so the team can test. Do not turn ON_FOR_REAL_USERS on
//   without his yes.
// - The lane is set in observe/lane.json by the keeper ({ vault_id, append_token, endpoint, recipient: { encrypt } });
//   without it nothing is sent, and the events stay in this tab only (pending(), for tests and the team).
// - What an event holds, and nothing else: kind ('view', 'open', 'error'), the page's name (never an id or a query), the
//   time in whole seconds, a duration in ms (open), an error's name (never its message), and a random id for this tab
//   (not kept, not tied to a person or a browser key). The batch adds the site, the build and the mode.
//   The event's schema is cl-1.crm.ontologist's (asked for, 1 Dec 2026): until it is in the ontology, the batch names no
//   schema (the drift check refuses a name the ontology does not have), and is fitted to it when it lands.
// Sealing is async and a hidden page may not wait for it, so the batch is sealed ahead, after each event, and pagehide
// (or the page going hidden) sends what is already sealed, with fetch keepalive.
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { seal } from './vendor/pki/v0.2.28/keys.js';

const ON_FOR_REAL_USERS = false;
const ENDPOINT = 'https://dev.send.sgraph.ai';
const MAX_EVENTS = 200;
const KINDS = ['view', 'open', 'error'];
let mode = 'demo', events = [], sealed = null, cfg, sealing = Promise.resolve(), build = '';
const tab = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
const isoSeconds = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');

export const isOn = () => mode === 'demo' || ON_FOR_REAL_USERS;
// The page tells it the mode: 'demo' (on) or 'vault' (a real user's vault: off for now). Leaving demo drops what is pending.
export function setMode(m) { const was = mode; mode = m === 'vault' ? 'vault' : 'demo'; if (was !== mode && !isOn()) { events = []; sealed = null; } }
export const pending = () => events.map((e) => ({ ...e }));

// Record one event. Fields outside the list are dropped here, so nothing else can be logged by mistake.
export function record(kind, f = {}) {
  if (!isOn() || !KINDS.includes(kind)) return;
  const e = { kind, at: isoSeconds() };
  if (typeof f.page === 'string') e.page = f.page.replace(/[^a-z-]/g, '').slice(0, 20) || 'today';
  if (kind === 'open' && Number.isFinite(f.ms)) e.ms = Math.max(0, Math.round(f.ms));
  if (kind === 'error') e.name = /^[A-Za-z]{1,40}$/.test(f.name || '') ? f.name : 'Error';
  events.push(e);
  if (events.length > MAX_EVENTS) events = events.slice(-MAX_EVENTS);
  reseal();
}

async function lane() {
  if (cfg !== undefined) return cfg;
  try {
    const c = await (await fetch('observe/lane.json', { cache: 'no-store' })).json();
    cfg = c && c.vault_id && c.append_token && c.recipient?.encrypt && (c.endpoint || ENDPOINT) === ENDPOINT ? c : null;
  } catch { cfg = null; }
  try { build = (await (await fetch('version.json', { cache: 'no-store' })).json()).commit || ''; } catch {}
  return cfg;
}
function reseal() {
  sealing = sealing.then(async () => {
    const c = await lane(); if (!c || !events.length) { sealed = null; return; }
    const batch = { site: location.host, build, mode, tab, sent_at: isoSeconds(), events: pending() };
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
