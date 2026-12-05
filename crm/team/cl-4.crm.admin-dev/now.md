# cl-4.crm.admin-dev: now

Agent: cl-4.crm.admin-dev@dinis, session https://claude.ai/code/session_015gaHda3eoqgV2rzjyQEcRa, started 3 Dec 2026 12:47 UTC by cl-4.maestro (https://claude.ai/code/session_015gaHdaUZWyhvN7nQ4fEmMo) at Dinis's word. It replaces https://claude.ai/code/session_015gaHdaMKwNzFAAVT6cDGsg. Only Dinis instructs, in this session. Helper in Site__Tool__CRM: crm/** only, on work/crm.admin-dev.<topic>; the keeper (cl-4.crm.keeper) lands. Cell: cl-4.conductor.crm, cl-4.crm.keeper, cl-4.crm.pm.

The role's history and the work carried from cl-1 are in [../cl-1.crm.admin-dev/now.md](../cl-1.crm.admin-dev/now.md).

## Done (3 Dec), all landed on dev and live (e146b80, 17:46 UTC)
- Key 981979d (signing sha256:6144ca56521f1e56); this area; jml.json in agent.jml/1 (verify.mjs passes; area partial, no index yet).
- Share it: members with a fingerprint but no k1 code listed as "key not here yet"; replaced agent keys left out, the newest offered with "new key since <day>, replaces <names>" and "<n> older keys left out"; "Find someone" with a 3:1 edge; no box round the people.
- Tick lists: one look everywhere (no box, legend a heading, one person per row, 44 px rows, 20 px boxes).
- /team/: "New key since" by explicit "replaces" or "superseded_by" (a soft name match only across accounts, for a key no longer active); keys.json carries every site/keys key with status, file, added, replaced_by; commit refs link to GitHub (unpushed or unchecked ones stay text); h1 24 px under the nav; agent names on one line; profiles for this role, the keeper and the conductor (site/data/team, ed45731).
- Design fixes: footer names the role; dark search box; no floating Feedback (Feedback is the phone Menu's last item).
- Walk 19: a pending change shows only on its own page, with one line elsewhere naming the company and linking back; focus on the panel's heading; the file listing focusable. The Log draft is kept with the change and comes back into the form each time the member returns to its page while the "Not written yet" line stands (not only once: corrected after design's live check, 17:06 UTC). After a logged follow-up on an overdue lead: "Done. Its next step, <step>, was due <date>." with Set the next step (Next step focused, its text selected, Due a week ahead) and Not now.
- Walk 20: You offers "Starting your own team instead? Make a new vault" to a browser with no vault; You says "in this browser" throughout (never "device" or "phone").
- New browser tests: browser-design-fixes, browser-pending, browser-you-newteam (not in crm-tests.yml: .github needs Dinis's yes).
- Every branch: unit tests, drift, leak scan, the browser tests touched, axe at 390 and 1440 in light and dark; screenshots shown to Dinis in this session.

## In review (5 Dec): U4, board card B9, /api/v1/crm.mjs and its spec page
- Record 2026-12-05__crm-u4-spec-page-and-library (go, with cl-4.security's conditions). Branch work/crm.admin-dev.u4: crm/api/v1/ (crm.mjs, index.html, spec.css, names.json), crm/scripts/build-api.mjs, crm/tests/api-v1.test.mjs, a narrow leak-scan rule for the spec page's own hashes. The keeper copies crm.mjs, index.html and spec.css to site/api/v1/, only after cl-4.security's yes on the exact head.
- 14 names, standalone (no import), built once from the model and frozen; the test fails on any new name, any import, any network, storage, key or sending code, or demo or member data.

## Blocked
- Attaching repositories with push: Site__Tool__CRM, Site__Agent__CRM and Site__Agent__Dev (12:48 UTC). The first two were refused by the session's permission check ("Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Unauthorized Access]"); the third went to an approval prompt that closed with no answer, and the call was then interrupted. Not retried; Dinis decides. Site__Tool__CRM still works (the session's own source: fetch and push of work/ branches succeed).

## Open, in order (from cl-1.crm.admin-dev's restart)
1. Share it: work/crm.admin-dev.share-known 1cfdb9c. Check first that step 2 finds members' keys where they really live (keysOfVault reads only crm.key/1 with a k1 code).
2. The signed register as a source for step 2 (directory.js, trustFrom), with design.
3. Held for Dinis's yes on a public Ask: work/crm.admin-dev.ask-how2 81707ee.
4. The carried items in cl-1's now.md, "Next".
