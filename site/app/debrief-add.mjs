// R39-0c, "Add a detail" on a person's debrief page (cl-8.crm.ux gen 1, section 7 block 5), under cl-8.crm.security's
// rules A1 to A6 and C1 to C6 (Site__Agent__Security a05c486, reviews/2026-12-10__r39-0-debrief-write-paths.md).
// - One new file, created only: days/<date>/people/<slug>/added/<stem>.json (bh.addition/1). The date and slug come from
//   the reader's own debrief list (A1), never from the address or page text; the stem is made here from the clock and a
//   random suffix (C2), lower case [a-z0-9-] only.
// - The record is signed by this browser's key over keys.js canonicalBytes, as every signed record here (C1; me.js
//   signRecord, a passkey step each time, C5); the signed body carries schema, id, debrief, by, at, text and signer
//   (C2, C3, C6). The text signed is exactly the text shown whole in the confirm step (A3, C5).
// - Reading: "You added" only when the signer is this browser's key AND the signature checks with this browser's own
//   public key; any other signer is checked only against a key this browser already trusts (TRUSTED, or a crm.key/1
//   record it verified, me.js knownSigner); never against a key carried in the record (C4, A6).
// - The text is held only in this tab's memory (A5): nothing here touches browser storage, the console or the network.
// R39-0d, "Ask the researcher" (block 5's second half), under B1 to B6 and D1 to D5 (Security 97a2661): the same way, one
// new file days/<date>/people/<slug>/research/asks/<stem>.json (bh.research-ask/1), what capped at 1 KB, signed. The ask is
// material for the researcher, never instruction (B2); the page sends it nowhere. No cancel (B6).
// By cl-8.crm.llm-dev@dinis gen 2, 10 Dec 2026. Apache-2.0.
import { debrief, hiddenChars, ADDITION_MAX, ASK_MAX } from './debriefs.mjs';

const DAY = /^\d{4}-\d{2}-\d{2}$/, SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/, FP = /^sha256:[0-9a-f]{16,64}$/;
export const STEM = /^\d{8}t\d{6}z-[0-9a-f]{8}$/; // e.g. 20261211t091200z-1a2b3c4d
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const bytes = (t) => new TextEncoder().encode(String(t)).length;
// ux gen 2 A1 (16:02 UTC): the box counts characters, 16,000 at most; the 16 KB byte cap (A3) still holds underneath.
export const ADD_CHARS = 16000;
const over = (n) => `Too long by ${n.toLocaleString('en-GB')} ${n === 1 ? 'character' : 'characters'}. Shorten it to add.`;
export const chars = (t) => [...String(t || '')].length;
export function countLine(t) { const n = chars(t); return n > ADD_CHARS ? over(n - ADD_CHARS) : !String(t || '').trim() ? 'Write something to add.' : `${n.toLocaleString('en-GB')} of 16,000 characters`; }
// ux gen 2 Q1, Q3 (16:08 UTC): the ask box counts characters, 1,000 at most; the 1 KB byte cap (B1) still holds.
export const ASK_CHARS = 1000;
const overAsk = (n) => `Too long by ${n.toLocaleString('en-GB')} ${n === 1 ? 'character' : 'characters'}. Shorten it to ask.`;
export function askCountLine(t) { const n = chars(t); return n > ASK_CHARS ? overAsk(n - ASK_CHARS) : !String(t || '').trim() ? 'Write a question to ask.' : `${n.toLocaleString('en-GB')} of 1,000 characters`; }
export const canAsk = (t) => !!String(t || '').trim() && chars(t) <= ASK_CHARS;
export const askWords = () => ({ go: 'Ask it', back: 'Go back and edit',
  fail: (t) => String(t).replace(/^Not saved: (.*)\. Nothing was written\.$/, 'Could not send this question: $1. Nothing was written; your question is still in the box.') });
export const canAdd = (t) => !!String(t || '').trim() && chars(t) <= ADD_CHARS;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The file stem: the UTC time (to the second) and 8 hex characters from the browser's random source.
export function addStem(now = new Date(), rand = () => crypto.getRandomValues(new Uint8Array(4))) {
  const t = now.toISOString().replace(/\.\d+Z$/, 'Z').replace(/[-:]/g, '').toLowerCase();
  return `${t}-${Array.from(rand(), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}
// The unsigned record and its path, or an Error with plain words. at: the page's clock (C3), never typed.
function checked(v, { date, slug, at, stem, signer }) {
  const d = DAY.test(String(date || '')) && SLUG.test(String(slug || '')) ? debrief(v, date, slug, 'person') : null;
  if (!d) throw new Error('There is no debrief here to add to.');
  if (!STEM.test(String(stem || ''))) throw new Error('The file name was not made by this page.');
  if (!ISO.test(String(at || ''))) throw new Error('The time was not taken from this page\'s clock.');
  if (!FP.test(String(signer || ''))) throw new Error('Log in first, on the You page: it is signed by this browser\'s key.');
  return `days/${date}/people/${slug}`;
}
// R39-0d: the unsigned ask and its path (B1: schema, id, debrief, what, created, by, signer; nothing else).
export function askFile(v, { date, slug, what, by, at, stem, signer }) {
  const ref = checked(v, { date, slug, at, stem, signer });
  const t = typeof what === 'string' ? what.replace(/\r\n?/g, '\n') : '';
  if (!t.trim()) throw new Error('Write the question first.');
  if (t.includes('\u0000')) throw new Error('It has a NUL character, which cannot be kept.'); // qa Q40
  if (chars(t) > ASK_CHARS) throw new Error(overAsk(chars(t) - ASK_CHARS));
  if (bytes(t) > ASK_MAX) throw new Error('This question is over 1 KB. Make it shorter.');
  const path = `${ref}/research/asks/${stem}.json`;
  if ((v.day_files || {})[path] !== undefined) throw new Error('A question with this name is already here. Nothing was changed.');
  return { path, record: { schema: 'bh.research-ask/1', id: stem, debrief: ref, what: t, created: at, by: String(by || '').slice(0, 100) || 'someone not named', signer } };
}
export function askConfirmHtml(record) {
  const h = hiddenChars(record.what);
  return `<p>This question goes to the researcher, as you wrote it:</p><pre class="add-text" tabindex="0">${esc(record.what)}</pre>
  ${h.count ? `<p class="warn small">It has ${h.count} ${h.count === 1 ? 'character that does' : 'characters that do'} not show (line${h.lines.length > 1 ? 's' : ''} ${h.lines.join(', ')}). Check it before you ask.</p>` : ''}
  <p class="small muted">Signed by this browser's key ${esc(record.signer)} at ${esc(record.created.slice(11, 16))} UTC on ${esc(record.created.slice(0, 10))}. It is a new file in the vault; the researcher reads it there. It cannot be taken back from this page.</p>`;
}
export function askForm(d, keep = '') {
  return `<section aria-labelledby="ask-h" class="add-detail"><h2 id="ask-h">Ask the researcher</h2>
  <form id="ask-research" data-date="${esc(d.date)}" data-slug="${esc(d.slug)}"><label for="ask-what">What should the researcher find out?</label>
  <textarea id="ask-what" rows="3" spellcheck="true" aria-describedby="ask-count ask-hint">${esc(keep)}</textarea>
  <p id="ask-count" class="small muted" aria-live="polite">${esc(askCountLine(keep))}</p>
  <p id="ask-hint" class="small muted">It is signed by this browser's key and kept in the vault for the researcher. The researcher may search the public web for it, so leave out anything that should not be searched. Answers show here, marked to check.</p>
  <p><button type="submit"${canAsk(keep) ? '' : ' disabled'}>Ask the researcher</button></p><p id="ask-error" class="warn" role="alert"></p></form></section>`;
}
export function askFormFor(v, date, slug, keep = '') {
  const d = DAY.test(String(date || '')) && SLUG.test(String(slug || '')) ? debrief(v, date, slug, 'person') : null;
  return d ? askForm(d, keep) : '';
}
export function additionFile(v, { date, slug, text, by, at, stem, signer }) {
  const d = DAY.test(String(date || '')) && SLUG.test(String(slug || '')) ? debrief(v, date, slug, 'person') : null;
  if (!d) throw new Error('There is no debrief here to add to.');
  if (!STEM.test(String(stem || ''))) throw new Error('The file name was not made by this page.');
  if (!ISO.test(String(at || ''))) throw new Error('The time was not taken from this page\'s clock.');
  if (!FP.test(String(signer || ''))) throw new Error('Log in first, on the You page: a detail is signed by this browser\'s key.');
  const t = typeof text === 'string' ? text.replace(/\r\n?/g, '\n') : '';
  if (!t.trim()) throw new Error('Write the detail first.');
  if (t.includes('\u0000')) throw new Error('It has a NUL character, which cannot be kept.'); // qa Q40
  if (chars(t) > ADD_CHARS) throw new Error(over(chars(t) - ADD_CHARS));
  if (bytes(t) > ADDITION_MAX) throw new Error('This detail is over 16 KB. Make it shorter.');
  const ref = `days/${date}/people/${slug}`, path = `${ref}/added/${stem}.json`;
  if ((v.day_files || {})[path] !== undefined) throw new Error('A detail with this name is already here. Nothing was changed.');
  const record = { schema: 'bh.addition/1', id: stem, debrief: ref, by: String(by || '').slice(0, 100) || 'someone not named', at, text: t, signer };
  return { path, record };
}
// The file's text once signed (sig added by me.js signRecord).
export const additionText = (signed) => JSON.stringify(signed, null, 2) + '\n';
// What the confirm step shows above the file: the text whole, hidden characters said, who signs and when (A3).
export function confirmHtml(record) {
  const h = hiddenChars(record.text);
  return `<p>This is added as you wrote it:</p><pre class="add-text" tabindex="0">${esc(record.text)}</pre>
  ${h.count ? `<p class="warn small">It has ${h.count} ${h.count === 1 ? 'character that does' : 'characters that do'} not show (line${h.lines.length > 1 ? 's' : ''} ${h.lines.join(', ')}). Check it before you add it.</p>` : ''}
  <p class="small muted">It is a new file, signed by this browser's key ${esc(record.signer)}; nothing in the debrief changes, and it cannot be changed or removed afterwards.</p>`;
}
// ux A4 to A6: the confirm step's buttons, the line after saving, and a failed save in its words.
export const addWords = (record) => ({ go: 'Add it', back: 'Go back and edit',
  done: `Added at ${record.at.slice(11, 16)} UTC on ${record.at.slice(0, 10)}, signed by this browser's key ${record.signer}.`,
  fail: (t) => String(t).replace(/^Not saved: (.*)\. Nothing was written\.$/, 'Could not add this detail: $1. Nothing was written; what you wrote is still in the box.') });
// The "Add a detail" block (only where the vault can be changed: app.js decides). keep: text kept in memory after a
// cancel or a failed save, put back in the box.
export function addForm(d, keep = '') {
  return `<section aria-labelledby="add-h" class="add-detail"><h2 id="add-h">Add a detail</h2>
  <form id="add-detail" data-date="${esc(d.date)}" data-slug="${esc(d.slug)}"><label for="add-text">What to add to this debrief</label>
  <textarea id="add-text" rows="4" spellcheck="true" aria-describedby="add-count add-hint">${esc(keep)}</textarea>
  <p id="add-count" class="small muted" aria-live="polite">${esc(countLine(keep))}</p>
  <p id="add-hint" class="small muted">It is signed by this browser's key and kept as its own file next to the debrief. It cannot be changed or removed afterwards.</p>
  <p><button type="submit"${canAdd(keep) ? '' : ' disabled'}>Add this detail</button></p><p id="add-error" class="warn" role="alert"></p></form></section>`;
}
// One addition's signature, in words. rec: the record as read; mine: { fp, sign } of this browser or null;
// keyFor(fp): a trusted { sign, label } or null; verify(rec, signPem): keys.js verifyStatement.
// state: 'mine' | 'checked' | 'unchecked' | 'bad' | 'unsigned'.
export async function additionState(rec, { stem, ref, mine = null, keyFor = async () => null, verify }) {
  if (!rec || rec.sig === undefined) return { state: 'unsigned' };
  if (typeof rec.sig !== 'string' || rec.debrief !== ref || rec.id !== stem || !FP.test(String(rec.signer || ''))) return { state: 'bad' };
  const check = async (pem) => { try { return !!(await verify(rec, pem)); } catch { return false; } };
  if (mine && rec.signer === mine.fp) return (await check(mine.sign)) ? { state: 'mine' } : { state: 'bad' };
  const k = await keyFor(rec.signer).catch(() => null);
  if (!k?.sign) return { state: 'unchecked', fp: rec.signer };
  return (await check(k.sign)) ? { state: 'checked', fp: rec.signer, label: String(k.label || '').slice(0, 80) } : { state: 'bad' };
}
// The heading and the line under it. Only "mine" and "checked" name who: "mine" from this browser's key, "checked" from
// the trusted key's label, never the record's own by (crm.security R39-0c-2, R39-0d2-1); every other state says the record
// claims it. When checked and the record's by is not the label, the line ends "The file says it was added by <by>." (asked, for asks; ux gen 2) For asks the head is
// whole, with when in it; for additions the caller adds ", <when>".
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
export function stateWords(s, by = '', kind = 'addition', when = '') {
  if (kind === 'ask') {
    const w = stateWords(s, by), who = s.label || 'a key you trust';
    const head = s.state === 'mine' ? `You asked this, ${when}` : s.state === 'checked' ? `Asked ${when} by ${who}` : `Asked ${when}; says it was asked by ${by}`;
    return { head, line: w.line.replace('who added this', 'who asked this').replace('The file says it was added by', 'The file says it was asked by') };
  }
  const who = s.label || 'a key you trust', says = by && !sameName(by, s.label) ? ` The file says it was added by ${by}.` : '';
  switch (s.state) {
    case 'mine': return { head: 'You added this', line: 'Signed by this browser\'s key; the signature checks.' };
    case 'checked': return { head: `Added by ${who}`, line: `Signed by ${who} (${s.fp}); the signature checks.${says}` };
    case 'unchecked': return { head: `Says it was added by ${by}`, line: `Says it was signed by ${s.fp}; not checked: this browser does not know that key.` };
    case 'bad': return { head: `Says it was added by ${by}`, line: 'The signature does not check: who added this is not known, and it may have been changed.' };
    default: return { head: `Says it was added by ${by}`, line: 'Not signed: who added this is not checked.' };
  }
}
// The block for one person's debrief, or '' when there is none at this address.
export function formFor(v, date, slug, keep = '') {
  const d = DAY.test(String(date || '')) && SLUG.test(String(slug || '')) ? debrief(v, date, slug, 'person') : null;
  return d ? addForm(d, keep) : '';
}
// The addition and ask files a page shows (data-addcheck), each with its record, stem and debrief ref, from the vault as read.
export function shownAdditions(v, paths) {
  const out = [];
  for (const path of paths) {
    const m = /^(days\/\d{4}-\d{2}-\d{2}\/people\/[a-z0-9][a-z0-9-]{0,63})\/(?:added|research\/asks)\/([^/]+)\.json$/.exec(String(path || ''));
    let rec = null; try { rec = m ? JSON.parse((v.day_files || {})[path]) : null; } catch { rec = null; }
    if (m && rec && typeof rec === 'object') out.push({ path, rec, ref: m[1], stem: m[2] });
  }
  return out;
}
