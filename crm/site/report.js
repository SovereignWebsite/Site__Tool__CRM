// "Copy a problem report" (cl-1.crm.qa, QA proposal org-task0016; Dinis Cruz, 1 Dec 2026: reports happen offline, so
// the page sends nothing). One button in the footer opens a small form; the report it builds is copied to the clipboard
// for the person to paste wherever they talk to the team. It carries what QA needs to reproduce the problem:
// the page and route, the site version, the browser and screen size, demo or vault, and the last few errors from this
// page. It never carries a vault id, a key, a sealed code, an email address or a phone number: the route loses
// everything after "?" (invite links and sealed hand-overs live there), a vault's record ids are withheld, and the
// errors are scrubbed. Nothing is stored and no request leaves the site except reading /version.json.
import { setHTML } from './tt.mjs'; // every HTML write through the page's one Trusted Types policy (R2-1)
const MAX_ERRORS = 5;
const errors = [];
// Remove anything that could be a key, a sealed code, an email address, a phone number or a long opaque value.
export function scrub(text) {
  return String(text)
    .replace(/sgit_[A-Za-z0-9_:+/=-]+/g, '<key>')
    .replace(/[?#&](open|invite|by|wa|mail)=[^\s&#]*/gi, '')
    .replace(/[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}/gi, '<email>')
    .replace(/\+?\d[\d ()-]{7,}\d/g, '<number>')
    .replace(/[A-Za-z0-9+/=_-]{40,}/g, '<long value>')
    .slice(0, 300);
}
const remember = (msg) => { errors.push(`${new Date().toISOString().slice(11, 19)} ${scrub(msg)}`); if (errors.length > MAX_ERRORS) errors.shift(); };
addEventListener('error', (e) => remember(e.message || (e.target && e.target.src ? 'could not load ' + new URL(e.target.src, location.href).pathname : 'error')), true);
addEventListener('unhandledrejection', (e) => remember((e.reason && e.reason.message) || String(e.reason)));
const origError = console.error.bind(console);
console.error = (...a) => { remember(a.map((x) => (x && x.message) || String(x)).join(' ')); origError(...a); };

// The route as a person sees it, without the query, and without a real vault's record ids.
export function routeOf(loc = location, inVault = false) {
  const hash = (loc.hash || '#/').split('?')[0];
  const route = inVault ? hash.replace(/^(#\/[a-z-]+\/).+$/, '$1<id>') : hash;
  return loc.pathname + route;
}
const mode = () => { const t = document.querySelector('#mode')?.textContent || ''; return /Demo/.test(t) ? 'demo' : t ? 'a vault (name withheld)' : 'unknown'; };
async function version() {
  try { const v = await (await fetch('/version.json', { cache: 'no-store' })).json(); return `${v.version} (${v.commit})`; } catch { return 'unknown'; }
}
export async function buildReport({ what = '', expected = '' } = {}) {
  const inVault = mode() !== 'demo';
  return [
    'CRM problem report',
    `What happened: ${what.trim() || '(not filled in)'}`,
    `What I expected: ${expected.trim() || '(not filled in)'}`,
    `Page: ${routeOf(location, inVault)}`,
    `Site version: ${await version()}`,
    `Open: ${mode()}`,
    `Browser: ${navigator.userAgent}`,
    `Screen: ${innerWidth} x ${innerHeight} px (device pixel ratio ${devicePixelRatio})`,
    `Time: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    `Recent errors on this page: ${errors.length ? '\n  ' + errors.join('\n  ') : 'none'}`,
  ].join('\n');
}

function openForm() {
  let d = document.querySelector('#report');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'report';
    d.className = 'report';
    setHTML(d, `<form method="dialog" class="open">
      <h2>Copy a problem report</h2>
      <p class="small">Fill in what you can, copy it, then paste it wherever you talk to us. This page sends nothing. Do not include anyone's contact details.</p>
      <label>What happened <textarea id="rp-what" rows="3"></textarea></label>
      <label>What you expected <textarea id="rp-expected" rows="2"></textarea></label>
      <label class="small">The report <textarea id="rp-text" rows="8" readonly spellcheck="false"></textarea></label>
      <p><button type="button" id="rp-copy">Copy the report</button> <button value="close" class="quiet">Close</button> <span id="rp-status" class="muted small" role="status"></span></p>
    </form>`);
    document.body.append(d);
    // Only the latest refresh writes: an earlier one still waiting on /version.json must not overwrite newer text (QA-008).
    let seq = 0;
    const refresh = async () => { const n = ++seq; const t = await buildReport({ what: d.querySelector('#rp-what').value, expected: d.querySelector('#rp-expected').value }); if (n === seq) d.querySelector('#rp-text').value = t; };
    d.querySelector('#rp-what').addEventListener('input', refresh);
    d.querySelector('#rp-expected').addEventListener('input', refresh);
    d.querySelector('#rp-copy').addEventListener('click', async () => {
      await refresh();
      const st = d.querySelector('#rp-status'), t = d.querySelector('#rp-text');
      try { await navigator.clipboard.writeText(t.value); st.textContent = 'Copied: paste it wherever you talk to us.'; }
      catch { t.focus(); t.select(); st.textContent = 'Select the report above and copy it (the browser did not allow copying from here).'; }
    });
    d.refresh = refresh;
  }
  d.querySelector('#rp-status').textContent = '';
  d.refresh();
  d.showModal();
}

const foot = document.querySelector('footer.foot');
if (foot && !document.querySelector('#report-open')) {
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'report-open'; b.className = 'quiet small'; b.textContent = 'Something wrong? Copy a problem report';
  b.addEventListener('click', openForm);
  foot.prepend(b, ' ');
}
