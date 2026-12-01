// Tests for the admin section generator (crm/scripts/build-admin.mjs, crm/admin/pages.mjs). cl-1.crm.admin-dev, 1 Dec 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scrub, account, agentCard, SHOW_SESSIONS, deployState, checksFor, cloneState } from '../scripts/build-admin.mjs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { esc, renderPages } from '../admin/pages.mjs';

test('scrub drops session links and email addresses, keeps agent names', () => {
  const s = scrub('ask https://claude.ai/code/session_018yvwtQfoigL4kHFQ2yfQJv or someone@example.com; cl-1.conductor.crm@SovereignWebsite.dinis');
  assert.ok(!s.includes('session_0'));
  assert.ok(!s.includes('someone@example.com'));
  assert.ok(s.includes('cl-1.conductor.crm@SovereignWebsite.dinis'));
});

test('account labels are one per account', () => {
  for (const a of ['cl-1', 'cl-1 (account A)', 'account-a']) assert.equal(account(a), 'A (cl-1)');
  assert.equal(account('account-c'), 'C');
  assert.equal(account('cl-2'), 'B (cl-2)');
});

test('agent cards carry no session while session links are off', () => {
  assert.equal(SHOW_SESSIONS, false);
  const c = agentCard({ agent: 'x.y@P.dinis', session: 'https://claude.ai/code/session_abcdefghijkl', waiting_on: ['Dinis: a go'] }, 'test');
  assert.equal(c.session, undefined);
  assert.deepEqual(c.waiting_on, [{ what: 'Dinis: a go' }]);
});

test('pages escape data and every page has its share tags and a next line', () => {
  assert.equal(esc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;');
  const evil = '<script>alert(1)</script>';
  const pages = renderPages({
    team: { read: '2026-12-01T12:00Z', sessions_shown: false, agents: [{ ...agentCard({ agent: 'a.b@P.dinis', role: evil, account: 'cl-1' }, 'test'), pushed: [], last_activity: null, name_check: { ok: false, notes: [evil] } }] },
    map: { read: '2026-12-01T12:00Z', sessions_shown: false, idle_days: 2, old_days: 5, cleanup: [{ kind: 'missing', title: evil, agents: [evil], why: evil }] },
    repos: { read: '2026-12-01T12:00Z', active_days: 7, repos: [], vaults: [] },
    decisions: { decisions: [{ title: evil, decides: 'Dinis Cruz', blocked: 'x', state: 'open' }] },
  });
  for (const [p, html] of Object.entries(pages)) {
    if (!p.endsWith('.html')) continue;
    assert.ok(!html.includes(evil), p);
    for (const tag of ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card', 'twitter:image']) assert.ok(html.includes(tag), `${p} ${tag}`);
    assert.match(html, /<p class="next"><strong>Next:<\/strong>/, p);
    assert.ok(!html.includes(String.fromCharCode(0x2014)), `${p} has an em dash`);
  }
});

test('deploy state compares the live commit and release tag with the head of dev', () => {
  const now = Date.parse('2026-12-01T12:30:00Z');
  const head = '7f4c29b0000000000000000000000000000000000';
  assert.equal(deployState({ live: { commit: '7f4c29b', version: 'v0.1.76' }, head, headTime: '2026-12-01T12:10:00Z', now }).state, 'live at the head of dev');
  assert.equal(deployState({ live: { commit: 'ac79efd' }, head, headTime: '2026-12-01T12:25:00Z', now }).state, 'deploying the latest push');
  assert.match(deployState({ tag: { commit: 'ac79efd0', name: 'v0.1.75' }, head, headTime: '2026-12-01T11:00:00Z', now }).state, /not live/);
  assert.equal(deployState({ head, now }), null);
});

test('checks pick the newest run per workflow on the branch', () => {
  const all = { via: 'gh api', runs: [
    { workflow: 'Pages', branch: 'dev', state: 'success' }, { workflow: 'Pages', branch: 'dev', state: 'failure' },
    { workflow: 'Signers', branch: 'dev', state: 'success' }, { workflow: 'Pages', branch: 'work/x', state: 'failure' }] };
  assert.deepEqual(checksFor(all, 'dev', null).runs.map((r) => r.workflow + ':' + r.state), ['Pages:success', 'Signers:success']);
  assert.equal(checksFor(all, 'work/y', null).state, 'no workflow runs on this branch');
  assert.equal(checksFor({ runs: null, why: 'GitHub API answered 403' }, 'dev', null).state, 'not read');
});

test('cloneState says in step, ahead (not pushed), behind or diverged against the remote dev', () => {
  const dir = mkdtempSync(join(tmpdir(), 'clone-state-'));
  const g = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
  const commit = (m) => { writeFileSync(join(dir, 'f'), m); g('add', 'f'); g('-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', m); return g('rev-parse', 'HEAD'); };
  try {
    g('init', '-q');
    const a = commit('a'); const b = commit('b'); const c = commit('c');
    assert.equal(cloneState(dir, c, c).state, 'in step');
    assert.equal(cloneState(dir, c, null).state, 'in step');
    const ahead = cloneState(dir, c, a);
    assert.equal(ahead.state, 'ahead'); assert.equal(ahead.ahead, 2); assert.match(ahead.warning, /2 commits ahead of origin dev .*not pushed/);
    assert.equal(cloneState(dir, a, c).state, 'behind');
    assert.equal(cloneState(dir, c, 'f'.repeat(40)).state, 'behind');
    g('checkout', '-q', a); const d = commit('d');
    assert.equal(cloneState(dir, d, b).state, 'diverged');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
