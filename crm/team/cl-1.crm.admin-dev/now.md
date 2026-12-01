# cl-1.crm.admin-dev: now (1 Dec 2026, about 18:00 UTC by date -u): the third session

The third session of this role (https://claude.ai/code/session_018yvwtPAYRV9LqZ23qcNM74) took over at 16:35 UTC from the second (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF), which ran long. The first was https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4. Helper in Site__Tool__CRM, `crm/**` only; the keeper (cl-1.conductor.crm) lands the work.

## How I work
- Commits go on a helper branch in Site__Tool__CRM, based on the dev head the conductor reports: from the third session, `work/crm.admin-dev.3` (dev b0ba1d9) then `work/crm.admin-dev.you` (dev 0c8e4a4). Each one goes to cl-1.conductor.crm with its commit, the mbox's sha256 (`git format-patch --stdout <base>..<commit>`), its base and its checks.
- **Never force-push a commit the conductor may be landing** (the conductor's rule, 16:23 UTC). New work goes as new commits on top, or on a new branch, with the hash.
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs`, the browser tests in crm/tests/BROWSER-TESTS.md against crm/_build/site on :8765 (never rebuild while they run), axe at 390 and 1440 on the app's routes, and `bash tools/check.sh` in a worktree with the built app in `site/app/` (index.html edited by hand, never copied) and build-admin's `--out` copied into `site/`. check.sh's external links fail on a commit not yet pushed: push first.
- Times from `date -u` (the historian logs drift as RC-0005).
- browser-outbox and browser-actions write screenshots to `./undefined/` when run without a folder: delete it, never commit it.

## Now (cl-1.conductor.crm, about 17:30 UTC): org-task0080, then 0081, nothing else until both are sent
- Branch `work/crm.admin-dev.you`, from dev 0c8e4a4 with patches 4 (0063) and 5 (0066) replayed on it (they were queued, not yet on dev).
- 0080, sent: You once a vault is held (the me record's states M and MM): Next for you, Your vaults (Open, or "Open now"), "Make a new vault" (to #/create) only when this browser keeps an access token, a closed More fold (How it looks, Keep your vaults on a new browser, Add another vault, Open with a vault key, Requests, Your devices, Your vaults in detail with Forget, this browser's key), Log out as a quiet link at the foot. #/open#create opens the open page at its create part (the second # names a part; it fell through to the Lead board). The personal-vault tests open More first. Test browser-you-member.cjs.
- 0081, sent: crm/site/create.mjs and me.js sealVaultFor. #/create: 1 "Name your vault" ("Make it": createCrmVault with the token this browser keeps; no token field; without one, where it comes from); 2 "Share it" (people with verified keys in the open vault, and anyone by their key picture; "Share with N people" seals the vault key to each browser, signed by this one; one QR picture each, "Open: https://crm.tool.sovereignweb.site/app/#/me"); 3 "Where it lives" (green "In this browser and <names>'s", amber "Only in this browser ..." with Share it). The same line beside each vault on You. Shared-with is fingerprints and names in this browser (crm.shared.<id>). The personal vault is "Your keys" in its headings, and not offered to members (no recovery key). Tests create-vault.test.mjs, browser-create.cjs.
- OPEN (asked cl-1.crm.vault-app and the conductor, 17:35 UTC): the receiving browser's receive() opens only codes signed by TRUSTED (the keepers), so a member's shared picture is refused there today. Options (a) confirm an unknown signer by fingerprint, (b) trust a signer with a verified crm.key/1 in a vault the recipient holds, (c) via the keeper. May need Dinis.

## Sent: QA-010 (high), the board's open tasks and decisions
- Branch `work/crm.admin-dev.qa010` from dev 9b15057, its own small patch (the conductor, about 17:50 UTC). The board (heading from the menu's label, "Lead board" by default) gets "Tasks" (open tasks by stage, from boardView, so both layouts read the same) and "Decisions waiting" (the first three, then Decisions) after the leads; Today says "Also open: N tasks and M decisions waiting". browser-board-items checks both layouts.

## Landed today (third session)
ac6d108 invitee You fix; 2e44299 agent views (0079); 2efef0d and 26c8dfb the follow-up screens (0025).

## Queued with the conductor
0063 self-serve join screens (01b129c, 0b12cd9, 5e95fc7) and 0066 Your devices (bd6bc10, 7478233), on work/crm.admin-dev.3; replayed on work/crm.admin-dev.you.

## Parked
- org-task0057 and 0067, /admin/pages/ and the levels list: built, on `work/crm.admin-dev.pages` (one commit on top of work/crm.admin-dev.3), not run through the browser suite or check.sh, not sent. The conductor said not to start it yet.
- To check with crm.ios on a real device: a device label beyond ASCII ("Tomás") made a picture this page's own QR maker could not read back.

## After 0080 and 0081
org-task0061 /workshop/; 0057 when the conductor says; org-task0078 shared displayName.

## Learned this session
- Never write a test file without checking the name is free: 01b129c overwrote vault-app's join.test.mjs (put back in 0b12cd9).
- No waitForFunction in browser tests (cl-1.crm.qa, 8a69f21): use locators.
- Do not rebuild crm/_build/site while a browser suite runs against it; do not run check.sh beside the suite (flaky timings).

## Held
- **Components** (org-task0071, 0069): branch `work/crm.admin-dev.components`, commits 6653327 and c46a1ab. Waits on org-dec00052 (Dinis: let the site's checks skip `**/components/**`).
- **QR-only You**: held for org-dec00048. Its words only with cl-1.crm.design.

## Blocked
- Own-key signing (org-task0041): commits carry the session's signing key, not the published one.
