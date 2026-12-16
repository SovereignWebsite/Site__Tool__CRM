// C1: this browser's copy of a vault's files, so a reload does not read the whole vault again (Dinis, 15 Dec 2026: "this
// can't be every time I reload the page ... caching ... local storage using a per-device PKI key, where we use web crypto to
// create the keys, and the private key is never exposed").
// - The device key is an AES-GCM 256 key made here with WebCrypto, extractable false, kept as a CryptoKey in IndexedDB: the
//   page can ask the browser to use it, but nothing can read or export it. Plainly (crm.security C1 rule 1): that stops a
//   script reading the key, not using it; the copy is protected like this browser's profile, the same as the vault keys
//   this browser already keeps (each of which opens the whole vault). The page says so (PROFILE_LINE).
// - Each vault's copy is { path: text } plus each file's blob id, sealed with that key. The vault id and the head commit it
//   was read at are bound in as additional data, with a tag of the key that opened it and of this browser's identity, so a
//   copy moved to another vault, head, key or identity does not open. The paths are inside the sealed text, so no file can
//   be moved to another path. A copy not used for 30 days is removed when next looked at.
// - The head is always read live from the vault first (vault.js openVault). Same head: the copy is used. Moved head: only
//   files whose blob id changed are read (vault.js readAll's reuse). Any failure to open the copy: it is thrown away and the
//   vault is read in full, as before.
// - Kept only for a vault this browser remembers, never for the demo or a confidential vault, never above MAX_BYTES.
// By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.

export const DB = 'crm-vault-cache';
export const MAX_BYTES = 50 * 1024 * 1024;
export const MAX_IDLE_MS = 30 * 24 * 3600 * 1000;
export const OFF_KEY = 'crm.vault-copy.off'; // localStorage: "1" = never keep a copy on this browser
export const PROFILE_LINE = "The copy is sealed with a key this browser cannot export; it is protected like this browser's profile, as are the vault keys kept here.";
const STORE = 'copies', DEVICE_KEY = 'device-key', V = 2;
const aad = (vaultId, head, keyTag, idTag) => new TextEncoder().encode(`crm-vault-cache/${V}|${vaultId}|${head}|${keyTag}|${idTag}`);
// A short tag of a secret or name (SHA-256, 16 hex): binds the copy to the key that opened it without keeping the key.
export async function tagOf(text, subtle = globalThis.crypto.subtle) {
  const h = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode('crm-vault-cache tag|' + String(text))));
  return Array.from(h.slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}
export const isOff = (ls) => { try { return ls?.getItem(OFF_KEY) === '1'; } catch { return false; } };
export const setOff = (ls, off) => { try { if (off) ls.setItem(OFF_KEY, '1'); else ls.removeItem(OFF_KEY); } catch {} };
const recordKey = (vaultId) => 'vault:' + vaultId;

// A small IndexedDB key-value store. Tests pass their own { get, put, del, keys }.
export function idbStore(idb = globalThis.indexedDB) {
  const open = () => new Promise((res, rej) => {
    const r = idb.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const run = async (mode, fn) => {
    const db = await open();
    try {
      return await new Promise((res, rej) => {
        const tx = db.transaction(STORE, mode), q = fn(tx.objectStore(STORE));
        tx.oncomplete = () => res(q?.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
      });
    } finally { db.close(); }
  };
  return {
    get: (k) => run('readonly', (s) => s.get(k)),
    put: (k, v) => run('readwrite', (s) => s.put(v, k)),
    del: (k) => run('readwrite', (s) => s.delete(k)),
    keys: () => run('readonly', (s) => s.getAllKeys()),
  };
}

// This browser's device key: made once, never extractable.
export async function deviceKey(store, subtle = globalThis.crypto.subtle) {
  const have = await store.get(DEVICE_KEY);
  if (have && have.type === 'secret' && have.extractable === false) return have;
  const key = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await store.put(DEVICE_KEY, key);
  return key;
}

// May this vault have a copy here? Returns null when yes, or the reason it may not.
export function whyNoCopy({ remembered, demo, manifest, off = false } = {}) {
  if (off) return 'this browser is set to keep no copy';
  if (demo) return 'the demo is not kept';
  if (!remembered) return 'this browser does not remember the vault';
  if (manifest?.confidential === true) return 'a confidential vault is never kept';
  return null;
}

// Keep a copy: { vaultId, head, files: { path: text }, blobs: { path: blob id } }. Returns true when kept; a copy too
// large is not kept (and an older one is removed).
export async function save(store, { vaultId, head, files, blobs, keyTag, idTag }, { subtle = globalThis.crypto.subtle, now = () => new Date() } = {}) {
  if (!vaultId || !head || !keyTag || !idTag) return false;
  const plain = new TextEncoder().encode(JSON.stringify({ v: V, files, blobs }));
  if (plain.byteLength > MAX_BYTES) { await store.del(recordKey(vaultId)); return false; }
  const key = await deviceKey(store, subtle);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const sealed = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(vaultId, head, keyTag, idTag) }, key, plain);
  const at = now().toISOString();
  await store.put(recordKey(vaultId), { v: V, vaultId, head, iv, sealed: new Uint8Array(sealed), saved: at, used: at });
  return true;
}

// Open the copy of a vault, or null when there is none or it does not open (then it is removed).
// Returns { head, files, blobs, saved }.
export async function load(store, vaultId, { keyTag, idTag, subtle = globalThis.crypto.subtle, now = () => new Date() } = {}) {
  let rec;
  try { rec = await store.get(recordKey(vaultId)); } catch { return null; }
  if (!rec) return null;
  try {
    if (rec.v !== V || rec.vaultId !== vaultId || typeof rec.head !== 'string') throw new Error('not a copy of this vault');
    if (!(now() - Date.parse(rec.used || rec.saved) < MAX_IDLE_MS)) throw new Error('not used for 30 days');
    const key = await store.get(DEVICE_KEY);
    if (!key) throw new Error('no device key');
    const plain = await subtle.decrypt({ name: 'AES-GCM', iv: rec.iv, additionalData: aad(vaultId, rec.head, keyTag, idTag) }, key, rec.sealed);
    const body = JSON.parse(new TextDecoder().decode(plain));
    if (body.v !== V || !body.files || typeof body.files !== 'object' || !body.blobs || typeof body.blobs !== 'object') throw new Error('not a copy');
    await store.put(recordKey(vaultId), { ...rec, used: now().toISOString() }).catch(() => {}); // the 30 days count from the last use
    return { head: rec.head, files: body.files, blobs: body.blobs, saved: rec.saved };
  } catch {
    await store.del(recordKey(vaultId)).catch(() => {});
    return null;
  }
}

// Forget one vault's copy, or every copy (the device key stays: it holds nothing on its own).
export async function clear(store, vaultId = null) {
  if (vaultId) return store.del(recordKey(vaultId));
  for (const k of (await store.keys()) || []) if (String(k).startsWith('vault:')) await store.del(k);
}

// The quiet line on an open vault (never a silent stale view): how it was read.
export function readLine(how, at) {
  const t = at ? new Date(at).toISOString().slice(11, 16) + ' UTC' : '';
  if (how === 'copy') return `Opened from this browser's copy, checked against the vault at ${t}.`;
  if (how === 'changes') return `Opened from this browser's copy and the changes since, checked against the vault at ${t}.`;
  return '';
}
