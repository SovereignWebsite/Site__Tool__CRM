// f19 (Site__Tool__CRM PR #6, the Admin review): decision cards open to their question; waits on Dinis set against the
// decisions, never added to them; the summary's routes. Made-up records only. By cl-2.crm.dev@dinis gen 1, 16 Dec 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decisionDetail, agentCard } from '../scripts/build-admin.mjs';
import { decisionsTable, waitsOnDinis, dueText, renderPages } from '../admin/pages.mjs';

const REC = `# Decision: the made-up button

**Due:** 2026-12-02

**What it is.** A made-up button that does a made-up thing; ask session_01ABCDEFGHIJKLMNOP or ana@example.com.

**Options**
- A. Go.
- B. Wait.

**Recommendation:** A, because <b>it is made up</b>.

**Answer it** on its decision page in the made-up vault.

**Blocked:** cl-9.made.up waits.
`;

test('f19: a decision record gives its question, answers, recommendation, what it blocks and how to answer, scrubbed', () => {
  const d = decisionDetail(REC);
  assert.match(d.what, /made-up button/); assert.match(d.what, /\[session\]/); assert.match(d.what, /\[address\]/);
  assert.deepEqual(d.options, ['A. Go.', 'B. Wait.']);
  assert.match(d.recommendation, /^A, because/); assert.equal(d.blocks, 'cl-9.made.up waits.'); assert.match(d.answer, /^on its decision page/);
  assert.deepEqual(decisionDetail('# Decision: bare\n'), {}, 'missing fields are left out');
  assert.ok(decisionDetail(`**What it is.** ${'x'.repeat(900)}`).what.length <= 600);
});

const DEC = [{ id: 'made-up-button', title: 'the made-up button', decides: 'Dinis Cruz', blocked: 'cl-1.conductor.crm', since: '2026-11-25T10:00:00Z', due: '2026-12-02', last_changed: '2026-12-03T10:00:00Z', state: 'open', ...decisionDetail(REC), url: 'https://github.com/SovereignWebsite/Site__Agent__Conductor/blob/dev/x/made-up-button.md' },
  { id: 'closed-one', title: 'a closed one', decides: 'Dinis Cruz', blocked: 'x', state: 'decided' }];
const AGENTS = [
  { name: 'cl-9.one@dinis', waiting_on: [{ what: 'Dinis: the made-up button', since: '2026-12-01T00:00:00Z' }, { what: 'Dinis: something with no record' }] },
  { name: 'cl-9.two@dinis', waiting_on: [{ who: 'Dinis Cruz', what: 'answer made-up-button please' }, { what: 'cl-9.one: a peer wait' }] },
];

test('f19: two agents on one decision and one unlinked wait: one decision, two linked, one listed apart; never summed', () => {
  const w = waitsOnDinis(AGENTS, DEC);
  assert.equal(w.total, 3); assert.equal(w.agents, 2); assert.equal(w.linked, 2);
  assert.deepEqual(w.byDecision.get('made-up-button').map((x) => x.from), ['cl-9.one@dinis', 'cl-9.two@dinis']);
  assert.deepEqual(w.unlinked.map((x) => x.what), ['something with no record']);
});

test('f19: a card opens by keyboard (details) to the question; text escaped; a passed due says so with the last change', () => {
  const now = Date.parse('2026-12-16T03:00:00Z');
  const html = decisionsTable(DEC, { now, waits: waitsOnDinis(AGENTS, DEC) });
  assert.match(html, /<li class="card" id="d-made-up-button"><details><summary><strong>the made-up button<\/strong>/);
  assert.match(html, /The question\.<\/strong> A made-up button/);
  assert.match(html, /<li>A\. Go\.<\/li><li>B\. Wait\.<\/li>/);
  assert.match(html, /because &lt;b&gt;it is made up&lt;\/b&gt;/);
  assert.match(html, /Agents waiting on it:<\/strong> cl-9\.one, cl-9\.two/);
  assert.match(html, /This page only reads; nothing here records an answer/);
  assert.match(html, /href="https:\/\/github\.com\/SovereignWebsite\/Site__Agent__Conductor\/blob\/dev\/x\/made-up-button\.md"/);
  assert.doesNotMatch(html, /a closed one/);
  assert.match(dueText(DEC[0], now), /^2026-12-02: passed 13 days ago; its record last changed 3 Dec 2026/);
  assert.equal(dueText({ due: '2026-12-20' }, now), '2026-12-20');
});

test('f19: Admin leads with Decisions, Requests, Agents and Vaults; the nav has Requests and Experiments; Vaults has an anchor', () => {
  const team = { read: '2026-12-16T03:00:00Z', agents: AGENTS.map((a) => ({ ...agentCard({ agent: a.name, role: 'made up', account: 'cl-9' }, 'test'), waiting_on: a.waiting_on, pushed: [], last_activity: null, name_check: { ok: true, notes: [] } })) };
  const repos = { repos: [], vaults: [{ id: 'made0001', purpose: 'made up' }], active_days: 7 };
  const files = renderPages({ team, repos, decisions: { decisions: DEC }, map: { read: team.read, idle_days: 2, old_days: 5, cleanup: [] }, at: team.read });
  const admin = files['admin/index.html'], reposPage = files['admin/repos/index.html'];
  assert.match(admin, /What needs the team now/);
  assert.match(admin, /href="#waiting"><strong>Decisions<\/strong><\/a>: 1 open/);
  assert.match(admin, /3 waits on Dinis from 2 agents: 2 name an open decision, 1 name none/);
  assert.match(admin, /href="\/admin\/repos\/#vaults"><strong>Vaults<\/strong><\/a>: 1 described/);
  assert.match(admin, /<a href="\/admin\/requests\/">Requests<\/a><a href="\/admin\/experiments\/">Experiments<\/a>/);
  assert.match(admin, /1 wait on Dinis that name no decision/);
  assert.match(reposPage, /<h2 id="vaults">Vaults<\/h2>/);
});

test('f19 Slice B: Repositories puts Vaults first and folds each repository; quiet ones grouped', async () => {
  const { renderPages: rp } = await import('../admin/pages.mjs');
  const repo = (name, active) => ({ repo: `SovereignWebsite/${name}`, branch: 'dev', active, purpose: 'made up', pushers: [], ci: null, source: 'test', last: { sha: 'abc1234', time: '2026-12-15T10:00:00Z', subject: 's' } });
  const team = { read: '2026-12-16T03:00:00Z', agents: [] };
  const files = rp({ team, repos: { read: team.read, active_days: 7, repos: [repo('Made__Active', true), repo('Made__Quiet', false)], vaults: [{ id: 'made0001', purpose: 'made up' }] }, decisions: { decisions: [] }, map: { read: team.read, idle_days: 2, old_days: 5, cleanup: [] }, at: team.read });
  const h = files['admin/repos/index.html'];
  assert.ok(h.indexOf('id="vaults"') < h.indexOf('id="repos"'), 'Vaults before Repositories');
  assert.match(h, /<h3>Active<\/h3><ul class="cards"><li class="card"><details><summary><strong>Made__Active<\/strong>/);
  assert.match(h, /<details class="quiet-group"><summary><h3>Quiet \(1\)<\/h3><\/summary>/);
});

test('f19 Slice B: a request leads with where it stands; commands and paths folded; a QA finding says so', async () => {
  const { splitRequest } = await import('../admin/requests.mjs');
  const long = 'Security fixes on patch A: the refused token is forgotten and asked again; run `node --test crm/tests/x.test.mjs` and see crm/site/app.js line 900 for the rest of it, then report back.';
  const r = splitRequest(long);
  assert.equal(r.head, 'Security fixes on patch A:');
  assert.match(r.rest, /^the refused token/);
  const mid = splitRequest('Short: `node --test crm/tests/*.test.mjs` gives 3 false failures');
  assert.ok(!/\*\.$/.test(mid.head), 'never cut inside a path');
  assert.equal(splitRequest('Open a person from their name.').rest, '');
});

test('f19-1: vault ids in prose become [vault id]: the known ones, and an eight-character id near "vault"', async () => {
  const { scrubVaultIds, decisionDetail: dd } = await import('../scripts/build-admin.mjs');
  assert.equal(scrubVaultIds('write access to Our work (yiy6okw9, non-confidential)'), 'write access to Our work ([vault id], non-confidential)');
  assert.equal(scrubVaultIds('the vault ab12cd34 holds it'), 'the vault [vault id] holds it');
  assert.equal(scrubVaultIds('ab12cd34 vault, rotated'), '[vault id] vault, rotated');
  assert.equal(scrubVaultIds('commit 3c1c14b and build 2026dec1 stay'), 'commit 3c1c14b and build 2026dec1 stay', 'not near "vault": kept');
  assert.equal(scrubVaultIds('a vault named everyone stays'), 'a vault named everyone stays', 'a word with no digit is kept');
  assert.match(dd('**What it is.** Grant the zxehwe8t read key.').what, /Grant the \[vault id\] read key/);
});

test('f19-2: a public line with an address or anything key-shaped is refused; agent names pass', async () => {
  const { publicLineProblems, agentCard: card } = await import('../scripts/build-admin.mjs');
  assert.deepEqual(publicLineProblems('cl-2.crm.workflow@dinis and a.crm.dev@SovereignWebsite.dinis wait'), []);
  assert.deepEqual(publicLineProblems('mail ana@example.com about it'), ['an address']);
  assert.deepEqual(publicLineProblems('k1.' + 'A'.repeat(70)), ['something key-shaped']);
  assert.deepEqual(publicLineProblems('sgit_private_vault_x'), ['something key-shaped']);
  const c = card({ agent: 'cl-9.made.up@dinis', waiting_on: [{ what: 'Dinis: write to ana@example.com about vault ab12cd34 ' + 'x'.repeat(700) }] }, 'test');
  const w = c.waiting_on[0].what;
  assert.ok(w.length <= 600 && /\[address\]/.test(w) && /\[vault id\]/.test(w) && !/ana@example/.test(w), w.slice(0, 120));
  assert.deepEqual(publicLineProblems(w), []);
});
