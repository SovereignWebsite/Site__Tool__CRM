// Build the CRM tool site into crm/_build/site (ignored by git): its own pages (crm/site), the model
// (crm/model/crm.mjs), and, unedited, the page key code (crm/vendor/cell-pki/, from the Email Cell's src/app/pki.js)
// and pinned vendor libraries (crm/vendor/sg-vault, pki, jsqr, qrcode-generator, each with its VENDOR.json).
// Use: node crm/scripts/build-site.mjs [out]. Serve the output folder as is; the keeper copies the changed files
// into site/app/. By crm.dev.a@AgentiCCells.dinis, 2026-11-23. Moved from AgentiCCells__Cell__Email into
// Site__Tool__CRM on 1 Dec 2026 (cl-1.conductor.crm). Apache-2.0.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export function buildSite(out = join(ROOT, 'crm/_build/site')) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(join(ROOT, 'crm/site'), out, { recursive: true });
  cpSync(join(ROOT, 'crm/model/crm.mjs'), join(out, 'crm.mjs'));
  cpSync(join(ROOT, 'crm/llm/llm.mjs'), join(out, 'llm.mjs')); // the Ask panel's providers (site/ask.js), cl-1.crm.llm
  cpSync(join(ROOT, 'crm/llm/panel.mjs'), join(out, 'panel.mjs')); // the Ask panel itself, shared with the vault app
  cpSync(join(ROOT, 'crm/llm/agent.mjs'), join(out, 'agent.mjs')); // the browser agent's loop (org-task0059), cl-1.crm.llm
  cpSync(join(ROOT, 'crm/llm/tools.mjs'), join(out, 'tools.mjs')); // and its tools, shared with the vault app and crm.ios
  cpSync(join(ROOT, 'crm/vendor/sg-vault'), join(out, 'vendor/sg-vault'), { recursive: true });
  // The pages' records (crm.page-workflow/1, crm/admin/page-workflows/) for "About this page" (org-task0069): one small
  // index by route, with only what the panel shows. Public text only, the same as /admin/pages/.
  const PW = join(ROOT, 'crm/admin/page-workflows');
  const pages = (existsSync(PW) ? readdirSync(PW) : []).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(join(PW, f), 'utf8')))
    .filter((r) => r && r.schema === 'crm.page-workflow/1').map((r) => ({ page: r.page, route: r.route, question: r.question || '', ux_level: r.ux_level || null, version: (r.versions || [])[0]?.v || null }));
  mkdirSync(join(out, 'page-workflows'), { recursive: true });
  writeFileSync(join(out, 'page-workflows/index.json'), JSON.stringify({ about: 'The pages\' records by route, for About this page; from crm/admin/page-workflows/.', pages }, null, 1) + '\n');
  cpSync(join(ROOT, 'crm/vendor/pki'), join(out, 'vendor/pki'), { recursive: true });
  cpSync(join(ROOT, 'crm/vendor/jsqr'), join(out, 'vendor/jsqr'), { recursive: true });
  cpSync(join(ROOT, 'crm/vendor/qrcode-generator'), join(out, 'vendor/qrcode-generator'), { recursive: true });
  // The senders whose sealed codes this site opens: the CRM keepers' published keys (crm/team/keys/): crm.dev.a (codes it
  // already issued) and cl-2.crm.dev, its successor (30 Nov 2026).
  const TRUSTED = ['crm-dev-a-agenticcells', 'cl-2-crm-dev-sovereignwebsite', 'cl-1-maestro-sovereignwebsite'].map((n) => { const b = JSON.parse(readFileSync(join(ROOT, `crm/team/keys/${n}.json`), 'utf8')); return { label: b.agent || b.label, bundle: { v: b.v, encrypt: b.encrypt, sign: b.sign, label: b.label, fingerprint: b.fingerprint, signing_fingerprint: b.signing_fingerprint } }; });
  writeFileSync(join(out, 'trusted.js'), `// Built by crm/scripts/build-site.mjs from crm/team/keys/: the senders whose sealed codes this site opens.\nexport const TRUSTED = ${JSON.stringify(TRUSTED, null, 2)};\n`);
  let version = 'dev';
  try { version = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch {}
  // mail.dev.a's sign-off functions, unedited, pinned to a commit (crm/vendor/cell-signoff/<commit>/README.md).
  cpSync(join(ROOT, 'crm/vendor/cell-signoff/3a1bb14/signoff.mjs'), join(out, 'signoff.mjs'));
  writeFileSync(join(out, 'pki.js'), readFileSync(join(ROOT, 'crm/vendor/cell-pki/aa1311b/pki.js'), 'utf8').replaceAll('__VERSION__', version));
  writeFileSync(join(out, 'version.json'), JSON.stringify({ site: 'crm.tool.sovereignweb.site', commit: version, built: new Date().toISOString().slice(0, 19) + 'Z', from: 'Site__Tool__CRM dev crm/' }, null, 2) + '\n');
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) console.log('built', buildSite(process.argv[2]));
