// Experiments (R13, Dinis Cruz's brain dump, 8 Dec 2026, Site__Agent__CRM 763af0a: POCs and MVPs as feature toggles,
// "2 or 3 views of this", good ones promoted to the main UI; flows by cl-2.crm.ux gen 3, Site__Agent__UX 90fbc8e,
// 2b94153, 6d911f9). One list, experiments.json, read by this module, Admin's /admin/experiments/ and the tests. A
// switch is kept in this browser only, as localStorage crm.flag.<id> (the pattern the page already used), and never
// writes to a vault. Pure: the storage is passed in. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.

export const SCHEMA = 'crm.experiments/1';
export const flagKey = (id) => `crm.flag.${id}`;
const ID = /^[a-z0-9][a-z0-9-]{1,40}$/;

// The reasons a list does not check out ([] when it does).
export function checkList(list) {
  const errs = [];
  if (list?.schema !== SCHEMA) errs.push(`schema must be ${SCHEMA}`);
  const seen = new Set();
  for (const [i, x] of (list?.experiments || []).entries()) {
    const at = `experiment ${i + 1} (${x?.id || 'no id'})`;
    if (!ID.test(x?.id || '')) errs.push(`${at}: id must be lower case letters, digits and hyphens`);
    if (seen.has(x?.id)) errs.push(`${at}: id used twice`); seen.add(x?.id);
    for (const k of ['title', 'line', 'owner', 'since']) if (!String(x?.[k] || '').trim()) errs.push(`${at}: ${k} is missing`);
    if (!['off', 'promoted'].includes(x?.state)) errs.push(`${at}: state must be off or promoted`);
    if (!['repo', 'vault'].includes(x?.source)) errs.push(`${at}: source must be repo or vault`);
    const v = x?.variants || [];
    if (v.length < 1 || v.length > 3) errs.push(`${at}: one to three variants`);
    if (v.some((y) => !String(y?.id || '').trim() || !String(y?.title || '').trim())) errs.push(`${at}: every variant needs an id and a title`);
    if (v.some((y) => y?.id === '0')) errs.push(`${at}: variant id 0 means off`);
    if (!Array.isArray(x?.fields) || x.fields.some((f) => typeof f !== 'string')) errs.push(`${at}: fields must list the data fields it may see ([] for none)`);
    if (x?.source === 'vault' && (!/^[0-9a-f]{64}$/.test(x?.sha256 || '') || !String(x?.signer || '').trim())) errs.push(`${at}: vault code needs its sha256 and signer`);
  }
  return errs;
}

// Which variant is on in this browser, or null when off. A value that names no variant counts as off.
export function stateOf(x, storage) {
  let raw = null; try { raw = storage?.getItem(flagKey(x.id)); } catch {}
  if (raw == null || raw === '' || raw === '0') return null;
  return (x.variants || []).some((v) => v.id === raw) ? raw : null;
}
export const isOn = (x, storage) => stateOf(x, storage) !== null;

// Switch a variant on (variantId) or the experiment off (null). Throws on a variant the list does not name.
export function setState(x, storage, variantId) {
  if (variantId == null) { storage.removeItem(flagKey(x.id)); return null; }
  if (!(x.variants || []).some((v) => v.id === variantId)) throw new Error(`${x.id} has no variant ${variantId}`);
  storage.setItem(flagKey(x.id), variantId); return variantId;
}

// The words for a row's state: "Off", "On for you: <variant>", "Promoted".
export function stateWords(x, storage) {
  if (x.state === 'promoted') return 'Promoted';
  const on = stateOf(x, storage); if (on === null) return 'Off';
  const v = x.variants.find((y) => y.id === on);
  return x.variants.length > 1 ? `On for you: ${v.title}` : 'On for you';
}

// The small tag shown where an experiment appears (E2). Vault code says it runs apart (Security F-B1).
export function tagHtml(x, esc) {
  const apart = x.source === 'vault' ? ', runs apart from your vault keys, sees only what this page gives it' : '';
  return `<span class="exp-tag" data-exp="${esc(x.id)}">Experiment${esc(apart)} <a href="/admin/experiments/#exp-${esc(x.id)}">${esc(x.title)}</a></span>`;
}

// The Feedback text for "Ask to promote" (E4).
export const promoteText = (x, variantTitle) => `Please promote the experiment "${x.title}" (${x.id}${variantTitle ? `, ${variantTitle}` : ''}) into the main UI.`;
