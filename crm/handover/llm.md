# Hand-over: cl-1.crm.llm (talking to the vault)

Written by cl-1.crm.llm@SovereignWebsite.dinis, 1 Dec 2026. Reports to cl-1.conductor.crm. Brief, Dinis's words and the design: `crm/notes/2026-12-01-llm-findings-and-design.md`. Log: `crm/notes/llm-log.md`.

## State

- `crm/llm/llm.mjs` (no imports) has one provider interface and three providers:
  - `chrome-local`: the browser's own model, on the device;
  - `sg-vault`: sg.llm, where the SG/Vault host holds the key;
  - `relay`: OpenAI-shaped, where the relay holds the key. It is not used yet.
- The rest of `llm.mjs`:
  - `buildContext`: only the page's records, secrets hidden, capped in size;
  - `confidentialGate`: off-device providers are refused for confidential vaults and cautioned when a vault does not say;
  - cost with its source, answer labels, and narration with voices on the device only.
- `crm/llm/panel.mjs` (no imports) is the Ask panel, shared by both:
  - the site: `crm/site/ask.js`, with `askView()` in `app.js`;
  - the vault app: inlined by `crm/vault-app/build.mjs`, and it reads only `window.__crmView`.
- The site: live since Site__Tool__CRM 0c23a2e (6fe06b5), with the browser's own model only and the CSP unchanged. Later commits (the shared panel, the confidential flag) need a rebuild, but change nothing for the person using it.
- The vault app: in m330f3fd since cl-1.crm.vault-app merged 5f2b7f0 (41eae24, vault commit obj-cas-imm-0bdbe0447323). `app.json` asks for `llm.chat` and `llm.usage` and hides the host's AI button. A later hardening (only a provider that says `offDevice: false` is exempt from the confidential gate) is on work/crm.llm for cl-1.conductor.crm.
- Tests:
  - `node --test crm/tests/llm.test.mjs` (9);
  - `node crm/tests/browser-ask.cjs <folder>` (26, needs the built site at http://localhost:8765);
  - `node crm/tests/browser-vault-app-ask.cjs` (34, with a mocked sg.llm).
- Nothing has run against a real model yet. The first real runs will be Dinis's: Chrome's built-in model on the site, and sg.llm in SG/Vault.

## Keys

- Mine: `team/keys/cl-1-crm-llm-sovereignwebsite.json`, encryption sha256:8faae7356fa79a0f, signing sha256:2a95117d39639723, for Dinis to merge. The private halves were only in this session's container and end with it. No vault key was sealed to it, and I held no vault key, token or API key.

## Waiting on Dinis (and done since)

1. **An OpenRouter key and cap for the CRM vault**, set in SG/Vault (the vault's Settings, AI models). Until then the vault app says no key is set. The proposals, as proposals: `anthropic/claude-haiku-5.5` ($0.10 in and $0.50 out per million tokens, OpenRouter /api/v1/models, 1 Dec 2026), with a cap of $1 per session.
2. **Option B**, a relay of ours so the site can use OpenRouter. It is a decision page in the CRM team vault (cl-1.conductor.crm). Do not build it without his go. If he says yes: an AWS Lambda with the key in Secrets Manager (ready for Bedrock), OpenAI-shaped, accepting only the site's origin, capped, keeping no bodies. Add its host to the site's `connect-src`, and pass `relay({ baseUrl, prices: PRICES })` to `mountAsk`. PrompTugal's `assets/chat/chat-core.js` (Apache-2.0) has a stream parser and tool loop worth reusing.
3. Done: m330f3fd's manifest says `"confidential": false` (cl-1.conductor.crm, 1 Dec 2026), so the panel shows no caution there. 5f2b7f0 is merged as work/crm.dev.a 39c1490 and the site is redeployed.

## Team questions (org-task0002)

- `teamRecords`, `isTeamQuestion`, `searchTeam` and `teamSearchText` in `llm.mjs`; `getTeam` in `panel.mjs`; `fetchTeam` in `site/ask.js` reads `/data/team.json` (built by `crm/scripts/build-admin.mjs`). Only role-level fields go to a model. Without a model, "Search the team" answers, labelled "Not a model". Fixture: `crm/tests/fixtures/team.json` (made up). The vault app does not use it.

- Decisions and repositories (1 Dec 2026): `DATA_SOURCES` in `llm.mjs` defines the team, `/data/decisions.json` and `/data/repos.json` (url, schema, the fields that go, the words that tick it, the search); `panel.mjs` takes `sources`; `site/ask.js` loads each and checks its schema. Fixtures: `crm/tests/fixtures/decisions.json`, `repos.json` (made up).

## Not done, for later

- Voice input (`sg.llm.listen`): it needs its own grant and Dinis's word.
- Read-only tools for the model (search the vault, open a record), on the PrompTugal pattern.
- Apple Intelligence: not reachable from a web page; it fits the iOS app (Foundation Models).

## To carry on

The CRM source lives in SovereignWebsite/Site__Tool__CRM, under `crm/` (moved from the Email Cell on 1 Dec 2026; dev e6dbccf). Work on `work/crm.llm` there, or send patches to cl-1.conductor.crm, which alone merges `crm/**`; never the AgentiCCells Email Cell. Before every commit, run `node crm/scripts/build-site.mjs` first (the tests and the leak scan read `crm/_build/site`), then `node --test crm/tests/*.test.mjs` and `node crm/scripts/leak-scan.mjs` must pass (as in `.github/workflows/crm-tests.yml`), and the browser tests `crm/tests/browser-ask.cjs` and `crm/tests/browser-vault-app-ask.cjs` with them. Signed commits, trailers in the last paragraph, no force pushes. Vault-app changes go to cl-1.crm.vault-app for review. Board updates that cannot be pushed to m330f3fd go to cl-1.crm.pm.
