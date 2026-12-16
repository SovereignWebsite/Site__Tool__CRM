// Build the Add to Gmail page (crm/gmail/) into its own folder, for whichever home Dinis chooses (crm/gmail/config.mjs):
// its own origin (gmail.crm.tool.sovereignweb.site, served from the output folder's root) or /app/gmail/ on the CRM's
// origin. Nothing of the CRM's page code is loaded from the CRM's origin: what the page needs is copied in, unedited
// (crm.mjs, vault.js, the Gmail tool's signoff.mjs and send.js at e31d4c2, sg-vault and pki). No pki.js page key: the
// page keeps nothing at rest. Use: node crm/scripts/build-gmail.mjs [out] [home].
// By cl-2.crm.gmail@dinis gen 2, 9 Dec 2026. Apache-2.0.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { configFor, HOME } from '../gmail/config.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = ['config.mjs', 'oauth.mjs', 'api.mjs', 'add.mjs', 'inbox.mjs', 'gmail.js', 'gmail.css'];

export function buildGmail(out = join(ROOT, 'crm/_build/gmail'), home = HOME) {
  const cfg = configFor(home);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of SRC) cpSync(join(ROOT, 'crm/gmail', f), join(out, f));
  // config.mjs as built names the home it was built for.
  writeFileSync(join(out, 'config.mjs'), readFileSync(join(ROOT, 'crm/gmail/config.mjs'), 'utf8').replace(/^export const HOME = '[^']*';$/m, `export const HOME = '${home}';`));
  writeFileSync(join(out, 'index.html'), readFileSync(join(ROOT, 'crm/gmail/index.html'), 'utf8').replaceAll('__URL__', cfg.redirect_uri));
  cpSync(join(ROOT, 'crm/model/crm.mjs'), join(out, 'crm.mjs'));
  cpSync(join(ROOT, 'crm/site/vault.js'), join(out, 'vault.js'));
  // vault.js's own imports (RB1, C1): without them the page's module graph fails and the page stays blank (found by I1).
  for (const f of ['writeresult.mjs', 'vault-cache.mjs']) cpSync(join(ROOT, 'crm/site', f), join(out, f));
  cpSync(join(ROOT, 'crm/vendor/gmail-signoff/e31d4c2/signoff.mjs'), join(out, 'signoff.mjs'));
  cpSync(join(ROOT, 'crm/vendor/gmail-send/e31d4c2/send.js'), join(out, 'gmail-send.js'));
  cpSync(join(ROOT, 'crm/vendor/sg-vault'), join(out, 'vendor/sg-vault'), { recursive: true });
  cpSync(join(ROOT, 'crm/vendor/pki'), join(out, 'vendor/pki'), { recursive: true });
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(buildGmail(process.argv[2] || undefined, process.argv[3] || undefined));
