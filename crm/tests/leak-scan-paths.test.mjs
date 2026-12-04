// The leak scan's path-or-URL rule, with fixed inputs (cl-8.crm.vault-share, 4 Dec 2026). A long string holding "/" is
// let through as a path only when every segment of 4 or more characters reads as words or is a known public id.
// Before, one all-lower-case segment was enough, so random base64 tokens holding "/" slipped through about 1 time in 60
// (crm/tests/leak-scan-jml.test.mjs test 4 failed 83 times in 5000 runs, found by cl-8.crm.keeper). Each token below is
// random base64 that the old rule let through; each is built from parts here so this file itself scans clean.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scanText } from '../scripts/leak-scan.mjs';

const TOKENS = [
  ['ML/do/iDqc3YGT', 'xh4H2pKm0AVCjZ7', 'cSDNQvjXy8M'],     // two short word-like segments
  ['GwiR8Xv0/6IOLg', 'xS9cTVqsMIGriB0', 'BoU/jiib/LK'],     // a lower-case segment, "jiib"
  ['gs/IZZ/tSu8udg', 'J8U/sKqAZjCv64g', 'GWLie1N8B7F'],
  ['m/60/cEpMpUicO', 'IqASIyxXibSOmLj', 'tWozikrScLk'],     // a segment that only looked CamelCase
  ['NweXlaCN/lRypW', 'YHqFOsNhKKpCiiz', 'NpTCGKPwzEN'],     // no digit at all
  ['RrgyCArDGYPWSx', 'zaaNvFppIurqk+Z', 'ZEhVUKNgCCG'],     // no digit, no "/"
].map((p) => p.join(''));

test('random base64 tokens holding "/" are flagged in a jml.json, beside a sha256 too', () => {
  for (const t of TOKENS) {
    assert.ok(scanText('crm/team/cl-8.crm.keeper/jml.json', `{ "x": "${t}" }`).length > 0, `not flagged: token ${TOKENS.indexOf(t)}`);
    assert.ok(scanText('crm/team/cl-8.crm.keeper/jml.json', `{ "sha256": "${'ab'.repeat(32)}", "x": "${t}" }`).length > 0, `not flagged beside a sha256: token ${TOKENS.indexOf(t)}`);
  }
});

test('paths and URLs still pass', () => {
  const lines = [
    'https://github.com/SovereignWebsite/Site__Agent__Conductor/blob/c833d4b/site/factory/dinis-cruz/cl-1/conductor.crm/now.md',
    'https://github.com/AgentiCCells/AgentiCCells__Cell__Email/blob/dev/crm/notes/2026-12-01-self-serve-join-spec.md',
    'https://github.com/PrompTugal/PrompTugal__News__Website/commit/85cc24187',
    'Session: https://claude.ai/code/session_015gaHdaHP4ie9ZFmFvBAP2Y',
    'see crm/team/cl-4.crm.keeper/jml.json and site/factory/dinis-cruz/account-cl-8/cl-8.crm.vault-share/now.md',
  ];
  for (const l of lines) assert.deepEqual(scanText('crm/notes/x.md', l), [], l);
});
