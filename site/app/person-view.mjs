// F5 (Dinis, 15 Dec 2026): one person's page, #/person/<id>: everything the vault captured about them, first. Each day's
// debrief text is drawn by R39-1's renderText (the same as the debrief page: escaped, links checked), with characters that do
// not show said; other files by name only (R39-1's rule); a link to each day's full debrief. Nothing here reads the network
// or writes. By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026. Apache-2.0.
import { personDossier, threadDossier } from './person.mjs';
import { hiddenChars } from './debriefs.mjs';
import { renderText, dayName } from './debriefs-view.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const enc = encodeURIComponent;
const day = (d) => { const t = Date.parse(d || ''); return t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
const dates = (g) => (g.starts === g.ends ? day(g.starts) : `${day(g.starts)} to ${day(g.ends)}`);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const STATE = { draft: 'not signed off', approved: 'signed off, not sent', sent: 'sent' };
const GMAIL_DRAFTS = 'https://mail.google.com/mail/u/0/#drafts';
// E1: each email's next step, as a link to where it is done (the Outbox to sign off, the Gmail tool to add it to Gmail,
// Gmail itself to send it); nothing is sent from here.
function nextStep(e, gmail) {
  if (e.state === 'sent') return `Sent${e.sent_at ? ` ${esc(day(e.sent_at))}` : ''}.`;
  if (e.state === 'draft') return `<a href="#/outbox#ob-${enc(e.id)}">Sign it off in the Outbox</a>`;
  if (e.placed_at) return `In your Gmail drafts since ${esc(day(e.placed_at))}: <a href="${GMAIL_DRAFTS}" rel="noopener noreferrer" target="_blank">send it from Gmail</a>`;
  return gmail ? `<a href="${esc(gmail)}" rel="noopener noreferrer" target="_blank">Add it to Gmail</a> with the Gmail tool` : 'Add it to Gmail with the Gmail tool';
}
const HIDDEN = /[​-‏‪-‮⁠⁦-⁩﻿]/g;
const mark = (t) => String(t ?? '').replace(HIDDEN, (c) => `[U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}]`);
const hiddenNote = (t) => { const h = hiddenChars(t); return h.count ? `<p class="warn small">This text has ${h.count} ${h.count === 1 ? 'character that does' : 'characters that do'} not show, on line ${h.lines.join(', ')}. Read it with care.</p>` : ''; };

function dayHtml(v, p, d) {
  const link = d.debrief ? `<p class="small"><a href="#/debrief/${enc(d.day)}/person/${enc(p.id)}">Open the whole debrief for ${esc(dayName(v, d.day))}</a>${d.added ? ` <span class="muted">(${plural(d.added, 'addition', 'additions')} since)</span>` : ''}</p>` : '';
  const text = d.textError ? `<p class="warn">${esc(d.textError)}</p>`
    : d.text === null ? `<p class="muted">${d.debrief ? 'The debrief is not written yet.' : 'No debrief for this day.'}</p>`
    : !d.text.trim() ? '<p class="muted">The debrief is empty.</p>'
    : `${hiddenNote(d.text)}<div class="debrief-text">${renderText(d.text)}</div>`;
  const qs = d.questions ? `<details><summary>Open questions for you</summary><div class="debrief-text">${renderText(d.questions)}</div></details>` : '';
  const fields = d.fields.length ? `<details><summary>Their record for this day</summary><dl class="facts">${d.fields.map((x) => `<dt>${esc(mark(x.key))}</dt><dd><span class="pre-line">${esc(mark(x.value))}</span></dd>`).join('')}</dl></details>` : '';
  const err = d.error ? `<p class="warn">Their record for this day could not be used (${esc(d.error)}). Ask the event agent to save it again.</p>` : '';
  const other = d.other.length ? `<p class="small muted">Other files: ${d.other.map((f) => `<code>${esc(f.name)}</code>`).join(', ')}</p>` : '';
  return `<section class="captured-day" aria-labelledby="day-${esc(d.day)}"><h3 id="day-${esc(d.day)}">${esc(dayName(v, d.day))}</h3>
  ${err}${text}${qs}${fields}${other}${link}</section>`;
}

export function personPage(v, id, { write = '', gmail = '' } = {}) {
  const p = personDossier(v, id);
  if (!p) return `<h1>Not found</h1><p>No one with this id is in this vault.</p><p><a href="#/contacts">Back to Contacts</a></p>`;
  const org = p.org ? `<a href="#/company/${enc(p.org)}">${esc(p.org_name || p.org)}</a>` : esc(p.org_name || '');
  const lead = [p.role ? esc(p.role) : '', org].filter(Boolean).join(', ');
  const ev = p.events.length ? `Met at ${p.events.map((g) => `<a href="#/event/${enc(g.id)}/${enc(p.id)}">${esc(g.name)}</a> (${esc(dates(g))})`).join('; ')}.` : '';
  const emails = (p.emails.length ? `<ul class="list person-emails">${p.emails.map((e) => `<li>${esc(mark(e.subject) || '(no subject)')} <span class="small muted">(${esc(STATE[e.state] || e.state)}${e.created_at ? `, written ${esc(day(e.created_at))}` : ''})</span><br><span class="small">Next: ${nextStep(e, gmail)}</span></li>`).join('')}</ul>` : '<p class="muted">No emails written to them yet.</p>') + (typeof write === 'string' ? write : '');
  const threads = p.threads.length ? `<ul class="list">${p.threads.map((t) => `<li><a href="#/thread/${enc(t.id)}">${esc(t.subject || '(no subject)')}</a>${t.last_date ? ` <span class="small muted">(${esc(day(t.last_date))})</span>` : ''}</li>`).join('')}</ul>` : '<p class="muted">No mail threads with them in this vault.</p>';
  return `<h1>${esc(p.name)}</h1>
  ${lead ? `<p class="lead">${lead}${p.email ? ` <span class="muted">${esc(p.email)}</span>` : ''}</p>` : p.email ? `<p class="lead muted">${esc(p.email)}</p>` : ''}
  ${ev ? `<p>${ev}</p>` : ''}
  <section aria-labelledby="cap-h"><h2 id="cap-h">What we captured</h2>
  ${p.days.length ? `<p class="small muted">${plural(p.days.length, 'day', 'days')}, newest first. Shown as written; nothing here changes the vault.</p>
  <section id="person-pictures" aria-labelledby="pic-h"><h3 id="pic-h">Pictures</h3><p class="pictures-status small muted" role="status"></p><ul class="pictures"></ul></section>${p.days.map((d) => dayHtml(v, p, d)).join('')}` : '<p class="muted">Nothing captured for them in the day folders yet.</p>'}</section>
  <section aria-labelledby="em-h"><h2 id="em-h">Emails to them</h2>${emails}</section>
  <section aria-labelledby="th-h"><h2 id="th-h">Mail threads</h2>${threads}</section>`;
}

// E2 (F10): one mail thread, #/thread/<id>, headers only (no message text; see threadDossier). Read only.
export function threadPage(v, id) {
  const t = threadDossier(v, id);
  if (!t) return `<h1>Not found</h1><p>No mail thread with this id is in this vault.</p><p><a href="#/contacts">Back to Contacts</a></p>`;
  const who = t.person ? `With <a href="#/person/${enc(t.person.id)}">${esc(t.person.name)}</a>${t.person.org ? `, <a href="#/company/${enc(t.person.org)}">their company</a>` : ''}.` : `With ${esc(t.participants.join(', '))}.`;
  const rows = t.messages.map((m) => m.missing ? `<li class="muted">A message this vault does not hold (<code>${esc(m.id)}</code>).</li>`
    : `<li><strong>${esc(mark(m.from || m.address || 'Someone'))}</strong>${m.from && m.address ? ` <span class="small muted">${esc(m.address)}</span>` : ''}, ${esc(day(m.date))}: ${esc(mark(m.subject) || '(no subject)')}${m.verdict && m.verdict !== 'clean' ? ` <span class="badge">${esc(m.verdict)}</span>` : ''}</li>`).join('');
  return `<h1>${esc(mark(t.subject) || '(no subject)')}</h1>
  <p class="lead">${who}</p>
  <section aria-labelledby="msg-h"><h2 id="msg-h">${plural(t.messages.length, 'message', 'messages')}, oldest first</h2><ol class="list">${rows}</ol></section>
  <p class="small muted">Who wrote and when, from the mail twin. The text of each email is not shown here yet. Read only: nothing here changes the vault.</p>`;
}
