// P2b, the feedback box in "About this page" (cl-2.crm.conductor's plan 2026-12-16__page-folders-and-feedback-loop,
// section 6; Dinis Cruz 16:47 UTC 16 Dec: "yes to all three, public folders, built in first, feedback vault lane"), under
// cl-2.crm.security's answers (Site__Agent__Security 47423cf, 5f1ab67):
// - Q1: one vault only, FEEDBACK_VAULT_ID (feedback-vault.mjs), a constant in this code; never the open vault.
// - Q2: offered only where this browser keeps that vault's key AND is its owner (me.js ownsVault on its manifest); no name:
//   by is the fixed words "the owner", and the record carries the signer's key fingerprint.
// - Q3: signed with me.js signRecord (a passkey step, the whole record), no new crypto.
// - F-1: no route: a person's or company's id in "#/person/<slug>" never reaches the record; the page id only.
// - B-1: only the fields below. B-2: crm/feedback/<page>/<id>.json, page from the pages.json allowlist, id the UTC date and
//   12 hex characters from crypto.getRandomValues, nothing from typed text; a new file each press, refused if one is
//   there. B-3: plain text, at most 2,000 characters, line breaks kept, shown whole before the one write.
// Pure: no storage, no network. By cl-2.crm.dev@dinis gen 3, 16 Dec 2026. Apache-2.0.

export const SCHEMA = 'crm.page-feedback/1'; // its own name: crm.workflow's F1 to F14 items in that vault already use the plain feedback schema, with another shape
export const BY = 'the owner';
export const TEXT_MAX = 2000;
export const ID = /^\d{4}-\d{2}-\d{2}-[0-9a-f]{12}$/;
const PAGE = /^[a-z][a-z0-9-]{0,39}$/;
const FP = /^sha256:[0-9a-f]{16,64}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const VERSION = /^(?:[0-9a-f]{7,40}|dev)$/;
export const FIELDS = ['schema', 'id', 'page', 'text', 'by', 'at', 'site_version', 'signer'];

export const chars = (t) => [...String(t ?? '')].length;
export const canSend = (t) => !!String(t ?? '').trim() && chars(t) <= TEXT_MAX;
export function countLine(t) {
  const n = chars(t);
  if (n > TEXT_MAX) return `Too long by ${(n - TEXT_MAX).toLocaleString('en-GB')} ${n - TEXT_MAX === 1 ? 'character' : 'characters'}. Shorten it to send.`;
  return String(t ?? '').trim() ? `${n.toLocaleString('en-GB')} of 2,000 characters` : 'Write something to send.';
}

// The record's id: the UTC date, then 12 hex characters from the browser's random source.
export function feedbackId(now = new Date(), rand = () => crypto.getRandomValues(new Uint8Array(6))) {
  return `${now.toISOString().slice(0, 10)}-${Array.from(rand(), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}
export const feedbackPath = (page, id) => `crm/feedback/${page}/${id}.json`;

// The unsigned record and its path, or an Error in plain words. known: the page ids of the built-in pages.json.
export function feedbackFile({ page, known = [], text, at, id, signer, version }) {
  if (!PAGE.test(String(page || '')) || !known.includes(page)) throw new Error('This page has no notes folder, so there is nowhere to put words about it');
  if (!ID.test(String(id || ''))) throw new Error('The file name was not made by this page');
  if (!ISO.test(String(at || ''))) throw new Error('The time was not taken from this page\'s clock');
  if (!FP.test(String(signer || ''))) throw new Error('Log in first, on the You page: it is signed by this browser\'s key');
  const t = typeof text === 'string' ? text.replace(/\r\n?/g, '\n') : '';
  if (!t.trim()) throw new Error('Write something first');
  if (t.includes('\u0000')) throw new Error('It has a NUL character, which cannot be kept');
  if (chars(t) > TEXT_MAX) throw new Error(`It is ${chars(t) - TEXT_MAX} characters too long`);
  const record = { schema: SCHEMA, id, page, text: t, by: BY, at, site_version: VERSION.test(String(version || '')) ? version : 'unknown', signer };
  return { path: feedbackPath(page, id), record };
}
export const fileText = (signed) => JSON.stringify(signed, null, 2) + '\n';

// Whether the box is offered (P2b-1, crm.security 652834c: owner or root only, not 'created'), from what the page found: held (this browser keeps the feedback vault's key), owns
// (ownsVault's answer on that vault's manifest), writable (the key kept is a write key), token (an access token to write
// with), signer (logged in). { ok: true } or { ok: false, why }.
export function offer({ held = false, owns = null, writable = false, token = false, signer = false } = {}) {
  if (!held) return { ok: false, why: 'This browser does not keep the feedback vault\'s key.' };
  if (!signer) return { ok: false, why: 'Log in first, on the You page: words sent from here are signed by this browser\'s key.' };
  if (!writable) return { ok: false, why: 'This browser keeps only a read key for the feedback vault.' };
  if (!['owner', 'root'].includes(owns)) return { ok: false, why: 'This browser is not the feedback vault\'s owner, so it does not write there.' };
  if (!token) return { ok: false, why: 'This browser has no access token to write with.' };
  return { ok: true };
}

// The drawer's section: a button to check first (no vault is opened until it is pressed), then the box or the reason.
export function sectionHtml({ esc, state = 'start', why = '', keep = '', pageTitle = '' }) {
  const head = `<section class="pf" aria-labelledby="pf-h"><h3 id="pf-h">Tell the team about this page</h3>`;
  const other = '<p class="small muted">For anything private, or with a picture, use <button type="button" class="quiet small" data-fb-open>Feedback</button>: it is sealed to the team.</p>';
  if (state === 'start') return `${head}<p class="small muted">Your words go to the CRM's feedback vault as a signed note about ${esc(pageTitle || 'this page')}; the team files them on this page. That vault is public.</p>
    <p><button type="button" id="pf-check">Write about this page</button></p><p id="pf-status" class="small muted" role="status"></p>${other}</section>`;
  if (state === 'no') return `${head}<p class="small muted" id="pf-why">${esc(why)}</p>${other}</section>`;
  return `${head}<form id="pf-form"><label for="pf-text">What should change on ${esc(pageTitle || 'this page')}?</label>
    <textarea id="pf-text" rows="4" spellcheck="true" aria-describedby="pf-count pf-hint">${esc(keep)}</textarea>
    <p id="pf-count" class="small muted" aria-live="polite">${esc(countLine(keep))}</p>
    <p id="pf-hint" class="small muted">Signed by this browser's key and kept in the feedback vault, which is public: leave out names of people and companies. It cannot be changed or removed from here.</p>
    <p><button type="submit"${canSend(keep) ? '' : ' disabled'}>Check and send</button></p><p id="pf-status" class="warn" role="alert"></p></form>${other}</section>`;
}
// The confirm step: the words whole, where they go, who signs; one write on "Send it".
export function confirmHtml(signed, path, { esc }) {
  return `<div id="pf-confirm"><p>This is sent as you wrote it:</p><pre class="add-text" tabindex="0">${esc(signed.text)}</pre>
  <p class="small muted">A new file, ${esc(path)}, in the feedback vault only (not the vault open here). Signed by this browser's key ${esc(signed.signer)} at ${esc(signed.at.slice(11, 16))} UTC on ${esc(signed.at.slice(0, 10))}; it says it is by ${esc(BY)}.</p>
  <p><button type="button" id="pf-send">Send it</button> <button type="button" class="quiet" id="pf-back">Go back and edit</button></p><p id="pf-status" class="small muted" role="status"></p></div>`;
}
export const doneLine = (signed) => `Sent at ${signed.at.slice(11, 16)} UTC and read back from the feedback vault. The team files it on this page.`;
export const failLine = (why) => `Not sent: ${String(why || 'it could not be written').replace(/\.$/, '')}. Nothing was written; your words are still in the box.`;
