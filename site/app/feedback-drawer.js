// Feedback in the drawer slot, shared by the app (/app/) and the Admin pages (patch Z; cl-2.crm.ux gen 4, 9 Dec 2026
// 00:06 UTC: one send code for both). Moved here unchanged in what it does from app.js (org-task0089; cl-1.crm.design's
// spec; Dinis Cruz, 2 Dec 2026): the words, Dinis's note above the screenshots, up to three pictures shrunk in the
// browser, who it goes to, and the "Sent with it" line. Sending (vault-app's feedback-seal.mjs, agreed 2 Dec 14:04 UTC):
// signed with this browser's key as Requests is, sealed once to every key in feedback/recipients.json (envelope v3),
// appended to the lane in send/inbox.json, whose own recipient is never used. Where either file is missing nothing is
// sent, and the page says so. Both files are read from beside this module (/app/), whichever page loaded it.
import * as FB_ from './feedback.mjs';
import * as SEAL from './feedback-seal.mjs';
import * as DR from './drawers.mjs';
import { existingIdentity } from './pki.js';
import { setHTML, addHTML } from './tt.mjs';

const HERE = new URL('.', import.meta.url);

export async function fbSetup() {
  try {
    const [r, c] = await Promise.all([fetch(new URL('feedback/recipients.json', HERE), { cache: 'no-store' }), fetch(new URL('send/inbox.json', HERE), { cache: 'no-store' })]);
    if (!r.ok || !c.ok) return null;
    const recipients = ((await r.json()).recipients || []).filter((x) => x?.encrypt), cfg = await c.json();
    return recipients.length && cfg?.endpoint && cfg?.vault_id && cfg?.append_token ? { recipients, cfg } : null;
  } catch { return null; }
}
export async function fbTransport(setup, message, pictures) {
  const fit = SEAL.picturesFit(pictures.map((p) => p.bytes)); if (!fit.ok) throw new Error(fit.why);
  const id = await existingIdentity().catch(() => null);
  if (!id) throw new Error("make your key on You first: feedback is signed with this browser's key");
  const items_json = JSON.stringify(message);
  const sig = FB_.b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, id.sign, new TextEncoder().encode(items_json)));
  const request = FB_.signedRequest({ message, sig, bundle: id.bundle, site: location.origin, at: new Date().toISOString() });
  const { payload } = await SEAL.sealToMany(setup.recipients, JSON.stringify(request)); // err.tooBig carries its own words
  const { endpoint, vault_id, append_token } = setup.cfg;
  const res = await fetch(`${endpoint}/api/vault/append/write/${encodeURIComponent(vault_id)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ append_token, payload }) }).catch(() => { throw new Error('the inbox could not be reached. Check you are online'); });
  if (!res.ok) throw new Error(res.status === 413 ? 'too big for one message. Remove a picture or use a smaller one' : res.status === 507 ? 'the inbox is full until it is read' : `the inbox answered ${res.status}`);
}

const FB = { pictures: [], opener: null };
const $ = (s) => document.querySelector(s);
async function fbVersion() { try { const v = (await (await fetch('/version.json', { cache: 'no-store' })).json()).commit; return /^[A-Za-z0-9._-]{1,32}$/.test(v || '') ? v : 'unknown'; } catch { return 'unknown'; } } // the commit, as me.js and observe.js read it
const fbLive = (t) => { const el = $('#fb-live'); if (el) el.textContent = t; };
function fbThumbs() {
  setHTML($('#fb-thumbs'), FB.pictures.map(FB_.thumbHtml).join(''));
  $('#fb-count').textContent = `${FB.pictures.length} of ${FB_.MAX_PICTURES}`;
}
async function fbAdd(files) {
  for (const f of files) {
    if (FB.pictures.length >= FB_.MAX_PICTURES) { fbLive(`At most ${FB_.MAX_PICTURES} screenshots.`); return; }
    try { const s = await FB_.shrink(f); if (!FB_.fitsTogether(FB.pictures.map((x) => x.bytes), s.bytes)) { URL.revokeObjectURL(s.url); fbLive(FB_.TOO_LARGE_TOGETHER); return; } FB.pictures.push({ ...s, alt: '' }); fbThumbs(); fbLive(`Screenshot added (${FB.pictures.length} of ${FB_.MAX_PICTURES})`); }
    catch (e) { fbLive(e.message === FB_.TOO_LARGE ? FB_.TOO_LARGE : 'That is not a picture this page can read.'); }
  }
}

export { adminPage } from './feedback.mjs'; // an Admin page named by its own path (patch Z2)
export const isOpen = () => DR.openName() === 'feedback';
export const close = () => $('#fb-dialog')?.close();

// Opens Feedback in the drawer slot. page: { name, path } on a static page (named in "Sent with it"), else the route
// (location.hash) is named. profile, peopleOnly and from come from the page that opens it; fallback: where focus goes
// when the opener has gone (the app's menu button).
export function openFeedback(opener, { profile = '', peopleOnly = false, from = '', page = null, fallback = null } = {}) {
  $('#fb-dialog')?.remove(); FB.pictures = []; FB.opener = opener || document.activeElement;
  const context = FB_.sentWith({ hash: location.hash, page, version: 'checking…', width: innerWidth, height: innerHeight, dark: matchMedia('(prefers-color-scheme: dark)').matches || ['night', 'map'].includes(document.documentElement.dataset.theme), profile, at: new Date().toISOString() });
  addHTML(document.body, 'beforeend', FB_.dialogHtml({ peopleOnly, context, draft: FB_.readDraft(sessionStorage) }));
  const dlg = $('#fb-dialog');
  // In the drawer slot (not modal): closing removes it, keeps the draft for this tab, and gives focus back to the opener.
  const closeFb = () => { if (!dlg.isConnected) return; DR.drawerClosed('feedback'); $('#fb-open')?.setAttribute('aria-expanded', 'false'); dlg.dispatchEvent(new Event('close')); };
  dlg.close = closeFb; DR.drawerOpened('feedback', dlg, closeFb); $('#fb-open')?.setAttribute('aria-expanded', 'true'); $('#fb-text').focus();
  dlg.addEventListener('submit', (e) => e.preventDefault());
  fbVersion().then((v) => { context.version = v; const w = $('#fb-with'); if (w) w.textContent = FB_.sentWithLine(context); });
  const setupP = fbSetup(); setupP.then((s) => { const t = $('#fb-to'); if (t && s) t.textContent = FB_.recipientsLine(s.recipients); });
  dlg.addEventListener('close', () => { dlg.remove(); FB.pictures = []; const o = FB.opener, seen = (el) => !!el?.getClientRects?.().length; (seen(o) ? o : [fallback?.()].find(seen))?.focus?.(); }); // from the drawer, which closes: back to the menu button
  $('#fb-text').addEventListener('input', (e) => FB_.keepDraft(sessionStorage, e.target.value));
  dlg.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.items || [])].filter((i) => i.kind === 'file' && /^image\//.test(i.type)).map((i) => i.getAsFile()).filter(Boolean); if (f.length) { e.preventDefault(); fbAdd(f); } });
  const zone = $('#fb-zone');
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('over'); fbAdd([...(e.dataTransfer?.files || [])]); });
  $('#fb-choose').addEventListener('click', () => $('#fb-file').click());
  $('#fb-file').addEventListener('change', (e) => { fbAdd([...(e.target.files || [])]); e.target.value = ''; });
  dlg.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-fb-remove]'); if (rm) { const i = +rm.dataset.fbRemove; URL.revokeObjectURL(FB.pictures[i]?.url || ''); FB.pictures.splice(i, 1); fbThumbs(); fbLive(`Screenshot removed (${FB.pictures.length} of ${FB_.MAX_PICTURES})`); return; }
    if (e.target.closest('#fb-cancel, #fb-close')) dlg.close();
  });
  dlg.addEventListener('input', (e) => { const a = e.target.closest('[data-fb-alt]'); if (a && FB.pictures[+a.dataset.fbAlt]) FB.pictures[+a.dataset.fbAlt].alt = a.value; });
  $('#fb-send').addEventListener('click', async (ev) => {
    let msg; try { msg = FB_.feedbackMessage({ text: $('#fb-text').value, pictures: FB.pictures, context, from }); } catch (e) { fbLive(e.message.replace(/^./, (c) => c.toUpperCase()) + '.'); $('#fb-text').focus(); return; }
    const setup = await setupP;
    if (!setup) { fbLive('Not sent: feedback is still being set up. Your words and pictures are kept here; use Requests on You meanwhile.'); return; }
    ev.target.disabled = true; fbLive('Signing, sealing and sending…');
    try {
      await fbTransport(setup, msg, FB.pictures);
      FB_.noteSent(localStorage, { text: msg.text, pictures: msg.pictures.length, at: new Date().toISOString() }); FB_.keepDraft(sessionStorage, '');
      setHTML($('#fb-form'), FB_.sentHtml()); $('#fb-close').focus();
    } catch (e) { ev.target.disabled = false; fbLive(`Not sent: ${e.message}. Everything is kept; press Send to try again.`); }
  });
  return dlg;
}
