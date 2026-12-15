// The workshop frame's boot (org-task0061): reads design, theme and mode from the address, each checked against a fixed
// list (anything else is the first entry), sets them on <html> as the app does (data-design, data-theme), and runs the
// experiment's piece, named at build time on <html data-experiment>, never from the address. A piece exports
// render(main, { design, theme, mode }) and draws made-up data only, as text, never the address's words as HTML.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
// The deploy's build adds the same "Version and source" bar to the workshop page and to this frame inside it, and axe reads both
// as one page (landmark-unique failed on decisions, the-board, welcome-next, 15 Dec 2026): the frame's copy gets its own name.
document.querySelector('nav.sws-top')?.setAttribute('aria-label', 'Version and source, inside the live experiment');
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
