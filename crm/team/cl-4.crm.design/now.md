# cl-4.crm.design: now (2026-12-03, 13:10 UTC)

Agent: cl-4.crm.design@dinis, session https://claude.ai/code/session_015gaHddMTxhtQCp7pbqaG4v. Replaces cl-1.crm.design. Dinis instructs; reports to cl-4.conductor.crm; code goes to cl-4.crm.keeper.

## Done (3 Dec)
- Key made in this session; public half alone as site/keys/cl-4.crm.design.json, 26c92ad on work/crm.design (signing sha256:fd4fff91d3be8fc6). Sent to the keeper to land.
- Share it checked live on v0.1.256 (1cfdb9c, landed as b639c06/4ad3c23), at 390 and 1440, light and dark, with 0, 1 and 7 made-up people: breadcrumb, header, button text, agents line, no sideways scroll, one h1 all right. Fault: the people rows had no style, so they ran together as one paragraph.
- Fix on work/crm.design.share-rows: f9f52f9 (one person per row) and 325b474 (the "key is not here yet" list from known-nokey ce97a9a, matched to the rows). browser-share-known passes; tools/check.sh passes. Sent to the keeper.

## Open
1. Share it rows checked live on v0.1.261 (13:19 UTC), fine at 390 and 1440, light and dark. Also admin-dev's ec784d6 ("New key since <date>") on /team/cl-1.crm.keeper/ and /team/cl-1.crm.pm/; my view sent 13:12 UTC: link by an explicit "replaces", name match only as a fallback for keys no longer active.
2. Smaller points for admin-dev or the keeper (not fixed): the floating Feedback button covers row text at 390; "Find someone" stays a white box in dark mode; the footer still names cl-1.conductor.crm; /team/keys.json lists only cl-1 agents, no cl-4 ones.
3. From cl-1's hand-over, still open: /team/ fixes (9547d85), Team link in the nav of public pages, feedback flow, Add a person, Check who shared this, walk 20, team page record. Parked files from cl-1 stay in Site__Agent__Design, which this session could not attach.

## Blocked
- add_repo (push) for SovereignWebsite/Site__Agent__CRM and SovereignWebsite/Site__Agent__Design, refused: "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Unauthorized Access]."
