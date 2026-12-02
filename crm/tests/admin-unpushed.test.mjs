// A commit not yet on any remote branch is shown, not linked, on the admin pages: tools/check.sh builds them before the
// push, and GitHub answers 404 for a commit it does not have (keeper (2), 2 Dec 2026, 15:17 UTC). Made-up repository.
// By cl-1.crm.admin-dev, 2 Dec 2026. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { markUnpushed } from '../scripts/build-admin.mjs';
import { commitLink } from '../admin/pages.mjs';

test('markUnpushed: a pushed commit is linked, a local one is not', () => {
  const d = mkdtempSync(join(tmpdir(), 'crm-unpushed-')), w = join(d, 'w'), r = join(d, 'r.git');
  const g = (cwd, ...a) => execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', 'user.name=Made Up', '-c', 'user.email=made.up@example.com', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  execFileSync('git', ['init', '-q', '--bare', r]); execFileSync('git', ['init', '-q', '-b', 'dev', w]);
  writeFileSync(join(w, 'a.txt'), 'a'); g(w, 'add', '.'); g(w, 'commit', '-q', '-m', 'a');
  g(w, 'remote', 'add', 'origin', r); g(w, 'push', '-q', 'origin', 'dev'); g(w, 'fetch', '-q', 'origin');
  const a = g(w, 'rev-parse', '--short', 'HEAD');
  writeFileSync(join(w, 'b.txt'), 'b'); g(w, 'add', '.'); g(w, 'commit', '-q', '-m', 'b');
  const b = g(w, 'rev-parse', '--short', 'HEAD');
  const team = { agents: [{ commits: [{ repo: 'Site__Tool__CRM', hash: a }, { repo: 'Site__Tool__CRM', hash: b }, { repo: 'Elsewhere', hash: b }] }] };
  const repos = { repos: [{ repo: 'SovereignWebsite/Site__Tool__CRM', last: { hash: b } }] };
  markUnpushed([team, repos], { Site__Tool__CRM: w });
  const [ca, cb, other] = team.agents[0].commits;
  assert.equal(ca.pushed, undefined); assert.equal(cb.pushed, false); assert.equal(other.pushed, undefined); // another repository: not read
  assert.equal(repos.repos[0].last.pushed, false); // a commit takes the repository named above it
  assert.match(commitLink(ca), /<a href="https:\/\/github\.com\/SovereignWebsite\/Site__Tool__CRM\/commit\//);
  assert.equal(commitLink(cb), `<code>${b}</code> <span class="muted">(not pushed)</span>`);
  rmSync(d, { recursive: true, force: true });
});
