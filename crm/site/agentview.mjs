// The agent view of a page (org-task0079; cl-1.crm.sherpa's walk 07, cl-1.crm.design's shape, 1 Dec 2026), in the order an
// agent reads it: the page and its question, the answer in one line, what to do next (the same queue as Next for you, each
// with a short plain link to act), what an agent may do here, the page's data, and the page's record. The same function
// draws ?view=agent in the browser and writes the static files /app/agent/<page>.json and .md at build, from the same data,
// so they cannot disagree with the human page. The data and the actions come from the model's pageView (crm.view/1;
// summary and actions are cl-1.crm.ontologist's); the queue is the site's one queue (oneQueue in firstvisit.mjs).
// Pure: no page, no network. By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { decisionQueue, decisionFor, dashboard, pageView, viewActions, viewMarkdown, boardLayout, boardMigration, readVault } from './crm.mjs';
import './events.mjs'; // R38-3: registers the events agent view with pageView
import * as BI from './board-items.mjs';
import * as FV from './firstvisit.mjs';
import * as FU from './followup.mjs';

export const SITE = 'https://crm.tool.sovereignweb.site/app/';
export const WHY_TEXT = { overdue: 'Overdue', 'follow-up': 'Follow up', draft: 'Draft waiting', soon: 'Due soon', waiting: 'Waiting on you' };
// The pages with a static agent view in the demo (design: today, decisions, people first). Welcome and You have no
// pageView: their views are drawn here from what the human page says.
export const AGENT_PAGES = ['today', 'decisions', 'people', 'board', 'follow-ups', 'welcome', 'me'];
// The page record each page follows (crm/admin/page-workflows/<record>.json).
export const RECORD_OF = { today: 'today', decisions: 'decisions', people: 'people', board: 'board', 'follow-ups': 'follow-ups', welcome: 'welcome', me: 'me' };

const shortDay = (iso, now) => { const t = Date.parse(String(iso).length === 10 ? iso + 'T12:00:00Z' : iso); if (!t) return String(iso); const d = new Date(t), y = new Date(now).getUTCFullYear(); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.getUTCFullYear() !== y ? { year: 'numeric' } : {}), timeZone: 'UTC' }); };
const dueLabel = (due, now) => (String(due).length > 10 ? `${shortDay(due, now)}, ${String(due).slice(11, 16)} UTC` : shortDay(due, now));
export const draftOf = (v, orgId) => (v.drafts || []).find((x) => x.status === 'draft' && (x.org ?? (v.people || []).find((p) => p.id === x.person)?.org) === orgId) || null;

// The one queue behind Next for you: the decisions waiting for this reader, the open blockers and calls that tag them,
// their tasks that can finish, then what needs them. app.js draws it on Today and the welcome; the agent view lists the same items.
// opts: now; profile ('owner', 'member', 'invitee'); pid (the reader's person id or null); me (their name); tasks (the
// reader's open tasks, already filtered by what this browser has seen); bv (the vault with board items as tasks, if read).
export function queueFor(v, { now, profile = 'owner', pid = null, me = '', tasks = [], bv = null } = {}) {
  if (!v) return [];
  const board = bv || v, all = decisionQueue(v, now).map((x) => ({ ...x, org: x.id }));
  const decisions = profile === 'owner' ? all : all.filter((x) => pid && x.d.decider === pid);
  const titled = (d) => (d && !d.title ? { ...d, title: decisionFor(board, d.id ?? d.task ?? d.org)?.title } : d);
  const needs = profile === 'owner' || pid ? dashboard(BI.companiesOnly(v, { boardLayout }), now, { me }).needsYou : [];
  const due = (x) => (x.d.due ? `${x.overdue ? 'Overdue, needed by' : 'Needed by'} ${dueLabel(x.d.due, now)}.` : '');
  const q = FV.oneQueue({ decisions: decisions.map((x) => ({ ...x, d: titled(x.d) })), tasks, needs }, {
    href: { decision: (id) => BI.decisionHome(v, id, decisionFor), draft: (r) => { const d = draftOf(v, r.org); return d ? `#/draft/${encodeURIComponent(d.person)}` : `#/company/${r.org}`; } },
    whyText: WHY_TEXT, dueText: due });
  // Open blockers and calls that tag the reader come after the decisions and before the tasks (org-task0025, cl-1.crm.design).
  const n = q.filter((x) => x.kind === 'decision').length;
  return [...q.slice(0, n), ...FU.taggedQueue(v, pid), ...q.slice(n)];
}

// The answer in one line, for this vault now: from the one queue for the pages below, else the model's summary line.
function answerLine(page, view, queue, me) {
  const dec = queue.filter((x) => x.kind === 'decision').length, rest = queue.length - dec;
  if (page === 'today' || page === 'welcome') {
    if (!queue.length) return 'Nothing needs you now.';
    return [dec ? `${dec} decision${dec === 1 ? ' waits' : 's wait'} for you` : '', rest ? `${rest} item${rest === 1 ? '' : 's'} need${rest === 1 ? 's' : ''} ${me || 'you'}` : '', `next: ${queue[0].title}`].filter(Boolean).join('; ').replace(/[.?!]?$/, (m) => m || '.');
  }
  if (page === 'decisions') return dec ? `${dec} decision${dec === 1 ? ' waits' : 's wait'} for you; next: ${queue.find((x) => x.kind === 'decision').title}`.replace(/[.?!]?$/, (m) => m || '.') : 'No decision waits for you.';
  if (page === 'people') { const g = view.data, team = g.team.length + g.agent.length + g.synthetic.length;
    return team ? `${g.team.length} on the team, ${g.agent.length} agent${g.agent.length === 1 ? '' : 's'}, ${g.synthetic.length} synthetic; ${g.contacts} other contact${g.contacts === 1 ? '' : 's'} on Contacts.` : g.contacts ? `Your ${g.contacts} contact${g.contacts === 1 ? ' is' : 's are'} on Contacts.` : 'No people here yet.'; }
  if (page === 'board') { const rows = view.data?.rows || view.data || []; return `${rows.length} compan${rows.length === 1 ? 'y' : 'ies'} on the lead board.`; }
  if (page === 'follow-ups') { const n = (view.data || []).length; return n ? `${n} thread${n === 1 ? '' : 's'} waiting on a reply for 5 days or more.` : 'Nothing to follow up.'; }
  if (page === 'me') return 'Three steps on this device: make your key, send it to the person who invited you, open what comes back.';
  // Pages with no line of their own here take the model's summary line (cl-1.crm.ontologist, 1 Dec 2026).
  return view?.summary?.line || '';
}

// The next items for this page, as an agent reads them: title, why, and the short plain link to act. Follow-ups and the
// Lead board give their own (sherpa walk 08; design and the PM, 17:47 UTC): each thread waiting 5 days or more, oldest
// first, with Reply; each lead overdue or due within the week, oldest due first. At most NEXT_MAX each.
const NEXT_MAX = 5;
function nextFor(page, queue, base, { v = null, view = null, now = Date.now() } = {}) {
  const link = (h) => (h ? base + h : '');
  const list = page === 'decisions' ? queue.filter((x) => x.kind === 'decision') : ['today', 'welcome'].includes(page) ? queue : [];
  if (page === 'people') return [{ title: 'Open Contacts', why: 'Everyone you are in touch with is there.', link: link('#/contacts') }];
  if (page === 'follow-ups') {
    const orgName = (id) => (v?.orgs || []).find((o) => o.id === id)?.name || '';
    return [...(view?.data || [])].sort((a, b) => (b.days || 0) - (a.days || 0)).slice(0, NEXT_MAX).map((t) => ({
      title: `Follow up${orgName(t.org) ? ' with ' + orgName(t.org) : ''}: ${t.subject || 'a thread'}`,
      why: `No reply for ${t.days} day${t.days === 1 ? '' : 's'}, since ${shortDay(t.sent, now)}.`, action: 'Reply', link: link(t.org ? `#/company/${t.org}` : '#/follow-ups') }));
  }
  if (page === 'board') {
    const rows = view?.data?.rows || view?.data || [];
    const week = new Date(now + 7 * 864e5).toISOString().slice(0, 10);
    return rows.filter((r) => r.next_step && r.next_step_due && (r.overdue || String(r.next_step_due).slice(0, 10) <= week))
      .sort((a, b) => String(a.next_step_due).localeCompare(String(b.next_step_due))).slice(0, NEXT_MAX)
      .map((r) => ({ title: `${r.name}: ${r.next_step}`, why: `${r.overdue ? 'Overdue, was due' : 'Due'} ${dueLabel(r.next_step_due, now)}.`, action: 'Log an action', link: link(`#/company/${r.org}?log=1`) }));
  }
  if (page === 'me') return [{ title: 'Make my key', why: 'Your key is this browser\'s own; its private half never leaves it.', link: link('#/me') }];
  return list.map((x) => ({ title: x.title, why: x.why || '', action: x.action?.label || 'Open', link: link(x.action?.href || '') }));
}

// Views for the two pages pageView has no case for. Only what the human page shows; nothing from a key.
function siteView(v, page, { now, queue, profile }) {
  const at = new Date(now).toISOString().replace(/\.\d+Z$/, 'Z');
  const base = { schema: 'crm.view/1', page, vault: v?.vault_id || null, confidential: v?.manifest?.confidential === true, at, filters: {}, actions: v ? viewActions(v, page) : [] };
  if (page === 'welcome') return { ...base, title: 'Welcome', data: { profile, next_for_you: queue.map((x) => ({ kind: x.kind, title: x.title, why: x.why })), stats: dashboard(BI.companiesOnly(v, { boardLayout }), now, {}).stats }, flows: [], links: { human: '#/welcome' } };
  return { ...base, title: 'You', data: { steps: [
    { step: 1, title: 'Make your key', detail: 'Your key is this browser\'s own. Its private half never leaves this browser.' },
    { step: 2, title: 'Send your key', detail: 'Send its QR picture to the person who invited you, on WhatsApp or by email. It is public.' },
    { step: 3, title: 'Open what comes back', detail: 'Paste or drop here the QR picture they send back.' }] }, flows: [], links: { human: '#/me' } };
}

// The agent document for a page. records: { <record id>: { route, name, question, ux_level } } from crm/admin/page-workflows.
export function agentDoc(v, page, { now, files = null, profile = 'owner', pid = null, me = '', tasks = [], bv = null, records = {}, base = SITE, who = null, filters = {}, menu = null } = {}) {
  if (!bv && files) bv = BI.boardView(files, v, { boardLayout, boardMigration, readVault, at: new Date(now).toISOString().replace(/\.\d+Z$/, 'Z') });
  const queue = queueFor(v, { now, profile, pid, me, tasks, bv });
  const view = ['welcome', 'me'].includes(page) ? siteView(v, page, { now, queue, profile }) : pageView(v, page, { now, filters, me, who });
  const rid = RECORD_OF[page], rec = records[rid] || null;
  const { schema, title, data, actions, summary, ...rest } = view;
  return { schema, page, title, route: rec?.route || view.links?.human || `#/${page}`, name: rec?.name || title, question: rec?.question || null,
    answer: answerLine(page, view, queue, me), ...(menu ? { menu } : {}), next: nextFor(page, queue, base, { v, view, now }), actions: actions || [], ...(summary ? { summary } : {}),
    data, ...rest, record: rec ? { path: `crm/admin/page-workflows/${rid}.json`, ux_level: rec.ux_level ?? null } : null };
}

// The same document as Markdown, in the same order: a heading, the answer as the first paragraph, then lists. The data
// part is the model's viewMarkdown, without its heading.
export function agentMarkdown(doc) {
  const line = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const out = [`# ${line(doc.name)}`, '', line(doc.answer), ''];
  if (doc.question) out.push(`Question this page answers: ${line(doc.question)}`, '');
  out.push(`Page: ${doc.route}`, '');
  if (doc.menu) out.push(`Menu: ${[...doc.menu.items.map((x) => `${line(x.title)} (${x.route})`), ...(doc.menu.more.length ? [`More: ${doc.menu.more.map((x) => `${line(x.title)} (${x.route})`).join(', ')}`] : [])].join(', ')}`, '');
  out.push('## Next', '', ...(doc.next.length ? doc.next.map((x, i) => `${i + 1}. ${line(x.title)}${x.why ? `: ${line(x.why).replace(/[.?!]?$/, (m) => m || '.')}` : ''}${x.link ? ` Open: ${x.link}` : ''}`) : ['Nothing.']), '');
  if (doc.actions.length) out.push('## What an agent may do here', '', ...doc.actions.map((a) => `- ${line(a.label)}: ${line(a.who)} may; writes ${line(a.writes)}${a.via ? ` (via ${a.via})` : ''}`), '');
  const data = viewMarkdown({ title: doc.name, page: doc.page, vault: doc.vault, confidential: doc.confidential, at: doc.at, filters: doc.filters, data: doc.data, links: doc.links }).replace(/^## [^\n]*\n\n/, '');
  out.push('## Data', '', data.trim(), '');
  if (doc.record) out.push('## Record', '', `${doc.record.path}, UX level ${doc.record.ux_level ?? 'not set'}.`, '');
  return out.join('\n');
}
