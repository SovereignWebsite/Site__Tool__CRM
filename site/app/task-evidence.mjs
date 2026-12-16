// F17a: a task's evidence on #/task/<id> (Dinis, 16 Dec 2026 ~00:13 UTC: "like GitHub issues ... including screenshots and
// emailing and all that jazz"). The layout crm.workflow and Dinis use in the feedback vault (00:53 and 00:55 UTC):
//   <the task's folder>/<id>/evidence/<yyyy-mm-dd>-<slug>.png|.jpg|.webp|.gif   screenshots
//   <the task's folder>/<id>/evidence/README.md                                  one line per picture: "- <file>: <caption>"
//   <the task's folder>/<id>/evidence/*.md                                       other notes, shown as plain text
//   refs "crm:thread/<id>" and "crm:draft/<id>", or the model's crm:<vault id>/link/<thread id>: mail
// Pictures are read only when the task's page is open, through F5's reader (person-photos.mjs readPicture: a listing with a
// size, 5 MB at most, the first bytes must say png, jpeg, webp or gif), 20 a page; blob: URLs are revoked on leaving.
// By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
import { listPictures, readPicture, PICTURES_PER_PAGE } from './person-photos.mjs';

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f​-‍‪-‮⁦-⁩﻿]/g;
const NOTE_MAX = 4000, CAPTION_MAX = 300;

// The evidence folder of a task, from its own file's path (crm/tasks/<id>.json or board/tasks/<id>.json); null if unsafe.
export function evidenceFolder(taskFilePath, id) {
  if (!SAFE_ID.test(String(id || '')) || !/\.json$/.test(String(taskFilePath || ''))) return null;
  return String(taskFilePath).replace(/[^/]+\.json$/, '') + id + '/evidence/';
}

// "- <file>: <caption>" lines -> Map(file -> caption). Plain text only; hidden and control characters dropped.
export function captionsFrom(text) {
  const out = new Map();
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = /^\s*[-*]\s+`?([^`:\s][^`:]*?)`?\s*:\s*(.+)$/.exec(line);
    if (m) out.set(m[1].trim(), m[2].replace(CONTROL, '').trim().slice(0, CAPTION_MAX));
  }
  return out;
}

// The task's refs that point at mail inside this CRM: crm:thread/<id> and crm:draft/<id>, checked.
export function mailRefs(refs) {
  const out = [];
  for (const r of refs || []) {
    // The model's own form crm:<vault id>/link/<thread id> (a linked thread; parseRef) counts as a thread too.
    const m = /^crm:(?:[a-z0-9]{4,32}\/)?(thread|draft|link)\/(.+)$/.exec(String(r)), kind = m?.[1] === 'link' ? 'thread' : m?.[1];
    if (m && SAFE_ID.test(m[2])) out.push({ kind, id: m[2], href: kind === 'thread' ? `#/thread/${encodeURIComponent(m[2])}` : `#/outbox#ob-${encodeURIComponent(m[2])}-head` });
  }
  return out;
}

// The section's markup. files: the page's read files (README.md and other notes are there; pictures are not).
export function evidenceSection(folder, files, refs, { esc }) {
  if (!folder) return '';
  const notes = Object.keys(files || {}).filter((p) => p.startsWith(folder) && /\.md$/i.test(p) && !p.slice(folder.length).includes('/') && !/\/README\.md$/i.test(p)).sort();
  const mail = mailRefs(refs);
  return `<section id="task-evidence" aria-labelledby="ev-h" data-folder="${esc(folder)}"><h2 id="ev-h">Evidence</h2>
  <p class="evidence-status small muted" role="status"></p><ul class="pictures"></ul>
  ${mail.length ? `<h3>Email</h3><ul class="list">${mail.map((x) => `<li><a href="${esc(x.href)}">${x.kind === 'thread' ? 'Mail thread' : 'Outbox draft'} ${esc(x.id)}</a></li>`).join('')}</ul>` : ''}
  ${notes.map((p) => `<details class="ev-note"><summary>${esc(p.slice(folder.length))}</summary><pre class="ev-text">${esc(String(files[p]).replace(CONTROL, '').slice(0, NOTE_MAX))}${String(files[p]).length > NOTE_MAX ? '\n…' : ''}</pre></details>`).join('')}
  </section>`;
}

// Fill the pictures. Returns the blob: URLs made, for the caller to revoke when the page is left.
export async function fillEvidence(root, vault, folder, captions, { URL: U = globalThis.URL, stillHere = () => true } = {}) {
  const urls = [], box = root?.querySelector('#task-evidence');
  if (!box || !folder) return urls;
  const say = box.querySelector('.evidence-status'), list = box.querySelector('.pictures');
  if (!vault) { say.textContent = 'Screenshots show when you open the vault itself (not in the demo).'; return urls; }
  say.textContent = 'Reading the screenshots from the vault…';
  const all = await listPictures(vault, folder);
  if (!stillHere()) return urls;
  if (!all.length) { say.textContent = 'No screenshots for this task.'; return urls; }
  const paths = all.slice(0, PICTURES_PER_PAGE);
  let shown = 0;
  for (const path of paths) {
    const r = await readPicture(vault, path);
    if (!stillHere()) break;
    const name = path.slice(folder.length), caption = captions.get(name) || '';
    const li = document.createElement('li'), fig = document.createElement('figure'), cap = document.createElement('figcaption');
    cap.textContent = caption ? `${caption} (${name})` : name;
    if (r.bytes) {
      const img = document.createElement('img'), url = U.createObjectURL(new Blob([r.bytes], { type: r.type }));
      urls.push(url); img.src = url; img.alt = caption || `Screenshot ${name}`; img.loading = 'lazy'; img.decoding = 'async';
      fig.append(img); shown++;
    } else { const p = document.createElement('p'); p.className = 'muted small'; p.textContent = `${r.problem}.`; fig.append(p); }
    fig.append(cap); li.append(fig); list.append(li);
  }
  const more = all.length - paths.length;
  say.textContent = `${shown} of ${paths.length} ${paths.length === 1 ? 'screenshot' : 'screenshots'} shown${more ? `; ${more} more not shown (20 a page)` : ''}. Read from the vault for this page only.`;
  return urls;
}
