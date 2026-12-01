# cl-1.crm.admin-dev: now (1 Dec 2026, about 16:45 UTC by date -u): the third session

The third session of this role (https://claude.ai/code/session_018yvwtPAYRV9LqZ23qcNM74) took over at 16:35 UTC. The second (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF) ran long and handed over here. It was started by cl-1.conductor.crm after the first (https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4). Helper in Site__Tool__CRM, `crm/**` only; the keeper lands the work.

## How I work
- Commits go on Site__Tool__CRM branch `work/crm.admin-dev` (the ABP's helper branch; this role can push it). Each one goes to cl-1.conductor.crm with its commit, the mbox's sha256 (`git format-patch --stdout <base>..<commit>`), its base and its checks.
- **Never force-push a commit the conductor may be landing** (the conductor's rule, 16:23 UTC). New work goes as new commits on top, or on a new branch, with the hash.
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs`, the browser tests in crm/tests/BROWSER-TESTS.md against crm/_build/site on :8765, axe at 390 and 1440 on the app's routes, and `bash tools/check.sh` in a worktree with the built app in `site/app/` (index.html edited by hand, never copied) and build-admin's `--out` copied into `site/`.
- Times from `date -u` (the historian logs drift as RC-0005).
- browser-outbox and browser-actions write screenshots to `./undefined/` when run without a folder: delete it, never commit it.

## With the conductor, being landed (on dev 75e1c67)
- 34d13d8: org-task0076 without components. One queue (`oneQueue` in crm/site/firstvisit.mjs) for Next for you on Today and the welcome, each with its one button. Decision cards with option buttons. "Welcome to the demo". "Lead board". The top bar scrolls away under 700 px tall. mbox sha256 0960dd7e....
- 28c474e: board items read the same before and after the move to board/ (crm/site/board-items.mjs; #/task/<id>; browser-board-items.cjs runs crm/tools/board-migration.mjs --out). mbox sha256 75225e08....

## Sent to the conductor, not yet landed (third session)
- org-task0025, the lead follow-up screens (crm/site/followup.mjs, wired in app.js): Comments on a company, a task and an initiative (Comment, Blocker, Ask for a call; Reply, Mark resolved, Book it; Tag people: team and agents, everyone when there are none); a lead's Initiatives with Join and Leave; #/initiatives (Start an initiative) and #/initiative/<id> (its leads, tasks, comments, Change its stage); Take this task and "Taken by" on a task; "Tagged you" on Today. Each write shows a plain summary with the files folded. Demo records from crm/sim/demo-followup.mjs (one initiative, five comments). Tests: crm/tests/followup.test.mjs, crm/tests/browser-followup.cjs. Words sent to cl-1.crm.design at 16:40 UTC; its changes, if any, come as a follow-up commit.
- Not in the menu yet: Initiatives is reached from a company's facts (All initiatives). A menu entry needs a section in sectionsFor (the model).

## Landed today
0064 first visit and its follow-up (owner by signing fingerprint; stripIds; Challenged since you answered; More fold), #/people pass (0068), agent views with the guide rule (0046).

## Held
- **Components** (org-task0071, 0069): branch `work/crm.admin-dev.components`, commits 6653327 and c46a1ab (crm-decision-card 1.0.1). Design's package sha256 7861fe1c..., 1.0.1 sha256 9e389744.... Waits on org-dec00052 (Dinis: let the site's checks skip `**/components/**`; six one-line changes, with the PM). If yes: rebase it on dev, swap the plain Next for you and cards for the components (the queue is the same), and add About this page. If no: design ships v1.1.0 with the markup in `<name>.template.js`.
- **QR-only You** (qr-only-you.mbox, AgentiCCells__Cell__Email work/crm.admin-dev): held for org-dec00048. Its words only with cl-1.crm.design.

## Next, in order
0. Small, first: on You, hide section.how-it-looks (design chooser, Theme, Requests) for the invitee profile until a vault is open (cl-1.crm.onboarding, 16:37 UTC; sherpa walk 07 on v0.1.136; the you-invitee record already says so). In mePage, designChooser() and REQUESTS_LINK are drawn for a logged-in invitee: gate them on profile() !== 'invitee' or on a vault being held.
1. org-task0025: sent (above); design's word changes next if any.
2. org-task0063 self-serve join screens, with cl-1.crm.onboarding and cl-1.crm.vault-app; demo only until Dinis decides the sign-up inbox. ME.sendJoin and the pickup section are on dev (vault-app).
3. U3's device-key QR reader (org-task0066). 4. org-task0057 /admin/pages/<page>/ (build-admin does not read crm/admin/page-workflows/ yet; design's nine records and you-invitee are there). 5. org-task0061 /workshop/.
- Later, not yet routed: org-task0078, a shared displayName(person) for the 'member' type.
- Open with the ontologist: taskFromBoardItem disagrees with boardMigration (keeps "Task: ", refuses stage names that are not task stages); the site reads tasks from boardMigration.

## Blocked
- Own-key signing (org-task0041): commits carry the session's signing key, not the published one.
- This session could not push AgentiCCells__Cell__Email; its hourly wake is the conductor's scheduled task at :02.
