// R39-1: the mini debriefs, read only (cl-8.crm.ux gen 1's page MD and list, Site__Agent__UX aaac47a, section 7; its words
// as written). app.js routes #/debriefs, #/debriefs/<date> and #/debrief/<date>/person/<slug> here. Vault text goes into
// the page only escaped (esc), the same as every R38 view; links only through checkLink (https, plain public host, shown).
// Nothing here writes, reads the page or the network; nothing here is given to Ask. By cl-8.crm.llm-dev@dinis gen 1. Apache-2.0.
import { allDebriefs, debriefDays, debriefsOn, debrief, otherDays, hiddenChars, splitQuestions } from './debriefs.mjs';
import { gatherings } from './events.mjs';
import { checkLink } from './crm.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const enc = encodeURIComponent;
const day = (d) => { const t = Date.parse(d || ''); return t ? new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };
const hhmm = (iso) => (/T(\d{2}:\d{2})/.exec(iso || '') || [])[1] || '';
const dayLong = (iso) => { const t = Date.parse(iso || ''); return t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };

// "Black Hat Europe 2026, day 2" when an event record covers the date, else the date alone.
export function dayName(v, date) {
  const g = gatherings(v).find((x) => !x.derived && date >= x.starts && date <= x.ends);
  if (!g) return day(date);
  const n = Math.round((Date.parse(date) - Date.parse(g.starts)) / 86400000) + 1;
  return `${g.name}, day ${n}`;
}

// "day 2" when an event record covers the date, else the date (for "Also met on").
export function dayShort(v, date) { const n = dayName(v, date), m = /, (day \d+)$/.exec(n); return m ? m[1] : day(date); }

// The debrief as reading text: headings, lists, paragraphs, **bold**, `code` and [text](https link); everything else as
// text. Built from escaped pieces only; a link that fails checkLink stays text.
export function renderText(t) {
  const out = [], para = [], list = [];
  const inline = (s) => {
    let h = '', i = 0;
    const re = /\[([^\]\n]{1,300})\]\(([^)\s]{1,2048})\)|\*\*([^*\n]{1,500})\*\*|`([^`\n]{1,500})`/g;
    for (let m; (m = re.exec(s));) {
      h += esc(s.slice(i, m.index)); i = re.lastIndex;
      if (m[1] !== undefined) { const c = checkLink(m[2]); h += c.error ? esc(m[0]) : `<a href="${esc(c.url)}" rel="noopener noreferrer" target="_blank">${esc(m[1])}</a> <span class="small muted">(${esc(c.host)})</span>`; }
      else if (m[3] !== undefined) h += `<strong>${esc(m[3])}</strong>`;
      else h += `<code>${esc(m[4])}</code>`;
    }
    return h + esc(s.slice(i));
  };
  const flushP = () => { if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`); para.length = 0; };
  const flushL = () => { if (list.length) out.push(`<ul>${list.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`); list.length = 0; };
  for (const raw of String(t || '').replace(/\r\n?/g, '\n').split('\n')) {
    const l = raw.trimEnd(), h = /^(#{1,6})\s+(.*)$/.exec(l), li = /^\s*(?:[-*]|\d{1,3}[.)])\s+(.*)$/.exec(l);
    if (!l.trim()) { flushP(); flushL(); continue; }
    if (h) { flushP(); flushL(); out.push(`<h${Math.min(h[1].length + 2, 6)}>${inline(h[2])}</h${Math.min(h[1].length + 2, 6)}>`); continue; }
    if (li) { flushP(); list.push(li[1]); continue; }
    flushL(); para.push(l);
  }
  flushP(); flushL();
  return out.join('\n');
}

const hiddenNote = (t) => { const h = hiddenChars(t); return h.count ? `<p class="warn">This text has ${h.count} ${h.count === 1 ? 'character' : 'characters'} that do not show, on line ${h.lines.join(', ')}. Read it with care.</p>` : ''; };
const firstLine = (t) => (String(t || '').split('\n').map((l) => l.replace(/^#+\s*|^\s*[-*]\s+/, '').trim()).find((l) => l) || '').slice(0, 160);
// Status: the lead's next step and due date (ux gen 1, 15:19 UTC, until R38 lands), then the record's state or its text.
const STATE_WORDS = { new: 'new', captured: 'captured', met: 'met', drafted: 'drafted', approved: 'approved', sent: 'sent', replied: 'replied', agreed: 'agreed', 'on-hold': 'on hold', 'handed-over': 'handed over' };
function statusLine(d) {
  const lead = d.links.lead, next = lead?.next_step ? `Next: ${esc(lead.next_step)}${lead.next_step_due ? `, due ${esc(dayLong(lead.next_step_due))}` : ''}.` : '';
  const st = d.status_state ? `Status: ${esc(STATE_WORDS[d.status_state])}.` : d.status ? `Status: ${esc(d.status)}.` : '';
  return next || st ? `<p class="status-line">${[next, st].filter(Boolean).join(' ')}</p>` : '';
}
// R39-0b, block 4 "Added since" (ux section 7; P3 words): additions, findings and asks together, newest first, read only.
// No signature is checked yet, so never "You added" and never a known researcher (crm.security A6, B3).
const when = (iso) => (iso ? `${dayLong(iso)} ${hhmm(iso)}` : 'time not given');
function sourcesHtml(list) {
  const ok = list.map((x) => ({ c: checkLink(x.url), t: x.title })).filter((x) => !x.c.error);
  return ok.length ? `<ul class="small">${ok.map((x) => `<li><a href="${esc(x.c.url)}" rel="noopener noreferrer" target="_blank">${esc(x.t || x.c.host)}</a> <span class="muted">(${esc(x.c.host)})</span></li>`).join('')}</ul>` : '';
}
function sinceBlock(d) {
  const { items, bad } = d.since;
  if (!items.length && !bad.length) return '';
  const one = (i) => i.kind === 'addition'
    ? `<li class="added"><p><strong>Added by ${esc(i.by)}, ${esc(when(i.at))}</strong> <span class="small muted">(${i.signer ? `signed by ${esc(i.signer)}` : 'not signed'})</span></p>${hiddenNote(i.text)}<div class="debrief-text">${renderText(i.text)}</div></li>`
    : i.kind === 'finding'
    ? `<li class="finding"><p><strong>Research by ${esc(i.by)}, ${esc(when(i.at))}</strong> <span class="small warn">Not from a known researcher</span></p>${i.field ? `<p class="small muted">${esc(i.field)}${i.confidence ? `, ${esc(i.confidence)}` : ''}</p>` : ''}${hiddenNote(i.claim)}<p>${esc(i.claim)}</p>${sourcesHtml(i.sources)}</li>`
    : `<li class="ask"><p><strong>Asked ${esc(when(i.at))}${i.by ? ` by ${esc(i.by)}` : ''}</strong>: ${esc(i.what)}</p><p class="small muted">${i.state === 'answered' ? 'Answered: see the research here.' : i.state === 'taken' ? 'The researcher has taken it.' : 'Waiting for the researcher.'}</p></li>`;
  return `<section aria-labelledby="since-h"><h2 id="since-h">Added since</h2>${items.length ? `<ul class="since">${items.map(one).join('')}</ul>` : ''}
  ${bad.length ? `<p class="small warn">Could not use ${bad.length} ${bad.length === 1 ? 'file' : 'files'} here:</p><ul class="small">${bad.map((b) => `<li><code>${esc(b.path)}</code>: ${esc(b.why)}</li>`).join('')}</ul>` : ''}</section>`;
}
const pagePath = (d) => `#/debrief/${enc(d.date)}/person/${enc(d.slug)}`;
const orgOf = (d) => d.links.org?.name || d.org_text;

// #/debriefs: the days that hold debriefs.
export function debriefDaysPage(v) {
  const ds = debriefDays(v);
  if (!ds.length) return `<h1>Debriefs</h1><p class="muted">No debriefs in this vault yet. An event agent's day folders (days/&lt;date&gt;/people/&lt;slug&gt;/notes.md) show here.</p>`;
  return `<h1>Debriefs</h1>
  <ul class="debrief-days">${ds.map((x) => { const n = debriefsOn(v, x).length; return `<li><a href="#/debriefs/${enc(x)}">${esc(dayName(v, x))} (${esc(day(x))})</a>: ${n} ${n === 1 ? 'debrief' : 'debriefs'}</li>`; }).join('')}</ul>`;
}

// #/debriefs/<date>: "Debriefs, day 2 (N)", one row per memo, newest memo first.
export function debriefListPage(v, date) {
  const rows = debriefsOn(v, date);
  const title = `Debriefs, ${esc(dayName(v, date))} (${rows.length})`;
  if (!rows.length) return `<h1>${title}</h1><p class="muted">No people mapped for this day yet.</p><p><a href="#/debriefs">All days</a></p>`;
  const row = (d) => `<li class="debrief-row"><a href="${pagePath(d)}"><strong>${esc(d.name)}</strong>${orgOf(d) ? `, ${esc(orgOf(d))}` : ''}</a> <span class="small muted">Person</span>
    <p class="small">${d.error ? esc('This file could not be read.') : d.textError ? esc(d.textError) : d.text === null ? 'Your memo is here; the debrief is not written yet.' : esc(firstLine(d.text))}</p></li>`;
  return `<h1>${title}</h1><ul class="debrief-list">${rows.map(row).join('')}</ul><p><a href="#/debriefs">All days</a></p>`;
}

// #/debrief/<date>/person/<slug>: page MD blocks 1 to 3 and 6 (ux section 7), read only.
export function debriefPage(v, date, slug) {
  const d = debrief(v, date, slug);
  if (!d) return `<h1>Not found</h1><p>There is no debrief at this address.</p><p><a href="#/debriefs">All debriefs</a></p>`;
  const org = orgOf(d), when = d.at ? `, ${hhmm(d.at)}` : '';
  const recPath = `days/${d.date}/people/${d.slug}/record.json`, notesPath = `days/${d.date}/people/${d.slug}/notes.md`;
  const also = otherDays(v, d);
  const head = `<h1>Debrief: ${esc(d.name)}${org ? `, ${esc(org)}` : ''}</h1>
  ${d.hold.length ? `<p class="warn"><strong>Not to be published yet</strong></p>${d.hold.map((h) => `<p class="small">${esc(h)}</p>`).join('')}` : ''}
  <p class="lead">${d.role ? `${esc(d.role)}. ` : ''}From your memo, ${esc(dayName(v, d.date))}${esc(when)}. <span class="small muted">Person</span></p>
  ${also.length ? `<p class="small">Also met on ${also.map((x) => `<a href="#/debrief/${enc(x)}/person/${enc(d.slug)}">${esc(dayShort(v, x))}</a>`).join(', ')}.</p>` : ''}
  ${statusLine(d)}
  ${d.error ? `<p class="warn">This file could not be read: <span class="small"><code>${esc(recPath)}</code></span>.</p>` : ''}`;
  const sp = d.text === null ? { debrief: '', questions: '' } : splitQuestions(d.text);
  const body = d.textError ? (d.textError.startsWith('It is too long') ? `<p class="warn">This debrief is too long to show here. Open the file: <span class="small"><code>${esc(notesPath)}</code></span>.</p>` : `<p class="warn">This file could not be read: <span class="small"><code>${esc(notesPath)}</code></span>.</p>`)
    : d.text === null ? `<p class="muted">Your memo is here; the debrief is not written yet.</p>`
    : `${hiddenNote(d.text)}<div class="debrief-text">${renderText(sp.debrief)}</div>${d.by ? `<p class="small muted">Written by ${esc(d.by)} from your memo${d.at ? ` at ${esc(hhmm(d.at))} on ${esc(dayLong(d.at))}` : ''}.</p>` : ''}`;
  const questions = sp.questions ? `<section aria-labelledby="oq-h"><h2 id="oq-h">Open questions for you</h2><div class="debrief-text">${renderText(sp.questions)}</div></section>` : '';
  const lines = d.memo?.lines.length ? `, line${d.memo.lines.length > 1 ? 's' : ''} ${d.memo.lines.join(' to ')}` : '';
  const memo = d.memo ? `<details class="memo"><summary>Your memo</summary><p class="small">Your memo is not shown here yet. It is in <code>${esc(d.memo.file)}</code>${esc(lines)}.</p></details>` : `<p class="small muted">No memo linked to this debrief.</p>`;
  const other = d.other.length ? `<section aria-labelledby="of-h"><h2 id="of-h">Other files</h2><ul class="small">${d.other.map((f) => `<li><code>${esc(f.name)}</code> <span class="muted">(${esc(f.kind)})</span></li>`).join('')}</ul></section>` : '';
  const link = (label, x) => `<li>${label}: ${x || '<span class="muted">Not linked yet</span>'}</li>`;
  const links = `<section aria-labelledby="links-h"><h2 id="links-h">Links</h2><ul>
    ${link('Contact', d.links.person ? `<a href="#/people">${esc(d.links.person.name)}</a>` : '')}
    ${link('Company', d.links.org ? `<a href="#/company/${enc(d.links.org.id)}">${esc(d.links.org.name)}</a>` : '')}
    ${link('Lead', d.links.lead ? `stage ${esc(d.links.lead.stage)}` : '')}
    ${link('Day', `<a href="#/debriefs/${enc(d.date)}">${esc(dayName(v, d.date))}</a>`)}
  </ul></section>`;
  return `${head}<section aria-labelledby="debrief-h"><h2 id="debrief-h">The debrief</h2>${body}</section>${questions}${memo}${sinceBlock(d)}${links}${other}
  <p class="small muted">Read only. Nothing on this page changes the vault.</p>`;
}
export { allDebriefs };
