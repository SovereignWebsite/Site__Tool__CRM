// The CRM app at /app/ is built from crm/ (crm/scripts/build-site.mjs), never copied by hand. Until 16 Dec 2026 a keeper
// copied the build into site/app/; that copy stopped after 4347b48 (15 Dec), so nothing landed in crm/site since reached the
// live site (cl-2.crm.workflow and cl-2.infra, 16 Dec). Now:
//   node crm/scripts/publish-app.mjs [--app <dir>]   build crm/ into <dir> (default site/app): every built file written,
//                                                    every other file removed, except the data agents write there (KEEP)
//   node crm/scripts/publish-app.mjs --check [--app <dir>]   say how <dir> differs from a fresh build; exit 1 if it does
// Pages (.github/workflows/pages.yml) and tools/check.sh run the first before the site is built, so what is published is
// always this commit's crm/. CI (crm-tests.yml) runs --check on the committed site/app, so the copy in git cannot drift:
// a landing runs this script and commits site/app with the change. The commit stamp (version.json's commit and built,
// and the ?v=<commit> pki.js puts on its imports) is not compared, as it differs on every commit.
// By cl-2.crm.dev@dinis gen 3, 16 Dec 2026 (cl-2.crm.conductor gen 12's ask, 19:26 and 19:38 UTC). Apache-2.0.
import { mkdtempSync, rmSync, readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync, rmdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildSite } from './build-site.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// Written into site/app by agents and keepers, not built from crm/: kept as they are, never compared.
export const KEEP = [/^for\/(index\.json|sha256-[0-9a-f]{16}\/index\.json)$/, /^send\/inbox\.json$/];
const kept = (p) => KEEP.some((r) => r.test(p));

const files = (d, base = d, out = []) => { if (!existsSync(d)) return out; for (const x of readdirSync(d, { withFileTypes: true })) { const p = join(d, x.name); if (x.isDirectory()) files(p, base, out); else out.push(relative(base, p).split('\\').join('/')); } return out; };
const commitOf = (dir) => { try { return JSON.parse(readFileSync(join(dir, 'version.json'), 'utf8')).commit || ''; } catch { return ''; } };
// A file's bytes with its own build's commit stamp taken out.
function plain(dir, p) {
  const b = readFileSync(join(dir, p));
  if (p === 'version.json') { try { const v = JSON.parse(b); delete v.commit; delete v.built; return JSON.stringify(v); } catch { return b.toString(); } }
  if (p === 'pki.js') { const c = commitOf(dir); return c ? b.toString().split(c).join('<commit>') : b.toString(); }
  return b;
}
const same = (a, b) => (Buffer.isBuffer(a) && Buffer.isBuffer(b) ? a.equals(b) : String(a) === String(b));

// { changed, missing, extra }: built files that differ, built files absent from app, app files neither built nor kept.
export function compare(built, app) {
  const want = files(built), have = new Set(files(app));
  const missing = want.filter((p) => !have.has(p));
  const changed = want.filter((p) => have.has(p) && !same(plain(built, p), plain(app, p)));
  const extra = [...have].filter((p) => !want.includes(p) && !kept(p));
  return { changed, missing, extra };
}
export function sync(built, app) {
  mkdirSync(app, { recursive: true });
  const { changed, missing, extra } = compare(built, app);
  // Only what differs: a file whose only change is the commit stamp is left as it is, so two rows synced on different
  // commits do not clash over version.json and pki.js (Pages writes the real stamp at deploy).
  for (const p of [...missing, ...changed]) { mkdirSync(dirname(join(app, p)), { recursive: true }); writeFileSync(join(app, p), readFileSync(join(built, p))); }
  for (const p of extra) unlinkSync(join(app, p));
  const prune = (d) => { for (const x of readdirSync(d, { withFileTypes: true })) if (x.isDirectory()) { prune(join(d, x.name)); if (!readdirSync(join(d, x.name)).length) rmdirSync(join(d, x.name)); } };
  prune(app);
  return { changed, missing, extra };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2), at = args.indexOf('--app');
  const app = at >= 0 ? args[at + 1] : join(ROOT, 'site/app'), check = args.includes('--check');
  const tmp = mkdtempSync(join(tmpdir(), 'crm-app-'));
  try {
    const built = buildSite(join(tmp, 'app'));
    const r = check ? compare(built, app) : sync(built, app);
    const n = r.changed.length + r.missing.length + r.extra.length;
    const list = (w, xs) => (xs.length ? `\n  ${w} (${xs.length}): ${xs.slice(0, 40).join(', ')}${xs.length > 40 ? ', ...' : ''}` : '');
    if (check) {
      console.log(n ? `site/app differs from the build of crm/: run node crm/scripts/publish-app.mjs and commit site/app.${list('changed', r.changed)}${list('not in site/app', r.missing)}${list('not built from crm/', r.extra)}` : `site/app is the build of crm/ (${files(built).length} files; ${KEEP.length} data paths kept).`);
      process.exitCode = n ? 1 : 0;
    } else console.log(`site/app built from crm/: ${r.missing.length} added, ${r.changed.length} changed, ${r.extra.length} removed.`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
