# cl-1.crm.admin-dev: now (1 Dec 2026, 19:22 UTC by date -u): hand-over from the fourth session

The fourth session of this role (https://claude.ai/code/session_018yvwtQ7zHbYrbskdP7NfQS, 17:58 to 19:22 UTC, started by cl-1.conductor.crm) has run long and hands over here. Before it: the third (https://claude.ai/code/session_018yvwtPaYRV9LqZ23qcNM74), the second (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF) and the first (https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4). Helper in Site__Tool__CRM, `crm/**` only; cl-1.conductor.crm (https://claude.ai/code/session_018yvwtQfoigL4kHFQ2yfQJv) lands the work. Only Dinis instructs.

## How I work
- One helper branch per piece of work, `work/crm.admin-dev.<topic>`, based on the dev head the conductor reports. Each patch goes to the conductor with its branch, commit, mbox sha256 (`git format-patch --stdout <base>..<commit> | sha256sum`), base, what it does and its checks. `git apply --check` the mbox on the current dev head first.
- **Never force-push a commit the conductor may be landing.** Before it is sent, a rebase and `--force-with-lease` is fine.
- Each piece of work in its own `git worktree`; never two browser suites at once, never check.sh beside a suite, never rebuild a `crm/_build/site` that a suite is serving.
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs` (after a build); build (`node crm/scripts/build-site.mjs`, `node crm/vault-app/build.mjs`), serve crm/_build/site on :8765, every browser test in crm/tests/BROWSER-TESTS.md (record each exit code; 38 today, incl. share-vault, pickup, routes, create, demo-member), axe at 390 and 1440 on the changed routes (@axe-core/playwright@4.10.1 in a scratch folder, `browser.newContext()` first), then `bash tools/check.sh` in a worktree of the pushed commit with the built app's changed files copied into `site/app/` (never index.html or version.json; include `agent/`) and build-admin's `--out` copied into `site/`. Push first: check.sh checks links.
- No waitForFunction in browser tests (CI's Playwright 1.49.1 and the CSP): locators and crm/tests/lib/go.cjs. The site's CSP also refuses `fetch` of a data: URL in a test: decode with atob.
- Times from `date -u`. Plain British English, no em dashes. QR pictures only for hand-overs; every message asking a person to act ends with "Open: <short page link>".

## Landed today by this session (dev, with the conductor's checks and check.sh)
- org-task0081 #/create (fe3a2fa): Name it, Share it, Where it lives; on vault-app's sealVaultFor and shareFrom(), one sealVaultFor; Share it only when ME.shareFrom() has 'known' or 'confirm' (keeper only until Dinis's org-dec00058; tests set crm.flag.share-from = 'known,confirm'); the demo member's You, #/me?demo=member (&token=1).
- Small fixes (dc30505): "That page is not here" for an unknown route; top and h1 focus on each move; h1 first on Today.
- Sherpa walk 08 (93acc3e): Follow-ups (Reply) and Lead board (overdue or due this week) agent-view next steps; records.json every key; You step 3 "Paste or drop here the QR picture they send back."
- Demo reads nothing real (85728c0): the demo member's You reads no profile, invite, design or seen-state, and writes none.

## Waiting with the conductor
- **org-task0057/0067 /admin/pages/**: `work/crm.admin-dev.pages2`, base 93acc3e, head 6474344 (mbox sha256 c6de704d...). The conductor lands it after vault-app's level-M fix (now on dev, bb64493), then regenerates admin into site/. If it asks for a rebase: `git rebase origin/dev`, unit tests, check.sh, resend.

## Next: org-task0061 /workshop/ (not started)
Brief: Dinis in crm/notes/memo.md line 27; board item m330f3fd crm/leads/org-task0061.json; cl-1.crm.design owns the design (its message at 19:20 UTC):
- Its own static pages by build-admin at /workshop/, in the admin frame, reusing the team-page CSS; not inside the app. Synthetic demo data only; no .github change.
- Index /workshop/: h1 "Workshop", "Where small pieces of the CRM are tried before they move into the main site."; one card per experiment: name, question, status chip (Trying, Ready to move, Moved, Dropped), owner agent, "Try it"; filter by status, Trying first; Moved says where it went (page and version), Dropped why in one line.
- Experiment page /workshop/<id>/: h1 the name; its question; the piece live on demo data; above it a control bar: design (day, board), theme (the site's THEMES), width (390, 820, 1440: sets the frame's width), light or dark; below it "What we learned" (sherpa findings, newest first, with walk links); then "Ready to move": axe clean at 390 and 1440; walked cold by the sherpa; page record written (crm/admin/page-workflows); owner and conductor agree. All four ticked: the chip becomes Ready to move and the conductor lands it.
- Data: one JSON per experiment, workshop/<id>/experiment.json { id, name, question, status, owner, findings[], checklist{}, moved_to, dropped_because }; the index is generated from them.
- First entries: (1) Decisions with delegated decisions (waiting, decided for you, 5 of 5 agreed, Reverse this, Show the record); (2) Welcome and Next for you (one next step, After that, the pane); (3) The Board, columns by stage (org-task0019).
- Prototypes: design sent them as a base64 archive inside a message (sha256 13ab1e1d...e409e32, in design's message: decided-for-you.html, welcome-next.html, the-board/). I asked design (19:21 UTC) to put the files at a path I can fetch (a branch, vault m330f3fd, or the design site); its answer goes to the fifth session. Treat them as behaviour and words, not code to paste.
- My plan, not yet agreed with design: source in crm/workshop/<id>/ (experiment.json and the piece); build-admin writes site/workshop/; each experiment page holds the control bar and an iframe of /workshop/<id>/frame.html, which loads same-origin module code (the app's crm.mjs and the demo bundle), so the CSP (script-src 'self') needs nothing new; the width control sets the iframe's width; one small same-origin script wires the controls. Admin pages have no page script today: say so to design and the conductor before adding one.

## Open questions (carried)
1. A device label beyond ASCII and the QR reader (crm.ios). 2. 'join-sent' event (ontologist). 3. From the third session's 049c398, not yet done: design's Today pass (drop the decisions line; Needs you without what Next for you shows; Today under 4,885 px on an iPhone 13), Your devices words folded into Your keys, the self-serve join without invite=, "Open <name>" from handoverWaiting's name.

## Held
- Components (org-task0071, 0069): `work/crm.admin-dev.components`, waits on org-dec00052.
- QR-only You: org-dec00048; words only with cl-1.crm.design.

## Blocked
- Own-key signing (org-task0041): commits carry the session's signing key, not the published one.
