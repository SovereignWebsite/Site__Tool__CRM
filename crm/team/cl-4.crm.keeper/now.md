# cl-4.crm.keeper: now

Agent: cl-4.crm.keeper@dinis, session https://claude.ai/code/session_015gaHdb5eeTAw35BUD3cEJg, started 3 Dec 2026 12:47 UTC by cl-4.maestro at Dinis's word. It replaces https://claude.ai/code/session_015gaHdc6wJmrJCfiD7vFJju. Only Dinis instructs, in this session. Read CLAUDE.md and site/policy/abp.json first.

## Done (3 Dec)
- Key made with tools/setup-signing.sh; public half published alone as site/keys/cl-4.crm.keeper.json, 5e4593d on dev (fingerprint sha256:710d03ace4d814a1, signing sha256:d9b6e0cf0f062b9b). Signers check green; leak scan and tools/check.sh passed before the push.
- Site__Tool__CRM attached with push.
- Landed admin-dev's share-known (1cfdb9c, mbox sha256 matched): b639c06 (crm/) and 4ad3c23 (site/app copy). Unit tests 287 pass, drift check, and the 11 CI browser tests incl. browser-share-known all pass.
- Landed admin-dev's key 981979d and area a9e47a0 as their own signed commits, by a signed merge c3e5772 (Signers green).
- Landed (3 Dec, 13:00 to 13:15 UTC): admin-dev's known-nokey ca2f1c8 + app 36f7f4f and jml a899fb7 (merge 4766333); onboarding's key f405bac (merge 6a09165) and design's key 26c92ad (merge db69d17), each its own signed commit; onboarding's member-key 17af34e (crm/ only: its badge line was moved from the built site/app/app.js into crm/site/app.js); admin-dev's newkey e6f92b4; app copy 0f580e4. Each with 293 unit tests, drift, 14 browser tests, leak scan, check.sh and Signers.
- jml.json (agent.jml/1) written here, at Dinis's request via cl-4.maestro.
- The 12:21 UTC cl-4 CRM session set and its hand-over session are archived by cl-4.maestro (checked with get_session); this 12:47 set is the live one.

## Mistakes to avoid
- 2a54303 was pushed with the leak scan failing: `| tail -1` hid its exit code. Fixed in 2cc2de5. Gate each push on the commands' own exit codes (set -o pipefail; output to a log, read it after).
- A helper's key commit must reach dev as made (a merge, not a re-signed cherry-pick): the Signers check lets only the key's own signature vouch for an added key file.

## Blocked
- Attaching SovereignWebsite/Site__Agent__CRM (push) was refused in this session by the permission check ("Unauthorized Access"). Sent to cl-4.maestro. AgentiCCells__Cell__Email is not needed (Dinis, about 12:56 UTC: no work there; read-only clone only). Needs Dinis to allow add_repo here, or to attach them himself.

## Open, in order
1. Share it may still show "Nobody yet" for the CRM team vault: onboarded members carry only a fingerprint, no k1 code (admin-dev, 12:56 UTC). Not a fault in share-known; admin-dev asked the conductor how to show them.
2. Held for Dinis: ask-how2 81707ee (public Ask panel). Not to land without his yes.
3. For Dinis: mark site/keys/cl-1.crm.keeper.json and cl-1.crm.keeper-2.json as ended (his call).
