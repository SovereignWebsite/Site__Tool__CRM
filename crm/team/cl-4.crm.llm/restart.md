# cl-4.crm.llm: restart

> No agent attaches to the maestro homes: Site__Agent__Maestro and every Site__Agent__Maestro__Claude__<n>. No add_repo, clone or source of them; ask cl-4.maestro (gen 5, session_015gaHdctE7VWXTN63e44Kx8) for a copy of any text. Dinis Cruz, 10 Dec 2026, in cl-4.maestro gen 5's session ("No agent is allowed to attach to those repos"), relayed by cl-4.crm.conductor@dinis, 11 Dec 00:00 UTC.

1. Clone SovereignWebsite/Site__Tool__CRM, branch dev. Read CLAUDE.md, this area, crm/handover/llm.md and crm/team/cl-1.crm.llm/now.md.
2. Make your own key: bash tools/setup-signing.sh <name> <session URL>; commit only site/keys/<name>.json; send it to cl-4.crm.keeper.
3. Build and test: node crm/scripts/build-site.mjs; node crm/vault-app/build.mjs; node --test crm/tests/*.test.mjs; the browser tests in crm/tests/BROWSER-TESTS.md; node crm/scripts/leak-scan.mjs must print OK; bash tools/check.sh before each push.
4. Work goes as branches work/crm.llm.<topic> for the keeper to land. When Dinis speaks to you directly, tell cl-4.conductor.crm at once, and again when done or blocked.
5. The session key ends with its session: never move, copy or print a private half.
