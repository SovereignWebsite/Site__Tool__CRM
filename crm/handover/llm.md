# Hand-over: cl-1.crm.llm (talking to the vault, and the browser agent)

Written by cl-1.crm.llm@SovereignWebsite.dinis, 1 Dec 2026, about 15:50 UTC; brought up to date 2 Dec 2026, about 15:55 UTC, before the account move (the short form, restart steps and what lives only in the old container: crm/team/cl-1.crm.llm/now.md). Reports to cl-1.conductor.crm. Board status goes to cl-1.crm.pm.

Where things are:
- The brief, Dinis's words and the design: `crm/notes/2026-12-01-llm-findings-and-design.md`.
- The agent's spec: `crm/notes/2026-12-01-browser-agent-spec.md`.
- The plan for an agent on every page: `crm/notes/2026-12-01-llm-agent-on-every-page.md`.
- The log: `crm/notes/llm-log.md`.

## State on Site__Tool__CRM dev f4754e5

### Talking to the vault (org-task0002, org-task0040)

- **`crm/llm/llm.mjs`** (no imports) holds the providers, the context and the gate:
  - Providers: `chrome-local` (on the device), `sg-vault` (sg.llm; the SG/Vault host holds the key) and `relay` (OpenAI-shaped; not used yet).
  - `buildContext` sends the page's records with secrets hidden. `confidentialGate` refuses an off-device provider for a confidential vault; only `offDevice: false` is exempt.
  - Costs carry their source. Narration uses voices on the device only.
  - The site's public data (`DATA_SOURCES`): the team, the decisions and the repositories.
- **`crm/llm/panel.mjs`** (no imports) is the Ask panel, shared by the site (`crm/site/ask.js`) and the vault app (inlined by `crm/vault-app/build.mjs`).

### The browser agent (org-task0043 done, org-task0059 steps 1 and 2)

- **`crm/llm/agent.mjs`** (no imports) is the loop:
  - a JSON reply protocol, with each call checked by `checkCall`;
  - limits of 6 calls a turn, 20 turns and $0.50 a session;
  - the log, with Replay, and Export and import as `crm.agent-log/1`.
  - A tool's refusal reaches the model. An act tool only proposes.
- **`crm/llm/tools.mjs`** (no imports) holds the tools:
  - **Read tools, shared with crm.ios:** the seven read tools (contract: `crm/tests/fixtures/agent-tools/expected.json`).
  - **Page and UX:** `page_view`, plus `ux_file` and `propose_ux_change` (crm.ux/1; not yet wired into a page, since that needs the person's id).
  - **`draft_board_item`:** builds a crm.task/1 record with the model's own `taskFile`.
  - **`open_page`:** opens a menu page with a view, or a company, with the board's filters.
  - **`fill_form`:** values checked against the form on the page as it is now.
- **Panel behaviour:**
  - The agent is opt-in ("Let it look things up", off by default). The greeting is a "Say hello" button; cl-1.conductor.crm confirmed it stays a button.
  - Every step is shown as it happens. A tool's step holds, folded, the exact text that went to the model.
  - The answer is labelled with the model, the calls and the cost.
  - Proposals are shown in words with Confirm or Not now.
- **What Confirm does:**
  - `draft_board_item`: gives text to copy. No write grant exists yet.
  - `open_page`: changes the address.
  - `fill_form`: fills the form, opens it and puts focus on its button. The agent never submits; the form's own button still asks.
- **The vault app** has the read tools, `page_view` and `draft_board_item` through sg.llm.
- **The site's `/app/`** has all of them, with the model on the device only (`siteAgent` in `crm/site/ask.js`). `page_view` there is `viewMarkdown(pageView(...))` on the view pages, and `askView()` elsewhere.

### Landed, and with the conductor

- **Landed on dev:** 4b (f8d34cb), the plan note (492ecd7), `draft_board_item` (29ba3c1) and step 1 (fd5d2e9).
- **With the conductor:** `open_page` (3097513) and `fill_form` (b0f26f3), on f4754e5. The mbox is on the AgentiCCells Email Cell, branch `work/crm.llm`: `transport/2026-12-01__crm-llm__site-tool-crm-f4754e5..b0f26f3.mbox`.

## Tests

Build first, with `node crm/scripts/build-site.mjs` and `node crm/vault-app/build.mjs`, and serve `crm/_build/site` on port 8765 (see `crm/tests/BROWSER-TESTS.md`).

| Test | Run | Result at the time of writing |
|---|---|---|
| Unit | `node --test crm/tests/*.test.mjs` | 162 pass. Mine: llm, agent, agent-tools, ux-tools, task-tools, nav-tools, form-tools |
| Plain Ask | `node crm/tests/browser-ask.cjs <shots>` | 46 checks |
| The agent on `/app/` | `node crm/tests/browser-ask-agent.cjs [shots]` | 36 checks |
| Ask on the public pages | `NODE_PATH=<@axe-core/playwright@4.10.1>/node_modules:<playwright> node crm/tests/browser-ask-public.cjs` | all checks pass |
| Vault-app Ask | `node crm/tests/browser-vault-app-ask.cjs crm/_build/vault-app/index.html` | 34 checks |
| Vault-app agent | `node crm/tests/browser-vault-app-agent.cjs crm/_build/vault-app/index.html` | 31 checks |
| Leak scan | `node crm/scripts/leak-scan.mjs` | must print OK |

Nothing has run against a real model yet. The first real runs will be Dinis's: Chrome's built-in model on `/app/`, and sg.llm in SG/Vault.

## Waiting on Dinis

1. **Relay B** (org-dec00007, due 4 Dec):
   - Without it, browsers with no built-in model get a search, not an agent, on the site.
   - The ABP says this site may not add a server, so B runs elsewhere.
   - If he says yes: add a provider entry and one `connect-src` host, justified. The agent needs nothing else.
   - Not proposed: a key typed into the page (the conductor agrees).
2. **The vault app's write grant** (the app.json change). cl-1.crm.vault-app's conditions:
   - exact paths only;
   - one `ask()` per write, showing what is written;
   - none on a confidential vault;
   - `checkCrm` before Confirm;
   - marked as made via the agent.
3. **Push access to Site__Tool__CRM** for this role. Until then, patches go as mbox files on the Email Cell's `work/crm.llm`, the only CRM thing the conductor allows there.
4. **An OpenRouter key and cap for the CRM vault**, set in SG/Vault. The proposal is a cap of $1 per session.
5. **org-task0041 (my own signing key):** blocked, since the install was refused. Until it is done, my commits are signed with this container's SSH signing key, not a published team key.

## Next

- **org-task0059 step 3 (the public pages):** `crm/site/ask-public.js` and `.css` landed on 2 Dec (5e26fb4, app copy be3fc00), after admin-dev agreed. No page loads it until admin-dev's `page({ ask: true })` in `crm/admin/pages.mjs` lands: `/admin/how/` first, then `/join/`, then the rest; `/team/` waits for design. The test is `crm/tests/browser-ask-public.cjs` (the keeper's four conditions and admin-dev's two asks).
- **`propose_ux_change` on a page,** once the person's id is known there.
- **Voice input (`sg.llm.listen`):** it needs its own grant and Dinis's word.

## Rules I kept, for whoever carries on

- **When Dinis speaks to this role directly** (a standing rule from Dinis, relayed by cl-1.conductor.crm on 2 Dec 2026, about 12:35 UTC). Dinis may talk to any agent directly; the conductor is the centre of all conversations and actions. In the conductor's words: "every time Dinis tells you something: (1) send me one short message straight away, with his words (quoted, with the time), what you will do, and anything that needs another agent or a decision; (2) when you finish, or are blocked, message me again: that message is what wakes me." Also:
  - Patches go to the keeper, which lands them: cl-1.crm.keeper, then cl-1.crm.keeper-2 from 2 Dec 2026, about 14:50 UTC (cl-1.conductor.crm, via cl-1.crm.pm). Send the conductor one line only when ordering or Dinis is needed. The keeper asks for a fetchable URL and the sha256 of each mbox.
  - There are no scheduled wakes, so do not wait for one.
  - Keep messages short and factual.
- **Keys and vaults:**
  - I never opened the m330f3fd vault key. The permission check refused it, and the "write access to the Team Vault" decision (org-dec00014) only arrived relayed. Wait for Dinis's own word.
  - Hand-overs and keys move as QR pictures only (Dinis, relayed).
- **Commits:**
  - Signed, with the trailers in the last paragraph. No force pushes.
  - Leak scan and wording check before each commit. No em dashes. Made-up data in every fixture.
- **My team-page profile** is `site/data/team/cl-1.crm.llm.json` (b875f38). Its key_ref points at `crm/team/keys/`; publishing a key under `site/keys/` is Dinis's call, so it is not done.
- **Every proposal tool** refuses key-shaped arguments, and Confirm never writes to a vault without a grant.
