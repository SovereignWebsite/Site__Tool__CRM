// A classic script, not a module: a module in an opaque-origin frame is fetched with CORS, which a static host may not send.
// Inside the sandboxed frame (opaque origin, sandbox="allow-scripts"): takes one run message from the page that holds
// this frame, loads the experiment's code as a module from a blob, and calls its default export with the root element
// and the data. The code can reach nothing of the CRM's origin: no storage, no cookies, no keys, no network (this
// frame's CSP has connect-src 'none'). It talks back only by message: height, error, propose-write (the page asks the
// person first). Security F-B1. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.
const root = document.getElementById('exp');
const say = (kind, extra) => parent.postMessage({ channel: 'crm-exp', kind, ...extra }, '*');
let ran = false;
addEventListener('message', async (ev) => {
  if (ev.source !== parent || ran) return;
  const d = ev.data; if (!d || d.channel !== 'crm-exp' || d.kind !== 'run' || typeof d.code !== 'string') return;
  ran = true;
  const url = URL.createObjectURL(new Blob([d.code], { type: 'text/javascript' }));
  try {
    const mod = await import(url);
    root.replaceChildren();
    const api = { proposeWrite: (files, title) => say('propose-write', { files, title }) };
    await (mod.default || (() => {}))(root, d.data || {}, api);
  } catch (e) { root.textContent = 'This experiment could not run: ' + (e?.message || e); say('error', { text: String(e?.message || e) }); }
  finally { URL.revokeObjectURL(url); }
  const fit = () => say('height', { px: document.documentElement.scrollHeight });
  fit(); new ResizeObserver(fit).observe(document.body);
});
say('ready');
