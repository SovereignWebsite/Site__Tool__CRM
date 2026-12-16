// Read a vault in this browser through sgit's own vault library (SGSend, SGVault, SGVaultCrypto:
// the Email Cell's pinned copy, vendor/sg-vault/v0.2.3, loaded from this site). Read only: the CRM
// writes nothing yet. Accepts a vault key (sgit_private_vault_...) or a read key
// (sgit_private_read_... / sgit_public_read_...:<id>). Keys stay in memory unless the person asks
// to remember them, and then only sealed to this browser's own key (pki.js keep/recall).
// By crm.dev.a@AgentiCCells.dinis, 2026-11-23. Apache-2.0.
import { WRITABLE_SCHEMAS } from './crm.mjs';
import * as CACHE from './vault-cache.mjs'; // C1: this browser's sealed copy of a vault
import { UNREAD } from './writeresult.mjs'; // PR #4 review: a read that fails is unknown, never "not there"

export const ENDPOINT = 'https://dev.send.sgraph.ai';
const lib = () => {
  if (typeof SGVault === 'undefined' || typeof SGSend === 'undefined') throw new Error('the vault library did not load');
  return { SGSend, SGVault, SGVaultCrypto };
};

// What a pasted key is, without opening anything: 'read', 'vault' or null.
export function keyKind(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  const { SGVaultCrypto } = lib();
  if (SGVaultCrypto.parseReadOnlyCredential(s)) return 'read';
  if (/^(sgit_private_vault_)?[a-z0-9]{16,64}:[a-z0-9]{4,32}$/.test(s)) return 'vault';
  return null;
}

export async function openVault(key) {
  const { SGSend, SGVault, SGVaultCrypto } = lib();
  const send = new SGSend({ endpoint: ENDPOINT, token: '' });
  const s = String(key).trim();
  const ro = SGVaultCrypto.parseReadOnlyCredential(s);
  if (ro) {
    const c = await SGVaultCrypto.deriveReadOnlyCreds(ro.vaultId, ro.readKeyHex);
    return SGVault.openReadOnly(send, c.vaultId, c.readKeyB64, c.refFileId);
  }
  const branch = 'crm-' + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
  return SGVault.open(send, SGVaultCrypto.stripKeyPrefix(s), { cloneBranch: branch });
}

const TEXT = /\.(json|md)$/;
// Run fn over items, `pool` at a time; resolves when all are done.
async function inPool(items, pool, fn) {
  let next = 0;
  async function worker() { while (next < items.length) { const i = next++; await fn(items[i], i); } }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(pool, items.length)) }, worker));
}
// Every .json and .md file in the vault, as { 'path/in/vault': text }. Stops at `limit` files.
// Fast (org-task0034, QA-005 by cl-1.crm.qa: reading one object at a time took 35 to 40 s for m330f3fd): the folders load a
// level at a time and the files are read `pool` at a time. Where the pinned vault library (v0.2.3) offers it, each level's
// trees and then all the file blobs are first fetched with its object store's batchLoad (50 objects a request, `batches` such
// requests at a time), which fills the library's in-memory cache of immutable objects, so loadSubTreeOnDemand and getFile
// are served from it. Without it,
// the same reads go one object a request, pooled. The map's order is the depth-first walk's, as before.
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026.
const BATCH = 50; // the vault service's batch size, as the library chunks it
// C1 (vault-cache.mjs): `reuse` is this browser's copy, { files, blobs }: a file whose blob id is unchanged is taken from it, not
// read; `blobsOut` receives each file's blob id, for the next copy.
export async function readAll(vault, { limit = 20000, onProgress, pool = 12, batches = 4, reuse = null, blobsOut = null } = {}) {
  const dec = new TextDecoder();
  const store = vault._objectStore && typeof vault._objectStore.batchLoad === 'function' ? vault._objectStore : null;
  const node = (path) => { try { return typeof vault._findNode === 'function' ? vault._findNode(path) : null; } catch { return null; } };
  // The library's batchLoad sends its 50-object chunks one after another, about 1.1 s each for m330f3fd (cl-1.crm.qa,
  // 1 Dec: 11 to 12 s to open, 9 chunks); so the chunks go `batches` at a time here, each its own batchLoad call.
  const prefetch = async (ids) => {
    if (!store || !ids.length) return;
    const unique = [...new Set(ids)], chunks = [];
    for (let i = 0; i < unique.length; i += BATCH) chunks.push(unique.slice(i, i + BATCH));
    await inPool(chunks, batches, async (c) => { try { await store.batchLoad(c); } catch { /* the reads below fetch them one by one */ } });
  };
  const childPath = (path, name) => (path === '/' ? '' : path) + '/' + name;
  const folders = (path) => (vault.listFolder(path) || []).filter((e) => e.type === 'folder').map((e) => childPath(path, e.name));
  // 1. folders, a level at a time
  let level = ['/'];
  while (level.length) {
    const toLoad = level.filter((p) => vault.needsLoading(p));
    await prefetch(toLoad.map((p) => node(p)?._tree_id).filter(Boolean));
    await inPool(toLoad, pool, (p) => vault.loadSubTreeOnDemand(p));
    level = level.flatMap(folders);
  }
  // 2. the files, depth first
  const want = [];
  (function walk(path) {
    for (const e of vault.listFolder(path) || []) {
      const child = childPath(path, e.name);
      if (e.type === 'folder') { walk(child); continue; }
      if (!TEXT.test(e.name)) continue;
      if (want.length >= limit) throw new Error(`more than ${limit} files: open a smaller vault`);
      const key = child.slice(1), blob = node(path)?.children?.[e.name]?.blob_id || null;
      if (blobsOut && blob) blobsOut[key] = blob;
      const kept = blob && reuse?.blobs?.[key] === blob && typeof reuse.files?.[key] === 'string' ? reuse.files[key] : null;
      want.push({ folder: path, name: e.name, key, kept });
    }
  })('/');
  // 3. their blobs (large ones are left to getFile's own path), then the reads
  await prefetch(want.filter((w) => w.kept == null).map((w) => node(w.folder)?.children?.[w.name]).filter((f) => f && f.blob_id && (f.size || 0) <= 4 * 1024 * 1024).map((f) => f.blob_id));
  const texts = new Array(want.length);
  let done = 0;
  await inPool(want, pool, async (w, i) => {
    if (w.kept != null) { texts[i] = w.kept; return; }
    const bytes = await vault.getFile(w.folder, w.name);
    texts[i] = typeof bytes === 'string' ? bytes : dec.decode(bytes);
    if (onProgress && ++done % 25 === 0) onProgress(done);
  });
  const out = {};
  want.forEach((w, i) => { out[w.key] = texts[i]; });
  return out;
}

// C1: read a vault through this browser's copy (vault-cache.mjs). The head was read live by openVault; the copy is used
// whole only when it was made at that same head, else only the changed files are read. `store` null: a full read, as before.
// Returns { files, blobs, head, how: 'copy' | 'changes' | 'full' }; the caller decides whether to keep a new copy.
// `fresh`: read the vault in full whatever the copy holds ("Read again from the vault"); `tags`: { keyTag, idTag } (vault-cache.mjs).
export async function readWithCopy(vault, vaultId, { store = null, onProgress, load = CACHE.load, tags = {}, fresh = false } = {}) {
  const head = typeof vault?._headCommitId === 'string' ? vault._headCommitId : null;
  const copy = store && head && !fresh ? await load(store, vaultId, tags).catch(() => null) : null;
  if (copy && copy.head === head) return { files: copy.files, blobs: copy.blobs, head, how: 'copy' };
  const blobs = {};
  const files = await readAll(vault, { onProgress, reuse: copy, blobsOut: blobs });
  return { files, blobs, head, how: copy ? 'changes' : 'full' };
}

// A CRM vault and, if its records point at a separate mail twin, that twin: merged into one map
// for crm.mjs readVault. The twin's own files come first; the CRM vault adds crm/ (and anything
// else it holds) on top. Returns { files, crmManifest, twinId, crmId, warnings }.
export function merge(crmFiles, twinFiles = null) {
  const warnings = [];
  const crmManifest = crmFiles['manifest.json'] ? JSON.parse(crmFiles['manifest.json']) : null;
  if (!twinFiles) return { files: crmFiles, crmManifest, warnings };
  const files = { ...twinFiles };
  for (const [p, t] of Object.entries(crmFiles)) if (p !== 'manifest.json' && p !== 'README.md') files[p] = t;
  return { files, crmManifest, warnings };
}

// The CRM writes only to a vault that says it is a CRM vault (its manifest), that was opened with a
// key that can write, and never to the mail twin. Returns a reason, or null when writing is allowed.
export const CRM_SCHEMAS = WRITABLE_SCHEMAS; // the writable ones of crm.mjs's VAULT_SCHEMAS (org-task0021)
export function whyNotWritable(vault, manifest, { isTwin = false } = {}) {
  if (isTwin) return 'that is the mail twin: the CRM never writes to it';
  if (!vault) return 'no CRM vault is open';
  if (!vault.writable) return 'the CRM vault was opened with a read key';
  if (!manifest || !CRM_SCHEMAS.includes(manifest.schema)) return "the vault's manifest does not mark it as a CRM vault";
  return null;
}

export function randomPassphrase(n = 24) {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789', out = [];
  while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 252 && out.length < n) out.push(abc[b % 36]);
  return out.join('');
}

// Make a new CRM vault on the vault service, with the person's access token, and write its first
// files in one commit. Returns { vault, key }: the key is shown to the person once, to keep.
export async function createCrmVault(token, files, { name = 'CRM', description = 'A CRM vault, made by the CRM tool site' } = {}) {
  const { SGSend, SGVault } = lib();
  const vault = await SGVault.create(new SGSend({ endpoint: ENDPOINT, token }), randomPassphrase(), { name, description });
  await writeFiles(vault, token, files);
  return { vault, key: 'sgit_private_' + 'vault_' + vault.getVaultKey() };
}

async function ensureFolder(vault, folder) {
  let at = '';
  for (const part of folder.split('/').filter(Boolean)) {
    const parent = at || '/';
    at += '/' + part;
    if (vault.needsLoading(parent)) await vault.loadSubTreeOnDemand(parent);
    if (!vault.listFolder(at)) await vault.createFolder(at);
    else if (vault.needsLoading(at)) await vault.loadSubTreeOnDemand(at);
  }
}

async function publish(vault) {
  if (vault._refManager.lastRawRef(vault._refFileId) === undefined) await vault.getBehindCount();
  try { await vault.pushIfMatch(); return; } catch (e) { if (e.code !== 'ECAS') throw e; }
  const theirs = await vault._refManager.readRef(vault._refFileId);
  const r = await vault.merge(theirs, { publish: false });
  if (r.conflicts.length) throw new Error('conflicts: ' + r.conflicts.join(', '));
  await vault.pushIfMatch();
}

// Write files, [{ path, text }] (text null removes the file), then publish with compare-and-swap,
// merging if someone published first, as the Email Cell's vault.js does. New files go in one commit;
// changed and removed files are one commit each (the library names them: "Add", "Edit", "Remove").
// The access token is used for this call only.
export async function writeFiles(vault, token, files) {
  vault._sgSend.token = token || '';
  try {
    const split = (p) => { const parts = p.split('/'); const name = parts.pop(); return { folder: '/' + parts.join('/'), name }; };
    const exists = ({ folder, name }) => (vault.listFolder(folder) || []).some((e) => e.name === name && e.type === 'file');
    const fresh = [], other = [];
    for (const f of files) {
      const at = split(f.path);
      if (f.text == null) { if (vault.needsLoading(at.folder)) await vault.loadSubTreeOnDemand(at.folder); if (!exists(at)) throw new Error(`nothing to remove at ${f.path}`); other.push({ ...f, ...at }); continue; }
      await ensureFolder(vault, at.folder);
      (exists(at) ? other : fresh).push({ ...f, ...at });
    }
    if (fresh.length) await vault.addFiles(fresh.map((f) => ({ folderPath: f.folder, fileName: f.name, fileData: new TextEncoder().encode(f.text) })));
    for (const f of other) {
      if (f.text == null) await vault.removeFile(f.folder, f.name);
      else await vault.updateFile(f.folder, f.name, new TextEncoder().encode(f.text));
    }
    await publish(vault);
  } finally { vault._sgSend.token = ''; }
}

// Before a write (R17 S4, no silent overwrite): has anyone published to the vault since this page opened it? If so,
// fast-forward to the newest version (this page has no unpublished commits of its own at this point) and read the
// given paths, { behind, now: { path: text | null } }, so the page can compare them with what it showed. Behind 0:
// { behind: 0, now: null } and nothing is read.
// pull() moves this browser's clone ref on the server, so it needs the access token (R32, cl-2.crm.qa: without it the
// service answers 401). Any failure throws: the caller stops the write (it never reads a failure as "nothing changed").
export async function freshen(vault, paths, token = '') {
  if (!vault?.writable || typeof vault.getBehindCount !== 'function') return { behind: 0, now: null };
  const behind = await vault.getBehindCount();
  if (!behind) return { behind: 0, now: null };
  if (vault._sgSend) vault._sgSend.token = token || '';
  try { await vault.pull(); } finally { if (vault._sgSend) vault._sgSend.token = ''; }
  const now = await readBack(vault, paths.map((path) => ({ path })));
  // A file the check could not read stops the write (R32: a failed check is never read as "nothing changed").
  const unread = Object.keys(now).filter((p) => now[p] === UNREAD);
  if (unread.length) throw new Error(`the vault could not be read back for ${unread.join(', ')}`);
  return { behind, now };
}

// After a write: read the written paths back from the vault, { path: text | null | UNREAD } (null: not there; UNREAD: it
// could not be read, never taken as not there), so the page can say whether it went through (writeresult.mjs). Reads only.
export async function readBack(vault, files) {
  const dec = new TextDecoder(), out = {};
  for (const f of files) {
    const parts = f.path.split('/'), name = parts.pop(), folder = '/' + parts.join('/');
    try {
      // Each folder on the way down may be unloaded (always so right after a pull): load them in order (R32).
      let at = '';
      for (const part of ['', ...folder.split('/').filter(Boolean)]) { at = part ? `${at}/${part}` : '/'; if (vault.needsLoading?.(at)) await vault.loadSubTreeOnDemand(at); }
      const there = (vault.listFolder(folder) || []).some((e) => e.name === name && e.type === 'file');
      if (!there) { out[f.path] = null; continue; }
      const bytes = await vault.getFile(folder, name);
      out[f.path] = typeof bytes === 'string' ? bytes : dec.decode(bytes);
    } catch { out[f.path] = UNREAD; }
  }
  return out;
}

// One file: kept for callers that write a single link.
export const writeOne = (vault, token, path, text) => writeFiles(vault, token, [{ path, text }]);
