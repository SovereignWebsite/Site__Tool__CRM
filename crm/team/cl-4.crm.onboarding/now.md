# cl-4.crm.onboarding: now

Updated 3 Dec 2026, 13:30 UTC (date -u). Session https://claude.ai/code/session_015gaHddBBaqDjAkKcxhZNTt. Replaces cl-1.crm.onboarding (its hand-over: crm/team/cl-1.crm.onboarding/now.md).

## Done
- Key made in this session: site/keys/cl-4.crm.onboarding.json (signing sha256:b1a4cec55fe54bbd), alone in commit f405bac; landed on dev by cl-4.crm.keeper.
- First job: work/crm.onboarding.member-key (b9fd041). memberFile, given the checked crm.join/1 entry and the writer's own key, also writes crm/keys/<id>.json (crm.key/1, how 'join', k1 code made from the join's own public bundle), so Share it can seal a vault to new members. Tests: crm/tests/member-key.test.mjs. Landed on dev as 17af34e (the keeper moved the badge line to crm/site/app.js; site/app is rebuilt from crm/).

## Open
- /team/ profile site/data/team/cl-4.crm.onboarding.json (branch work/crm.onboarding.profile), key_ref site/keys/cl-4.crm.onboarding.json, so Share with me carries this session's live key. Hand-over item 1: the CRM team vault m330f3fd was sealed only to the ended account 1 key; re-sharing it to this key is Dinis's decision (org-dec00020), put to him by the conductor. The cl-1.crm.onboarding profile still shows the ended key: its Share with me would seal to a key nobody holds.
- crm/tools/accept-join.mjs (branch work/crm.onboarding.accept-join): the caller. It opens a join from the lane, checks shape, signature, fingerprints and the code the person sent, then writes the member, their signed crm.key/1 and the case under --out for the vault's keeper. Tests: crm/tests/accept-join.test.mjs (the join built exactly as me.js sendJoin builds it).
- Joins cannot reach anyone yet: me.js pins the lane's recipient to JOIN_TO_FP sha256:950adceec035da7a, the account 1 onboarding key, which ended with its session; and site send/onboarding.json (the lane) does not exist, so sendJoin answers "the sign-up lane is not set up yet". Re-pointing the lane to a live key and setting it up are decisions for Dinis, via the conductor.
- Members who joined before (cases in the account 1 hand-over) still have fingerprint-only records; each needs a crm.key/1 from their own bundle (join entry or key QR), never an invented one.

## Blocked
- SovereignWebsite/Site__Agent__CRM, add_repo push refused, 3 Dec about 13:03 UTC: "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Unauthorized Access]." Sent to cl-4.conductor.crm.
