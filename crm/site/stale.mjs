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
    out.push({ path, ...whoWhen(now[path]), gone: b === null, added: a === null, text: now[path] ?? null });
  }
  return out;
}

const hhmm = (iso) => (/T(\d\d:\d\d)/.exec(iso || '') || [])[1] || '';
const rec = (t) => { try { const r = JSON.parse(t); return r && typeof r === 'object' ? r : {}; } catch { return {}; } };

// The plain name of what a path holds, in cl-2.crm.ux gen 3's words (21:48 UTC 8 Dec): a person "<name>'s record", a
// company (or its lead) "<company>'s record", a decision 'the decision "<title>"', a logged action "<company>'s log",
// anything else "a file in the vault (<path>)". names: { person(id), org(id) } from the open vault; text: either
// version of the file, for the decision's title or the action's company.
export function thingName(path, text, names = {}) {
  const r = rec(text), nm = (f, id) => (typeof f === 'function' && f(id)) || id;
  let m;
  if ((m = /^people\/([^/]+?)(?:\/person)?\.json$/.exec(path))) return `${r.name || nm(names.person, m[1])}'s record`;
  if ((m = /^orgs\/([^/]+?)(?:\/org)?\.json$/.exec(path))) return `${r.name || nm(names.org, m[1])}'s record`;
  if ((m = /^crm\/leads\/([^/]+)\.json$/.exec(path))) return `${nm(names.org, m[1])}'s record`;
  if (/^(?:crm|board)\/decisions\/[^/]+\.json$/.test(path) && (r.title || r.question)) return `the decision "${r.title || r.question}"`;
  if (/^crm\/actions\/[^/]+\.json$/.test(path) && r.org) return `${nm(names.org, r.org)}'s log`;
  return `a file in the vault (${path})`;
}

// Return only the draft whose own file changed. A task changing alongside a call is not a call conflict.
export function staleCallEdit(files, stale) {
  return files.find(({ path, record }) =>
    record?.schema === 'crm.comment/1' && record.kind === 'call' &&
    record.history?.at(-1)?.change === 'edit' && stale.some((s) => s.path === path))?.record;
}

// The line the page shows (cl-2.crm.ux gen 3's words, 21:48 UTC 8 Dec). Nothing was written; the page now shows their
// version and keeps his change below it.
export function staleText(list, { shown = {}, names = {}, restartCall } = {}) {
  if (!list.length) return '';
  const one = (s) => {
    const name = thingName(s.path, s.gone ? shown[s.path] : s.text, names);
    const what = s.gone ? 'was removed' : s.added ? 'was added' : 'was changed';
    const who = s.by ? ` by ${s.by}` : '', when = hhmm(s.at) ? ` at ${hhmm(s.at)} UTC` : '';
    return `${name} ${what}${who}${when}`;
  };
  const many = list.length > 1;
  if (restartCall) return 'Not saved. The call changed or was removed. Your draft is for reference only.';
  return `Not saved: ${list.map(one).join('; ')}, after you opened ${many ? 'them' : 'it'}. Nothing was written over ${many ? 'them' : 'it'}. The page now shows the newer version, and your text is kept below: check it, then save again.`;
}

// When the check before a write fails (R32): nothing is written, and the page says so; his change stays in the panel.
// ux gen 4: plain words, no brackets inside brackets; the raw message goes to the console, not the page.
export function plainReason(e) {
  const m = String(e?.message || e || '').slice(0, 160), code = /\b(401|403)\b/.exec(m)?.[1];
  if (m) globalThis.console?.warn?.('vault check failed:', m);
  if (code) return `the vault refused this key, ${code}`;
  if (!m || /failed to fetch|network|offline|timed? ?out|load failed/i.test(m)) return 'no answer from the vault';
  return m.replace(/[()]/g, '');
}
export const checkFailedText = (e) => `Not saved: the vault could not be checked for newer changes (${plainReason(e)}). Nothing was written; your change is kept here, so you can try again.`;
