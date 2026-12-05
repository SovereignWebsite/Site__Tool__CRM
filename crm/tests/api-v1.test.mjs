// /api/v1/crm.mjs, the CRM's library for other sites (record 2026-12-05__crm-u4-spec-page-and-library, cl-4.security's
// conditions): its export list is the allow-list below and nothing else; it imports nothing; it holds no network,
// storage, key, vault-building or sending code and no data; it gives the model's answers on the demo vault; the spec page
// carries the site's CSP, the share tags, the changelog and a sha256 per file that matches. Demo (made-up) data only.
//   node --test crm/tests/api-v1.test.mjs
// By cl-4.crm.admin-dev, 5 Dec 2026. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as API from '../api/v1/crm.mjs';
import * as M from '../model/crm.mjs';
import { check, declarations, sha256, pageHashes, PUBLISHED, HASHED } from '../scripts/build-api.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'crm/api/v1');
const FILE = readFileSync(join(DIR, 'crm.mjs'), 'utf8');
const PAGE = readFileSync(join(DIR, 'index.html'), 'utf8');
// The allow-list, held here as well as in names.json: a name added to either, or to the file, fails this test.
const ALLOW = ['STAGES', 'SCHEMA_IDS', 'KINDS', 'ACTION_KINDS', 'FOLLOW_UP_DAYS', 'parseVaultFiles', 'checkCrm', 'crmWarnings', 'leadBoard', 'followUps', 'company', 'contacts', 'timeline', 'theDay'];
// Never in the file, by name (cl-4.security: vault, keychain and browser-key builders, sealed-share helpers, sending).
const NEVER_NAMES = ['personalVaultFiles', 'keychainFile', 'browserFile', 'rotatePersonalFiles', 'movedFiles', 'acceptsSealedFrom', 'sendFiles', 'outboxDraftFile', 'approvalFile', 'TRUSTED', 'newVaultFiles', 'memberFile', 'keyRecord', 'joinKeyCode'];
// The file has whole-line comments only (the header and one line above SCHEMA_IDS): the code is every other line.
const code = (t) => t.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
const demo = () => M.readVault(JSON.parse(readFileSync(join(ROOT, 'crm/site/demo/twin.json'), 'utf8')).files);
const apiDemo = () => API.parseVaultFiles(JSON.parse(readFileSync(join(ROOT, 'crm/site/demo/twin.json'), 'utf8')).files);
const plain = (x) => JSON.parse(JSON.stringify(x, (k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v)));
const NOW = Date.parse('2026-11-20T12:00:00Z');

test('the export list is the allow-list, in names.json and in the file, and nothing more', () => {
  assert.deepEqual(Object.keys(API).sort(), [...ALLOW].sort());
  assert.deepEqual(JSON.parse(readFileSync(join(DIR, 'names.json'), 'utf8')).names, ALLOW);
  const exports = [...FILE.matchAll(/^export\b.*$/gm)].map((m) => m[0]);
  // parseVaultFiles is the model's readVault under the name v1 publishes (cl-4.crm.conductor, 5 Dec 2026).
  assert.deepEqual(exports, [`export { ${ALLOW.map((n) => (n === 'parseVaultFiles' ? 'readVault as parseVaultFiles' : n)).join(', ')} };`], 'one explicit export list, no export * and no exported declaration');
  assert.equal(API.readVault, undefined);
  assert.doesNotMatch(FILE, /export\s*\*/);
});

test('it imports nothing: no static or dynamic import, no require, no worker or script loading', () => {
  const c = code(FILE);
  assert.doesNotMatch(c, /^\s*import\b/m);
  assert.doesNotMatch(c, /\bimport\s*\(/);
  assert.doesNotMatch(c, /\bimport\.meta\b|\brequire\s*\(|\bimportScripts\b|\bnew\s+Worker\b/);
});

test('no network, storage, browser or code-from-text calls; no vault, pki, sgit or send code', () => {
  const c = code(FILE);
  for (const w of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'sendBeacon', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'cookie', 'document', 'window', 'navigator', 'globalThis', 'eval', 'Function', 'crypto', 'postMessage', 'BroadcastChannel'])
    assert.doesNotMatch(c, new RegExp(`\\b${w}\\b`), `${w} is in the file`);
  assert.doesNotMatch(c, /\bself\s*[.[]/, 'the global self (self is only a parameter name here)');
  // A path or host of that code. The bare word sgit_ stays: the model's checks refuse text shaped like an sgit private key.
  assert.doesNotMatch(c, /sg-vault|vendor\/|pki\.js|cell-pki|sgit\.ai|sg-send|send\.sgraph|tools\.sgraph|\.\.\/|\.\/[a-z]/i);
  for (const n of NEVER_NAMES) assert.doesNotMatch(c, new RegExp(`\\b${n}\\b`), `${n} is in the file`);
});

test('the only comments are whole lines: the header and the SCHEMA_IDS line', () => {
  assert.deepEqual(FILE.split('\n').filter((l) => /^\s*\/\//.test(l)).length, 6);
});

test('no data: no vault id, key, token, fingerprint, e-mail address or member name in the file', () => {
  // Shapes, not detectors: the model's KEY_SHAPED regex names '-----BEGIN ... PRIVATE KEY-----' to refuse such text.
  assert.doesNotMatch(FILE, /sgit_public_read_[a-f0-9]{8}|\bk1\.[A-Za-z0-9_-]{20}|sha256:[0-9a-f]{16}\b|-----BEGIN [A-Z ]+-----(\\n|\s)+[A-Za-z0-9+/]{16}/);
  assert.doesNotMatch(FILE, /[A-Za-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}\b/, 'an e-mail address'); // role@Project.owner is a format, not an address
  assert.doesNotMatch(FILE, /\b[0-9a-f]{40,64}\b/, 'a long hex value');
  // No member or contact from the demo vault or the team's profiles (the onboarding schema's wait value 'dinis', the
  // site owner's role in crm.onboarding/1, is schema, not contact data).
  const demoFiles = JSON.parse(readFileSync(join(ROOT, 'crm/site/demo/twin.json'), 'utf8')).files, words = new Set();
  for (const [p, t] of Object.entries(demoFiles)) if (/^(people|orgs)\//.test(p)) { const r = typeof t === 'string' ? JSON.parse(t) : t; for (const k of ['name', 'email', 'domain']) if (r[k]) words.add(r[k]); }
  for (const f of readdirSync(join(ROOT, 'site/data/team'))) if (f.endsWith('.json')) { const r = JSON.parse(readFileSync(join(ROOT, 'site/data/team', f), 'utf8')); if (r.kind === 'person' && r.name) words.add(r.name); }
  assert.ok(words.size > 10);
  for (const w of words) assert.ok(!FILE.includes(w), `${w} is in the file`);
});

test('every top-level declaration in the file is reached from the allow-list (nothing extra copied in)', () => {
  const decls = declarations(FILE).map((d) => d.name);
  const model = new Set(declarations(readFileSync(join(ROOT, 'crm/model/crm.mjs'), 'utf8')).flatMap((d) => d.names));
  for (const n of decls) assert.ok(model.has(n) || n === 'SCHEMA_IDS', `${n} is not from the model`);
  assert.ok(decls.length < 140, `${decls.length} declarations`);
});

test('the model has only declarations, comments and closers at column 0 (what build-api relies on)', () => {
  const odd = readFileSync(join(ROOT, 'crm/model/crm.mjs'), 'utf8').split('\n').filter((l) => l && !/^(\s|\/\/|[}\])]|(export\s+)?(async\s+)?(function\*?|const|let|class)\s)/.test(l));
  assert.deepEqual(odd, []);
});

test('same answers as the model on the demo vault', () => {
  const v = demo(), a = apiDemo();
  assert.deepEqual(plain(a), plain(v));
  assert.deepEqual(API.checkCrm(a), M.checkCrm(v));
  assert.deepEqual(API.crmWarnings(a), M.crmWarnings(v));
  assert.deepEqual(plain(API.leadBoard(a, NOW)), plain(M.leadBoard(v, NOW)));
  assert.deepEqual(plain(API.followUps(a, NOW)), plain(M.followUps(v, NOW)));
  assert.deepEqual(plain(API.contacts(a)), plain(M.contacts(v)));
  assert.deepEqual(plain(API.theDay(a, NOW)), plain(M.theDay(v, NOW)));
  const org = v.orgs[0].id;
  assert.deepEqual(plain(API.company(a, org, NOW)), plain(M.company(v, org, NOW)));
  assert.deepEqual(plain(API.timeline(a, org)), plain(M.timeline(v, org)));
  assert.deepEqual(plain(API.STAGES), plain(M.STAGES));
  assert.deepEqual([API.KINDS, API.ACTION_KINDS, API.FOLLOW_UP_DAYS], [M.KINDS, M.ACTION_KINDS, M.FOLLOW_UP_DAYS]);
  assert.ok(API.leadBoard(a, NOW).length > 0);
});

test('pure: the same call twice gives the same answer and leaves its input as it was', () => {
  const a = apiDemo(), before = JSON.stringify(plain(a));
  for (const f of [(v) => API.checkCrm(v), (v) => API.crmWarnings(v), (v) => API.leadBoard(v, NOW), (v) => API.followUps(v, NOW), (v) => API.theDay(v, NOW), (v) => API.contacts(v)])
    assert.deepEqual(plain(f(a)), plain(f(a)));
  assert.equal(JSON.stringify(plain(a)), before);
});

test('constants are frozen; SCHEMA_IDS each has its JSON Schema', () => {
  for (const x of [API.STAGES, API.SCHEMA_IDS, API.KINDS, API.ACTION_KINDS]) assert.ok(Object.isFrozen(x));
  assert.ok(API.STAGES.every(Object.isFrozen));
  assert.throws(() => { 'use strict'; API.STAGES.push({ id: 'x' }); });
  const files = new Set(readdirSync(join(ROOT, 'crm/model/schemas')));
  for (const id of API.SCHEMA_IDS) assert.ok(files.has(id.replace('/', '-') + '.json'), id);
});

test('spec page: the site CSP, share tags, one h1, the export list, the changelog and a matching sha256 per file', () => {
  const head = PAGE.slice(0, PAGE.indexOf('</head>'));
  assert.match(head, /<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'">/);
  for (const t of ['og:type', 'og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt']) assert.match(head, new RegExp(`<meta property="${t}" content="[^"]+">`), t);
  for (const t of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) assert.match(head, new RegExp(`<meta name="${t}" content="[^"]+">`), t);
  assert.match(head, /<link rel="stylesheet" href="spec.css">/);
  assert.doesNotMatch(PAGE, /<script|<style|\sstyle=|\son[a-z]+=/i, 'no script, no inline style or handler (the CSP allows neither)');
  assert.equal((PAGE.match(/<h1\b/g) || []).length, 1);
  for (const n of ALLOW) assert.match(PAGE, new RegExp(`<code>${n}\\b`), `${n} on the page`);
  assert.match(PAGE, /id="changelog"/);
  assert.deepEqual(Object.keys(pageHashes(PAGE)).sort(), [...HASHED].sort());
  assert.deepEqual(check(DIR), []);
  for (const f of HASHED) assert.equal(pageHashes(PAGE)[f], sha256(readFileSync(join(DIR, f))));
  assert.deepEqual(PUBLISHED, ['crm.mjs', 'index.html', 'spec.css']);
  assert.doesNotMatch(PAGE, /\u2014/, 'no em dash');
});

test('leak scan: the spec page passes because its long values are its own files\' hashes, and any other is still caught', async () => {
  const { scanText } = await import('../scripts/leak-scan.mjs');
  assert.deepEqual(scanText('crm/api/v1/index.html', PAGE), []);
  const stray = PAGE.replace('<h2 id="files">', `<p>${sha256('a made-up value, not a file here')}</p><h2 id="files">`);
  assert.ok(scanText('crm/api/v1/index.html', stray).some((f) => f.kind === 'long high-entropy string'));
  assert.ok(scanText('crm/api/v2/notes.html', PAGE).length > 0, 'the rule is for the spec page only');
});
