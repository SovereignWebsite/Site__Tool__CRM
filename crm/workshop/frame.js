// The workshop frame's boot (org-task0061): reads design, theme and mode from the address, each checked against a fixed
// list (anything else is the first entry), sets them on <html> as the app does (data-design, data-theme), and runs the
// experiment's piece, named at build time on <html data-experiment>, never from the address. A piece exports
// render(main, { design, theme, mode }) and draws made-up data only, as text, never the address's words as HTML.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
// Inside the workshop page's iframe, the site build's top bar (nav.sws-top "Version and source", put on every page by
// .github/ci/build.mjs since 1e6e293) would be a second landmark of that name on the page, which already has its own
// (axe landmark-unique). So a framed frame drops its copy; opened on its own, it keeps it. cl-4.crm.admin-dev, 10 Dec 2026.
if (window.self !== window.top) for (const n of document.querySelectorAll('nav.sws-top')) n.remove();
const LISTS = { design: ['day', 'board'], theme: ['auto', 'day', 'board', 'ledger', 'map', 'night'], mode: ['light', 'dark'] };
const q = new URLSearchParams(location.search);
const pick = (k) => (LISTS[k].includes(q.get(k)) ? q.get(k) : LISTS[k][0]);
const design = pick('design'), theme = pick('theme'), mode = pick('mode');
const root = document.documentElement;
root.dataset.design = design;
// Auto follows the mode asked for (the app's Auto follows the system's light or dark).
root.dataset.theme = theme === 'auto' ? (mode === 'dark' ? 'night' : 'day') : theme;
const id = root.dataset.experiment || '';
const main = document.querySelector('main');
const fail = () => { main.replaceChildren(); const p = document.createElement('p'); p.textContent = 'This piece did not load.'; main.append(p); };
if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(id)) fail();
else import(`/workshop/${id}/piece.js`).then((m) => m.render(main, { design, theme, mode })).catch(fail);
