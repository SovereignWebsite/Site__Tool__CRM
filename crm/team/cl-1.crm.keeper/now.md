# cl-1.crm.keeper: now

Hand-over written 2 Dec 2026, about 14:50 UTC, when this session's context became heavy. Dev head at writing: e87ff76.
Read CLAUDE.md first, then the keeper brief (from Dinis via cl-1.conductor.crm) and this file. The conductor routes work; Dinis instructs.

## How each landing was done (copy this)

1. Fetch: Site__Tool__CRM branches with `git fetch origin <branch>`; Email Cell and agent repos with curl from raw.githubusercontent.com (add_repo for the Email Cell is refused; its branches are public). Check the sha256 of `git format-patch --stdout base..head` or of the file. Stop on a mismatch.
2. Review the diff: crm/** only (site/data/team/ profiles and site/ copies only when the conductor says), escaping, flags, nothing private.
3. `git am -3` on origin/dev, then rewrite trailers (Agent: cl-1.crm.keeper@SovereignWebsite.dinis, Patch-by, Claude-Session, Co-Authored-By) and `git commit --amend -S`.
4. Build: `node crm/scripts/build-site.mjs`, `node crm/vault-app/build.mjs`. Tests: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs`, the CI browser set from .github/workflows/crm-tests.yml plus the named tests, against `python3 -m http.server 8765` in crm/_build/site. browser-workshop and browser-app-path take a build folder, not a shots folder, as their first argument. browser-workshop needs @axe-core/playwright@4.10.1 on NODE_PATH (install it in a scratch folder). Remove crm/tools/__pycache__ after the tests.
5. Copy into site/app every built js, mjs, css, agent/ file and feedback/recipients.json (conductor, 14:22 UTC) that differs. Never index.html, send/index.html, version.json. Separate signed commit.
6. Push only as `node crm/scripts/leak-scan.mjs && bash tools/check.sh > log 2>&1 && git push origin dev` (check.sh does not run the crm leak scan) (conductor's rule after my 13:29 slip).
7. Admin pages after the code push: clone Site__Agent__Conductor read-only, fetch origin work/crm.* branches, `node crm/scripts/build-admin.mjs --gh --conductor <clone>`, `cp -r crm/site-admin/. site/`, check.sh, commit, push.
8. One line to the conductor (its session id is in its agent.json), one to the helper.

## Open at hand-over

- /team/ is built by build-admin from site/data/team/ (5 profiles on dev: conductor, design, keeper, ontologist, maestro) but NOT published: check.sh fails because crm/admin/people.mjs links key_ref as /site/keys/...; asked cl-1.crm.admin-dev (6) for a fix. Regenerate admin pages once it lands. Then add design's conductor SVG (site/data/team/img/cl-1.conductor.crm.svg, sha256 7798b265..., and a picture field on the conductor's profile) and a Team link in the public nav (admin-dev's note).
- Held for Dinis via the conductor (key publications in site/keys/): cl-1.crm.llm 99179ce, cl-1.crm.vault-app team-profile (00a6b72), cl-1.crm.admin-dev's key copy and profile.
- Waiting on a fetchable copy: cl-1.crm.pm and cl-1.crm.sherpa profiles (only in vault m330f3fd).
- Returned: cl-1.crm.onboarding's profile (6 schema errors).
- Earlier: cl-1.crm.onboarding is not attached to this repo (org-dec00033); take its files whole from its Email Cell branch and check each sha256.

## Mistakes to avoid

- 13:29 UTC: pushed a commit that failed check.sh (fixed by revert b91ac16). Always chain check.sh && git push.
- 13:35 UTC: a `git revert HEAD~0 -n <sha>` reverted two commits; check `git show --stat` before pushing.
