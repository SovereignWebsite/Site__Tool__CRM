// Feedback with pasted screenshots (org-task0089; cl-1.crm.design's spec, consolidated 2 Dec 2026 13:38 UTC; Dinis Cruz,
// about 13:30 and 13:32 UTC: "Agents get everything", and the note above the screenshots in his words). The pure parts:
// the dialog's markup, the "Sent with it" line, the draft, the list on You, and the message that is signed and sealed.
// Shrinking pictures needs a browser (createImageBitmap and a canvas). Sending is the page's transport; this file never
// sends anything. Every value drawn is escaped. By cl-1.crm.admin-dev, 2 Dec 2026. Apache-2.0.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const MAX_PICTURES = 5;
export const MAX_SIDE = 1600;
export const MAX_BYTES = 1024 * 1024;
export const NOTE = "Please don't share data in screenshots: no contacts, emails or other private details. Your message and screenshots go to Dinis and the team's agents.";
export const PEOPLE_ONLY_NOTE = 'This vault is people-only. Screenshots of it will reach the agents too.';
export const TOO_LARGE = 'That picture is too large, even shrunk. Try a smaller part of the screen.';
export const SENT = "Sent to Dinis and the team's agents. Replies appear on You under Replies.";
export const DRAFT_KEY = 'crm.feedback.draft';
export const LIST_KEY = 'crm.feedback.sent';

// The page's route with no query values except demo= (no ids, filters or keys leave with it).
export function safeRoute(hash) {
  const [path, query = ''] = String(hash || '#/today').split('?');
  const keep = new URLSearchParams(query).get('demo');
  const clean = path.replace(/[^#/A-Za-z0-9._-]/g, '').slice(0, 80) || '#/today';
  return keep && /^(member|owner)$/.test(keep) ? `${clean}?demo=${keep}` : clean;
}
// What goes with the message, shown read-only before sending: never vault content, keys, tokens or contact ids.
export function sentWith({ hash, version = 'unknown', width = 0, height = 0, dark = false, profile = '', at = new Date().toISOString() }) {
  return { route: safeRoute(hash), version: String(version).slice(0, 60), screen: `${Math.round(width)}x${Math.round(height)}`, theme: dark ? 'dark' : 'light', profile: String(profile).replace(/[^a-z]/g, '').slice(0, 20), at: String(at).replace(/\.\d+Z$/, 'Z') };
}
export const sentWithLine = (c) => `Page ${c.route} · version ${c.version} · screen ${c.screen} · ${c.theme} · ${c.profile || 'visitor'} · ${c.at.replace('T', ' ').slice(0, 16)} UTC`;

export function dialogHtml({ peopleOnly = false, context, draft = '' }) {
  return `<dialog id="fb-dialog" class="fb-dialog" aria-labelledby="fb-h">
  <form method="dialog" id="fb-form" class="open" autocomplete="off">
    <h2 id="fb-h">Send feedback</h2>
    <label for="fb-text">What happened, or what would help?</label>
    <textarea id="fb-text" rows="5" required autofocus>${esc(draft)}</textarea>
    <p class="fb-note">${esc(NOTE)}</p>
    ${peopleOnly ? `<p class="fb-note warn">${esc(PEOPLE_ONLY_NOTE)}</p>` : ''}
    <div class="fb-zone" id="fb-zone">
      <p>Paste a screenshot (Ctrl+V or Cmd+V), drop one here, or choose a file.</p>
      <p><button type="button" class="small" id="fb-choose">Choose a photo</button> <input id="fb-file" class="vh" type="file" accept="image/*" multiple aria-label="Choose a photo" tabindex="-1"></p>
    </div>
    <p class="small muted" id="fb-count">0 of ${MAX_PICTURES}</p>
    <ul class="fb-thumbs" id="fb-thumbs"></ul>
    <p class="small muted fb-with"><b>Sent with it:</b> <span id="fb-with">${esc(sentWithLine(context))}</span></p>
    <p id="fb-live" class="small" role="status" aria-live="polite"></p>
    <p class="fb-acts"><button type="button" id="fb-send">Send</button> <button type="button" class="quiet" id="fb-cancel">Cancel</button></p>
  </form></dialog>`;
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

// Shrink a picture in the browser: at most MAX_SIDE px on the long side, WebP 0.8 (JPEG 0.8 where WebP is not made);
// refused if still over MAX_BYTES. Returns { type, data (base64), url (for the thumbnail), bytes }.
export async function shrink(file, { maxSide = MAX_SIDE, maxBytes = MAX_BYTES } = {}) {
  if (!file || !/^image\//.test(file.type || '')) throw new Error('that is not a picture');
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  const blobOf = (type) => new Promise((res) => cv.toBlob(res, type, 0.8));
  let blob = await blobOf('image/webp');
  if (!blob || blob.type !== 'image/webp') blob = await blobOf('image/jpeg');
  if (!blob || blob.size > maxBytes) throw new Error(TOO_LARGE);
  const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return { type: blob.type, data: btoa(s), url: URL.createObjectURL(blob), bytes: blob.size };
}
