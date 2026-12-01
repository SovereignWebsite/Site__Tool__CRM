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
import * as AGENT from './agent.mjs';
import * as TOOLS from './tools.mjs';
import * as CRM from './crm.mjs';

// The browser agent on every page of /app/ (org-task0059 step 1; plan crm/notes/2026-12-01-llm-agent-on-every-page.md,
// accepted as a proposal by cl-1.conductor.crm on 1 Dec 2026). The same agent as the vault app's: the seven read tools,
// page_view (what this page shows, as its agent view) and draft_board_item, which only proposes. Off until the person ticks
// it or presses "Say hello". With the model on the device nothing leaves the browser. The tools read whichever vault is
// open when each one runs, so opening another vault needs no new agent.
export const GREET = 'Say hello to me in one or two sentences, and name the one or two things in this CRM that most need me today. Use crm_summary first.';
export function siteAgent({ provider, getVault, getNow, getMe = () => '', getPageText, getView }) {
  const build = () => {
    const v = getVault();
    if (!v) return [];
    const hide = LLM.unsecret, cap = (t) => AGENT.capText(t), owner = getMe() || '';
    return [
      ...TOOLS.makeReadTools({ v, crm: CRM, now: getNow(), hide, cap }),
      ...TOOLS.makeBrowserTools({ getPageText, hide, cap }),
      ...TOOLS.makeTaskTools({ v, crm: CRM, owner, by: `${owner || 'The person'} via cl-1.crm.llm browser agent`, hide, now: getNow }),
      // Pages it may propose to open: the menu's sections that have an agent view (the others are forms or empty).
      ...TOOLS.makeNavTools({ pages: CRM.SECTIONS.filter((x) => CRM.VIEW_PAGES.includes(x.id)), filterKeys: { board: CRM.BOARD_FILTERS }, getVault }),
    ];
  };
  const live = () => build().map((t) => ({ ...t, run: (args) => {
    const now = build().find((x) => x.name === t.name);
    return now ? now.run(args) : 'Not available: no vault is open.';
  } }));
  return {
    describe: AGENT.describeEvent, greet: GREET,
    create: () => AGENT.createAgent({ provider, tools: live(), person: getMe() || '', gate: () => LLM.confidentialGate(getView() || {}, provider).refuse }),
    // Nothing is written from the panel: Confirm shows the exact text to add by hand. Opening a page is the one thing
    // Confirm does here: it changes the address, which the person can go back from.
    onConfirm: async (p) => {
      if (p.kind === 'open') { globalThis.location.hash = p.hash; return { done: true, message: 'Opened.' }; }
      return { copy: `${p.path || ''}\n${JSON.stringify(p.after || p, null, 2)}` };
    },
  };
}

// One public data file, used only if it says it is what we expect.
export async function fetchData(def, fetchFn = globalThis.fetch) {
  const r = await fetchFn(def.url, { credentials: 'omit', cache: 'no-cache' });
  if (!r.ok) return null;
  const j = await r.json();
  return j && j.schema === def.schema && def.count(j) > 0 ? j : null;
}
export const fetchTeam = (url = LLM.TEAM_URL, fetchFn = globalThis.fetch) => fetchData({ ...LLM.dataSource('team'), url }, fetchFn);

// agent: { getVault, getNow, getMe, getPageText } to offer the browser agent (siteAgent above), or null.
export function mountAsk({ getView, provider = LLM.chromeLocal(), speech, sources = LLM.DATA_SOURCES.map((def) => ({ def, load: () => fetchData(def) })), agent = null }) {
  return mountPanel({
    llm: LLM, provider, getView, speech, sources,
    agent: agent ? siteAgent({ provider, getView, ...agent }) : null,
    noModelHint: 'On this site, the only model is one built into the browser, on this device (Chrome\'s built-in model). Models through OpenRouter are in the CRM vault app, opened in SG/Vault. Questions about the team, the decisions and the repositories can still be answered by a search of the site\'s public data.',
  });
}
