// Make a vault, then share it (org-task0081; Dinis Cruz, about 16:57 UTC 1 Dec 2026: "somebody needs to create a vault and
// then share with others ... we really need to streamline this whole process"; cl-1.crm.onboarding's notes
// crm/notes/2026-12-01-create-and-share-a-vault.md; cl-1.crm.design crm-ux-037). #/create, three screens, one action each:
//   1. Name your vault: one field, "Make it". The access token is the one this browser keeps from its hand-over; no page
//      asks for it. No recovery key: the vault is kept safe by being shared.
//   2. Share it: the people whose keys this browser knows, ticked, and anyone else by their QR picture; "Share with N
//      people" seals the vault's key to each person's browser and gives one QR picture per person.
//   3. Where it lives: one line, from what is true. The same line sits beside each vault on You.
// Words: "vault" means only a shared CRM vault; the personal key-keeping vault is "Your keys". HTML and the shared-with
// list (fingerprints and names only, in this browser); app.js wires the buttons. By cl-1.crm.admin-dev@SovereignWebsite.dinis,
// 1 Dec 2026. Apache-2.0.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const SITE_ME = 'https://crm.tool.sovereignweb.site/app/#/me';
const KEY = (vid) => `crm.shared.${vid}`;

// Browser-to-browser share is on: Dinis answered org-dec00058 "Both: known, else confirm" (about 12:31 UTC 2 Dec 2026).
// me.js shareFrom() says which modes are on; localStorage crm.flag.share-from can only narrow them, for testing (for
// example 'keeper'). sealVaultFor seals only with 'known' or 'confirm'. Narrowed to the keeper: step 2 names who to ask.
export const canShare = (modes = []) => (modes || []).some((m) => m === 'known' || m === 'confirm');

// Who else holds a vault this browser made: [{ fp, label, at }], kept in this browser (not secret: fingerprints and names).
export function sharedWith(storage, vid) { try { const l = JSON.parse(storage?.getItem(KEY(vid)) || '[]'); return Array.isArray(l) ? l.filter((x) => x && /^sha256:[0-9a-f]{16}$/.test(x.fp || '')) : []; } catch { return []; } }
export function noteShared(storage, vid, people, at = new Date().toISOString()) {
  const list = sharedWith(storage, vid);
  for (const p of people) if (!list.some((x) => x.fp === p.fp)) list.push({ fp: p.fp, label: String(p.label || '').slice(0, 80), at });
  try { storage?.setItem(KEY(vid), JSON.stringify(list)); } catch {}
  return list;
}

// Where a vault lives, in one line: { tone: 'ok' | 'warn', text }. v: { id, role } from this browser's list. A vault this
// browser made ('crm') is held by whoever it was shared with; one that came to this browser is held by its sender too.
const names = (list) => (list.length === 1 ? `${list[0]}'s` : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}'s`);
export function whereItLives(v, shared = [], { inKeys = false } = {}) {
  const keys = inKeys ? ' Also in Your keys, for any browser you add.' : '';
  if (v.role === 'crm' || v.role === 'personal') {
    if (shared.length) return { tone: 'ok', text: `In this browser and ${names(shared.map((x) => x.label || 'another person'))}.${keys}` };
    return { tone: 'warn', text: `Only in this browser. Share it with someone, or it is lost if this browser is cleared.${keys}` };
  }
  return { tone: 'ok', text: `In this browser and with the person who shared it with you.${keys}` };
}
export const whereHtml = (w, vid = '') => `<p class="where where-${w.tone}">${esc(w.text)}${w.tone === 'warn' && vid ? ` <a class="button small" href="#/create?share=${esc(vid)}">Share it</a>` : ''}</p>`;

// Screen 1. hasToken: this browser keeps an access token from its hand-over.
// demo: from the demo member's You (#/create?demo=member) the form is shown, switched off, and says nothing is made
// (cl-1.crm.design, walk 12). Not for the app's own demo mode: that is also where a real person makes their first vault.
export function nameScreen({ hasToken, loggedIn, noToken, demo = false }) {
  if (demo) return `<h1>Name your vault</h1>
  <p class="small muted">Step 1 of 3. A vault is where your team keeps its companies and contacts, shared with the people you choose.</p>
  <p class="warn" id="cv-demo">In the demo nothing is made.</p>
  <form id="cv-form" class="open" autocomplete="off" aria-describedby="cv-demo"><fieldset disabled>
    <label>Its name <input id="cv-name" maxlength="60" placeholder="for example: Our leads"></label>
    <p><button type="submit" class="big you-primary" id="cv-make">Make it</button></p>
  </fieldset></form>`;
  if (!loggedIn) return `<h1>Make a vault</h1><p>First make your key on <a href="#/me">You</a>; the vault is kept locked to it.</p>`;
  // org-task0088 (Dinis Cruz, 2 Dec 2026: "I don't seem to have here the ability to create a new vault"): a browser with
  // no access token kept is asked for it here, once, instead of being turned away; it is then kept, locked to its key.
  return `<h1>Name your vault</h1>
  <p class="small muted">Step 1 of 3. A vault is where your team keeps its companies and contacts, shared with the people you choose. Only you and the people you share it with can open it; no agent has its key.</p>
  <form id="cv-form" class="open" autocomplete="off">
    <label>Its name <input id="cv-name" required maxlength="60" placeholder="for example: Web Summit follow-ups"></label>
    ${hasToken ? '' : `<label>Access token <input id="cv-token" type="password" spellcheck="false" required autocomplete="off"></label>
    <p class="small muted">${esc(TOKEN_LINE)} ${esc(noToken.replace(/^This browser has no access token yet\. /, ''))}</p>`}
    <p><button type="submit" class="big you-primary" id="cv-make">Make it</button></p>
    <p id="cv-status" class="muted" role="status"></p>
  </form>`;
}

// The one line beside an access-token field (cl-1.crm.design, 13:08 UTC). The token is never shown back, logged or put
// in an address; it is kept locked to this browser's key.
export const TOKEN_LINE = 'Your access token lets this browser save vaults to the server; it stays on this device.';
export function changeTokenSection(hasToken) {
  return `<details class="add" id="change-token"><summary>${hasToken ? 'Change token' : 'Add an access token'}</summary><form id="ct-form" class="open" autocomplete="off">
    <label>Access token <input id="ct-token" type="password" spellcheck="false" required autocomplete="off"></label>
    <p class="small muted">${esc(TOKEN_LINE)}${hasToken ? ' The new one replaces the one kept here.' : ''}</p>
    <p><button type="submit">Keep it</button> <span id="ct-status" class="muted" role="status"></span></p></form></details>`;
}

// Who step 2 offers (Dinis Cruz, about 15:35 UTC 2 Dec 2026, on v0.1.244: "now I should see the public contacts that
// current exist on the system (which should include Angelo, for exampe)"; cl-1.crm.design's spec, 15:45 UTC): everyone
// this browser already knows a key for, not only the keys in the vault being shared. Sources, merged by fingerprint:
// the verified keys (crm.key/1, with their k1 code) in every vault this browser has opened, and the public team page's
// keys (/team/keys.json). Each entry says where it is known from. Public keys and names only; nothing secret.
const K1 = /^k1\.[A-Za-z0-9_-]{100,1200}\.[A-Za-z0-9_-]{60,200}\.[A-Za-z0-9_-]{0,200}$/, FP = /^sha256:[0-9a-f]{16}$/;
export function keysOfVault(v, vaultName) {
  return (v?.keys || []).filter((k) => k && FP.test(k.fp || '') && K1.test(k.code || '')).map((k) => {
    const p = (v.people || []).find((x) => x?.id === k.person);
    return { fp: k.fp, code: k.code, name: String(p?.name || k.label || 'someone').slice(0, 80), kind: p?.type === 'agent' ? 'agent' : 'person', from: [`in ${String(vaultName || 'a vault').slice(0, 60)}`] };
  });
}
// Members who joined through onboarding (memberFile) carry only their signing fingerprint (person.keys[].fp), not the
// k1 code a picture can be sealed to (cl-4.crm.admin-dev, 3 Dec 2026; cl-4.conductor.crm's option (a)). They are listed,
// not offered: "their key is not here yet". Each becomes shareable only when a crm.key/1 record or /team/keys.json gives
// the same fingerprint with a code (keyNotHere drops those). Never a made-up bundle.
export function keylessOfVault(v, vaultName) {
  const coded = new Set((v?.keys || []).filter((k) => k && K1.test(k.code || '')).map((k) => k.fp));
  const out = [];
  for (const p of v?.people || []) for (const k of Array.isArray(p?.keys) ? p.keys : []) {
    if (!k || !FP.test(k.fp || '') || coded.has(k.fp)) continue;
    out.push({ fp: k.fp, code: null, name: String((p.name && String(p.name).trim()) || (p.type === 'member' ? 'New member' : 'No name yet')).slice(0, 80), kind: p.type === 'agent' ? 'agent' : 'person', from: [`in ${String(vaultName || 'a vault').slice(0, 60)}`] });
  }
  return out;
}
// Of those, the ones still without a code anywhere this browser knows, not this browser, not already shared with, and no
// agent for a people-only vault. One row per fingerprint, by name.
export function keyNotHere(keyless, known, { myFp = '', shared = [], peopleOnly = true } = {}) {
  const skip = new Set([myFp, ...(shared || []).map((x) => x?.fp), ...(known || []).map((k) => k?.fp)].filter(Boolean)), seen = new Set();
  return (keyless || []).filter((k) => { if (skip.has(k.fp) || seen.has(k.fp) || (peopleOnly && k.kind === 'agent')) return false; seen.add(k.fp); return true; })
    .sort((a, b) => a.name.localeCompare(b.name)).map((k) => ({ ...k, label: k.name }));
}
export const KEY_NOT_HERE_LINE = 'Ask each of them for their key QR picture, from the You page in their browser, and add it below.';
export const teamKnown = (list, now) => teamKeysView(list, now).known;
// Replaced agent keys (cl-4.crm.design's call, 3 Dec 2026): an agent key whose entry has replaced_by is not offered; the
// key it points to is (followed along a chain), once, with "new key since <day>" in its muted line when that key was
// added in the last 7 days, and "replaces <the older keys' names>". leftOut counts the agent keys left out, for one muted line under the list. People's keys
// are never left out here. Each entry's added and replaced_by come from /team/keys.json (build-admin, from git and the
// key files' own replaces and superseded_by).
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayOf = (t) => { const d = new Date(t); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
export function teamKeysView(list, now = Date.now()) {
  const ok = (Array.isArray(list) ? list : []).filter((t) => t && FP.test(t.fp || '') && K1.test(t.code || '') && ['person', 'agent'].includes(t.kind));
  const byFile = new Map(ok.filter((t) => typeof t.file === 'string').map((t) => [t.file, t]));
  const newest = (t) => { let c = t; for (let i = 0; i < 10 && c.kind === 'agent' && c.replaced_by && byFile.has(c.replaced_by); i++) c = byFile.get(c.replaced_by); return c; };
  const out = new Map(); let leftOut = 0;
  for (const t of ok) {
    const replaced = t.kind === 'agent' && typeof t.replaced_by === 'string' && !!t.replaced_by;
    if (replaced) leftOut++;
    const n = replaced ? newest(t) : t;
    if (n === t && replaced) continue; // replaced, and the newer key is not listed: left out, nothing offered in its place
    if (out.has(n.fp) && !replaced) continue;
    const o = out.get(n.fp) || { fp: n.fp, code: n.code, name: String(n.name || n.id || 'someone').slice(0, 80), kind: n.kind, from: ['on the team page'] };
    const at = Date.parse(n.added || '');
    if (replaced && !Number.isNaN(at) && now - at >= 0 && now - at <= 7 * 864e5 && !o.from.some((f) => f.startsWith('new key since'))) o.from.push(`new key since ${dayOf(at)}`);
    if (replaced) (o.replaces ||= []).push(String(t.name || t.id || 'an older key').slice(0, 80));
    out.set(n.fp, o);
  }
  // What each newer key replaces, in its muted line (design, 3 Dec 2026): "replaces cl-1.crm.keeper and cl-1.crm.keeper-2".
  const and = (xs) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
  const known = [...out.values()].map(({ replaces, ...o }) => replaces?.length ? { ...o, from: [...o.from, `replaces ${and(replaces)}`] } : o);
  return { known, leftOut };
}
export const leftOutLine = (n) => n === 1 ? '1 older key left out: it has been replaced.' : `${n} older keys left out: they have been replaced.`;
// Merged by fingerprint: the first name given, every source, and agent if any source says agent (errs safe: an agent is
// never offered for a people-only vault).
export function mergeKnown(...lists) {
  const by = new Map();
  for (const x of lists.flat()) {
    if (!x || !FP.test(x.fp || '') || !K1.test(x.code || '')) continue;
    const o = by.get(x.fp);
    if (!o) { by.set(x.fp, { ...x, from: [...new Set(x.from || [])] }); continue; }
    o.from = [...new Set([...o.from, ...(x.from || [])])];
    if (x.kind === 'agent') o.kind = 'agent';
    if ((!o.name || o.name === 'someone') && x.name) o.name = x.name;
  }
  return [...by.values()];
}
// Whom to offer: not this browser, not someone it is already shared with, and no agent for a people-only vault. By name.
export function offerList(known, { myFp = '', shared = [], peopleOnly = true } = {}) {
  const done = new Set((shared || []).map((x) => x?.fp).filter(Boolean));
  return known.filter((k) => k.fp !== myFp && !done.has(k.fp) && !(peopleOnly && k.kind === 'agent'))
    .sort((a, b) => a.name.localeCompare(b.name)).map((k) => ({ ...k, label: k.name }));
}
const short = (fp) => String(fp || '').replace(/^sha256:/, '').slice(0, 8);
export const NO_AGENTS_LINE = "Agents can't be added to a people-only vault.";

// Screen 2. known: [{ fp, label, code }] people whose keys this browser knows (verified keys in the open vault); added:
// people added here by their QR picture; codes: the sealed pictures once made ([{ label, src }]).
// A member with no access token (Dinis Cruz, 4 Dec 2026, relayed by cl-8.conductor.crm: "a member with no token cannot
// write to shared vault"): the vault is read-only in that browser. The page says so plainly before anything is tried,
// instead of failing after the person has added someone. Sharing on needs the token too: it records who holds the vault
// (crm/holders.json) before it seals anything. By cl-8.crm.vault-share@dinis, 4 Dec 2026.
export const READ_ONLY_LINE = 'This browser has no access token, so this vault is read-only here: you can read it, not add to it.';
export const READ_ONLY_SHARE = 'This browser has no access token, so it can read this vault but not share it on. Ask the person who shared it with you to share it.';
export function shareScreen({ vault, known = [], added = [], codes = null, shareFrom = false, waiting = [], leftOut = 0, readOnly = false }) {
  if (shareFrom && readOnly && !codes) return `<h1>Share it</h1>
  <p class="small muted">Step 2 of 3. <strong>${esc(vault.name)}</strong></p>
  <p class="warn" id="cv-readonly">${esc(READ_ONLY_SHARE)}</p>
  <p><button type="button" class="big you-primary" id="cv-skip">Next: where it lives</button></p>`;
  if (!shareFrom) return `<h1>Share it</h1>
  <p class="small muted">Step 2 of 3. Today only Dinis can give <strong>${esc(vault.name)}</strong> to another person's browser.</p>
  ${known.length ? `<p>Ask Dinis to share this vault with them:</p>
  <ul class="cv-who">${known.map((p) => `<li>${esc(p.label)}</li>`).join('')}</ul>` : `<p>Ask Dinis to share this vault with them. Nobody else has a key in it yet: tell Dinis who should have it.</p>`}
  <p><button type="button" class="big you-primary" id="cv-skip">Next: where it lives</button></p>`;
  if (codes) return `<h1>Share it</h1>
  <p class="small muted">Step 2 of 3. Send each person their own picture, on WhatsApp or by email. It opens only in their browser.</p>
  <ul class="cv-codes">${codes.map((c) => `<li><h2>For ${esc(c.label)}</h2><img src="${esc(c.src)}" alt="QR picture of ${esc(vault.name)} for ${esc(c.label)}" class="qr"><p class="small">Open: ${esc(SITE_ME)}</p><p><a class="button quiet small" href="${esc(c.src)}" download="${esc(vault.name)}-for-${esc(c.label)}.gif">Save the picture</a></p></li>`).join('')}</ul>
  <p><button type="button" class="big you-primary" id="cv-done">Done</button></p>`;
  const all = [...known, ...added], ticked = all.filter((p) => !p.from).length;
  // A tick row each (design, 15:45 UTC): the name, Person or Agent, where we know them from, and the start of the
  // fingerprint. Nobody known is ticked; someone just added by their QR picture was chosen by hand, and stays ticked.
  // A search box once there are more than 6.
  const row = (p, i) => `<label class="tick cv-row" data-q="${esc(`${p.label} ${(p.from || []).join(' ')}`.toLowerCase())}"><input type="checkbox" name="cv-who" value="${i}"${p.from ? '' : ' checked'}> <span class="cv-who-name">${esc(p.label)}</span> <span class="small muted">${p.kind === 'agent' ? 'Agent' : p.from ? 'Person' : 'Added by picture'}${p.from?.length ? ` · ${esc(p.from.join(', '))}` : ''}${p.fp ? ` · <code>${esc(short(p.fp))}</code>` : ''}</span></label>`;
  return `<h1>Share it</h1>
  <p class="small muted">Step 2 of 3. Who else should hold <strong>${esc(vault.name)}</strong>? Each person you choose gets one QR picture that opens it in their browser.</p>
  ${all.length > 6 ? '<p><label class="small">Find someone <input id="cv-search" type="search" autocomplete="off"></label></p>' : ''}
  <fieldset class="ticks cv-people"><legend>People</legend>${all.map(row).join('') || '<p class="muted small">Nobody yet. Add someone by their QR picture.</p>'}${leftOut > 0 && !vault.created ? `<p class="small muted cv-leftout">${esc(leftOutLine(leftOut))}</p>` : ''}${vault.created ? `<p class="small muted">${esc(NO_AGENTS_LINE)}</p>` : ''}</fieldset>
  ${waiting.length ? `<section class="cv-waiting" aria-labelledby="cv-waiting-h"><h2 id="cv-waiting-h" class="small">In this vault, but their key is not here yet</h2>
  <ul class="cv-who">${waiting.map((p) => `<li><span class="cv-who-name">${esc(p.label)}</span> <span class="small muted">${p.kind === 'agent' ? 'Agent' : 'Person'}${p.fp ? ` · <code>${esc(short(p.fp))}</code>` : ''}</span></li>`).join('')}</ul>
  <p class="small muted">${esc(KEY_NOT_HERE_LINE)}</p></section>` : ''}
  <details class="add" id="cv-add"><summary>Add someone by their QR picture</summary>
    <p class="small">The picture of their key, from the You page in their browser.</p>
    <p><label class="small">Choose the picture <input id="cv-file" type="file" accept="image/*"></label> <button type="button" id="cv-paste" class="small">Paste the picture</button></p>
    <label class="small">Their name <input id="cv-label" maxlength="80"></label>
  </details>
  <p id="cv-status" class="muted" role="status"></p>
  <p><button type="button" class="big you-primary" id="cv-share"${ticked ? '' : ' disabled'}>${ticked ? `Share with ${ticked} ${ticked === 1 ? 'person' : 'people'}` : 'Share'}</button> <button type="button" class="quiet" id="cv-skip">Not now</button></p>`;
}

// A vault made at #/create is for people only (cl-1.crm.design, org-task0088): the app never gives its key to an agent.
// The manifest says confidential, so it asks for the passkey on each open, has no public read link, and the agent views
// and the Ask panel's model are kept from it. files: newVaultFiles' output; the manifest is the one changed.
export function peopleOnly(files) {
  return files.map((f) => { if (f.path !== 'manifest.json') return f; const m = JSON.parse(f.text); m.confidential = true; return { ...f, text: JSON.stringify(m, null, 2) + '\n' }; });
}
export const PEOPLE_ONLY = 'Only you and the people you share it with can open it. No agent has its key.';
export const PEOPLE_ONLY_SMALL = 'This app never gives the key to an agent. Anyone you share it with could still pass it on.';
// Who holds a vault made here, for its row on You: "You and 1 person · no agents", or "Only you · no agents".
export function holdersLine(shared = []) {
  const n = shared.length;
  return `${n ? `You and ${n} ${n === 1 ? 'person' : 'people'}` : 'Only you'} · no agents`;
}

// Screen 3.
export function whereScreen({ vault, where }) {
  return `<h1>Where it lives</h1>
  <p class="small muted">Step 3 of 3. <strong>${esc(vault.name)}</strong></p>
  ${whereHtml(where, vault.id)}
  ${vault.created ? `<p class="people-only">${esc(PEOPLE_ONLY)}</p><p class="small muted">${esc(PEOPLE_ONLY_SMALL)}</p>` : ''}
  <p><button type="button" class="big you-primary" data-openv="${esc(vault.id)}">Open ${esc(vault.name)}</button></p>`;
}

// "Add your first contact" (cl-1.crm.design, org-task0088 (b)): at the top of Today in a vault with no companies yet,
// the first thing a new vault asks for. A contact belongs to a company here, so the first press adds the company (the
// board's Add a company form, opened), and the people are then added on its page; or a list comes in from a CSV.
export function firstContactCard() {
  return `<section class="next-for-you first-contact" aria-labelledby="h-first"><h2 id="h-first" class="lbl">Next for you</h2>
  <p class="t">Add your first contact</p>
  <p class="why">Who did you meet? Their company is made too if it is new. Or bring a list in from a spreadsheet.</p>
  <p><a class="button you-primary" href="#/contacts?add=1">Add a person <span aria-hidden="true">→</span></a> <a class="button" href="#/board?add=1">Add a company</a> <a class="button" href="#/import">Import a CSV</a></p></section>`;
}

// Share a vault made here with one person (org-task0088; cl-1.crm.vault-app's rule): always with the open vault v, so
// sealVaultFor refuses an agent's key in a people-only vault and returns the holders file. When nothing says whether the
// key is a person's or an agent's, sealVaultFor throws with ask (and seals nothing); askKind(label) then asks the maker
// and answers 'person', 'agent' or null (no answer: nothing sealed). seal: ME.sealVaultFor.
export async function shareOne({ seal, code, vaultId, name, v, label, askKind }) {
  if (!v) throw new Error('open the vault first');
  try { return await seal(code, vaultId, name, { v, holderName: label }); }
  catch (e) {
    if (!e?.ask) throw e;
    const maker = await askKind(label);
    if (maker !== 'person' && maker !== 'agent') throw new Error('not shared: say whether they are a person or an agent');
    return seal(code, vaultId, name, { v, holderName: label, maker });
  }
}

// Add a person in one step (cl-1.crm.design, 13:11 UTC: Web Summit follow-ups are people first): name, email, company
// (one already here, matched by name, or a new name, which makes the company and its lead too), where you met, and an
// email or a profile link, both optional (the ontologist's 7b9de7f). The model still needs a company for every person.
// companyFiles, personFile, newId: crm.mjs's.
export function personWithCompany(v, { name, email = '', company, met = '', link = '' }, { companyFiles, personFile, newId, owner, at }) {
  const cname = String(company || '').trim(); if (!cname) throw new Error('type the company they work for, or a new one');
  const found = (v.orgs || []).find((o) => String(o.name || '').toLowerCase() === cname.toLowerCase());
  const files = []; let org = found?.id, vv = v;
  if (!found) { org = newId('o'); const cf = companyFiles(v, { id: org, name: cname, owner, at }); files.push(...cf); vv = { ...v, orgs: [...v.orgs, cf[0].record] }; }
  files.push(...personFile(vv, { id: newId('p'), name, email, org, met: String(met || '').trim(), link, by: owner, at }));
  return files;
}
export function personForm(orgNames = []) {
  return `<details class="add" id="add-one"><summary>Add a person</summary><form id="add-one-form" class="open" autocomplete="off">
    <label>Name <input id="ap-name" required maxlength="120"></label>
    <label>Email <span class="muted">(optional)</span> <input id="ap-email" type="email"></label>
    <label>Profile link <span class="muted">(optional, like a LinkedIn page)</span> <input id="ap-link" type="url" maxlength="300" placeholder="https://"></label>
    <label>Company <span class="muted">(pick one, or type a new name)</span> <input id="ap-company" required list="ap-orgs" maxlength="120"></label>
    <datalist id="ap-orgs">${orgNames.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
    <label>Where you met <span class="muted">(optional)</span> <input id="ap-met" maxlength="200" placeholder="for example: Web Summit, day one"></label>
    <button type="submit">Show what will be written</button> <span id="form-error" class="warn"></span></form></details>`;
}

// "Check who shared this" (cl-1.crm.design, 13:17 UTC): shown in the page, never a browser dialog, when a vault comes
// from a browser this page does not know. The sender's key in 4-character groups, large; one line; "Open it" and
// "Don't open", with focus on "Don't open" (the page puts it there). "Don't open" keeps nothing.
export function checkSenderPanel(groups) {
  return `<section class="check-sender" role="group" aria-labelledby="h-check-sender"><h2 id="h-check-sender">Check who shared this</h2>
  <p class="key-groups" aria-label="The key that shared it">${esc(groups)}</p>
  <p>Compare this with the person who shared it, by phone or in person.</p>
  <p><button type="button" data-sender="yes">Open it</button> <button type="button" class="quiet" data-sender="no">Don't open</button></p></section>`;
}
