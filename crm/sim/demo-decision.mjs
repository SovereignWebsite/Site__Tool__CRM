// A made-up decision for the CRM's own demo bundle (crm/site/demo/twin.json), so the decision page (a big button per
// option, the context, the graph) can be seen and filmed without a real vault. Only the CRM's bundle changes. Marked
// synthetic; the company and people are the demo's own, on reserved example domains. Re-running replaces it.
// By cl-1.conductor.crm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
//   node crm/sim/demo-decision.mjs crm/site/demo/twin.json
import { readFileSync, writeFileSync } from 'node:fs';
import { readVault, checkCrm, DAY } from '../model/crm.mjs';
const file = process.argv[2]; if (!file) { console.error('use: node crm/sim/demo-decision.mjs <bundle.json>'); process.exit(2); }
const b = JSON.parse(readFileSync(file, 'utf8'));
if (!b.synthetic) { console.error('refusing: not a synthetic bundle'); process.exit(1); }
const now = Date.parse(JSON.parse(b.files['manifest.json']).generated_at), day = (n) => new Date(now + n * DAY).toISOString().slice(0, 10);
const d = { schema: 'crm.decision/1', synthetic: true, org: 'o03', question: 'Offer Example Security (demo) a four-week pilot?',
  options: [{ id: 'yes', label: 'Yes, offer the pilot', then: 'Owner B sends the pilot terms this week' }, { id: 'no', label: 'No', then: 'park the lead and say why' }, { id: 'later', label: 'Ask again in January', then: 'the lead waits' }],
  recommendation: 'yes', why: 'They asked twice, the right person is now known, and a pilot costs us little.',
  context: ['Two replies in November, both asking about a trial (made up for the demo).', 'No contract or price agreed; a pilot is free for four weeks.', 'Owner B has room this week; nobody else is waiting on Owner B.'],
  blocks: ['p03', 'p11'], asked_by: 'Owner B', asked_at: new Date(now - 2 * DAY).toISOString().replace(/\.\d+Z$/, 'Z'), due: day(2) };
b.files['crm/decisions/o03.json'] = JSON.stringify(d, null, 2) + '\n';
const errors = checkCrm(readVault(b.files));
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
writeFileSync(file, JSON.stringify(b));
console.log('demo decision written for o03');
