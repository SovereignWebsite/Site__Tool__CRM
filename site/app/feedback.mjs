// Feedback with pasted screenshots (org-task0089; cl-1.crm.design's spec, consolidated 2 Dec 2026 13:38 UTC; Dinis Cruz,
// about 13:30 and 13:32 UTC: "Agents get everything", and the note above the screenshots in his words). The pure parts:
// the dialog's markup, the "Sent with it" line, the draft, the list on You, and the message that is signed and sealed.
// Shrinking pictures needs a browser (createImageBitmap and a canvas). Sending is the page's transport; this file never
// sends anything. Every value drawn is escaped. By cl-1.crm.admin-dev, 2 Dec 2026. Apache-2.0.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

import { LIMITS } from './feedback-seal.mjs'; // vault-app's limits, from the append service's own (max_inline_payload 4,400,000)
export const MAX_PICTURES = LIMITS.pictures;
export const MAX_SIDE = 1280;
export const QUALITY = 0.75;
export const MAX_TOTAL = LIMITS.picturesBytes; // all pictures together, as shrunk (vault-app, 14:06 UTC)
export const MAX_BYTES = 1024 * 1024;
export const NOTE = "Please don't share data in screenshots: no contacts, emails or other private details. Your message and screenshots go to Dinis and the team's agents.";
export const PEOPLE_ONLY_NOTE = 'This vault is people-only. Screenshots of it will reach the agents too.';
export const TOO_LARGE = 'That picture is too large, even shrunk. Try a smaller part of the screen.';
export const TOO_LARGE_TOGETHER = 'These pictures are too large together. Remove one or use a smaller part of the screen.';
export const SENT = "Sent to Dinis and the team's agents. Replies appear on You under Replies.";
export const DRAFT_KEY = 'crm.feedback.draft';
export const LIST_KEY = 'crm.feedback.sent';

// The page's route with no query values except demo= (no ids, filters or keys leave with it).
export function safeRoute(hash) {
  const [path, query = ''] = String(hash || '#/today').split('?');
  const keep = new URLSearchParams(query).get('demo');
  // F5-4 (crm.security's notes, 16:05 and 16:13 UTC 15 Dec 2026): an id that names someone is never sent, only the page:
  // the segment after person, company, thread, search or draft (a draft's id is a person's), and an event page's person.
  const segs = path.replace(/[^#/A-Za-z0-9._-]/g, '').split('/');
  const clean = segs.map((x, i) => (i > 0 && (/^(person|company|thread|search|draft)$/.test(segs[i - 1]) || (segs[1] === 'event' && i === 3)) ? '<id>' : x)).join('/').slice(0, 80) || '#/today';
  return keep && /^(member|owner)$/.test(keep) ? `${clean}?demo=${keep}` : clean;
}
// What goes with the message, shown read-only before sending: never vault content, keys, tokens or contact ids.
// A static page (an Admin page, patch Z) names itself instead of a route: "Admin, Requests (/admin/requests/)".
export function pageName(page) {
  const name = String(page?.name || '').replace(/[^A-Za-z0-9 ,.'&-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const path = String(page?.path || '').replace(/[^/A-Za-z0-9._-]/g, '').slice(0, 80);
  return name && path ? `${name} (${path})` : path || name || null;
}
// An Admin page named by its own path (from= on the app's ?feedback=open): only a path under /admin/ or /workshop/, and
// only when the page is on this site and names itself (<meta name="crm-page">); otherwise null. Read with a regular
// expression, not parsed as HTML (Trusted Types).
export const ADMIN_PATH = /^\/(admin|workshop)\/(?:[A-Za-z0-9][A-Za-z0-9._-]*\/){0,4}$/; // no ".." segment
export async function adminPage(path, get = (u) => fetch(u, { credentials: 'omit', cache: 'no-cache' })) {
  if (!ADMIN_PATH.test(String(path || ''))) return null;
  try {
    const r = await get(new URL(path, globalThis.location?.origin || 'http://localhost')); if (!r.ok) return null;
    const m = /<meta name="crm-page" content="([^"<>]{1,60})">/.exec(await r.text());
    return m ? { name: m[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'"), path } : null;
  } catch { return null; }
}
export function sentWith({ hash, page = null, version = 'unknown', width = 0, height = 0, dark = false, profile = '', at = new Date().toISOString() }) {
  return { route: (page && pageName(page)) || safeRoute(hash), version: String(version).slice(0, 60), screen: `${Math.round(width)}x${Math.round(height)}`, theme: dark ? 'dark' : 'light', profile: String(profile).replace(/[^a-z]/g, '').slice(0, 20), at: String(at).replace(/\.\d+Z$/, 'Z') };
}
export const sentWithLine = (c) => `Page ${c.route} · version ${c.version} · screen ${c.screen} · ${c.theme} · ${c.profile || 'visitor'} · ${c.at.replace('T', ' ').slice(0, 16)} UTC`;

export function dialogHtml({ peopleOnly = false, context, draft = '' }) {
  return `<aside id="fb-dialog" class="fb-dialog" aria-labelledby="fb-h">
  <form id="fb-form" class="open" autocomplete="off">
    <h2 id="fb-h">Send feedback</h2>
    <label for="fb-text">What happened, or what would help?</label>
    <textarea id="fb-text" rows="5" required autofocus>${esc(draft)}</textarea>
    <p class="fb-note">${esc(NOTE)}</p>
    ${peopleOnly ? `<p class="fb-note warn">${esc(PEOPLE_ONLY_NOTE)}</p>` : ''}
    <div class="fb-zone" id="fb-zone">
      <p>Paste a screenshot (Ctrl+V or Cmd+V), drop one here, or choose a file. Up to ${MAX_PICTURES}.</p>
      <p><button type="button" class="small" id="fb-choose">Choose a photo</button> <input id="fb-file" class="vh" type="file" accept="image/*" multiple aria-label="Choose a photo" tabindex="-1"></p>
    </div>
    <p class="small muted" id="fb-count">0 of ${MAX_PICTURES}</p>
    <ul class="fb-thumbs" id="fb-thumbs"></ul>
    <p class="small muted" id="fb-to"></p>
    <p class="small muted fb-with"><b>Sent with it:</b> <span id="fb-with">${esc(sentWithLine(context))}</span></p>
    <p id="fb-live" class="small" role="status" aria-live="polite"></p>
    <p class="fb-acts"><button type="button" id="fb-send">Send</button> <button type="button" class="quiet" id="fb-cancel">Cancel</button></p>
  </form></aside>`;
}
export function thumbHtml(p, i) {
  const alt = p.alt || `Screenshot ${i + 1}`;
  return `<li class="fb-thumb"><img src="${esc(p.url)}" alt="${esc(alt)}" width="120">
    <label class="small">What does this show? <span class="muted">(optional)</span> <input data-fb-alt="${i}" maxlength="200" value="${esc(p.alt || '')}"></label>
    <button type="button" class="small quiet" data-fb-remove="${i}">Remove</button></li>`;
}
export const sentHtml = () => `<p class="fb-sent">${esc(SENT)}</p><p><button type="button" id="fb-close">Close</button></p>`;

// The message: signed by the page with this browser's key and sealed to each recipient by the transport.
// pictures: [{ type, data (base64, no prefix), alt }].
export function feedbackMessage({ text, pictures = [], context, from = '' }) {
  const t = String(text || '').trim(); if (!t) throw new Error('write what happened, or what would help');
  if (pictures.length > MAX_PICTURES) throw new Error(`at most ${MAX_PICTURES} pictures`);
  return { type: 'crm.feedback/v1', text: t.slice(0, 5000), pictures: pictures.map((p, i) => ({ type: p.type, data: p.data, alt: String(p.alt || `Screenshot ${i + 1}`).slice(0, 200) })), context, from: String(from || '').slice(0, 80) };
}

// Drafts (sessionStorage, until sent) and the list on You (localStorage: first line, date, number of pictures).
export function readDraft(store) { try { return store?.getItem(DRAFT_KEY) || ''; } catch { return ''; } }
export function keepDraft(store, text) { try { if (text) store?.setItem(DRAFT_KEY, String(text).slice(0, 5000)); else store?.removeItem(DRAFT_KEY); } catch {} }
export function sentList(store) { try { const l = JSON.parse(store?.getItem(LIST_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }
export function noteSent(store, { text, pictures = 0, at }) {
  const l = sentList(store); l.push({ first: String(text || '').split('\n')[0].slice(0, 80), at: String(at), pictures });
  try { store?.setItem(LIST_KEY, JSON.stringify(l.slice(-30))); } catch {}
}
export function yourFeedbackHtml(list) {
  if (!list.length) return '';
  return `<section class="your-feedback" aria-labelledby="h-your-feedback"><h2 id="h-your-feedback">Your feedback</h2><ul class="list">${list.slice().reverse().map((x) =>
    `<li>${esc(x.first)} <span class="muted small">· ${esc(String(x.at).slice(0, 10))} · ${x.pictures} ${x.pictures === 1 ? 'picture' : 'pictures'}</span></li>`).join('')}</ul>
  <p class="small muted">Replies appear on You under Replies.</p></section>`;
}

// Shrink a picture in the browser: at most MAX_SIDE px on the long side, WebP 0.75 (JPEG 0.75 where WebP is not made);
// refused if still over MAX_BYTES. Returns { type, data (base64), url (for the thumbnail), bytes }.
export async function shrink(file, { maxSide = MAX_SIDE, maxBytes = MAX_BYTES } = {}) {
  if (!file || !/^image\//.test(file.type || '')) throw new Error('that is not a picture');
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  const blobOf = (type) => new Promise((res) => cv.toBlob(res, type, QUALITY));
  let blob = await blobOf('image/webp');
  if (!blob || blob.type !== 'image/webp') blob = await blobOf('image/jpeg');
  if (!blob || blob.size > maxBytes) throw new Error(TOO_LARGE);
  const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return { type: blob.type, data: btoa(s), url: URL.createObjectURL(blob), bytes: blob.size };
}
// Whether one more picture of `bytes` still fits with those already chosen (design, 14:05 UTC: 1.5 MB in all).
export const fitsTogether = (sizes, bytes, max = MAX_TOTAL) => sizes.reduce((a, b) => a + b, 0) + bytes <= max;
// Who it goes to, from feedback/recipients.json (vault-app writes it at build time): "Dinis Cruz, cl-1.conductor.crm, ...".
export const recipientName = (r) => r?.kind === 'person' ? String(r.name || '').split(/[._ ]/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') : String(r?.name || '').replace(/@.*/, '');
export const recipientsLine = (list = []) => list.length ? `Goes to: ${list.map(recipientName).filter(Boolean).join(', ')}.` : '';
// The signed request, as Requests makes it: items_json is the feedback message; sig is over items_json.
export const signedRequest = ({ message, sig, bundle, site, at }) => ({ type: 'crm.feedback/v1', site, sent_at: at, from: message.from || '(no name set)',
  signed: { key: bundle.signing_fingerprint, alg: 'ECDSA-P256-SHA256-P1363', sig, bundle: { encrypt: bundle.encrypt, sign: bundle.sign, label: bundle.label, fingerprint: bundle.fingerprint, signing_fingerprint: bundle.signing_fingerprint } },
  items_json: JSON.stringify(message) });
export const b64 = (bytes) => { const u = new Uint8Array(bytes); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
