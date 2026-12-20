// The agent's read tools over a CRM vault, shared with crm.ios (agreed 1 Dec 2026): the same names, arguments and text, so the
// browser's agent and the iPhone's give the same answers from the same JSON. The exact wording follows crm.ios's CRMAskToolbox
// (VoiceDebrief__App__iOS 311e063); crm/tests/fixtures/agent-tools/ holds the expected text both sides test against.
// No imports: the caller passes the CRM model (crm/model/crm.mjs) and llm.mjs's unsecret and capText-like cap.
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const sentence = (s) => { const t = String(s ?? '').trim(); return !t ? '' : /[.!?]$/.test(t) ? t : `${t}.`; };

// v: readVault(files). crm: { leadBoard, decisionFor }. now: ms. hide: unsecret. cap: (text) => capped text ("and N more.").
export function makeReadTools({ v, crm, now, hide = (x) => String(x ?? ''), cap = (x) => x }) {
  const out = (t) => cap(hide(t));
  const stages = v.stages || [];
  const stageName = (id) => stages.find((s) => s.id === id)?.name || id;
  const isDone = (id) => { const s = stages.find((x) => x.id === id); return !!(s && (s.done === true || s.id === 'won')); };
  const today = day(now);
  const board = () => crm.leadBoard(v, now);
  const overdue = (r) => !!(r.next_step_due && r.next_step_due < today && !isDone(r.stage));
  const row = (r) => [`${r.name}: ${stageName(r.stage)}`, r.owner ? `owner ${r.owner}` : '', r.next_step ? `next step: ${r.next_step}` : '', r.next_step_due ? `due ${r.next_step_due}${overdue(r) ? ' (overdue)' : ''}` : ''].filter(Boolean).join('; ');
  const orgName = (id) => v.orgs.find((o) => o.id === id)?.name || id;
  const person = (id) => v.people.find((p) => p.id === id);
  const decisions = () => (v.decisions || []).map((d) => ({ ...d, key: d.task ?? d.org }));
  const label = (d, id) => (d.options || []).find((o) => o.id === id)?.label || id;
  const answered = (d) => (d.answer ? `answered ${label(d, d.answer.option)} by ${d.answer.by}` : '');
  const findOrg = (q) => {
    const f = fold(q);
    return v.orgs.find((o) => fold(o.id) === f) || v.orgs.find((o) => fold(o.name) === f) || v.orgs.find((o) => fold(o.name).includes(f)) || null;
  };

  const tools = [
    { name: 'crm_summary', kind: 'read', about: 'what this vault holds: counts, leads by stage, decisions waiting, overdue next steps', args: {},
      run: async () => {
        const m = v.manifest || {}, madeUp = m.synthetic === true, rows = board();
        const head = m.name ? (madeUp ? `${m.name} holds made-up data only.` : `${sentence(m.name)}`) : (madeUp ? 'This CRM vault holds made-up data only.' : 'This is a CRM vault.');
        const byStage = stages.map((s) => [s, rows.filter((r) => r.stage === s.id).length]).filter(([, n]) => n).map(([s, n]) => `${n} ${s.name}`);
        const waiting = decisions().filter((d) => !d.answer).length;
        const late = rows.filter(overdue).length;
        return out([
          head, m.about ? sentence(m.about) : '',
          `${plural(v.orgs.length, 'company', 'companies')} and ${plural(v.people.length, 'person', 'people')}.`,
          byStage.length ? `Leads by stage: ${byStage.join(', ')}.` : '',
          waiting ? `${waiting} ${waiting === 1 ? 'decision waits' : 'decisions wait'} for an answer.` : 'No decision waits for an answer.',
          late ? `${late} ${late === 1 ? 'next step is' : 'next steps are'} overdue.` : '',
          `Today is ${today}.`,
        ].filter(Boolean).join(' '));
      } },
    { name: 'board', kind: 'read', about: 'the lead board, optionally one stage', args: { stage: { type: 'string', about: 'a stage name, or empty for all' } },
      run: async ({ stage = '' } = {}) => {
        let rows = board();
        if (String(stage).trim()) {
          const s = stages.find((x) => fold(x.name) === fold(stage) || fold(x.id) === fold(stage));
          if (!s) return out(`There is no stage called ${stage}. The stages are: ${stages.map((x) => x.name).join(', ')}.`);
          rows = rows.filter((r) => r.stage === s.id);
          if (!rows.length) return out('No company is at that stage.');
        }
        return out(rows.length ? rows.map(row).join('\n') : 'No company is on the board.');
      } },
    { name: 'company', kind: 'read', about: 'one company: its lead, people and decision', args: { name_or_id: { type: 'string', required: true } },
      run: async ({ name_or_id }) => {
        const o = findOrg(name_or_id);
        if (!o) return out(`No company matches ${name_or_id}.`);
        const r = board().find((x) => x.org === o.id);
        const d = decisions().find((x) => x.org === o.id);
        return out([
          `${o.name} (id ${o.id})`, o.kind ? `kind: ${o.kind}` : '', o.domain ? `domain: ${o.domain}` : '', r ? `lead: ${row(r)}` : '',
          ...v.people.filter((p) => p.org === o.id).map((p) => `person: ${p.name}${p.role ? `, ${p.role}` : ''}`),
          d ? `decision: ${d.question} (${d.answer ? answered(d) : 'waiting for an answer'})` : '',
        ].filter(Boolean).join('\n'));
      } },
    { name: 'decisions', kind: 'read', about: 'the decisions, open ones only if asked', args: { open_only: { type: 'boolean' } },
      run: async ({ open_only = false } = {}) => {
        const list = decisions().filter((d) => !open_only || !d.answer);
        if (!list.length) return out(open_only ? 'No decision waits for an answer.' : 'There are no decisions.');
        return out(list.map((d) => `${d.key}: ${d.question} [${(d.options || []).map((o) => o.label).join(' / ')}]${d.recommendation ? ` recommended: ${label(d, d.recommendation)}` : ''}${d.due ? `; due ${d.due}` : ''}${d.answer ? `; ${answered(d)}` : ''}`).join('\n'));
      } },
    { name: 'decision', kind: 'read', about: 'one decision in full: options, why, context, who it blocks', args: { id: { type: 'string', required: true } },
      run: async ({ id }) => {
        const f = fold(id);
        const d = decisions().find((x) => fold(x.key) === f) || decisions().find((x) => fold(x.question).includes(f)) || null;
        if (!d) return out(`No decision matches ${id}.`);
        return out([
          `${d.question}${d.org ? ` (about ${orgName(d.org)})` : ''}`,
          ...(d.options || []).map((o) => `option: ${o.label}${o.then ? `, then ${o.then}` : ''}`),
          d.why ? `why: ${d.why}` : '',
          ...(d.context || []).map((c) => `context: ${c}`),
          (d.blocks || []).length ? `waiting on it: ${d.blocks.map((p) => person(p)?.name || p).join(', ')}` : '',
          d.asked_by ? `asked by ${d.asked_by}` : '',
          d.answer ? `Answered ${label(d, d.answer.option)} by ${d.answer.by}${d.answer.at ? ` on ${String(d.answer.at).slice(0, 10)}` : ''}${d.answer.note ? `: ${d.answer.note}` : ''}.` : 'Not answered yet.',
        ].filter(Boolean).join('\n'));
      } },
    { name: 'find_person', kind: 'read', about: 'people whose name matches', args: { name: { type: 'string', required: true } },
      run: async ({ name }) => {
        const f = fold(name);
        const found = f ? v.people.filter((p) => fold(p.name).includes(f)) : [];
        if (!found.length) return out(`Nobody called ${name}.`);
        return out(found.map((p) => `${p.name}${p.role ? `, ${p.role}` : ''}${p.org ? ` at ${orgName(p.org)}` : ''}${p.met ? `; met at ${p.met}` : ''}`).join('\n'));
      } },
    { name: 'due', kind: 'read', about: 'next steps due within some days, earliest first (overdue ones included)', args: { days: { type: 'number', required: true } },
      run: async ({ days }) => {
        const n = Math.max(0, Math.floor(Number(days) || 0));
        const until = day(now + n * 864e5);
        const rows = board().filter((r) => r.next_step_due && !isDone(r.stage) && r.next_step_due <= until).sort((a, b) => a.next_step_due.localeCompare(b.next_step_due) || a.name.localeCompare(b.name));
        return out(rows.length ? rows.map(row).join('\n') : `Nothing is due in the next ${plural(n, 'day', 'days')}.`);
      } },
  ];
  return tools;
}

// ---------- browser-only tools (org-task0043, step 4): the page the person is on, and their own UX file ----------
// The UX file (cl-1.crm.design, 1 Dec 2026): ux/<person-id>.json in the vault the person works in, schema crm.ux/1. An agent
// may propose design, theme, home, sections, features, density and why; never schema, person, applies_to_keys or profile, nor
// anything in the manifest; sections only from the manifest's. Every proposal is checked against the schema and shown before
// and after in words; nothing is written here (the caller asks the person, through the app's ask()).
export const UX_SCHEMA = 'crm.ux/1';
export const UX_MAY_PROPOSE = ['design', 'theme', 'home', 'sections', 'features', 'density', 'why'];
const UX_ENUMS = { profile: ['invitee', 'member', 'owner', 'power'], design: ['day', 'board', 'thread', 'map', 'ledger'], theme: ['auto', 'paper', 'night', 'contrast', 'ink', 'harbour'], density: ['comfortable', 'compact'] };
const UX_KEYS = ['schema', 'person', 'applies_to_keys', 'profile', 'design', 'theme', 'home', 'sections', 'features', 'density', 'why', 'updated_at', 'updated_by'];

// The crm.ux/1 schema, by hand (no imports). sections, when given, are the manifest's section ids. Returns a list of problems.
export function checkUx(u, { sections = null } = {}) {
  const e = [];
  if (!u || typeof u !== 'object' || Array.isArray(u)) return ['not an object'];
  for (const k of Object.keys(u)) if (!UX_KEYS.includes(k)) e.push(`unknown field ${k}`);
  if (u.schema !== UX_SCHEMA) e.push(`schema must be ${UX_SCHEMA}`);
  if (typeof u.person !== 'string' || !/^person-[a-z0-9-]+$/.test(u.person)) e.push('person must look like person-...');
  if (u.applies_to_keys !== undefined && (!Array.isArray(u.applies_to_keys) || u.applies_to_keys.some((k) => !/^sha256:[0-9a-f]{16,64}$/.test(k)))) e.push('applies_to_keys must be sha256 fingerprints');
  for (const [k, list] of Object.entries(UX_ENUMS)) if (u[k] !== undefined && !list.includes(u[k])) e.push(`${k} must be one of ${list.join(', ')}`);
  if (u.home !== undefined && !(typeof u.home === 'string' && /^[a-z-]+$/.test(u.home))) e.push('home must be a page id');
  if (u.sections !== undefined) {
    if (!Array.isArray(u.sections) || u.sections.some((s) => typeof s !== 'string' || !/^[a-z-]+$/.test(s))) e.push('sections must be page ids');
    else {
      if (new Set(u.sections).size !== u.sections.length) e.push('sections repeat');
      if (u.sections.length > 12) e.push('at most 12 sections');
      if (sections) for (const s of u.sections) if (!sections.includes(s)) e.push(`section ${s} is not in this vault`);
    }
  }
  if (u.features !== undefined && (typeof u.features !== 'object' || Array.isArray(u.features) || Object.values(u.features).some((x) => typeof x !== 'boolean'))) e.push('features must be on or off');
  if (u.why !== undefined && (typeof u.why !== 'string' || u.why.length > 200)) e.push('why must be text of at most 200 characters');
  if (u.updated_by !== undefined && typeof u.updated_by !== 'string') e.push('updated_by must be text');
  return e;
}

const uxValue = (k, v) => (v === undefined ? 'not set' : k === 'sections' ? (v.length ? v.join(', ') : 'none') : String(v));
export function uxWords(u) {
  if (!u) return 'No UX file yet: the CRM shows its usual pages.';
  const on = Object.entries(u.features || {}).filter(([, x]) => x).map(([k]) => k), off = Object.entries(u.features || {}).filter(([, x]) => !x).map(([k]) => k);
  return [
    `UX for ${u.person}${u.profile ? ` (${u.profile})` : ''}.`,
    u.design ? `Design: ${u.design}.` : '', u.theme ? `Theme: ${u.theme}.` : '', u.home ? `Home page: ${u.home}.` : '',
    u.sections ? `Sections: ${uxValue('sections', u.sections)}.` : '', on.length ? `On: ${on.join(', ')}.` : '', off.length ? `Off: ${off.join(', ')}.` : '',
    u.density ? `Density: ${u.density}.` : '', u.why ? `Why: ${u.why}` : '', u.updated_by ? `Last changed by ${u.updated_by}${u.updated_at ? ` on ${String(u.updated_at).slice(0, 10)}` : ''}.` : '',
  ].filter(Boolean).join('\n');
}
// Before and after, in words, one line per change.
export function uxChangeWords(before, after) {
  const lines = [];
  for (const k of ['design', 'theme', 'home', 'sections', 'density']) {
    const a = before?.[k], b = after[k];
    if (JSON.stringify(a) !== JSON.stringify(b)) lines.push(`${k === 'home' ? 'Home page' : k[0].toUpperCase() + k.slice(1)} ${k === 'sections' ? 'change' : 'changes'} from ${uxValue(k, a)} to ${uxValue(k, b)}.`);
  }
  const fa = before?.features || {}, fb = after.features || {};
  const turnedOn = Object.keys(fb).filter((k) => fb[k] && fa[k] !== true), turnedOff = Object.keys(fb).filter((k) => !fb[k] && fa[k] !== false);
  // cl-1.crm.design's words (1 Dec 2026, about 20:21 UTC): "Adds: Ask. Hides: Import." A feature's name reads as words.
  const said = (ks) => ks.map((k) => { const w = k.replace(/_/g, ' '); return w[0].toUpperCase() + w.slice(1); }).join(', ');
  if (turnedOn.length) lines.push(`Adds: ${said(turnedOn)}.`);
  if (turnedOff.length) lines.push(`Hides: ${said(turnedOff)}.`);
  if (!lines.length) return 'No change.';
  if (after.why && after.why !== before?.why) lines.push(`Reason given: ${after.why}`);
  return lines.join('\n');
}

// A proposal from the model's arguments. changes: { design?, theme?, home?, sections? ("a, b"), features? ("ask=on, import=off"),
// density?, why? }. Returns { proposal } or { error }.
export function proposeUx(current, changes, { person, sections = null, by, now = Date.now() } = {}) {
  const base = current || { schema: UX_SCHEMA, person };
  if (!base.person) return { error: 'no person: the UX file needs a person id' };
  const next = { ...base };
  for (const [k, v] of Object.entries(changes || {})) {
    if (v === undefined || v === null || v === '') continue;
    if (!UX_MAY_PROPOSE.includes(k)) return { error: `an agent may not change ${k}` };
    if (k === 'sections') next.sections = String(v).split(',').map((s) => s.trim()).filter(Boolean);
    else if (k === 'features') {
      const f = { ...(base.features || {}) };
      for (const part of String(v).split(',').map((s) => s.trim()).filter(Boolean)) {
        const m = part.match(/^([a-z_][a-z0-9_]*)\s*=\s*(on|off|true|false)$/i);
        if (!m) return { error: `features: write them as name=on or name=off (got "${part}")` };
        f[m[1]] = /^(on|true)$/i.test(m[2]);
      }
      next.features = f;
    } else next[k] = v;
  }
  if (by) next.updated_by = by;
  next.updated_at = new Date(now).toISOString().replace(/\.\d+Z$/, 'Z');
  const problems = checkUx(next, { sections });
  if (problems.length) return { error: `the change does not fit crm.ux/1: ${problems.join('; ')}` };
  const words = uxChangeWords(current, next);
  if (words === 'No change.') return { error: 'that is no change' };
  return { proposal: { kind: 'ux', path: `ux/${base.person}.json`, before: current || null, after: next, words } };
}

// The same proposal, made by the CRM model itself (crm.ux/1 as the model holds it since 9f64664, cl-1.crm.ontologist and
// cl-1.crm.design, 1 Dec 2026, about 18:19 UTC): the model's uxProposal checks it, updated_by is the person who will press
// Confirm and proposed_by names the agent. Preferred whenever the caller passes the model; proposeUx above is the fallback.
// The model wants an agent name here (role@Project.owner), not a description.
export const UX_AGENT_NAME = 'cl-1.crm.llm@SovereignWebsite.dinis';
export function proposeUxModel(v, crm, personId, changes, { proposedBy, now = Date.now() } = {}) {
  if (!personId) return { error: 'no person: the UX file needs a person id' };
  const old = (v.ux || []).find((u) => u?.person === personId) || null;
  const allowed = crm.UX_AGENT_FIELDS || UX_MAY_PROPOSE, change = {};
  for (const [k, val] of Object.entries(changes || {})) {
    if (val === undefined || val === null || val === '') continue;
    if (!allowed.includes(k)) return { error: `an agent may not change ${k}` };
    if (k === 'sections') change.sections = String(val).split(',').map((x) => x.trim()).filter(Boolean);
    else if (k === 'features') {
      const f = { ...(old?.features || {}) };
      for (const part of String(val).split(',').map((x) => x.trim()).filter(Boolean)) {
        const m = part.match(/^([a-z_][a-z0-9_]*)\s*=\s*(on|off|true|false)$/i);
        if (!m) return { error: `features: write them as name=on or name=off (got "${part}")` };
        f[m[1]] = /^(on|true)$/i.test(m[2]);
      }
      change.features = f;
    } else change[k] = val;
  }
  if (!Object.keys(change).length) return { error: 'that is no change' };
  let file;
  try { [file] = crm.uxProposal(v, personId, change, { by: personId, at: new Date(now).toISOString().replace(/\.\d+Z$/, 'Z'), proposed_by: proposedBy || UX_AGENT_NAME }); }
  catch (e) { return { error: `the change does not fit crm.ux/1: ${e.message}` }; }
  const words = uxChangeWords(old, file.record);
  if (words === 'No change.') return { error: 'that is no change' };
  return { proposal: { kind: 'ux', path: file.path, before: old, after: file.record, words } };
}

// getPageText: () => the current page's agent view as text (viewMarkdown(pageView(...)), redacted by the caller or here).
// getUx: () => the person's crm.ux/1 file or null. person: their person id. sections: the manifest's section ids.
// by: the text for updated_by, e.g. "Owner A via cl-1.crm.llm browser agent".
// v and crm (optional): the open vault and the CRM model; with them the proposal is the model's own (proposeUxModel).
export function makeBrowserTools({ getPageText, getUx, person = null, sections = null, by = '', hide = (x) => String(x ?? ''), cap = (x) => x, now = () => Date.now(), v = null, crm = null }) {
  const viaModel = !!(v && typeof crm?.uxProposal === 'function');
  // What the model is told it may choose: the CRM model's own lists when it is given, so they follow its changes
  // (cl-1.crm.ontologist's patch AN, cl-1.crm.design's names at 20:39 UTC); this file's copies only as the fallback.
  const list = (ours, theirs) => (viaModel && Array.isArray(theirs) ? theirs : ours).join('|');
  const hint = { design: list(UX_ENUMS.design, crm?.UX_DESIGNS), theme: list(UX_ENUMS.theme, crm?.UX_THEMES), density: list(UX_ENUMS.density, crm?.UX_DENSITY) };
  const out = (t) => cap(hide(t));
  const tools = [];
  if (getPageText) tools.push({ name: 'page_view', kind: 'read', about: 'what the page the person is on shows, as its agent view', args: {}, run: async () => out((await getPageText()) || 'This page shows nothing an agent can read.') });
  if (getUx) {
    tools.push({ name: 'ux_file', kind: 'read', about: "the person's own UX settings: design, theme, home page, sections, features", args: {}, run: async () => out(uxWords(await getUx())) });
    tools.push({ name: 'propose_ux_change', kind: 'act', about: "propose a change to the person's own UX settings; they see it in words and confirm or not",
      args: { design: { type: 'string', about: hint.design }, theme: { type: 'string', about: hint.theme }, home: { type: 'string', about: 'a page id' }, sections: { type: 'string', about: `comma-separated page ids${sections ? ` from: ${sections.join(', ')}` : ''}` }, features: { type: 'string', about: 'name=on or name=off, comma-separated' }, density: { type: 'string', about: hint.density }, why: { type: 'string', about: 'one short reason, at most 200 characters' } },
      run: async (args) => {
        const r = viaModel ? proposeUxModel(v, crm, person, args, { now: now() }) : proposeUx(await getUx(), args, { person, sections, by, now: now() });
        if (r.error) return `Not proposed: ${r.error}.`;
        return { proposal: { ...r.proposal, words: hide(r.proposal.words) } };
      } });
  }
  return tools;
}

// ---------- draft_board_item (org-task0043; cl-1.conductor.crm said go ahead on 1 Dec 2026, about 15:14 UTC) ----------
// A new task for the team's board (crm/tasks/<id>.json, crm.task/1, cl-1.crm.ontologist's model), proposed only: the model
// gives a title and, if it likes, an owner, a company, a next step with its day, and a reason; this builds the record with
// the model's own taskFile (so it is checked exactly as a person's would be) and says it in words. Nothing is written here.
// The model accepts plain IDs up to 64 characters, including "org-task".
const TASK_ID = /^org-task(\d{4,56})$/;
export function nextTaskId(v, lastSuggested = '') {
  // Restore needs its original path. Include retained records and filename IDs
  // from both layouts, even if the record's own ID differs from its filename.
  let highest = 0n;
  const include = id => {
    const digits = TASK_ID.exec(id)?.[1];
    if (!digits) return;
    const number = BigInt(digits);
    if (number > highest) highest = number;
  };
  include(lastSuggested);
  for (const t of v.tasks || []) include(t.id);
  for (const t of v.gone?.task || []) include(t.id);
  for (const id of v.board_paths?.tasks?.keys() || []) include(id);
  return `org-task${String(highest + 1n).padStart(4, '0')}`;
}
// args: { title, owner?, about? (a company's name or id), next_step?, next_step_due? (yyyy-mm-dd), why? }.
// Returns { proposal } or { error }.
export function proposeTask(v, args, { lastSuggested = '', crm, owner = '', by = '', now = Date.now() } = {}) {
  const a = args || {}, text = (x) => String(x ?? '').trim();
  const title = text(a.title).replace(/\s+/g, ' ');
  if (!title) return { error: 'a board item needs a title' };
  if (title.length > 120) return { error: 'the title is longer than 120 characters; make it shorter' };
  const same = (v.tasks || []).find((t) => fold(t.title) === fold(title) && !['done', 'parked'].includes(t.stage));
  if (same) return { error: `the board already has this: ${same.id}, "${same.title}" (${same.stage})` };
  let about = null;
  if (text(a.about)) {
    const q = fold(a.about), orgs = v.orgs || [];
    const hits = orgs.filter((o) => o.id === text(a.about) || fold(o.name) === q);
    const near = hits.length ? hits : orgs.filter((o) => fold(o.name).includes(q));
    if (near.length !== 1) return { error: near.length ? `"${a.about}" matches ${near.length} companies; give its id` : `no company "${a.about}" here` };
    about = near[0].id;
  }
  const who = text(a.owner) || owner;
  if (!who) return { error: 'a board item needs an owner' };
  const due = text(a.next_step_due);
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { error: 'next_step_due must be yyyy-mm-dd' };
  if (due && !text(a.next_step)) return { error: 'a day for the next step needs the next step' };
  const id = nextTaskId(v, lastSuggested), at = new Date(now).toISOString().replace(/\.\d+Z$/, 'Z');
  let file;
  try { [file] = crm.taskFile(v, { id, title, stage: 'asked', owner: who, about, next_step: text(a.next_step), next_step_due: due, at, by: by || who }); }
  catch (e) { return { error: `it does not fit crm.task/1: ${e.message}` }; }
  const org = about ? (v.orgs || []).find((o) => o.id === about) : null;
  const words = [
    title,
    `Stage: Asked. Owner: ${who}.`,
    `Suggested ID ${id}.`,
    'Confirm shows text to copy. It does not save the task or reserve the ID.',
    'Check the path. If taken, reload and ask again.',
    '',
    ...(org ? [`About: ${org.name}.`] : []),
    ...(file.record.next_step ? [`Next step: ${sentence(file.record.next_step)}${due ? ` Due ${due}.` : ''}`] : []),
    ...(text(a.why) ? [`Reason given: ${text(a.why).slice(0, 200)}`] : []),
    `Drafted by ${by || who}.`,
  ].join('\n');
  return { proposal: { kind: 'task', path: file.path, before: null, after: file.record, words } };
}
// Ask rebuilds its tools between calls. Keep just the last successful suggestion
// for this model object, outside its data. Independent reads can still collide.
const lastTaskSuggestion = new WeakMap();

// v: the open vault. crm: the CRM model (taskFile). owner: the default owner's display name. by: e.g. "Owner A via
// cl-1.crm.llm browser agent". now: () => ms.
export function makeTaskTools({ v, crm, lastShown = '', owner = '', by = '', hide = (x) => String(x ?? ''), now = () => Date.now() }) {
  if (!v || typeof crm?.taskFile !== 'function') return [];
  // A fresh read may follow a handoff. Never rewind an active model's suggestions.
  if (lastShown && !lastTaskSuggestion.has(v)) lastTaskSuggestion.set(v, lastShown);
  return [{ name: 'draft_board_item', kind: 'act', about: 'propose a new item for the team\'s board; the person sees it in words and confirms or not; nothing is written by this',
    args: { title: { type: 'string', required: true, about: 'what needs doing, in a short line' }, owner: { type: 'string', about: 'who does it, by name; empty for the person' }, about: { type: 'string', about: 'a company name or id, if it is about one' }, next_step: { type: 'string' }, next_step_due: { type: 'string', about: 'yyyy-mm-dd' }, why: { type: 'string', about: 'one short reason, at most 200 characters' } },
    run: async (args) => {
      // A key-shaped string never goes into a record, even one only shown to copy.
      if (Object.values(args || {}).some((x) => typeof x === 'string' && hide(x) !== x)) return 'Not proposed: it holds something that looks like a key or a secret; leave that out.';
      const r = proposeTask(v, args, { crm, owner, by, now: now(), lastSuggested: lastTaskSuggestion.get(v) });
      if (r.error) return `Not proposed: ${r.error}.`;
      const proposal = { ...r.proposal, words: hide(r.proposal.words) };
      lastTaskSuggestion.set(v, proposal.after.id);
      return { proposal };
    } }];
}

// ---------- open_page (org-task0059: "drive the UI through tools", Dinis's memo of 1 Dec, item 6) ----------
// The agent proposes a page to open; the page opens only when the person presses Confirm. pages: [{ id, title }] the agent
// may open (the menu's sections); filterKeys: { board: ['stage', ...] } the filters a page takes; v: the open vault, for a
// company's page and stage names. Returns { proposal: { kind: 'open', hash, words } } or { error }.
export function proposePage(args, { pages = [], filterKeys = {}, v = null } = {}) {
  const a = args || {}, page = String(a.page ?? '').trim().replace(/^#?\/?/, '');
  const company = String(a.company ?? '').trim();
  if (page === 'company' || (!page && company)) {
    if (!company) return { error: 'say which company' };
    const orgs = v?.orgs || [], q = fold(company);
    const hits = orgs.filter((o) => o.id === company || fold(o.name) === q);
    const near = hits.length ? hits : orgs.filter((o) => fold(o.name).includes(q));
    if (near.length !== 1) return { error: near.length ? `"${company}" matches ${near.length} companies; give its id` : `no company "${company}" here` };
    return { proposal: { kind: 'open', hash: `#/company/${encodeURIComponent(near[0].id)}`, words: `Open the page of ${near[0].name}.` } };
  }
  const p = pages.find((x) => x.id === page || fold(x.title) === fold(page));
  if (!p) return { error: `no page "${page}"; the pages are: ${pages.map((x) => x.id).join(', ')}` };
  const keys = filterKeys[p.id] || [], f = {};
  for (const part of String(a.filters ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^([a-z_]+)\s*[=:]\s*(.+)$/i);
    if (!m) return { error: `filters: write them as name=value (got "${part}")` };
    const k = m[1].toLowerCase();
    if (!keys.includes(k)) return { error: keys.length ? `${p.title} takes the filters ${keys.join(', ')}, not ${k}` : `${p.title} takes no filters` };
    let val = m[2].trim();
    if (k === 'stage') { const s = (v?.stages || []).find((x) => x.id === val || fold(x.name) === fold(val)); if (!s) return { error: `no stage "${val}" here` }; val = s.id; }
    f[k] = val;
  }
  const qs = new URLSearchParams(f).toString();
  const said = Object.entries(f).map(([k, x]) => `${k} ${k === 'stage' ? (v?.stages || []).find((s) => s.id === x)?.name || x : x}`);
  return { proposal: { kind: 'open', hash: `#/${p.id}${qs ? '?' + qs : ''}`, words: `Open ${p.title}${said.length ? `, showing only ${said.join(' and ')}` : ''}.` } };
}
export function makeNavTools({ pages = [], filterKeys = {}, getVault = () => null }) {
  if (!pages.length) return [];
  return [{ name: 'open_page', kind: 'act', about: 'propose opening a page of the CRM for the person (they confirm or not); a company\'s page with page "company" and the company',
    args: { page: { type: 'string', required: true, about: `one of: ${pages.map((x) => x.id).join(', ')}, or company` }, company: { type: 'string', about: 'a company name or id, for page company' },
      filters: { type: 'string', about: Object.entries(filterKeys).map(([k, ks]) => `${k} takes ${ks.join(', ')}`).join('; ') + ' (name=value, comma-separated)' } },
    run: async (args) => { const r = proposePage(args, { pages, filterKeys, v: getVault() }); return r.error ? `Not proposed: ${r.error}.` : r; } }];
}

// ---------- fill_form (org-task0059: "drive the UI through tools") ----------
// The agent proposes values for one of the page's own forms; on Confirm the page fills the form in, and the person reads it
// and presses the form's own button. Nothing is submitted, sent or written by the agent. forms: { id: { title, fields:
// { name: label } } }, what the model is told. present(id): null when that form is not on the page now, else { fields:
// { name: { kind: 'text'|'date'|'select', options?: [{ value, label }], max? } } }, read from the form itself.
export function proposeForm(args, { forms = {}, present = () => null } = {}) {
  const a = args || {}, id = String(a.form ?? '').trim();
  const def = forms[id];
  if (!def) return { error: `no form "${id}"; the forms are: ${Object.keys(forms).join(', ')}` };
  const here = present(id);
  if (!here) return { error: `the form "${def.title}" is not on this page; open the page it is on first` };
  const given = a.fields && typeof a.fields === 'object' && !Array.isArray(a.fields) ? a.fields : null;
  if (!given || !Object.keys(given).length) return { error: 'give fields as an object of name: value' };
  const values = {}, lines = [];
  for (const [k, raw] of Object.entries(given)) {
    const f = here.fields[k], label = def.fields[k];
    if (!f || !label) return { error: `"${def.title}" has no field "${k}"; its fields are: ${Object.keys(def.fields).join(', ')}` };
    const val = String(raw ?? '').trim();
    if (f.kind === 'select') {
      const opts = f.options || [];
      // By value or label; else a label that holds the words, if only one does.
      let o = opts.find((x) => x.value === val || fold(x.label) === fold(val));
      if (!o && val) { const near = opts.filter((x) => fold(x.label).includes(fold(val))); if (near.length === 1) o = near[0]; }
      if (!o) return { error: `${label}: "${val}" is not a choice; the choices are: ${opts.map((x) => x.label).join('; ')}` };
      values[k] = o.value; lines.push(`- ${label}: ${o.label}`);
    } else if (f.kind === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return { error: `${label} must be yyyy-mm-dd` };
      values[k] = val; lines.push(`- ${label}: ${val}`);
    } else {
      if (f.max && val.length > f.max) return { error: `${label} is longer than ${f.max} characters` };
      values[k] = val; lines.push(`- ${label}: ${val.includes('\n') ? '\n' + val.split('\n').map((x) => '    ' + x).join('\n') : val}`);
    }
  }
  return { proposal: { kind: 'fill', form: id, values, words: `Fill in "${def.title}" on this page:\n${lines.join('\n')}\nYou then read it and press the form's own button. Nothing is sent or written by this.` } };
}
export function makeFormTools({ forms = {}, present = () => null, hide = (x) => String(x ?? '') }) {
  if (!Object.keys(forms).length) return [];
  return [{ name: 'fill_form', kind: 'act', about: 'propose values for one of the page\'s own forms; on confirm the page fills it in and the person presses its button (nothing is submitted by this)',
    args: { form: { type: 'string', required: true, about: Object.entries(forms).map(([id, f]) => `${id} (${f.title}: ${Object.keys(f.fields).join(', ')})`).join('; ') },
      fields: { type: 'object', required: true, about: 'field name: value, as text; a choice by its label' } },
    run: async (args) => {
      // A key-shaped string never goes into a form.
      if (Object.values(args?.fields || {}).some((x) => typeof x === 'string' && hide(x) !== x)) return 'Not proposed: it holds something that looks like a key or a secret; leave that out.';
      const r = proposeForm(args, { forms, present });
      return r.error ? `Not proposed: ${r.error}.` : { proposal: { ...r.proposal, words: hide(r.proposal.words) } };
    } }];
}
