// The sandbox for experiment code that comes from a vault (cl-2.crm.security F-B1, high, Site__Agent__Security 8cbaaab
// and 78dfc1c): such code never runs on this origin, which holds vault keys and tokens. It runs in a frame with an
// opaque origin (sandbox="allow-scripts", never allow-same-origin), served from its own path with its own CSP
// (experiments/frame.html, next to the app), and gets only the data the page passes by message: never a token or a key. Messages back
// are data: accepted only from that frame, and any write they ask for goes through the page's shown-first confirm
// panel, never straight from a message. Promotion to the main UI is only as signed, versioned files in the repository.
// The frame itself refuses to run anything unless its own origin is opaque ("null") and it is framed (R28, L-1,
// cl-2.crm.security gen 2): framing experiments/frame.html without the sandbox gets no hello and no port. A vault
// experiment runs only with the code's SHA-256 and signer named in experiments.json, gets only the data fields its row
// declares, and its frame is removed if it ever loads a second time (it navigated: L-2).
// By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.

export const FRAME_SRC = new URL('./experiments/frame.html', import.meta.url).href; // next to this module, wherever the app is served (/app/ on the site)
export const SANDBOX = 'allow-scripts'; // exactly this: no allow-same-origin, forms, popups, top-navigation or modals
const KINDS = new Set(['height', 'propose-write', 'error']);

// A fresh value for each run, put in the frame's address (#nonce) and echoed in its hello, so a frame that has
// navigated elsewhere, or any other window, cannot take the run (cl-2.crm.security gen 1, on patch L).
export const newNonce = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

// Pure: is this window message our frame's hello? Only from our frame's window, only from an opaque origin ("null"),
// only with this run's nonce and one MessagePort; everything after goes over that port, never the window.
export function acceptHello(ev, frameWindow, nonce) {
  if (!ev || !frameWindow || ev.source !== frameWindow || ev.origin !== 'null') return null;
  const d = ev.data;
  if (!d || typeof d !== 'object' || d.channel !== 'crm-exp' || d.kind !== 'hello' || !nonce || d.nonce !== nonce) return null;
  return ev.ports?.length === 1 ? ev.ports[0] : null;
}

// Pure: a message on the port, as data we take, or null.
export function acceptPortMessage(d) {
  if (!d || typeof d !== 'object' || d.channel !== 'crm-exp' || !KINDS.has(d.kind)) return null;
  if (d.kind === 'height') return { kind: 'height', px: Math.max(40, Math.min(4000, Number(d.px) || 0)) };
  if (d.kind === 'propose-write') {
    const files = Array.isArray(d.files) ? d.files.slice(0, 20).filter((f) => typeof f?.path === 'string' && (typeof f.text === 'string' || f.text === null)) : [];
    return { kind: 'propose-write', title: String(d.title || 'An experiment proposes a change').slice(0, 120), files: files.map((f) => ({ path: f.path, text: f.text })) };
  }
  return { kind: d.kind, text: String(d.text || '').slice(0, 500) };
}

// Pure: the data a run may carry. Strings, numbers, booleans, arrays and plain objects only, and no key or token
// anywhere in it (by name or by shape), so a slip in a caller cannot hand the frame a secret.
const SECRETISH = /token|secret|password|passkey|private|vault_?key|^key$/i;
const KEYSHAPE = /(?:sgit_private_vault_)?[a-z0-9]{16,64}:[a-z0-9]{6,32}|k1\.[A-Za-z0-9_.-]{100,}/;
export function cleanData(x, depth = 0) {
  if (depth > 6) throw new Error('experiment data is nested too deep');
  if (x == null || typeof x === 'number' || typeof x === 'boolean') return x;
  if (typeof x === 'string') { if (KEYSHAPE.test(x)) throw new Error('experiment data holds something shaped like a key'); return x; }
  if (Array.isArray(x)) return x.map((y) => cleanData(y, depth + 1));
  if (typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype) {
    const o = {};
    for (const [k, v] of Object.entries(x)) { if (SECRETISH.test(k)) throw new Error(`experiment data may not carry "${k}"`); o[k] = cleanData(v, depth + 1); }
    return o;
  }
  throw new Error('experiment data must be plain JSON');
}

// Browser: put a sandboxed frame in `box` and run `code` (the experiment's module text, read from a vault) with
// `data`. onPropose(files, title) is called for a proposed write (the caller shows its confirm panel). Returns stop().
// Pure: only the top-level fields the experiment's row declares (L-2), after cleanData.
export function declaredOnly(data, fields) {
  const clean = cleanData(data || {}), out = {};
  for (const k of Array.isArray(fields) ? fields : []) if (Object.prototype.hasOwnProperty.call(clean, k)) out[k] = clean[k];
  return out;
}
export async function sha256Hex(text) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// exp: the experiment's row (experiments.json): its fields, and for vault code its sha256 and signer.
export async function runSandboxed(box, { exp, code, data = {}, title = 'Experiment', onPropose = () => {}, onError = () => {} }) {
  if (!exp || !Array.isArray(exp.fields)) throw new Error('an experiment runs only from its row in experiments.json');
  if (exp.source === 'vault') {
    if (!/^[0-9a-f]{64}$/.test(exp.sha256 || '') || !String(exp.signer || '').trim()) throw new Error('vault code runs only when its row names its SHA-256 and signer');
    if ((await sha256Hex(code)) !== exp.sha256) throw new Error('this code is not the code its row names (SHA-256 differs): not run');
  }
  const payload = { channel: 'crm-exp', kind: 'run', code: String(code || ''), data: declaredOnly(data, exp.fields) };
  const nonce = newNonce(), f = document.createElement('iframe');
  f.setAttribute('sandbox', SANDBOX); f.setAttribute('src', `${FRAME_SRC}#${nonce}`); f.setAttribute('title', title);
  f.setAttribute('referrerpolicy', 'no-referrer'); f.className = 'exp-frame';
  let port = null;
  const hello = (ev) => {
    const p = acceptHello(ev, f.contentWindow, nonce); if (!p || port) return;
    port = p; removeEventListener('message', hello);
    port.onmessage = (e) => {
      const m = acceptPortMessage(e.data); if (!m) return;
      if (m.kind === 'height') f.style.height = m.px + 'px';
      else if (m.kind === 'propose-write') onPropose(m.files, m.title);
      else if (m.kind === 'error') onError(m.text);
    };
    port.postMessage(payload); // over the frame's own port: no window, no targetOrigin "*"
  };
  // L-2: a frame that loads a second time has navigated (its code moved it): remove it at once.
  let loads = 0; f.addEventListener('load', () => { if (++loads > 1) { port?.close(); f.remove(); onError('The experiment left its frame, so it was closed.'); } });
  addEventListener('message', hello); box.replaceChildren(f);
  return () => { removeEventListener('message', hello); port?.close(); f.remove(); };
}
