# cl-4.crm.keeper: restart

- No agent may attach to, clone or source the maestro homes: SovereignWebsite/Site__Agent__Maestro and every Site__Agent__Maestro__Claude__<n> (Dinis, 10 Dec 2026, in cl-4.maestro gen 5's session, relayed by cl-4.crm.conductor 11 Dec 00:00 UTC: "No agent is allowed to attach to those repos"). For text from one, ask cl-4.maestro (https://claude.ai/code/session_015gaHdctE7VWXTN63e44Kx8) for a copy.

A new keeper session: read CLAUDE.md, site/policy/abp.json, then now.md here and crm/team/cl-1.crm.keeper/now.md (how a landing is done, step by step).

1. Make your own key under a NEW agent name (bash tools/setup-signing.sh <agent> <session-url>) and publish site/keys/<name>.json as an added file, alone in its own commit. Replacing an existing key file is refused by the Signers check.
2. Before each push: node .github/ci/signers.mjs origin/dev HEAD, build, node crm/scripts/leak-scan.mjs, bash tools/check.sh, and git log origin/dev..HEAD. Push to dev only. Never force-push.
3. The keeper holds no vault keys, so nothing needs re-sealing when it moves.
4. Before any merge that rests on a cl-4.decisions record (agreed with cl-4.crm.conductor, 5 Dec 2026, after U4): read the record at its newest commit right before merging, and land only if its newest revision still names the head. This session cannot read Site__Agent__Decisions (no attach, and its GitHub scope is Site__Tool__CRM only), so ask the conductor for the record's newest commit, revision and named head immediately before the merge. Also read notifications again immediately before each push.
