// F1(a): the Admin page (#/admin), from More (Dinis, 15 Dec 2026: "an admin section where we put all sorts of details including
// specific mappings that will exist in side the vault (or vaults)"). Read only, and only what this browser already holds:
//   - the vaults this browser keeps (You's list: name, id, kind; which one is open), never a key;
//   - the open vault's links: its mail twin, and who holds its key (crm/holders.json: names and kinds);
//   - where things live in it: each folder, its files by kind (.json, .md, pictures, other), and what the reader takes from it;
//   - the days: each day folder, its people, and the event that covers it (a record, or one made from the days).
// The CRM-team observatory (F1(b)) is not here: it needs data from outside the vault, and waits on Dinis.
// Pure: app.js passes everything in. By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.

// What the reader takes from each folder (crm.mjs readVault and the day reader), by path prefix; the first match wins.
export const READS = [
  ['manifest.json', 'the vault manifest (crm.vault/1)'], ['crm/holders.json', 'who it was shared with (crm.holders/1)'],
  ['crm/tasks/', 'tasks (crm.task/1)'], ['board/tasks/', 'board tasks (crm.task/1)'], ['crm/decisions/', 'decisions'], ['crm/initiatives/', 'initiatives'],
  ['crm/comments/', 'comments'], ['crm/people/', 'people'], ['people/', 'people (mail twin layout)'], ['crm/orgs/', 'companies'], ['orgs/', 'companies (mail twin layout)'],
  ['crm/leads/', 'leads'], ['crm/actions/', 'actions'], ['crm/links/', 'thread links'], ['crm/drafts/', 'email drafts'], ['crm/outbox/', 'the Outbox'],
  ['crm/follow-up/', 'follow-up due dates and ticks'], ['crm/materials/', 'materials requests'], ['crm/picks/', 'article picks'], ['crm/events/', 'event records'],
  ['days/', 'the days: captured people, debriefs and pictures'], ['threads/', 'mail threads'], ['ux/', 'menus and looks per person'], ['crm/', 'other CRM records'],
];
const kindOf = (p) => (/\.json$/i.test(p) ? 'json' : /\.md$/i.test(p) ? 'md' : /\.(png|jpe?g|webp|gif)$/i.test(p) ? 'picture' : 'other');
export function readsFor(path) { return READS.find(([pre]) => (pre.endsWith('/') ? path.startsWith(pre) : path === pre))?.[1] || 'not read by the CRM'; }

// paths: every path the open vault holds (the page's own read; pictures are listed by the day reader). -> folders, two levels.
export function folderMap(paths) {
  const by = new Map();
  for (const p of paths || []) {
    const parts = String(p).split('/'), folder = parts.length > 2 ? parts.slice(0, 2).join('/') + '/' : parts.length === 2 ? parts[0] + '/' : '(top)';
    const at = by.get(folder) || { folder, json: 0, md: 0, picture: 0, other: 0, reads: readsFor(parts.length > 1 ? folder : p) };
    at[kindOf(p)]++; by.set(folder, at);
  }
  return [...by.values()].sort((a, b) => a.folder.localeCompare(b.folder));
}

// days: [{ day, people: [slug] }]; events: gatherings(v). -> [{ day, folder, people, event }]
export function dayMap(days, events) {
  return (days || []).map((d) => {
    const e = (events || []).find((g) => d.day >= g.starts && d.day <= g.ends);
    return { day: d.day, folder: `days/${d.day}/`, people: d.people || [], event: e ? { id: e.id, name: e.name, derived: !!e.derived } : null };
  }).sort((a, b) => b.day.localeCompare(a.day));
}

export function adminPage({ esc, demo = false, vaultName = '', vaultId = '', manifest = null, holders = null, browserVaults = [], paths = [], days = [], events = [] }) {
  const m = manifest || {}, folders = folderMap(paths), dm = dayMap(days, events);
  const hs = Array.isArray(holders?.holders) ? holders.holders.filter((h) => h && typeof h.name === 'string') : null;
  const n = (x, one, many) => `${x} ${x === 1 ? one : many}`;
  return `<h1>Admin</h1>
  <p class="lead">How ${demo ? 'the demo' : 'your vaults'} map${demo ? 's' : ''} together, read from what this browser holds. Nothing here writes, and no key is shown.</p>
  <section aria-labelledby="ad-vaults"><h2 id="ad-vaults">Vaults this browser keeps</h2>
  ${demo ? '<p class="muted">In the demo, none: it is built into this site.</p>' : browserVaults.length ? `<table class="grid"><thead><tr><th scope="col">Name</th><th scope="col">Id</th><th scope="col">Kind</th><th scope="col">Here</th></tr></thead><tbody>
  ${browserVaults.map((b) => `<tr><td>${esc(b.name || b.id)}</td><td class="mono small">${esc(b.id)}</td><td>${esc(b.role === 'crm' ? 'CRM vault' : b.role === 'personal' ? 'your personal vault' : b.role === 'opened' ? 'opened with its key' : String(b.role || '–'))}</td><td>${b.id === vaultId ? 'open now' : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">None kept on this browser; vaults opened by key are listed under You once kept.</p>'}</section>
  ${demo ? '' : `<section aria-labelledby="ad-links"><h2 id="ad-links">${esc(vaultName || vaultId)}: its links</h2><dl class="facts vp-facts">
    <dt>Mail twin</dt><dd>${m.twin && m.twin.vault ? `<span class="mono">${esc(String(m.twin.vault))}</span>` : 'None'}</dd>
    <dt>Who holds its key</dt><dd>${hs == null ? 'No list kept in this vault' : hs.length ? hs.map((h) => `${esc(h.name)} <span class="small muted">(${h.kind === 'agent' ? 'agent' : 'person'})</span>`).join(', ') + ', and the owner' : 'Only the owner'}</dd>
  </dl></section>`}
  <section aria-labelledby="ad-where"><h2 id="ad-where">Where things live</h2>
  ${folders.length ? `<table class="grid ad-folders"><thead><tr><th scope="col">Folder</th><th scope="col">Files</th><th scope="col">What the CRM reads there</th></tr></thead><tbody>
  ${folders.map((f) => `<tr><td class="mono small">${esc(f.folder)}</td><td class="small">${[f.json && n(f.json, 'record', 'records'), f.md && n(f.md, 'note', 'notes'), f.picture && n(f.picture, 'picture', 'pictures'), f.other && `${f.other} other`].filter(Boolean).join(', ')}</td><td>${esc(f.reads)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No files read.</p>'}</section>
  <section aria-labelledby="ad-days"><h2 id="ad-days">The days</h2>
  ${dm.length ? `<table class="grid"><thead><tr><th scope="col">Day</th><th scope="col">Folder</th><th scope="col">People</th><th scope="col">Event</th></tr></thead><tbody>
  ${dm.map((d) => `<tr><td><a href="#/debriefs/${esc(d.day)}">${esc(d.day)}</a></td><td class="mono small">${esc(d.folder)}</td><td>${d.people.length}</td><td>${d.event ? `<a href="#/event/${encodeURIComponent(d.event.id)}">${esc(d.event.name)}</a>${d.event.derived ? ' <span class="small muted">(made from the days)</span>' : ''}` : '–'}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No day folders in this vault.</p>'}</section>
  <p class="small muted">The CRM team's own state (each agent, what it is doing) is not here yet: it needs data from outside the vault, and waits on Dinis.</p>`;
}
