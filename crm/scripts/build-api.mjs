// The CRM's library for other sites, /api/v1/crm.mjs (record 2026-12-05__crm-u4-spec-page-and-library, with
// cl-4.security's conditions): a curated, read-only, pure subset of crm/model/crm.mjs. Same input, same output; no I/O.
// The published file is standalone: only the allow-listed names (crm/api/v1/names.json) and the model's top-level
// declarations they reach are copied into it, nothing else, then one explicit export list. No import, no `export *`.
// v1 is frozen once published: the committed crm/api/v1/crm.mjs is the source of truth and is never rebuilt from the
// model; a widening or breaking change is /api/v2/. The spec page (crm/api/v1/index.html) lists a sha256 per file.
//   node crm/scripts/build-api.mjs                 check: each file's sha256 matches the spec page
//   node crm/scripts/build-api.mjs --make v1       write crm/api/v1/crm.mjs from the model (refused once it exists)
//   node crm/scripts/build-api.mjs --stamp         write the files' sha256 into the spec page (after editing spec.css)
//   node crm/scripts/build-api.mjs --out DIR       check, then copy the published files to DIR/api/v1/ (to serve)
// The keeper copies crm/api/v1/{crm.mjs,index.html,spec.css} to site/api/v1/. By cl-4.crm.admin-dev, 5 Dec 2026. Apache-2.0.
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const API = join(ROOT, 'crm/api/v1');
export const PUBLISHED = ['crm.mjs', 'index.html', 'spec.css']; // index.html cannot carry its own sha256
export const HASHED = ['crm.mjs', 'spec.css'];
export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// The model's top-level declarations, in order: { names, deps:Set, text }. A declaration starts at column 0 with
// function, const, let or class (optionally exported); the comment lines just above it belong to it. crm.mjs has no
// other top-level statements (the test checks that it still holds).
const DECL = /^(?:export\s+)?(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/;
export function declarations(src) {
  const lines = src.split('\n'), starts = [];
  // A const line may declare more than one upper-case name (const FPK = /…/, K1 = /…/;): each is a name of it.
  lines.forEach((l, i) => { const m = DECL.exec(l); if (m) starts.push({ i, name: m[1], also: /^(?:export\s+)?const\s/.test(l) ? [...l.matchAll(/,\s*([A-Z][A-Z0-9_]*)\s*=\s*[/[]/g)].map((x) => x[1]) : [] }); });
  const out = [];
  starts.forEach((s, k) => {
    let from = s.i; while (from > 0 && /^\/\//.test(lines[from - 1]) && !(k > 0 && from - 1 <= starts[k - 1].i)) from--;
    const next = starts[k + 1]; let to = next ? next.i : lines.length;
    if (next) while (to - 1 > s.i && /^\/\//.test(lines[to - 1])) to--; // the next one's comment
    out.push({ name: s.name, names: [s.name, ...s.also], start: s.i, text: lines.slice(from, to).join('\n').replace(/\s+$/, '') });
  });
  return out;
}
// Strip strings, template text and comments so a name inside text is not taken for a use (a rough lexer: enough for
// crm.mjs, and the forbidden-names test catches anything it lets through).
const code = (t) => t.replace(/\/\/[^\n]*/g, '').replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, "''");
export function closure(src, names) {
  const decls = declarations(src), by = new Map(decls.flatMap((d) => d.names.map((n) => [n, d])));
  for (const n of names) if (!by.has(n)) throw new Error(`build-api: ${n} is not a top-level name in the model`);
  const keep = new Set(), todo = [...names];
  while (todo.length) {
    const d = by.get(todo.pop()); if (keep.has(d)) continue; keep.add(d);
    const body = code(d.text.replace(DECL, ''));
    for (const id of new Set(body.match(/[A-Za-z_$][\w$]*/g) || [])) if (by.has(id) && !keep.has(by.get(id))) todo.push(id);
  }
  return decls.filter((d) => keep.has(d));
}
// SCHEMA_IDS is the one name not taken from the model: the record schemas checkCrm reads, each with its JSON Schema in
// crm/model/schemas/. Exported constants are frozen, so one importer cannot change them for another.
// from_model maps an exported name to the model function it is (readVault is exported as parseVaultFiles).
export function make(src, { names, header, schema_ids = [], from_model = {} }) {
  const own = names.filter((n) => n !== 'SCHEMA_IDS').map((n) => from_model[n] || n);
  // Whole-line comments are left out: they are the model's working notes (records, agents, dates), not the API's
  // documentation, which is the spec page. The code is copied as it is.
  const kept = closure(src, own).map((d) => d.text.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n').replace(/^export\s+/, ''));
  const ids = names.includes('SCHEMA_IDS') ? `\n\n// The record schemas this library reads and checks (JSON Schema for each: crm/model/schemas/<id with - for />.json).\nconst SCHEMA_IDS = ${JSON.stringify(schema_ids)};` : '';
  const freeze = names.filter((n) => /^[A-Z][A-Z0-9_]*$/.test(n));
  return `${header}\n\n${kept.join('\n')}${ids}\n\nfor (const x of [${freeze.join(', ')}]) if (typeof x === 'object') { for (const y of x) if (typeof y === 'object') Object.freeze(y); Object.freeze(x); }\n\nexport { ${names.map((n) => (from_model[n] ? `${from_model[n]} as ${n}` : n)).join(', ')} };\n`;
}

const HEADER = (names) => [
  '// /api/v1/crm.mjs: the CRM\'s library for other sites. Built once by crm/scripts/build-api.mjs from crm/model/crm.mjs',
  `// (Site__Tool__CRM, dev ${process.env.API_FROM || 'HEAD'}), then frozen: a change is /api/v2/. A pure, read-only subset: same input,`,
  '// same output; no network, no storage, no keys, no data. Spec, changelog and sha256: /api/v1/. Load a pinned copy, or',
  '// this versioned path with Subresource Integrity; never a live, unpinned import. Apache-2.0.',
  `// Exports: ${names.join(', ')}.`,
].join('\n');

// The sha256 lines on the spec page: <code data-file="crm.mjs">hex</code>.
export const pageHashes = (html) => Object.fromEntries([...html.matchAll(/<code data-file="([^"]+)">([0-9a-f]{64})<\/code>/g)].map((m) => [m[1], m[2]]));
// Write each file's sha256, size and (for crm.mjs) Subresource Integrity value into the spec page.
export function stamp(dir = API) {
  const f = join(dir, 'index.html'); let html = readFileSync(f, 'utf8');
  for (const n of HASHED) {
    const buf = readFileSync(join(dir, n)), size = buf.length.toLocaleString('en-GB');
    html = html.replace(new RegExp(`(<tr><td><a href="${n}">${n}</a></td><td>)[^<]*(</td><td><code data-file="${n}">)[^<]*(</code>)`), `$1${size}$2${sha256(buf)}$3`);
    if (n === 'crm.mjs') html = html.replace(/sha384-[A-Za-z0-9+/=]{64}/g, 'sha384-' + createHash('sha384').update(buf).digest('base64'));
  }
  writeFileSync(f, html);
}
export function check(dir = API) {
  const want = pageHashes(readFileSync(join(dir, 'index.html'), 'utf8')), bad = [];
  for (const f of HASHED) { const got = sha256(readFileSync(join(dir, f))); if (want[f] !== got) bad.push(`${f}: page says ${want[f] || 'nothing'}, file is ${got}`); }
  return bad;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), at = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : null);
  if (at('--make')) {
    const v = at('--make'), dir = join(ROOT, 'crm/api', v), file = join(dir, 'crm.mjs');
    if (existsSync(file)) { console.error(`build-api: ${file} exists; ${v} is frozen, make a new version instead`); process.exit(1); }
    const { names, schema_ids, from_model } = JSON.parse(readFileSync(join(dir, 'names.json'), 'utf8'));
    for (const id of schema_ids) if (!existsSync(join(ROOT, 'crm/model/schemas', id.replace('/', '-') + '.json'))) throw new Error(`build-api: no JSON Schema for ${id}`);
    writeFileSync(file, make(readFileSync(join(ROOT, 'crm/model/crm.mjs'), 'utf8'), { names, header: HEADER(names), schema_ids, from_model }));
    stamp(dir);
    console.log(`wrote ${file}, sha256 ${sha256(readFileSync(file))}, and its sha256 into the spec page`);
  } else {
    if (a.includes('--stamp')) stamp();
    const bad = check();
    if (bad.length) { console.error('build-api: the spec page and the files differ\n' + bad.join('\n')); process.exit(1); }
    const out = at('--out');
    if (out) { mkdirSync(join(out, 'api/v1'), { recursive: true }); for (const f of PUBLISHED) copyFileSync(join(API, f), join(out, 'api/v1', f)); }
    console.log(`build-api: ${HASHED.join(', ')} match the spec page${out ? `; copied to ${join(out, 'api/v1')}` : ''}`);
  }
}
