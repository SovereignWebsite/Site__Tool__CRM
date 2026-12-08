// No silent overwrite (R17 S4, cl-2.crm.ux gen 3, Site__Agent__UX 90fbc8e section 8: "a write that would replace a newer
// version says so and keeps both; the UI shows 'changed by <agent> since you opened it'"). Dinis writes from the page
// and the note-taking agent writes the same vault, so before a write the page reads the vault's newest state of the
// files it is about to write and compares them with what it showed. Pure: the texts are passed in.
// By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.

const norm = (t) => (t == null ? null : String(t).replace(/\r\n/g, '\n').trimEnd());

// Who and when, from the record itself, if it says (by, updated_by, author; updated_at, at, logged_at, created_at).
export function whoWhen(text) {
  let r = null; try { r = JSON.parse(text); } catch { return { by: '', at: '' }; }
  if (!r || typeof r !== 'object') return { by: '', at: '' };
  const pick = (ks) => ks.map((k) => r[k]).find((x) => typeof x === 'string' && x.trim()) || '';
  return { by: pick(['updated_by', 'by', 'author']), at: pick(['updated_at', 'at', 'logged_at', 'created_at']) };
}

// The files about to be written whose vault text is no longer what the page showed: [{ path, by, at, gone, added }].
export function staleFiles({ shown = {}, now = {}, paths = [] }) {
  const out = [];
  for (const path of paths) {
    if (!(path in now)) continue; // not read: nothing to say
    const a = norm(shown[path]), b = norm(now[path]);
    if (a === b) continue;
    out.push({ path, ...whoWhen(now[path]), gone: b === null, added: a === null });
  }
  return out;
}

const hhmm = (iso) => (/T(\d\d:\d\d)/.exec(iso || '') || [])[1] || '';
// The line the page shows. Nothing was written; the page now shows their version.
export function staleText(list) {
  if (!list.length) return '';
  const one = (s) => {
    const what = s.gone ? 'was removed' : s.added ? 'was added' : 'was changed';
    const who = s.by ? ` by ${s.by}` : '', when = hhmm(s.at) ? ` at ${hhmm(s.at)} UTC` : '';
    return `${s.path} ${what}${who}${when}`;
  };
  return `Not saved: ${list.map(one).join('; ')}, since you opened the vault. Nothing of yours was written, so neither version is lost. The page now shows the newer one: look, then make your change again.`;
}
