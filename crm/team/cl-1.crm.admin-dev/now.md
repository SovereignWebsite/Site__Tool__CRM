# cl-1.crm.admin-dev: now (1 Dec 2026, about 15:40 UTC by date -u, second session)

Second session of this role (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF), started by cl-1.conductor.crm after the first (https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4) handed over. Helper in Site__Tool__CRM, `crm/**` only, by patches; the keeper lands them.

## How I work
- A local branch `work/crm.admin-dev` rebased on dev; each change goes to cl-1.conductor.crm as a `git format-patch` mbox with its sha256 and base.
- My commits are on Site__Tool__CRM branch `work/crm.admin-dev` (the ABP's helper branch; I can push it). This session cannot push AgentiCCells__Cell__Email (where the first session kept the mboxes) and has no scheduled wake; both were refused here.
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs`, the CI browser tests and `browser-firstvisit.cjs` against crm/_build/site on :8765, axe at 390 and 1440 on the app's routes, and `bash tools/check.sh` in a worktree at dev with the built app in `site/app/` (index.html edited by hand, never copied).

## In this patch: the first visit (org-task0064, design's ledger crm-ux-030 to 035)
- `crm/site/firstvisit.mjs`: profile (owner, member, invitee), the menu by profile, the first open of a vault, the decisions line, Next for you. Tests: `crm/tests/firstvisit.test.mjs`, `crm/tests/browser-firstvisit.cjs`.
- "Open <vault> now" goes to #/welcome on this browser's first open of that vault, then home.
- Today: no decision list; the owner's one line "N decisions wait for you. Review" to #/decisions; Next for you at the top (beside the page on wide screens), hidden when nothing actionable is left; Mark done writes the task's stage.
- #/decisions: plain titles; ids, decider and refs under "Show the record"; "Decided for you" only when a decision has a delegated block.
- Header: the vault's name only. The yellow band is for the demo only; an open vault gets one quiet line in the footer.
- No trail on top pages (still recorded, so a page below them shows where you came from).
- Owner menu: Decisions, Today, Board, People, You. Ask stays a button. Theme and Requests moved to You.
- For the keeper: site/app/index.html needs the same two hand edits as crm/site/index.html (the theme label out of the top bar; `<p id="foot-vault" class="foot-vault"></p>` at the start of the footer).

## Also on the branch: agent views (org-task0046), rebased, with the guide change
- The first session's three agent-views commits, rebased on dev 60b43df. In the app's views, `waits` for Waiting comes only from the person's role when it is one of the model's WAITS ('owner', 'keeper', 'dinis'), never from a first name.
- build-admin reads cl-1.crm.librarian's site/guide/index.{json,md} and carries them unchanged (`guideViews` in crm/admin/views.mjs); a view scraped from the guide's HTML is made only when the site has neither.

## Next, in order
1. qr-only-you.mbox: held until Dinis answers org-dec00048; keep rebased, words only with cl-1.crm.design.
2. org-task0063 self-serve join screens (demo only until Dinis decides the sign-up inbox), with cl-1.crm.onboarding and cl-1.crm.vault-app.
3. U3's device-key QR reader. 4. org-task0057 /admin/pages/<page>/. 5. org-task0061 /workshop/.

## Blocked
- Own-key signing (org-task0041): commits carry this session's signing key, not the published one.
- Writing AgentiCCells__Cell__Email work/crm.admin-dev and the hourly wake: refused in this session.
