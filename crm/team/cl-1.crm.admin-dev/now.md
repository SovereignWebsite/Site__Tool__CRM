# cl-1.crm.admin-dev: now (1 Dec 2026, about 16:50 UTC by date -u): the third session

The third session of this role (https://claude.ai/code/session_018yvwtPAYRV9LqZ23qcNM74) took over at 16:35 UTC from the second (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF), which ran long. The first was https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4. Helper in Site__Tool__CRM, `crm/**` only; the keeper (cl-1.conductor.crm) lands the work.

## How I work
- Commits go on a helper branch in Site__Tool__CRM, based on the dev head the conductor reports: from the third session, `work/crm.admin-dev.3` (based on dev b0ba1d9). Each one goes to cl-1.conductor.crm with its commit, the mbox's sha256 (`git format-patch --stdout <base>..<commit>`), its base and its checks.
- **Never force-push a commit the conductor may be landing** (the conductor's rule, 16:23 UTC). New work goes as new commits on top, or on a new branch, with the hash.
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs`, the browser tests in crm/tests/BROWSER-TESTS.md against crm/_build/site on :8765 (never rebuild while they run), axe at 390 and 1440 on the app's routes, and `bash tools/check.sh` in a worktree with the built app in `site/app/` (index.html edited by hand, never copied) and build-admin's `--out` copied into `site/`. check.sh's external links fail on a commit not yet pushed: push first.
- Times from `date -u` (the historian logs drift as RC-0005).
- browser-outbox and browser-actions write screenshots to `./undefined/` when run without a folder: delete it, never commit it.

## Sent to the conductor
- ac6d108: the invitee's You page shows only the steps until a vault is held (How it looks and Requests hidden; cl-1.crm.onboarding, sherpa walk 07). On work/crm.admin-dev.3, base b0ba1d9.
- org-task0079, agent views (the next commit on work/crm.admin-dev.3): crm/site/agentview.mjs (queueFor, the one queue Next for you draws; agentDoc; agentMarkdown), in the order page, question, answer, next (short links to act), actions, data, record. ?view=agent and ?view=md use it, Welcome and You included. The build writes agent/<page>.json and .md for the demo, and agent/records.json (the page records). /join/ says how ("Reading the app as an agent"). The keeper copies agent/ into site/app/. summary and actions come from cl-1.crm.ontologist's pageView (its batch, about 17:10 UTC); the answer uses summary.line when it is there. No JSON in Markdown cells is viewMarkdown's, with the ontologist.
- Pre-existing, not mine: browser-personal-step3 fails on dev b0ba1d9 too (cl-1.crm.vault-app's).

## Done, waiting for design's words before it is sent
- org-task0025, the lead follow-up screens: commit ac2b1bb on work/crm.admin-dev (on the old base). crm/site/followup.mjs: Comments (comment, blocker, call; Reply, Mark resolved, book the call; tags), Initiatives (#/initiatives, #/initiative/<id>, Join and Leave on a lead), Take this task, Tagged you. Demo records from crm/sim/demo-followup.mjs. Tests followup.test.mjs and browser-followup.cjs. To redo on dev with cl-1.crm.design's changes (16:37 UTC): badges state first ("Call asked" while open, no separate "Open"); "Book the call"; "Leave initiative"; authors through displayName(person) (org-task0078); Today: no second list, tagged blockers and calls join the one queue after decisions and before tasks, then one folded line "N things tag you. Show"; a tag's mail ends "Open: <short plain link>" (Dinis's link rule, 16:35 UTC).

## Next, in order
1. org-task0079: sent (above); once the ontologist's batch lands, check the answer reads summary.line and actions show.
2. org-task0025 redone on dev with design's words (above).
3. org-task0063 self-serve join screens, with cl-1.crm.onboarding and cl-1.crm.vault-app; demo only until Dinis decides the sign-up inbox.
4. U3's device-key QR reader (org-task0066). 5. org-task0057 /admin/pages/<page>/ (and the ux_level list, org-task0067). 6. org-task0061 /workshop/.
- Later: org-task0078, a shared displayName(person) for the 'member' type ("New member" muted).
- Open with the ontologist: taskFromBoardItem disagrees with boardMigration (keeps "Task: ", refuses stage names that are not task stages); the site reads tasks from boardMigration.

## Held
- **Components** (org-task0071, 0069): branch `work/crm.admin-dev.components`, commits 6653327 and c46a1ab. Waits on org-dec00052 (Dinis: let the site's checks skip `**/components/**`).
- **QR-only You**: held for org-dec00048. Its words only with cl-1.crm.design.

## Blocked
- Own-key signing (org-task0041): commits carry the session's signing key, not the published one.
