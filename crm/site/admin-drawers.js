// Ask and Feedback on the Admin pages, for the owner only (patch Z; Dinis Cruz, 8 Dec 2026 23:51 UTC, yes; designed by
// cl-2.crm.ux gen 4, 9 Dec 2026 00:06 UTC). build-admin adds this one same-origin module to each Admin page
// (<script type="module" src="/app/admin-drawers.js">); the pages stay plain HTML and work fully without it.
//   - Shown only when localStorage crm.owner-here is set (owner-here.mjs: the app sets it while the owner has a vault
//     open). That flag HIDES the two buttons from others; it protects nothing, and nothing behind them needs it.
//   - Loads nothing and sends nothing until a button is pressed: before that it only adds two buttons, styled through
//     the CSSOM. The first press loads the drawer's stylesheet and that drawer's code from /app/, as ask-public.js does.
//   - The same drawer slot and rules as the app (drawers.mjs): push from 1100 px while the page keeps 680 px, over the
//     page 641 to 1099 px, a sheet up to 640 px; one at a time; Escape closes and focus goes back.
//   - Both name the page: "Admin, Requests (/admin/requests/)", in Ask's "what is sent" and Feedback's "Sent with it".
// By cl-2.crm.llm-dev@dinis, 9 Dec 2026. Apache-2.0.
import { here } from './owner-here.mjs';

const HERE = new URL('.', import.meta.url); // /app/
const MAX_TEXT = 12000;

// The page as it names itself: build-admin writes <meta name="crm-page" content="Admin, Requests">.
export function pageOf(doc = globalThis.document, loc = globalThis.location) {
  const name = doc.querySelector('meta[name="crm-page"]')?.content || doc.title.replace(/: CRM$/, '') || 'Admin';
  return { name, path: loc.pathname };
}
export const pageLabel = (p) => `${p.name} (${p.path})`;
// The app's Feedback, opened and told which Admin page the person came from (app.js reads from=, the path only).
export const appLink = (p) => `/app/#/today?feedback=open&from=${encodeURIComponent(p.path)}`; // the app reads the page's name from the page itself

// What Ask reads: the page's agent view (index.json) when there is one, else the text of <main>; titled with the page's name.
export function viewOf(json, doc, page) {
  const title = pageLabel(page);
  let text = '';
  if (json && json.schema === 'crm.view/1') text = typeof json.data?.text === 'string' ? json.data.text : JSON.stringify(json.data ?? {});
  else { const main = doc.querySelector('main') || doc.body; text = (main?.innerText || main?.textContent || '').replace(/\n{3,}/g, '\n\n').trim(); }
  return { title, vault: `the page you are on, ${title}; no records from your vault`, confidential: false, records: text ? [{ kind: 'page', data: text.slice(0, MAX_TEXT) }] : [] };
}

const BTN = { font: 'inherit', fontSize: '15px', padding: '8px 16px', minHeight: '44px', borderRadius: '999px', border: '1px solid currentColor', background: 'Canvas', color: 'CanvasText', cursor: 'pointer' };

export function install({ doc = globalThis.document, store = globalThis.localStorage } = {}) {
  if (!doc?.body || !here(store) || doc.getElementById('admin-drawers')) return null; // the owner only, once per page
  const page = pageOf(doc);
  const bar = doc.createElement('div');
  bar.id = 'admin-drawers';
  Object.assign(bar.style, { position: 'fixed', right: '16px', bottom: '16px', zIndex: '19', display: 'flex', gap: '8px' });
  const ask = doc.createElement('button'), fb = doc.createElement('button');
  ask.type = fb.type = 'button';
  ask.id = 'ask-toggle'; ask.textContent = 'Ask'; ask.setAttribute('aria-controls', 'ask'); ask.setAttribute('aria-expanded', 'false');
  ask.title = 'Ask a model about this page (the model in your browser, on this device)';
  fb.id = 'fb-open'; fb.textContent = 'Feedback'; fb.setAttribute('aria-controls', 'fb-dialog'); fb.setAttribute('aria-expanded', 'false');
  for (const b of [ask, fb]) Object.assign(b.style, BTN);
  const live = doc.createElement('p');
  live.id = 'admin-drawers-live'; live.setAttribute('role', 'status');
  Object.assign(live.style, { position: 'fixed', right: '16px', bottom: '68px', zIndex: '19', margin: '0', maxWidth: 'min(420px, calc(100vw - 32px))', background: 'Canvas', color: 'CanvasText', padding: '0 4px' });
  const aside = doc.createElement('aside');
  aside.id = 'ask'; aside.className = 'ask'; aside.hidden = true; aside.setAttribute('aria-label', 'Ask a model about this page');
  bar.append(ask, fb);
  doc.body.append(live, bar, aside);

  let base = null; // the stylesheet and the drawer slot's keys, once
  const loadBase = () => (base ??= (async () => {
    const css = doc.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('admin-drawers.css', HERE).href;
    const ready = new Promise((ok) => { css.onload = ok; css.onerror = ok; });
    doc.head.append(css);
    const DR = await import(new URL('drawers.mjs', HERE).href);
    DR.installDrawerKeys();
    await ready;
    return DR;
  })());

  // Ask: the first press loads the panel (ask.js); then mountAsk owns the button.
  let asking = null;
  async function firstAsk() {
    ask.removeEventListener('click', firstAsk);
    ask.disabled = true; ask.textContent = 'Loading...';
    asking ??= (async () => {
      const DR = await loadBase();
      let json = null;
      try { const r = await fetch(new URL('index.json', location.href), { credentials: 'omit', cache: 'no-cache' }); if (r.ok) json = await r.json(); } catch {}
      const view = viewOf(json, doc, page);
      const { mountAsk } = await import(new URL('ask.js', HERE).href);
      return mountAsk({ getView: () => view, onOpen: () => DR.drawerOpened('ask', aside, () => a.close({ focus: true })), onClose: () => DR.drawerClosed('ask') });
    })();
    let a = null;
    try { a = await asking; } catch {}
    ask.disabled = false; ask.textContent = 'Ask';
    if (a) a.open();
    else { asking = null; ask.textContent = 'Ask (could not load)'; ask.addEventListener('click', firstAsk); }
  }
  ask.addEventListener('click', firstAsk);

  // Feedback: the shared form (feedback-drawer.js), loaded on the first press; a second press closes it.
  let FBD = null;
  fb.addEventListener('click', async () => {
    if (FBD?.isOpen()) { FBD.close(); return; }
    if (!FBD) {
      fb.disabled = true; live.textContent = 'Loading the feedback form...';
      try { await loadBase(); FBD = await import(new URL('feedback-drawer.js', HERE).href); live.textContent = ''; }
      catch {
        live.textContent = '';
        const a = doc.createElement('a'); a.href = appLink(page); a.textContent = 'Open it in the app';
        live.append('Feedback could not load here. ', a, `; it will say you came from ${page.name}.`);
      }
      fb.disabled = false;
      if (!FBD) return;
    }
    FBD.openFeedback(fb, { profile: 'owner', page });
  });
  return bar;
}

if (globalThis.document && !globalThis.__ADMIN_DRAWERS_NO_AUTO__) install();
