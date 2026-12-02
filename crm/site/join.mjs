// The self-serve join on You (org-task0063; cl-1.crm.onboarding's spec, the you-invitee page record v1.3, states S, F, W and
// R; cl-1.crm.vault-app's sendJoin and hand-over pickup in me.js). An invite QR with to=onboarding: after Log in, S "Send my
// key" (to the onboarding assistant, sealed so only it can read it), F "Show Dinis it is you" (a small QR of this browser's
// fingerprint, and its short code to read out), W "Waiting" (the page looks for the hand-over on each visit and every 30 s),
// R "Your vault is ready" (one Open button: the passkey only on a press). Until the sign-up lane exists (Dinis's decision on
// a sign-up inbox), Send my key sends nothing, says so, and offers the usual way: send your QR to the inviter.
// HTML and the step kept in this browser only; app.js wires the buttons. By cl-1.crm.admin-dev@SovereignWebsite.dinis,
// 1 Dec 2026. Apache-2.0.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KEY = 'crm.join.step';
export const STEPS = ['send', 'show', 'wait', 'manual'];
// The step this browser is on: { step, at } ('send' when nothing is kept). storage: localStorage or null.
export function readStep(storage) {
  try { const s = JSON.parse(storage?.getItem(KEY) || 'null'); if (s && STEPS.includes(s.step)) return s; } catch {}
  return { step: 'send', at: null };
}
export function setStep(storage, step, at = new Date().toISOString()) { try { storage?.setItem(KEY, JSON.stringify({ step, at })); } catch {} }
export function clearStep(storage) { try { storage?.removeItem(KEY); } catch {} }
// Does this invite take the self-serve route? Only an invite that says to=onboarding.
export const selfServe = (invite) => invite?.to === 'onboarding';

// What joining lists (Dinis Cruz, 2 Dec 2026, about 13:03 and 13:12 UTC: "Joining is the yes"; the words agreed by
// cl-1.crm.onboarding with cl-1.crm.design at 13:13 UTC). Shown above the key's picture on the join page and beside Send
// my key. Plain text, no markup. Nobody is listed until this is live and the members who joined before were told.
export const JOIN_LISTING = 'Joining lists you on the team page: your full name, your role, a photo if Dinis has one, and your key\'s public part, so the team can share vaults with you. Nothing else about you is listed, and you can ask to be taken off.';

// S, F and W. by: who invited (Dinis by default). code: joinCode of this browser's signing fingerprint. qr: a data URL of
// the fingerprint's QR picture. now and step.at: for W's "after 24 hours" line.
export function joinSection({ step, by = 'Dinis', code = '', qr = '', now = Date.now(), checked = '' }) {
  const who = esc(by);
  if (step.step === 'show') return `<section class="join join-show" id="join" aria-labelledby="h-join"><h2 id="h-join">Show ${who} it is you</h2>
    <p>Send ${who} this picture, so ${who} knows the key that arrived is yours.</p>
    <img src="${esc(qr)}" alt="QR code of this browser's fingerprint" class="qr qr-mini">
    <p><button type="button" class="button you-primary" id="join-share">Share this with ${who} <span aria-hidden="true">→</span></button></p>
    <p class="small"><a class="button quiet small" href="${esc(qr)}" download="my-crm-code.gif">Save the picture</a> <button type="button" class="quiet small" id="join-sent-other">I sent it another way</button></p>
    <p id="join-status" class="muted small" role="status"></p>
    <p class="small muted">If ${who} asks, read this out: <strong class="mono join-code">${esc(code)}</strong></p></section>`;
  if (step.step === 'wait') {
    const long = step.at && now - Date.parse(step.at) > 24 * 3600e3;
    return `<section class="join join-wait" id="join" aria-labelledby="h-join"><h2 id="h-join"><span class="pulse" aria-hidden="true"></span> Waiting for ${who} to confirm it's you</h2>
    <p class="small muted">Last checked <span id="join-checked">${esc(checked || 'just now')}</span>.</p>
    <p>You can close this page. When you come back, your vault will be ready to open.</p>
    ${long ? `<p class="warn">Still waiting. Send ${who} the picture again, or ask ${who} to check WhatsApp.</p>` : ''}
    <p><button type="button" class="quiet small" id="join-again">Show the picture again</button></p></section>`;
  }
  return `<section class="join join-send" id="join" aria-labelledby="h-join"><h2 id="h-join">Send my key</h2>
    <p><button type="button" class="big you-primary" id="join-send">Send my key</button></p>
    <p class="small muted join-listing">${JOIN_LISTING}</p>
    <p>It goes to ${who}'s onboarding assistant, sealed so only it can read it.</p>
    <p id="join-status" class="muted" role="status"></p></section>`;
}
// What the Send my key press says. r: sendJoin's { sent, why } or an Error.
export function sendResult(r, by = 'Dinis') {
  if (r instanceof Error) return { ok: false, text: 'Your key did not send. Check your connection and press Send my key again.' };
  if (r.sent) return { ok: true, text: 'Sent' };
  if (/not set up/.test(r.why || '')) return { ok: false, manual: true, text: `Not sent: the sign-up route is not open yet. Send your QR code to ${by} instead.` };
  return { ok: false, text: `Not sent: ${r.why}.` };
}
// A data: URL's picture as a Blob, without fetch (the page's CSP allows no fetch of data: URLs).
export function dataUrlBlob(src) {
  const [head, data] = String(src).split(','), type = (head.match(/data:([^;]+)/) || [])[1] || 'image/gif';
  const bin = atob(data || ''), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}
// R: the hand-over arrived. One button; the passkey is asked only on the press.
export function readyHtml(by = 'Dinis') {
  return `<h2>Your vault is ready</h2><p>${esc(by)} confirmed it's you.</p>
  <p><button type="button" class="big you-primary" id="pickup-open">Open your vault</button></p>
  <p class="small muted">If this device has a passkey, it asks for it when you press Open.</p>`;
}
