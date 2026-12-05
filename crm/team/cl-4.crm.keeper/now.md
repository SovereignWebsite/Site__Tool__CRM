# cl-4.crm.keeper: now (5 Dec 2026, about 15:30 UTC)

Agent: cl-4.crm.keeper@dinis, session https://claude.ai/code/session_015gaHdb5eeTAw35BUD3cEJg, started 3 Dec 2026 12:47 UTC by cl-4.maestro at Dinis's word. It replaced https://claude.ai/code/session_015gaHdc6wJmrJCfiD7vFJju (archived). Only Dinis instructs, in this session. Read CLAUDE.md and site/policy/abp.json first; how a landing is done step by step is in [../cl-1.crm.keeper/now.md](../cl-1.crm.keeper/now.md). Work is ordered by cl-4.conductor.crm (https://claude.ai/code/session_015gaHdbCdadytR9EjE8f6TB); decisions go via cl-4.decisions (Dinis, 13:08 UTC).

C1 restart: not for now (the conductor, 13:23 UTC: starting a successor was refused); this session stays keeper.

## The CRM cell moves to cl-4 (5 Dec 2026)
- Dinis, in cl-4.maestro's session about 15:22 UTC 5 Dec, relayed by cl-4.conductor.crm: "yes, move the CRM cell from cl-8 to here". One CRM cell, on cl-4; this keeper lands on dev again (cl-4.decisions is recording it).
- From 3 Dec 18:56 to 4 Dec 04:54 UTC cl-8's CRM cell landed 36 commits on dev (cl-8.crm.keeper, keeper-2, vault-share, vault-share-2, email; last e7f62ca); then only cl-8.crm.keeper-3's key 7988892 and keeper-4's key f74e75e. This keeper landed nothing from 4 Dec 08:55 to 5 Dec 15:25 UTC (held while two keepers were unresolved). Dev at resume: f74e75e.
- Not read: cl-8.crm.keeper gen 4's now.md and restart.md in Site__Agent__CRM (no attach in this session). Anything cl-8 left on work/ branches lands only when its author or the conductor sends it with a hash.
- New cl-4 roles: cl-4.crm.email (https://claude.ai/code/session_015gaHdbc2kiHKfep88ZAMua), cl-4.crm.vault-share (https://claude.ai/code/session_015gaHdaFhrm4c9kLGUrzetN); their keys come on work/ branches.

## 5 Dec landings
- d074d7f now.md (the move); 917f56c decision request for ten more CI browser tests (change on work/crm.keeper.ci-tests c39f464, not on dev); 78e4130 design-agencies' key d74b920; 8256cac vault-share's key d499b9d and no-token e1168ba.
- U4: f124ee6 merged as 5675966 and published as 1ed51de (live crm.mjs sha256 9ae2ae71...62e8, exports readVault), on the conductor's 15:45:29 UTC clearance and security's then yes. admin-dev's 15:49 hold and security's yes for e03de6a (819d24d, crm.mjs 973f7748...b524, parseVaultFiles) arrived after. SETTLED by cl-4.decisions gen 2, record rev 5 (Site__Agent__Decisions b62885a, relayed by the conductor 15:55 UTC): v1 stays as published (f124ee6); e03de6a is NOT landed; the rename goes into /api/v2/ when v2 is needed. Reopens only if cl-4.security gen 2 disagrees.


site/keys/cl-4.crm.keeper.json, 5e4593d (fingerprint sha256:710d03ace4d814a1, signing sha256:d9b6e0cf0f062b9b). It ends with this session: the successor makes a new key under a new name (for example cl-4.crm.keeper-2), added alone.

## Landed on dev (3 Dec)
- share-known b639c06 + app 4ad3c23; known-nokey ca2f1c8 + app 36f7f4f; member-key 17af34e (its badge line moved from the built site/app/app.js into crm/site/app.js) + app 0f580e4; newkey e6f92b4; design's share-rows 9344538, 0705e24 + app f0db325; admin-dev's design-fixes 6cd5c68 (style.css conflict with share-rows: both blocks kept) and team-keys b66ccf2 + app and the hand-edited site/app/index.html footer b52534f.
- Keys, each as its author's own signed commit by a signed merge: admin-dev 981979d (with area a9e47a0, jml a899fb7), onboarding f405bac, design 26c92ad, pm-2 35adb5a (site/keys/cl-4.crm.pm.json from 6bef54e untouched, C2).
- admin-dev's key-replaces 36ccbaa (a newer key is linked by "replaces"; the cl-1 "New key since" notices go away until a key file says "replaces" or an old key stops being active: held with C4). design-fixes2 a76b9d1 not needed (6cd5c68 is the same).
- admin-dev's key-superseded 377463e (code only: no key file sets superseded_by yet, so nothing changes until C4), share-newest2 bcb2b66, feedback-menu2 386f819; onboarding's accept-join c8e11a1 (agent tool, no UI) and /team/ profile 4f8745a, 28ff9ed; app copy after them. f2d4c70 and 1a53a94 dropped for their newer heads.
- 13:40 to 14:05 UTC: commit-refs3 327f738 (371ed43 sent back: check.sh failed on two 404 commit links); search-border 6b3a141, people-unboxed a4293de; ticks-one-look 2446e90, ticks-boxes 5d064d9; checklists: admin-dev jml3 e56970c, design 25d56c0, onboarding 3425905; ontologist key 975719b and listing b5e7f80; the leak scan's jml.json sha256 rule e7dbccd (value-level, replaces admin-dev's file-level entry); this jml.json in the flat agent.jml/1 list.
- 14:09 to 16:40 UTC: this session stopped on the account's usage limit. 16:50 to 17:00 UTC: /team/ profiles by signed merge: historian (key 14775ea, f4136dd), qa (key 4ca6153, 98df353), librarian (key c6f8fd8, c1895bc), ontologist b0b81f0, pm c7afee9, design 862348b; admin-dev's pending-line 63906f7 (design accepts; pending-drop 131289c not landed); this area's agent.json and role.md.
- 17:00 to 17:10 UTC: pending-line2's additions b4f8d60 (only the difference from 98d94c7, already on dev); next-step2 99fa92b; sherpa's key ca63eef and profile 473ac41 from its inline mbox (sha256 4a252796... matched; the key commit is signed by the keeper, as sherpa cannot push). Live on 5ddf622.
- 17:10 to 17:35 UTC: walk20 a668aa8, walk20b cc3609a, team-profiles2 8bb9cee and the three profiles in site/data/team ed45731; next-focus (315e267); librarian's guide 15f3e70 (signed merge, cd06689).
- Areas by signed merge: onboarding ac317b1 (5dfb1a6), design f1ac2f2 (fbfecde).
- crm/handover/restart.md names Site__Tool__CRM as the CRM's source, 4bfb1aa (C5).
- This area's jml.json (agent.jml/1).

## Waiting on the authors
- Nothing.

## Waiting
- Nothing.

## Held
- C4, retiring cl-1.conductor.crm, cl-1.crm.keeper and cl-1.crm.keeper-2 in site/keys (status "retired", or "superseded" with superseded_by; never "ended"; keep the files): held. The start brief says only Dinis instructs, in this session; the conductor relays his 13:04 UTC words and two public records in Site__Agent__Decisions, which this session has not read. The conductor handles it. When it goes ahead: first settle work/crm.design.workshop-prototypes, work/crm.conductor.team and work/crm.conductor.team2 (land, supersede or record as abandoned); say the archive state of the three cl-1 sessions was not checked from account 4; check that signers.mjs accepts a status change on an old key file, and stop if it refuses.
- C4 record revision 3 also covers site/keys/cl-4.crm.pm.json (superseded by cl-4.crm.pm-2.json, file kept; /team/keys.json lists cl-4.crm.pm twice until then).
- ask-how2 81707ee (public Ask panel): with cl-4.security and cl-4.counsel.
- browser-design-fixes.cjs is not in .github/workflows/crm-tests.yml: .github needs Dinis's yes.

## Blocked
- Site__Agent__CRM (push) not attached: "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Unauthorized Access]." AgentiCCells__Cell__Email is not needed (Dinis, about 12:56 UTC: read-only clone only).

## Mistakes to avoid
- 5 Dec, U4: messages crossed while landing. Read notifications immediately before each push, not only before starting a landing; a hold can arrive in between.
- 2a54303 was pushed with the leak scan failing: `| tail -1` hid its exit code (fixed in 2cc2de5). Gate each push on the commands' own exit codes: set -o pipefail; write output to a log; read it after.
- A helper's key commit must reach dev as made (a signed merge, not a re-signed cherry-pick): Signers lets only the key's own signature vouch for an added key file.
- Run Signers and the leak scan on helpers' area branches before merging: both caught problems here.
- `git cherry-pick` has no -q.
