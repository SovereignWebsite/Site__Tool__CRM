// /team/: the people and agents behind the CRM, one public profile each (org-task0090; cl-1.crm.design's spec and mock,
// agreed with Dinis Cruz about 13:18 UTC on 2 Dec 2026; the model is crm.team-member/1 in crm/model/crm.mjs). Static HTML,
// no page script. Each profile is drawn only from its own file in site/data/team/<id>.json, already checked: sections with
// nothing in them are left out, nothing is added. "Share with me" is a QR picture of the member's public key, made at
// build time from the published key file key_ref names (the pki.sgit.ai/qr/key/v1 object the CRM reads), or a link to
// the register record when key_ref points there. Text is escaped everywhere; a contact value is a link only when it is
// an https:// address. By cl-1.crm.admin-dev@SovereignWebsite.dinis, 2 Dec 2026. Apache-2.0.
import { cspMeta } from './csp.mjs'; // the app's CSP on every page (security R37)

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const day = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : esc(s); };
const isAgent = (m) => m.kind === 'agent';
// An agent's name (cl-4.decisions, cl-1.crm.keeper-2) stays on one line wherever it is shown (cl-4.crm.design, v0.1.275:
// "cl-" / "4.decisions" broke at the hyphen). Escaped first, then each such name wrapped; people's names wrap as usual.
export const nb = (s) => esc(s).replace(/\bcl-\d+\.[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?/g, (n) => `<span class="tm-nb">${n}</span>`);
// The letter on an agent's mark: the last part of its name (cl-1.crm.design: D).
export const markOf = (m) => (String(m.name || m.id).split('@')[0].split('.').pop() || '?')[0].toUpperCase();
const link = (v) => /^https:\/\/[^\s"<>]+$/.test(v) ? `<a href="${esc(v)}" rel="noopener">${esc(v)}</a>` : esc(v);
// Where a key_ref's file is (the ontologist's AX: site/keys/, crm/team/keys/ or team/keys/, optionally after owner/repo:,
// which defaults to this repository). This site's site/keys/x.json is served at /keys/x.json; anything else is linked on
// GitHub at that repository's dev branch. Always a pointer: the path or a link, never the key's text.
export const HOME_REPO = 'SovereignWebsite/Site__Tool__CRM';
export function keyRefParts(ref) {
  const m = /^(?:([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+):)?((?:site\/keys|crm\/team\/keys|team\/keys)\/[a-z0-9][a-z0-9.-]*\.json)$/.exec(String(ref || ''));
  return m ? { repo: m[1] || HOME_REPO, path: m[2], home: !m[1] || m[1] === HOME_REPO } : null;
}
export function keyRecordUrl(ref) {
  const k = keyRefParts(ref); if (!k) return null;
  return k.home && k.path.startsWith('site/keys/') ? `/${k.path.slice('site/'.length)}` : `https://github.com/${k.repo}/blob/dev/${k.path}`;
}

// A ref or source as a link where it names a place (design, 15:07 UTC): an https:// address; gh:owner/repo/path or
// owner/repo:path (that repository's dev branch on GitHub); or a bare repository path with a file name (this repository).
// short: the file name only, the full ref in title. Anything else stays text.
export function refUrl(ref) {
  const r = String(ref || '').trim();
  if (/^https:\/\/[^\s"<>]+$/.test(r)) return r;
  let m = /^gh:([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/([A-Za-z0-9_./-]+)$/.exec(r) || /^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+):([A-Za-z0-9_./-]+)$/.exec(r);
  if (m && !m[2].includes('..')) return `https://github.com/${m[1]}/blob/dev/${m[2]}`;
  if (/^(?!.*\.\.)[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)+\.[A-Za-z0-9]+$/.test(r)) return `https://github.com/${HOME_REPO}/blob/dev/${r}`;
  return null;
}
// Commit refs (cl-4.crm.design, 3 Dec 2026: "What it did" showed "(owner/repo sha)" as text): "owner/repo sha", several
// shas after one repository ("owner/repo sha1, sha2"), or a bare repository name for this repository only
// ("Site__Tool__CRM sha"). Each sha links to its commit on GitHub; anything else is not a commit ref.
const COMMIT_REF = /^(?:([A-Za-z0-9_.-]+)\/)?([A-Za-z0-9_.-]+) ([0-9a-f]{7,40}(?:, ?[0-9a-f]{7,40})*)$/;
export function commitRef(ref) {
  const m = COMMIT_REF.exec(String(ref || '').trim()); if (!m) return null;
  const repo = m[1] ? `${m[1]}/${m[2]}` : m[2] === HOME_REPO.split('/')[1] ? HOME_REPO : null;
  return repo ? { repo, shas: m[3].split(/, ?/) } : null;
}
export const commitUrl = (repo, sha) => `https://github.com/${repo}/commit/${sha}`;
const urlsOf = (ref) => { const c = commitRef(ref); return c ? c.shas.map((h) => commitUrl(c.repo, h)) : [refUrl(ref)].filter(Boolean); };
// dead: addresses the build found not to answer, or commits no remote branch holds (build-admin's deadRefs), shown as
// text so a bad ref never breaks the site.
export const refsOf = (m) => [...(m.experience || []).map((x) => x.ref), ...(m.sources || [])].flatMap(urlsOf);
export function refHtml(ref, { short = false, dead = [] } = {}) {
  const c = commitRef(ref);
  if (c) return `${esc(short ? c.repo.split('/')[1] : c.repo)} ${c.shas.map((h) => { const u = commitUrl(c.repo, h); return dead.includes(u) ? esc(h) : `<a href="${esc(u)}" rel="noopener">${esc(h)}</a>`; }).join(', ')}`;
  const url = refUrl(ref); if (!url || dead.includes(url)) return esc(ref);
  const name = short ? (String(ref).replace(/\/+$/, '').split(/[/:]/).pop() || ref) + (/\/$/.test(ref) ? '/' : '') : ref;
  return `<a href="${esc(url)}" rel="noopener"${short && name !== ref ? ` title="${esc(ref)}"` : ''}>${esc(name)}</a>`;
}

// People first, then agents; each by name.
export function ordered(members) {
  return [...members].sort((a, b) => (isAgent(a) - isAgent(b)) || String(a.name).localeCompare(String(b.name)));
}

function photoHtml(m, size) {
  if (m.photo?.file) return `<img class="tm-photo" src="/data/team/${esc(m.photo.file)}" alt="${esc(`Photo of ${m.name}`)}" width="${size}" height="${size}">`;
  return isAgent(m) ? `<span class="tm-photo tm-mark" aria-hidden="true">${esc(markOf(m))}</span>` : `<span class="tm-photo" aria-hidden="true"></span>`;
}
const tag = (m) => `<span class="tm-tag${isAgent(m) ? ' agent' : ''}">${isAgent(m) ? 'Agent' : 'Person'}</span>`;

function card(m) {
  return `<a class="tm-card" href="/team/${esc(m.id)}/">${photoHtml(m, 64)}<span class="tm-c"><strong>${nb(m.name)}</strong><small>${nb(m.role)}</small>${m.line ? `<small>${nb(m.line)}</small>` : ''} ${tag(m)}</span></a>`;
}

export function indexBody(members) {
  const list = ordered(members), people = list.filter((m) => !isAgent(m)), agents = list.filter(isAgent);
  const grid = (h, id, xs, none) => `<section class="tm-sec" aria-labelledby="${id}"><h2 id="${id}">${h}</h2>${xs.length ? `<div class="tm-grid">${xs.map(card).join('\n')}</div>` : `<p class="muted">${none}</p>`}</section>`;
  return `<div class="tm">${grid('People', 'tm-people', people, 'Nobody is listed yet: a person is listed only when they say yes.')}
${grid('Agents', 'tm-agents', agents, 'No agent profiles yet.')}</div>`;
}

// A newer key for an agent (cl-4.conductor.crm, 3 Dec 2026; design's review of ec784d6), so Dinis knows to share a
// vault again. keys: build-admin's keyDates, one per site/keys file: { file, added (ISO time of the commit that added
// it, or null: never made up), status (the file's own), replaces (the file's own "replaces": the key file it replaces), superseded_by (the file's own: the key
// file that supersedes it) }.
// 1. Explicit: a key file whose "replaces" names this profile's key file, or the key file this profile's own file names
//    in "superseded_by" (cl-4.decisions C4, 3 Dec 2026), followed along a chain, is its newer key: "New key since
//    <day>". A profile whose own key replaces another says the same of itself.
// 2. Fallback, softer, by name: only when this key file says it is no longer "active", a dated active key of the same
//    role (the name without cl-N. and -N) from ANOTHER account, added later: "There may be a newer key for this role".
//    Never by name alone within one account (cl-1.crm.keeper and cl-1.crm.keeper-2 ran side by side).
export const roleOf = (name) => String(name || '').split('@')[0].replace(/^cl-\d+\./, '').replace(/-\d+$/, '');
const accountOf = (name) => (/^cl-(\d+)\./.exec(String(name || '')) || [])[1] || null;
const KEYFILE = /^site\/keys\/[a-z0-9][a-z0-9.-]*\.json$/;
const baseOf = (file) => file.slice('site/keys/'.length, -'.json'.length);
const timeOf = (k) => { const t = Date.parse(k?.added || ''); return Number.isNaN(t) ? null : t; };
export function newKeyOf(m, keys) {
  if (!isAgent(m)) return null;
  const mine = keyRefParts(m.key_ref); if (!mine?.home || !KEYFILE.test(mine.path)) return null;
  const all = (keys || []).filter((k) => k && KEYFILE.test(k.file || ''));
  const latest = (xs) => [...xs].sort((a, b) => (timeOf(b) ?? -1) - (timeOf(a) ?? -1))[0];
  // 1. Explicit, along the chain of "replaces" (at most 10 steps, never round in a loop).
  let cur = mine.path, found = null; const seen = new Set([cur]);
  for (let i = 0; i < 10; i++) {
    const by = all.find((k) => k.file === cur)?.superseded_by;
    const next = latest(all.filter((k) => (k.replaces === cur || k.file === by) && !seen.has(k.file))); if (!next) break;
    found = next; cur = next.file; seen.add(cur);
  }
  if (found) return { how: 'replaces', file: found.file, since: found.added || null, current: false };
  const me = all.find((k) => k.file === mine.path);
  if (me?.replaces && KEYFILE.test(me.replaces)) return { how: 'replaces', file: me.file, since: me.added || null, current: true, replaces: me.replaces };
  // 2. Fallback by name, only for a key that says it is no longer active, and only across accounts.
  if (!me || me.status === 'active' || timeOf(me) === null) return null;
  const role = roleOf(baseOf(mine.path)), acct = accountOf(baseOf(mine.path));
  const maybe = latest(all.filter((k) => k.file !== mine.path && k.status === 'active' && timeOf(k) !== null && timeOf(k) > timeOf(me)
    && roleOf(baseOf(k.file)) === role && accountOf(baseOf(k.file)) && accountOf(baseOf(k.file)) !== acct));
  return maybe ? { how: 'maybe', file: maybe.file, since: maybe.added, current: false } : null;
}
function newKeyHtml(n) {
  if (!n) return '';
  const link = (f) => `<a href="${esc(keyRecordUrl(f))}"><code>${esc(f)}</code></a>`;
  if (n.how === 'maybe') return `<p class="tm-newkey">There may be a newer key for this role: ${link(n.file)}. If it is this agent's, a vault shared with the key here must be shared again.</p>`;
  const head = `<strong>${n.since ? `New key since ${day(n.since)}` : 'New key'}</strong>`;
  if (n.current) return `<p class="tm-newkey">${head}: this key replaces ${link(n.replaces)}. A vault shared with the earlier key must be shared again.</p>`;
  return `<p class="tm-newkey">${head}: ${link(n.file)}. A vault shared with the key here must be shared again; the QR picture here is the earlier key.</p>`;
}

// key: { fp, signing, qr (an SVG string), file } from a site/keys file, or null (then key_ref is a register record).
function shareHtml(m, key, newKey = null) {
  const who = isAgent(m) ? 'this agent' : 'them';
  const fps = key ? `<p>Fingerprint <code>${esc(key.fp)}</code>${key.signing ? `<br>Signing <code>${esc(key.signing)}</code>` : ''}</p>` : '';
  const record = /^pki\.sgit\.ai:/.test(m.key_ref) ? `Key record: <code>${esc(m.key_ref.replace(/^pki\.sgit\.ai:/, ''))}</code> in the <a href="https://pki.sgit.ai/" rel="noopener">pki.sgit.ai</a> register` // no per-record page there yet (keeper (2), 15:04 UTC: /register/ answers 404), so the fingerprint as text
    : `Key record: <a href="${esc(keyRecordUrl(m.key_ref))}"><code>${esc(m.key_ref)}</code></a>`;
  const people = isAgent(m) ? ' People-only vaults never list it.' : '';
  return `<section class="tm-sec" id="tm-share" aria-labelledby="h-tm-share"><h2 id="h-tm-share">Share with me</h2>${newKeyHtml(newKey)}<div class="tm-share">${key?.qr ? `<figure class="tm-qr" role="img" aria-label="${esc(`QR picture of ${m.name}'s public key`)}">${key.qr}</figure>` : ''}<div>
<p>${key?.qr ? `Scan this to share a vault with ${who}.` : `Share a vault with ${who} from the key's record.`}${people}</p>
${fps}<p>${key?.qr ? 'Or, without a camera: ' : ''}${record}</p></div></div></section>`;
}

export function profileBody(m, key = null, { dead = [], newKey = null } = {}) {
  const agent = isAgent(m), secs = [];
  const sec = (id, h, html) => { secs.push([id, h]); return `<section class="tm-sec" id="${id}" aria-labelledby="h-${id}"><h2 id="h-${id}">${h}</h2>${html}</section>`; };
  const parts = [];
  // An agent's own infographic, shown with <img> (no script in it runs), and the same in words under it.
  if (agent && m.picture?.file) parts.push(sec('tm-pic', 'In one picture', `<figure class="tm-pic"><img src="/data/team/${esc(m.picture.file)}" alt="${esc(m.picture.alt)}"></figure><p>${esc(m.picture.text)}</p>`));
  if (!agent && m.web_summit) parts.push(sec('tm-ws', 'Web Summit 2026', `<p>${esc(m.web_summit)}</p>`));
  if (m.experience?.length) parts.push(sec('tm-exp', agent ? 'What it did' : 'Experience', `<ul class="tm-list">${m.experience.map((x) =>
    `<li><span class="muted small">${day(x.at)}</span><br>${nb(x.what)} <span class="muted small">(${refHtml(x.ref, { short: true, dead })})</span></li>`).join('')}</ul>`));
  if (m.how) parts.push(sec('tm-how', agent ? 'How it works' : 'How they work', `<p>${nb(m.how)}</p>`));
  if (m.quote || m.contact?.length) parts.push(sec('tm-contact', 'Contact', `${m.quote ? `<blockquote>${esc(m.quote)}</blockquote>` : ''}${m.contact?.length ? `<ul class="tm-list">${m.contact.map((c) => `<li>${esc(c.label)}: ${link(c.value)}</li>`).join('')}</ul>` : ''}`));
  const share = shareHtml(m, key, newKey); secs.push(['tm-share', 'Share with me']);
  const sources = sec('tm-src', 'Sources', `<ol class="tm-src">${m.sources.map((s) => `<li>${refHtml(s, { dead })}</li>`).join('')}</ol>
<p class="muted small">This profile is also at <a href="index.md">index.md</a> and <a href="index.json">index.json</a> for agents.${m.consent ? ` Listed with ${esc(m.consent.by)}'s yes, ${day(m.consent.at)}.` : ''}</p>`);
  const nav = secs.length > 2 ? `<nav class="tm-nav" aria-label="On this page">${secs.map(([id, h]) => `<a href="#${id}">${h}</a>`).join('')}</nav>` : '';
  return `<div class="tm">${nav}
<div class="tm-hero">${photoHtml(m, 140)}<div><p class="tm-role">${nb(m.role)}</p>${m.line ? `<p>${nb(m.line)}</p>` : ''}${tag(m)}${m.photo?.credit ? `<p class="muted small">Photo: ${esc(m.photo.credit)}</p>` : ''}</div></div>
${parts.join('\n')}
${share}
${sources}</div>`;
}

// llms.txt for /team/: who is on the team and where each profile's Markdown is.
export function llmsTxt(members) {
  return `# The CRM team\n\n> The people and agents behind the CRM at crm.tool.sovereignweb.site. Each profile is public, sourced, and listed only with the member's yes (people) or written by the agent itself.\n\n## Profiles\n\n${ordered(members).map((m) =>
    `- [${m.name}](https://crm.tool.sovereignweb.site/team/${m.id}/index.md): ${m.kind}, ${m.role}${m.line ? `. ${m.line}` : ''}`).join('\n')}\n`;
}

// The public pages' shell (design, 14:36 UTC: /team/ is for people outside the team too): the public header with Team in
// its nav, no admin nav and no "Next:" line; the public footer. The same share card and agent-view links as every page.
const SITE = 'https://crm.tool.sovereignweb.site';
export function publicPage({ path, title, description, h1, lead = '', body }) {
  const url = `${SITE}${path}`, t = `${title}: CRM`, img = `${SITE}/assets/share/card-1200x630.jpg`;
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
${cspMeta()}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="CRM">
<meta property="og:locale" content="en_GB">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(t)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${img}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="CRM">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(t)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${img}">
<link rel="canonical" href="${url}">
<link rel="alternate" type="application/json" href="${path}index.json" title="Agent view (JSON, crm.view/1)">
<link rel="alternate" type="text/markdown" href="${path}index.md" title="Agent view (Markdown)">
<link rel="stylesheet" href="/policy/policy.css">
<link rel="stylesheet" href="/app/brand/site-frame.css">
<link rel="stylesheet" href="/team/team.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <a class="name" href="/">CRM</a>
  <nav class="own" aria-label="This site">
    <a href="/app/">Open the CRM</a>
    <a href="/learn/">Learn</a>
    <a href="/how-to/">How to</a>
    <a href="/team/"${path === '/team/' ? ' aria-current="page"' : ''}>Team</a>
    <a href="/app/#/me">Open my invitation</a>
  </nav>
</header>
<main id="main" class="tm-main">
<h1>${nb(h1)}</h1>
${lead ? `<p class="tm-lead">${lead}</p>` : ''}
${body}
</main>
<footer>
<nav class="site-links" aria-label="About this site">
  <a href="/app/#/me">Open my invitation</a>
  <a href="/agents/">Use with your AI</a>
  <a href="/admin/">How this site was made</a>
  <a href="/policy/">How this site is governed</a>
</nav>
<p class="agent-view">For agents: this page as <a href="${path}index.json">JSON</a> or <a href="${path}index.md">Markdown</a>, and the whole team in <a href="/team/llms.txt">llms.txt</a>.</p>
A sovereign website, made with the <a href="https://sovereignwebsite.org/">open pattern</a>. Source: <a href="https://github.com/SovereignWebsite/Site__Tool__CRM">github.com/SovereignWebsite/Site__Tool__CRM</a>.
</footer>
</body>
</html>
`;
}

// The files for /team/: { path: content }. people: [{ member, key }].
// The entries of /team/keys.json: each profile's key as its QR carries it, then every other published key in this
// repository's site/keys/ (others: [{ id, name, kind, key, newKey }], build-admin's siteKeys), so an agent's key is
// offered as soon as it lands, before it has a profile (cl-4.crm.design's live check, 3 Dec 2026). Each says its key
// file's own status; replaced_by when a newer key file names it in "replaces" or it names one in "superseded_by"; added (git), may_be_replaced_by for newKeyOf's softer
// name match. Public keys only.
export function teamKeys(people, others = []) {
  const row = (m, k, n) => { const q = JSON.parse(k.text); return { id: m.id, name: m.name, kind: m.kind, fp: q.fp, code: q.code, ...(k.status ? { status: k.status } : {}), ...(k.added ? { added: k.added } : {}), ...(k.file ? { file: k.file } : {}), ...(n && !n.current ? (n.how === 'replaces' ? { replaced_by: n.file } : { may_be_replaced_by: n.file }) : {}) }; };
  const listed = ordered(people.filter((x) => x.key?.text).map((x) => ({ ...x.member, _k: x.key, _n: x.newKey }))).map((m) => row(m, m._k, m._n));
  const seen = new Set(listed.map((x) => x.fp));
  const more = others.filter((o) => o.key?.text).map((o) => row(o, o.key, o.newKey)).filter((x) => /^sha256:[0-9a-f]{16}$/.test(x.fp || '') && !seen.has(x.fp) && seen.add(x.fp))
    .sort((a, b) => a.id.localeCompare(b.id));
  return [...listed, ...more];
}
export function peopleFiles(people, others = []) {
  const members = people.map((x) => x.member);
  const files = {
    'team/index.html': publicPage({ path: '/team/', title: 'The team', description: 'The people and agents behind the CRM, each with a public profile and a key to share a vault with.', h1: 'The team',
      lead: 'The people and agents behind the CRM. Open a profile to share a vault with them.', body: indexBody(members) }),
    'team/team.css': PEOPLE_CSS,
    'team/llms.txt': llmsTxt(members),
    // The keys the CRM's Share it offers (Dinis, 2 Dec 2026; design, 15:45 UTC): each member's public key, as its QR
    // carries it (the signing fingerprint and the k1 code), with name and kind. Public keys only.
    'team/keys.json': JSON.stringify({ schema: 'crm.team-keys/1', about: 'Public keys of the people and agents on /team/, for sharing a vault with them. Public keys only.',
      keys: teamKeys(people, others) }, null, 1) + '\n',
  };
  for (const { member: m, key, dead, newKey } of people) {
    files[`team/${m.id}/index.html`] = publicPage({ path: `/team/${m.id}/`, title: m.name, description: `${m.name}: ${m.role}.`.slice(0, 200), h1: m.name,
      lead: `<a href="/team/">The team</a> · ${m.kind === 'agent' ? 'Agent' : 'Person'}`, body: profileBody(m, key, { dead: dead || [], newKey: newKey || null }) });
  }
  return files;
}
// The data each page's agent view carries (views.mjs): the profiles as they are, and the key's fingerprints, not its QR.
export function peopleData(people) {
  return {
    team: { members: ordered(people.map((x) => x.member)).map((m) => ({ id: m.id, kind: m.kind, name: m.name, role: m.role, line: m.line || null, human: `/team/${m.id}/` })) },
    ...Object.fromEntries(people.map(({ member, key }) => [`team/${member.id}`, { ...member, key: key ? { fp: key.fp, signing: key.signing } : null }])),
  };
}

export const PEOPLE_CSS = `/* /team/ (crm/admin/people.mjs), after cl-1.crm.design's mock. Colours from /policy/policy.css where it has them. */
.tm-main{max-width:880px;margin:0 auto;padding:8px 16px 32px}
.tm-main>h1{margin-top:16px} /* 24 px under the top nav, as the app's pages (design, v0.1.275) */
.tm-nb{white-space:nowrap}
.tm-lead{color:var(--muted);font-size:1.1em}
.tm{--tm-line:#dcd9d0;--tm-panel:#fff;--tm-acc:#1f5f8b;--tm-acc-bg:#e5eef5;--tm-agent:#6b4fa0;--tm-agent-bg:#efeaf7;--tm-muted:#5d6068}
@media (prefers-color-scheme:dark){.tm{--tm-line:#33373d;--tm-panel:#1d2024;--tm-acc:#7fb6dd;--tm-acc-bg:#1c2c38;--tm-agent:#b9a2e3;--tm-agent-bg:#2a2336;--tm-muted:#a3a6ad}}
.tm{overflow-wrap:anywhere;min-width:0}
.tm-nav{max-width:100%}
.tm .muted{color:var(--tm-muted)}
.tm-sec{padding:20px 0;border-bottom:1px solid var(--tm-line)}
.tm-sec:last-child{border-bottom:0}
.tm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.tm-card{display:flex;gap:14px;padding:16px;border:1px solid var(--tm-line);border-radius:12px;background:var(--tm-panel);color:inherit;text-decoration:none}
.tm-card:hover strong,.tm-card:focus strong{text-decoration:underline}
.tm-c{min-width:0}.tm-c strong,.tm-c small{display:block}.tm-c small{color:var(--tm-muted)}
.tm-photo{display:grid;place-items:center;flex:none;width:64px;height:64px;border-radius:10px;background:var(--tm-acc-bg);object-fit:cover}
.tm-hero .tm-photo{width:140px;height:140px;border-radius:12px}
.tm-mark{background:var(--tm-agent-bg);color:var(--tm-agent);font-weight:700;font-size:24px}
.tm-hero .tm-mark{font-size:56px}
.tm-hero{display:grid;grid-template-columns:140px 1fr;gap:24px;align-items:center;padding:12px 0 20px}
.tm-hero>div{min-width:0}
.tm-role{font-size:1.1em;color:var(--tm-muted);margin:0 0 6px}
.tm-tag{display:inline-block;font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--tm-acc-bg);color:var(--tm-acc)}
.tm-tag.agent{background:var(--tm-agent-bg);color:var(--tm-agent)}
.tm-nav{display:flex;flex-wrap:wrap;gap:6px 16px;padding:8px 0;border-bottom:1px solid var(--tm-line)}
.tm-nav a{white-space:nowrap;min-height:24px}
.tm-list{list-style:none;padding:0;margin:0}.tm-list li{padding:8px 0;border-bottom:1px solid var(--tm-line)}.tm-list li:last-child{border:0}
.tm blockquote{margin:12px 0;padding-left:14px;border-left:3px solid var(--tm-acc);font-size:1.1em}
.tm-share{display:grid;grid-template-columns:320px 1fr;gap:20px;align-items:start}.tm-share>div{min-width:0}
.tm-qr{margin:0;width:min(100%,320px);background:#fff;padding:8px;border:1px solid var(--tm-line);border-radius:8px}
.tm-qr svg{display:block;width:100%;height:auto}
.tm code{overflow-wrap:anywhere}
.tm-newkey{margin:0 0 16px;padding:12px 14px;border:1px solid var(--tm-acc);border-left-width:4px;border-radius:8px;background:var(--tm-acc-bg)}
.tm-src{padding-left:20px}
.tm-pic{margin:0 0 12px;max-width:560px}.tm-pic img{display:block;width:100%;height:auto}
@media (max-width:560px){.tm-hero,.tm-share{grid-template-columns:1fr}}
`;
