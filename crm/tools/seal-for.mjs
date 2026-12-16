#!/usr/bin/env node
// Seal a vault key (and a note) to a person's browser key, signed by this agent, as a pki.sgit.ai QR text that the CRM
// site's "You" page opens. Run by the agent that holds the vault key; the key goes only inside the sealed message.
//   node crm/tools/seal-for.mjs --to <file with the person's key QR text or k1 code> --vault-key-file <file>
//        --sign-key <file: this agent's ECDSA P-256 signing key, PKCS8 DER> --from-bundle crm/team/keys/<agent>.json
//        --for "<who it is for>" --vault-name "<name>" [--token-file <file>] [--out <file>] [--qr <file.png>] [--no-signer]
// --token-file: the vault's SG/Send access token, sealed in the same message as a pki.sgit.ai grant, so the person's
// browser keeps it with the vault and no page asks them for a token (Dinis Cruz, about 16:57 UTC 1 Dec 2026: "you should
// had received already from the other QR code, so this is a bug"; org-dec00045/46). Never printed.
// Give the person the QR picture (--qr), never a link or the code text: Dinis, 1 Dec 2026, "It should all be done using QR
// codes" (the --link option is removed).
// Prints the QR text to stdout (it is sealed: safe to paste), never the vault key. Uses the Email Cell's vendored
// pki.sgit.ai library (v0.2.28, unedited). By crm.dev.a@AgentiCCells.dinis, 2026-11-24. Apache-2.0.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const M = await import(pathToFileURL(join(ROOT, 'crm/vendor/pki/v0.2.28/message.js')));
const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };
const need = (k) => opt(k) || (console.error(`seal-for: --${k} is needed`), process.exit(2));
const toText = readFileSync(need('to'), 'utf8').trim();
const q = M.parseQrText(toText);
if (q.kind !== 'key') { console.error('seal-for: --to is not a public key code'); process.exit(1); }
const toBundle = await M.parseKeyCode(q.code);
if (!toBundle || toBundle.signing_fingerprint !== q.fp) { console.error('seal-for: the key code does not match its fingerprint'); process.exit(1); }
const key = readFileSync(need('vault-key-file'), 'utf8').trim();
const b = JSON.parse(readFileSync(need('from-bundle'), 'utf8'));
const from = { bundle: { v: b.v, encrypt: b.encrypt, sign: b.sign, label: b.label, fingerprint: b.fingerprint, signing_fingerprint: b.signing_fingerprint }, private: { sign: new Uint8Array(readFileSync(need('sign-key'))) } };
const at = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
// The sender's signing key as an s1. line (me.js signerCode's form), by default: the You page opens a code from a sender it
// does not know only when the code carries the key that sealed it, and the person confirms who sent it (me.js carriedSigner;
// cl-2.crm.workflow found codes from this tool refused without it, 15 Dec 2026). --no-signer leaves it out.
const signerLine = (signPem) => 's1.' + Buffer.from(String(signPem).replace(/-----[^-]+-----|\s/g, ''), 'base64').toString('base64url');
const signer = args.includes('--no-signer') ? '' : `Sealed by this agent's signing key: ${signerLine(b.sign)}\n`;
const text = `For ${need('for')}: the vault "${need('vault-name')}". This browser key (${toBundle.signing_fingerprint}, "${toBundle.label}") is recognised as ${opt('for')}'s by ${b.agent || b.label}, ${at}.\n${key}\n${signer}`;
const tokenFile = opt('token-file');
const token = tokenFile ? readFileSync(tokenFile, 'utf8').trim() : '';
if (tokenFile && (!token || /\s/.test(token) || token.length > 512)) { console.error('seal-for: --token-file holds no single token'); process.exit(1); }
const grant = token ? { endpoint: 'https://dev.send.sgraph.ai', token, name: 'CRM' } : null;
const msg = await M.compose({ to: toBundle, from, text: text + (grant ? 'An SG/Send access token comes with it, kept in your browser for writing to the vault.\n' : ''), grant, at, expires: new Date(Date.now() + 7 * 864e5).toISOString() });
const { code } = await M.sealMessage(msg, toBundle, from);
const out = M.qrSealed({ to: toBundle.signing_fingerprint, from: b.signing_fingerprint, code });
if (opt('out')) writeFileSync(opt('out'), out + '\n');
// --qr: the same text as a QR picture (PNG), to send back on WhatsApp. Drawn with the vendored qrcode-generator 2.0.4.
if (opt('qr')) {
  const { default: qrcode } = await import(pathToFileURL(join(ROOT, 'crm/vendor/qrcode-generator/2.0.4/qrcode.mjs')));
  const { deflateSync, crc32 } = await import('node:zlib');
  const q = qrcode(0, 'L'); q.addData(out); q.make();
  const n = q.getModuleCount(), cell = 6, pad = 4 * cell, size = n * cell + 2 * pad, rows = [];
  for (let y = 0; y < size; y++) { const row = Buffer.alloc(1 + size); for (let x = 0; x < size; x++) { const mx = Math.floor((x - pad) / cell), my = Math.floor((y - pad) / cell); row[1 + x] = mx >= 0 && my >= 0 && mx < n && my < n && q.isDark(my, mx) ? 0 : 255; } rows.push(row); }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 0;
  writeFileSync(opt('qr'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]));
}
console.log(out);
if (args.includes('--link')) { console.error('--link is removed: hand-overs go as QR pictures only (use --qr).'); process.exit(2); }
