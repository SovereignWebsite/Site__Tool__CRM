// Made-up follow-up records for the CRM's own demo bundle (crm/site/demo/twin.json), so the follow-up screens
// (org-task0025: comments, blockers, calls, initiatives) can be seen without a real vault. Only the CRM's bundle changes.
// The companies and people are the demo's own, on reserved example domains; every text says it is made up. Written
// through the model's own writers, so the records pass its checks. Re-running replaces them.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
//   node crm/sim/demo-followup.mjs crm/site/demo/twin.json
import { readFileSync, writeFileSync } from 'node:fs';
import { readVault, checkCrm, commentFile, initiativeFile, leadInitiativesFile, DAY } from '../model/crm.mjs';
const file = process.argv[2]; if (!file) { console.error('use: node crm/sim/demo-followup.mjs <bundle.json>'); process.exit(2); }
const raw = readFileSync(file, 'utf8'), b = JSON.parse(raw);
if (!b.synthetic) { console.error('refusing: not a synthetic bundle'); process.exit(1); }
for (const p of Object.keys(b.files)) if (/^crm\/(comments|initiatives)\//.test(p)) delete b.files[p];
for (const p of Object.keys(b.files)) if (/^crm\/leads\//.test(p)) { const l = JSON.parse(b.files[p]); if (l.initiatives) { delete l.initiatives; b.files[p] = JSON.stringify(l, null, 2) + '\n'; } }
const now = Date.parse(JSON.parse(b.files['manifest.json']).generated_at), at = (days, h = 10) => new Date(now - days * DAY + (h - 12) * 3600e3).toISOString().replace(/\.\d+Z$/, 'Z');
let v = readVault(b.files);
const put = (files) => { for (const f of files) b.files[f.path] = f.text; v = readVault(b.files); };
put(initiativeFile(v, { id: 'i-demo01', title: 'Pilot sites (demo)', about: 'Four-week pilots for the companies that asked for a trial (made up for the demo).', owner: 'Owner A', at: at(6) }));
put(leadInitiativesFile(v, 'o01', { add: ['i-demo01'], at: at(5) }));
put(leadInitiativesFile(v, 'o03', { add: ['i-demo01'], at: at(5, 11) }));
put(commentFile(v, { id: 'c-demo01', on: { type: 'lead', id: 'o02' }, kind: 'blocker', text: 'Waiting on their security review before we can send dates (made up).', by: 'Owner B', at: at(3) }));
put(commentFile(v, { id: 'c-demo02', on: { type: 'lead', id: 'o03' }, kind: 'call', text: 'Can we walk Hugo through the pilot on a call? (made up)', by: 'Owner A', call: { with: ['p03'], slots: [at(-2, 15)] }, at: at(2) }));
put(commentFile(v, { id: 'c-demo03', on: { type: 'lead', id: 'o01' }, kind: 'blocker', text: 'Need their data-sharing terms first (made up).', by: 'Owner A', at: at(4) }));
put(commentFile(v, { id: 'c-demo04', on: { type: 'lead', id: 'o01' }, kind: 'resolved', text: 'Terms arrived; nothing more needed (made up).', by: 'Owner C', reply_to: 'c-demo03', at: at(1) }));
put(commentFile(v, { id: 'c-demo05', on: { type: 'initiative', id: 'i-demo01' }, kind: 'comment', text: 'Two companies so far; a third may join in January (made up).', by: 'Owner A', at: at(1, 14) }));
const errors = checkCrm(readVault(b.files));
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
writeFileSync(file, JSON.stringify(b) + (raw.endsWith('\n') ? '\n' : ''));
console.log('demo follow-up written: 1 initiative, 2 leads in it, 5 comments');
