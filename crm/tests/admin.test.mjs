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

test('every admin page has an agent view beside it: crm.view/1 JSON and Markdown, linked from the page (org-task0046)', async () => {
  const { htmlToMd } = await import('../admin/views.mjs');
  const schema = JSON.parse((await import('node:fs')).readFileSync(new URL('../model/schemas/crm.view-1.json', import.meta.url), 'utf8'));
  const team = { read: '2026-12-01T10:00Z', agents: [{ ...agentCard({ agent: 'a.test@Example.dinis', role: 'tester <b>bold</b>', account: 'cl-1' }, 'test'), pushed: [], last_activity: null, name_check: { ok: true, notes: [] } }] };
  const repos = { read: '2026-12-01T10:00Z', active_days: 7, repos: [], vaults: [{ id: 'egw210lk', purpose: 'demo' }] };
  const files = renderPages({ team, repos, decisions: { decisions: [] }, map: { read: '2026-12-01T10:00Z', idle_days: 2, old_days: 5, cleanup: [] }, at: '2026-12-01T10:00:00Z' });
  const pages = Object.keys(files).filter((p) => p.endsWith('/index.html'));
  assert.ok(pages.length >= 10);
  for (const p of pages) {
    const base = p.replace(/index\.html$/, '');
    const v = JSON.parse(files[`${base}index.json`]);
    for (const k of schema.required) assert.ok(k in v, `${base}: ${k} missing`);
    assert.equal(v.schema, 'crm.view/1'); assert.equal(v.vault, null); assert.equal(v.confidential, false);
    assert.match(v.at, new RegExp(schema.properties.at.pattern));
    assert.equal(v.links.human, `/${base}`);
    assert.ok(files[`${base}index.md`].startsWith(`## ${v.title}`), `${base}: Markdown heading`);
    assert.ok(files[p].includes(`<link rel="alternate" type="application/json" href="/${base}index.json"`), `${base}: no rel=alternate JSON`);
    assert.ok(files[p].includes(`href="/${base}index.md"`), `${base}: no Markdown link`);
  }
  // Pages drawn from data carry the same objects the page renders from.
  assert.deepEqual(JSON.parse(files['admin/repos/index.json']).data, repos);
  assert.deepEqual(JSON.parse(files['admin/team/index.json']).data.agents, team.agents);
  // Markdown never carries raw HTML from the data: < is escaped outside code.
  for (const [p, t] of Object.entries(files)) if (p.endsWith('.md')) assert.ok(!/(^|[^\\`])<b>/.test(t), `${p} has raw HTML`);
  assert.equal(htmlToMd('<h2>A</h2><ul><li><a href="/join/">Join</a></li><li><code>x</code></li></ul>'), '## A\n\n- [Join](https://crm.tool.sovereignweb.site/join/)\n- `x`\n');
});

test('the Ask panel: on /admin/how/ only, once, before </body> (org-task0059 step 3)', async () => {
  const { renderPages, ASK_LINE } = await import('../admin/pages.mjs');
  const pages = renderPages({ team: { read: '2026-12-01T10:00Z', agents: [] }, repos: { read: '2026-12-01T10:00Z', active_days: 7, repos: [], vaults: [] }, decisions: { decisions: [] }, map: { read: '2026-12-01T10:00Z', idle_days: 2, old_days: 5, cleanup: [] }, at: '2026-12-01T10:00:00Z' });
  const how = pages['admin/how/index.html'];
  assert.equal(how.split(ASK_LINE).length - 1, 1); assert.match(how, new RegExp(`${ASK_LINE.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}\\n</body>`));
  for (const [p, html] of Object.entries(pages)) if (p !== 'admin/how/index.html' && p.endsWith('.html')) assert.ok(!html.includes('ask-public.js'), `${p} has the Ask line`);
});
