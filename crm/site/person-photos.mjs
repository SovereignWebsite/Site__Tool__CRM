// F5, P2 (Dinis, 15 Dec 2026): a person's pictures on their page (badge photos named by a day record's source.photo, and the
// pictures in their day folders, carousel/ too). Read from the open vault only when the page is opened, never at load, never
// kept, never sent anywhere: shown as blob: URLs (the CSP's img-src allows blob:) and revoked when the page is left. Only
// png, jpeg, webp and gif whose first bytes say so; at most 5 MB each and 20 a page. SVG is listed by name, never drawn.
// By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026. Apache-2.0.
export const PICTURE_MAX = 5 * 1024 * 1024, PICTURES_PER_PAGE = 20;
const IMAGE = /\.(png|jpe?g|webp|gif)$/i;

// The kind of picture from its first bytes, or '' when they are not one we show.
export function pictureType(b) {
  if (!b || b.length < 12) return '';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return '';
}

async function loadDown(vault, folder) {
  let at = '';
  for (const part of ['', ...folder.split('/').filter(Boolean)]) { at = part ? `${at}/${part}` : '/'; if (vault.needsLoading?.(at)) await vault.loadSubTreeOnDemand(at); }
}

// Picture paths in one person's day folder, subfolders too (the reader loads only .json and .md, so these are listed here).
export async function listPictures(vault, base) {
  const out = [], walk = async (rel, depth) => {
    const folder = '/' + (base + rel).replace(/\/$/, '');
    await loadDown(vault, folder);
    for (const e of vault.listFolder(folder) || []) {
      if (e.type === 'folder' && depth < 2) await walk(`${rel}${e.name}/`, depth + 1);
      else if (e.type === 'file' && IMAGE.test(e.name)) out.push(base + rel + e.name);
    }
  };
  try { await walk('', 0); } catch { /* a folder that cannot be listed shows no pictures */ }
  return out.sort();
}

// One picture: { path, bytes, type } or { path, problem } in plain words.
export async function readPicture(vault, path) {
  const parts = path.split('/'), name = parts.pop(), folder = '/' + parts.join('/');
  try {
    await loadDown(vault, folder);
    const e = (vault.listFolder(folder) || []).find((x) => x.name === name && x.type === 'file');
    if (!e) return { path, problem: 'It is not in the vault' };
    // crm.security C2: a listing with no size (or not a number) is never read, so the cap holds before any bytes are fetched.
    if (!Number.isFinite(e.size) || e.size < 0) return { path, problem: 'Its size is not known, so it is not shown' };
    if (e.size > PICTURE_MAX) return { path, problem: 'It is larger than 5 MB, so it is not shown' };
    let b = await vault.getFile(folder, name);
    if (typeof b === 'string') return { path, problem: 'It is not a picture' };
    b = b instanceof Uint8Array ? b : new Uint8Array(b);
    if (b.length > PICTURE_MAX) return { path, problem: 'It is larger than 5 MB, so it is not shown' };
    const type = pictureType(b);
    return type ? { path, bytes: b, type } : { path, problem: 'It is not a picture we show (png, jpeg, webp or gif)' };
  } catch { return { path, problem: 'It could not be read' }; }
}

// The pictures for a dossier (personDossier): each day's record photo first, then the pictures in their folders, newest day
// first, no path twice, at most PICTURES_PER_PAGE (the rest said as a count).
export async function picturePaths(vault, dossier) {
  const out = [];
  for (const d of dossier?.days || []) {
    if (d.photo) out.push({ day: d.day, path: d.photo, badge: true });
    for (const p of await listPictures(vault, d.path)) out.push({ day: d.day, path: p, badge: false });
  }
  const seen = new Set(), uniq = out.filter((x) => !seen.has(x.path) && seen.add(x.path));
  return { list: uniq.slice(0, PICTURES_PER_PAGE), more: Math.max(0, uniq.length - PICTURES_PER_PAGE) };
}

// Fill the page's #person-pictures section. Returns the blob: URLs made, for the caller to revoke when the page is left.
// stillHere() stops it if the reader moved on meanwhile.
export async function fillPictures(root, vault, dossier, { URL: U = globalThis.URL, stillHere = () => true } = {}) {
  const urls = [], box = root?.querySelector('#person-pictures');
  if (!box) return urls;
  const say = box.querySelector('.pictures-status'), list = box.querySelector('.pictures');
  if (!vault) { say.textContent = 'Pictures show when you open the vault itself (not in the demo).'; return urls; }
  say.textContent = 'Reading their pictures from the vault…';
  const { list: paths, more } = await picturePaths(vault, dossier);
  if (!stillHere()) return urls;
  if (!paths.length) { say.textContent = 'No pictures of them in the vault.'; return urls; }
  let shown = 0;
  for (const x of paths) {
    const r = await readPicture(vault, x.path);
    if (!stillHere()) break;
    const li = document.createElement('li'), cap = document.createElement('figcaption'), fig = document.createElement('figure');
    const name = x.path.split('/').pop();
    cap.textContent = `${x.badge ? 'Badge photo' : 'Picture'}, ${x.day}: ${name}`;
    if (r.bytes) {
      const img = document.createElement('img'), url = U.createObjectURL(new Blob([r.bytes], { type: r.type }));
      urls.push(url); img.src = url; img.alt = `${x.badge ? 'Badge photo' : 'Picture'} from ${x.day}`; img.loading = 'lazy'; img.decoding = 'async';
      fig.append(img); shown++;
    } else { const p = document.createElement('p'); p.className = 'muted small'; p.textContent = `${r.problem}.`; fig.append(p); }
    fig.append(cap); li.append(fig); list.append(li);
  }
  say.textContent = `${shown} of ${paths.length} ${paths.length === 1 ? 'picture' : 'pictures'} shown${more ? `; ${more} more not shown (20 a page)` : ''}. Read from the vault for this page only.`;
  return urls;
}
