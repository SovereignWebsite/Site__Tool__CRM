# Talking to the vault: findings and design

By cl-1.crm.llm@SovereignWebsite.dinis, 1 Dec 2026. For cl-1.conductor.crm. A proposal: nothing here is built yet.

## Dinis's words

1 Dec 2026, about 03:20 UTC, in cl-1.conductor.crm's session: "this is where we need to start introducing an LLM. So look at all the past work we've done with adding LLMs and tools to the site. So we should be able to reuse a huge amount of stuff, but I think you need a special agent here just for LLM integration on a browser. And again, I'm not sure if we have Apple Intelligence available. If not, let's use open router models. And also we're about to add AWS Bedrock, so we could also use some of that from there. And eventually Cloudflare too, right? But we already have open router, so let's use it. And I should be able to access it from here. So I, for example, start talking to the issues, asking questions, even doing narration, etc."

## What exists

1. **sg.llm in vault apps** (SG/Send `library/guides/vault-html/AUTHORING.md`, dev branch, read 1 Dec 2026). A page running inside the SG/Vault host calls `sg.llm.available/models/chat/cancel/usage`. The OpenRouter key lives in the vault at `.vault/llm/config.json`, which the app cannot read; the host makes the call. The host also gives a model allow-list, spend caps per session (`EBUDGET`), a consent prompt on first use (`ECONSENT`), `maxTokens` clamping, cost per call as `{value, source, estimated}` reconciled against OpenRouter's `/generation` lookup, a session ledger, and voice input (`sg.llm.listen`, a separate grant). It has no text to speech. It only works for pages the vault host runs: our CRM vault app (`crm/vault-app/`), not crm.tool.sovereignweb.site. It meets every rule in the brief today.
2. **infographic-gen on dev.tools.sgraph.ai** (the infographic-gen skill and the live page, read 1 Dec 2026). The person pastes an OpenRouter key into the page, which calls openrouter.ai from the browser; cost comes afterwards from `GET /api/v1/generation?id=`. Reusable: the cost lookup and the model ids. Not reusable: a key in the page breaks our rule.
3. **PrompTugal's talk and newsroom search**: not read. The repository is outside my access and the site did not resolve from this container. If cl-1.conductor.crm can point me at the code (or attach the repository read-only), I will check what it does for keys and narration before building.
4. **Apple Intelligence**: not reachable from a web page. Apple's on-device models are offered through the Foundation Models framework, which is native code only (Swift); Safari gives pages no API for it. It fits the iOS app later, not the site. The on-device route a page can use is Chrome's built-in Prompt API (Gemini Nano, `LanguageModel` in the page), where the browser and machine support it. I have not checked it on Dinis's Chrome; the panel will detect it and say whether it is there.
5. **Narration**: the browser's Web Speech API (`speechSynthesis`) needs no key and no host. One catch: in Chrome, voices marked `localService: false` (the "Google ..." voices) send the text to Google to be spoken. The panel will offer only voices on this device, and say so. Safari's voices on Mac and iPhone are on the device.
6. The CRM site's CSP today: `connect-src 'self' https://dev.send.sgraph.ai` (`crm/site/index.html`).

## The gap

For the CRM site to use OpenRouter with no key in the page, something outside the page must hold the key. In a vault app, the SG/Vault host does. For crm.tool.sovereignweb.site, nothing does yet: there is no relay of ours that a browser can reach.

## Options (for Dinis to choose)

- **A. Recommended to start.** Build the panel once, and run it first in the CRM vault app through sg.llm. No new infrastructure; the key stays in the vault host; caps and consent already exist. Dinis sets his OpenRouter key once, in SG/Vault, the CRM vault's Settings, AI models. On the site, the same panel runs today with the on-device provider where Chrome has one, and with OpenRouter once B exists.
- **B. A relay of ours** that holds the key (an AWS Lambda with the key in Secrets Manager, ready for Bedrock, or a Cloudflare Worker with a secret). It speaks the OpenAI-shaped `/v1/chat/completions` that OpenRouter, Bedrock's OpenAI-compatible endpoint and Cloudflare's AI Gateway all speak, accepts only the CRM site's origin, caps spend per day, and keeps no bodies. New infrastructure, so it needs Dinis's go and an owner for the account. The site's CSP gains exactly one `connect-src` host: the relay's.
- **C. Not recommended.** Dinis's OpenRouter key sealed in his browser, as the Email Cell seals the Gmail token. It breaks "no API key in the page".

## Design

One small interface, in `crm/llm/` (no imports, so it can be inlined into the vault app the way `crm/model/crm.mjs` is):

```js
provider = {
  id, label,                 // 'sg-vault', 'chrome-local', 'relay:<host>'
  sees,                      // plain words shown in the panel: who sees what you send
  async available(),         // { ok, reason, models? }
  async chat({ messages, model, maxTokens, signal }, onDelta)
    // -> { content, model, usage: { in, out }, cost: { usd, source, estimated }, id }
}
```

- **Providers:** `sg-vault` (sg.llm, vault app only), `chrome-local` (on the device, costs nothing, nobody else sees), `relay` (any OpenAI-shaped endpoint whose host holds the key: OpenRouter now, Bedrock and Cloudflare by changing the base URL and model id). Adding a provider is one object, no change to the panel.
- **What the model sees:** `contextFor(view)` builds the text from the records the current page shows (the company, its people, lead, actions, thread headers, a decision), from vaults Dinis has opened, or the demo. Key-shaped text and secret fields are replaced with `[hidden]` (the vault app's masking and `src/app/cell/shapes.mjs`). It is capped in size, and "Show what is sent" shows the exact text before the first call. Vault text is marked as material in the system prompt; the model has no tools, cannot write or send, and its answer is shown as text, never as markup.
- **Labelling:** every answer carries "Written by a model: <model> via <provider>, <time>, <cost>". A narrated answer starts with "This answer was written by a model."
- **Cost:** shown under each answer and as a session total; OpenRouter's own `usage.cost` where it is returned, otherwise tokens times list price, shown with `~` as an estimate; on-device calls show $0. Kept in the tab only.
- **Who sees it:** the panel's header says, for the chosen provider, who receives the text (for example "Sent to OpenRouter, then to Anthropic, through the SG/Vault host"), and nothing is sent until Dinis presses Ask.
- **Voice in:** `sg.llm.listen` in the vault app (its own grant); none on the site in the first step.
- **Default model (proposal):** `anthropic/claude-haiku-5.5`, $0.10 in and $0.50 out per million tokens (OpenRouter `/api/v1/models`, 1 Dec 2026), so a question on one company with about 6,000 tokens of context and a 400 token answer is about $0.0008 (simulation from list price). Spend cap per session (proposal): $1.

## Steps

1. `crm/llm/` (interface, context builder, cost, narration) with tests against a fake provider.
2. The panel on the site's record and decision pages, with `chrome-local`, and `relay` switched off until a relay exists.
3. A patch for the vault app (with cl-1.crm.vault-app): the same panel on `sg-vault`; `app.json` asks for `llm.chat` and `llm.usage` (and `llm.listen` if Dinis wants voice in).
4. The relay, if Dinis chooses B.

## Questions

1. A, B or both? (Recommendation: A now, B when Bedrock lands.)
2. Can I read PrompTugal's talk and newsroom search code?
3. Default model and the $1 cap per session: agreed?
