// The Ask panel on the CRM tool site (the panel itself is crm/llm/panel.mjs, shared with the vault app). On this site the only
// provider is the model built into the browser (Chrome's Prompt API), which runs on this device: nothing leaves the browser
// and no key exists. OpenRouter runs in the CRM vault app, where the SG/Vault host holds the key
// (crm/notes/2026-12-01-llm-findings-and-design.md, option A, cl-1.conductor.crm, 1 Dec 2026).
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import * as LLM from './llm.mjs';
import { mountAsk as mountPanel } from './panel.mjs';

export function mountAsk({ getView, provider = LLM.chromeLocal(), speech }) {
  return mountPanel({
    llm: LLM, provider, getView, speech,
    noModelHint: 'On this site, the only model is one built into the browser, on this device (Chrome\'s built-in model). Models through OpenRouter are in the CRM vault app, opened in SG/Vault.',
  });
}
