// A classic script, not a module: a module in an opaque-origin frame is fetched with CORS, which a static host may not send.
// Inside the sandboxed frame (opaque origin, sandbox="allow-scripts"): takes one run message from the page that holds
// this frame, loads the experiment's code as a module from a blob, and calls its default export with the root element
// and the data. The code can reach nothing of the CRM's origin: no storage, no cookies, no keys, no network (this
// frame's CSP has connect-src 'none'). It talks back only on its MessagePort: height, error, propose-write (the page asks
// the person first). Security F-B1. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.
const root = document.getElementById('exp');
const nonce = location.hash.slice(1);
const ch = new MessageChannel(), port = ch.port1;
const say = (kind, extra) => port.postMessage({ channel: 'crm-exp', kind, ...extra });
let ran = false;
port.onmessage = async (ev) => {
  const d = ev.data; if (ran || self.origin !== 'null' || !d || d.channel !== 'crm-exp' || d.kind !== 'run' || typeof d.code !== 'string') return;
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
};
// The hello carries this run's nonce (from the address the page gave) and the port; the run comes back on the port only.
// R28 / L-1 (cl-2.crm.security gen 2): run nothing unless this frame really is sandboxed (an opaque origin) and framed.
// A page that frames this file without the sandbox would otherwise get a port and run code on the CRM's own origin.
if (self.origin === 'null' && parent !== self) parent.postMessage({ channel: 'crm-exp', kind: 'hello', nonce }, '*', [ch.port2]);
// Unframed, the page says why it runs nothing, under a heading of its own (axe page-has-heading-one; cl-2.infra, 16 Dec).
else { const h = document.createElement('h1'), p = document.createElement('p'); h.textContent = 'Experiment'; p.textContent = 'Experiments run here only when the CRM tool opens this page in its sealed frame. Open Admin, Experiments in the CRM tool.'; root.replaceChildren(h, p); }
