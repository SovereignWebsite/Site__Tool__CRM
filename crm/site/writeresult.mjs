// Whether a write went through, said plainly where the person pressed (Dinis Cruz, about 02:07 UTC 8 Dec 2026, relayed
// verbatim by cl-2.crm.conductor: "I'm actually confused if this has gone or not"). Wording from cl-2.crm.ux: "Saved to
// the vault at HH:MM" / "Not saved: <why>. Nothing was written.", kept until the next action. The pure parts: comparing
// what was meant with what the vault reads back, and the line. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.

// A path the read-back could not read (crm.workflow's review of PR #4, 15 Dec 2026): unknown, never "not there", so a failed
// read can never pass as a removal. vault.js readBack gives it; a path missing from the read-back counts the same.
export const UNREAD = Symbol.for('crm.unread');
const gotOf = (back, path) => (back && Object.prototype.hasOwnProperty.call(back, path) ? back[path] : UNREAD);

// files: [{ path, text }] as written (text null: removed); back: { path: text | null | UNREAD } as read from the vault after
// the write (null: not there). { confirmed, unknown, differs }: paths that read back as written, that could not be read,
// and that read back as something else.
export function sortBack(files, back) {
  const out = { confirmed: [], unknown: [], differs: [] };
  for (const f of files || []) {
    const got = gotOf(back, f.path);
    if (got === UNREAD || got === undefined) out.unknown.push(f.path);
    else if (f.text == null ? got == null : got === f.text) out.confirmed.push(f.path);
    else out.differs.push(f.path);
  }
  return out;
}
// The paths not confirmed (unknown or different), as before.
export function mismatches(files, back) { const s = sortBack(files, back); return (files || []).map((f) => f.path).filter((p) => !s.confirmed.includes(p)); }

const hhmm = (at) => String(at instanceof Date ? at.toISOString() : at || '').slice(11, 16);
const why = (e) => String(e?.message || e || 'unknown reason').replace(/[.\s]+$/, '');

// { ok, at, error, wrong }: ok after the write and its read-back; wrong: paths that did not read back as written.
export function writeResult({ ok, at, error = null, wrong = [], unknown = [] } = {}) {
  if (!ok) return { ok: false, text: `Not saved: ${why(error)}. Nothing was written.` };
  if (unknown.length) return { ok: false, text: `Written at ${hhmm(at)} UTC, but ${unknown.length === 1 ? 'one file' : `${unknown.length} files`} could not be read back to confirm (${unknown.join(', ')}): ${unknown.length === 1 ? 'it is' : 'they are'} marked unconfirmed. Check again.` };
  if (wrong.length) return { ok: false, text: `Saved at ${hhmm(at)} UTC, but ${wrong.length === 1 ? 'one file' : `${wrong.length} files`} did not read back as written (${wrong.join(', ')}). Open the page again to see what the vault holds.` };
  return { ok: true, text: `Saved to the vault at ${hhmm(at)} UTC.` };
}

// The line, escaped; role=status so a screen reader hears it.
export function resultHtml(r, esc) {
  if (!r?.text) return '';
  return `<p id="write-result" class="${r.ok ? 'ok' : 'warn'}" role="status">${esc(r.text)}</p>`;
}
