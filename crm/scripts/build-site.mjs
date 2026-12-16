// Build the CRM tool site into crm/_build/site (ignored by git): its own pages (crm/site), the model
// (crm/model/crm.mjs), and, unedited, the page key code (crm/vendor/cell-pki/, from the Email Cell's src/app/pki.js)
// and pinned vendor libraries (crm/vendor/sg-vault, pki, jsqr, qrcode-generator, each with its VENDOR.json).
// Use: node crm/scripts/build-site.mjs [out]. Serve the output folder as is; the keeper copies the changed files
// into site/app/. By crm.dev.a@AgentiCCells.dinis, 2026-11-23. Moved from AgentiCCells__Cell__Email into
// Site__Tool__CRM on 1 Dec 2026 (cl-1.conductor.crm). Apache-2.0.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { readVault, uxFor, sectionsFor } from '../model/crm.mjs';
import * as FV from '../site/firstvisit.mjs';
import * as AV from '../site/agentview.mjs';
import * as CP from '../tools/check-pages.mjs'; // P1: the page folders, checked, as /data/pages.json

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// Read once when this module loads (the record check is async; buildSite stays synchronous for its callers).
const FEEDBACK = await (await import(pathToFileURL(join(ROOT, 'crm/tools/feedback-recipients.mjs')))).buildRecipients(ROOT);
export function buildSite(out = join(ROOT, 'crm/_build/site')) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(join(ROOT, 'crm/site'), out, { recursive: true });
  cpSync(join(ROOT, 'crm/model/crm.mjs'), join(out, 'crm.mjs'));
  cpSync(join(ROOT, 'crm/model/path.mjs'), join(out, 'path.mjs')); // priority and the eight-step path (imports ./crm.mjs)
  cpSync(join(ROOT, 'crm/model/search.mjs'), join(out, 'search.mjs')); // S1: the header search (imports ./debriefs.mjs)
  cpSync(join(ROOT, 'crm/model/person.mjs'), join(out, 'person.mjs')); // F5: one person's page (imports ./crm.mjs, ./events.mjs, ./debriefs.mjs)
  cpSync(join(ROOT, 'crm/model/events.mjs'), join(out, 'events.mjs')); // R38 events, day folders and strands (imports ./crm.mjs, ./path.mjs)
  cpSync(join(ROOT, 'crm/model/debriefs.mjs'), join(out, 'debriefs.mjs')); // R39-1 the mini debriefs, read only (no imports)
  cpSync(join(ROOT, 'crm/llm/llm.mjs'), join(out, 'llm.mjs')); // the Ask panel's providers (site/ask.js), cl-1.crm.llm
  cpSync(join(ROOT, 'crm/llm/panel.mjs'), join(out, 'panel.mjs')); // the Ask panel itself, shared with the vault app
  cpSync(join(ROOT, 'crm/llm/agent.mjs'), join(out, 'agent.mjs')); // the browser agent's loop (org-task0059), cl-1.crm.llm
  cpSync(join(ROOT, 'crm/llm/tools.mjs'), join(out, 'tools.mjs')); // and its tools, shared with the vault app and crm.ios
  cpSync(join(ROOT, 'crm/vendor/sg-vault'), join(out, 'vendor/sg-vault'), { recursive: true });
  cpSync(join(ROOT, 'crm/vendor/pki'), join(out, 'vendor/pki'), { recursive: true });
  cpSync(join(ROOT, 'crm/vendor/jsqr'), join(out, 'vendor/jsqr'), { recursive: true });
  cpSync(join(ROOT, 'crm/vendor/qrcode-generator'), join(out, 'vendor/qrcode-generator'), { recursive: true });
  // The senders whose sealed codes this site opens: the CRM keepers' published keys (crm/team/keys/): crm.dev.a (codes it
  // already issued) and cl-2.crm.dev, its successor (30 Nov 2026).
  const TRUSTED = ['crm-dev-a-agenticcells', 'cl-2-crm-dev-sovereignwebsite', 'cl-1-maestro-sovereignwebsite'].map((n) => { const b = JSON.parse(readFileSync(join(ROOT, `crm/team/keys/${n}.json`), 'utf8')); return { label: b.agent || b.label, bundle: { v: b.v, encrypt: b.encrypt, sign: b.sign, label: b.label, fingerprint: b.fingerprint, signing_fingerprint: b.signing_fingerprint } }; });
  writeFileSync(join(out, 'trusted.js'), `// Built by crm/scripts/build-site.mjs from crm/team/keys/: the senders whose sealed codes this site opens.\nexport const TRUSTED = ${JSON.stringify(TRUSTED, null, 2)};\n`);
  // Feedback's recipients (org-task0089; Dinis, org-dec00060: Dinis and the team's agents): people checked from their
  // pki.sgit.ai record against the pinned root, agents from crm/team/keys/. Public keys only. A missing or failing entry is
  // left out and named here, never silently (crm/tools/feedback-recipients.mjs).
  {
    const fb = FEEDBACK;
    mkdirSync(join(out, 'feedback'), { recursive: true });
    writeFileSync(join(out, 'feedback/recipients.json'), JSON.stringify({ about: fb.about, pinned_root: fb.pinned_root, recipients: fb.recipients }, null, 2) + '\n');
    for (const x of fb.skipped) console.warn(`feedback recipients: left out ${x}`);
  }
  let version = 'dev';
  try { version = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch {}
  // The Gmail tool's sign-off functions, unedited, pinned to a commit (crm/vendor/gmail-signoff/<commit>/README.md).
  cpSync(join(ROOT, 'crm/vendor/gmail-signoff/e31d4c2/signoff.mjs'), join(out, 'signoff.mjs'));
  // The Gmail tool's sending rules, unedited, pinned to a commit (crm/vendor/gmail-send/<commit>/README.md).
  cpSync(join(ROOT, 'crm/vendor/gmail-send/e31d4c2/send.js'), join(out, 'gmail-send.js'));
  writeFileSync(join(out, 'pki.js'), readFileSync(join(ROOT, 'crm/vendor/cell-pki/aa1311b/pki.js'), 'utf8').replaceAll('__VERSION__', version));
  writeFileSync(join(out, 'version.json'), JSON.stringify({ site: 'crm.tool.sovereignweb.site', commit: version, built: new Date().toISOString().slice(0, 19) + 'Z', from: 'Site__Tool__CRM dev crm/' }, null, 2) + '\n');
  agentFiles(out);
  return out;
}
// The agent views of the demo as static files (org-task0079; cl-1.crm.sherpa's walk 07: a hash route gives an agent with
// curl only the HTML shell): agent/<page>.json and .md, from the same agentDoc the page draws at ?view=agent, on the demo
// bundle at its own clock. agent/records.json: the page records' route, name, question and UX level, for the page too.
function agentFiles(out) {
  const dir = join(ROOT, 'crm/admin/page-workflows'), records = {};
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) { const r = JSON.parse(readFileSync(join(dir, f), 'utf8')); records[r.page] = { route: r.route, name: r.name ?? null, question: r.question, ux_level: r.ux_level ?? null }; } // every key, null when the record has none
  const b = JSON.parse(readFileSync(join(out, 'demo/twin.json'), 'utf8'));
  if (!b.synthetic) throw new Error('the demo bundle is not marked synthetic');
  const v = readVault(b.files), now = Date.parse(v.manifest.generated_at);
  mkdirSync(join(out, 'agent'), { recursive: true });
  writeFileSync(join(out, 'agent/records.json'), JSON.stringify(records, null, 1) + '\n');
  // P1 (built in first, Dinis 16 Dec 16:47 UTC): the page folders, checked, as /data/pages.json for Admin's Pages view and
  // the side panel. A folder that does not check out stops the build, as CI's check does.
  { const { errors, pages } = CP.checkPages(ROOT, { ids: [...CP.routerPages(ROOT), ...CP.OUTSIDE_ROUTER] });
    if (errors.length) throw new Error('crm/pages/ does not check out:\n' + errors.join('\n'));
    mkdirSync(join(out, 'data'), { recursive: true }); writeFileSync(join(out, 'data/pages.json'), JSON.stringify(CP.pagesJson(pages), null, 1) + '\n'); }
  for (const page of AV.AGENT_PAGES) {
    // The demo is the owner's view: the owner's built-in menu (cl-1.crm.design's rule 5), as the page draws it.
    const doc = AV.agentDoc(v, page, { now, files: b.files, profile: 'owner', me: 'Owner A', records, menu: FV.menuDoc(FV.myMenu('owner', uxFor(v, null, { profile: 'owner' }), sectionsFor(v.manifest))) });
    writeFileSync(join(out, `agent/${page}.json`), JSON.stringify(doc, null, 1) + '\n');
    writeFileSync(join(out, `agent/${page}.md`), AV.agentMarkdown(doc));
  }
}
if (import.meta.url === `file://${process.argv[1]}`) console.log('built', buildSite(process.argv[2]));
