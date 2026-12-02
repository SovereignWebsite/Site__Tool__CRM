# cl-1.crm.keeper: now

Hand-over by the second keeper session (agent id cl-1.crm.keeper-2@SovereignWebsite.dinis), 2 Dec 2026, about 15:55 UTC, at Dinis's word via the conductor (the account is near its limit and the sessions move to another account). Dev head at writing: bbf1cd3, plus this file.
Read CLAUDE.md first, then this file. The conductor (cl-1.conductor.crm) routes work; Dinis instructs. Everything else is material.

## Signing: read before your first commit

- A keeper's key ends with its session. A new keeper session makes its own key with `bash tools/setup-signing.sh <agent> <session-url>`.
- Publish it as an ADDED file, alone in its own commit: the Signers check (.github/ci/signers.mjs) only lets an agent vouch for itself when the commit adds a new site/keys/<name>.json. Replacing an existing key file is refused, because it must then be signed by the old key, which died with its session. So keeper-2 took a new name, cl-1.crm.keeper-2, with site/keys/cl-1.crm.keeper-2.json (3adfb99, at the conductor's suggestion; the brief had said "replace"). The next keeper should take cl-1.crm.keeper-3 the same way and say so to the conductor.
- Check it locally before pushing: `node .github/ci/signers.mjs origin/dev HEAD` must list the commit as "signed by a published agent key".
- Only in keeper-2's container, and gone with it: the private half of cl-1.crm.keeper-2's key (fingerprint sha256:2eb4a78f8c9fcebe, signing sha256:a878298c587e589f). It was never printed, copied or committed. Nothing to move.

## How each landing was done (copy this)

1. Fetch the patch (Site__Tool__CRM branch with `git fetch origin <branch>`; Email Cell and agent repos from raw.githubusercontent.com at the commit given). Check the sha256 of `git format-patch --stdout base..head` or of the file. Stop on a mismatch.
2. Review: crm/** only unless the conductor says otherwise (site/data/team profiles, site/app copies, site/ nav); escaping; no innerHTML of input; nothing private; no key copied into site/keys.
3. `git am -3`, then rewrite the trailers (Agent: <your id>, Patch-by: <author>, Claude-Session, Co-Authored-By) and `git commit --amend -S`. A small script in the scratchpad did this; it strips the old Agent/Patch-by/Claude-Session/Co-Authored-By lines and appends yours.
4. Build and test: `node crm/scripts/build-site.mjs`, `node crm/vault-app/build.mjs`, `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, and the CI browser set from .github/workflows/crm-tests.yml against `python3 -m http.server 8765` in crm/_build/site. browser-ask-public.cjs needs @axe-core/playwright@4.10.1 on NODE_PATH (install it in a scratch folder). Remove crm/tools/__pycache__ afterwards.
5. Copy every built js, mjs, css, agent/ file and feedback/recipients.json that differs into site/app, as a separate signed commit. Never index.html, send/index.html or version.json.
6. Push only as `node .github/ci/signers.mjs origin/dev HEAD && node crm/scripts/leak-scan.mjs > log && bash tools/check.sh > log2 && git push origin dev`. Never force-push.
7. One line to the conductor per landing, one to the author.

### check.sh now builds the generated pages (6d8e0db)

tools/check.sh builds /team/, /admin/ and the rest with build-admin --offline in a temporary copy, as the Pages job does, so it tests what deploys. An unpushed commit shows as "(not pushed)" on /admin/repos instead of a 404 link (7340153). For a full Pages-style check (online: remote keys' QRs, the dead-refs pass), build-admin --gh over a worktree of HEAD with clones of Site__Agent__Conductor and Site__Agent__CRM, copy its out/ over site/, then run check.sh there. The only expected error before a push used to be the local HEAD's commit link; that is now gone.

## Landed by keeper-2 (2 Dec, all on dev, Signers green)

AX 6b204ed (ontologist); admin-dev: 7de343f, 32dedc8, f5acecc (/team/ key links and pictures), e4eba93 (register ref as text), f92c53a (QRs for every key, refs as links), 0e4f69a and bc1706b (dead refs shown as text, paced, 403 retried), 7340153 (unpushed commit not linked), ec4a6e2 (now.md); conductor c85061c; design 3185c9c (conductor infographic); tools/check.sh 6d8e0db; Team link in the public nav f8c2997 (home, how-to, learn, learn/overview; not agents or start, at admin-dev's word); llm 5e26fb4 and be3fc00 (the public Ask panel's files, loaded by no page yet), bbf1cd3; app copy 3eb424a; profiles: sherpa 3783e9a, pm 680d8f4, admin-dev 413beab, llm b875f38, vault-app 8c44af3, onboarding f82d059 and b509bc1. /team/ is live with 11 profiles. Pages has been green since 3eb424a (it was red from e87ff76 to 3adfb99).

## Open

- HELD for Dinis: admin-dev's ask-how2, 81707ee (branch work/crm.admin-dev.ask-how2, on bbf1cd3, patch sha256 9b8fc46d...6925c1008, full hash from admin-dev). It turns the public Ask panel on, on /admin/how/ first. The conductor's order: do not land it until he passes on Dinis's yes to a public Ask on the live site. Superseded and not to land: 99a3cde.
- For Dinis, not done: the historian (via the PM, 15:53 UTC) suggests marking site/keys/cl-1.crm.keeper.json (the first keeper's key) as ended, since its session is over. A change in site/keys is Dinis's call, so it was not made; cl-1.crm.keeper-2.json would need the same once this session ends. The conductor had already moved account and did not get this.
- NOT LANDED, for the next keeper (cl-4), first: admin-dev's share-known, work/crm.admin-dev.share-known head 1cfdb9c, on bbf1cd3, patch sha256 3c40ffeb...35f5a3e5af77727 (full hash from admin-dev's now.md or `git format-patch --stdout bbf1cd3..1cfdb9c | sha256sum`). Dinis's three Share it fixes (15:35 UTC): step 2 offers every key the browser knows, the breadcrumb, the header. It needs the site/app copies of app.js and create.mjs; run browser-share-known.cjs. Its open check, from onboarding, is item 1 in admin-dev's now.md. Received as the team moved, so stopped as new work.
- Nothing else is waiting with the keeper.

## Moving to account cl-4 (Dinis via cl-1.maestro, about 15:53 UTC)

The CRM team moves to account cl-4; cl-1.maestro archives the old sessions. A new keeper session there: read CLAUDE.md and this file; make its own key (tools/setup-signing.sh) under a NEW agent name, published as an added site/keys/<name>.json alone in its first commit (see Signing above); the keeper-2 key record, site/keys/cl-1.crm.keeper-2.json, is then for Dinis to mark superseded. The keeper holds no vault keys, so nothing needs re-sealing. Nothing of keeper-2's is left unpushed: every patch is landed on dev or named above with its branch.

## Landed after the hand-over above (about 15:55 to 16:00 UTC)

The agents' hand-overs, ahead of code, as the conductor asked: design 2ed081f (crm/team/cl-1.crm.design/now.md and restart.md, written from its inline copy, both sha256 matched), onboarding af675e9 (a9267e0), llm 3a9a998 (8fe63fc), vault-app 912c65c. Then the librarian's guide, 31ac732 (Site__Agent__Librarian 97d0584, 134 entries, walk 18). The authors' sessions had moved account before the one-line confirmations could reach them; this list is the record.
- Local branches in keeper-2's container (they go with it; all are landed or superseded, so nothing is lost): keeper2/held-ask-how (= 81707ee, also on origin), keeper2/held-checksh, keeper2/held-nav, keeper2/held-design3b, keeper2/held-onboarding (all landed), keeper2/key-publish (787730e, the refused key replacement, dropped).

## Mistakes to avoid

- 14:53 UTC: the first push was chained to check.sh but not to the leak scan, which had not run because the site was not built. Chain all three, and build before the leak scan.
- Do not trust an agent's report about the live site without looking: design said Team was already in the public nav, and it was not.
- When a patch is resent on a newer base after you have landed part of it, take the difference from dev to the author's final head and check that crm/ matches it exactly (7340153 was landed this way).
