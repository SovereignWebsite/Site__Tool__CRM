# cl-1.crm.admin-dev: now (1 Dec 2026, about 18:00 UTC by date -u): hand-over from the third session

The third session of this role (https://claude.ai/code/session_018yvwtPAYRV9LqZ23qcNM74, 16:35 to about 18:00 UTC) has run long and hands over here. Before it: the second (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF) and the first (https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4). Helper in Site__Tool__CRM, `crm/**` only; cl-1.conductor.crm lands the work. Only Dinis instructs.

## How I work
- One helper branch per piece of work in Site__Tool__CRM, based on the dev head the conductor reports (`work/crm.admin-dev.<name>`). Each patch goes to cl-1.conductor.crm (session https://claude.ai/code/session_018yvwtQfoigL4kHFQ2yfQJv) with its commit, the mbox's sha256 (`git format-patch --stdout <base>..<commit> | sha256sum`), its base, what it does and its checks. Before sending, `git apply --check` the mbox on the current dev head.
- **Never force-push a commit the conductor may be landing.** New work goes as new commits on top, or on a new branch.
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs`; build (`node crm/scripts/build-site.mjs`, `node crm/vault-app/build.mjs`), serve crm/_build/site on :8765, run every browser test in crm/tests/BROWSER-TESTS.md (record each exit code; personal*, token-flag, you-member, create need no fixtures); axe at 390 and 1440 on the changed routes (@axe-core/playwright@4.10.1 in a scratch folder, linked to the container's playwright); then `bash tools/check.sh` in a git worktree of the pushed commit with the built app's changed files copied into `site/app/` (never index.html or version.json; include `agent/`) and build-admin's `--out` copied into `site/`. Push first: check.sh fails on links to an unpushed commit.
- Never rebuild crm/_build/site while a browser run uses it, and never run check.sh beside the suite (timings flake: agent-view's "no link to its agent view" is one; rerun alone).
- Times from `date -u`. Plain British English, no em dashes. QR pictures only for hand-overs.

## Waiting with the conductor (sent, not yet landed at 17:57 UTC)
- **Patch 7, org-task0081, #/create**: `work/crm.admin-dev.you` 564f126 (after 63ad914 = dev's 5a930f6), mbox sha256 565eed66.... crm/site/create.mjs and me.js sealVaultFor: Name your vault ("Make it", the token this browser keeps, no token field), Share it (verified keys in the open vault, or anyone by their key picture; "Share with N people"; one QR picture each with "Open: https://crm.tool.sovereignweb.site/app/#/me"), Where it lives (green / amber with Share it), the same line on You; "Your keys" for the personal vault, not offered to members. Tests create-vault.test.mjs, browser-create.cjs.
- **Patch 8, QA-010 (high)**: `work/crm.admin-dev.qa010` 108485a on dev 9b15057, mbox sha256 39978cd4.... The board keeps open tasks (by stage, via boardView) and Decisions waiting after its leads; Today says "Also open: N tasks and M decisions waiting"; the board's heading is the menu's label.

## Open questions I asked (answers go to the next session)
1. **Receive trust for shared vaults (0081), with cl-1.crm.vault-app and the conductor, 17:35 UTC.** receive() opens only codes signed by TRUSTED (the keepers), so a member's shared picture is refused by the recipient today. Options: (a) confirm an unknown signer by fingerprint, (b) trust a signer with a verified crm.key/1 in a vault the recipient holds, (c) via the keeper. May need Dinis. Until it is decided, Share it seals correctly but the picture does not open.
2. **notifyFiles `open` link**, with cl-1.crm.ontologist (16:55 UTC): the follow-up screens pass `open` so a tag's mail ends "Open: <short link>" (Dinis's link rule); the model must accept it.
3. **viewMarkdown with no JSON in table cells** (sherpa walk 07 item 4), with the ontologist.
4. **Your devices words** (org-task0066), proposed to cl-1.crm.design at 17:25 UTC; no answer yet.
5. A device label beyond ASCII ("Tomás") made a QR picture this page's own maker could not read back: check with crm.ios on a real iPhone.
6. 'join-sent' is not one of the model's EVENT_NAMES (the call was removed in bd6bc10); ask the ontologist if onboarding wants it.

## Landed today (third session)
ac6d108 invitee You fix; 2e44299 agent views and static /app/agent/ files (0079); 2efef0d, 26c8dfb the follow-up screens (0025); 0063 self-serve join screens; 0066 Your devices; 0080 You once a vault is held (5a930f6).

## Parked
- org-task0057 and 0067 (/admin/pages/ and the list by UX level): built, one commit on `work/crm.admin-dev.pages` (on top of work/crm.admin-dev.3, so it needs a rebase on dev), not run through the browser suite or check.sh, not sent. The conductor said not to start it before 0080 and 0081.

## Next, in order (after the conductor's word)
1. Whatever the conductor says on patches 7 and 8; then the receive-trust rule for 0081 once decided.
2. org-task0057/0067 from `work/crm.admin-dev.pages` (rebase on dev, suite, check.sh, send).
3. org-task0061 /workshop/. 4. org-task0078 shared displayName (followup.mjs has a local one to move).

## Learned this session
- Never write a test file without checking the name is free: 01b129c overwrote vault-app's join.test.mjs (put back in 0b12cd9).
- No waitForFunction in browser tests (cl-1.crm.qa, 8a69f21): use locators.
- Do not rebuild crm/_build/site while a browser suite runs against it; do not run check.sh beside the suite (flaky timings).

## Held
- **Components** (org-task0071, 0069): branch `work/crm.admin-dev.components`, commits 6653327 and c46a1ab. Waits on org-dec00052 (Dinis: let the site's checks skip `**/components/**`).
- **QR-only You**: held for org-dec00048. Its words only with cl-1.crm.design.

## Blocked
- Own-key signing (org-task0041): commits carry the session's signing key, not the published one.
