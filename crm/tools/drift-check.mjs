#!/usr/bin/env node
// CRM drift check (cl-1.crm.ontologist, 1 Dec 2026; org-task0015). No dependencies; read only. Apache-2.0.
//   node crm/tools/drift-check.mjs [--model <crm.mjs>] [--sources <repo root>] [--gmail <Email Cell clone>] [--ios <app folder>]
//        [--vault <vault folder>]
// Defaults: the model beside this file (crm/model/crm.mjs), its schemas (crm/model/schemas/) and this repository as sources.
// Also exported as driftCheck() for crm/tests/drift.test.mjs. The ontology's notes: Site__Agent__Ontologist,
// site/factory/dinis-cruz/cl-1/cl-1.crm.ontologist/ontology/.
// 1. model: the model's exported vocabularies against the schemas (crm/model/schemas/*.json).
// 2. sources: every schema name written in the site, the vault app (and the Gmail tool and iOS, if given) is one the
//    ontology knows, and no consumer keeps its own list of manifest schemas.
// 3. vault: every record in a vault folder against its schema (as warnings: the reader is looser than the writers).
// Exit 1 on drift in 1 or 2; vault findings are reported, never fail the run. Prints no record values but ids.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..', '..'), SCHEMAS = join(ROOT, 'crm', 'model', 'schemas');
const schemas = Object.fromEntries(readdirSync(SCHEMAS).filter((n) => n.endsWith('.json')).map((n) => { const s = JSON.parse(readFileSync(join(SCHEMAS, n), 'utf8')); return [s.title, s]; }));
// Schema names used in the project but outside the ontology so far: agent files, admin pages, the twin, the vault app's demo.
const KNOWN_OUTSIDE = ['crm.agent/1', 'crm.admin.team/1', 'crm.vault-app.demo/1', 'crm.proposal/1', 'demo.twin/1', 'crm.experiments/1', 'crm.page-feedback/1'];  // crm.experiments/1: the site's own list of experiments (crm/site/experiments.json, R13), not a vault record; crm.page-feedback/1: P2b's words about a page, written only to the feedback vault (crm/site/page-feedback.mjs), never to a CRM vault
const known = new Set([...Object.keys(schemas), ...Object.values(schemas).flatMap((s) => s['x-crm'].read_as_same), ...KNOWN_OUTSIDE]);

// Every time a record says something happened (fields named at or *_at), with its field path, two levels deep. A deadline
// (due, needed_by, scheduled_for, next_step_due) is meant to be in the future, so it is not read here.
function timesIn(rec, pre = '', depth = 0, out = []) {
  if (!rec || typeof rec !== 'object' || depth > 2) return out;
  for (const [k, x] of Object.entries(rec)) {
    if (typeof x === 'string' && /^(at|[a-z_]+_at)$/.test(k) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z$/.test(x)) out.push([pre + k, x]);
    else if (x && typeof x === 'object') timesIn(x, `${pre}${k}.`, depth + 1, out);
  }
  return out;
}
export async function driftCheck({ model = join(ROOT, 'crm', 'model', 'crm.mjs'), sources = ROOT, gmail = null, ios = null, vault = null, keys = [], vault_id = null, git = null } = {}) {
const drift = [], notes = [], found = [];

// ---------- 1. model ----------
const same = (what, a, b) => { const x = JSON.stringify([...a].sort()), y = JSON.stringify([...b].sort()); if (x !== y) drift.push(`${what}: model ${x} but ontology ${y}`); };
const P = (name) => schemas[name].properties;
if (model) {
  const m = await import(pathToFileURL(model).href);
  same('company kinds (KINDS)', m.KINDS, P('crm.org/1').kind.enum);
  same('action kinds (ACTION_KINDS)', m.ACTION_KINDS, P('crm.action/1').kind.enum);
  same('person types (PERSON_TYPES)', m.PERSON_TYPES, P('crm.person/1').type.enum);
  same('default stages (STAGES)', m.STAGES.map((s) => s.id), P('crm.stages/1').stages['x-default']);
  same('sections (SECTIONS)', m.SECTIONS.map((s) => s.id), P('crm.vault/1').sections.items.properties.id['x-known']);
  same('onboarding steps (ONBOARDING_STAGES)', m.ONBOARDING_STAGES.map((s) => s.id), P('crm.onboarding/1').stage['x-site-owner-track']);
  same('member steps (MEMBER_STAGES)', m.MEMBER_STAGES.map((s) => s.id), P('crm.onboarding/1').stage['x-member-track']);
  same('waits (WAITS)', m.WAITS, P('crm.onboarding/1').waits.enum);
  if (m.TEAM_KINDS) same('team member kinds (TEAM_KINDS)', m.TEAM_KINDS, P('crm.team-member/1').kind.enum);
  if (m.VOUCH_KINDS) same('vouch kinds (VOUCH_KINDS)', m.VOUCH_KINDS, P('crm.vouch/1').kind.enum);
  if (m.VAULT_ACCESS) { same('vault access (VAULT_ACCESS)', m.VAULT_ACCESS, P('crm.vault/1').access.enum); same('holder kinds (HOLDER_KINDS)', m.HOLDER_KINDS, P('crm.holders/1').holders.items.properties.kind.enum); }
  if (m.VAULT_SCHEMAS) same('CRM manifest schemas (VAULT_SCHEMAS, writable)', Object.keys(m.VAULT_SCHEMAS).filter((s) => m.VAULT_SCHEMAS[s].writable), P('crm.vault/1').schema.enum);
  else notes.push('model has no VAULT_SCHEMAS yet (reader checks not landed)');
  if (m.COMMENT_KINDS) {
    same('comment kinds (COMMENT_KINDS)', m.COMMENT_KINDS, P('crm.comment/1').kind.enum);
    same('comment targets (COMMENT_TARGETS)', m.COMMENT_TARGETS, P('crm.comment/1').on.properties.type.enum);
    same('initiative stages (INITIATIVE_STAGES)', m.INITIATIVE_STAGES.map((s) => s.id), P('crm.initiative/1').stage.enum);
  }
  // Flows (org-task0045): crm/model/flows/<id>.json must be FLOWS as built (node crm/scripts/build-flows.mjs), and every
  // state a flow names must be one of the model's own lists where it draws from one.
  if (m.FLOWS) {
    const dir = join(ROOT, 'crm', 'model', 'flows'), files = existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.json')) : [];
    for (const f of m.FLOWS) {
      const p = join(dir, f.id + '.json');
      if (!existsSync(p)) drift.push(`flow ${f.id}: crm/model/flows/${f.id}.json is missing (run node crm/scripts/build-flows.mjs)`);
      else if (readFileSync(p, 'utf8') !== JSON.stringify(f, null, 2) + '\n') drift.push(`flow ${f.id}: crm/model/flows/${f.id}.json differs from FLOWS (run node crm/scripts/build-flows.mjs)`);
      const ids = new Set(f.states.map((s) => s.id));
      for (const t of f.transitions) for (const x of [t.from, t.to]) if (x != null && x !== '*' && !ids.has(x) && !/ /.test(x)) drift.push(`flow ${f.id}: a move names state ${x}, which the flow does not have`);
    }
    for (const n of files) if (!m.FLOWS.some((f) => f.id + '.json' === n)) drift.push(`flow file crm/model/flows/${n} has no flow in FLOWS`);
  }
  // Agent views (org-task0045 part 2): every menu section has a view, or is listed in VIEW_EXEMPT with its reason.
  if (m.VIEW_PAGES && m.SECTIONS) for (const sct of m.SECTIONS) if (!m.VIEW_PAGES.includes(sct.id) && !(m.VIEW_EXEMPT && sct.id in m.VIEW_EXEMPT)) drift.push(`page ${sct.id}: no agent view (add it to VIEW_PAGES, or to VIEW_EXEMPT with a reason)`);
  // Ids (org-task0045 part 3): a repository's docs/objectives.json must check out.
  // Page workflows (crm.page-workflow/1) live in the repository: crm/admin/page-workflows/<page>.json, its .md beside it.
  const pwDir = sources && join(sources, 'crm', 'admin', 'page-workflows');
  if (m.checkPageWorkflow && pwDir && existsSync(pwDir)) for (const n of readdirSync(pwDir).filter((x) => x.endsWith('.json'))) {
    const at = `crm/admin/page-workflows/${n}`; let pw = null;
    try { pw = JSON.parse(readFileSync(join(pwDir, n), 'utf8')); } catch { drift.push(`${at}: not JSON`); continue; }
    for (const e of m.checkPageWorkflow(pw)) drift.push(`${at}: ${e}`);
    if (schemas['crm.page-workflow/1']) for (const e of validate(schemas['crm.page-workflow/1'], pw)) drift.push(`${at}: ${e}`);
    if (pw.page + '.json' !== n) drift.push(`${at}: page ${pw.page} is not its file name`);
    // A record with no level shows "UX level not set" on its agent view (sherpa's walk 08): say so here, as a note, since the
    // level is the owner's judgement and is never filled in for them.
    if (pw.ux_level == null) notes.push(`warning: ${at}: no ux_level (its agent view says "UX level not set"; the record's owner sets it)`);
    if (!existsSync(join(pwDir, n.replace(/\.json$/, '.md')))) drift.push(`${at}: no ${n.replace(/\.json$/, '.md')} beside it`);
  }
  // Recipients (crm.recipient/1): public keys on the site to seal hand-overs to. Both fingerprints are recomputed here.
  const rDir = sources && join(sources, 'site', 'data', 'recipients');
  if (m.checkRecipient && rDir && existsSync(rDir)) for (const n of readdirSync(rDir).filter((x) => x.endsWith('.json'))) {
    const at = `site/data/recipients/${n}`; let r = null;
    try { r = JSON.parse(readFileSync(join(rDir, n), 'utf8')); } catch { drift.push(`${at}: not JSON`); continue; }
    for (const e of m.checkRecipient(r)) drift.push(`${at}: ${e}`);
    for (const [k, f] of [['encrypt', 'fingerprint'], ['sign', 'signing_fingerprint']]) if (r[k] && r[f]) {
      const fp = 'sha256:' + createHash('sha256').update(Buffer.from(m.pemDer(r[k]), 'base64')).digest('hex').slice(0, 16);
      if (fp !== r[f]) drift.push(`${at}: ${f} ${r[f]} does not match its ${k} key (${fp})`);
    }
    if (r.agent && n !== r.agent.split('@')[0] + '.json') drift.push(`${at}: not named after its agent (${r.agent.split('@')[0]}.json)`);
  }
  // The team page's profiles (crm.team-member/1, org-task0090): site/data/team/<id>.json.
  const tDir = sources && join(sources, 'site', 'data', 'team');
  if (m.checkTeamMember && tDir && existsSync(tDir)) for (const n of readdirSync(tDir).filter((x) => x.endsWith('.json'))) {
    const at = `site/data/team/${n}`; let t = null;
    try { t = JSON.parse(readFileSync(join(tDir, n), 'utf8')); } catch { drift.push(`${at}: not JSON`); continue; }
    for (const e of m.checkTeamMember(t)) drift.push(`${at}: ${e}`);
    if (t.id && n !== t.id + '.json') drift.push(`${at}: not named after its id (${t.id}.json)`);
    if (t.picture && typeof t.picture.file === 'string' && !/\.\./.test(t.picture.file)) {
      const pf = join(tDir, t.picture.file);
      if (!existsSync(pf)) drift.push(`${at}: picture ${t.picture.file} is not there`);
      else if (m.unsafeSvg && m.unsafeSvg(readFileSync(pf, 'utf8'))) drift.push(`${at}: picture ${t.picture.file} holds script: refused`);
    }
  }
  // For you (crm.for-you/1, crm.for-you.index/1): what waits for each browser, sealed, under site/app/for/.
  const fyDir = sources && join(sources, 'site', 'app', 'for');
  if (m.checkForYou && fyDir && existsSync(fyDir)) for (const n of readdirSync(fyDir)) {
    const f = join(fyDir, n, 'index.json'); if (!/^sha256-[0-9a-f]{16}$/.test(n) || !existsSync(f)) continue;
    let x = null; try { x = JSON.parse(readFileSync(f, 'utf8')); } catch { drift.push(`site/app/for/${n}/index.json: not JSON`); continue; }
    for (const e of m.checkForYou(x)) drift.push(`site/app/for/${n}/index.json: ${e}`);
  }
  if (m.checkObjectives && sources) { const p = join(sources, 'docs', 'objectives.json'); if (existsSync(p)) { let doc = null; try { doc = JSON.parse(readFileSync(p, 'utf8')); } catch { drift.push('docs/objectives.json is not JSON'); } if (doc) for (const e of m.checkObjectives(doc)) drift.push(`docs/objectives.json: ${e}`); } }
  // Admin and public page views (org-task0046): once the build writes them (site/admin/index.json exists), every page in
  // ADMIN_VIEW_PAGES with an index.html, and every article, needs an index.json that is crm.view/1 for that page.
  if (m.ADMIN_VIEW_PAGES && sources && existsSync(join(sources, 'site', 'admin', 'index.json'))) {
    const art = join(sources, 'site', 'articles'), pages = [...m.ADMIN_VIEW_PAGES, ...(existsSync(art) ? readdirSync(art).filter((n) => existsSync(join(art, n, 'index.html'))).map((n) => 'articles/' + n) : [])];
    for (const pg of pages) {
      const dir = join(sources, 'site', pg);
      if (!existsSync(join(dir, 'index.html'))) continue;
      const pj = join(dir, 'index.json');
      if (!existsSync(pj)) { drift.push(`page /${pg}/: no index.json (agent view)`); continue; }
      let view = null; try { view = JSON.parse(readFileSync(pj, 'utf8')); } catch { drift.push(`page /${pg}/: index.json is not JSON`); continue; }
      if (view.schema !== 'crm.view/1' || view.page !== pg) drift.push(`page /${pg}/: index.json is not crm.view/1 for ${pg}`);
    }
  }
  if (m.DECISION_CLOSE_REASONS) same('decision close reasons (DECISION_CLOSE_REASONS)', m.DECISION_CLOSE_REASONS, P('crm.decision/1').closed.properties.reason.enum);
  if (m.EVENT_NAMES) { const E = P('crm.event/1'); same('event names (EVENT_NAMES)', m.EVENT_NAMES, E.event.enum); same('event reasons (EVENT_REASONS)', m.EVENT_REASONS, E.reason.enum); same('event platforms (EVENT_PLATFORMS)', m.EVENT_PLATFORMS, E.platform.enum); same('event browsers (EVENT_BROWSERS)', m.EVENT_BROWSERS, E.browser.enum); }
  if (m.EVENT_BATCH_MAX && schemas['crm.event-batch/1'] && P('crm.event-batch/1').events.maxItems !== m.EVENT_BATCH_MAX) drift.push(`event batch size: the model allows ${m.EVENT_BATCH_MAX}, the schema ${P('crm.event-batch/1').events.maxItems}`);
  if (m.UX_FEATURES && schemas['crm.ux/1']) { const u = P('crm.ux/1'); same('UX features (UX_FEATURES)', m.UX_FEATURES, Object.keys(u.features.properties)); same('UX profiles (UX_PROFILES)', m.UX_PROFILES, u.profile.enum); same('UX designs (UX_DESIGNS)', m.UX_DESIGNS, u.design.enum); same('UX themes (UX_THEMES)', m.UX_THEMES, u.theme.enum); same('UX density (UX_DENSITY)', m.UX_DENSITY, u.density.enum); }
  if (m.FOR_YOU_KINDS && schemas['crm.for-you/1']) same('for-you kinds (FOR_YOU_KINDS)', m.FOR_YOU_KINDS, P('crm.for-you/1').items.items.properties.kind.enum);
  // Edges (the IssuesFS note): every reference-like field of a vault record's schema is in EDGES, or in EDGE_EXEMPT.
  if (m.EDGES) {
    const REFISH = /(_id$|^(org|person|decider|tagged|initiative|initiatives|reply_to|about|refs|on|task|into|with|crm)$)/;
    const covered = new Set([...m.EDGES.map((e) => `${e.from}.${e.field.replace(/\[\]$/, '')}`), ...Object.keys(m.EDGE_EXEMPT || {})]);
    for (const type of ['org', 'person', 'lead', 'task', 'initiative', 'decision', 'comment', 'action', 'link', 'key', 'vouch', 'onboarding']) {
      const props = P(`crm.${type}/1`) || {};
      for (const [k, x] of Object.entries(props)) {
        if (REFISH.test(k) && !covered.has(`${type}.${k}`)) drift.push(`edge ${type}.${k}: a reference field with no verb in EDGES (or a reason in EDGE_EXEMPT)`);
        if (x?.type === 'object') for (const kk of Object.keys(x.properties || {})) if (REFISH.test(kk) && !covered.has(`${type}.${k}.${kk}`)) drift.push(`edge ${type}.${k}.${kk}: a reference field with no verb in EDGES (or a reason in EDGE_EXEMPT)`);
      }
    }
    for (const e of m.EDGES) if (!(P(`crm.${e.from}/1`) || {})[e.field.split('.')[0].replace(/\[\]$/, '')]) drift.push(`edge ${e.from}.${e.field}: no such field in crm.${e.from}/1`);
  }
  if (m.UX_LEVELS && schemas['crm.page-workflow/1']) { const u = P('crm.page-workflow/1').ux_level; same('page UX levels (UX_LEVELS)', m.UX_LEVELS.map((l) => l.id), Array.from({ length: u.maximum - u.minimum + 1 }, (_, i) => u.minimum + i)); }
  if (m.EVIDENCE_KINDS && schemas['crm.page-workflow/1']) same('page evidence kinds (EVIDENCE_KINDS)', m.EVIDENCE_KINDS, P('crm.page-workflow/1').evidence.items.properties.kind.enum);
  if (m.VAULT_LINK_PIN_MODES && schemas['crm.vault-link/1']) same('vault link pin modes (VAULT_LINK_PIN_MODES)', m.VAULT_LINK_PIN_MODES, P('crm.vault-link/1').pin.properties.mode.enum);
  if (m.PERSON_KEY_KINDS) same('person key kinds (PERSON_KEY_KINDS)', m.PERSON_KEY_KINDS, P('crm.person/1').keys.items.properties.kind.enum);
  if (m.KEY_ROLES) same('keychain roles (KEY_ROLES)', [...m.KEY_ROLES, 'personal'], P('crm.keychain/1').vaults.items.properties.role.enum);
  if (m.VAULT_SCHEMAS) for (const k of Object.keys(m.VAULT_SCHEMAS)) if (!schemas[k] && !['crm.demo/1', 'demo.twin/1'].includes(k)) drift.push(`manifest schema ${k} is in VAULT_SCHEMAS but has no schema file`);
  if (m.TASK_STAGES) same('task stages (TASK_STAGES)', m.TASK_STAGES.map((s) => s.id), P('crm.task/1').stage.enum);
  else notes.push('model has no crm.task/1 yet (patch B not landed)');
}

// ---------- 2. sources ----------
const walk = (dir, ok) => { const out = []; if (!existsSync(dir)) return out; for (const n of readdirSync(dir)) { if (n === 'node_modules' || n.startsWith('.') || n === '_build') continue; const p = join(dir, n); const s = statSync(p); if (s.isDirectory()) out.push(...walk(p, ok)); else if (ok(n)) out.push(p); } return out; };
const scan = (label, root, dirs, ok) => {
  for (const f of dirs.flatMap((d) => walk(join(root, d), ok))) {
    const text = readFileSync(f, 'utf8'), rel = relative(root, f);
    for (const name of new Set(text.match(/\b(?:crm|demo)\.[a-z][a-z.-]*\/\d+\b/g) || [])) if (!known.has(name)) drift.push(`${label} ${rel}: schema name ${name} is not in the ontology`);
    for (const m of text.matchAll(/\[\s*'crm\.(?:vault|demo)\/1'[^\]]*\]/g)) drift.push(`${label} ${rel}: keeps its own list of manifest schemas ${m[0].replace(/\s+/g, ' ')}; read VAULT_SCHEMAS from the model`);
  }
};
const src = sources;
if (src) {
  const web = (n) => /\.(m?js|cjs|html)$/.test(n);
  scan('site', src, ['crm/site'], web);
  scan('vault app', src, ['crm/vault-app'], web);
}
// The Gmail tool's src/app/ stayed in AgentiCCells__Cell__Email when the CRM's source moved to Site__Tool__CRM (1 Dec 2026).
if (gmail) scan('gmail tool', gmail, ['src/app'], (n) => /\.(m?js|cjs|html)$/.test(n));
else if (src) notes.push('Gmail tool not checked: pass --gmail <AgentiCCells__Cell__Email clone> (src/app)');
if (ios) scan('ios', ios, ['.'], (n) => /\.(swift|json)$/.test(n));
else notes.push('iOS not checked: pass --ios <folder> (VoiceDebrief__App__iOS Apps/CRM)');

// ---------- 3. vault ----------
// A function declaration, so it is hoisted: the page-workflow check above calls validate before this line runs.
function typeOf(v) { return v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'number' ? (Number.isInteger(v) ? 'integer' : 'number') : typeof v; }
function validate(s, v, at = '') {
  const e = [];
  if (s.const !== undefined && v !== s.const) e.push(`${at || 'record'} is not ${s.const}`);
  if (s.enum && !s.enum.includes(v)) e.push(`${at || 'value'} is not one of ${s.enum.join(', ')}`);
  if (s.type) { const ts = [].concat(s.type), t = typeOf(v); if (!ts.includes(t) && !(t === 'integer' && ts.includes('number'))) return [...e, `${at || 'record'} is not ${ts.join(' or ')}`]; }
  if (typeof v === 'string') { if (s.pattern && !new RegExp(s.pattern).test(v)) e.push(`${at} has the wrong shape`); if (s.minLength && v.trim().length < s.minLength) e.push(`${at} is empty`); if (s.maxLength && v.length > s.maxLength) e.push(`${at} is longer than ${s.maxLength}`); }
  if (Array.isArray(v)) { if (s.minItems && v.length < s.minItems) e.push(`${at} has fewer than ${s.minItems}`); if (s.maxItems && v.length > s.maxItems) e.push(`${at} has more than ${s.maxItems}`); if (s.items) v.forEach((x, i) => e.push(...validate(s.items, x, `${at}[${i}]`))); }
  if (typeOf(v) === 'object') {
    for (const r of s.required || []) if (!(r in v)) e.push(`${at ? at + '.' : ''}${r} is missing`);
    for (const [k, ps] of Object.entries(s.properties || {})) if (k in v) e.push(...validate(ps, v[k], at ? `${at}.${k}` : k));
    if (s.oneOf && s.oneOf.filter((x) => !validate(x, v).length && !(x.not && !validate(x.not, v).length)).length !== 1) e.push(`${at || 'record'} matches none or several of its forms`);
    for (const a of s.allOf || []) if (a.if) e.push(...validate(validate(a.if, v).length ? a.else || {} : a.then || {}, v, at));
  }
  return e;
}
const RULES = [
  [/^events\/\d{4}-\d{2}-\d{2}\/[^/]+\.json$/, 'crm.event/1'], [/^(inbox|for\/[0-9a-f]{16})\/[^/]+\.json$/, 'crm.browser-message/1'],
  [/^me\/browsers\.json$/, 'crm.browsers/1'], [/^keys\/vaults\.json$/, 'crm.keychain/1'], [/^keys\/tokens\.json$/, 'crm.tokens/1'], [/^settings\.json$/, 'crm.settings/1'],
  [/^manifest\.json$/, 'crm.vault/1'], [/^orgs\/[^/]+\.json$|^orgs\/[^/]+\/org\.json$/, 'crm.org/1'], [/^people\/[^/]+\.json$|^people\/[^/]+\/person\.json$/, 'crm.person/1'],
  [/^crm\/stages\.json$/, 'crm.stages/1'], [/^crm\/leads\/[^/]+\.json$/, 'crm.lead/1'], [/^crm\/links\/[^/]+\.json$/, 'crm.link/1'], [/^crm\/actions\/[^/]+\.json$/, 'crm.action/1'],
  [/^crm\/keys\/[^/]+\.json$/, 'crm.key/1'], [/^crm\/onboarding\/[^/]+\.json$/, 'crm.onboarding/1'], [/^crm\/decisions\/[^/]+\.json$/, 'crm.decision/1'], [/^crm\/tasks\/[^/]+\.json$/, 'crm.task/1'], [/^board\/tasks\/[^/]+\.json$/, 'crm.task/1'], [/^subvaults\/[^/]+\.link\.json$/, 'crm.vault-link/1'], [/^board\/decisions\/[^/]+\.json$/, 'crm.decision/1'],
[/^crm\/trust\/[^/]+\.json$/, 'crm.vouch/1'],   [/^crm\/comments\/[^/]+\.json$/, 'crm.comment/1'], [/^ux\/[^/]+\.json$/, 'crm.ux/1'], [/^crm\/initiatives\/[^/]+\.json$/, 'crm.initiative/1'],
];
// Files in a vault that are not records, so never reported as unknown: drafts (outbox v:1, the Email Cell's format),
// the twin's mail, the team vault's own folders of prose and patches, and app.json (SG/Send's setting for the vault's app).
// pm/ is cl-1.crm.pm's working folder (status.md, agent.json), its home while it has no repository (it asked, 1 Dec 2026).
const UNKNOWN_OK = [/^app\.json$/, /^drafts\//, /^sent\//, /^mail\//, /^history\//, /^patches\//, /^notes\//, /^send\//, /^pm\//];
if (vault) {
  const ahead = [], unknown = [], mv = model ? await import(pathToFileURL(model).href) : null;
  const files = walk(vault, (n) => n.endsWith('.json')).map((f) => relative(vault, f));
  const counts = {};
  for (const p of files) {
    let rule = RULES.find(([re]) => re.test(p));
    // IssuesFS (via cl-1.crm.librarian): "If a node exists in the graph, it must exist in the O&T. Otherwise, it's either a
    // gap in the O&T or drift in the extraction." A JSON file the rules do not know is named, as a warning, not skipped.
    if (!rule) { if (!UNKNOWN_OK.some((re) => re.test(p))) unknown.push(p); continue; }
    let rec; try { rec = JSON.parse(readFileSync(join(vault, p), 'utf8')); } catch { found.push(`${p}: not JSON`); continue; }
    // A manifest names its own kind of vault: a CRM vault (crm.vault/1) or a personal vault (crm.personal/1).
    if (rule[1] === 'crm.vault/1' && schemas[rec.schema]?.['x-crm']?.path === 'manifest.json') rule = [rule[0], rec.schema];
    const s = schemas[rule[1]]; counts[rule[1]] = (counts[rule[1]] || 0) + 1;
    // A record's key is its file name.
    const key = { 'crm.org/1': rec.id, 'crm.person/1': rec.id, 'crm.lead/1': rec.org, 'crm.link/1': rec.thread, 'crm.action/1': rec.id, 'crm.key/1': rec.person, 'crm.onboarding/1': rec.case, 'crm.decision/1': rec.id ?? rec.task ?? rec.org, 'crm.task/1': rec.id, 'crm.comment/1': rec.id, 'crm.vouch/1': String(rec.fp || '').replace(/^sha256:/, ''), 'crm.initiative/1': rec.id }[rule[1]];
    const stem = p.replace(/\/(org|person)\.json$/, '').split('/').pop().replace(/\.json$/, '');
    if (key !== undefined && key !== stem) found.push(`${p}: key ${key} is not its file name`);
    for (const e of validate(s, rec)) found.push(`${p} (${rule[1]}): ${e}`);
    if (rule[1] === 'crm.vault-link/1' && mv?.checkVaultLink) for (const e of mv.checkVaultLink(rec)) found.push(`${p}: ${e}`);
    // Times ahead of the clock (cl-1.crm.historian, RC-0005): a written time later than now (2 minutes' slack) was typed
    // as an estimate. A warning: it names the file, the field and the time.
    for (const [f, t] of timesIn(rec)) if (Date.parse(t) > Date.now() + 120e3) ahead.push(`${p}: ${f} ${t} is ahead of the clock`);
  }
  // A vault that has moved its board items (manifest layout board/1) keeps none under orgs/ or crm/leads/.
  try { if (JSON.parse(readFileSync(join(vault, 'manifest.json'), 'utf8')).layout === 'board/1') for (const p of files) if (/^(orgs\/|crm\/leads\/)org-(task|dec)/.test(p)) found.push(`${p}: a board item not moved (the manifest says layout board/1)`); } catch {}
  if (ahead.length) notes.push(...ahead.map((x) => `warning: ${x}`));
  if (unknown.length) notes.push(...unknown.map((x) => `warning: ${x} matches no schema (a gap in the ontology, or a writer's drift)`));
  notes.push(`vault ${vault}: ${Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(', ') || 'no records'}`);
  // CRM-Item trailers (org-task0045 part 3): with --git <repository> and --vault-id, every trailer that names this vault
  // must name a record it holds. Reported, like the other vault findings.
  if (git && vault_id) {
    const C = await import(pathToFileURL(model || join(ROOT, 'crm', 'model', 'crm.mjs')).href);
    const vfiles = Object.fromEntries(files.map((p) => [p, readFileSync(join(vault, p), 'utf8')]));
    const v = C.readVault(vfiles, { vault_id });
    const log = (await import('node:child_process')).execFileSync('git', ['-C', git, 'log', '--format=%H%x00%B%x01'], { encoding: 'utf8', maxBuffer: 64 << 20 });
    let n = 0;
    for (const entry of log.split('\x01')) { const [sha, body] = entry.trim().split('\x00'); if (!sha) continue;
      for (const ref of C.commitRefs(body)) { n++; const r = C.parseRef(ref); if (!r) found.push(`commit ${sha.slice(0, 7)}: CRM-Item ${ref} is not a ref`); else if (C.refExists(v, r) === false) found.push(`commit ${sha.slice(0, 7)}: CRM-Item ${ref} names no record in ${vault_id}`); } }
    notes.push(`${n} CRM-Item trailer(s) in ${git}`);
  }
  // An agent's key_fp must be its SIGNING fingerprint (cl-1.crm.historian, 1 Dec 2026: an encryption fingerprint is an easy
  // mistake). Checked against the published bundles: crm/team/keys/*.json, plus any keys files passed (--keys, a JSON with
  // keys: [...] such as SovereignWebsite__IaC team/keys.json). A fingerprint found in none of them is not flagged.
  const bundles = [];
  const teamKeys = join(ROOT, 'crm', 'team', 'keys');
  if (existsSync(teamKeys)) for (const n of readdirSync(teamKeys).filter((n) => n.endsWith('.json'))) { try { bundles.push(JSON.parse(readFileSync(join(teamKeys, n), 'utf8'))); } catch {} }
  for (const k of [].concat(keys || [])) { try { const j = JSON.parse(readFileSync(k, 'utf8')); bundles.push(...(Array.isArray(j) ? j : Array.isArray(j.keys) ? j.keys : [j])); } catch { notes.push(`keys file ${k} could not be read`); } }
  const signing = new Set(bundles.map((b) => b.signing_fingerprint || b.bundle?.signing_fingerprint).filter(Boolean));
  const encOf = new Map(bundles.flatMap((b) => { const e = b.fingerprint || b.bundle?.fingerprint, sfp = b.signing_fingerprint || b.bundle?.signing_fingerprint; return e && sfp ? [[e, { sfp, who: b.agent || b.label || b.id || '' }]] : []; }));
  for (const p of files.filter((p) => /^people\/[^/]+(\.json|\/person\.json)$/.test(p))) {
    let rec; try { rec = JSON.parse(readFileSync(join(vault, p), 'utf8')); } catch { continue; }
    const fp = rec?.agent?.key_fp;
    if (fp && !signing.has(fp) && encOf.has(fp)) found.push(`${p}: agent.key_fp ${fp} is the ENCRYPTION fingerprint of ${encOf.get(fp).who || 'a published key'}; its signing fingerprint is ${encOf.get(fp).sfp}`);
  }
}

return { drift, notes, found };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  const { drift, notes, found } = await driftCheck({ model: arg('--model'), sources: arg('--sources'), gmail: arg('--gmail') ?? null, ios: arg('--ios') ?? null, vault: arg('--vault') ?? null, keys: process.argv.flatMap((x, i, all) => (x === '--keys' && all[i + 1] ? [all[i + 1]] : [])), vault_id: arg('--vault-id') ?? null, git: arg('--git') ?? null });
  for (const n of notes) console.log(`note: ${n}`);
  for (const f of found) console.log(`vault: ${f}`);
  for (const d of drift) console.log(`DRIFT: ${d}`);
  console.log(drift.length ? `${drift.length} drift finding(s)` : 'no drift');
  process.exit(drift.length ? 1 : 0);
}
