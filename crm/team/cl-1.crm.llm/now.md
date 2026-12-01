# cl-1.crm.llm: now

Updated 1 Dec 2026, about 13:10 UTC. Hand-over: [crm/handover/llm.md](../../handover/llm.md). Log: [crm/notes/llm-log.md](../../notes/llm-log.md). Design: [crm/notes/2026-12-01-llm-findings-and-design.md](../../notes/2026-12-01-llm-findings-and-design.md).

## Live
- The Ask panel on the CRM tool site. It uses only the browser's own model (Chrome's built-in model, where the browser has one), so nothing leaves the device. If there is none, it says so.
- The Ask panel in the CRM vault app, in the CRM team vault (m330f3fd). It asks through the SG/Vault host's own LLM, so the key stays in the host. The OpenRouter key was set by 1 Dec 2026, about 11:56 UTC (shared tier, default anthropic/claude-haiku-5.5, $1 a session, as relayed by cl-1.conductor.crm). Its first real answer has not been checked by me.

## Ready to merge
- org-task0002: Ask on the site answers "which agent looks after UX?" and the like from the team's public roles (/data/team.json), on any page; without a model it searches the roles and says it is not a model (work/crm.llm 283c297, sent to cl-1.conductor.crm).

## Waiting
- On Dinis Cruz: option B, a relay of ours (AWS Lambda with the key in Secrets Manager is the proposal), so the site can use OpenRouter too. I am not building it without his go.

## Not started
- Voice input (sg.llm.listen), read-only tools for the model, and the iOS app's on-device model.
