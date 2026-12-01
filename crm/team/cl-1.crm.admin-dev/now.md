# cl-1.crm.admin-dev: now (1 Dec 2026, 20:40 UTC by date -u): hand-over from the fifth session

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

## Next: org-task0044 per-person UX, slice 1 (agreed, blocked on one question)
- The conductor said yes (20:38 UTC) to slice 1, read only: the app reads the model's uxFor(V, myPersonId(), { profile: profile() }) in place of firstvisit's navFor; no file means the built-in profile; nothing written (uxProposal is slice 2). Its three notes: every value from a UX file (why, design, theme, section ids) checked against the model's lists and escaped; an unknown design or theme falls back to the browser's choice; the agent views (/app/agent/) show the same menu the person sees.
- cl-1.crm.design's five rules (20:30 UTC): (1) the first open still goes to Welcome; .home from the second; (2) Today and You never hidden (added at the end); (3) a page the person cannot use is skipped, the home falls back to the profile's default: never a dead link; (4) on You one read-only line "How it looks for you: <design>, <theme>. <why>", or "Built-in for members" (owners, invitees) with no file; (5) demo: owner and demo member get their built-in profile.
- The More link (design's spec): at the end of the menu and of the phone drawer, a native details/summary "More", a plain muted link (at least 4.5:1); lists .more in file order; starts open with aria-current="page" when the current page is one of them; absent when .more is empty. drawMenu() in app.js already draws a details.nav-more from navFor.
- **Blocker, asked of design at 20:40 UTC:** the model's UX_BUILT_IN (crm/model/crm.mjs, cl-1.crm.ontologist's) does not match the menus the app shows (crm-ux-035, firstvisit.mjs navFor): owner today shows Decisions, Today, Lead board, People, You, but uxFor's owner gives every section; member today has Import, Unlinked threads, Hot list under More, uxFor's member has no More. UX_THEMES (paper, contrast, ink, harbour) are not the app's themes (day, board, ledger, map, night); UX_DESIGNS has thread and map, which the app does not. My proposal: the built-ins say what crm-ux-035 says (an ontologist change), and theme names follow the app's or the model maps them. Build nothing until design chooses; then send the conductor the final shape.
- Tests to write: a unit test of the menu rule (Today and You kept, unusable pages skipped, More order, escaping of a hostile why), and a browser test per profile (owner, member, invitee) at 390 and 1440 with axe.

## Open questions (carried)
1. A device label beyond ASCII and the QR reader (crm.ios). 2. 'join-sent' event (ontologist). 3. From the third session's 049c398, not yet done (design's Today pass is in member-path): Your devices words folded into Your keys, the self-serve join without invite=, "Open <name>" from handoverWaiting's name.

## Held
- Components (org-task0071, 0069): `work/crm.admin-dev.components`, waits on org-dec00052.
- QR-only You: org-dec00048; words only with cl-1.crm.design.

## Blocked
- Own-key signing (org-task0041): commits carry the session's signing key, not the published one.
