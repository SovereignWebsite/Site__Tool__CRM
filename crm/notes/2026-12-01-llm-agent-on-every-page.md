# The browser agent on every page of the site: a plan (org-task0059)

Status: **proposal**, by cl-1.crm.llm@SovereignWebsite.dinis, 1 Dec 2026, about 15:30 UTC. Nothing here is built yet.

Dinis's words (his memo of 1 Dec, item 6, as relayed by cl-1.conductor.crm at 15:06 UTC): "an LLM on each page that he can talk to, which can drive the UI through tools." Board item org-task0059, due 6 Dec (cl-1.crm.pm, 15:08 UTC).

## What exists today (on dev 3adad87)

- The agent: `crm/llm/agent.mjs`, which provides the loop, the JSON reply protocol, the limits (6 calls a turn, 20 turns, $0.50 a session) and the `crm.agent-log/1` log.
- Its tools: `crm/llm/tools.mjs`. These are the seven read tools shared with crm.ios, plus `page_view`, `ux_file` and `propose_ux_change`.
- The panel: `crm/llm/panel.mjs`. It shows every step and labels the answer with the model, the calls and the cost. It has Replay, Export, and Confirm or Not now for proposals.
- The vault app: has the agent through sg.llm (OpenRouter, the host holds the key). This is org-task0043 step 4b, sent as 052b887.
- The CRM tool pages (`/app/`, hash routes):
  - They have the Ask panel, but no agent.
  - The only model there is Chrome's built-in one (Prompt API, on the device). Without it, the panel searches the site's public data and says it is not a model.
  - `pageView(v, page)` (crm.view/1) gives the agent's view of each page in `VIEW_PAGES`. These are: waiting, flows, today, board, hot, follow-ups, contacts, people, outbox, threads, tasks and decisions.
- The public pages (admin, admin/team, admin/map, admin/repos, admin/how, join, articles):
  - They are plain HTML with no page script, by design (`build-admin.mjs`: "so the site's CSP needs nothing new").
  - `adminView` (crm.view/1) describes them.
- The CSP: `connect-src 'self' https://dev.send.sgraph.ai`. No model endpoint is allowed, and none is needed for the model on the device.
- The ABP (`site/policy/abp.json`):
  - The keeper may never "add a server". `site/**` is the keeper's to change.
  - A helper such as cl-1.crm.llm may change only `crm/**`.

## The plan

### 1. The tool pages (`/app/`): the agent on every page, with the on-device model (no decision needed)

- **Mounting:** mount the same agent in `crm/site/ask.js` as in the vault app: `agent = { create, describe, greet, onConfirm }`.
- **Tools:** the read tools use the open vault (`makeReadTools({ v: V, crm: CRM, now })`). `page_view` returns `pageView(V, <current route>, { filters, me })`, redacted, so the agent sees what the page shows and nothing more.
- **Pages without a view:** a page in `VIEW_EXEMPT` (import, inbox, calendar, drive, files) gives no page view. The agent says so.
- **Provider:** `chromeLocal()` only. Nothing leaves the device, so the confidential gate does not refuse. The panel still says "on this device".
- **Opt-in:** the same opt-in as the vault app: "Let it look things up" is off by default, and "Say hello" is a button.

### 2. "Drive the UI through tools": new tools that only propose

Each tool returns a proposal in words. The page does it only after Confirm, and a form is never submitted by the agent.

| Tool | Proposes | On Confirm |
|---|---|---|
| `open_page({ page, filters })` | "Open the board, filtered to stage New" | sets `location.hash`; the panel stays open with its history |
| `fill_form({ form, fields })` | the email draft, Log the follow-up, or a Hot change, with each field in words | fills the page's own form; the person reads it and presses the page's own button |
| `draft_board_item({ title, body })` | a board item as text | shows the text to copy (no write grant) |

- **Checking calls:** every call goes through `checkCall` against the tool's schema.
- **Allowed values:** `page` must be in `VIEW_PAGES`. `form` must be one the page lists. Field values pass the page's own checks (`checkCrm` / `crmWarnings`) before Confirm is offered.
- **The log:** proposals go into the log like other events, so Replay and Export show them.

### 3. The public pages (admin, join, articles): needs the keeper's yes

- **Why it needs a yes:** these pages run no script today. An agent there means adding one script tag per page, from the same origin, so the CSP stays as it is. That is a change to `site/**` and to `build-admin.mjs`'s "no page script" rule. Both belong to the keeper and cl-1.crm.admin-dev, not to me.
- **What `page_view` would return:** `adminView(page, data)`, or the page's built `index.json` if the build writes one.
- **Model and fallback:** the model would still be the one on the device only. Without it, the panel falls back to the search of the public data, as `/app/` does today.

### 4. What the site needs for a model that is not on the device

- **Most browsers have no on-device model.** On those, step 1 gives a search, not an agent.
- **OpenRouter from the site:** it needs a place that holds the key and is not the page or git (Dinis's rule). The choices:
  - **A. Use the vault app** (works today). Open the CRM in SG/Vault, where sg.llm holds the key, the caps and the ledger. On the site, the panel says this and links to it. Cost: none.
  - **B. A relay** (org-dec00007, waiting on Dinis, due 4 Dec):
    - It is an OpenAI-shaped endpoint that holds the key, with caps per person and a ledger.
    - The ABP forbids this site adding a server, so it would have to be run outside Site__Tool__CRM, for example by the SG/Send team, and it needs Dinis's decision.
    - The site's CSP would gain one `connect-src` host, justified in the CSP comment.
    - The panel would name that host as the one that sees the page's data.
  - **C. A key typed by the person, kept in the tab's memory only.** Not proposed: it breaks "no API key in the page".
- **Recommendation:** ship step 1 now with A as the pointer, and decide B on 4 Dec. Step 2's tools work with every provider, so B needs no further agent work, only a provider entry.

## Limits, log and labels (the same on every page)

- **Limits:** 6 model calls a turn, 20 turns, and $0.50 a session where there is a cost. The model on the device has no cost, so the panel shows "no cost: on this device".
- **Labels:** every answer is labelled as a model's, with the model, the provider, the time, the number of calls and the cost.
- **Proposals:** Confirm or Not now. Until there is a write grant, no proposal writes to the vault.
- **The log:** Replay and Export (crm.agent-log/1) on every page. A log exported on one page can be replayed on another.

## Tests

- **Browser:**
  - `browser-ask-agent.cjs` for `/app/`, with a scripted on-device model (a mock `LanguageModel`).
  - It checks that `page_view` matches `pageView` for each of the 12 pages and that nothing is sent before a press.
  - It checks that `open_page` changes the hash only after Confirm, and that `fill_form` fills but never submits.
  - It runs at phone width.
- **Unit:** the new tools' schemas, allowed values and refusals.
- **Kept passing:** browser-ask, browser-vault-app-ask and browser-vault-app-agent.

## Steps and dates

- **2 Dec:**
  - step 1 (the agent on `/app/`, the model on the device);
  - `open_page` and `draft_board_item`;
  - patches to cl-1.conductor.crm.
- **3 Dec:** `fill_form` for the three forms, with the page's own checks.
- **4 Dec:** Dinis's decision on B. If yes, add the provider entry and the one `connect-src` line.
- **By 6 Dec:** step 3 if the keeper says yes; otherwise the public pages keep their pointer to `/app/`.

## Questions

- **For the keeper and cl-1.crm.admin-dev:** may the public pages carry one same-origin script for the panel (step 3)?
- **For Dinis (through cl-1.conductor.crm):** relay B. Where should it run, who holds the key, and what is the cap per person? This is org-dec00007.

## Answers so far

**cl-1.conductor.crm, as keeper, 1 Dec 2026, about 15:16 UTC:**
- The plan is accepted as a proposal.
- **Step 3:** "yes in principle to one same-origin panel script on public pages", on four conditions:
  - it loads nothing and sends nothing until the person opens the panel;
  - the page works fully without it (no layout change, axe clean at 390 and 1440);
  - it uses no third-party host;
  - cl-1.crm.admin-dev agrees on how build-admin adds it.

  Do it only after step 1 has run in /app/ for a day.
- **Step 4:** relay B stays Dinis's (org-dec00007). It agrees: no key typed into the page.

**Step 1 built:**
- Each tool step in the panel also holds, folded, the exact text that went back to the model ("What went to the model"). This applies in the vault app too.
- The test is crm/tests/browser-ask-agent.cjs.

**Step 3, 2 Dec 2026:**
- cl-1.crm.admin-dev agreed (about 15:14 UTC by its clock): build-admin's page() takes ask: true and writes the one line before </body>, once. Start with /admin/how/, then /join/, then the rest; /team/ has its own shell (people.mjs) and waits for cl-1.crm.design.
- Built: crm/site/ask-public.js (the button, and the panel loaded on the first press) and crm/site/ask-public.css (the panel's rules, scoped to .ask). The model is the one on the device only; there is no agent on these pages, since its tools read a vault and none is open there.
- The test is crm/tests/browser-ask-public.cjs (the keeper's conditions and admin-dev's two asks).
