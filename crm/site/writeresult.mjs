// Whether a write went through, said plainly where the person pressed (Dinis Cruz, about 02:07 UTC 8 Dec 2026, relayed
// verbatim by cl-2.crm.conductor: "I'm actually confused if this has gone or not"). Wording from cl-2.crm.ux: "Saved to
// the vault at HH:MM" / "Not saved: <why>. Nothing was written.", kept until the next action. The pure parts: comparing
// what was meant with what the vault reads back, and the line. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.

// files: [{ path, text }] as written (text null: removed); back: { path: text | null } as read from the vault after the
// write (null: not there). Returns the paths that do not match.
export function mismatches(files, back) {
  return (files || []).filter((f) => {
    const got = Object.prototype.hasOwnProperty.call(back || {}, f.path) ? back[f.path] : undefined;
    return f.text == null ? got != null : got !== f.text;
  }).map((f) => f.path);
}

const hhmm = (at) => String(at instanceof Date ? at.toISOString() : at || '').slice(11, 16);
const why = (e) => String(e?.message || e || 'unknown reason').replace(/[.\s]+$/, '');

// { ok, at, error, wrong }: ok after the write and its read-back; wrong: paths that did not read back as written.
export function writeResult({ ok, at, error = null, wrong = [] } = {}) {
  if (!ok) return { ok: false, text: `Not saved: ${why(error)}. Nothing was written.` };
  if (wrong.length) return { ok: false, text: `Saved at ${hhmm(at)} UTC, but ${wrong.length === 1 ? 'one file' : `${wrong.length} files`} did not read back as written (${wrong.join(', ')}). Open the page again to see what the vault holds.` };
  return { ok: true, text: `Saved to the vault at ${hhmm(at)} UTC.` };
}

// The line, escaped; role=status so a screen reader hears it.
export function resultHtml(r, esc) {
  if (!r?.text) return '';
  return `<p id="write-result" class="${r.ok ? 'ok' : 'warn'}" role="status">${esc(r.text)}</p>`;
}
