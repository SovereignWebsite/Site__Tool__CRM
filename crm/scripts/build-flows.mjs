// Write crm/model/flows/<id>.json from crm.mjs's FLOWS (org-task0045), one file per state machine, for the app to draw
// and agents to read. Use: node crm/scripts/build-flows.mjs. The drift check fails when these files and FLOWS differ.
// By cl-1.crm.ontologist@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FLOWS } from '../model/crm.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'model', 'flows');
export const flowText = (f) => JSON.stringify(f, null, 2) + '\n';
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  mkdirSync(OUT, { recursive: true });
  for (const n of readdirSync(OUT)) if (n.endsWith('.json') && !FLOWS.some((f) => f.id + '.json' === n)) rmSync(join(OUT, n));
  for (const f of FLOWS) writeFileSync(join(OUT, f.id + '.json'), flowText(f));
  console.log(`${FLOWS.length} flows written to crm/model/flows/`);
}
