// /api/v1/crm.mjs: the CRM's library for other sites. Built once by crm/scripts/build-api.mjs from crm/model/crm.mjs
// (Site__Tool__CRM, dev 917f56c), then frozen: a change is /api/v2/. A pure, read-only subset: same input,
// same output; no network, no storage, no keys, no data. Spec, changelog and sha256: /api/v1/. Load a pinned copy, or
// this versioned path with Subresource Integrity; never a live, unpinned import. Apache-2.0.
// Exports: STAGES, SCHEMA_IDS, KINDS, ACTION_KINDS, FOLLOW_UP_DAYS, parseVaultFiles, checkCrm, crmWarnings, leadBoard, followUps, company, contacts, timeline, theDay.

const DAY = 864e5;
const FOLLOW_UP_DAYS = 5;
const STAGES = [
  { id: 'new', name: 'New' },
  { id: 'contacted', name: 'Contacted' },
  { id: 'talking', name: 'Talking' },
  { id: 'proposal', name: 'Proposal' },
  { id: 'won', name: 'Won' },
  { id: 'parked', name: 'Parked' },
];
const json = (t) => (typeof t === 'string' ? JSON.parse(t) : t);
function boardPaths(files) {
  const out = { tasks: new Map(), decisions: new Map() };
  for (const p of Object.keys(files).sort()) {
    const m = /^(?:crm|board)\/(tasks|decisions)\/([^/]+)\.json$/.exec(p);
    if (m) out[m[1]].set(m[2], p);
  }
  return out;
}
const under = (files, prefix) => Object.keys(files).filter((p) => p.startsWith(prefix) && p.endsWith('.json')).sort().map((p) => json(files[p]));
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/;
const isoSeconds = (t) => String(t).replace(/\.\d{1,9}Z$/, 'Z');
const DAYISO = /^\d{4}-\d{2}-\d{2}$/;
function readFolders(files, dir, leaf) {
  const byId = new Map(), both = [], flat = new RegExp(`^${dir}/([^/]+)\\.json$`), folder = new RegExp(`^${dir}/([^/]+)/${leaf}\\.json$`);
  for (const p of Object.keys(files).sort()) {
    const m = flat.exec(p) || folder.exec(p);
    if (!m) continue;
    const inFolder = folder.test(p), had = byId.get(m[1]);
    if (had) { both.push(m[1]); if (!inFolder) continue; }
    byId.set(m[1], { path: p, record: json(files[p]) });
  }
  const list = [...byId.values()];
  return { list: list.map((x) => x.record), paths: new Map(list.map((x) => [x.record.id ?? '', x.path])), both: both.sort() };
}
const ALIAS = /^[a-z0-9][a-z0-9-]*\.[a-z0-9][a-z0-9.-]*$/;
function parseEml(text) {
  const t = String(text).replace(/\r\n?/g, '\n'), cut = t.indexOf('\n\n');
  const head = (cut < 0 ? t : t.slice(0, cut)).replace(/\n[ \t]+/g, ' '), body = cut < 0 ? '' : t.slice(cut + 2);
  const headers = {};
  for (const l of head.split('\n')) { const m = /^([A-Za-z0-9-]+):\s*(.*)$/.exec(l); if (m && !(m[1].toLowerCase() in headers)) headers[m[1].toLowerCase()] = m[2].trim(); }
  return { headers, body };
}
const msgIds = (x) => String(x || '').match(/<[^<>\s]+>/g) || [];
function mailMessage(files, path, box, folder, rcpt) {
  const { headers: hd, body } = parseEml(typeof files[path] === 'string' ? files[path] : '');
  let sig = null;
  const st = files[path + '.sig'];
  if (st != null) { try { const j = json(st); if (j && typeof j.signature === 'string') sig = { signature: j.signature, fingerprint: String(j.fingerprint || '') }; } catch {} }
  const refs = msgIds(hd.references);
  return {
    path, box, folder, ...(rcpt ? { rcpt } : {}), name: path.split('/').pop(),
    message_id: msgIds(hd['message-id'])[0] || null, in_reply_to: msgIds(hd['in-reply-to'])[0] || null, references: refs,
    from: hd.from || '', to: hd.to || '', date: hd.date || '', time: Date.parse(hd.date || '') || null, subject: hd.subject || '',
    kind: hd['x-emailfs-kind'] || null, priority: hd['x-emailfs-priority'] || null, from_alias: hd['x-emailfs-from-alias'] || null,
    multipart: /multipart\//i.test(hd['content-type'] || ''), body, sig,
  };
}
function readMail(files) {
  const boxes = {}, box = (a) => (boxes[a] ||= { waiting: [], inbox: [], done: [], outbox: {} });
  for (const p of Object.keys(files).sort()) {
    let m;
    if ((m = /^mail\/mailroom\/([^/]+)\/([^/]+\.eml)$/.exec(p)) && ALIAS.test(m[1])) box(m[1]).waiting.push(mailMessage(files, p, m[1], 'waiting'));
    else if ((m = /^mail\/([^/]+)\/(inbox|done)\/([^/]+\.eml)$/.exec(p)) && ALIAS.test(m[1])) box(m[1])[m[2]].push(mailMessage(files, p, m[1], m[2]));
    else if ((m = /^mail\/([^/]+)\/outbox\/([^/]+)\/([^/]+\.eml)$/.exec(p)) && ALIAS.test(m[1]) && ALIAS.test(m[2])) (box(m[1]).outbox[m[2]] ||= []).push(mailMessage(files, p, m[1], 'outbox', m[2]));
  }
  return boxes;
}
const KEY_SHAPED = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b[km]1\.[A-Za-z0-9_.-]{60,}/;
function readVault(files, { vault_id = null } = {}) {
  const messages = new Map();
  const allTasks = [...under(files, 'crm/tasks/'), ...under(files, 'board/tasks/')], allInits = under(files, 'crm/initiatives/'), allComments = under(files, 'crm/comments/');
  const ppl = readFolders(files, 'people', 'person'), org = readFolders(files, 'orgs', 'org');
  for (const m of [...under(files, 'mail/raw/messages/'), ...under(files, 'mail/clean/messages/')]) if (!messages.has(m.id)) messages.set(m.id, m);
  return {
    vault_id: typeof vault_id === 'string' && /^[a-z0-9]{4,32}$/.test(vault_id) ? vault_id : null,
    manifest: files['manifest.json'] ? json(files['manifest.json']) : null,
    mailbox: files['mail/mailbox.json'] ? json(files['mail/mailbox.json']) : null,
    orgs: org.list,
    org_paths: org.paths,
    orgs_in_both: org.both,
    people: ppl.list,
    person_paths: ppl.paths,
    people_in_both: ppl.both,
    drafts: Object.keys(files).filter((p) => p.startsWith('drafts/') && p.endsWith('.json') && !p.endsWith('.approved.json')).sort().map((p) => json(files[p])).filter((d) => d.v !== 1),
    outbox: Object.keys(files).filter((p) => /^drafts\/[^/]+\.json$/.test(p) && !p.endsWith('.approved.json')).sort().map((p) => json(files[p])).filter((d) => d.v === 1),
    approvals: Object.keys(files).filter((p) => /^drafts\/[^/]+\.approved\.json$/.test(p)).sort().map((p) => json(files[p])),
    sent: under(files, 'sent/'),
    threads: under(files, 'mail/threads/'),
    messages,
    stages: files['crm/stages.json'] ? json(files['crm/stages.json']).stages : STAGES,
    leads: under(files, 'crm/leads/'),
    links: under(files, 'crm/links/'),
    actions: under(files, 'crm/actions/'),
    keys: under(files, 'crm/keys/'),
    onboarding: under(files, 'crm/onboarding/'),
    mailboxes: readMail(files),
    decisions: [...under(files, 'crm/decisions/'), ...under(files, 'board/decisions/')],
    tasks: allTasks.filter((r) => !isGone(r)),
    board_paths: boardPaths(files),
    vouches: under(files, 'crm/trust/'),
    initiatives: allInits.filter((r) => !isGone(r)),
    gone: { task: allTasks.filter(isGone), initiative: allInits.filter(isGone), comment: allComments.filter(isGone) },
    comments: allComments.filter((r) => !isGone(r)),
    ux: under(files, 'ux/'),
    holders: files['crm/holders.json'] ? json(files['crm/holders.json']) : null,
  };
}
const SECTIONS = [
  { id: 'today', title: 'Today' }, { id: 'board', title: 'Lead board' }, { id: 'hot', title: 'Hot list' },
  { id: 'follow-ups', title: 'Follow-ups' }, { id: 'contacts', title: 'Contacts' }, { id: 'people', title: 'People' },
  { id: 'outbox', title: 'Outbox' }, { id: 'import', title: 'Import' }, { id: 'threads', title: 'Unlinked threads' },
  { id: 'inbox', title: 'Inbox' }, { id: 'calendar', title: 'Calendar' }, { id: 'drive', title: 'Drive' }, { id: 'files', title: 'Files' },
  { id: 'decisions', title: 'Decisions' },
];
const SECTION_TITLE = new Map(SECTIONS.map((x) => [x.id, x.title]));
function manifestErrors(m) {
  const e = [];
  if (!m) return e;
  if (m.about != null && typeof m.about !== 'string') e.push('manifest: about is not text');
  if (m.owner_fp != null && !/^sha256:[0-9a-f]{16}$/.test(m.owner_fp)) e.push('manifest: owner_fp is not a signing fingerprint');
  if (m.access != null && !['people', 'people-and-agents'].includes(m.access)) e.push('manifest: access is not people or people-and-agents');
  if (m.sections != null) {
    if (!Array.isArray(m.sections)) e.push('manifest: sections is not a list');
    else m.sections.forEach((x, i) => {
      if (!x || typeof x !== 'object' || typeof x.id !== 'string') e.push(`manifest: section ${i + 1} has no id`);
      else if (x.title != null && typeof x.title !== 'string') e.push(`manifest: section ${x.id}'s title is not text`);
    });
  }
  return e;
}
function manifestWarnings(m) {
  if (!Array.isArray(m?.sections)) return [];
  const w = [], seen = new Set();
  for (const x of m.sections) {
    const id = x?.id;
    if (typeof id !== 'string') continue;
    if (!SECTION_TITLE.has(id)) w.push(`manifest: section ${id} is not one this version knows; it is skipped`);
    else if (seen.has(id)) w.push(`manifest: section ${id} is listed twice; the first is used`);
    seen.add(id);
  }
  return w;
}
const UX_PROFILES = ['invitee', 'member', 'owner', 'power'];
const UX_DESIGNS = ['day', 'board'];
const UX_THEMES = ['auto', 'day', 'board', 'ledger', 'map', 'night'];
const UX_DENSITY = ['comfortable', 'compact'];
const UX_FEATURES = ['ask', 'board_filters', 'add_company', 'import', 'decision_notes', 'requests', 'open_with_key', 'personal_vault'];
const UX_PAGES = SECTIONS.map((x) => x.id);
const UX_AGENT_FIELDS = ['design', 'theme', 'home', 'sections', 'features', 'density', 'why'];
const UX_FIELDS = ['schema', 'person', 'profile', ...UX_AGENT_FIELDS, 'updated_at', 'updated_by', 'proposed_by'];
function checkUx(v, u) {
  const e = [], people = new Set((v.people || []).map((p) => p.id));
  if (!u || u.schema !== 'crm.ux/1') return ['schema is not crm.ux/1'];
  for (const k of Object.keys(u)) if (!UX_FIELDS.includes(k)) e.push(`field ${k} is not allowed`);
  if (!people.has(u.person)) e.push(`person ${u.person} is not in people/`);
  if (u.profile != null && !UX_PROFILES.includes(u.profile)) e.push(`profile is not ${UX_PROFILES.join(', ')}`);
  if (u.design != null && !UX_DESIGNS.includes(u.design)) e.push(`design is not ${UX_DESIGNS.join(', ')}`);
  if (u.theme != null && !UX_THEMES.includes(u.theme)) e.push(`theme is not ${UX_THEMES.join(', ')}`);
  if (u.density != null && !UX_DENSITY.includes(u.density)) e.push(`density is not ${UX_DENSITY.join(' or ')}`);
  if (u.sections != null) {
    if (!Array.isArray(u.sections) || u.sections.length > 12) e.push('sections is not a list of up to 12');
    else { for (const x of u.sections) if (x === 'me') e.push('section me is not listed: the app always adds You'); else if (!UX_PAGES.includes(x)) e.push(`section ${x} is not a page`); if (new Set(u.sections).size !== u.sections.length) e.push('sections lists one twice'); }
  }
  if (u.home != null && !(u.home === 'me' || (Array.isArray(u.sections) ? u.sections.includes(u.home) : UX_PAGES.includes(u.home)))) e.push(`home ${u.home} is not one of its sections, or me`);
  if (u.features != null) {
    if (typeof u.features !== 'object' || Array.isArray(u.features)) e.push('features is not an object');
    else for (const [k, b] of Object.entries(u.features)) { if (!UX_FEATURES.includes(k)) e.push(`feature ${k} is not one of ${UX_FEATURES.join(', ')}`); else if (typeof b !== 'boolean') e.push(`feature ${k} is not true or false`); }
  }
  if (u.why != null && (typeof u.why !== 'string' || !u.why.trim() || u.why.length > 200 || /[<>\u0000-\u001f]/.test(u.why))) e.push('why is not plain text of 1 to 200');
  if (u.updated_at != null && !ISO.test(u.updated_at)) e.push('updated_at is not an ISO time');
  if (u.updated_by != null && !people.has(u.updated_by)) e.push(`updated_by ${u.updated_by} is not in people/ (the person who confirmed)`);
  if (u.proposed_by != null && (typeof u.proposed_by !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9.@_-]{0,119}$/.test(u.proposed_by))) e.push('proposed_by is not an agent name');
  return e;
}
const VAULT_SCHEMAS = { 'crm.vault/1': { writable: true }, 'crm.demo/1': { writable: true }, 'demo.twin/1': { writable: false }, 'crm.personal/1': { writable: false } };
const PLAIN_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
function recordWarnings(v) {
  const w = [], blank = (x) => typeof x !== 'string' || !x.trim(), orgs = new Set((v.orgs || []).map((o) => o?.id));
  for (const o of v.orgs || []) {
    const who = `company ${o?.id}`;
    if (o?.schema != null && !['crm.org/1', 'demo.org/1'].includes(o.schema)) w.push(`${who}: schema is not crm.org/1`);
    if (!PLAIN_ID.test(o?.id || '')) w.push(`${who}: id is not a plain id`);
    if (blank(o?.name)) w.push(`${who}: no name`);
    if (o?.kind != null && !KINDS.includes(o.kind)) w.push(`${who}: kind is not ${KINDS.join(', ')}`);
  }
  for (const p of v.people || []) {
    const who = `person ${p?.id}`;
    if (p?.schema != null && !['crm.person/1', 'demo.person/1'].includes(p.schema)) w.push(`${who}: schema is not crm.person/1`);
    if (!PLAIN_ID.test(p?.id || '')) w.push(`${who}: id is not a plain id`);
    if (blank(p?.name) && p?.type !== 'member') w.push(`${who}: no name`);
    if (!orgs.has(p?.org)) w.push(`${who}: no such company ${p?.org}; they show on no company page`);
    if (p?.type != null && !PERSON_TYPES.includes(p.type)) w.push(`${who}: type is not ${PERSON_TYPES.join(', ')}`);
  }
  for (const a of v.actions || []) {
    const who = `action ${a?.id}`;
    if (!ACTION_KINDS.includes(a?.kind)) w.push(`${who}: kind is not ${ACTION_KINDS.join(', ')}`);
    if (!['out', 'in', 'none'].includes(a?.direction)) w.push(`${who}: direction is not out, in or none`);
    if (!DAYISH.test(typeof a?.at === 'string' ? a.at : '')) w.push(`${who}: at is not yyyy-mm-dd or an ISO time; it sorts as the oldest`);
    if (blank(a?.by)) w.push(`${who}: no by`);
    if (blank(a?.summary)) w.push(`${who}: no summary`);
  }
  if (v.manifest && !Object.hasOwn(VAULT_SCHEMAS, v.manifest.schema)) w.push(`manifest: schema ${v.manifest.schema} is not one this version knows`);
  const people = new Set((v.people || []).map((p) => p?.id)), inits = new Set([...(v.initiatives || []), ...(v.gone?.initiative || [])].map((i) => i?.id));
  for (const l of v.leads || []) {
    for (const i of Array.isArray(l?.initiatives) ? l.initiatives : l?.initiatives != null ? [null] : []) if (!inits.has(i)) w.push(`lead ${l.org}: no such initiative ${i}`);
    if (l?.owner_id != null && !people.has(l.owner_id)) w.push(`lead ${l.org}: owner_id ${l.owner_id} is no person here`);
  }
  for (const p of v.people || []) if (p?.alias != null && !ALIAS.test(p.alias)) w.push(`person ${p.id}: alias is not a mailbox name (role.team or name.human)`);
  for (const o of v.orgs || []) if (o?.crm != null) w.push(...orgCrmWarnings(o, v));
  w.push(...refsWarnings(v));
  const ppl = new Set(v.people.map((p) => p.id));
  for (const d of v.decisions || []) if (d?.decider != null && !ppl.has(d.decider)) w.push(`decision ${decisionKey(d)}: decider ${d.decider} is no person here`);
  if (v.manifest?.trust_root?.person != null && !ppl.has(v.manifest.trust_root.person)) w.push(`manifest: trust_root.person ${v.manifest.trust_root.person} is no person here`);
  for (const d of v.decisions || []) {
    if (d?.answer || d?.closed) continue;
    for (const m of decisionTitleProblems(d?.title)) w.push(`decision ${decisionKey(d)}: ${m}`);
  }
  for (const p of v.people || []) {
    if (p?.keys == null) continue;
    if (!Array.isArray(p.keys)) { w.push(`person ${p.id}: keys is not a list`); continue; }
    const seen = new Set();
    for (const k of p.keys) {
      const at = `person ${p.id}: key ${k?.fp ?? '?'}`;
      if (!/^sha256:[0-9a-f]{16}$/.test(k?.fp || '')) w.push(`${at} is not a signing fingerprint`);
      if (!PERSON_KEY_KINDS.includes(k?.kind)) w.push(`${at}: kind is not ${PERSON_KEY_KINDS.join(' or ')}`);
      if (k?.label != null && (typeof k.label !== 'string' || k.label.length > 80)) w.push(`${at}: label is not text of up to 80`);
      if (!ISO.test(k?.added_at || '')) w.push(`${at}: added_at is not an ISO time`);
      if (seen.has(k?.fp)) w.push(`${at}: listed twice`); seen.add(k?.fp);
    }
  }
  for (const p of v.people || []) {
    const ag = p?.agent;
    if (ag == null) continue;
    const who = `person ${p.id}: agent`;
    if (p.type !== 'agent') w.push(`${who} is set but type is not agent`);
    if (typeof ag !== 'object' || Array.isArray(ag)) { w.push(`${who} is not an object`); continue; }
    if (!/^[a-z0-9][a-z0-9.-]*@[A-Za-z0-9.-]+$/.test(ag.name || '')) w.push(`${who}.name is not an agent name (role@Project.owner)`);
    if (ag.status != null && !['active', 'ended'].includes(ag.status)) w.push(`${who}.status is not active or ended`);
    if (ag.reports_to != null && !people.has(ag.reports_to)) w.push(`${who}.reports_to ${ag.reports_to} is no person here`);
    if (ag.reports_to === p.id) w.push(`${who}.reports_to is itself`);
    if (ag.key_fp != null && !/^sha256:[0-9a-f]{16}$/.test(ag.key_fp)) w.push(`${who}.key_fp is not a fingerprint`);
    if (ag.session != null && !/^https:\/\/claude\.ai\/code\/session_[A-Za-z0-9]+$/.test(ag.session)) w.push(`${who}.session is not a session link`);
  }
  for (const d of v.decisions || []) if (d?.org && !d.task && String(d.org).startsWith('org-task'))
    w.push(`decision ${d.org}: is about a task held as a company; move it with taskFromBoardItem`);
  return w;
}
function crmWarnings(v) {
  return [
    ...manifestWarnings(v.manifest),
    ...recordWarnings(v),
    ...(v.people_in_both || []).map((id) => `person ${id}: both people/${id}.json and people/${id}/person.json exist; the folder's is used`),
    ...(v.orgs_in_both || []).map((id) => `company ${id}: both orgs/${id}.json and orgs/${id}/org.json exist; the folder's is used`),
  ];
}
function checkCrm(v) {
  const errors = [...manifestErrors(v.manifest)];
  const orgs = new Set(v.orgs.map((o) => o.id)), people = new Map(v.people.map((p) => [p.id, p])), threads = new Set(v.threads.map((t) => t.id));
  const stages = new Set(v.stages.map((s) => s.id));
  for (const p of v.people) if (p.email_basis != null && !emailBasis(p)) errors.push(`person ${p.id}: email_basis is not { text, by, at }`);
  if (stages.size !== v.stages.length) errors.push('stages: duplicate id');
  if (v.stages.filter((s) => s.done === true).length > 1) errors.push('stages: more than one stage marked done');
  const seen = new Set();
  for (const l of v.leads) {
    if (l.schema !== 'crm.lead/1') errors.push(`lead ${l.org}: schema is not crm.lead/1`);
    if (!orgs.has(l.org)) errors.push(`lead ${l.org}: no such org`);
    if (seen.has(l.org)) errors.push(`lead ${l.org}: duplicate`);
    seen.add(l.org);
    if (!stages.has(l.stage)) errors.push(`lead ${l.org}: unknown stage ${l.stage}`);
    if (typeof l.owner !== 'string' || !l.owner) errors.push(`lead ${l.org}: no owner`);
    if (l.next_step != null && typeof l.next_step !== 'string') errors.push(`lead ${l.org}: next_step is not text`);
    if (l.next_step_due != null && !DAYISO.test(l.next_step_due)) errors.push(`lead ${l.org}: next_step_due is not yyyy-mm-dd`);
    if (l.updated_at != null && !ISO.test(l.updated_at)) errors.push(`lead ${l.org}: updated_at is not an ISO time`);
  }
  for (const a of v.actions || []) {
    if (a.schema !== 'crm.action/1') errors.push(`action ${a.id}: schema is not crm.action/1`);
    if (!orgs.has(a.org)) errors.push(`action ${a.id}: no such org ${a.org}`);
    if (a.person != null && !people.has(a.person)) errors.push(`action ${a.id}: no such person ${a.person}`);
  }
  const onb = new Set();
  for (const o of v.onboarding || []) {
    const at = `onboarding ${o.case}:`;
    if (o.schema !== 'crm.onboarding/1') errors.push(`${at} schema is not crm.onboarding/1`);
    if (!CASE_ID.test(o.case || '')) errors.push(`${at} case is not a case id (case-xxxxxx or demo-0001)`);
    if (onb.has(o.case)) errors.push(`${at} duplicate`);
    onb.add(o.case);
    if (o.org != null && !orgs.has(o.org)) errors.push(`${at} no such org ${o.org}`);
    if (o.person != null && people.get(o.person)?.org !== o.org) errors.push(`${at} person ${o.person} is not at ${o.org}`);
    if (o.track != null && !TRACKS.includes(o.track)) errors.push(`${at} track is not ${TRACKS.join(', ')}`);
    if (!stagesFor(o.track).some((s) => s.id === o.stage)) errors.push(`${at} unknown stage ${o.stage}`);
    if (!WAITS.includes(o.waits)) errors.push(`${at} waits is not ${WAITS.join(', ')}`);
    if (o.next_step != null && typeof o.next_step !== 'string') errors.push(`${at} next_step is not text`);
    if (o.next_step_due != null && !DAYISO.test(o.next_step_due)) errors.push(`${at} next_step_due is not yyyy-mm-dd`);
    if (!ISO.test(o.since || '')) errors.push(`${at} since is not an ISO time`);
  }
  const keyFps = new Map();
  for (const k of v.keys || []) {
    if (k.schema !== 'crm.key/1') errors.push(`key ${k.person}: schema is not crm.key/1`);
    if (!people.has(k.person)) errors.push(`key ${k.person}: no such person`);
    if (!FPK.test(k.fp || '') || !K1.test(k.code || '')) errors.push(`key ${k.person}: not a key in its shape`);
    if (keyFps.has(k.fp)) errors.push(`key ${k.person}: the same key as ${keyFps.get(k.fp)}'s`);
    keyFps.set(k.fp, k.person);
  }
  for (const x of v.vouches || []) errors.push(...checkVouch(v, x));
  { const seen = new Set(); for (const x of v.vouches || []) { if (seen.has(x?.fp)) errors.push(`vouch ${x.fp}: duplicate`); seen.add(x?.fp); } }
  if (v.manifest?.trust_root != null) errors.push(...trustRootErrors(v.manifest.trust_root));
  for (const k of v.links) {
    if (k.schema !== 'crm.link/1') errors.push(`link ${k.thread}: schema is not crm.link/1`);
    if (!threads.has(k.thread)) errors.push(`link ${k.thread}: no such thread`);
    if (!orgs.has(k.org)) errors.push(`link ${k.thread}: no such org ${k.org}`);
    if (k.person != null) {
      const p = people.get(k.person);
      if (!p) errors.push(`link ${k.thread}: no such person ${k.person}`);
      else if (p.org !== k.org) errors.push(`link ${k.thread}: person ${k.person} is not at ${k.org}`);
    }
  }
  for (const d of v.decisions || []) errors.push(...checkDecision(v, d));
  for (const o of v.orgs || []) if (o?.crm != null) errors.push(...orgCrmErrors(v, o));
  for (const i of v.initiatives || []) errors.push(...checkInitiative(v, i));
  for (const c of v.comments || []) errors.push(...checkComment(v, c));
  const tids = new Set();
  for (const t of v.tasks || []) {
    errors.push(...checkTask(v, t));
    if (tids.has(t.id)) errors.push(`task ${t.id}: duplicate`);
    tids.add(t.id);
  }
  for (const u of v.ux || []) errors.push(...checkUx(v, u).map((m) => `ux ${u?.person ?? '?'}: ${m}`));
  if (v.holders != null) errors.push(...checkHolders(v, v.holders));
  return errors;
}
function threadOrg(v, t, idx = index(v)) {
  const link = idx.linkByThread.get(t.id);
  if (link) return { org: link.org, person: link.person ?? null, linked: true };
  const p = t.person && idx.person.get(t.person);
  if (p) return { org: p.org, person: p.id, linked: false };
  const me = v.mailbox?.address;
  for (const a of t.participants || []) {
    if (a === me) continue;
    const byMail = idx.personByEmail.get(a.toLowerCase());
    if (byMail) return { org: byMail.org, person: byMail.id, linked: false };
    const o = idx.orgByDomain.get(a.split('@')[1]?.toLowerCase());
    if (o) return { org: o.id, person: null, linked: false };
  }
  return null;
}
function index(v) {
  const idx = {
    person: new Map(v.people.map((p) => [p.id, p])),
    personByEmail: new Map(v.people.flatMap((p) => (p.emails || []).map((e) => [e.toLowerCase(), p]))),
    orgByDomain: new Map(v.orgs.filter((o) => o.domain).map((o) => [o.domain.toLowerCase(), o])),
    linkByThread: new Map(v.links.map((k) => [k.thread, k])),
  };
  return idx;
}
function lastMessage(v, t) {
  const list = (t.messages || []).map((id) => v.messages.get(id)).filter(Boolean);
  return list.sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).at(-1) || null;
}
function followUps(v, now, days = FOLLOW_UP_DAYS) {
  const idx = index(v), out = [];
  const latestAction = new Map();
  for (const a of v.actions || []) { if (a.direction === 'none') continue; const t = actionTime(a); if (!latestAction.has(a.org) || t > latestAction.get(a.org)) latestAction.set(a.org, t); }
  for (const t of v.threads) {
    const m = lastMessage(v, t);
    if (!m || m.direction !== 'outbound') continue;
    const waited = Math.floor((now - Date.parse(m.date)) / DAY);
    if (waited < days) continue;
    const who = threadOrg(v, t, idx);
    if (who?.org && latestAction.has(who.org) && latestAction.get(who.org) >= Date.parse(m.date)) continue;
    out.push({ thread: t.id, subject: t.subject, sent: m.date, days: waited, org: who?.org ?? null, person: who?.person ?? null });
  }
  for (const o of v.orgs) {
    const last = timeline(v, o.id).find((e) => e.direction !== 'none');
    if (!last || last.type !== 'action' || last.direction !== 'out') continue;
    const waited = Math.floor((now - last.time) / DAY);
    if (waited < days) continue;
    out.push({ thread: null, action: last.id, subject: `${last.kind}: ${last.summary}`, sent: last.at, days: waited, org: o.id, person: last.person });
  }
  return out.sort((a, b) => b.days - a.days || String(a.thread || a.action).localeCompare(String(b.thread || b.action)));
}
function draftState(v, orgId) {
  const ds = v.drafts.filter((d) => (d.org ?? v.people.find((p) => p.id === d.person)?.org) === orgId);
  if (ds.some((d) => d.status === 'draft' || d.status === 'approved')) return { state: 'draft', count: ds.length };
  if (ds.some((d) => d.status === 'sent')) return { state: 'sent', count: ds.length };
  return { state: 'none', count: ds.length };
}
function leadBoard(v, now) {
  const idx = index(v);
  const lead = new Map(v.leads.map((l) => [l.org, l]));
  const last = new Map(), threads = new Map();
  for (const t of v.threads) {
    const who = threadOrg(v, t, idx);
    if (!who) continue;
    threads.set(who.org, (threads.get(who.org) || 0) + 1);
    const m = lastMessage(v, t);
    if (m && (!last.has(who.org) || Date.parse(m.date) > Date.parse(last.get(who.org).date))) last.set(who.org, { date: m.date, direction: m.direction, thread: t.id });
  }
  for (const a of v.actions || []) {
    if (a.direction === 'none') continue;
    const t = actionTime(a), cur = last.get(a.org);
    if (!cur || t > Date.parse(cur.date)) last.set(a.org, { date: new Date(t).toISOString().replace(/\.\d+Z$/, 'Z'), direction: a.direction === 'out' ? 'outbound' : 'inbound', action: a.id, kind: a.kind });
  }
  const waiting = new Map();
  for (const f of followUps(v, now)) {
    if (!f.org) continue;
    const w = waiting.get(f.org);
    if (w) w.count++; else waiting.set(f.org, { count: 1, days: f.days, thread: f.thread });
  }
  const order = new Map(v.stages.map((s, i) => [s.id, i]));
  return v.orgs.map((o) => {
    const l = lead.get(o.id) || {};
    return {
      org: o.id, name: o.name, domain: o.domain, kind: o.kind,
      stage: l.stage || 'new', owner: l.owner || null,
      draft: draftState(v, o.id),
      last_contact: last.get(o.id) || null,
      threads: threads.get(o.id) || 0,
      people: v.people.filter((p) => p.org === o.id).length,
      next_step: l.next_step || null, next_step_due: l.next_step_due || null,
      overdue: !!(l.next_step_due && Date.parse(l.next_step_due + 'T23:59:59Z') < now),
      waiting: waiting.get(o.id) || null,
      synthetic: !!(o.synthetic || l.synthetic),
    };
  }).sort((a, b) => (order.get(a.stage) ?? 99) - (order.get(b.stage) ?? 99) || a.name.localeCompare(b.name));
}
function company(v, orgId, now) {
  const idx = index(v);
  const row = leadBoard(v, now).find((r) => r.org === orgId);
  if (!row) return null;
  const threads = v.threads.filter((t) => threadOrg(v, t, idx)?.org === orgId).map((t) => {
    const m = lastMessage(v, t);
    return { id: t.id, subject: t.subject, last_date: m?.date || t.last_date, direction: m?.direction || null, person: threadOrg(v, t, idx).person, linked: idx.linkByThread.has(t.id) };
  }).sort((a, b) => Date.parse(b.last_date) - Date.parse(a.last_date));
  return { ...row, lead: v.leads.find((l) => l.org === orgId) || null, contacts: v.people.filter((p) => p.org === orgId), threads, drafts: v.drafts.filter((d) => (d.org ?? idx.person.get(d.person)?.org) === orgId) };
}
function contacts(v) {
  const orgName = new Map(v.orgs.map((o) => [o.id, o.name]));
  return v.people.map((p) => {
    const mine = v.threads.filter((t) => t.person === p.id || (t.participants || []).some((a) => (p.emails || []).includes(a)));
    const dates = mine.map((t) => lastMessage(v, t)?.date || t.last_date).sort();
    return { id: p.id, name: p.name, email: (p.emails || [])[0] || null, type: p.type || null, twin: p.twin || null, role: p.role || null, org: p.org, org_name: orgName.get(p.org) || null, key_fp: (v.keys || []).find((k) => k.person === p.id)?.fp || null, threads: mine.length, last_contact: dates.at(-1) || null };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
const KINDS = ['prospect', 'customer', 'investor', 'partner', 'event', 'community', 'other'];
const orgPath = (v, id) => v.org_paths?.get(id) || `orgs/${id}.json`;
const PUBLIC_READ = /^sgit_public_read_[a-f0-9]{64}:([a-z0-9]{4,24})$/, CRM_VAULT = /^[a-z0-9]{4,24}$/;
function orgCrmErrors(v, o) {
  const e = [], at = `company ${o.id}: crm`, c = o.crm;
  if (typeof c !== 'object' || Array.isArray(c)) return [`${at} is not an object`];
  if (/sgit_private_/.test(JSON.stringify(c)) || KEY_SHAPED.test(JSON.stringify(c))) e.push(`${at} holds a private key: never store one here`);
  if (c.public_read != null) {
    if (v.manifest?.confidential === true) e.push(`${at} has a public read key, but this vault is confidential`);
    const m = PUBLIC_READ.exec(String(c.public_read));
    if (!m) e.push(`${at}.public_read is not a public read key`);
    else if (m[1] !== c.vault) e.push(`${at}.public_read is for vault ${m[1]}, not ${c.vault}`);
  }
  return e;
}
function orgCrmWarnings(o, v = {}) {
  const c = o.crm, at = `company ${o.id}: crm`;
  if (typeof c !== 'object' || c == null || Array.isArray(c)) return [];
  return [...(CRM_VAULT.test(c.vault || '') ? [] : [`${at}.vault is not a vault id`]), ...(c.name != null && typeof c.name !== 'string' ? [`${at}.name is not text`] : []),
    ...(v.vault_id && c.vault === v.vault_id ? [`${at}.vault is this vault itself`] : [])];
}
const PERSON_TYPES = ['team', 'agent', 'synthetic', 'member'];
const HOLDER_KINDS = ['person', 'agent'];
const HOLDER_FIELDS = ['fp', 'kind', 'name', 'added_at', 'added_by_fp'];
const HOLDER_NAME = /^(?!.*(?:@|:\/\/|[<>]))[^\u0000-\u001f\u007f]{1,80}$/;
function checkHolders(v, h) {
  const e = [];
  if (!h || h.schema !== 'crm.holders/1') return ['holders: schema is not crm.holders/1'];
  for (const k of Object.keys(h)) if (!['schema', 'holders'].includes(k)) e.push(`holders: field ${k} is not known`);
  if (!Array.isArray(h.holders)) return [...e, 'holders: holders is not a list'];
  const seen = new Set(), access = v?.manifest?.access ?? 'people';
  h.holders.forEach((x, n) => {
    const at = `holder ${x?.fp ?? n + 1}:`;
    if (!x || typeof x !== 'object' || Array.isArray(x)) { e.push(`${at} not an object`); return; }
    for (const k of Object.keys(x)) if (!HOLDER_FIELDS.includes(k)) e.push(`${at} field ${k} is not known`);
    if (!FPK.test(x.fp || '')) e.push(`${at} fp is not a signing fingerprint`);
    else if (seen.has(x.fp)) e.push(`${at} listed twice`); else seen.add(x.fp);
    if (!HOLDER_KINDS.includes(x.kind)) e.push(`${at} kind is not person or agent`);
    else if (x.kind === 'agent' && access === 'people') e.push(`${at} an agent, but this vault is for people only (manifest access)`);
    if (typeof x.name !== 'string' || x.name.trim() !== x.name || !HOLDER_NAME.test(x.name)) e.push(`${at} name is not plain text of 1 to 80 characters (no address, link or markup)`);
    if (!ISO.test(x.added_at || '')) e.push(`${at} added_at is not an ISO time`);
    if (!FPK.test(x.added_by_fp || '')) e.push(`${at} added_by_fp is not a signing fingerprint`);
    if (x.fp && v?.manifest?.owner_fp === x.fp) e.push(`${at} is the owner, who is not listed`);
  });
  return e;
}
const FPK = /^sha256:[0-9a-f]{16}$/, K1 = /^k1\.[A-Za-z0-9_-]{100,1200}\.[A-Za-z0-9_-]{60,200}\.[A-Za-z0-9_-]{0,200}$/;
const ACTION_KINDS = ['email', 'linkedin', 'call', 'meeting', 'message', 'note'];
const DAYISH = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z)?$/;
const actionTime = (a) => { const t = typeof a?.at === 'string' ? a.at : ''; return DAYISO.test(t) ? Date.parse(t + 'T12:00:00Z') : ISO.test(t) ? Date.parse(t) : 0; };
function timeline(v, org) {
  const idx = index(v);
  const acts = (v.actions || []).filter((a) => a.org === org).map((a) => ({ type: 'action', at: a.at, time: actionTime(a), kind: a.kind, direction: a.direction, by: a.by, person: a.person || null, summary: a.summary, id: a.id, simulated: !!a.simulated }));
  const mail = v.threads.filter((t) => threadOrg(v, t, idx)?.org === org).map((t) => { const m = lastMessage(v, t); return m && { type: 'mail', at: m.date, time: Date.parse(m.date), kind: 'email', direction: m.direction === 'outbound' ? 'out' : 'in', person: threadOrg(v, t, idx).person, summary: t.subject, id: t.id }; }).filter(Boolean);
  const byId = new Map((v.outbox || []).map((d) => [d.id, d]));
  const sent = (v.sent || []).map((r) => ({ r, d: byId.get(r.draft_id) })).filter(({ d }) => d && d.crm?.org === org)
    .map(({ r, d }) => ({ type: 'sent', at: r.sent_at, time: Date.parse(r.sent_at), kind: 'email', direction: 'out', person: d.crm.person || null, summary: d.subject + (r.simulation ? ' (simulated send)' : ''), id: d.id }));
  const notes = (v.comments || []).filter((c) => c.on?.type === 'lead' && c.on.id === org).map((c) => ({ type: 'comment', at: c.at, time: Date.parse(c.at), kind: c.kind, direction: 'none', by: c.by, person: c.by_id || null, summary: c.text.slice(0, 200), id: c.id }));
  const work = (v.tasks || []).filter((t) => t.about === org).flatMap((t) => (t.history || []).map((h) => ({ type: 'task', at: h.at, time: Date.parse(h.at), kind: h.stage, direction: 'none', by: h.by, person: null, summary: `${t.title}: ${TASK_STAGES.find((s) => s.id === h.stage)?.name || h.stage}${h.owner ? ' (' + h.owner + ')' : ''}`, id: t.id })));
  return [...acts, ...mail, ...sent, ...notes, ...work].sort((a, b) => b.time - a.time);
}
function outbox(v, org = null) {
  return (v.outbox || []).filter((d) => !org || d.crm?.org === org).map((d) => {
    const approved = (v.approvals || []).filter((a) => a.draft_id === d.id).sort((a, b) => String(b.signed_at).localeCompare(String(a.signed_at)))[0] || null;
    const sent = (v.sent || []).find((r) => r.draft_id === d.id) || null;
    return { draft: d, approved, sent, state: sent ? 'sent' : approved ? 'approved' : 'draft' };
  }).sort((a, b) => String(b.draft.created_at).localeCompare(String(a.draft.created_at)));
}
const emailBasis = (p) => { const b = p?.email_basis; return b && typeof b === 'object' && typeof b.text === 'string' && b.text.trim() && typeof b.by === 'string' && b.by && typeof b.at === 'string' && b.at ? b : null; };
function theDay(v, now, { soon = 7, owner = null } = {}) {
  const all = leadBoard(v, now), rows = owner ? all.filter((r) => r.owner === owner) : all;
  const dayOf = (iso) => Date.parse(iso + 'T23:59:59Z');
  const byOrg = new Map();
  const add = (r, why, detail, order, key) => { const c = byOrg.get(r.org) || { ...r, reasons: [], key: [9, 0] }; c.reasons.push({ why, detail }); if (order < c.key[0] || (order === c.key[0] && key < c.key[1])) c.key = [order, key]; byOrg.set(r.org, c); };
  for (const r of rows) {
    if (r.overdue) add(r, 'overdue', `since ${r.next_step_due}`, 0, dayOf(r.next_step_due));
    if (r.waiting) add(r, 'follow-up', `no reply for ${r.waiting.days} days`, 1, -r.waiting.days);
    if (r.draft.state === 'draft') add(r, 'draft', r.draft.count > 1 ? `${r.draft.count} drafts` : 'ready to review', 2, 0);
    if (r.next_step_due && !r.overdue && dayOf(r.next_step_due) - now < soon * DAY) add(r, 'soon', `due ${r.next_step_due}`, 3, dayOf(r.next_step_due));
  }
  const person = (c) => {
    const d = v.drafts.find((x) => x.status === 'draft' && (x.org ?? v.people.find((p) => p.id === x.person)?.org) === c.org);
    const t = c.waiting && v.threads.find((x) => x.id === c.waiting.thread);
    const id = d?.person || t?.person || v.people.find((p) => p.org === c.org)?.id;
    const p = v.people.find((x) => x.id === id);
    return p ? { id: p.id, name: p.name, role: p.role || null, met: p.met || null } : null;
  };
  const cards = [...byOrg.values()].sort((x, y) => x.key[0] - y.key[0] || x.key[1] - y.key[1]).map((c) => ({ ...c, why: c.reasons.find((r) => r.why === ['overdue', 'follow-up', 'draft', 'soon'][c.key[0]]).why, detail: c.reasons.find((r) => r.why === ['overdue', 'follow-up', 'draft', 'soon'][c.key[0]]).detail, order: c.key[0], person: person(c) }));
  const count = (w) => cards.filter((c) => c.reasons.some((r) => r.why === w)).length;
  const stages = v.stages.map((s) => ({ ...s, count: all.filter((r) => r.stage === s.id).length }));
  return { cards, stages, total: all.length, counts: { overdue: count('overdue'), 'follow-up': count('follow-up'), draft: count('draft'), soon: count('soon') } };
}
const ONBOARDING_STAGES = [
  { id: 'invited', name: 'Invited', waits: 'owner' },
  { id: 'qr-sent', name: 'QR sent', waits: 'owner' },
  { id: 'uploads-in', name: 'Uploads in', waits: 'keeper' },
  { id: 'consent-recorded', name: 'Consent recorded', waits: 'keeper' },
  { id: 'designs-ready', name: 'Designs ready', waits: 'owner' },
  { id: 'design-picked', name: 'Design picked', waits: 'keeper' },
  { id: 'live', name: 'Live', waits: 'dinis' },
  { id: 'editing', name: 'Editing', waits: 'owner' },
  { id: 'paused', name: 'Paused', waits: 'dinis' },
];
const WAITS = ['owner', 'keeper', 'dinis'];
const MEMBER_STAGES = [
  { id: 'invited', name: 'Invited', waits: 'owner' },
  { id: 'key-in', name: 'Key received', waits: 'keeper' },
  { id: 'sealed', name: 'Vault sealed', waits: 'owner' },
  { id: 'opened', name: 'Vault opened', waits: 'keeper' },
  { id: 'paused', name: 'Paused', waits: 'dinis' },
];
const TRACKS = ['member'];
const stagesFor = (track) => (track === 'member' ? MEMBER_STAGES : ONBOARDING_STAGES);
const CASE_ID = /^(case-[0-9a-f]{6,16}|demo-\d{4})$/;
const DECISION_ID = /^[a-z0-9-]{1,32}$/;
const decisionKey = (d) => d?.id ?? d?.task ?? d?.org;
const BOARD_LAYOUT = 'board/1';
const boardLayout = (v) => v?.manifest?.layout === BOARD_LAYOUT;
const taskPath = (v, id) => v.board_paths?.tasks.get(id) || `${boardLayout(v) ? 'board' : 'crm'}/tasks/${id}.json`;
const decisionPath = (v, key) => v.board_paths?.decisions.get(key) || `${boardLayout(v) ? 'board' : 'crm'}/decisions/${key}.json`;
const decisionFor = (v, id) => (v.decisions || []).find((d) => decisionKey(d) === id) || null;
const DECISION_TITLE_MAX = 80;
const TITLE_IDS = [
  [/\b(?:org|person|case|demo)-[A-Za-z0-9]+/, (x) => `This title has a record id (${x}). Say what it is about in words.`],
  [/\btask\d{2,}\b/, (x) => `This title has a task id (${x}). Say what the task is in words.`],
  [/(?<![\w.:@-])(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{8}(?![\w-])/, (x) => `This title has a vault id (${x}). Say which vault in words, for example "the CRM team vault".`],
  [/\bsha256:[0-9a-f]*|\b[0-9a-f]{16,}\b/i, (x) => `This title has a fingerprint (${x}). Say whose key it is in words.`],
  [/\bcl-\d+\.[a-z][a-z0-9.-]*[a-z0-9]/, (x) => `This title has an agent name (${x}). Say what it does instead, for example "the QA check".`],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[A-Za-z0-9]/, (x) => `This title has an address (${x}). Say who in words.`],
  [/\b(?:crm|git|gh):\S+/, (x) => `This title has a link (${x}). Say what it points to in words.`],
];
function decisionTitleProblems(title) {
  const t = String(title ?? '').trim();
  if (!t) return ['Add a title: one short line in plain words saying what changes for a person.'];
  const e = [];
  if (t.length > DECISION_TITLE_MAX) e.push(`This title is ${t.length} characters; keep it under ${DECISION_TITLE_MAX}.`);
  for (const [re, say] of TITLE_IDS) { const m = re.exec(t); if (m) e.push(say(m[0])); }
  return e;
}
function checkDecision(v, d) {
  const e = [], where = `decision ${decisionKey(d) || '?'}`;
  if (!d || d.schema !== 'crm.decision/1') return [`${where}: not crm.decision/1`];
  if ([d.id, d.org, d.task].filter((x) => x != null).length !== 1) e.push(`${where}: needs exactly one of id (a decision on its own), org or task`);
  else if (d.id != null) { if (!PLAIN_ID.test(d.id)) e.push(`${where}: id is not a plain id`); }
  else if (d.task != null) { if (!known(v, 'task', d.task)) e.push(`${where}: no such task`); }
  else if (!v.orgs.some((o) => o.id === d.org)) e.push(`${where}: no such company`);
  if (!String(d.question || '').trim()) e.push(`${where}: no question`);
  if (d.parked_at != null && (!ISO.test(d.parked_at) || d.answer || d.closed)) e.push(`${where}: parked_at is an ISO time, on an open decision only`);
  if (!Array.isArray(d.options) || d.options.length < 2 || d.options.length > 6) e.push(`${where}: needs 2 to 6 options`);
  else for (const o of d.options) if (!o || !DECISION_ID.test(o.id || '') || !String(o.label || '').trim()) e.push(`${where}: an option needs an id and a label`);
  const ids = (d.options || []).map((o) => o?.id);
  if (new Set(ids).size !== ids.length) e.push(`${where}: repeated option id`);
  if (d.recommendation != null && !ids.includes(d.recommendation)) e.push(`${where}: the recommendation is not an option`);
  if (d.context != null && !Array.isArray(d.context)) e.push(`${where}: context must be a list`);
  if (d.blocks != null && !Array.isArray(d.blocks)) e.push(`${where}: blocks must be a list`);
  if (d.due != null && decisionDueAt(d) == null) e.push(`${where}: due must be yyyy-mm-dd or an ISO time`);
  if (d.answer != null && (!ids.includes(d.answer.option) || !ISO.test(d.answer.at || '') || !d.answer.by)) e.push(`${where}: the answer needs an option, by and at`);
  if (d.answer?.source != null && (!String(d.answer.source.words || '').trim() || !SESSION_LINK.test(d.answer.source.session || ''))) e.push(`${where}: an answer's source needs the words and a session link`);
  if (d.priority != null) e.push(...priorityProblems(d.priority).map((m) => `${where}: priority ${m}`));
  if (d.if_you_wait != null && typeof d.if_you_wait !== 'string') e.push(`${where}: if_you_wait must be text`);
  if (d.one_way != null && typeof d.one_way !== 'boolean') e.push(`${where}: one_way must be true or false`);
  if (d.checked_on != null && !DAYISO.test(d.checked_on)) e.push(`${where}: checked_on must be yyyy-mm-dd`);
  if (d.closed != null) {
    const c = d.closed;
    if (d.answer != null) e.push(`${where}: answered and closed; a decision is one or the other`);
    if (!DECISION_CLOSE_REASONS.includes(c?.reason)) e.push(`${where}: closed needs a reason (${DECISION_CLOSE_REASONS.join(', ')})`);
    if (c?.reason === 'merged' && !intoOk(v, c.into, decisionKey(d))) e.push(`${where}: merged into a decision that does not exist`);
    if (!c?.by || !ISO.test(c?.at || '')) e.push(`${where}: closed needs by and at`);
  }
  return e;
}
const SESSION_LINK = /^https:\/\/claude\.ai\/code\/session_[A-Za-z0-9]+$/;
function priorityProblems(pr) {
  if (!pr || typeof pr !== 'object' || Array.isArray(pr)) return ['is not { by, words, at, ref }'];
  const e = [];
  for (const k of Object.keys(pr)) if (!['by', 'words', 'at', 'ref'].includes(k)) e.push(`field ${k} is not allowed`);
  if (!String(pr.by || '').trim()) e.push('needs by (the decider, in his own words)');
  if (!String(pr.words || '').trim() || String(pr.words).length > 500) e.push('needs the words quoted (up to 500 characters)');
  if (!ISO.test(pr.at || '')) e.push('at is not an ISO time');
  if (!(SESSION_LINK.test(pr.ref || '') || parseRef(pr.ref))) e.push('ref is not a session link or a crm:, git:, gh: or vault: ref');
  return e;
}
const DECISION_CLOSE_REASONS = ['stale', 'merged', 'withdrawn'];
function intoOk(v, into, self) {
  if (!into || into === self) return false;
  const r = parseRef(into);
  if (r) return r.kind === 'crm' && r.type === 'decision' && (r.vault !== v.vault_id || (r.id !== self && !!decisionFor(v, r.id)));
  return !!decisionFor(v, into);
}
const decisionDueAt = (d) => (d?.due == null ? null : DAYISO.test(d.due) ? Date.parse(d.due + 'T23:59:59Z') : ISO.test(d.due) ? Date.parse(d.due) : null);
const TASK_STAGES = [
  { id: 'asked', name: 'Asked' }, { id: 'accepted', name: 'Accepted' }, { id: 'working', name: 'Working' },
  { id: 'waiting', name: 'Waiting' }, { id: 'done', name: 'Done' }, { id: 'parked', name: 'Parked' },
];
const DONE_WHEN_KINDS = ['clicked', 'visited', 'vault_created', 'mark_done'];
function doneWhenProblems(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return ['is not an object'];
  const e = [];
  for (const k of Object.keys(d)) if (!['kind', 'target'].includes(k)) e.push(`field ${k} is not allowed`);
  if (!DONE_WHEN_KINDS.includes(d.kind)) e.push(`kind is not one of ${DONE_WHEN_KINDS.join(', ')}`);
  else if (d.kind === 'clicked' && !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(d.target || '')) e.push('target is not a button id');
  else if (d.kind === 'visited' && !/^#\/[A-Za-z0-9/_.-]{0,120}$/.test(d.target || '')) e.push('target is not a route (#/...)');
  else if (['vault_created', 'mark_done'].includes(d.kind) && d.target != null) e.push(`${d.kind} takes no target`);
  return e;
}
function checkTask(v, t) {
  const e = [], at = `task ${t?.id ?? '?'}:`;
  if (!t || t.schema !== 'crm.task/1') return [`${at} schema is not crm.task/1`];
  if (!PLAIN_ID.test(t.id || '')) e.push(`${at} id is not a plain id`);
  if (!String(t.title || '').trim()) e.push(`${at} no title`);
  if (!TASK_STAGES.some((s) => s.id === t.stage)) e.push(`${at} unknown stage ${t.stage}`);
  if (typeof t.owner !== 'string' || !t.owner) e.push(`${at} no owner`);
  if (t.about != null && !v.orgs.some((o) => o.id === t.about)) e.push(`${at} no such company ${t.about}`);
  if (t.waiting_on != null && typeof t.waiting_on !== 'string') e.push(`${at} waiting_on is not text`);
  if (t.next_step != null && typeof t.next_step !== 'string') e.push(`${at} next_step is not text`);
  if (t.next_step_due != null && !DAYISO.test(t.next_step_due)) e.push(`${at} next_step_due is not yyyy-mm-dd`);
  if (!ISO.test(t.updated_at || '')) e.push(`${at} updated_at is not an ISO time`);
  if (t.initiative != null && !known(v, 'initiative', t.initiative)) e.push(`${at} no such initiative ${t.initiative}`);
  if (t.owner_id != null && !v.people.some((p) => p.id === t.owner_id)) e.push(`${at} owner_id ${t.owner_id} is no person here`);
  if (t.scheduled_for != null && !DAYISH.test(t.scheduled_for)) e.push(`${at} scheduled_for is not yyyy-mm-dd or an ISO time`);
  if (t.done_when != null) e.push(...doneWhenProblems(t.done_when).map((m) => `${at} done_when ${m}`));
  e.push(...taggedErrors(v, t.tagged, at));
  if (t.history != null && (!Array.isArray(t.history) || t.history.some((h) => !TASK_STAGES.some((s) => s.id === h?.stage) || !ISO.test(h?.at || '') || !h?.by))) e.push(`${at} history needs stage, at and by on every line`);
  return e;
}
const taggedErrors = (v, tagged, at) => (tagged == null ? [] : !Array.isArray(tagged) ? [`${at} tagged is not a list`] : tagged.filter((id) => !v.people.some((p) => p.id === id)).map((id) => `${at} tagged ${id} is no person here`));
function taskFile(v, { id, title, stage = 'asked', owner, about = null, waiting_on = '', next_step = '', next_step_due = '', at, was = '', by = '', by_id = '', initiative, owner_id, scheduled_for, tagged, refs, done_when }) {
  at = ISO.test(at || '') ? isoSeconds(at) : at;
  const old = (v.tasks || []).find((t) => t.id === id) || null;
  const keep = (x, k) => (x === undefined ? old?.[k] : x || undefined);
  const ini = keep(initiative, 'initiative'), oid = keep(owner_id, 'owner_id'), when = keep(scheduled_for, 'scheduled_for'), tg = tagged === undefined ? old?.tagged : tagged, rf = refs === undefined ? old?.refs : refs;
  const dw = done_when === undefined ? old?.done_when : done_when;
  const moved = !old || old.stage !== stage || old.owner !== owner;
  const history = [...(old?.history || []), ...(moved ? [{ stage, owner, at, by: by || owner, ...(by_id ? { by_id } : {}) }] : [])];
  const t = { schema: 'crm.task/1', id, title: String(title ?? old?.title ?? '').trim(), stage, owner, ...(oid ? { owner_id: oid } : {}), ...(about ? { about } : {}), ...(ini ? { initiative: ini } : {}),
    ...(stage === 'waiting' && String(waiting_on).trim() ? { waiting_on: String(waiting_on).trim() } : {}),
    ...(String(next_step).trim() ? { next_step: String(next_step).trim() } : {}), ...(next_step_due ? { next_step_due } : {}),
    ...(when ? { scheduled_for: when } : {}), ...(tg?.length ? { tagged: [...new Set(tg)] } : {}), ...(rf?.length ? { refs: [...new Set(rf)] } : {}),
    ...(dw != null ? { done_when: dw } : {}), created_at: old?.created_at || at, updated_at: at, ...(was || old?.was ? { was: was || old.was } : {}), history };
  const errors = checkTask(v, t);
  if (errors.length) throw new Error(errors.join('; '));
  return [{ path: taskPath(v, id), record: t, text: JSON.stringify(t, null, 2) + '\n' }];
}
function boardTaskFields(v, o, l) {
  const name = (v.stages.find((s) => s.id === l.stage)?.name || '').trim(), wait = /^waiting on\s+(.+)$/i.exec(name);
  const stage = wait ? 'waiting' : BOARD_STAGE_MAP[l.stage] || TASK_STAGES.find((s) => s.name.toLowerCase() === name.toLowerCase())?.id || null;
  return { title: String(o.name || '').replace(/^task:\s*/i, '').trim() || o.id, stage, waiting_on: wait ? wait[1].trim() : stage === 'waiting' ? 'Dinis' : '' };
}
function taskFromBoardItem(v, orgId, { at, id = orgId } = {}) {
  const o = v.orgs.find((x) => x.id === orgId);
  if (!o) throw new Error(`no such company ${orgId}`);
  const l = v.leads.find((x) => x.org === orgId) || {};
  if (v.people.some((p) => p.org === orgId) || (v.actions || []).some((a) => a.org === orgId) || v.links.some((k) => k.org === orgId))
    throw new Error(`${orgId} has people, actions or links: it is a company, not a task`);
  const { title, stage, waiting_on } = boardTaskFields(v, o, l);
  if (!stage) throw new Error(`${orgId}: stage ${l.stage ?? 'missing'} has no task stage`);
  const tv = { ...v, tasks: [...(v.tasks || []).filter((t) => t.id !== id)] };
  const files = taskFile(tv, { id, title, stage, owner: l.owner || o.added_by || '', waiting_on, next_step: l.next_step || '', next_step_due: l.next_step_due || '', at, was: id !== orgId ? orgId : '', refs: Array.isArray(l.refs) ? l.refs : undefined });
  files[0].record.created_at = o.added_at || at; files[0].text = JSON.stringify(files[0].record, null, 2) + '\n';
  const d = decisionFor(v, orgId), remove = [orgPath(v, orgId), `crm/leads/${orgId}.json`];
  if (d) { const { org: _, ...rest } = d, nd = { ...rest, task: id }; files.push({ path: decisionPath(v, id), record: nd, text: JSON.stringify(nd, null, 2) + '\n' }); if (id !== orgId) remove.push(v.board_paths?.decisions.get(orgId) || `crm/decisions/${orgId}.json`); }
  return { files, remove };
}
const BOARD_STAGE_MAP = { new: 'asked', contacted: 'accepted', talking: 'working', proposal: 'waiting', won: 'done', parked: 'parked' };
const PAGE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const COMMENT_KINDS = ['comment', 'blocker', 'call', 'resolved', 'challenge'];
const CHALLENGE_TARGETS = ['decision', 'task', 'page'];
const COMMENT_TARGETS = ['lead', 'task', 'initiative', 'decision', 'page'];
const INITIATIVE_STAGES = [{ id: 'open', name: 'Open' }, { id: 'done', name: 'Done' }, { id: 'parked', name: 'Parked' }];
const targetExists = (v, on) => on?.type === 'lead' ? v.orgs.some((o) => o.id === on.id)
  : on?.type === 'task' ? known(v, 'task', on.id)
  : on?.type === 'initiative' ? known(v, 'initiative', on.id)
  : on?.type === 'decision' ? !!decisionFor(v, on.id)
  : on?.type === 'page' ? PAGE_ID.test(on.id || '') : false;
function checkComment(v, c) {
  const e = [], at = `comment ${c?.id ?? '?'}:`;
  if (!c || c.schema !== 'crm.comment/1') return [`${at} schema is not crm.comment/1`];
  if (!PLAIN_ID.test(c.id || '')) e.push(`${at} id is not a plain id`);
  if (!COMMENT_TARGETS.includes(c.on?.type)) e.push(`${at} on.type is not ${COMMENT_TARGETS.join(', ')}`);
  else if (!targetExists(v, c.on)) e.push(`${at} no such ${c.on.type} ${c.on.id}`);
  if (!COMMENT_KINDS.includes(c.kind)) e.push(`${at} kind is not ${COMMENT_KINDS.join(', ')}`);
  if (typeof c.text !== 'string' || !c.text.trim() || c.text.length > 2000) e.push(`${at} text must be 1 to 2000 characters`);
  if (!c.by) e.push(`${at} no by`);
  if (c.by_id != null && !v.people.some((p) => p.id === c.by_id)) e.push(`${at} by_id ${c.by_id} is no person here`);
  if (!ISO.test(c.at || '')) e.push(`${at} at is not an ISO time`);
  e.push(...taggedErrors(v, c.tagged, at));
  const parent = c.reply_to != null ? [...(v.comments || []), ...(v.gone?.comment || [])].find((x) => x.id === c.reply_to) : null;
  if (c.reply_to != null && !parent) e.push(`${at} no comment ${c.reply_to} to reply to`);
  if (parent && (parent.on?.type !== c.on?.type || parent.on?.id !== c.on?.id)) e.push(`${at} replies to a comment on something else`);
  if (c.kind === 'resolved' && (!parent || !['blocker', 'call', 'challenge'].includes(parent.kind))) e.push(`${at} resolved must reply to a blocker, a call or a challenge`);
  if (c.kind === 'challenge' && !CHALLENGE_TARGETS.includes(c.on?.type)) e.push(`${at} A challenge can only be on a decision, a task or a page.`);
  if (c.kind === 'challenge' && c.reply_to != null) e.push(`${at} A challenge starts its own thread; it cannot be a reply to another comment.`);
  if (c.kind === 'call' && !(Array.isArray(c.call?.with) && c.call.with.length)) e.push(`${at} a call needs call.with`);
  if (c.call != null) {
    e.push(...taggedErrors(v, c.call.with, `${at} call.with:`).map((x) => x.replace(' tagged ', ' ')));
    if (c.call.slots != null && (!Array.isArray(c.call.slots) || c.call.slots.some((t) => !ISO.test(t || '')))) e.push(`${at} call.slots must be ISO times`);
    if (c.call.booked != null && !ISO.test(c.call.booked)) e.push(`${at} call.booked is not an ISO time`);
  }
  if (c.history != null && (!Array.isArray(c.history) || c.history.some((h) => !ISO.test(h?.at || '') || !h?.by || !CHANGES.includes(h?.change)))) e.push(`${at} history needs at, by and change on every line`);
  return e;
}
function checkInitiative(v, i) {
  const e = [], at = `initiative ${i?.id ?? '?'}:`;
  if (!i || i.schema !== 'crm.initiative/1') return [`${at} schema is not crm.initiative/1`];
  if (!PLAIN_ID.test(i.id || '')) e.push(`${at} id is not a plain id`);
  if (!String(i.title || '').trim()) e.push(`${at} no title`);
  if (typeof i.owner !== 'string' || !i.owner) e.push(`${at} no owner`);
  if (i.owner_id != null && !v.people.some((p) => p.id === i.owner_id)) e.push(`${at} owner_id ${i.owner_id} is no person here`);
  if (!INITIATIVE_STAGES.some((s) => s.id === i.stage)) e.push(`${at} unknown stage ${i.stage}`);
  e.push(...taggedErrors(v, i.tagged, at));
  if (!ISO.test(i.updated_at || '')) e.push(`${at} updated_at is not an ISO time`);
  if (i.history != null && (!Array.isArray(i.history) || i.history.some((h) => !ISO.test(h?.at || '') || !h?.by || !CHANGES.includes(h?.change)))) e.push(`${at} history needs at, by and change on every line`);
  return e;
}
const CHANGES = ['edit', 'deleted', 'restored', 'claimed'];
const isGone = (r) => !!(r && typeof r === 'object' && r.deleted && typeof r.deleted === 'object');
const live = (v, type) => (type === 'task' ? v.tasks : type === 'initiative' ? v.initiatives : type === 'comment' ? v.comments : null) || [];
const goneRecord = (v, type, id) => (v.gone?.[type] || []).find((x) => x.id === id) || null;
const known = (v, type, id) => live(v, type).some((x) => x.id === id) || !!goneRecord(v, type, id);
function line(type, r, { at, by, by_id = '', by_fp = '', change, fields = [] }) {
  return { ...(type === 'task' ? { stage: r.stage, owner: r.owner } : {}), at, by, ...(by_id ? { by_id } : {}), ...(by_fp ? { by_fp } : {}), change, ...(fields.length ? { fields } : {}) };
}
function who(by, at, by_id = '') {
  if (!String(by || '').trim()) throw new Error('say who you are first (your name)');
  if (!ISO.test(at || '')) throw new Error('needs the time, as an ISO time');
  return { by: String(by).trim(), at: isoSeconds(at), ...(String(by_id || '').trim() ? { by_id: String(by_id).trim() } : {}) };
}
const st = (list, terminal = []) => list.map((s) => ({ id: s.id, name: s.name, ...(s.waits ? { waits: s.waits } : {}), ...(terminal.includes(s.id) ? { terminal: true } : {}) }));
const REF_TYPES = ['org', 'lead', 'person', 'task', 'decision', 'initiative', 'comment', 'onboarding', 'action', 'link', 'key'];
const REF_RE = {
  crm: /^crm:([a-z0-9]{4,32})\/([a-z]+)\/([A-Za-z0-9][A-Za-z0-9_-]{0,63})$/,
  git: /^git:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)@([0-9a-f]{7,40})$/,
  gh: /^gh:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_./-]+?)(?:#([A-Za-z0-9_.-]{1,80}))?$/,
  vault: /^vault:([a-z0-9]{4,32})\/([A-Za-z0-9_][A-Za-z0-9_./-]{0,200})$/,
};
function parseRef(s) {
  const t = String(s || '').trim();
  let m;
  if ((m = REF_RE.crm.exec(t)) && REF_TYPES.includes(m[2])) return { kind: 'crm', vault: m[1], type: m[2], id: m[3] };
  if ((m = REF_RE.git.exec(t))) return { kind: 'git', owner: m[1], repo: m[2], sha: m[3] };
  if ((m = REF_RE.gh.exec(t)) && !m[3].includes('..')) return { kind: 'gh', owner: m[1], repo: m[2], path: m[3].replace(/\/$/, ''), ...(m[4] ? { anchor: m[4] } : {}) };
  if ((m = REF_RE.vault.exec(t)) && !m[2].includes('..')) return { kind: 'vault', vault: m[1], path: m[2] };
  return null;
}
const PRIVATE_SUFFIXES = ['localhost', 'local', 'internal', 'lan', 'home.arpa', 'localdomain', 'intranet', 'corp'];
function publicHost(h) {
  const n = String(h || '').toLowerCase().replace(/\.$/, '');
  if (!n || n.startsWith('[') || n.includes(':') || /^[\d.]+$/.test(n) || /^(0x[0-9a-f]+|\d+)(\.(0x[0-9a-f]+|\d+))*$/.test(n)) return false;
  if (PRIVATE_SUFFIXES.some((x) => n === x || n.endsWith('.' + x))) return false;
  return n.includes('.');
}
function parseHttpsRef(s) {
  const t = String(s ?? '');
  if (!t.startsWith('https://') || t.length > HTTPS_REF_MAX || /[^\x21-\x7e]|["'<>`\\]/.test(t)) return null;
  let u; try { u = new URL(t); } catch { return null; }
  if (u.protocol !== 'https:' || !u.hostname || u.username || u.password || !publicHost(u.hostname)) return null;
  return { kind: 'https', url: u.href, host: u.hostname };
}
const parseRecordRef = (s) => parseRef(s) || parseHttpsRef(s);
function refExists(v, ref) {
  const r = typeof ref === 'string' ? parseRef(ref) : ref;
  if (!r || r.kind !== 'crm' || !v.vault_id || r.vault !== v.vault_id) return null;
  const has = { org: () => v.orgs.some((o) => o.id === r.id), lead: () => v.leads.some((l) => l.org === r.id), person: () => v.people.some((p) => p.id === r.id),
    task: () => known(v, 'task', r.id), decision: () => !!decisionFor(v, r.id), initiative: () => known(v, 'initiative', r.id),
    comment: () => (v.comments || []).some((c) => c.id === r.id), onboarding: () => (v.onboarding || []).some((o) => o.case === r.id),
    action: () => (v.actions || []).some((a) => a.id === r.id), link: () => v.links.some((k) => k.thread === r.id), key: () => (v.keys || []).some((k) => k.person === r.id) };
  return has[r.type]();
}
function refsWarnings(v) {
  const w = [], kinds = [['lead', v.leads, (x) => x.org], ['task', v.tasks, (x) => x.id], ['initiative', v.initiatives, (x) => x.id], ['decision', v.decisions, (x) => x.task ?? x.org], ['comment', v.comments, (x) => x.id]];
  for (const [kind, list, key] of kinds) for (const x of list || []) {
    if (x?.refs == null) continue;
    if (!Array.isArray(x.refs)) { w.push(`${kind} ${key(x)}: refs is not a list`); continue; }
    for (const s of x.refs) { const r = parseRecordRef(s); if (!r) w.push(`${kind} ${key(x)}: ${JSON.stringify(String(s).slice(0, 80))} is not a ref (crm:, git:, gh:, vault: or an https link)`); else if (refExists(v, r) === false) w.push(`${kind} ${key(x)}: ${s} names no record in this vault`); }
  }
  return w;
}
const VOUCH_SCOPES = ['seal', 'sign', 'member', 'vouch'];
const VOUCH_KINDS = ['person', 'agent'];
function trustRootErrors(r) {
  const e = [];
  if (typeof r !== 'object' || Array.isArray(r)) return ['manifest: trust_root is not an object'];
  if (!FPK.test(r.fp || '')) e.push('manifest: trust_root.fp is not a signing fingerprint');
  if (!K1.test(r.code || '')) e.push('manifest: trust_root.code is not a key code');
  return e;
}
function checkVouch(v, x) {
  const e = [], at = `vouch ${x?.fp ?? '?'}:`;
  if (!x || x.schema !== 'crm.vouch/1') return [`${at} schema is not crm.vouch/1`];
  if (!FPK.test(x.fp || '') || !FPK.test(x.enc_fp || '') || !K1.test(x.code || '')) e.push(`${at} not a key in its shape`);
  if (x.fp && x.fp === x.enc_fp) e.push(`${at} fp and enc_fp are the same: fp is the SIGNING fingerprint`);
  if (!v.people.some((p) => p.id === x.person)) e.push(`${at} no such person ${x.person}`);
  if (x.kind === 'human') e.push(`${at} kind human is now person`);
  else if (!VOUCH_KINDS.includes(x.kind)) e.push(`${at} kind is not person or agent`);
  if (!['verified', 'trusted'].includes(x.level)) e.push(`${at} level is not verified or trusted`);
  if (!Array.isArray(x.scope) || x.scope.some((s) => !VOUCH_SCOPES.includes(s))) e.push(`${at} scope is not a list of ${VOUCH_SCOPES.join(', ')}`);
  if (x.source != null && !parseRef(x.source)) e.push(`${at} source is not a ref`);
  if (!x.verified_by) e.push(`${at} no verified_by`);
  if (!ISO.test(x.at || '')) e.push(`${at} at is not an ISO time`);
  if (!K1.test(x.verifier || '') || !FPK.test(x.verifier_fp || '')) e.push(`${at} needs the voucher's own key`);
  if (x.verifier_fp && x.verifier_fp === x.fp) e.push(`${at} a key cannot vouch for itself`);
  if (x.revoked_at != null && !ISO.test(x.revoked_at)) e.push(`${at} revoked_at is not an ISO time`);
  if (typeof x.sig !== 'string' || !x.sig) e.push(`${at} not signed`);
  return e;
}
const PERSON_KEY_KINDS = ['browser', 'ios'];

// The record schemas this library reads and checks (JSON Schema for each: crm/model/schemas/<id with - for />.json).
const SCHEMA_IDS = ["crm.vault/1","crm.org/1","crm.person/1","crm.stages/1","crm.lead/1","crm.link/1","crm.action/1","crm.key/1","crm.onboarding/1","crm.task/1","crm.initiative/1","crm.comment/1","crm.decision/1","crm.holders/1"];

for (const x of [STAGES, SCHEMA_IDS, KINDS, ACTION_KINDS, FOLLOW_UP_DAYS]) if (typeof x === 'object') { for (const y of x) if (typeof y === 'object') Object.freeze(y); Object.freeze(x); }

export { STAGES, SCHEMA_IDS, KINDS, ACTION_KINDS, FOLLOW_UP_DAYS, readVault as parseVaultFiles, checkCrm, crmWarnings, leadBoard, followUps, company, contacts, timeline, theDay };
