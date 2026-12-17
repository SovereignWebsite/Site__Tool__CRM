// The agent map (/admin/map/): what each agent says it is wired to, where its signed commits are, whether its name
// matches its role and account, and a cleanup list (Dinis, 1 Dec 2026 about 13:25 UTC: "we have some clean up to do on
// the agents and their repos ... is there a page that shows all this mapping"). Pure functions; build-admin.mjs feeds them.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026 (org-task0008). Apache-2.0.

const REPO_RE = /\b(?:(AgentiCCells|SovereignWebsite)\/)?((?:Site|AgentiCCells|SovereignWebsite|VoiceDebrief|PrompTugal)__[A-Za-z0-9_]+)\b/g;
const BRANCH_RE = /\b(work\/[a-z0-9.\-]+|dev|main)\b/;
const OWNER = { AgentiCCells__Cell__Email: 'AgentiCCells' };
const full = (owner, name) => `${owner || OWNER[name] || 'SovereignWebsite'}/${name}`;

// Parse one free-text description of a repository into entries. kind: push, read or home.
function parseText(text, kind) {
  const out = [];
  const t = String(text || '');
  const access = kind === 'read' || /\b(read[- ]only|read from|never changed|none changed|public clone)\b/i.test(t) && !/\bpush\b/i.test(t) ? 'read' : 'push';
  for (const m of t.matchAll(REPO_RE)) {
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 40);
    const b = (after.match(BRANCH_RE) || [])[1] || null;
    out.push({ repo: full(m[1], m[2]), branch: b, access });
  }
  return out;
}

// What an agent's own file says it is wired to, whatever shape the file uses.
export function declaredWiring(j) {
  const out = [];
  if (Array.isArray(j.repos)) for (const r of j.repos) {
    if (typeof r === 'string') out.push(...parseText(r, 'push'));
    else if (r && r.repo) out.push({ repo: r.repo.includes('/') ? r.repo : full(null, r.repo), branch: r.branch || null, access: /read/i.test(r.access || '') && !/push/i.test(r.access || '') ? 'read' : 'push' });
  }
  const R = j.repositories || (!Array.isArray(j.repos) && j.repos) || null;
  if (R && typeof R === 'object') for (const [k, v] of Object.entries(R)) {
    const kind = /read/i.test(k) ? 'read' : 'push';
    for (const item of [].concat(v)) out.push(...parseText(typeof item === 'string' ? item : JSON.stringify(item), kind));
  }
  if (j.branch) out.push(...parseText(j.branch, 'push'));
  if (j.repo) out.push(...parseText(j.repo, 'push'));
  const seen = new Set();
  const withBranch = new Set(out.filter((e) => e.branch).map((e) => `${e.repo}:${e.access}`));
  return out.filter((e) => !(e.branch === null && withBranch.has(`${e.repo}:${e.access}`)))
    .filter((e) => { const k = `${e.repo}@${e.branch}:${e.access}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

const PREFIX = [[/^cl-1\./, 'A (cl-1)'], [/^cl-2\./, 'B (cl-2)'], [/^a\./, 'A (cl-1)'], [/^b\./, 'B (cl-2)'], [/^c\./, 'C'], [/\.a$/, 'A (cl-1)']];
const WORDS = {
  dev: ['build', 'develop', 'dev', 'code', 'site', 'lead'], conductor: ['thread', 'keep', 'conduct', 'lead', 'single'], studio: ['video', 'explainer', 'film', 'studio'],
  flows: ['flow', 'test', 'workflow'], fractal: ['fractal'], design: ['design', 'ux'], llm: ['llm', 'model', 'ask'], vault: ['vault'], app: ['app'],
  onboarding: ['onboard'], admin: ['admin', 'build', 'map', 'team'], maestro: ['maestro', 'conductor of'],
};

// Does the name say the same as the role and the account? Returns { ok, notes }.
export function nameCheck(name, role, acct) {
  const notes = [];
  const n = String(name || '').split('@')[0];
  const expected = (PREFIX.find(([re]) => re.test(n)) || [])[1];
  if (expected && acct && expected !== acct) notes.push(`its name says account ${expected}, its file says ${acct}`);
  const tokens = n.replace(/^(cl-\d|[abc])\./, '').replace(/\.a$/, '').split(/[.\-]/).filter((t) => t && t !== 'crm');
  const r = String(role || '').toLowerCase();
  const known = tokens.filter((t) => WORDS[t]);
  const hit = known.some((t) => WORDS[t].some((w) => r.includes(w)));
  if (!r) notes.push('no role written');
  else if (known.length && !hit) notes.push(`its name (${tokens.join(', ')}) does not match its role`);
  return { ok: !notes.length, notes };
}

// The cleanup list: each item says what, which agents, and why.
export function cleanup(agents, { now, idleDays = 2, oldDays = 5 }) {
  agents = [...agents];
  const ago = (iso) => (iso ? (now - Date.parse(iso)) / 86400000 : Infinity);
  const items = [];
  const add = (kind, title, list, why) => { if (list.length) items.push({ kind, title, agents: list, why }); };
  const archived = (a) => a.session_status === 'archived';
  add('archived', 'Sessions already archived', agents.filter(archived).map((a) => a.name), 'Archived by cl-1.maestro; their files and commits stay. Their area can be marked as ended.');
  add('blocked', 'Waiting for an answer in their own session', agents.filter((a) => /waiting for an answer/.test(a.session_status || '')).map((a) => a.name), 'Someone has to answer in that session, or say it should stop.');
  add('archive', 'Replaced by a newer agent', agents.filter((a) => a.superseded_by && !archived(a)).map((a) => `${a.name} (by ${a.superseded_by})`), 'Off the team page; archive its session once nothing waits on it.');
  agents = agents.filter((a) => !archived(a));
  const crm = agents.filter((a) => /crm/.test(a.name));
  add('mismatch', 'CRM agents wired to the Email Cell, while the CRM\'s source is now in Site__Tool__CRM',
    crm.filter((a) => a.wired.some((w) => w.access === 'push' && w.repo.endsWith('AgentiCCells__Cell__Email')) && !a.wired.some((w) => w.access === 'push' && w.repo.endsWith('Site__Tool__CRM'))).map((a) => a.name),
    'The CRM\'s source moved from AgentiCCells__Cell__Email (legacy) to Site__Tool__CRM, folder crm/, on 1 Dec 2026. Each of these agents updates the repos in its agent.json to Site__Tool__CRM, branch work/crm.<role>, and works there (see /join/).');
  add('mismatch', 'Name does not match role or account', agents.filter((a) => !a.name_check.ok).map((a) => `${a.name}: ${a.name_check.notes.join('; ')}`), 'Rename the agent, or correct its file.');
  add('archive', 'Stopped, handing over or standing by: archive, or give them work',
    agents.filter((a) => /stopped|handing over|handed over|standing by|done/i.test(a.state)).map((a) => `${a.name} (${a.state})`), 'cl-1.maestro proposes archiving to Dinis.');
  add('new', 'No commit or update recorded yet', agents.filter((a) => !a.last_activity).map((a) => a.name), 'Newly started, or its file has no updated time: check it has begun.');
  add('archive', `No commit or update for more than ${oldDays} days (its session not checked: quiet is not proof it stopped)`, agents.filter((a) => a.last_activity && ago(a.last_activity) > oldDays).map((a) => `${a.name} (last ${a.last_activity ? a.last_activity.slice(0, 10) : 'never recorded'})`), 'Likely idle sessions; check before archiving.');
  add('idle', `Quiet for ${idleDays} to ${oldDays} days`, agents.filter((a) => { const d = ago(a.last_activity); return d > idleDays && d <= oldDays; }).map((a) => a.name), 'Ask what they wait on.');
  add('missing', 'Missing from crm/team/', agents.filter((a) => /crm/.test(a.name) && !(a.in_crm_team ?? /crm\/team\//.test(a.source))).map((a) => a.name), 'Each CRM agent adds crm/team/<name>/agent.json and now.md (see /join/).');
  add('missing', 'No published key found', agents.filter((a) => !a.key?.signing_fingerprint).map((a) => a.name), 'Without a published key its commits cannot be checked by Signers.');
  add('missing', 'Says nothing about its repositories', agents.filter((a) => !a.wired.length).map((a) => a.name), 'Its file should list the repositories and branches it works on.');
  add('mismatch', 'Signed commits on a repository it does not list', agents.map((a) => { const listed = new Set(a.wired.map((w) => w.repo.split('/').pop())); const extra = [...new Set(a.pushed.map((p) => p.split('@')[0]))].filter((r) => !listed.has(r)); return extra.length ? `${a.name}: ${extra.join(', ')}` : null; }).filter(Boolean), 'Its file should list every repository it writes to.');
  add('missing', 'No session recorded', agents.filter((a) => !a.has_session).map((a) => a.name), 'Without a session it cannot be found to archive or to wake.');
  return items;
}

// M1, a search-first map (ChatGPT's Admin review, Site__Tool__CRM PR #6: "Start with a searchable agent, cell or vault and
// expose connected records. Keep a keyboard-accessible list."; cl-2.crm.dev's plan, approved 16 Dec 2026). The words an
// agent is found by: its name, account, role, state, and the repositories it is wired to, has signed commits on, or
// started with. Vault ids are scrubbed from this public page (f19-1), so they are not searchable here. Lower case.
export function mapFindText(a) {
  const repo = (r) => String(r || '').split('@')[0];
  return [a.name, a.account, a.role, a.state, ...(a.wired || []).map((w) => w.repo), ...(a.wired || []).map((w) => repo(w.repo).split('/').pop()),
    ...(a.pushed || []).map(repo), ...(a.session_started_with || [])].filter(Boolean).join(' ').toLowerCase().replace(/\s+/g, ' ').trim();
}
// Does an agent match a query? Every word of the query must appear (in any field), so "cl-2 crm" narrows.
export function mapMatches(findText, q) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  return words.every((w) => String(findText || '').includes(w));
}
// The page's script: filter as you type, say the count, keep the query after '#q=' (Back returns to it), and let a
// repository's name in a card filter to everyone wired to it. No network, no storage; text through textContent only.
// Without it the whole list shows and the find box stays hidden.
export const MAP_JS = `// /admin/map/ only (crm/admin/map.mjs, M1). No network, no storage.
(function () {
  'use strict';
  var form = document.getElementById('map-find');
  if (!form) return;
  var input = document.getElementById('mq'), count = document.getElementById('map-count');
  var rows = Array.prototype.slice.call(document.querySelectorAll('.map-agent'));
  function fromHash() { var m = /^#q=(.*)$/.exec(location.hash); try { return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; } }
  function apply(v) {
    var words = String(v || '').toLowerCase().split(/\\s+/).filter(Boolean), n = 0;
    rows.forEach(function (r) {
      var t = r.getAttribute('data-find') || '';
      var ok = words.every(function (w) { return t.indexOf(w) >= 0; });
      r.hidden = !ok; if (ok) n++;
    });
    count.textContent = words.length ? n + ' of ' + rows.length + ' agents' : rows.length + ' agents';
  }
  input.addEventListener('input', function () {
    apply(input.value);
    history.replaceState(null, '', location.pathname + location.search + (input.value ? '#q=' + encodeURIComponent(input.value) : ''));
  });
  window.addEventListener('hashchange', function () { if (/^#q=/.test(location.hash) || !location.hash) { input.value = fromHash(); apply(input.value); } });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  form.hidden = false;
  input.value = fromHash(); apply(input.value);
})();
`;
