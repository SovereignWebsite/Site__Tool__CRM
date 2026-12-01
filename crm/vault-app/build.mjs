// Build the CRM vault app: crm/vault-app/app.html with crm/model/crm.mjs inlined (so the app and the CRM tool site
// read a vault the same way) and a made-up demo inlined for when the page is opened outside a vault. Writes
// <out>/index.html and <out>/app.json. Use: node crm/vault-app/build.mjs [out] (default crm/_build/vault-app).
// The demo comes from crm/site/demo/twin.json (synthetic, generator seed 20261123), mail included so follow-ups work, plus a few
// made-up actions, a key, an outbox draft and its approval, so every viewer has something to show.
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function inlineModel(src) {
  if (/^\s*import\s/m.test(src)) throw new Error('crm.mjs must have no imports to be inlined');
  const names = [...src.matchAll(/^export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
  return src.replace(/^export\s+/gm, '') + `\nreturn { ${names.join(', ')} };\n`;
}

// The team's published signing keys, for the vault app's signature badge: public halves only, from crm/team/keys/*.json.
export function teamKeys() {
  const dir = join(ROOT, 'crm/team/keys');
  return readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => JSON.parse(readFileSync(join(dir, n), 'utf8'))).filter((k) => k.sign && k.signing_fingerprint).map((k) => {
    if (/PRIVATE/.test(JSON.stringify(k))) throw new Error(`${k.label}: holds a private part`);
    const spki = k.sign.replace(/-----[^-]+-----|\s/g, '');
    const fp = 'sha256:' + createHash('sha256').update(Buffer.from(spki, 'base64')).digest('hex').slice(0, 16);
    if (fp !== k.signing_fingerprint) throw new Error(`${k.label}: signing fingerprint does not match its key`);
    return { agent: k.agent || k.label, fp, spki };
  });
}

export function demoFiles() {
  const twin = JSON.parse(readFileSync(join(ROOT, 'crm/site/demo/twin.json'), 'utf8'));
  if (twin.synthetic !== true) throw new Error('the demo bundle is not marked synthetic');
  const files = {};
  for (const [p, t] of Object.entries(twin.files)) files[p] = t;
  const j = (o) => JSON.stringify(o, null, 2) + '\n';
  const m = JSON.parse(files['manifest.json']);
  files['manifest.json'] = j({ ...m, name: 'Example CRM (demo)' });
  files['crm/actions/a-demo-01.json'] = j({ schema: 'crm.action/1', id: 'a-demo-01', org: 'o01', person: 'p01', kind: 'meeting', direction: 'out', at: '2026-11-20T10:00:00Z', by: 'Owner A', summary: 'Coffee after the talk; asked for the slides', logged_at: '2026-11-20T12:00:00Z', simulated: true });
  files['crm/actions/a-demo-02.json'] = j({ schema: 'crm.action/1', id: 'a-demo-02', org: 'o02', kind: 'email', direction: 'in', at: '2026-11-22T09:30:00Z', by: 'Owner B', summary: 'They replied: interested, call next week', logged_at: '2026-11-22T10:00:00Z', simulated: true });
  // A made-up key: the code is the right shape and opens nothing.
  files['crm/keys/p01.json'] = j({ schema: 'crm.key/1', person: 'p01', code: 'k1.' + 'A'.repeat(120) + '.' + 'B'.repeat(64) + '.', fp: 'sha256:0000000000000001', enc_fp: 'sha256:0000000000000002', label: 'demo key', how: 'qr', verified_by: 'Owner A', verified_at: '2026-11-21T09:00:00Z', verifier: 'k1.' + 'C'.repeat(120) + '.' + 'D'.repeat(64) + '.', verifier_fp: 'sha256:0000000000000003' });
  const p01 = JSON.parse(files['people/p01.json']);
  files['drafts/d-demo-01.json'] = j({ v: 1, id: 'd-demo-01', crm: { org: 'o01', person: 'p01' }, to: [p01.emails[0]], subject: 'The slides from Monday', text: 'Hi ' + p01.first + ',\n\nHere are the slides, as promised.\n\nBest wishes,\nDemo User\n', attachments: [], created_at: '2026-11-24T09:00:00Z', created_by: 'Owner A' });
  files['drafts/d-demo-01.approved.json'] = j({ draft_id: 'd-demo-01', draft_sha256: '0'.repeat(64), key_fingerprint: 'sha256:0000000000000004', signed_at: '2026-11-24T10:00:00Z', batch_id: 'b-demo-01', sig: 'demo' });
  files['crm/decisions/o01.json'] = j({ schema: 'crm.decision/1', org: 'o01', question: 'Send the proposal this week?', options: [{ id: 'yes', label: 'Yes', then: 'Owner A sends it on Friday' }, { id: 'no', label: 'Not yet', then: 'Wait for their budget' }], recommendation: 'yes', why: 'They asked twice (made up).', context: ['Met at a conference talk', 'Budget unknown'], blocks: ['p01'], asked_by: 'Owner A', asked_at: '2026-11-22T09:00:00Z', due: '2026-11-25' });
  files['people/p01/notes/2026-11-20-coffee.md'] = '# Coffee after the talk\n\nMade up. Wants the slides; follow up on Monday.\n';
  return { schema: 'crm.vault-app.demo/1', synthetic: true, files };
}

export function buildVaultApp(out = join(ROOT, 'crm/_build/vault-app')) {
  const tpl = readFileSync(join(ROOT, 'crm/vault-app/app.html'), 'utf8');
  const model = inlineModel(readFileSync(join(ROOT, 'crm/model/crm.mjs'), 'utf8'));
  // The Ask panel (cl-1.crm.llm): llm.mjs and panel.mjs, inlined the same way; inlineModel throws if either gains an import.
  const llm = inlineModel(readFileSync(join(ROOT, 'crm/llm/llm.mjs'), 'utf8'));
  const panel = inlineModel(readFileSync(join(ROOT, 'crm/llm/panel.mjs'), 'utf8'));
  // The browser agent (cl-1.crm.llm, org-task0043): its loop and its tools, inlined the same way.
  const agent = inlineModel(readFileSync(join(ROOT, 'crm/llm/agent.mjs'), 'utf8'));
  const tools = inlineModel(readFileSync(join(ROOT, 'crm/llm/tools.mjs'), 'utf8'));
  const demo = JSON.stringify(demoFiles()).replaceAll('</', '<\\/');
  if (!tpl.includes('/*__MODEL__*/') || !tpl.includes('/*__DEMO__*/{}') || !tpl.includes('/*__KEYS__*/[]') || !tpl.includes('/*__LLM__*/') || !tpl.includes('/*__PANEL__*/') || !tpl.includes('/*__AGENT__*/') || !tpl.includes('/*__TOOLS__*/')) throw new Error('app.html lost its placeholders');
  const keys = JSON.stringify(teamKeys());
  const html = tpl.replace('/*__MODEL__*/', () => model).replace('/*__DEMO__*/{}', () => '/*__DEMO__*/' + demo).replace('/*__KEYS__*/[]', () => '/*__KEYS__*/' + keys).replace('/*__LLM__*/', () => llm).replace('/*__PANEL__*/', () => panel).replace('/*__AGENT__*/', () => agent).replace('/*__TOOLS__*/', () => tools);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'index.html'), html);
  writeFileSync(join(out, 'app.json'), JSON.stringify({ entry: 'index.html', present: true, auto_open: true, title: 'CRM vault', hud: { mode: 'minimal', show: { llm: false } }, permissions: { llm: { chat: true, usage: true } } }, null, 2) + '\n');
  return { out, bytes: html.length };
}

// Vault of Vaults (Dinis Cruz, 1 Dec 2026: "refactor all the code ... out of this vault, using the VoV technique (since this
// will allow us to reuse this CRM Vault UI code into other CRM Data code"). The UI lives in its own vault (crm-ui/: app.css,
// app.js, version.json, and its own index.html showing the demo); a CRM data vault keeps only its data and a small loader
// (loader/index.html) that loads the UI from the linked UI vault at subvaults/crm-ui/ (a read-only sub-vault link, the
// platform's vault-in-vault: SUB-VAULTS-AND-LINKS.md), with sg.loadCss and sg.loadJs. If the link cannot be read, the
// loader tries crm-ui-fallback/ in the data vault (a copy kept during the move), then says plainly what is missing.
export function buildVoV(out = join(ROOT, 'crm/_build/vov')) {
  const { out: full } = buildVaultApp(join(out, 'crm-ui'));
  const html = readFileSync(join(full, 'index.html'), 'utf8');
  const take = (open, close) => { const i = html.indexOf(open), j = html.indexOf(close, i); if (i < 0 || j < 0) throw new Error(`app.html: no ${open}`); return [i, j + close.length, html.slice(i + open.length, j)]; };
  const [si, sj, css] = take('<style>', '</style>');
  const [ci, cj, js] = take('<script>', '</script>');
  if (html.indexOf('<script', cj) >= 0 || html.indexOf('<style', sj) >= 0) throw new Error('app.html has more than one <style> or <script>: the split would lose one');
  let version = 'dev';
  try { version = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch {}
  writeFileSync(join(full, 'app.css'), css.trim() + '\n');
  writeFileSync(join(full, 'app.js'), js.trim() + '\n');
  writeFileSync(join(full, 'version.json'), JSON.stringify({ app: 'crm-vault-app', commit: version, built: new Date().toISOString().slice(0, 19) + 'Z', from: 'Site__Tool__CRM crm/vault-app' }, null, 2) + '\n');
  writeFileSync(join(full, 'README.md'), `# CRM vault app (the UI)\n\nThe CRM vault's user interface, kept in its own vault so any CRM data vault can use it (Vault of Vaults). A CRM data vault links this vault at \`subvaults/crm-ui\` and its \`index.html\` loads \`app.css\` and \`app.js\` from here. Opened on its own, this vault shows a made-up demo.\n\nBuilt from SovereignWebsite/Site__Tool__CRM \`crm/vault-app\` at ${version} by \`node crm/vault-app/build.mjs vov\`. Code: Apache-2.0.\n`);
  const loader = `<script>
// The CRM data vault's loader (Vault of Vaults): the UI comes from the linked CRM UI vault, this vault holds the data.
(function () {
  var BASES = ['subvaults/crm-ui/', 'crm-ui-fallback/'];
  function say(t) { var m = document.getElementById('main') || document.body; var p = document.createElement('p'); p.className = 'warn'; p.textContent = t; m.innerHTML = ''; m.appendChild(p); try { window.parent && window.parent !== window && window.parent.postMessage({ type: 'sg-app-ready' }, '*'); } catch (e) {} }
  if (!(window.sg && typeof window.sg.loadJs === 'function' && typeof window.sg.loadCss === 'function')) { say('Open this vault in SG/Vault to see it as an app: it loads its screens from the linked CRM UI vault.'); return; }
  (async function () {
    var last = null;
    for (var i = 0; i < BASES.length; i++) {
      try { await window.sg.loadCss(BASES[i] + 'app.css'); await window.sg.loadJs(BASES[i] + 'app.js'); window.__crmUiFrom = BASES[i]; return; } catch (e) { last = e; }
    }
    say('The CRM screens could not be loaded: this vault links them from the CRM UI vault (subvaults/crm-ui), and that link could not be read here (' + (last && last.message || 'unknown') + ').');
  })();
})();
</script>`;
  const shell = html.slice(0, si) + '<style>.warn{font:16px/1.5 system-ui,sans-serif;padding:24px;color:#8a4b00}</style>' + html.slice(sj, ci) + loader + html.slice(cj);
  if (/\/\*__DEMO__\*\/\{"/.test(shell) || shell.length > 20000) throw new Error(`the loader carries app code or data (${shell.length} bytes)`);
  // The admin pages, for the CRM team vault only (Dinis Cruz, 1 Dec 2026): admin/index.html, self-contained.
  mkdirSync(join(out, 'admin'), { recursive: true });
  writeFileSync(join(out, 'admin', 'index.html'), readFileSync(join(ROOT, 'crm/vault-app/admin.html'), 'utf8'));
  mkdirSync(join(out, 'loader'), { recursive: true });
  writeFileSync(join(out, 'loader', 'index.html'), shell);
  return { out, ui_js: js.length, ui_css: css.length, loader: shell.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) console.log(process.argv[2] === 'vov' ? buildVoV(process.argv[3]) : buildVaultApp(process.argv[2]));
