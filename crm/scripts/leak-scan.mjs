// The leak scan for the CRM's source in Site__Tool__CRM (crm/). Must print OK before every commit that touches crm/.
// The deployed site (site/, built to _site/) has its own leak scan in the Pages workflow (.github/ci/quality.mjs).
// Node built-ins only. Ported on 1 Dec 2026 by cl-1.conductor.crm@SovereignWebsite.dinis from AgentiCCells__Cell__Email
// scripts/leak-scan.mjs (security@agenticcells.dinis, 2026-11-15; site template version by factory@AgentiCCells.dinis,
// 2026-11-16), when the CRM's source moved here. The shapes and rules are the same; only the paths changed.
//
// Scans every file under crm/ that git knows about (tracked, plus untracked files that are not ignored, so a new file is
// caught before its first commit) and the built outputs: crm/_build/site (node crm/scripts/build-site.mjs, required)
// and crm/_build/vault-app (node crm/vault-app/build.mjs, when it is there).
// It looks for secret shapes and reports the file, the line and the kind of shape. It never prints the matched text:
// a finding is described, never quoted. Fails on any tracked file from .sg_vault/local/, and if this checkout's own
// vault key or token appears anywhere.
//
// Usage:
//   node crm/scripts/leak-scan.mjs              scan the working tree and the built outputs
//   node crm/scripts/leak-scan.mjs --history    scan every commit reachable in this clone (git log -p --all);
//                                               fetch more history first in a shallow clone
//
// Public keys are allowed only in crm/team/keys/*.json (the CRM team's published keys, from the Email Cell's
// team/keys/), and only when those files hold no private part. Any change to the allowlist below must be narrow (one path, one kind) and say why.
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Built from parts so that this file does not match its own patterns.
const DASHES = '-'.repeat(5);
const PRIVATE_BLOCK = new RegExp(`${DASHES}BEGIN [A-Z0-9 ]*PRIVATE KEY( BLOCK)?${DASHES}`);
const PUBLIC_BLOCK = new RegExp(`${DASHES}BEGIN (?:RSA |EC )?PUBLIC KEY${DASHES}[\\s\\S]*?${DASHES}END (?:RSA |EC )?PUBLIC KEY${DASHES}`, 'g');
const PUBLIC_BEGIN = new RegExp(`${DASHES}BEGIN (?:RSA |EC |PGP )?PUBLIC KEY( BLOCK)?${DASHES}`);

// Exact shapes: [kind, regex]. Order matters only for the report.
const SHAPES = [
  ['private key block', PRIVATE_BLOCK],
  ['AWS access key id', /\b(?:AKIA|ASIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA)[0-9A-Z]{16}\b/],
  ['AWS secret access key assignment', /aws_?secret_?(?:access_?)?key\s*["']?\s*[:=]\s*["']?[A-Za-z0-9\/+]{40}(?![A-Za-z0-9\/+])/i],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}/],
  ['GitHub fine-grained token', /\bgithub_pat_[A-Za-z0-9_]{22,}/],
  ['sgit vault or read key', /\bsgit_(?:private_vault|private_read|vk1|rk1)_[A-Za-z0-9:]{8,}/],
  ['JSON Web Token', /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
  ['Google OAuth access token', /\bya29\.[A-Za-z0-9_-]{20,}/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['Anthropic or OpenAI API key', /\bsk-(?:ant-)?[A-Za-z0-9_-]{20,}/],
];

// sgit vault key without its prefix: {passphrase}:{vault_id}. sgit generates a
// 24-character lowercase alphanumeric passphrase and an 8-character vault id.
// The passphrase side must mix letters and digits and not be pure hex, so that
// "sha256:<fingerprint>" and "<commit>:<path>" do not count.
const VAULT_PAIR = /(?<![A-Za-z0-9_\/.-])([a-z0-9]{16,64}):([a-z0-9]{4,24})(?![A-Za-z0-9_\/.-])/g;
function vaultPair(line) {
  for (const m of line.matchAll(VAULT_PAIR)) {
    const p = m[1];
    if (/[a-z]/.test(p) && /[0-9]/.test(p) && !/^[0-9a-f]+$/.test(p)) return true;
  }
  return false;
}

// A secret-looking value assigned to a secret-looking name.
const ASSIGN = /\b(?:pass(?:word|phrase)|secret|token|api_?key|private_?key|access_?key)\w*["']?\s*[:=]\s*["']?([A-Za-z0-9\/+_=.-]{16,})/gi;

function entropy(s) {
  const n = {};
  for (const c of s) n[c] = (n[c] || 0) + 1;
  let h = 0;
  for (const k in n) { const p = n[k] / s.length; h -= p * Math.log2(p); }
  return h;
}

// Long high-entropy strings. Pure hex of 40 characters is a git object id and
// is allowed (pinned actions, commit references); longer hex is flagged.
const LONG = /[A-Za-z0-9+\/_-]{32,}={0,2}/g;
// A path or URL reads as words: every segment of 4 or more characters is words (split at . _ and -: lower-case,
// Capitalised or CamelCase, short capitals, numbers) or a known public id (a git or sha256 hex id, a Claude session id).
// Before, one all-lower-case segment was enough, so a random base64 token holding a "/" was let through whenever any of
// its segments happened to be lower-case letters only: about 1 in 60 of 30-byte tokens (found by cl-8.crm.keeper,
// 4 Dec 2026, crm/tests/leak-scan-jml.test.mjs test 4). By cl-8.crm.vault-share@dinis.
const WORD = /^(?:[a-z]+|[A-Z]?[a-z]{2,}(?:[A-Z]{1,2}[a-z]{2,})*|[A-Z]{1,6}|[0-9]+)$/;
const PUBLIC_ID = /^(?:[0-9a-f]{7,64}|session_[A-Za-z0-9]{20,32})$/;
const pathSeg = (seg) => seg.length < 4 || PUBLIC_ID.test(seg) || seg.split(/[._-]/).every((w) => !w || WORD.test(w));
const looksLikePath = (s) => s.split('/').filter((x) => x.length >= 4).length > 0 && s.split('/').every(pathSeg);
function highEntropy(line) {
  for (const m of line.matchAll(LONG)) {
    const s = m[0].replace(/=+$/, '');
    if (/^[0-9a-f]+$/i.test(s)) { if (s.length >= 48 && entropy(s) >= 3.5) return true; continue; }
    if (s.includes('/') && !/[+=]/.test(m[0]) && looksLikePath(s)) continue; // a path or URL
    const classes = [/[a-z]/, /[A-Z]/, /[0-9]/].filter((r) => r.test(s)).length;
    if (classes >= 3 && entropy(s) >= 4.1) return true;
    // No digit by chance (about 1 in 900 random 30-byte base64 tokens): upper and lower case mixed throughout. Words and
    // CamelCase names change case only at word starts; random text changes case on about half its characters.
    if (classes === 2 && /[A-Z]/.test(s) && /[a-z]/.test(s) && entropy(s) >= 4.1 && (s.match(/(?=[a-z][A-Z]|[A-Z][a-z])/g) || []).length >= s.length / 4) return true;
  }
  return false;
}

// Narrow allowlist: [path, kind, reason]. Keep each entry to one file and one kind.
const ALLOW = [
  // The CRM site's trusted senders: the public halves of three crm/team/keys/*.json, built into one file for the page
  // by crm/scripts/build-site.mjs (the Email Cell's rule for its own trusted.js, approved by Dinis Cruz, 16 November
  // 2026, carried over). Public keys only; crm/team/keys/ itself is checked as usual.
  ['crm/_build/site/trusted.js', 'public key outside team/keys', 'trusted senders for the CRM site, built from crm/team/keys/'],
  ['crm/_build/site/trusted.js', 'long high-entropy string', 'the same public keys, as PEM text inside a JS string'],
  // The vault app inlines the team's public signing keys (SPKI, base64) for its signature badge; teamKeys() in
  // crm/vault-app/build.mjs refuses a key file with a private part or a fingerprint that does not match.
  ['crm/_build/vault-app/index.html', 'long high-entropy string', 'public signing keys of crm/team/keys/, inlined'],
  // Feedback's recipients (org-task0089, org-dec00060): Dinis's pki.sgit.ai register record, its signed statements
  // copied unchanged (public key bundle and signatures; no private part, no inbox token), checked by the build with
  // directory.js readRecord and trustFrom from a pinned root (crm/tools/feedback-recipients.mjs). One file per person.
  ['crm/team/register/sha256-db7f79fdd87e030a.json', 'public key outside team/keys', 'Dinis\'s register record: public key bundle'],
  ['crm/team/register/sha256-db7f79fdd87e030a.json', 'long high-entropy string', 'Dinis\'s register record: public keys and statement signatures'],
  // The built list of feedback's recipients: the public encryption keys of the people and agents above, for the page.
  ['crm/_build/site/feedback/recipients.json', 'public key outside team/keys', 'feedback recipients\' public keys, built by build-site.mjs'],
  ['crm/_build/site/feedback/recipients.json', 'long high-entropy string', 'the same public keys, as PEM text'],
  ['crm/tests/ci/package-lock.json', 'long high-entropy string', 'npm\'s sha512 integrity hashes of the pinned test tools (crm.security CI1-1)'],
];
const allowed = (path, kind) => ALLOW.some(([p, k]) => p === path && k === kind);

const JML_FILES = (p) => /^crm\/team\/[a-z0-9.-]+\/jml\.json$/.test(p);
const JML_SHA256 = /("sha256"\s*:\s*")[0-9a-f]{64}(")/g;
const PUBLIC_KEY_FILES = (p) => /^crm\/team\/keys\/[a-z0-9-]+\.json$/.test(p);
// The library's spec page (crm/api/v<N>/index.html, record 2026-12-05__crm-u4-spec-page-and-library) lists the sha256
// and the Subresource Integrity (sha384) value of each file published beside it. Only a value that is exactly the hash of
// a file now in that folder is blanked; any other long value on the page is still scanned (cl-4.crm.admin-dev, 5 Dec 2026).
const API_PAGE = (p) => /^crm\/api\/v[0-9]+\/index\.html$/.test(p);
function ownHashes(path) {
  const dir = join(root, dirname(path)), out = [];
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    if (f === 'index.html' || statSync(join(dir, f)).isDirectory()) continue;
    const buf = readFileSync(join(dir, f));
    out.push(createHash('sha256').update(buf).digest('hex'), 'sha384-' + createHash('sha384').update(buf).digest('base64'));
  }
  return out;
}

// Returns a list of {line, kind} for one file's text. Never returns the match.
export function scanText(path, text) {
  const found = [];
  const add = (line, kind) => { if (!allowed(path, kind)) found.push({ line, kind }); };
  let body = text;
  // An agent's joiner checklist (agent.jml/1, cl-4.abp's standard, 3 Dec 2026) gives the sha256 of each policy file it
  // read as 64 hex characters: hashes of public files, nothing secret. Only that exact value, under a "sha256" key, in
  // crm/team/<agent>/jml.json is blanked; anything else in those files is still scanned (cl-4.crm.keeper, 3 Dec 2026).
  if (JML_FILES(path)) body = body.replace(JML_SHA256, (m, a, b) => a + '0'.repeat(64) + b);
  if (API_PAGE(path)) for (const h of ownHashes(path)) body = body.split(h).join('0'.repeat(h.length));
  if (PUBLIC_KEY_FILES(path)) {
    if (/private|passphrase|secret|seed/i.test(text)) add(0, 'public key file mentions a private part');
    // Blank the allowed public key blocks, keeping line numbers.
    body = text.replace(PUBLIC_BLOCK, (b) => b.replace(/[^\n]/g, ' '));
  }
  body.split('\n').forEach((line, i) => {
    const n = i + 1;
    for (const [kind, re] of SHAPES) if (re.test(line)) add(n, kind);
    if (PUBLIC_BEGIN.test(line)) add(n, 'public key outside team/keys');
    if (vaultPair(line)) add(n, 'sgit vault key shape (passphrase:vault_id)');
    for (const m of line.matchAll(ASSIGN)) {
      const v = m[1];
      if (/[0-9]/.test(v) && /[A-Za-z]/.test(v) && entropy(v) >= 3.5) { add(n, 'secret-looking value assigned to a secret name'); break; }
    }
    if (highEntropy(line)) add(n, 'long high-entropy string');
  });
  return found;
}

function isBinary(buf) { return buf.subarray(0, 8000).includes(0); }

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

function scanTree() {
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'crm'], { cwd: root })
    .toString().split('\0').filter(Boolean);
  const built = ['crm/_build/site', 'crm/_build/vault-app'].map((d) => join(root, d));
  if (!existsSync(join(root, 'crm/_build/site/index.html'))) return { errors: ['crm/_build/site is not built: run node crm/scripts/build-site.mjs first'], count: 0 };
  const paths = [...new Set([...files, ...built.flatMap((d) => walk(d)).map((p) => p.slice(root.length + 1))])];
  const errors = [];
  let count = 0, skipped = 0;
  // The vault's own secrets, when this checkout holds them, must appear nowhere.
  const secrets = [];
  for (const k of ['.sg_vault/local/vault_key', '.sg_vault/local/token']) {
    const f = join(root, k);
    if (existsSync(f)) { const v = readFileSync(f, 'utf8').trim(); secrets.push(v, v.split(':')[0]); }
  }
  for (const p of paths) {
    if (p.startsWith('.sg_vault/local/')) { errors.push(`${p}: a file from .sg_vault/local/ is in the tree (it holds vault keys)`); continue; }
    if (p.startsWith('.sg_vault/bare/')) { skipped++; continue; } // ciphertext, protected by the vault key
    const full = join(root, p);
    if (!existsSync(full) || statSync(full).isDirectory()) continue; // deleted in the working tree
    const buf = readFileSync(full);
    if (isBinary(buf)) { skipped++; continue; }
    count++;
    const t = buf.toString('utf8');
    for (const f of scanText(p, t)) errors.push(`${p}:${f.line}: ${f.kind}`);
    for (const x of secrets) if (x && x.length >= 8 && t.includes(x)) errors.push(`${p}: holds this checkout's vault key or token`);
  }
  return { errors, count, skipped };
}

function scanHistory() {
  // Added lines only: a removed line was already caught when it was added.
  const log = execFileSync('git', ['log', '-p', '--all', '--no-color', '--no-ext-diff', '--format=commit %H', '--', 'crm'], { cwd: root, maxBuffer: 1 << 30 }).toString();
  const errors = [];
  let commit = '', file = '', commits = 0;
  const byFile = new Map(); // commit+file -> added lines
  const flush = () => {
    for (const [key, lines] of byFile) {
      const [c, f] = key.split('\t');
      const found = scanText(f, lines.join('\n'));
      for (const x of found) errors.push(`${c.slice(0, 7)} ${f}: ${x.kind}`);
    }
    byFile.clear();
  };
  for (const line of log.split('\n')) {
    if (line.startsWith('commit ')) { flush(); commit = line.slice(7); commits++; file = ''; continue; }
    if (line.startsWith('+++ ')) { file = line.startsWith('+++ b/') ? line.slice(6) : ''; continue; }
    if (file && line.startsWith('+')) {
      const k = `${commit}\t${file}`;
      if (!byFile.has(k)) byFile.set(k, []);
      byFile.get(k).push(line.slice(1));
    }
  }
  flush();
  return { errors: [...new Set(errors)], count: commits };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const history = process.argv.includes('--history');
  const { errors, count, skipped } = history ? scanHistory() : scanTree();
  if (errors.length) {
    console.error(errors.join('\n'));
    console.error(`FAILED (${errors.length}) in ${count} ${history ? 'commits' : 'files'}`);
    process.exit(1);
  }
  console.log(history ? `OK (${count} commits)` : `OK (${count} files, ${skipped} binary skipped)`);
}
