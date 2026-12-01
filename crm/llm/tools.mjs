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
