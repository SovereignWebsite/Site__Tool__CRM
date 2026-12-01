// The board migration as a dry run (cl-1.crm.ontologist, 1 Dec 2026; the board-items note, agreed by cl-1.conductor.crm).
//   node crm/tools/board-migration.mjs --vault <a clone of a CRM vault> [--out <folder for the migrated copy>]
// Prints one line per item, the problems, and the counts before and after. With --out it writes the migrated copy there
// (never into --vault), for drift-check --vault <out>. It changes nothing in --vault. Apache-2.0.
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { boardMigration } = await import(pathToFileURL(join(ROOT, 'crm', 'model', 'crm.mjs')));
const opt = (k) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };
const vault = opt('vault'), out = opt('out');
if (!vault) { console.error('board-migration: --vault <folder> is needed'); process.exit(2); }
if (out && existsSync(out) && readdirSync(out).length) { console.error('board-migration: --out must be a new or empty folder'); process.exit(2); }
const files = {};
const walk = (d) => { for (const n of readdirSync(d)) { if (n.startsWith('.')) continue; const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else files[relative(vault, p)] = readFileSync(p, 'utf8'); } };
walk(vault);
const r = boardMigration(files, { at: new Date().toISOString().replace(/\.\d+Z$/, 'Z') });
for (const l of r.lines) console.log(l);
for (const p of r.problems) console.log(`PROBLEM: ${p}`);
console.log(`files ${r.before.files} -> ${r.after.files}; folders ${r.before.folders} -> ${r.after.folders}; folders under orgs/ ${r.before.org_folders} -> ${r.after.org_folders}; written ${Object.keys(r.write).length}, removed ${r.remove.length}`);
if (out) { for (const [p, t] of Object.entries(r.files)) { mkdirSync(dirname(join(out, p)), { recursive: true }); writeFileSync(join(out, p), t); } console.log(`migrated copy written to ${out}`); }
