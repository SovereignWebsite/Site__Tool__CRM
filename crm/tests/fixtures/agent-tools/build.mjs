// Builds the shared agent-tools fixture (agreed with crm.ios, 1 Dec 2026): two made-up vaults and the exact text each read
// tool must return for each call, at a fixed now. vault-o03.json is the demo's company o03 as crm.ios used it; vault-many.json
// is generated here (45 made-up companies at reserved example domains) for the limits, overdue, done and [hidden] cases.
// Use: node crm/tests/fixtures/agent-tools/build.mjs   (writes vault-many.json and expected.json beside this file)
// expected.json is the contract: change it only with crm.ios. By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as crm from '../../../model/crm.mjs';
import { unsecret } from '../../../llm/llm.mjs';
import { capText } from '../../../llm/agent.mjs';
import { makeReadTools } from '../../../llm/tools.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const NOW = '2026-12-01T12:00:00Z';
const j = (o) => JSON.stringify(o, null, 2) + '\n';

export function manyVault() {
  const stages = { schema: 'crm.stages/1', synthetic: true, stages: [{ id: 'new', name: 'New' }, { id: 'talking', name: 'Talking' }, { id: 'won', name: 'Done', done: true }, { id: 'parked', name: 'Parked' }] };
  const files = { 'manifest.json': j({ schema: 'crm.vault/1', synthetic: true, name: 'Example Many (made up)', about: 'Made up for the shared agent-tools tests' }), 'crm/stages.json': j(stages) };
  const pad = (n) => String(n).padStart(2, '0');
  for (let i = 1; i <= 45; i++) {
    const id = `m${pad(i)}`;
    files[`orgs/${id}.json`] = j({ schema: 'demo.org/1', synthetic: true, id, name: `Example Many ${pad(i)}`, domain: `many${pad(i)}.example.org`, kind: 'prospect' });
    const lead = { schema: 'crm.lead/1', synthetic: true, org: id, stage: 'new', owner: 'Owner A', next_step: 'Say hello', next_step_due: `2026-12-${pad(10 + (i % 15))}` };
    if (i === 1) Object.assign(lead, { stage: 'talking', next_step: 'Send the deck', next_step_due: '2026-11-28' });
    if (i === 2) Object.assign(lead, { stage: 'won', next_step: 'Nothing more', next_step_due: '2026-11-20' });
    if (i === 3) Object.assign(lead, { next_step: `Use the code k1.${'A'.repeat(64)} to log in`, next_step_due: '2026-12-02' });
    files[`crm/leads/${id}.json`] = j(lead);
  }
  files['people/q01.json'] = j({ schema: 'demo.person/1', synthetic: true, id: 'q01', name: 'Ana Example', org: 'm01', role: 'CEO' });
  files['people/q02.json'] = j({ schema: 'demo.person/1', synthetic: true, id: 'q02', name: 'Ana Other', org: 'm02' });
  files['crm/decisions/m02.json'] = j({ schema: 'crm.decision/1', synthetic: true, org: 'm02', question: 'Close Example Many 02?', options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }], recommendation: 'yes', asked_by: 'Owner A', asked_at: '2026-11-20T10:00:00Z', due: '2026-11-25', answer: { option: 'yes', by: 'Owner A', at: '2026-11-24T09:00:00Z', note: 'done' } });
  return { schema: 'crm.agent-tools.vault/1', synthetic: true, about: 'Made up: 45 companies at reserved example domains, for limits, overdue, done and [hidden].', now: NOW, files };
}

export const CALLS = {
  'vault-o03.json': [['crm_summary', {}], ['board', { stage: '' }], ['board', { stage: 'Moon' }], ['board', { stage: 'Proposal' }], ['company', { name_or_id: 'example security' }], ['company', { name_or_id: 'nobody' }], ['decisions', { open_only: true }], ['decisions', { open_only: false }], ['decision', { id: 'o03' }], ['decision', { id: 'nothing like it' }], ['find_person', { name: 'inês' }], ['find_person', { name: 'ines' }], ['find_person', { name: 'zoe' }], ['due', { days: 2 }], ['due', { days: 1 }]],
  'vault-many.json': [['crm_summary', {}], ['board', { stage: '' }], ['board', { stage: 'talking' }], ['company', { name_or_id: 'm03' }], ['decisions', { open_only: true }], ['decisions', { open_only: false }], ['decision', { id: 'm02' }], ['find_person', { name: 'ana' }], ['due', { days: 1 }], ['due', { days: 0 }]],
};

export async function expected() {
  const out = { schema: 'crm.agent-tools.expected/1', now: NOW, rules: 'Short plain text; at most 40 rows, then "and N more."; at most 4,000 characters, cut at a whole row; secret-shaped text as [hidden] (llm.mjs unsecret).', calls: [] };
  for (const [vault, calls] of Object.entries(CALLS)) {
    const fx = JSON.parse(readFileSync(join(HERE, vault), 'utf8'));
    const v = crm.readVault(fx.files);
    const tools = makeReadTools({ v, crm, now: Date.parse(fx.now), hide: unsecret, cap: (t) => capText(t) });
    for (const [tool, args] of calls) out.calls.push({ vault, tool, args, text: await tools.find((t) => t.name === tool).run(args) });
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(join(HERE, 'vault-many.json'), JSON.stringify(manyVault(), null, 1) + '\n');
  writeFileSync(join(HERE, 'expected.json'), JSON.stringify(await expected(), null, 1) + '\n');
  console.log('wrote vault-many.json and expected.json');
}
