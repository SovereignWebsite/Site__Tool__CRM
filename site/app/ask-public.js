// The Ask panel on the site's public pages (org-task0059, step 3): one same-origin script that build-admin adds to a page
// (cl-1.crm.admin-dev, 2 Dec 2026: page({ ask: true }) writes <script type="module" src="/app/ask-public.js"></script>).
// The keeper's conditions (cl-1.conductor.crm, 1 Dec 2026, 15:16 UTC), and how this file keeps them:
//   - It loads nothing and sends nothing until the person opens the panel: before the press it only adds one button,
//     styled through the CSSOM (no stylesheet, no fetch). The panel's code, its stylesheet, the page's agent view
//     (./index.json) and the site's public data are fetched on the first press, and never before.
//   - The page works fully without it: the button is fixed in the corner and appended last, so the layout does not move
//     and the focus order is the page's own until the button is reached.
//   - No third-party host: everything comes from this site, so the CSP (script-src 'self'; style-src 'self') is unchanged.
// The model is the one built into the browser, on this device, only; without it the panel searches the site's public data
// and says it is not a model, as /app/ does. There is no open vault on these pages, so there is no agent here (its tools
// read a vault): the page's own text is what the model sees.
// By cl-1.crm.llm@SovereignWebsite.dinis, 2 Dec 2026. Apache-2.0.

const HERE = new URL('.', import.meta.url); // /app/
const MAX_TEXT = 12000; // characters of the page's text, the same order as the panel's context cap

// The page as the model sees it: its agent view (crm.view/1, index.json beside the page) when the build wrote one,
// otherwise the text of <main>. Only what the page shows.
export function viewFromJson(j, path) {
  if (!j || j.schema !== 'crm.view/1') return null;
  const text = typeof j.data?.text === 'string' ? j.data.text : JSON.stringify(j.data ?? {});
  return { title: j.title || path, vault: 'none: a public page of this site', confidential: false, records: [{ kind: 'page', data: text.slice(0, MAX_TEXT) }] };
}
export function viewFromDom(doc, path) {
  const main = doc.querySelector('main') || doc.body;
  const text = (main?.innerText || main?.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  return { title: doc.title || path, vault: 'none: a public page of this site', confidential: false, records: text ? [{ kind: 'page', data: text.slice(0, MAX_TEXT) }] : [] };
}

export function install(doc = globalThis.document) {
  if (!doc?.body || doc.getElementById('ask-toggle') || doc.getElementById('ask')) return null; // once per page
  const btn = doc.createElement('button');
  btn.type = 'button'; btn.id = 'ask-toggle'; btn.className = 'ask-btn ask-public-btn';
  btn.setAttribute('aria-controls', 'ask'); btn.setAttribute('aria-expanded', 'false');
  btn.textContent = 'Ask';
  btn.title = 'Ask a model about this page (the model in your browser, on this device)';
  // CSSOM only: no stylesheet is fetched before the press, and the CSP's style-src 'self' allows it.
  Object.assign(btn.style, { position: 'fixed', right: '16px', bottom: '16px', zIndex: '19', font: 'inherit', fontSize: '15px', padding: '8px 16px', minHeight: '44px', borderRadius: '999px', border: '1px solid currentColor', background: 'Canvas', color: 'CanvasText', cursor: 'pointer' });
  const aside = doc.createElement('aside');
  aside.id = 'ask'; aside.className = 'ask'; aside.hidden = true;
  aside.setAttribute('aria-label', 'Ask a model about this page');
  doc.body.append(btn, aside);
  let loading = null;
  // The first press loads the panel; mountAsk then owns the button (its own click handler opens and closes it).
  async function first() {
    btn.removeEventListener('click', first);
    btn.disabled = true; btn.textContent = 'Loading...';
    loading ??= (async () => {
      const css = doc.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('ask-public.css', HERE).href;
      doc.head.append(css);
      const path = location.pathname;
      let view = null;
      try { const r = await fetch(new URL('index.json', location.href), { credentials: 'omit', cache: 'no-cache' }); if (r.ok) view = viewFromJson(await r.json(), path); } catch {}
      const { mountAsk } = await import(new URL('ask.js', HERE).href);
      return mountAsk({ getView: () => view || viewFromDom(doc, path) });
    })();
    let ask = null;
    try { ask = await loading; } catch {}
    btn.disabled = false; btn.textContent = 'Ask';
    if (ask) ask.open();
    else { btn.textContent = 'Ask (could not load)'; btn.addEventListener('click', first); loading = null; }
  }
  btn.addEventListener('click', first);
  return btn;
}

if (globalThis.document && !globalThis.__ASK_PUBLIC_NO_AUTO__) install();
