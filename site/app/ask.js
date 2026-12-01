// The Ask panel on the CRM tool site (the panel itself is crm/llm/panel.mjs, shared with the vault app). On this site the only
// provider is the model built into the browser (Chrome's Prompt API), which runs on this device: nothing leaves the browser
// and no key exists. OpenRouter runs in the CRM vault app, where the SG/Vault host holds the key
// (crm/notes/2026-12-01-llm-findings-and-design.md, option A, cl-1.conductor.crm, 1 Dec 2026).
// The site's public data (same origin, so the CSP is unchanged) can be included on any page: the team's roles ("which agent
// looks after UX?", org-task0002), the decisions and the repositories ("which decisions are waiting on me?", "who is working on
// what?", cl-1.conductor.crm, 1 Dec 2026). Without a model the panel searches them instead, and says it is not a model.
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import * as LLM from './llm.mjs';
import { mountAsk as mountPanel } from './panel.mjs';

// One public data file, used only if it says it is what we expect.
export async function fetchData(def, fetchFn = globalThis.fetch) {
  const r = await fetchFn(def.url, { credentials: 'omit', cache: 'no-cache' });
  if (!r.ok) return null;
  const j = await r.json();
  return j && j.schema === def.schema && def.count(j) > 0 ? j : null;
}
export const fetchTeam = (url = LLM.TEAM_URL, fetchFn = globalThis.fetch) => fetchData({ ...LLM.dataSource('team'), url }, fetchFn);

export function mountAsk({ getView, provider = LLM.chromeLocal(), speech, sources = LLM.DATA_SOURCES.map((def) => ({ def, load: () => fetchData(def) })) }) {
  return mountPanel({
    llm: LLM, provider, getView, speech, sources,
    noModelHint: 'On this site, the only model is one built into the browser, on this device (Chrome\'s built-in model). Models through OpenRouter are in the CRM vault app, opened in SG/Vault. Questions about the team, the decisions and the repositories can still be answered by a search of the site\'s public data.',
  });
}
