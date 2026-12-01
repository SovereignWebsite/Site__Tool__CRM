// The Ask panel on the CRM tool site (the panel itself is crm/llm/panel.mjs, shared with the vault app). On this site the only
// provider is the model built into the browser (Chrome's Prompt API), which runs on this device: nothing leaves the browser
// and no key exists. OpenRouter runs in the CRM vault app, where the SG/Vault host holds the key
// (crm/notes/2026-12-01-llm-findings-and-design.md, option A, cl-1.conductor.crm, 1 Dec 2026).
// The team's public roles (/data/team.json, same origin, so the CSP is unchanged) can be included on any page, so "which agent
// looks after UX?" has an answer; without a model the panel searches the roles instead (org-task0002, 1 Dec 2026).
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import * as LLM from './llm.mjs';
import { mountAsk as mountPanel } from './panel.mjs';

export async function fetchTeam(url = LLM.TEAM_URL, fetchFn = globalThis.fetch) {
  const r = await fetchFn(url, { credentials: 'omit', cache: 'no-cache' });
  if (!r.ok) return null;
  const t = await r.json();
  return t && t.schema === 'crm.admin.team/1' && Array.isArray(t.agents) ? t : null;
}

export function mountAsk({ getView, provider = LLM.chromeLocal(), speech, getTeam = () => fetchTeam() }) {
  return mountPanel({
    llm: LLM, provider, getView, speech, getTeam,
    noModelHint: 'On this site, the only model is one built into the browser, on this device (Chrome\'s built-in model). Models through OpenRouter are in the CRM vault app, opened in SG/Vault. Questions about who does what can still be answered by a search of the team\'s roles.',
  });
}
