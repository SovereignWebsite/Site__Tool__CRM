// P2a (cl-2.crm.conductor's plan 2026-12-16__page-folders-and-feedback-loop, sections 3 and 4; Dinis Cruz 16 Dec: "super,
// super critical"): what the CRM knows about each of its own pages, read from the built-in /data/pages.json (crm/pages/,
// checked by crm/tools/check-pages.mjs, known fields only). Admin lists every page; "About this page" shows the open
// page's stories, features, bugs and risks, not live first. Pure: the page id from a route and the HTML; every value goes
// through esc (the data is public, but escaped all the same). By cl-2.crm.dev@dinis gen 2, 16 Dec 2026. Apache-2.0.

const KIND = { story: 'Story', feature: 'Feature', bug: 'Bug', risk: 'Risk' };
const STATUS = { asked: 'asked', accepted: 'accepted', building: 'building', 'in-review': 'in review', live: 'live', parked: 'parked' };
export const SRC = 'https://github.com/SovereignWebsite/Site__Tool__CRM/tree/dev/crm/pages/';
const notLive = (x) => !['live', 'parked'].includes(x.status);
// A-3 (crm.security): a link is drawn only when its url is https on a host the checker allows, checked again here.
export const LINK_HOSTS = ['github.com', 'crm.tool.sovereignweb.site', 'gmail.google.tool.sovereignweb.site'];
export const okUrl = (u) => { try { const x = new URL(String(u)); return x.protocol === 'https:' && LINK_HOSTS.includes(x.hostname); } catch { return false; } };
// A-4: anything that is not the built-in shape reads as no data, so a bad file never throws into the page.
export function sane(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.pages)) return null;
  const pages = d.pages.filter((p) => p && typeof p === 'object' && typeof p.id === 'string' && typeof p.title === 'string')
    .map((p) => ({ ...p, purpose: String(p.purpose ?? ''), route: String(p.route ?? ''), items: Array.isArray(p.items) ? p.items.filter((x) => x && typeof x === 'object' && typeof x.title === 'string') : [] }));
  return { schema: d.schema, pages };
}

// The page id for a route: its first segment (#/person/p1 is person), '' is today; the drawers and pages outside the
// router keep their own ids. Unknown: null.
export function pageIdFor(page, known = []) {
  const id = page || 'today';
  return known.includes(id) ? id : null;
}
export const byId = (data, id) => (data?.pages || []).find((p) => p.id === id) || null;

function itemHtml(x, esc) {
  const words = x.source?.words ? `<blockquote class="ab-words">${esc(x.source.words)}</blockquote>` : '';
  const from = `<span class="small muted">${esc(x.source?.by || '')}${x.source?.at ? `, ${esc(String(x.source.at).slice(0, 10))}` : ''}${x.source?.where ? `, ${esc(x.source.where)}` : ''}</span>`;
  const links = (x.links || []).map((l) => (l.url && okUrl(l.url) ? `<a href="${esc(l.url)}" rel="noopener noreferrer" target="_blank">${esc(l.ref)}</a>` : esc(l.ref))).join(', ');
  return `<li class="ab-item ab-${esc(x.kind)}"><span class="badge">${esc(KIND[x.kind] || x.kind)}</span> <span class="badge ab-st">${esc(STATUS[x.status] || x.status)}</span> <strong>${esc(x.title)}</strong>
    <p>${esc(x.text)}</p>${words}<p>${from}${links ? ` <span class="small">· ${links}</span>` : ''}</p></li>`;
}
const list = (items, esc) => (items.length ? `<ul class="ab-list">${items.map((x) => itemHtml(x, esc)).join('')}</ul>` : '<p class="muted small">None.</p>');

// The drawer's body for one page.
export function aboutHtml(p, { esc }) {
  if (!p) return '<p class="muted">Nothing is recorded about this page yet.</p>';
  const items = p.items || [], open = items.filter(notLive), done = items.filter((x) => !notLive(x));
  return `<p class="small muted">${esc(p.purpose)}</p>
  <h3>Not live yet <span class="count">${open.length}</span></h3>${list(open, esc)}
  <details${open.length ? '' : ' open'}><summary>Live or parked (${done.length})</summary>${list(done, esc)}</details>
  <p class="small"><a href="${esc(SRC + p.id + '/')}" rel="noopener noreferrer" target="_blank">This page's folder on GitHub</a></p>`;
}

// Admin's Pages section: every page, its counts, and its items on opening it.
export function pagesSection(data, { esc, hrefOf = () => null }) {
  if (!data) return '<section id="admin-pages" aria-labelledby="admin-pages-h"><h2 id="admin-pages-h">Pages</h2><p class="muted">The pages list is not in this build.</p></section>';
  const pages = data.pages || [], all = pages.flatMap((p) => p.items || []);
  const n = (p, f) => (p.items || []).filter(f).length;
  // The link to the page sits inside, not in the summary (a link in a summary is two controls in one, axe nested-interactive).
  const row = (p) => { const h = hrefOf(p); return `<details class="ab-page" id="pg-${esc(p.id)}"><summary><strong>${esc(p.title)}</strong> <span class="small muted">${n(p, notLive)} not live · ${n(p, (x) => x.kind === 'story')} stories · ${n(p, (x) => x.kind === 'feature')} features · ${n(p, (x) => x.kind === 'bug' && notLive(x))} open bugs · ${n(p, (x) => x.kind === 'risk')} risks</span></summary>${h ? `<p class="small"><a href="${esc(h)}">Open ${esc(p.title)}</a></p>` : ''}${aboutHtml(p, { esc })}</details>`; };
  const busy = pages.filter((p) => (p.items || []).length).sort((a, b) => n(b, notLive) - n(a, notLive) || a.title.localeCompare(b.title)), quiet = pages.filter((p) => !(p.items || []).length);
  return `<section id="admin-pages" aria-labelledby="admin-pages-h"><h2 id="admin-pages-h">Pages</h2>
  <p class="small muted">Every page of the CRM, with what was asked of it and where each ask is: ${all.filter(notLive).length} not live yet of ${all.length}. From crm/pages/ in the CRM's repository, as of this build.</p>
  ${busy.map(row).join('')}${quiet.length ? `<p class="small muted">Nothing recorded yet: ${quiet.map((p) => esc(p.title)).join(', ')}.</p>` : ''}</section>`;
}
