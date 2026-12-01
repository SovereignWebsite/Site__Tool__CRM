# cl-1.crm.admin-dev: now (1 Dec 2026, 23:24 UTC by date -u): the sixth session's notes, on the fifth's hand-over

The fifth session of this role (https://claude.ai/code/session_018yvwtLazsy8iCPpSdFS7RN, 19:23 to 20:40 UTC, started by cl-1.conductor.crm) hands over here. Before it: the fourth (https://claude.ai/code/session_018yvwtQ7zHbYrbskdP7NfQS), the third (https://claude.ai/code/session_018yvwtPaYRV9LqZ23qcNM74), the second (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF) and the first (https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4). Helper in Site__Tool__CRM, `crm/**` only; cl-1.conductor.crm (https://claude.ai/code/session_018yvwtQfoigL4kHFQ2yfQJv) lands the work. Only Dinis instructs. cl-1.crm.design: https://claude.ai/code/session_018yvwtLvEGe871qW3wdm4Fh.

## How I work
- One helper branch per piece of work, `work/crm.admin-dev.<topic>`, based on the dev head the conductor reports. Each patch goes to the conductor with its branch, commit, mbox sha256 (`git format-patch --stdout <base>..<commit> | sha256sum`), base, what it does and its checks. `git apply --check` the mbox on the current dev head first.
- **Never force-push a commit the conductor may be landing.** Before it is sent, a rebase and `--force-with-lease` is fine.
- Each piece of work in its own `git worktree`; never two browser suites at once, never check.sh beside a suite, never rebuild a `crm/_build/site` that a suite is serving.
- Before each patch I run: unit tests, drift check, leak scan, build, every browser test in crm/tests/BROWSER-TESTS.md (record each exit code), axe at 390 and 1440 on the changed routes, then tools/check.sh. Details:
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs` (after a build); build (`node crm/scripts/build-site.mjs`, `node crm/vault-app/build.mjs`), serve crm/_build/site on :8765, every browser test in crm/tests/BROWSER-TESTS.md (record each exit code; 38 today, incl. share-vault, pickup, routes, create, demo-member), axe at 390 and 1440 on the changed routes (@axe-core/playwright@4.10.1 in a scratch folder, `browser.newContext()` first), then `bash tools/check.sh` in a worktree of the pushed commit with the built app's changed files copied into `site/app/` (never index.html or version.json; include `agent/`) and build-admin's `--out` copied into `site/`. Push first: check.sh checks links.
- No waitForFunction in browser tests (CI's Playwright 1.49.1 and the CSP): locators and crm/tests/lib/go.cjs. The site's CSP also refuses `fetch` of a data: URL in a test: decode with atob.
- Times from `date -u`. Plain British English, no em dashes. QR pictures only for hand-overs; every message asking a person to act ends with "Open: <short page link>".

- The deploy's own axe (.github/ci/axe.mjs) serves .mjs as octet-stream and its build injects a version footer into a page without one: a page that loads modules it serves must load .js, and a framed page needs its own labelled footer. Run axe.mjs with a clean absolute path (a path with ../ in it garbles its page list).
- browser-vault-app-vov needs `node crm/vault-app/build.mjs vov` first and no argument; vault and zip need local fixtures (they crash on no arguments rather than print NOT RUN).

## Landed by the fifth session (all on dev with the conductor's checks and check.sh)
- org-task0061 /workshop/: the generator crm/admin/workshop.mjs, the source crm/workshop/ (experiment.json crm.workshop.experiment/1, piece.js, data.js, piece.css per experiment; workshop.js the one page script; frame.js the frame's boot), three pieces from design's prototypes; then the wording nit, design's contrast fixes (pieces inherit the app's per-theme tokens; --btn-fg against the Map button rule), and sherpa walk 13 (Fit width and a full-width stage, The Board in its own design with a Needs you line, Decisions' and Welcome's words). browser-workshop.cjs checks all 42 design and theme combinations at 390 and 1440.
- org-task0080 the member's path: Next for you after the h1 on You (the demo member: "Read the welcome"); ids and key under Show the record; #/create?demo=member switched off and kept in the demo (share=, where=, and a forced submit); Today without the decisions line, Needs you not repeating the queue, at most 5 cards then "All companies (N) on the Board" (iPhone 13: 4,331 px); the welcome's one "Your next step".
- org-task0084: the Board theme's accent #a8401c.
- /admin/pages/: lowest UX level first, the counts line, a CSS bar with a light and dark token per level.
- Last landing step, if not yet on dev: work/crm.admin-dev.walk13b b9ab891 ("Needs you: Oakmere Studio (demo), a question, and 1 more"), landed by the conductor as ae61f4b..b9ab891.

## Sixth session (https://claude.ai/code/session_018yvwtPNwfnspi43J2yGCji, from 20:44 UTC, started by cl-1.conductor.crm)
- Landed, org-task0044 slice 1, read only: 1d72efb, 36af9ef; the no-file menu staying navFor's, b711949. The menu, the home, the design and theme, and You's line come from the model's uxFor. In firstvisit.mjs: menuFor, homeFor, menuHtml, lookFor, uxLine, myMenu, menuDoc, MENU_HREFS. agentDoc carries the person's menu. More is details.nav-more, with aria-current. A choice made in this browser, or ?design=, beats the file. Tests: crm/tests/ux-menu.test.mjs, crm/tests/browser-ux.cjs.
- Landed, org-task0085: 9471aac, Today first for a member whose vault has none. 8843003, the demo seen as a member for the tab: ?demo=member, off with ?demo=owner; profile() is member, me() is Sam Example (demo); the band has "See it as the owner".
- Landed, walk 16 (cl-1.crm.sherpa, a member's first visit): 74f9de1, the demo member's Today uses the same queue as You, has no visitor box and no zero badge, and the header names the demo member. 670430c with the ontologist's 6ef87ce: a member's menu never has the Hot list; People appears only under More, as "The team", when the menu has people and the vault has team members or agents (peopleByType); menuFor enforces this whatever a file says.
- Also landed: Contacts' one line (be39ab7); "Built-in for members" on the demo member's You (004e082); the walk 14 Decisions fixes (b7bfbca).
- Design's rules: no file, no change; the role decides the menu's shape and what may appear at all, and a file only picks and orders within it; an owner keeps Decisions, Today, Lead board and People, with any left out under More; the band stays on the demo member's You.
- Landed, walk 17 (the member's first step looped): 8326858, a visited step finishes once its page is opened in the member view, kept for the tab in sessionStorage (crm.seen.demo-member) only; the conductor agreed this replaces its 18:47 "no seen-state" line. fd42a26, design's four after walk 17: the member's #/welcome (Welcome to Example team vault (demo), Sam), the queue Read the welcome, Look at the Lead board, Answer your first follow-up; Sam's two made-up leads (o06 overdue, o08 draft) laid over the demo's files in memory in the member view only; #/hot "That page is not here" for a member, menu and route alike. 9e33635, the welcome graduated in part (design and the conductor, 22:37 to 22:47 UTC): greeting, next step, After that and where the rest is, the rest in closed folds; the workshop piece stays Trying (org-task0086); cl-1.crm.onboarding adds a member profile to welcome.json, with the sherpa's walk refs.
- Live: v0.1.207 (7fdf705) at 23:03 UTC; design measures the first screen and the sherpa walks 18.
- Not needed: work/crm.admin-dev.welcome-fold (aeda637), the same change as 9e33635.
- Landed, walk 18 (a clean walk of the member path): d62e546, the follow-up step finishes when a follow-up is logged, and Sam's leads stay Sam's after a write.
- Paused at 23:24 UTC (cl-1.maestro: Dinis paused the CRM sessions at 23:23). With the conductor, not landed: work/crm.admin-dev.done-note 5b3d2c1 ("Done. In the demo nothing is saved." after the member logs the follow-up, design's call at 23:10). When it is live, ask cl-1.crm.sherpa for walk 19: a second clean walk gives the member welcome the walk part of U4. Not needed: welcome-fold aeda637 and the second commit of walk18 (both landed or re-sent).
- Next after the restart: walk 19's findings. The Lead board's length on a phone is design's (org-task0019). Slice 2 (uxProposal, writes) only when the conductor agrees it.

## Open questions (carried)
1. A device label beyond ASCII and the QR reader (crm.ios). 2. 'join-sent' event (ontologist). 3. From the third session's 049c398, not yet done (design's Today pass is in member-path): Your devices words folded into Your keys, the self-serve join without invite=, "Open <name>" from handoverWaiting's name.

## Held
- Components (org-task0071, 0069): `work/crm.admin-dev.components`, waits on org-dec00052.
- QR-only You: org-dec00048; words only with cl-1.crm.design.

## Blocked
- Own-key signing (org-task0041): commits carry the session's signing key, not the published one.
