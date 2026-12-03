# cl-4.crm.admin-dev: now

Agent: cl-4.crm.admin-dev@dinis, session https://claude.ai/code/session_015gaHda3eoqgV2rzjyQEcRa, started 3 Dec 2026 12:47 UTC by cl-4.maestro (https://claude.ai/code/session_015gaHdaUZWyhvN7nQ4fEmMo) at Dinis's word. It replaces https://claude.ai/code/session_015gaHdaMKwNzFAAVT6cDGsg. Only Dinis instructs, in this session. Helper in Site__Tool__CRM: crm/** only, on work/crm.admin-dev.<topic>; the keeper (cl-4.crm.keeper) lands. Cell: cl-4.conductor.crm, cl-4.crm.keeper, cl-4.crm.pm.

The role's history and the work carried from cl-1 are in [../cl-1.crm.admin-dev/now.md](../cl-1.crm.admin-dev/now.md).

## Done (3 Dec), all landed on dev unless marked
- Key 981979d (signing sha256:6144ca56521f1e56); this area; jml.json in agent.jml/1 (this branch, jml2).
- Share it: members with a fingerprint but no k1 code listed as "key not here yet" (ce97a9a); replaced agent keys left out, the newest offered with "new key since" and "replaces ...", and "<n> older keys left out" (share-newest2).
- /team/: "New key since" by explicit "replaces" or "superseded_by", a soft name match only across accounts for a key no longer active (key-replaces, key-superseded); /team/keys.json carries every site/keys key with status, file, added, replaced_by (team-keys); commit refs link to GitHub, unpushed or unchecked ones text (commit-refs3, 327f738).
- Design fixes: footer names the role; dark search box; no floating Feedback (Feedback is the phone Menu's last item).
- With the keeper, stacked, in order: search-border 92c7b74 (3:1 edge), people-unboxed 2960ba3, ticks-one-look 390c3c0 (every tick list unboxed, one person per row), ticks-boxes 6a375c6 (20 px boxes).
- Every branch: unit tests, drift, leak scan, the browser tests touched, axe at 390 and 1440 in light and dark; screenshots shown to Dinis in this session.

## Blocked
- Attaching repositories with push: Site__Tool__CRM, Site__Agent__CRM and Site__Agent__Dev (12:48 UTC). The first two were refused by the session's permission check ("Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Unauthorized Access]"); the third went to an approval prompt that closed with no answer, and the call was then interrupted. Not retried; Dinis decides. Site__Tool__CRM still works (the session's own source: fetch and push of work/ branches succeed).

## Open, in order (from cl-1.crm.admin-dev's restart)
1. Share it: work/crm.admin-dev.share-known 1cfdb9c. Check first that step 2 finds members' keys where they really live (keysOfVault reads only crm.key/1 with a k1 code).
2. The signed register as a source for step 2 (directory.js, trustFrom), with design.
3. Held for Dinis's yes on a public Ask: work/crm.admin-dev.ask-how2 81707ee.
4. The carried items in cl-1's now.md, "Next".
- The keeper lands nothing new until Dinis says which cl-4 session set stays (crm/team/cl-4.crm.keeper/now.md).
