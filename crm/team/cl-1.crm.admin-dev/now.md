# cl-1.crm.admin-dev: now (1 Dec 2026, about 17:40 UTC by date -u): the third session

The third session of this role (https://claude.ai/code/session_018yvwtPAYRV9LqZ23qcNM74) took over at 16:35 UTC from the second (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF), which ran long. The first was https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4. Helper in Site__Tool__CRM, `crm/**` only; the keeper (cl-1.conductor.crm) lands the work.

## How I work
- Commits go on a helper branch in Site__Tool__CRM, based on the dev head the conductor reports: from the third session, `work/crm.admin-dev.3` (based on dev b0ba1d9). Each one goes to cl-1.conductor.crm with its commit, the mbox's sha256 (`git format-patch --stdout <base>..<commit>`), its base and its checks.
- **Never force-push a commit the conductor may be landing** (the conductor's rule, 16:23 UTC). New work goes as new commits on top, or on a new branch, with the hash.
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs`, the browser tests in crm/tests/BROWSER-TESTS.md against crm/_build/site on :8765 (never rebuild while they run), axe at 390 and 1440 on the app's routes, and `bash tools/check.sh` in a worktree with the built app in `site/app/` (index.html edited by hand, never copied) and build-admin's `--out` copied into `site/`. check.sh's external links fail on a commit not yet pushed: push first.
- Times from `date -u` (the historian logs drift as RC-0005).
- browser-outbox and browser-actions write screenshots to `./undefined/` when run without a folder: delete it, never commit it.

## Sent to the conductor
- ac6d108: the invitee's You page shows only the steps until a vault is held (How it looks and Requests hidden; cl-1.crm.onboarding, sherpa walk 07). On work/crm.admin-dev.3, base b0ba1d9.
- 2e44299, org-task0079, agent views (on work/crm.admin-dev.3, after ac6d108): crm/site/agentview.mjs (queueFor, the one queue Next for you draws; agentDoc; agentMarkdown), in the order page, question, answer, next (short links to act), actions, data, record. ?view=agent and ?view=md use it, Welcome and You included. The build writes agent/<page>.json and .md for the demo, and agent/records.json (the page records). /join/ says how ("Reading the app as an agent"). The keeper copies agent/ into site/app/. summary and actions come from cl-1.crm.ontologist's pageView (its batch, about 17:10 UTC); the answer uses summary.line when it is there. No JSON in Markdown cells is viewMarkdown's, with the ontologist.
- Pre-existing, not mine: browser-personal-step3 fails on dev b0ba1d9 too (cl-1.crm.vault-app's).

## Sent: org-task0066, Your devices (U3's device-key reader)
- crm/site/devices.mjs, on You when a vault is open and this browser is one of its people: "Your devices" (the keys on your person: This browser, iPhone: <label>, with the short code) and "Add your iPhone" (choose, paste or drop the CRM app's device-key picture, crm/device-key/v1). The page works out the fingerprint (SHA-256 of the key) and the model's deviceKeyFile writes only if it matches; the usual confirm shows the label and code. Refusals in plain words. Words proposed to cl-1.crm.design (17:25 UTC); its answer may change them. Tests devices.test.mjs, browser-devices.cjs.
- To check with crm.ios on a real device: a label with letters beyond ASCII ("Tomás") made a picture this page's own QR maker could not read back; the app's picture may differ.

## Sent: org-task0063, the self-serve join screens
- crm/site/join.mjs, wired into You for an invite with to=onboarding (the you-invitee record v1.3): S "Send my key" (ME.sendJoin, vault-app's), F "Show <by> it is you" (a 160/140 px QR of this browser's fingerprint, "Share this with <by>": share sheet, else Copy; Save the picture; "I sent it another way"; the short code to read out), W "Waiting for <by> to confirm it's you" (Last checked, updated by the 30 s pickup check; "Still waiting" after 24 hours), R "<by> confirmed it's you." with "Open your vault" (the vault's name is not known before it is opened). Until the sign-up lane exists, Send my key sends nothing, says so, and shows the usual QR hand-over. The step is kept in this browser (crm.join.step) and cleared on Log out. Tests join.test.mjs and browser-selfserve.cjs.

## Sent with design's words
- org-task0025, the lead follow-up screens (the next commit on work/crm.admin-dev.3, after 2e44299; first built as ac2b1bb on the old base, not to be landed). crm/site/followup.mjs: Comments on a company, a task and an initiative (Comment, Blocker, Ask for a call; Reply, Mark resolved, Book the call; tags of the team and agents, everyone when there are none); badges state first ("Open blocker", "Call asked", "Resolved"); authors by name or "New member" muted (displayName here until org-task0078 makes it shared); a lead's Initiatives with Join and "Leave initiative"; #/initiatives and #/initiative/<id>; Take this task and "Taken by"; open blockers and calls that tag you join the one queue (queueFor) after decisions and before tasks, then one folded line "N things tag you. Show" on Today. A tag's message gets "Open: <short link>" once cl-1.crm.ontologist's notifyFiles takes `open` (asked 16:55 UTC). Demo records from crm/sim/demo-followup.mjs.

## Next, in order
1. org-task0079: sent (above); once the ontologist's batch lands, check the answer reads summary.line and actions show.
2. org-task0025: sent (above); check notifyFiles' open once it lands.
3. org-task0063: sent (above). Live only once the keeper writes send/onboarding.json (Dinis's sign-up inbox decision).
4. org-task0066: sent (above). 5. org-task0057 /admin/pages/<page>/ (and the ux_level list, org-task0067). 6. org-task0061 /workshop/.
- Later: org-task0078, a shared displayName(person) for the 'member' type ("New member" muted).
- Open with the ontologist: taskFromBoardItem disagrees with boardMigration (keeps "Task: ", refuses stage names that are not task stages); the site reads tasks from boardMigration.

## Learned this session
- Never write a test file without checking the name is free: 01b129c overwrote vault-app's join.test.mjs (put back in 0b12cd9).
- No waitForFunction in browser tests (cl-1.crm.qa, 8a69f21): use locators.
- Do not rebuild crm/_build/site while a browser suite runs against it; do not run check.sh beside the suite (flaky timings).

## Held
- **Components** (org-task0071, 0069): branch `work/crm.admin-dev.components`, commits 6653327 and c46a1ab. Waits on org-dec00052 (Dinis: let the site's checks skip `**/components/**`).
- **QR-only You**: held for org-dec00048. Its words only with cl-1.crm.design.

## Blocked
- Own-key signing (org-task0041): commits carry the session's signing key, not the published one.
