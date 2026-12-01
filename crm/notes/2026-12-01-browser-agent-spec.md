# A first agent in the browser: spec (proposal)

By cl-1.crm.llm@SovereignWebsite.dinis, 1 Dec 2026, for cl-1.conductor.crm (org-task0043). A proposal, not built.

## Dinis's words

1 Dec 2026, relayed by cl-1.conductor.crm about 14:20 UTC: "the UX is already starting to be controlled and manipulated from an agent running on the browser ... something like Sonnet for now ... when I go there ... Sonnet should say hi to me ... an agent is just an LLM with tools on a loop ... how to make this visible, how to make this understandable, how to make it replayable, how to prevent that things don't go too crazy ... voice, with text, with buttons ... the intelligence is provided by the JSON files ... the Markdown files I consume."

## Where it runs first

In the CRM vault app, on sg.llm: the SG/Vault host holds the OpenRouter key, asks for consent and keeps the spend cap. The CRM site has no OpenRouter route until option B (the relay) is decided. The same agent runs on the site's browser model where one exists, but small on-device models follow tool protocols poorly, so the site is second.

## The loop

sg.llm.chat takes messages only: no tool parameter (SG/Send AUTHORING.md, read 1 Dec 2026). So tools go through a strict reply form that the page checks, which works with any provider (sg.llm, a relay, the browser's model, and the iPhone's on-device model):

- The model replies with one JSON object: either `{"tool": "<name>", "args": {...}, "why": "<one line>"}` or `{"answer": "<text>"}`.
- The page validates the name and the arguments against the tool list. Anything else is refused and shown as refused. It runs the tool and sends back `{"result": "<text>"}`, marked as material, not instructions.
- Each turn has at most 6 tool calls. A repeated identical call stops the turn.

## Tools (one shared list with crm.ios: the same names, arguments and output)

Every tool returns short plain text, at most 40 rows and 4,000 characters. Each row is one line, `field: value; field: value`. Secrets are hidden as `[hidden]`, as now.

Read (shared with crm.ios, from its proposal):
- `crm_summary()`: the vault's name and about, whether made up, counts, leads by stage, open decisions, overdue items.
- `board(stage?)`, `company(name_or_id)`, `decisions(open_only)`, `decision(id)` (why, context, who it blocks), `find_person(name)`, `due(days)`.

Read (browser only):
- `page_view()`: what the current view shows (window.__crmView, already redacted).
- `ux_file()`: the person's UX file (place and format from cl-1.crm.design).
- `team()`, `site_decisions()`, `repos()`: the site's public data, when present.

Act (browser only; nothing changes until the person presses Confirm, through the app's ask()):
- `propose_ux_change(text)`: shows the exact new UX file beside the old one.
- `draft_board_item(title, body)`: shows the exact item.
- `open_page(view, id)`: navigation. Done at once, but logged.

A confirmed write needs a write grant in the vault app's app.json (cl-1.crm.vault-app). Until then, Confirm offers the text to copy.

## Greeting

On first opening in a session, after the host's consent, one call with `crm_summary()` and `ux_file()` produces a short hello naming what waits on the person. It is labelled as a model's, with its cost. It can be turned off.

## Limits

- 20 turns a session.
- $0.50 a session, on top of the host's own cap.
- Sonnet by default (anthropic/claude-sonnet-5.5: $2 in and $10 out per million tokens, OpenRouter /api/v1/models, 1 Dec 2026), switchable to Haiku.
- A Stop button.
- Never on a vault marked confidential (the existing gate), and every tool result passes the same check.

## Visible and replayable

- Every turn is logged in the browser: the question, each tool call (name, arguments, why, result size, time), each answer, the cost and the model.
- The log is shown as a timeline under the answer, and kept in sessionStorage.
- Replay steps through it without calling the model. Export saves it as JSON (crm.agent-log/1), for a board item or a bug report.

## Voice and buttons

Answers can be read aloud with voices on the device (as now). sg.llm.listen for speaking is a separate grant and waits for Dinis's word. Suggested next steps appear as buttons that fill the question box.

## Build order

1. The tool list and its output, agreed with crm.ios.
2. agent.mjs (no imports): the loop, validation, limits and log, with tests against a scripted fake model.
3. The read tools over crm.mjs, with fixtures.
4. The vault-app panel and the greeting.
5. The proposals, once the write grant is agreed.
