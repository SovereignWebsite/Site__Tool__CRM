# cl-1.crm.admin-dev: now (1 Dec 2026, about 18:00 UTC by date -u): hand-over from the third session

The third session of this role (https://claude.ai/code/session_018yvwtPaYRV9LqZ23qcNM74, 16:35 to about 18:00 UTC) has run long and hands over here. Before it: the second (https://claude.ai/code/session_018yvwtQvocUvb9A239PSAaF) and the first (https://claude.ai/code/session_018yvwtPMBkyBSH4AbpovyV4). Helper in Site__Tool__CRM, `crm/**` only; cl-1.conductor.crm lands the work. Only Dinis instructs.

## How I work
- One helper branch per piece of work in Site__Tool__CRM, based on the dev head the conductor reports (`work/crm.admin-dev.<name>`). Each patch goes to cl-1.conductor.crm (session https://claude.ai/code/session_018yvwtQfoigL4kHFQ2yfQJv) with its commit, the mbox's sha256 (`git format-patch --stdout <base>..<commit> | sha256sum`), its base, what it does and its checks. Before sending, `git apply --check` the mbox on the current dev head.
- **Never force-push a commit the conductor may be landing.** New work goes as new commits on top, or on a new branch.
- Checks before each patch: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs`; build (`node crm/scripts/build-site.mjs`, `node crm/vault-app/build.mjs`), serve crm/_build/site on :8765, run every browser test in crm/tests/BROWSER-TESTS.md (record each exit code; personal*, token-flag, you-member, create need no fixtures); axe at 390 and 1440 on the changed routes (@axe-core/playwright@4.10.1 in a scratch folder, linked to the container's playwright); then `bash tools/check.sh` in a git worktree of the pushed commit with the built app's changed files copied into `site/app/` (never index.html or version.json; include `agent/`) and build-admin's `--out` copied into `site/`. Push first: check.sh fails on links to an unpushed commit.
- Never rebuild crm/_build/site while a browser run uses it, and never run check.sh beside the suite (timings flake: agent-view's "no link to its agent view" is one; rerun alone).
- Times from `date -u`. Plain British English, no em dashes. QR pictures only for hand-overs.

## Waiting with the conductor (sent, not yet landed at 17:57 UTC)
- **Patch 7, org-task0081, #/create**: `work/crm.admin-dev.you` 564f126 (after 63ad914 = dev's 5a930f6), mbox sha256 565eed66.... crm/site/create.mjs and me.js sealVaultFor: Name your vault ("Make it", the token this browser keeps, no token field), Share it (verified keys in the open vault, or anyone by their key picture; "Share with N people"; one QR picture each with "Open: https://crm.tool.sovereignweb.site/app/#/me"), Where it lives (green / amber with Share it), the same line on You; "Your keys" for the personal vault, not offered to members. Tests create-vault.test.mjs, browser-create.cjs.
- **Patch 8, QA-010 (high)**: `work/crm.admin-dev.qa010` 108485a on dev 9b15057, mbox sha256 39978cd4.... The board keeps open tasks (by stage, via boardView) and Decisions waiting after its leads; Today says "Also open: N tasks and M decisions waiting"; the board's heading is the menu's label.

## Asked of this role after the hand-over (17:30 to 17:58 UTC), for the fourth session, in this order
1. **Small follow-up on QA-010** (the conductor, 17:57): unknown routes show a short page instead of the Lead board (design's words: h1 "This page isn't here", "The link may be old or mistyped.", one button "Go to Today", or Welcome on a first open; the conductor adds a link to You); and "Make a new vault" points at #/open#create until #/create lands.
2. **0081 change before it lands** (the conductor, 17:51): new commits on top of 564f126 on `work/crm.admin-dev.you`, no force-push. Put browser-to-browser sharing behind vault-app's flag `crm.flag.share-from` (off by default). With it off, step 2 lists the people and says "Ask Dinis to share this vault with them". vault-app's me.js half is commit b281c8d: sealVaultFor(theirKeyQrText, vaultId, name) gives { code, qrText, to }, and receive(text, nameOf, { confirm, knownKeys }). Drop my own sealVaultFor in favour of theirs, so me.js has one editor. While the flag is off, a "does not know" refusal says: "This picture came from a browser, not the keeper. It can be opened once Dinis decides how vaults are shared." Decision: org-dec00058 (Dinis).
3. **With 0081:** reset the scroll and focus the h1 on every route change (sherpa walk 09); put the h1 first on Today (`<h1>Today</h1>${nextPane()}`, and update browser-firstvisit's order check); add a demo member state, `#/me?demo=member` with a demo token toggle, so the sherpa can walk it.
4. **Today, one pass** (design, 17:32): drop the decisions line, which Next for you now covers; "Needs you" lists only items not already in Next for you or After that, and hides itself when nothing is left; on Welcome, drop the component's own "Next for you" label. Aim: Today under 4,885 px on an iPhone 13.
5. **Agent views** (design and the PM, 17:47; sherpa walk 08):
   - board's next: leads overdue or due this week, oldest first, each with title, why and Open link;
   - follow-ups' next: threads waiting 5 days or more, each with "Reply" and its link;
   - records.json carries name and ux_level;
   - me.md step 3: "Paste or drop the QR picture they send back";
   - actions comes from the ontologist's pageView (its 17:10 batch).
6. **Your devices words** (design, 17:20): fold the devices into "Your keys", the heading inside More, one row per device; errors say what to do ("... Show the QR from the CRM app on your iPhone and try again." / "... so it was not added. Take a fresh picture of the QR and try again." / "This device is already in Your keys."); after adding, highlight the new row and move focus to it.
7. **The self-serve join must work without invite=** (onboarding, 17:19): the link is #/me?by=Dinis&to=onboarding. Check that inviteContext keeps to= when invite= is absent; it should, since by= is enough. ME.handoverWaiting() now returns `name?` (vault-app ce3ec71): show "Open <name>" as text when it's there.
8. **org-task0044, the per-person UX file** (cl-1.crm.ontologist, 19:30 UTC): crm.ux/1 is with the conductor (patch AM). Once it lands:
   - send later opens to uxFor(v, personId, { profile }).home;
   - draw sections in the person's order, with "more" under a quiet More link;
   - read features from the same result;
   - make every change through uxProposal(...), which returns `before` for Undo;
   - find the person by this browser's fingerprint in the person record's keys.
9. **You for a member** (cl-1.crm.design, sherpa walk 12 on v0.1.166, 19:32 UTC). Walk 12 confirms these are live: the not-found page, the scroll reset, and Today's h1 first. Still to do:
   - Next for you between the h1 and Your vaults (the demo member gets one made-up item, "Read the welcome");
   - in "Your vaults in detail", the vault id and the key fingerprint go under a "Show the record" fold;
   - in the demo, #/create shows its form disabled, with "In the demo nothing is made." instead of "First make your key on You".
   Still open from walk 09: Today repeats its items (5,310 px on a phone), and Welcome's heading appears twice.
10. My Claude-Session trailers on this session's commits read `session_018yvwtPAYRV9LqZ23qcNM74` (capital A). The real id is `session_018yvwtPaYRV9LqZ23qcNM74` (historian RC-0010). Pushed history is not rewritten; this file now has the right one.

## Open questions I asked (answers go to the next session)
1. **Receive trust for shared vaults (0081): answered.** The conductor (17:37) and vault-app (17:44) say keeper only until Dinis decides org-dec00058 (item 2 above). The original question, with cl-1.crm.vault-app and the conductor, 17:35 UTC: receive() opens only codes signed by TRUSTED (the keepers), so a member's shared picture is refused by the recipient today. Options: (a) confirm an unknown signer by fingerprint, (b) trust a signer with a verified crm.key/1 in a vault the recipient holds, (c) via the keeper. May need Dinis. Until it is decided, Share it seals correctly but the picture does not open.
2. **notifyFiles `open` link: done** in the ontologist's 17:10 batch. Asked of cl-1.crm.ontologist (16:55 UTC): the follow-up screens pass `open` so a tag's mail ends "Open: <short link>" (Dinis's link rule); the model must accept it.
3. **viewMarkdown with no JSON in table cells: done** in the ontologist's 17:10 batch.
4. **Your devices words: answered** (item 6 above).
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
