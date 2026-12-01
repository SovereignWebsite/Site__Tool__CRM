// The agent's read tools give exactly the text in crm/tests/fixtures/agent-tools/expected.json, the contract shared with
// crm.ios (its iOS tests pin to the same file). By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { expected } from './fixtures/agent-tools/build.mjs';
import { makeReadTools } from '../llm/tools.mjs';

const want = JSON.parse(readFileSync(new URL('./fixtures/agent-tools/expected.json', import.meta.url), 'utf8'));

test('every read tool gives the agreed text for every call in the shared fixture', async () => {
  const got = await expected();
  assert.equal(got.calls.length, want.calls.length);
  for (let i = 0; i < want.calls.length; i++) assert.equal(got.calls[i].text, want.calls[i].text, `${want.calls[i].vault} ${want.calls[i].tool} ${JSON.stringify(want.calls[i].args)}`);
});

test('the contract: seven tools, every text within 41 lines and 4,000 characters, no key-shaped text', () => {
  const names = new Set(want.calls.map((c) => c.tool));
  assert.deepEqual([...names].sort(), ['board', 'company', 'crm_summary', 'decision', 'decisions', 'due', 'find_person']);
  for (const c of want.calls) {
    assert.ok(c.text.split('\n').length <= 41 && c.text.length <= 4000, `${c.tool} too long`);
    assert.ok(!/k1\.[A-Za-z0-9_.-]{60,}/.test(c.text), `${c.tool} leaks a key-shaped string`);
  }
  assert.ok(want.calls.some((c) => /\nand \d+ more\.$/.test(c.text)), 'a capped list is covered');
  assert.ok(want.calls.some((c) => c.text.includes('[hidden]')), 'a hidden secret is covered');
  assert.ok(want.calls.some((c) => c.text.includes('(overdue)')), 'an overdue row is covered');
});

test('the tools take only their agreed arguments', () => {
  const tools = makeReadTools({ v: { stages: [], orgs: [], people: [], decisions: [] }, crm: { leadBoard: () => [] }, now: 0 });
  assert.deepEqual(Object.fromEntries(tools.map((t) => [t.name, Object.keys(t.args)])), { crm_summary: [], board: ['stage'], company: ['name_or_id'], decisions: ['open_only'], decision: ['id'], find_person: ['name'], due: ['days'] });
});
