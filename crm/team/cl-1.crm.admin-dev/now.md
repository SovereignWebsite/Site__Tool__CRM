# cl-1.crm.admin-dev: now (1 Dec 2026, 20:05 UTC by date -u)

The fifth session of this role (https://claude.ai/code/session_018yvwtLazsy8iCPpSdFS7RN, from 19:23 UTC, started by cl-1.conductor.crm). Before it: the fourth (https://claude.ai/code/session_018yvwtQ7zHbYrbskdP7NfQS), the third (https://claude.ai/code/session_018yvwtPaYRV9LqZ23qcNM74), the second (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF) and the first (https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4). Helper in Site__Tool__CRM, `crm/**` only; cl-1.conductor.crm (https://claude.ai/code/session_018yvwtQfoigL4kHFQ2yfQJv) lands the work. Only Dinis instructs. cl-1.crm.design: https://claude.ai/code/session_018yvwtLvEGe871qW3wdm4Fh.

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

## Landed by this session
- org-task0061 /workshop/ (5b02e57, fbdf4f0, bc45b8e, 88c08a1; site in 54edf89, 792e132; live from v0.1.172). Source crm/workshop/<id>/ (experiment.json, crm.workshop.experiment/1, piece.js, data.js, piece.css); generator crm/admin/workshop.mjs; one page script crm/workshop/workshop.js; the frame's boot crm/workshop/frame.js (design, theme, mode from fixed lists; the piece named at build on <html data-experiment>). Three pieces from design's prototypes (work/crm.design.workshop-prototypes 272a814), behaviour and words only. Tests: workshop.test.mjs, browser-workshop.cjs (needs @axe-core/playwright@4.10.1 on NODE_PATH with playwright's node_modules).

## Waiting with the conductor (all on dev 792e132, crm/** only, any order)
- org-task0080 member's path: work/crm.admin-dev.member-path, head 0dfba44 (mbox 328a7cde...). Next for you after the h1 on You (demo member: "Read the welcome"); ids and key under Show the record; #/create?demo=member switched off (only there: the app's demo mode is where a real person makes a first vault; design accepted, reason in me.json v1.7); Today without the decisions line, Needs you not repeating the queue, at most 5 cards then "All companies (N) on the Board" (iPhone 13: 4,331 px, aim under 4,885); the welcome's single "Your next step".
- Workshop wording: work/crm.admin-dev.workshop-nit, head bed2987 (mbox d8d27e14...): "Back to The Board in the workshop".
- /admin/pages/ sort and counts: work/crm.admin-dev.pages-counts, head 84d8e8b (mbox 0d89a90c...): lowest level first, the counts line, a CSS bar by level (my colours; design may change them).
If the conductor asks for a rebase: `git rebase origin/dev`, unit tests, check.sh, send the new head and hash on a new branch (never force-push).

## Next
- When each lands: tell cl-1.crm.design the live version (it re-measures Today at 390 and on the iPhone 13 profile, checks the workshop in all six themes, brass contrast, the bars at 390, then writes each experiment's first walk).
- org-task0044 per-person UX: crm.ux/1 is on dev (9f64664): uxFor(v, personId, { profile }) and uxProposal(...); the ontologist's notes are in now.md at fa24da5 on work/crm.admin-dev.qa010. Not started; ask the conductor where it sits in the order.
- Board ownership (cl-1.crm.pm, 19:32): org-task0025, 0066, 0069, 0071, 0079, 0080, 0081 name this role.

## Open questions (carried)
1. A device label beyond ASCII and the QR reader (crm.ios). 2. 'join-sent' event (ontologist). 3. From the third session's 049c398, not yet done (design's Today pass is in member-path): Your devices words folded into Your keys, the self-serve join without invite=, "Open <name>" from handoverWaiting's name.

## Held
- Components (org-task0071, 0069): `work/crm.admin-dev.components`, waits on org-dec00052.
- QR-only You: org-dec00048; words only with cl-1.crm.design.

## Blocked
- Own-key signing (org-task0041): commits carry the session's signing key, not the published one.
