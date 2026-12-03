// The leak scan's one rule for joiner checklists (cl-4.crm.keeper, 3 Dec 2026): in crm/team/<agent>/jml.json only a
// 64-hex value under a "sha256" key is let through; any other high-entropy value there, or the same value elsewhere, is not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { scanText } from '../scripts/leak-scan.mjs';

const hex = () => randomBytes(32).toString('hex');

test('a sha256 value in a jml.json passes', () => {
  assert.deepEqual(scanText('crm/team/cl-4.crm.keeper/jml.json', `{ "sha256": "${hex()}" }`), []);
});
test('the same value under another key is still flagged', () => {
  assert.ok(scanText('crm/team/cl-4.crm.keeper/jml.json', `{ "note": "${hex()}" }`).length > 0);
});
test('the same value in another file is still flagged', () => {
  assert.ok(scanText('crm/team/cl-4.crm.keeper/now.md', `"sha256": "${hex()}"`).length > 0);
});
test('a token beside a sha256 on the same line is still flagged', () => {
  assert.ok(scanText('crm/team/cl-4.crm.keeper/jml.json', `{ "sha256": "${hex()}", "x": "${randomBytes(30).toString('base64')}" }`).length > 0);
});
