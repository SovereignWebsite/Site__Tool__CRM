// "You": this browser's identity and the vaults it holds (Dinis Cruz, 24 Nov 2026: "a login button ... use a passkey
// if it's available ... If not ... one that is tied to that browser session"; keys handed over by QR code).
// - Log in makes this browser's key pair with the Email Cell's pki.js (RSA-OAEP 4096 and ECDSA P-256, private halves
//   NOT extractable, kept in this browser's IndexedDB) and shows its public half as a pki.sgit.ai QR code and k1 text,
//   to send to Dinis. If the device has a passkey (a platform authenticator), the page makes one for this site and
//   asks for it once per tab before any vault key is used. The passkey is a lock in front of the browser key, not the
//   key itself: it proves the person is here, it does not encrypt anything.
// - A sealed code (pki.sgit.ai m1, sealed to this browser's key) from a trusted sender (trusted.js, built from the
//   agent's published key) is opened here; the vault keys in it are kept sealed to this browser's key and listed.
// By crm.dev.a@AgentiCCells.dinis, 2026-11-24. Apache-2.0.
import { identity, existingIdentity, publicQrText, publicCode, openSealed, keep, recall, forget } from './pki.js';
import { TRUSTED } from './trusted.js';
import { grantPlan } from './token.mjs';
import qrcode from './vendor/qrcode-generator/2.0.4/qrcode.mjs';
import { checkBundle, canonicalBytes, verifyStatement, b64 } from './vendor/pki/v0.2.28/keys.js';
import { parseKeyCode, parseQrText, parseCode, keyCode, compose, codeOf, qrSealed } from './vendor/pki/v0.2.28/message.js';
import { seal as sealEnvelope, unb64, fingerprint as fingerprintOf, verifyBytes, parseEnvelope, pem, unb64url } from './vendor/pki/v0.2.28/keys.js';
import { browserActive, acceptsSealedFrom, checkJoin, joinCode, isVaultOwner, holderKind, holdersAdd } from './crm.mjs';

const LABEL = () => 'CRM tool, ' + location.host;
const PASSKEY = 'crm.passkey';          // the credential id (not a secret), in this browser only
// When the passkey is asked for (org-task0035, Dinis Cruz, 1 Dec 2026: "we can't ask for the passkey on all loads"; to
// cl-1.crm.ontologist's spec 2026-12-01-org-task0035-passkey-once-per-session.md). Two levels:
// - session (reading vault keys and the token): asked once, then remembered for the browser
//   session, at most 8 hours. The mark { until } is in sessionStorage (a time, not a secret: the passkey proves presence,
//   it encrypts nothing) and shared with other open tabs over BroadcastChannel('crm.unlock'): a new tab asks and waits up
//   to 300 ms for an unlocked tab to answer. Log out sends 'lock' to every tab.
// - step (taking in a sealed code, signing a key record, an approval or a decision's answer, opening a vault marked
//   confidential): asked every
//   time.
// Two prompts never stack: a second call waits for the one already showing. No passkey on this device: nothing is asked.
const SESSION = 'crm.unlocked';
const TTL_MS = 8 * 60 * 60 * 1000;
const ASK_WAIT_MS = 300;
const ss = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} }, del: (k) => { try { sessionStorage.removeItem(k); } catch {} } };
let until = 0, showing = null;
const markUntil = () => { try { const m = JSON.parse(ss.get(SESSION) || 'null'); return m && Number(m.until) > Date.now() ? Number(m.until) : 0; } catch { return 0; } };
const current = () => Math.max(until > Date.now() ? until : 0, markUntil());
const chan = (() => { try { return typeof BroadcastChannel === 'function' ? new BroadcastChannel('crm.unlock') : null; } catch { return null; } })();
function setMark(u) { until = Math.min(u, Date.now() + TTL_MS); ss.set(SESSION, JSON.stringify({ until })); }
function clearMark() { until = 0; ss.del(SESSION); }
if (chan) chan.onmessage = (e) => {
  const d = e.data || {};
  if (d.type === 'ask' && current()) chan.postMessage({ type: 'until', until: current() });
  else if (d.type === 'until' && Number(d.until) > Date.now() && !current()) setMark(Number(d.until));
  else if (d.type === 'lock') clearMark();
};
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };

export async function passkeyAvailable() {
  try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; }
}
export const hasPasskey = () => !!ls.get(PASSKEY);

async function makePasskey(name) {
  const cred = await navigator.credentials.create({ publicKey: {
    rp: { name: 'CRM', id: location.hostname },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: name || 'crm user', displayName: name || 'CRM user' },
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
    timeout: 60000,
  } });
  ls.set(PASSKEY, b64u(cred.rawId));
}
// Is the session unlocked here (or is there no passkey to ask for)?
export const isUnlocked = () => !hasPasskey() || !!current();
// The same, after asking the other open tabs (up to 300 ms). For the load path: open the vault if unlocked, else offer a button.
export async function unlockedSession() {
  if (isUnlocked() || !chan) return isUnlocked();
  chan.postMessage({ type: 'ask' });
  await new Promise((r) => setTimeout(r, ASK_WAIT_MS));
  return isUnlocked();
}
function prompt() {
  if (!showing) showing = navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unb64u(ls.get(PASSKEY)) }], userVerification: 'required', timeout: 60000 } }).finally(() => { showing = null; });
  return showing;
}
// Ask for the passkey when there is one: once per session ({ step: false }), or every time for a step ({ step: true }).
export async function unlock({ step = false } = {}) {
  if (!hasPasskey()) return true;
  if (!step && current()) return true;
  try { await prompt(); }
  catch (e) {
    // The escape valve (Dinis Cruz, 2 Dec 2026, about 11:05 UTC: "shove the escape valve so that it doesn't get stuck in
    // that loop"; case-906d6e, Windows and Chrome: the stored passkey was one Windows Hello cannot find, every prompt
    // asked for it, and Cancel left no way out). On a failed or cancelled prompt the person may go on without the
    // passkey: only its id is forgotten here; the browser key and every vault key stay. The passkey proves presence and
    // encrypts nothing, so this opens nothing that was not already this browser's.
    if (!offerEscape()) throw e;
    forgetPasskey();
    return true;
  }
  setMark(Date.now() + TTL_MS);
  if (chan) chan.postMessage({ type: 'until', until });
  return true;
}
export const ESCAPE_TEXT = 'This device can\'t find your passkey for this site. Continue without it?\n\nYour key and your vaults stay in this browser. Only the passkey lock is turned off here.';
function offerEscape() { try { return typeof confirm === 'function' && confirm(ESCAPE_TEXT); } catch { return false; } }
// Turn the passkey lock off in this browser (the escape valve, or "Turn off the passkey" on You). The browser key stays.
export function forgetPasskey() { ls.del(PASSKEY); setMark(Date.now() + TTL_MS); if (chan) chan.postMessage({ type: 'until', until }); }
// Windows: no passkey made at Log in unless asked (case-906d6e: a password manager can take the prompt and Windows Hello
// then cannot find the credential). Elsewhere the passkey is made as before.
const onWindows = () => { try { return /Windows/i.test(navigator.userAgent || ''); } catch { return false; } };
// Forget the unlocked session here and in every open tab.
export function lock() { clearMark(); if (chan) chan.postMessage({ type: 'lock' }); }

export async function loggedIn() { return !!(await existingIdentity().catch(() => null)); }
export async function logIn(name) {
  const id = await identity(LABEL());
  if (!hasPasskey() && !onWindows() && await passkeyAvailable()) { try { await makePasskey(name); } catch (e) { /* refused or not possible: the browser key stands alone */ } }
  setMark(Date.now() + TTL_MS); if (chan) chan.postMessage({ type: 'until', until });
  return id;
}
export async function myKey() {
  const id = await existingIdentity(); if (!id) return null;
  // Level M, not L: jsQR (the fallback reader) misses this key's version-23 level-L code but reads level M (24 Nov 2026).
  const text = publicQrText(id), qr = qrcode(0, 'M'); qr.addData(text); qr.make();
  return { fp: id.bundle.signing_fingerprint, text, code: publicCode(id), qr: qr.createDataURL(4, 8) };
}

// The vaults this browser holds: [{ id, name, role, added }], kept sealed like the keys themselves.
export async function vaults() { const id = await existingIdentity(); if (!id) return []; try { return JSON.parse((await recall(id, 'vaults')) || '[]'); } catch { return []; } }
async function saveVaults(list) { await keep(await existingIdentity(), 'vaults', JSON.stringify(list)); }
// Add a vault this browser holds (a new personal vault, or one opened by key), kept sealed like the others.
// created: this browser made the vault (#/open's Create, #/create); kept on the entry, read by ownsVault.
export async function addVault(key, name, role = 'personal', { created = false } = {}) {
  const id = await existingIdentity(); if (!id) return false;
  const vid = String(key).trim().split(':').pop();
  await keep(id, 'vault:' + vid, String(key).trim());
  const list = await vaults(), entry = { id: vid, name: name || vid, role, added: new Date().toISOString().slice(0, 10), ...(created ? { created: true } : {}) }, i = list.findIndex((v) => v.id === vid);
  if (i >= 0) list[i] = { ...list[i], ...entry }; else list.push(entry);
  await saveVaults(list); return true;
}
// Is this browser the vault's owner, for the page's "you" only (cl-1.crm.design and cl-1.crm.admin-dev (6), 2 Dec 2026,
// until the manifest records owner_fp)? 'root' when this browser's signing key is the manifest's trust_root (pinned by
// Dinis), 'created' when this browser made the vault, else null. Display only: it grants no trust, no signing and no
// sealing; the trust chain (vouches from trust_root) is still what the page checks for those.
// Since the manifest has owner_fp (org-task0088, cl-1.crm.ontologist's isVaultOwner): a vault that names its owner's key
// is owned only by that key ('owner'); the rules below are for a vault made before it.
export async function ownsVault(manifest, vaultId) {
  const id = await existingIdentity(); if (!id) return null;
  if (manifest?.owner_fp != null) return isVaultOwner(manifest, { fp: id.bundle.signing_fingerprint }) ? 'owner' : null;
  if (manifest?.trust_root?.fp && manifest.trust_root.fp === id.bundle.signing_fingerprint) return 'root';
  return (await vaults()).some((v) => v.id === String(vaultId || '') && v.created === true) ? 'created' : null;
}
// The vault last opened in this browser (its id only, not a secret), reopened on the next visit.
const LAST = 'crm.last';
export const lastVault = () => ls.get(LAST);
export const setLastVault = (vid) => (vid ? ls.set(LAST, vid) : ls.del(LAST));
export async function vaultKey(vid) { await unlock(); return recall(await existingIdentity(), 'vault:' + vid); }
export async function forgetVault(vid) { await forget('vault:' + vid); await saveVaults((await vaults()).filter((v) => v.id !== vid)); }

// Open a sealed code: only from a trusted sender. nameOf(key) reads the vault's manifest to name it.
// The key a sealed code was made for, or null if the text is not a sealed code.
export function sealedTo(text) { try { const q = parseQrText(String(text).trim()); return q.kind === 'sealed' ? parseCode(q.code).to || null : null; } catch { return null; } }
export const otherBrowser = (to, mine) => `This code was made for another browser's key (${to}), not this browser's (${mine}). It opens only in the browser that sent that key: open it there, or send this browser's key and ask for a new code.`;

// Who may hand this browser vault keys (org-task0081, "Share it"; agreed with cl-1.crm.admin-dev (3), 1 Dec 17:40 UTC):
// - a TRUSTED keeper: vault keys and an access token;
// - a browser whose key this browser verified itself (a crm.key/1 record signed by this browser, or by a TRUSTED keeper,
//   passed in as knownKeys by the page from a vault it holds; a record signed by another member is not enough, as anyone
//   who can write to a vault could add one): vault keys only;
// - any other browser, only if the page's confirm({ signer, groups }) resolves true after the person compared the key
//   with the sender by phone or in person. The code must carry the key that sealed it (sealVaultFor puts it in) and its
//   signatures must check against it, so the fingerprint they compare is the one that signed. Vault keys only.
// A key from a browser that is not TRUSTED never replaces a key this browser already holds for that vault, and any
// access token in it is dropped. Without confirm, an unknown sender is refused as before.
// Dinis's answer to org-dec00058 ("Who may hand a vault key to another browser?"), about 12:31 UTC 2 Dec 2026, in
// cl-1.conductor.crm's session: "Both: known, else confirm". All three are on. localStorage crm.flag.share-from can only
// narrow this, for testing (for example 'keeper' or 'keeper,known'); it never widens past his answer. The keeper is always on.
const SHARE_FROM_DEFAULT = ['keeper', 'known', 'confirm'];
export const shareFrom = () => {
  try {
    const raw = localStorage.getItem('crm.flag.share-from'); if (raw == null || raw === '') return [...SHARE_FROM_DEFAULT];
    const f = String(raw).split(',').map((x) => x.trim());
    return SHARE_FROM_DEFAULT.filter((x) => x === 'keeper' || f.includes(x));
  } catch { return [...SHARE_FROM_DEFAULT]; }
};
export const groupsOf = (fp) => String(fp || '').replace(/^sha256:/, '').toUpperCase().match(/.{1,4}/g)?.join(' ') || '';
async function knownSigner(signer, knownKeys = []) {
  for (const rec of knownKeys || []) {
    if (!rec || rec.fp !== signer) continue;
    const r = await checkKeyRecord(rec); if (!r.ok || !(r.mine || r.trusted)) continue;
    const bundle = await parseKeyCode(rec.code); if (bundle?.signing_fingerprint === signer) return { bundle, label: String(rec.label || bundle.label || 'a verified browser').slice(0, 80) };
  }
  return null;
}
// The sealer's signing key, carried in a shared vault's message as s1.<base64url SPKI> (only the P-256 signing key: the
// two signature checks need nothing else, and the whole k1 code with its RSA key made the QR picture too big for level M,
// found by cl-1.crm.admin-dev (4)). { sign, signing_fingerprint } or null.
const S1 = /\bs1\.([A-Za-z0-9_-]{60,200})\b/;
async function carriedSigner(text) {
  const m = S1.exec(String(text || '')); if (!m) return null;
  try { const der = unb64url(m[1]); return { v: 1, sign: pem(der, 'PUBLIC KEY'), signing_fingerprint: await fingerprintOf(der), label: '' }; } catch { return null; }
}
const signerCode = (id) => 's1.' + b64(unb64(id.bundle.sign.replace(/-----[^-]+-----|\s/g, ''))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function receive(text, nameOf, { confirm = null, knownKeys = [], confirmToken = null } = {}) {
  await unlock({ step: true }); // a sealed code brings keys in: asked every time (cl-1.crm.ontologist agreed, 1 Dec 2026)
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  // A code sealed to another browser's key cannot open here: say so, with both fingerprints, so the person knows to use
  // the browser that sent its key (cl-1.crm.onboarding and cl-1.crm.sherpa, walk 02; org-task0026).
  const to = sealedTo(text);
  if (to && to !== id.bundle.signing_fingerprint) throw new Error(otherBrowser(to, id.bundle.signing_fingerprint));
  const t = String(text).trim();
  let r = await openSealed(id, t, TRUSTED), trusted = true, sharedBy = null;
  if (r.needsConfirm) {
    const signer = r.signer;
    const from = shareFrom();
    const known = signer && from.includes('known') ? await knownSigner(signer, knownKeys) : null;
    if (known) { r = await openSealed(id, t, [known]); trusted = false; sharedBy = signer; }
    else {
      if (!from.includes('confirm') || typeof confirm !== 'function' || !signer) throw new Error(`sealed and signed by a key this page does not know (${signer || 'unsigned'}): refused`);
      const peek = await openSealed(id, t, [], { carried: true });
      const carried = await carriedSigner(peek.msg?.text || '');
      if (!carried || carried.signing_fingerprint !== signer) throw new Error('sealed by a browser this page does not know, and the code does not carry the key that sealed it: refused');
      const checked = await openSealed(id, t, [{ bundle: carried, label: 'a browser' }]); // throws if a signature does not check
      if (!(await confirm({ signer, groups: groupsOf(signer) }))) throw new Error('not opened: you did not confirm who sent it');
      r = checked; trusted = false; sharedBy = signer;
    }
  }
  const list = await vaults(), added = [], kept = [];
  for (const k of r.vaultKeys) {
    const i = list.findIndex((v) => v.id === k.id);
    if (!trusted && i >= 0 && (await recall(id, 'vault:' + k.id).catch(() => null))) { kept.push(k.id); continue; }
    let name = k.id; try { name = (await nameOf(k.key)) || k.id; } catch {}
    await keep(id, 'vault:' + k.id, k.key);
    const entry = { id: k.id, name, added: new Date().toISOString().slice(0, 10), ...(sharedBy ? { shared_by: sharedBy } : {}) };
    if (i >= 0) list[i] = { ...entry, ...(list[i].created ? { created: true } : {}) }; else list.push(entry);
    added.push(entry);
  }
  // R2-2 (cl-2.crm.security): a token in a trusted code is kept only when the person says yes (confirmToken), and never
  // replaces the one already here without that. No confirmToken (or no): the vaults open, the token is not kept.
  const offered = !!r.grant?.token;
  const replaces = offered && !!(await recall(id, 'token:sg-send').catch(() => null));
  const confirmed = offered && trusted && typeof confirmToken === 'function' ? !!(await confirmToken({ from: r.from, replaces })) : false;
  const token = grantPlan({ offered, trusted, confirmed }) === 'keep';
  if (token) await keep(id, 'token:sg-send', r.grant.token);
  await saveVaults(list);
  return { from: r.from, trusted, ...(sharedBy ? { sharedBy } : {}), note: r.msg?.text ? r.msg.text.replace(/(?:sgit_private_vault_)?[a-z0-9]{16,64}:[a-z0-9]{6,32}/g, '[vault key]').replace(/k1\.[A-Za-z0-9_.-]{100,}/g, '[browser key]').replace(/\bs1\.[A-Za-z0-9_-]{60,200}/g, '[browser key]') : '', added, kept, token };
}
// The personal vault (org-task0036 step 2, to cl-1.crm.ontologist's spec 2026-12-01-org-task0036-personal-vault.md):
// one vault that is only this person's, holding the browsers they use (me/browsers.json), the keys to the vaults this
// browser holds (keys/vaults.json), the access token if there is one and their settings, so a new browser can get them
// back. Its key is the recovery key: shown once, then kept here sealed to this browser's key like the others. Which
// browser holds it is not a secret: crm.personal in localStorage holds only its id and when it was made.
// PROVISIONAL until Dinis decides org-dec00010 (one personal vault per person) and org-dec00011 (the recovery key kept
// by the person alone, or split).
// `build` is the model's personalVaultFiles and `create` is vault.js's createCrmVault, passed in so the page decides
// where the vault is made. Asks for the passkey (a step: it reads every key this browser holds).
const PERSONAL = 'crm.personal';
const ROLE = (r) => (r === 'personal' ? 'crm' : ['team', 'crm', 'twin'].includes(r) ? r : 'team');
export function personalVault() { try { const p = JSON.parse(ls.get(PERSONAL) || 'null'); return p && /^[a-z0-9]{8}$/.test(p.id || '') ? p : null; } catch { return null; } }
export async function setUpPersonalVault({ owner, token = '', at, build, create }) {
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  if (personalVault()) throw new Error('this browser already has a personal vault');
  await unlock({ step: true });
  token = String(token || '').trim() || (await recall(id, 'token:sg-send').catch(() => null)) || '';
  if (!token) throw new Error('an SG/Send access token is needed to make the vault');
  const held = [];
  for (const v of await vaults()) {
    const key = await recall(id, 'vault:' + v.id).catch(() => null);
    if (key && /^[a-z0-9]{8}$/.test(v.id)) held.push({ id: v.id, name: v.name, role: ROLE(v.role), key });
  }
  const files = build({ owner, at, created_by: 'CRM tool site, ' + location.host,
    browser: { fp: id.bundle.signing_fingerprint, enc_fp: id.bundle.fingerprint, label: LABEL(), passkey: hasPasskey(), sign: id.bundle.sign, encrypt: id.bundle.encrypt },
    vaults: held, token, settings: lastVault() ? { last_vault: lastVault() } : {} });
  const { key } = await create(token, files, { name: `${owner}'s personal vault`, description: 'A personal vault (crm.personal/1), made by the CRM tool site' });
  const vid = String(key).split(':').pop();
  await keep(id, 'vault:personal', key);
  ls.set(PERSONAL, JSON.stringify({ id: vid, created_at: at }));
  return { id: vid, key, vaults: held.length, token: true };
}
// Step 3 (org-task0036; cl-1.crm.ontologist's wording, 1 Dec 2026 14:34 UTC): finding the personal vault again.
// - This browser: its key is kept here (vault:personal); the page opens the vault and loadKeychain brings its vault keys
//   and token into this browser (session level). The vault wins over what is kept here.
// - Another browser: a browser that holds the vault seals its key to the new browser's public key (sealPersonalFor, a
//   step), and the page adds the new browser to me/browsers.json. The new browser opens the code (openPersonalCode, a
//   step) and keeps the key only if the vault, once open, lists the sealing browser and itself (adoptPersonal).
// - Every browser lost: the recovery key opens the vault; the page adds this browser with browserFile({ recovery: true }),
//   then adoptPersonal.
// The browser list keeps fingerprints, not public keys, so the sealing browser's signature cannot be checked here: the
// person confirms they brought the code from their own browser, as for any code from a sender the page does not know.
const PERSONAL_SUBJECT = 'crm.personal/1 key';
const VID = /^[a-z0-9]{8}$/;
export async function thisBrowser() {
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  return { fp: id.bundle.signing_fingerprint, enc_fp: id.bundle.fingerprint, label: LABEL(), passkey: hasPasskey(), sign: id.bundle.sign, encrypt: id.bundle.encrypt };
}
export async function personalKey() { const id = await existingIdentity(); if (!id) return null; await unlock(); return (await recall(id, 'vault:personal').catch(() => null)) || null; }
export function qrImage(text) { const qr = qrcode(0, 'M'); qr.addData(text); qr.make(); return qr.createDataURL(4, 8); }
// Seal this browser's personal vault key to another browser's public key (its QR text or k1 code). Returns the new
// browser's entry for me/browsers.json and the sealed code (good for 24 hours).
export async function sealPersonalFor(text, name = '') {
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  let q = null; try { q = parseQrText(String(text).trim()); } catch { /* a bare k1 code inside other text */ }
  if (q && q.kind !== 'key') throw new Error("that is a sealed code, not a browser's public key");
  const to = await parseKeyCode(q ? q.code : text); if (!to) throw new Error('no public key found in that text');
  if (q && q.fp !== to.signing_fingerprint) throw new Error('the key does not match its fingerprint');
  if (to.signing_fingerprint === id.bundle.signing_fingerprint) throw new Error("that is this browser's own key");
  await unlock({ step: true });
  const key = await recall(id, 'vault:personal').catch(() => null); if (!key) throw new Error('this browser does not hold a personal vault');
  const label = (String(name).trim() || String(to.label || '').trim() || 'another browser').slice(0, 80);
  return { browser: { fp: to.signing_fingerprint, enc_fp: to.fingerprint, label, sign: to.sign, encrypt: to.encrypt }, ...(await sealKeyFor(id, to, key)) };
}
// Seal a personal vault key to a recipient ({ encrypt, signing_fingerprint }), signed by this browser: { code, qrText }.
// The library signs with PKCS8 bytes; this browser's signing key is a CryptoKey that cannot be exported, so the message
// and the envelope are signed here, in the library's own formats (canonical message + newline; the envelope's ciphertext).
async function sealKeyFor(id, to, key, { subject = PERSONAL_SUBJECT, text = `Your personal vault key, from ${LABEL()}:\n${key}` } = {}) {
  const ecdsa = (bytes) => crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, id.sign, bytes).then((x) => b64(new Uint8Array(x)));
  const msg = await compose({ to, subject, text, expires: new Date(Date.now() + 24 * 3600 * 1000).toISOString() });
  msg.from = id.bundle.signing_fingerprint; msg.sig = await ecdsa(canonicalBytes(msg));
  const env = JSON.parse(atob(await sealEnvelope(to, JSON.stringify(msg))));
  env.s = await ecdsa(unb64(env.c)); env.f = id.bundle.signing_fingerprint;
  const code = codeOf(btoa(JSON.stringify(env)), to.signing_fingerprint);
  return { code, qrText: qrSealed({ to: to.signing_fingerprint, from: id.bundle.signing_fingerprint, code }) };
}
// Share a vault this browser holds (org-task0081, "Share it"): seal its key to another person's browser key (their QR
// text or k1 code), signed by this browser, with this browser's public key inside so their receive can check who sealed
// it and show the fingerprint to compare. A step. Not the personal vault. On since Dinis answered org-dec00058 (both); off only where the flag narrows it. Returns { code, qrText, to } (good for 24 hours).
// With v (the open vault, readVault's) it also keeps the vault's "who can open it" (org-task0088): holderKind says whether
// the key is a person's or an agent's (TRUSTED, the register, a vouch or key record in v, or maker: 'person' | 'agent');
// a vault for people only (manifest access 'people', the default) is never sealed to an agent's key; when nothing says,
// it throws with err.ask = true and seals nothing, and the page asks the maker. It then also returns holders: the
// crm/holders.json file (holdersAdd) for the page to write. v is required: without it, it throws and seals nothing.
export const VAULT_SUBJECT = 'crm vault key';
const HOLDER_NAME_OK = /^(?!.*(?:@|:\/\/|[<>]))[^\u0000-\u001f\u007f]{1,80}$/;
export async function sealVaultFor(text, vaultId, name = '', { v = null, maker = null, register = [], holderName = '' } = {}) {
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  let q = null; try { q = parseQrText(String(text).trim()); } catch { /* a bare k1 code inside other text */ }
  if (q && q.kind !== 'key') throw new Error("that is a sealed code, not a browser's public key");
  const to = await parseKeyCode(q ? q.code : text); if (!to) throw new Error('no public key found in that text');
  if (q && q.fp !== to.signing_fingerprint) throw new Error('the key does not match its fingerprint');
  if (to.signing_fingerprint === id.bundle.signing_fingerprint) throw new Error("that is this browser's own key");
  // no browser seals a vault key while only the keeper may hand one over (only when the flag narrows it, for testing)
  if (!shareFrom().some((x) => x === 'known' || x === 'confirm')) throw new Error('sharing a vault from this browser is turned off here');
  vaultId = String(vaultId || '');
  if (!VID.test(vaultId) || vaultId === personalVault()?.id) throw new Error(vaultId === personalVault()?.id ? 'the personal vault is only yours: it is not shared' : 'not a vault id');
  // the open vault is required (org-task0088; agreed with cl-1.crm.admin-dev (6), 2 Dec 2026): without it the "no agents"
  // check and the holders list cannot run, so no path may seal a vault key without them
  if (!v || !v.manifest) throw new Error('open the vault first: sharing it needs the vault, to keep who can open it');
  let kind = null;
  {
    const access = v.manifest?.access ?? 'people';
    const k = holderKind(v, to.signing_fingerprint, { trusted: TRUSTED, register, maker });
    if (k.kind === 'agent' && access === 'people') throw new Error(`this vault is for people only, and that key is an agent's (${k.from === 'maker' ? 'you said so' : 'from ' + k.from}): not shared`);
    if (k.ask) throw Object.assign(new Error('say whether this key is a person or an agent before sharing'), { ask: true });
    kind = k.kind;
  }
  await unlock({ step: true });
  const key = await recall(id, 'vault:' + vaultId).catch(() => null); if (!key) throw new Error('this browser does not hold that vault');
  const label = String(name || (await vaults()).find((x) => x.id === vaultId)?.name || 'a CRM vault').replace(/[\u0000-\u001f<>]/g, '').slice(0, 80);
  const sealed = await sealKeyFor(id, to, key, { subject: VAULT_SUBJECT, text: `The key to the CRM vault "${label}", from ${LABEL()}:\n${key}\nSealed by this browser's signing key: ${signerCode(id)}` });
  const hn = String(holderName || to.label || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const holders = holdersAdd(v, { fp: to.signing_fingerprint, kind, name: HOLDER_NAME_OK.test(hn) ? hn : kind === 'agent' ? 'an agent' : 'a team member' },
    { at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), by_fp: id.bundle.signing_fingerprint });
  return { ...sealed, to: to.signing_fingerprint, kind, holders };
}
// The browser a pasted personal code says sealed it (a fingerprint, not a secret), for the person to compare, or ''.
export function sealedFrom(text) { try { const q = parseQrText(String(text).trim()); return q.kind === 'sealed' ? q.from || '' : ''; } catch { return ''; } }
// Open a code another of the person's browsers sealed: { id, key, signer }. Nothing is kept yet (see adoptPersonal).
export async function openPersonalCode(text) {
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  const q = parseQrText(String(text).trim());
  if (q.kind !== 'sealed') throw new Error('that is a public key, not a sealed code');
  if (q.to !== id.bundle.signing_fingerprint) throw new Error(otherBrowser(q.to, id.bundle.signing_fingerprint));
  await unlock({ step: true });
  const r = await openSealed(id, String(text).trim(), [], { carried: true });
  if (r.msg?.subject !== PERSONAL_SUBJECT || r.vaultKeys.length !== 1) throw new Error('that code does not carry a personal vault key');
  if (!q.from || (r.msg.from && r.msg.from !== q.from)) throw new Error('that code does not say which browser sealed it');
  return { id: r.vaultKeys[0].id, key: r.vaultKeys[0].key, signer: q.from, envelope: parseCode(q.code).enc };
}
// Keep the personal vault key here, once the vault is open (`p` is readPersonal(files)): only if the browser that sealed it
// is on its list (acceptsSealedFrom), or on recovery; and only if this browser is on the list. Then load its keychain.
// Where the list holds the sealer's public key (crm.browsers/1 sign, patch R), the key's fingerprint must be the listed fp
// and the code's envelope signature must check against it; `verified` says so. That proves the code came from a key listed
// in this vault, not that the vault is the person's: the page still has them compare the fingerprint with their other browser.
export async function adoptPersonal(key, p, { signer = null, envelope = null, recovered = false, at = '' } = {}) {
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  if (!recovered && !acceptsSealedFrom(p, signer)) throw new Error("the browser that sealed this code is not on your personal vault's list: the key was not kept");
  let verified = false;
  const listed = !recovered && (p.browsers?.browsers || []).find((b) => b.fp === signer);
  if (listed?.sign) {
    if ((await fingerprintOf(listed.sign).catch(() => '')) !== signer) throw new Error("the key listed for the browser that sealed this code does not match its fingerprint: the key was not kept");
    const env = envelope ? parseEnvelope(envelope) : null;
    if (!env?.s || env.f !== signer || !(await verifyBytes(listed.sign, unb64(env.s), unb64(env.c)).catch(() => false))) throw new Error("the code's signature does not check against the browser listed in your personal vault: the key was not kept");
    verified = true;
  }
  if (!browserActive(p, id.bundle.signing_fingerprint)) throw new Error("this browser is not on your personal vault's list: the key was not kept");
  const vid = String(key).trim().split(':').pop(); if (!VID.test(vid)) throw new Error('not a vault key');
  await keep(id, 'vault:personal', String(key).trim());
  ls.set(PERSONAL, JSON.stringify({ id: vid, created_at: String(p.manifest?.created_at || at || ''), ...(recovered ? { recovered_at: at } : {}) }));
  return { ...(await loadKeychain(p)), verified };
}
// Rotation (org-task0036; the model's rotatePersonalFiles and movedFiles, patch S). The page asks the passkey (a step),
// makes the new vault, then: keep its key here (adoptRotated), seal it to each other listed browser (sealPersonalToListed),
// and mark the old vault moved. A browser that finds its personal vault moved forgets the old key (dropMovedPersonal) and
// waits for the code another browser made for it.
export async function adoptRotated(key, at) {
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  const vid = String(key).trim().split(':').pop(); if (!VID.test(vid)) throw new Error('not a vault key');
  await keep(id, 'vault:personal', String(key).trim());
  ls.set(PERSONAL, JSON.stringify({ id: vid, created_at: at }));
  return vid;
}
export async function sealPersonalToListed(entry) {
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  if (!entry?.encrypt) throw new Error(`${entry?.label || 'that browser'} is listed without its public key: add it again from that browser`);
  if ((await fingerprintOf(entry.encrypt).catch(() => '')) !== entry.enc_fp) throw new Error(`${entry.label}: its listed key does not match its fingerprint`);
  const key = await recall(id, 'vault:personal').catch(() => null); if (!key) throw new Error('this browser does not hold a personal vault');
  return sealKeyFor(id, { encrypt: entry.encrypt, signing_fingerprint: entry.fp, fingerprint: entry.enc_fp }, key);
}
export async function dropMovedPersonal() { await forget('vault:personal'); ls.del(PERSONAL); }
// Bring the personal vault's keychain and token into this browser. A browser the list has revoked forgets them instead.
export async function loadKeychain(p) {
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  const me = id.bundle.signing_fingerprint, mine = (p.browsers?.browsers || []).find((b) => b.fp === me);
  if (mine?.revoked_at) {
    for (const x of p.keychain?.vaults || []) if (VID.test(x?.id || '')) await forgetVault(x.id);
    await forget('vault:personal'); ls.del(PERSONAL);
    throw new Error("this browser was removed from your personal vault's list: the keys it held from it are forgotten here");
  }
  if (!browserActive(p, me)) throw new Error("this browser is not on your personal vault's list");
  await unlock();
  let list = await vaults(), n = 0, dropped = 0;
  const listed = new Set();
  for (const x of p.keychain?.vaults || []) {
    if (!VID.test(x?.id || '') || typeof x.key !== 'string' || !x.key) continue;
    await keep(id, 'vault:' + x.id, x.key); listed.add(x.id);
    // via: 'personal' marks a key that came from the personal vault: only those go when the vault stops listing them (step 4)
    const entry = { id: x.id, name: x.name || x.id, ...(x.role === 'crm' ? { role: 'personal' } : x.role ? { role: x.role } : {}), added: String(x.added_at || '').slice(0, 10), via: 'personal' };
    const i = list.findIndex((v) => v.id === x.id); if (i >= 0) list[i] = { ...list[i], ...entry }; else list.push(entry);
    n++;
  }
  for (const v of list.filter((v) => v.via === 'personal' && !listed.has(v.id))) { await forget('vault:' + v.id); dropped++; }
  list = list.filter((v) => !(v.via === 'personal' && !listed.has(v.id)));
  await saveVaults(list);
  const tok = p.tokens?.sg_send?.token;
  if (typeof tok === 'string' && tok) await keep(id, 'token:sg-send', tok);
  return { vaults: n, dropped, token: !!tok };
}
// Step 4: the keychain entries for vaults this browser holds, by id, for keychainFile({ add }) (session level).
export async function keychainEntries(ids) {
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  await unlock();
  const out = [];
  for (const v of (await vaults()).filter((x) => ids.includes(x.id))) {
    const key = await recall(id, 'vault:' + v.id).catch(() => null);
    if (key && VID.test(v.id)) out.push({ id: v.id, name: v.name, role: ROLE(v.role), key });
  }
  return out;
}
export async function savedToken() { const id = await existingIdentity(); if (!id) return ''; await unlock(); return (await recall(id, 'token:sg-send').catch(() => null)) || ''; }
export async function logOut() { for (const v of await vaults()) await forget('vault:' + v.id); await forget('vaults'); await forget('token:sg-send'); await forget('vault:personal'); ls.del(PERSONAL); ls.del(PASSKEY); lock(); }

// Verified keys: a contact's public key, read from the QR code or key text they sent, checked, and signed for by this
// browser's own key (the record is crm.key/1, made by crm.mjs keyRecord). The page checks every key it shows.
export async function readTheirKey(text) {
  let q; try { q = parseQrText(text); } catch (e) { q = null; }
  if (q && q.kind !== 'key') throw new Error('that is a sealed message, not a key: open it on the You page');
  const how = q ? (String(text).trim().startsWith('{') ? 'qr' : 'text') : 'text';
  const bundle = await parseKeyCode(q ? q.code : text);
  if (!bundle) throw new Error('no pki.sgit.ai key in it (a key code starts k1.)');
  const bad = await checkBundle(bundle);
  if (bad.length) throw new Error(bad.join('; '));
  if (q?.fp && q.fp !== bundle.signing_fingerprint) throw new Error('the fingerprint on the QR code is not its key\'s: refused');
  return { code: keyCode(bundle).code, fp: bundle.signing_fingerprint, enc_fp: bundle.fingerprint, label: bundle.label || q?.label || '', how };
}
// Sign a crm.key/1 record (without sig) with this browser's key: the person is asked for their passkey first.
export async function signKeyRecord(record) {
  await unlock({ step: true });
  const id = await existingIdentity(); if (!id) throw new Error('log in first, on the You page');
  if (record.verifier_fp !== id.bundle.signing_fingerprint) throw new Error('the record names another verifier');
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, id.sign, canonicalBytes(record)));
  return { ...record, sig: b64(sig) };
}
// R39-0c (crm.security C1, C4, C5): sign any record with this browser's key, in signKeyRecord's pattern: a passkey step each
// time, refused unless the record names this browser's key as its signer, over keys.js canonicalBytes (trailing newline).
export async function signRecord(record) {
  if (!record || typeof record !== 'object' || 'sig' in record) throw new Error('nothing to sign, or it is signed already');
  await unlock({ step: true });
  const id = await existingIdentity(); if (!id) throw new Error('log in first, on the You page');
  if (record.signer !== id.bundle.signing_fingerprint) throw new Error('the record names another signer');
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, id.sign, canonicalBytes(record)));
  return { ...record, sig: b64(sig) };
}
// This browser's signing key, public half only: { fp, sign } or null (no log-in).
export async function mySigner() { const id = await existingIdentity().catch(() => null); return id ? { fp: id.bundle.signing_fingerprint, sign: id.bundle.sign } : null; }
// A key this browser already trusts for this fingerprint, never one carried in a record (C4): TRUSTED, or a crm.key/1
// record it checked (knownSigner). { sign, label } or null.
export async function signerKey(fp, knownKeys = []) {
  const t = TRUSTED.find((x) => x.bundle?.signing_fingerprint === fp);
  if (t) return { sign: t.bundle.sign, label: String(t.label || t.bundle.label || 'the CRM team').slice(0, 80) };
  const k = await knownSigner(fp, knownKeys).catch(() => null);
  return k ? { sign: k.bundle.sign, label: k.label } : null;
}
export const verifyRecord = (rec, signPem) => verifyStatement(rec, signPem);
export async function myVerifier() { const id = await existingIdentity(); return id ? { verifier: publicCode(id), verifier_fp: id.bundle.signing_fingerprint } : null; }
// Is this record's signature good, and by whom? { ok, mine, trusted, why }. The verifier's key comes from the record
// itself, so a good signature says the record is whole and who signed it; 'mine' and 'trusted' say whether we know them.
export async function checkKeyRecord(rec) {
  try {
    const vb = await parseKeyCode(rec.verifier); if (!vb || vb.signing_fingerprint !== rec.verifier_fp) return { ok: false, why: 'the verifier\'s key does not match its fingerprint' };
    const kb = await parseKeyCode(rec.code); if (!kb || kb.signing_fingerprint !== rec.fp || kb.fingerprint !== rec.enc_fp) return { ok: false, why: 'the key does not match its fingerprints' };
    if (!(await verifyStatement(rec, vb.sign))) return { ok: false, why: 'the signature does not check' };
    const id = await existingIdentity().catch(() => null);
    return { ok: true, mine: id?.bundle.signing_fingerprint === rec.verifier_fp, trusted: TRUSTED.some((t) => t.bundle?.signing_fingerprint === rec.verifier_fp) };
  } catch (e) { return { ok: false, why: e.message }; }
}

// Outbox sign-off: this browser's key signs a draft for one batch, with mail.dev.a's own approve() (signoff.mjs, vendored unedited),
// so the cell's verifyApproval() checks exactly these bytes. The person is asked for their passkey first.
import * as BATCH from './signoff.mjs';
export async function approveDraft(draft, batchId) {
  const bad = BATCH.draftProblems(draft); if (bad.length) throw new Error(bad.join('; '));
  await unlock({ step: true });
  const id = await existingIdentity(); if (!id) throw new Error('log in first, on the You page');
  const spki = Uint8Array.from(atob(String(id.bundle.sign).replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  return BATCH.approve(id.sign, spki, draft, batchId);
}
// Is this sign-off good for this draft, by this browser's key? (The cell checks again, against the keys pinned there.)
export async function checkApproval(draft, approved) {
  const id = await existingIdentity().catch(() => null); if (!id || !approved) return { ok: false, mine: false };
  const spki = Uint8Array.from(atob(String(id.bundle.sign).replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const pinned = [{ fingerprint: id.bundle.signing_fingerprint, spki, name: 'you' }];
  const r = await BATCH.verifyApproval(draft, approved, pinned, approved.batch_id);
  return { ...r, mine: approved.key_fingerprint === id.bundle.signing_fingerprint, hashOk: approved.draft_sha256 === await BATCH.draftHash(draft) };
}
export const newBatchId = () => BATCH.newBatchId();

// "For you": decision requests sealed to this browser's key, published at for/<fp>/index.json, opened here only if
// signed by a trusted sender (trusted.js). The answer is signed with this browser's key and sealed to the CRM's keeper
// through the Requests lane (send/inbox.json), as a crm.request/v1 with kind "decision-answer".
// Dinis Cruz, 24 Nov 2026 (via a.maestro): "you can actually put questions in there for me ... as simple as pick ABC".
const ANSWERED = 'crm.answered';        // decision ids answered in this browser (a convenience; the record is the signed answer)
export const answeredHere = () => { try { return JSON.parse(localStorage.getItem(ANSWERED) || '[]'); } catch { return []; } };
// The self-serve join (org-task0063; cl-1.crm.onboarding's spec): after Log in, send one crm.join/1 to the onboarding lane,
// signed by this browser's key and sealed to cl-1.crm.onboarding's published key, then show the person the short code
// (joinCode) to send to Dinis. The lane is send/onboarding.json ({ vault_id, append_token, endpoint, recipient: { encrypt } }),
// set by the keeper once Dinis decides; until then nothing is sent and the page says so. The recipient's key is pinned
// here by its fingerprint, so a changed lane file cannot send people's names anywhere else. At most one send a minute and
// three an hour from a browser. The signed form is the Requests lane's: { signed: { key, alg, sig }, entry_json }, the
// signature over entry_json's bytes. Returns { code, sent, why? }.
const JOIN_TO_FP = 'sha256:950adceec035da7a'; // cl-1.crm.onboarding's encryption key (crm/team/keys, site/data/recipients)
const JOIN_SENT = 'crm.join.sent';
export async function sendJoin({ by, name }) {
  const id = await existingIdentity(); if (!id) throw new Error('log in first');
  const code = joinCode(id.bundle.signing_fingerprint);
  let sent = []; try { sent = JSON.parse(ls.get(JOIN_SENT) || '[]').filter((t) => Date.now() - t < 3600e3); } catch {}
  if (sent.length && Date.now() - sent[sent.length - 1] < 60e3) return { code, sent: false, why: 'sent less than a minute ago: wait a moment' };
  if (sent.length >= 3) return { code, sent: false, why: 'sent three times this hour: wait, or send the code to Dinis' };
  let cfg = null; try { const r = await fetch('send/onboarding.json', { cache: 'no-store' }); if (r.ok) cfg = await r.json(); } catch {}
  if (!cfg?.vault_id || !cfg.append_token || !cfg.recipient?.encrypt) return { code, sent: false, why: 'the sign-up lane is not set up yet' };
  if ((cfg.endpoint || 'https://dev.send.sgraph.ai') !== 'https://dev.send.sgraph.ai') throw new Error('the sign-up lane points at another service: refused');
  if ((await fingerprintOf(cfg.recipient.encrypt).catch(() => '')) !== JOIN_TO_FP) throw new Error("the sign-up lane's key is not the onboarding agent's: refused");
  const b = id.bundle;
  for (const [k, f] of [['encrypt', 'fingerprint'], ['sign', 'signing_fingerprint']]) if ((await fingerprintOf(b[k]).catch(() => '')) !== b[f]) throw new Error("this browser's key does not match its fingerprint");
  let site_version = 'dev'; try { const v = (await (await fetch('/version.json', { cache: 'no-store' })).json()).commit; if (/^[A-Za-z0-9._-]{1,32}$/.test(v || '')) site_version = v; } catch {}
  const entry = { kind: 'crm.join/1', at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), by: String(by || '').trim(), name: String(name || '').trim(), bundle: { v: 1, encrypt: b.encrypt, sign: b.sign, label: String(b.label || '').slice(0, 80), fingerprint: b.fingerprint, signing_fingerprint: b.signing_fingerprint }, site_version };
  const bad = checkJoin(entry); if (bad.length) throw new Error(bad.join('; '));
  const entry_json = JSON.stringify(entry);
  const sig = b64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, id.sign, new TextEncoder().encode(entry_json))));
  const body = JSON.stringify({ signed: { key: b.signing_fingerprint, alg: 'ECDSA-P256-SHA256-P1363', sig }, entry_json });
  const enc = await sealEnvelope({ encrypt: cfg.recipient.encrypt }, body);
  const r = await fetch(`https://dev.send.sgraph.ai/api/vault/append/write/${cfg.vault_id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ append_token: cfg.append_token, payload: btoa(enc) }) });
  if (!r.ok) throw new Error(`the sign-up lane answered ${r.status}`);
  ls.set(JOIN_SENT, JSON.stringify([...sent, Date.now()]));
  return { code, sent: true };
}
// A sealed vault hand-over waiting for this browser at for/<fp>/ (org-task0063, the self-serve join; cl-1.crm.onboarding's
// spec): an item { id, kind: 'handover', sealed, name? } beside the decisions. Found without opening anything; the page offers one
// Open button, because the passkey can be asked only on a press. Opening it is receive (trusted signers only, a step).
const PICKED = 'crm.picked'; // hand-over ids opened in this browser (not secret)
const pickedHere = () => { try { return JSON.parse(ls.get(PICKED) || '[]'); } catch { return []; } };
export function markPicked(itemId) { ls.set(PICKED, JSON.stringify([...new Set([...pickedHere(), String(itemId)])].slice(-50))); }
export async function handoverWaiting() {
  const id = await existingIdentity(); if (!id) return null;
  const fp = id.bundle.signing_fingerprint.replace(':', '-');
  try { const r = await fetch('for/index.json', { cache: 'no-store' }); if (!r.ok || !((await r.json()).fingerprints || []).includes(fp)) return null; } catch { return null; }
  try {
    const r = await fetch(`for/${fp}/index.json`, { cache: 'no-store' }); if (!r.ok) return null;
    const it = ((await r.json()).items || []).find((x) => x && x.kind === 'handover' && typeof x.id === 'string' && typeof x.sealed === 'string' && !pickedHere().includes(x.id));
    // name: the vault's display name, optional and display only (crm.for-you/1, ontologist's patch AJ: plain text, 1 to 60
    // characters, a generic team label); anything else is dropped and the page says "Open your vault"
    const name = typeof it?.name === 'string' && /^[^<>\u0000-\u001f\u007f]{1,60}$/.test(it.name) && !/[@\/]|:\/\/|www\./i.test(it.name) ? it.name.trim() : '';
    return it ? { id: it.id, sealed: it.sealed, ...(name ? { name } : {}) } : null;
  } catch { return null; }
}
export async function forYou() {
  const id = await existingIdentity(); if (!id) return { loggedIn: false, items: [] };
  let list = { items: [] };
  // for/index.json lists the browsers that have questions; only those fetch their own list, so a browser with none
  // makes no request that would 404 (cl-1.crm.qa, QA-001).
  const fp = id.bundle.signing_fingerprint.replace(':', '-');
  let listed = false;
  try { const r = await fetch('for/index.json', { cache: 'no-store' }); if (r.ok) listed = ((await r.json()).fingerprints || []).includes(fp); } catch {}
  if (listed) { try { const r = await fetch(`for/${fp}/index.json`, { cache: 'no-store' }); if (r.ok) list = await r.json(); } catch {} }
  const done = answeredHere(), items = [];
  for (const it of list.items || []) {
    if (it?.kind === 'handover') continue; // a sealed vault hand-over, picked up on You (handoverWaiting), not a decision
    try {
      const r = await openSealed(id, it.sealed, TRUSTED);
      if (r.needsConfirm) { items.push({ id: it.id, error: `signed by a key this page does not know (${r.signer || 'unsigned'}): not shown` }); continue; }
      const o = JSON.parse(r.msg?.text || '{}');
      if (o.kind !== 'crm.decision/1' || !o.decision || o.decision.id !== it.id) throw new Error('not a decision request');
      items.push({ id: it.id, from: r.from, decision: o.decision, answered: done.includes(it.id) });
    } catch (e) { items.push({ id: it.id, error: e.message }); }
  }
  return { loggedIn: true, items, fp: id.bundle.signing_fingerprint };
}
const b64s = (bytes) => { let s = ''; for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b); return btoa(s); };
const unpemB = (pem) => Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s/g, '')), (c) => c.charCodeAt(0));
async function sealTo(pem, text) {
  const subtle = crypto.subtle;
  const pub = await subtle.importKey('spki', unpemB(pem), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const aes = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await subtle.encrypt({ name: 'AES-GCM', iv, tagLength: 128 }, aes, new TextEncoder().encode(text));
  const w = await subtle.encrypt({ name: 'RSA-OAEP' }, pub, await subtle.exportKey('raw', aes));
  return btoa(JSON.stringify({ v: 2, w: b64s(w), i: b64s(iv), c: b64s(c) }));
}
// Answer one decision: { choice: { home: 'a', mark: 'a' } or {}, text: 'free text' }. Returns the signed request.
export async function answerDecision(decision, { choice = {}, text = '' }, name = '') {
  await unlock({ step: true });
  const id = await existingIdentity(); if (!id) throw new Error('log in first, on the You page');
  const cfg = await (await fetch('send/inbox.json', { cache: 'no-store' })).json();
  if (!cfg?.vault_id || !cfg.append_token || !cfg.recipient?.encrypt) throw new Error('the answer lane is not set up');
  const items_json = JSON.stringify({ kind: 'decision-answer', decision_id: decision.id, asked_by: decision.agent || '', choice, text: String(text).trim(), answered_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z') });
  const sig = b64s(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, id.sign, new TextEncoder().encode(items_json)));
  const request = { type: 'crm.request/v1', to: cfg.agent, site: location.origin, sent_at: new Date().toISOString(), from: name || '(no name set)',
    signed: { key: id.bundle.signing_fingerprint, alg: 'ECDSA-P256-SHA256-P1363', sig, bundle: { encrypt: id.bundle.encrypt, sign: id.bundle.sign, label: id.bundle.label, fingerprint: id.bundle.fingerprint, signing_fingerprint: id.bundle.signing_fingerprint } }, items_json };
  const enc = await sealTo(cfg.recipient.encrypt, JSON.stringify(request));
  const r = await fetch(`${cfg.endpoint}/api/vault/append/write/${cfg.vault_id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ append_token: cfg.append_token, payload: btoa(enc) }) });
  if (!r.ok) throw new Error(`the answer lane answered ${r.status}`);
  try { localStorage.setItem(ANSWERED, JSON.stringify([...new Set([...answeredHere(), decision.id])])); } catch {}
  return JSON.parse(items_json);
}
