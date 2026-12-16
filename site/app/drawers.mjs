// Ask and Feedback as right-hand drawers, one open at a time, pushing the page aside (Dinis Cruz, 8 Dec 2026
// 23:51 UTC, "1 push, yes": the drawers push the page on wide screens), as cl-2.crm.ux gen 4 recorded it (flows
// section 15, Site__Agent__UX bd79cda; width rule of section 3, 8ca681d): from 1100 px the drawer pushes the page aside
// while the page keeps 680 px or more, and a wider one lies over it; 641 to 1099 px it lies over the page; up to 640 px a full-width sheet with the
// page's scroll locked. It opens at 420 px; a width the person dragged wins; a grip on the left edge (pointer, and keys: Left and Right 20 px, Home and End), between 320 px and 60%
// of the window, the width kept per drawer in this browser only; Escape closes, focus returns to the control that
// opened it. No HTML is written here: elements are made with createElement (Trusted Types).

export const MIN = 320, STEP = 20, PHONE = 640, PUSH = 1100, PAGE_KEEPS = 680, DEFAULT = 420;
export const isSheet = (vw) => vw <= PHONE;
export const isPush = (vw) => vw >= PUSH;
// From 1100 px the drawer pushes only while the page keeps 680 px: a wider drawer (dragged, or kept from before) lies
// over the page instead of being cut short (ux gen 4, 9 Dec 2026 00:06 UTC, carried into patch Z).
export const mode = (vw, w = DEFAULT) => (isSheet(vw) ? 'sheet' : isPush(vw) && vw - w >= PAGE_KEEPS ? 'push' : 'overlay');
export const maxWidth = (vw) => Math.max(MIN, Math.floor(vw * 0.6));
export const clamp = (w, vw) => Math.min(maxWidth(vw), Math.max(MIN, Math.round(Number(w) || 0)));
// The width a drawer opens at: the dragged one if kept, else 420 px, within the limits.
export function widthFor(vw, saved = null) {
  if (isSheet(vw)) return vw;
  const n = Number(saved);
  return clamp(Number.isFinite(n) && n > 0 ? n : DEFAULT, vw);
}
// One key press on the grip: the new width, or null for a key the grip does not use. The grip sits on the drawer's
// left edge, so Left widens and Right narrows.
export function keyWidth(key, w, vw) {
  if (key === 'ArrowLeft') return clamp(w + STEP, vw);
  if (key === 'ArrowRight') return clamp(w - STEP, vw);
  if (key === 'Home') return MIN;
  if (key === 'End') return maxWidth(vw);
  return null;
}
const storeKey = (name) => `crm.drawer.${name}.width`;
export function savedWidth(store, name) { try { return Number(store?.getItem(storeKey(name))) || null; } catch { return null; } }
export function keepWidth(store, name, w) { try { store?.setItem(storeKey(name), String(w)); } catch { /* private window: the width is not kept */ } }

// The open drawer, if any: { name, el, close }. Opening one closes the other (its draft is kept by its owner).
let current = null;
export const openName = () => current?.name || null;

// Lays out an open drawer: its width, and the page pushed aside by it (or locked behind a sheet on phones).
function apply(doc, el, w, vw) {
  const m = mode(vw, w);
  el.style.width = m === 'sheet' ? '' : `${w}px`;
  doc.body.style.setProperty('--drawer-w', m === 'push' ? `${w}px` : '0px');
  doc.body.classList.add('drawer-open'); doc.body.classList.toggle('drawer-sheet', m === 'sheet'); doc.body.classList.toggle('drawer-push', m === 'push');
  const grip = el.querySelector(':scope > .drawer-grip');
  if (grip) { grip.setAttribute('aria-valuenow', String(w)); grip.setAttribute('aria-valuemax', String(maxWidth(vw))); }
}

// Called by a drawer's owner when it opens: closes the other, adds the grip once, sets the width and the push.
// close: the owner's own close (which must call drawerClosed). Returns the width used.
export function drawerOpened(name, el, close, { doc = globalThis.document, win = globalThis, store = globalThis.localStorage } = {}) {
  if (current && current.name !== name) { const c = current; current = null; c.close(); }
  current = { name, el, close };
  el.classList.add('drawer');
  let grip = el.querySelector(':scope > .drawer-grip');
  if (!grip) {
    grip = doc.createElement('div');
    grip.className = 'drawer-grip'; grip.tabIndex = 0;
    for (const [k, v] of Object.entries({ role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Drawer width', 'aria-valuemin': String(MIN) })) grip.setAttribute(k, v);
    grip.addEventListener('keydown', (e) => {
      const vw = win.innerWidth, w = keyWidth(e.key, widthFor(vw, savedWidth(store, name)), vw); if (w === null) return;
      e.preventDefault(); keepWidth(store, name, w); apply(doc, el, w, vw);
    });
    grip.addEventListener('pointerdown', (e) => {
      e.preventDefault(); grip.setPointerCapture?.(e.pointerId);
      const move = (m) => { const vw = win.innerWidth, w = clamp(vw - m.clientX, vw); keepWidth(store, name, w); apply(doc, el, w, vw); };
      const up = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); };
      grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
    el.prepend(grip);
  }
  const vw = win.innerWidth, w = widthFor(vw, savedWidth(store, name));
  apply(doc, el, w, vw);
  return w;
}
// Called by a drawer's owner when it closes: the page takes the full width back.
export function drawerClosed(name, { doc = globalThis.document } = {}) {
  if (current?.name !== name) return;
  current = null;
  doc.body.classList.remove('drawer-open', 'drawer-sheet', 'drawer-push'); doc.body.style.removeProperty('--drawer-w');
}
// Escape closes the open drawer; a resize lays it out again. Installed once by the page.
export function installDrawerKeys({ doc = globalThis.document, win = globalThis, store = globalThis.localStorage } = {}) {
  doc.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !current || e.defaultPrevented || doc.querySelector('.nav-more-btn[aria-expanded="true"]')) return;
    e.preventDefault(); current.close();
  });
  win.addEventListener('resize', () => { if (current) { const vw = win.innerWidth; apply(doc, current.el, widthFor(vw, savedWidth(store, current.name)), vw); } });
}
