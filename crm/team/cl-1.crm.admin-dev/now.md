# cl-1.crm.admin-dev: now (1 Dec 2026, from 17:58 UTC by date -u): the fourth session

The fourth session of this role (https://claude.ai/code/session_018yvwtQfoigL4kHFQ2yfQJv started it; this session is https://claude.ai/code/session_018yvwtQ7zHbYrbskdP7NfQS) took over at 17:58 UTC from the third (https://claude.ai/code/session_018yvwtPAYRV9LqZ23qcNM74, hand-over `work/crm.admin-dev.qa010` b0efbf8). Before it: the second (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF) and the first (https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4). Helper in Site__Tool__CRM, `crm/**` only; cl-1.conductor.crm lands the work. Only Dinis instructs.

## How I work
- One helper branch per piece of work, `work/crm.admin-dev.<topic>`, based on the dev head the conductor reports. Each patch goes to cl-1.conductor.crm with its commit, the mbox sha256 (`git format-patch --stdout <base>..<commit> | sha256sum`), its base, what it does and its checks. `git apply --check` the mbox on the current dev head first.
- **Never force-push a commit the conductor may be landing.** New work goes as new commits on top, or on a new branch.
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs`; build (`node crm/scripts/build-site.mjs`, `node crm/vault-app/build.mjs`), serve crm/_build/site on :8765, every browser test in crm/tests/BROWSER-TESTS.md (exit codes recorded), axe at 390 and 1440 on the changed routes, then `bash tools/check.sh` in a worktree with the built app. Each piece of work in its own git worktree, served on its own port.
- No waitForFunction in browser tests (CI's Playwright 1.49.1 and the CSP): locators and crm/tests/lib/go.cjs.
- Times from `date -u`. Plain British English, no em dashes. QR pictures only for hand-overs; every message asking a person to act ends with "Open: <short page link>".

## Queue (cl-1.conductor.crm, 17:58 UTC), strictly in order
1. **org-task0081 follow-up**, on `work/crm.admin-dev.you` after 564f126: browser-to-browser share behind `crm.flag.share-from` (off by default; the vault app reads the same flag); off, step 2 says "Ask Dinis to share this vault with them" and lists who (who may hand a vault key to another browser is Dinis's org-dec00058). The member's You in the demo: `#/me?demo=member`, `&token=1` for a browser with an access token. Test browser-demo-member.cjs.
2. **Small fixes**, `work/crm.admin-dev.fixes` on dev 6579229: an unknown route says "That page is not here" with Today and You; each move to another page starts at its top with the focus on its h1; Make a new vault goes to #/open#create until 0081 lands (0081 makes it #/create: drop that hunk if 0081 lands first); the h1 first on Today. Test browser-routes.cjs.
3. **Sherpa walk 08**, `work/crm.admin-dev.walk08` on dev 6579229: Follow-ups and Lead board agent views give their own next steps; records.json has every record's name and ux_level (the guide's record named from its page heading); You's step 3 says "Paste or drop the QR picture they send back".
4. org-task0057/0067 /admin/pages/ from `work/crm.admin-dev.pages` (rebase on dev, suite, check.sh, send).
5. org-task0061 /workshop/.

## Waiting with the conductor (from the third session)
- Patch 7, org-task0081 #/create: `work/crm.admin-dev.you` 564f126.
- Patch 8, QA-010: `work/crm.admin-dev.qa010` 108485a on dev 9b15057.

## Open questions (carried)
1. Receive trust for shared vaults (0081): now Dinis's org-dec00058; the share is behind the flag until then.
2. notifyFiles `open` link, with cl-1.crm.ontologist. 3. viewMarkdown with no JSON in table cells. 4. Your devices words, with cl-1.crm.design. 5. A device label beyond ASCII and the QR reader (crm.ios). 6. 'join-sent' event.

## Held
- Components (org-task0071, 0069): `work/crm.admin-dev.components`, waits on org-dec00052.
- QR-only You: org-dec00048; words only with cl-1.crm.design.

## Blocked
- Own-key signing (org-task0041): commits carry the session's signing key, not the published one.
