// Build the CRM vault app: crm/vault-app/app.html with crm/model/crm.mjs inlined (so the app and the CRM tool site
// read a vault the same way) and a made-up demo inlined for when the page is opened outside a vault. Writes
// <out>/index.html and <out>/app.json. Use: node crm/vault-app/build.mjs [out] (default crm/_build/vault-app).
// The demo comes from crm/site/demo/twin.json (synthetic, generator seed 20261123), mail included so follow-ups work, plus a few
// made-up actions, a key, an outbox draft and its approval, so every viewer has something to show.
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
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

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) console.log(buildVaultApp(process.argv[2]));
