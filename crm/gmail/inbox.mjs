// I1: the inbox, read only, as pure functions over Gmail's answers (no page access), so tests run them. Mail is shown as
// plain text only: the text/plain part, or tags stripped from the HTML part; never HTML, never a remote image, never a
// followed link. Hidden and direction-changing characters are flagged; a message's text is cut at 64 KB; attachments are
// listed by name and size only and never fetched. Dinis, 16 Dec 2026: "the ability to access the inbox" (only he sends).
// By cl-2.crm.dev@dinis gen 1, 16 Dec 2026. Apache-2.0.

export const MAX_TEXT = 64 * 1024;
// Bidi controls, zero-width and other invisible characters (as the CRM flags them in drafts, R38-4a).
export const HIDDEN = /[‪-‮⁦-⁩​-‏⁠-⁤﻿­]/;
// I1-2 (crm.security): through textContent these stay invisible and can still reorder what is read, so each is also
// shown inline as [U+XXXX], as the CRM's markHidden does.
export const markHidden = (t) => String(t || '').replace(new RegExp(HIDDEN.source, 'g'), (c) => `[U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}]`);

export const header = (msg, name) => {
  const h = (msg?.payload?.headers || []).find((x) => String(x?.name || '').toLowerCase() === name.toLowerCase());
  return h ? String(h.value || '') : '';
};

// Gmail's snippets come HTML-escaped; turn the common entities back into text (shown with textContent only).
export function decodeEntities(s) {
  return String(s || '').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (m, e) => {
    const k = e.toLowerCase();
    if (k[0] === '#') { const n = k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[k];
  });
}

// One row of the list, from a threads.get?format=metadata answer: the last message's From, Subject, Date.
export function threadRow(t) {
  const msgs = Array.isArray(t?.messages) ? t.messages : [];
  const last = msgs[msgs.length - 1] || {};
  const first = msgs[0] || {};
  return {
    id: String(t?.id || ''),
    from: markHidden(header(last, 'From')),
    subject: markHidden(header(first, 'Subject')) || '(no subject)',
    date: markHidden(header(last, 'Date')),
    count: msgs.length,
    snippet: markHidden(decodeEntities(t?.snippet || last.snippet || '')),
    unread: msgs.some((m) => (m.labelIds || []).includes('UNREAD')),
  };
}

export function b64urlToText(data) {
  const b = String(data || '').replace(/-/g, '+').replace(/_/g, '/');
  try { const bin = atob(b); const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0)); return new TextDecoder('utf-8', { fatal: false }).decode(bytes); }
  catch { return ''; }
}

// HTML to plain text: drop head, style and script with their contents, turn block ends into line breaks, drop every
// other tag, decode entities, tidy blank lines. The result is only ever shown as text.
export function htmlToText(html) {
  let s = String(html || '');
  s = s.replace(/<(head|style|script|title)\b[\s\S]*?<\/\1\s*>/gi, '');
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|h[1-6]|blockquote)\s*>/gi, '\n');
  s = s.replace(/<[^>]*>/g, '');
  s = decodeEntities(s);
  return s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// Walk a message's parts: the first text/plain body wins, else the first text/html stripped; attachments by name.
export function messageText(msg) {
  const plain = [], html = [], attachments = [];
  const walk = (p, depth = 0) => {
    if (!p || depth > 20) return;
    const mime = String(p.mimeType || '').toLowerCase();
    if (p.filename) attachments.push({ name: String(p.filename).slice(0, 200), size: Number(p.body?.size || 0) });
    else if (mime === 'text/plain' && p.body?.data) plain.push(b64urlToText(p.body.data));
    else if (mime === 'text/html' && p.body?.data) html.push(b64urlToText(p.body.data));
    for (const c of p.parts || []) walk(c, depth + 1);
  };
  walk(msg?.payload);
  let text = plain.length ? plain.join('\n') : html.length ? htmlToText(html.join('\n')) : decodeEntities(msg?.snippet || '');
  text = text.replace(/\r\n?/g, '\n');
  const cut = text.length > MAX_TEXT;
  if (cut) text = text.slice(0, MAX_TEXT);
  const hidden = HIDDEN.test(text);
  return { text: markHidden(text), cut, hidden, fromHtml: !plain.length && html.length > 0, attachments: attachments.map((a) => ({ ...a, name: markHidden(a.name) })) };
}

export function messageView(msg) {
  const h = (n) => markHidden(header(msg, n));
  return { from: h('From'), to: h('To'), cc: h('Cc'), date: h('Date'), subject: h('Subject'), ...messageText(msg) };
}

// The address in a From header ("Name <a@b>" or "a@b"), lower case, or '' if none looks like one.
export function addressOf(from) {
  const m = String(from || '').match(/<([^<>\s]+@[^<>\s]+)>/) || String(from || '').match(/([^\s<>"',;]+@[^\s<>"',;]+)/);
  const a = m ? m[1].toLowerCase() : '';
  return /^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(a) ? a : '';
}

// The CRM's live search for an address, after '#', so no server sees it.
export const crmSearch = (crmBase, address) => (address ? `${crmBase}#/search?q=${encodeURIComponent(address)}` : '');
