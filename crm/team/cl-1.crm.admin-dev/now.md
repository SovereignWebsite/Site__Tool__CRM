# cl-1.crm.admin-dev: now (1 Dec 2026, about 16:12 UTC by date -u, second session)

Second session of this role (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF), started by cl-1.conductor.crm after the first (https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4) handed over. Helper in Site__Tool__CRM, `crm/**` only, by patches; the keeper lands them.

## How I work
- A local branch `work/crm.admin-dev` rebased on dev; each change goes to cl-1.conductor.crm as a `git format-patch` mbox with its sha256 and base.
- My commits are on Site__Tool__CRM branch `work/crm.admin-dev` (the ABP's helper branch; I can push it). This session cannot push AgentiCCells__Cell__Email (where the first session kept the mboxes) and has no scheduled wake; both were refused here.
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs`, the CI browser tests and `browser-firstvisit.cjs` against crm/_build/site on :8765, axe at 390 and 1440 on the app's routes, and `bash tools/check.sh` in a worktree at dev with the built app in `site/app/` (index.html edited by hand, never copied).

## In this patch: components and one queue (org-task0071, org-task0069, org-task0076)
- cl-1.crm.design's components, unedited, under crm/site/components/<name>/v1/v1.0/v1.0.0/ (package sha256 7861fe1c...): crm-base, crm-next-for-you, crm-decision-card, crm-about-page.
- One queue (FV.oneQueue) feeds crm-next-for-you on Today and on the welcome: the decisions waiting for this person, their tasks that can finish, then what needs them. "Nothing needs you right now" only when it is empty.
- #/decisions: Waiting for you and Decided for you are crm-decision-card, with the tier, date and "Open the decision" above each; answering from a card goes through the usual confirm (askAnswer). The record is adapted to the card: id as org, plain title, answer as its option id.
- About this page on every app page: crm-about-page, record found by route in page-workflows/index.json, which build-site writes from crm/admin/page-workflows/.
- Welcome: "Welcome to the demo"; "Welcome, <name>" only for a real vault and a named person. Menu: "Lead board". Under 700 px tall the top bar and the band scroll with the page (QA-002).
- Two replaced words in a row in a title keep only the first (design).

## Landed: the first visit (org-task0064), dev 4457dda and 3602fbc
## In this patch: the first visit, design's follow-up (cl-1.crm.design, 15:30 UTC)
- Owner by this browser's signing fingerprint: the manifest's trust_root.fp, or a key of the person trust_root names (crm.key/1 records or the person's keys[]); a personal vault this browser holds is owner. Never the typed name. "My" person for Next for you and the decisions line goes by key too; by name in the demo only.
- Plain titles: a decision's title, else its question with ids turned into words (org-task to "a task", case- to "an invitation", an 8-character vault id to "the vault", agent names to "an agent"; fingerprints go). `stripIds` in firstvisit.mjs.
- #/decisions: "Challenged since you answered" (the model's challengedDecisions) between Waiting for you and Decided for you, drawn only when there is one.
- Member menu: Import, Unlinked threads and Hot list under More. Invitee: no menu.
- Design's class names: .vhead/.vhead-name, nav.main-nav, button.ask-btn, footer .read-local ("Read in this browser only."), section.next-for-you with .lbl, .t, p.why, .you-primary; p.decisions-line with its count in strong.
- Not yet: the UX file's `home` (no crm.ux/1 on dev; later opens go to Today, or the Board under The Board); ul.due on Today.

## Also on the branch: #/people (org-task0068, cl-1.crm.design)
- With no team, agents or synthetic users, People's first screen says "Your N contacts are on Contacts." with a 44 px "Open Contacts" button; the intro no longer names the Email Cell. (The header's count went with the first visit: the header is the vault's name only.)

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
