# cl-1.crm.admin-dev: now (1 Dec 2026, from 17:58 UTC by date -u): the fourth session

The fourth session of this role (https://claude.ai/code/session_018yvwtQfoigL4kHFQ2yfQJv started it; this session is https://claude.ai/code/session_018yvwtQ7zHbYrbskdP7NfQS) took over at 17:58 UTC from the third (https://claude.ai/code/session_018yvwtPAYRV9LqZ23qcNM74, hand-over `work/crm.admin-dev.qa010` b0efbf8). Before it: the second (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF) and the first (https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4). Helper in Site__Tool__CRM, `crm/**` only; cl-1.conductor.crm lands the work. Only Dinis instructs.

## How I work
- One helper branch per piece of work, `work/crm.admin-dev.<topic>`, based on the dev head the conductor reports. Each patch goes to cl-1.conductor.crm with its commit, the mbox sha256 (`git format-patch --stdout <base>..<commit> | sha256sum`), its base, what it does and its checks. `git apply --check` the mbox on the current dev head first.
- **Never force-push a commit the conductor may be landing.** New work goes as new commits on top, or on a new branch.
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs`; build (`node crm/scripts/build-site.mjs`, `node crm/vault-app/build.mjs`), serve crm/_build/site on :8765, every browser test in crm/tests/BROWSER-TESTS.md (exit codes recorded), axe at 390 and 1440 on the changed routes, then `bash tools/check.sh` in a worktree with the built app. Each piece of work in its own git worktree, served on its own port.
- No waitForFunction in browser tests (CI's Playwright 1.49.1 and the CSP): locators and crm/tests/lib/go.cjs.
- Times from `date -u`. Plain British English, no em dashes. QR pictures only for hand-overs; every message asking a person to act ends with "Open: <short page link>".

## Queue (cl-1.conductor.crm), strictly in order; state at about 18:40 UTC
1. **org-task0081, #/create**: `work/crm.admin-dev.create` on dev bb0e739 (after vault-app's batch c5a0ec9): 0081 rebased (564f126, 34973ba, design's words 0bc6c4d, demo guard 92aff10) and wired to vault-app's sealVaultFor and shareFrom() (f3fa3be); one sealVaultFor. Share it only when shareFrom() has 'known' or 'confirm' (tests: crm.flag.share-from = 'known,confirm'). The sealed code carries the sharer's key and needs a level-L picture (asked vault-app to shrink it). Demo member's You: `#/me?demo=member`, `&token=1`; reads nothing of the real browser.
2. **Small fixes**: `work/crm.admin-dev.fixes`, rebased onto .create: "That page is not here" (Today button, You link, long paths cut), top and h1 focus on each move, h1 first on Today. Test browser-routes.cjs.
3. **Sherpa walk 08**: `work/crm.admin-dev.walk08` on dev aa86964: Follow-ups (Reply) and Lead board (overdue or due this week) next steps; records.json every key; You step 3 "Paste or drop here the QR picture they send back." Suite green.
4. org-task0057/0067 /admin/pages/: `work/crm.admin-dev.pages2` (local), cherry-picked onto dev 6579229.
5. org-task0061 /workshop/.

Also asked in 049c398 (third session's hand-over), not yet done: design's Today pass (drop the decisions line; Needs you without what Next for you shows; Today under 4,885 px on an iPhone 13), Your devices words folded into Your keys, self-serve join without invite=, Open <name> from handoverWaiting's name.

## Open questions (carried)
1. Receive trust for shared vaults (0081): Dinis's org-dec00058; keeper only until then (me.js SHARE_FROM_DEFAULT).
2. notifyFiles `open` link, with cl-1.crm.ontologist. 3. viewMarkdown with no JSON in table cells. 4. Your devices words, with cl-1.crm.design. 5. A device label beyond ASCII and the QR reader (crm.ios). 6. 'join-sent' event.

## Held
- Components (org-task0071, 0069): `work/crm.admin-dev.components`, waits on org-dec00052.
- QR-only You: org-dec00048; words only with cl-1.crm.design.

## Blocked
- Own-key signing (org-task0041): commits carry the session's signing key, not the published one.
