// Your devices on You (org-task0066, U3): the keys on your own person, and adding your iPhone's key from the CRM app's
// device-key picture (crm/device-key/v1; crm.ios). The model checks the picture's shape (parseDeviceKeyQr) and writes the
// person's file (deviceKeyFile) only when the fingerprint worked out here, SHA-256 of the key with crypto.subtle, is the
// one in the picture. HTML and the reading only; app.js wires the picture in and the usual confirm and Write it.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { parseDeviceKeyQr, fingerprintOfDigest, deviceKeyFile, joinCode } from './crm.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KIND = { ios: 'iPhone', browser: 'A browser' };

// The section. person: your person record in this vault; myFp: this browser's signing fingerprint.
export function devicesSection(person, myFp = '') {
  if (!person) return '';
  const keys = Array.isArray(person.keys) ? person.keys : [];
  const row = (k) => `<li>${k.fp === myFp ? '<strong>This browser</strong>' : `${esc(KIND[k.kind] || 'A device')}${k.label ? `: ${esc(k.label)}` : ''}`} <span class="small muted mono">${esc(joinCode(k.fp) || k.fp)}</span></li>`;
  return `<section class="devices" aria-labelledby="h-devices"><h2 id="h-devices">Your devices</h2>
  <ul class="list">${keys.map(row).join('') || '<li class="muted">None listed yet.</li>'}</ul>
  <details class="add" id="dev-add"><summary>Add your iPhone</summary>
    <p>On your iPhone, open the CRM app and show its device key. Save that picture, then bring it here.</p>
    <div id="dev-drop" class="drop" tabindex="0" role="button" aria-label="Drop or tap to choose the picture of your iPhone's device key">Drop or tap to choose the picture</div>
    <p><label class="small">Choose the picture <input id="dev-file" type="file" accept="image/*"></label> <button type="button" id="dev-paste" class="small">Paste the picture</button></p>
    <p id="dev-status" class="muted" role="status"></p>
  </details></section>`;
}

// Read the text of a device-key picture: { ok, why?, parsed, computed_fp }. subtle: crypto.subtle.
export async function readDeviceKey(text, subtle = globalThis.crypto?.subtle) {
  const parsed = parseDeviceKeyQr(text);
  if (!parsed.ok) return { ok: false, why: 'That is not a device key picture from the CRM app.', parsed };
  const computed_fp = fingerprintOfDigest(await subtle.digest('SHA-256', parsed.der));
  if (computed_fp !== parsed.fp) return { ok: false, why: 'This picture\'s key does not match its code: not added.', parsed, computed_fp };
  return { ok: true, parsed, computed_fp };
}

// The file for the confirm panel ({ path, text, record }), or a plain reason.
export function addDeviceFiles(v, personId, read, at) {
  const p = (v.people || []).find((x) => x.id === personId);
  if ((p?.keys || []).some((k) => k?.fp === read.parsed.fp)) throw new Error('This device is already on your list.');
  const f = deviceKeyFile(v, personId, read.parsed, { computed_fp: read.computed_fp, at });
  return [{ path: f.path, text: f.json, record: f.record }];
}
export function addDeviceSummary(read) {
  return `<p><strong>${esc(read.parsed.label)}</strong>, key <span class="mono">${esc(joinCode(read.parsed.fp))}</span>.</p>
  <p>Is this the code your iPhone shows? If it is not, press Cancel.</p>`;
}
