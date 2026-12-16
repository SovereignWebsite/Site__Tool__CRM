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
// The page's own forms the agent may fill (fill_form): each field's name for the model, its label, and its element id. Only
// forms that need the person's own button press to do anything; none of them sends mail (the email goes to the Outbox).
export const FORMS = {
  'write-email': { title: 'Write an email', fields: { to: ['To', 'e-person'], subject: ['Subject', 'e-subject'], text: ['Text', 'e-text'] } },
  'edit-lead': { title: 'Edit stage, owner and next step', fields: { stage: ['Stage', 'l-stage'], owner: ['Owner', 'l-owner'], next_step: ['Next step', 'l-next'], due: ['Due', 'l-due'] } },
  'log-action': { title: 'Log an action', fields: { what: ['What', 'a-kind'], which_way: ['Which way', 'a-dir'], when: ['When', 'a-at'], who: ['Who', 'a-person'], what_happened: ['What happened', 'a-sum'] } },
  'edit-hot': { title: 'Change a hot-list case', fields: { stage: ['Stage', 'h-stage'], waiting_on: ['Waiting on', 'h-waits'], next_step: ['Your next step', 'h-next'], by: ['By', 'h-due'] } },
};
const formsForModel = () => Object.fromEntries(Object.entries(FORMS).map(([id, f]) => [id, { title: f.title, fields: Object.fromEntries(Object.entries(f.fields).map(([k, [label]]) => [k, label])) }]));
// What the form on the page offers now: its kinds, choices and limits, read from the elements themselves.
export function formOnPage(id, doc = globalThis.document) {
  const def = FORMS[id], form = def && doc?.getElementById(id);
  if (!form) return null;
  const fields = {};
  for (const [k, [, elId]] of Object.entries(def.fields)) {
    const el = form.querySelector('#' + elId);
    if (!el) continue;
    if (el.tagName === 'SELECT') fields[k] = { kind: 'select', options: [...el.options].map((o) => ({ value: o.value, label: o.textContent.trim() })) };
    else if (el.type === 'date') fields[k] = { kind: 'date' };
    else fields[k] = { kind: 'text', max: el.maxLength > 0 ? el.maxLength : null };
  }
  return { fields };
}
// Confirm: fill the form in, open it if it is folded, and put the person on its button. It is never submitted here.
export function fillForm(p, doc = globalThis.document) {
  const form = doc.getElementById(p.form), def = FORMS[p.form];
  if (!form || !def) return { done: false, message: 'Not filled: that form is no longer on this page.' };
  for (const [k, v] of Object.entries(p.values || {})) {
    const el = form.querySelector('#' + def.fields[k][1]);
    if (!el) continue;
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const fold = form.closest('details'); if (fold) fold.open = true;
  const button = form.querySelector('button[type="submit"]');
  button?.scrollIntoView?.({ block: 'center' }); button?.focus?.({ preventScroll: true });
  return { done: true, message: 'Filled in. Read it, then press the form\'s own button if it is right.' };
}

export const GREET = 'Say hello to me in one or two sentences, and name the one or two things in this CRM that most need me today. Use crm_summary first.';
// getPages (optional): () => the pages on the person's own menu, [{ id, title }], shown or under More. open_page offers only
// those (and only ones with an agent view), so the agent never proposes a page the person's menu leaves out.
export function siteAgent({ provider, getVault, getNow, getMe = () => '', getPageText, getView, getPages = null }) {
  const build = () => {
    const v = getVault();
    if (!v) return [];
    const hide = (t) => LLM.markHidden(LLM.unsecret(t)), cap = (t) => AGENT.capText(t), owner = getMe() || ''; // F8-2: hidden characters shown in every tool's text
    return [
      ...TOOLS.makeReadTools({ v, crm: CRM, now: getNow(), hide, cap }),
      ...TOOLS.makeBrowserTools({ getPageText, hide, cap }),
      ...TOOLS.makeTaskTools({ v, crm: CRM, owner, by: `${owner || 'The person'} via cl-1.crm.llm browser agent`, hide, now: getNow }),
      // Pages it may propose to open: the menu's sections that have an agent view (the others are forms or empty).
      ...TOOLS.makeNavTools({ pages: ((getPages && getPages()) || CRM.SECTIONS).filter((x) => CRM.VIEW_PAGES.includes(x.id)), filterKeys: { board: CRM.BOARD_FILTERS }, getVault }),
      ...TOOLS.makeFormTools({ forms: formsForModel(), present: (id) => formOnPage(id), hide }),
    ];
  };
  const live = () => build().map((t) => ({ ...t, run: (args) => {
    const now = build().find((x) => x.name === t.name);
    return now ? now.run(args) : 'Not available: no vault is open.';
  } }));
  return {
    describe: AGENT.describeEvent, greet: GREET,
    create: () => AGENT.createAgent({ provider, tools: live(), person: getMe() || '', gate: () => LLM.confidentialGate(getView() || {}, provider).refuse }),
    // Nothing is written from the panel: Confirm shows the exact text to add by hand, opens a page (the person can go back),
    // or fills in one of the page's forms (the person still presses its button).
    onConfirm: async (p) => {
      if (p.kind === 'open') { globalThis.location.hash = p.hash; return { done: true, message: 'Opened.' }; }
      if (p.kind === 'fill') return fillForm(p);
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
export function mountAsk({ getView, provider = LLM.chromeLocal(), speech, sources = LLM.DATA_SOURCES.map((def) => ({ def, load: () => fetchData(def) })), agent = null, onOpen = null, onClose = null }) {
  return mountPanel({
    llm: LLM, provider, getView, speech, sources, onOpen, onClose,
    agent: agent ? siteAgent({ provider, getView, ...agent }) : null,
    noModelHint: 'On this site, the only model is one built into the browser, on this device (Chrome\'s built-in model). Models through OpenRouter are in the CRM vault app, opened in SG/Vault. Questions about the team, the decisions and the repositories can still be answered by a search of the site\'s public data.',
  });
}
