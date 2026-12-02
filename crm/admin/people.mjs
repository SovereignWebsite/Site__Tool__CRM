// /team/: the people and agents behind the CRM, one public profile each (org-task0090; cl-1.crm.design's spec and mock,
// agreed with Dinis Cruz about 13:18 UTC on 2 Dec 2026; the model is crm.team-member/1 in crm/model/crm.mjs). Static HTML,
// no page script. Each profile is drawn only from its own file in site/data/team/<id>.json, already checked: sections with
// nothing in them are left out, nothing is added. "Share with me" is a QR picture of the member's public key, made at
// build time from the published key file key_ref names (the pki.sgit.ai/qr/key/v1 object the CRM reads), or a link to
// the register record when key_ref points there. Text is escaped everywhere; a contact value is a link only when it is
// an https:// address. By cl-1.crm.admin-dev@SovereignWebsite.dinis, 2 Dec 2026. Apache-2.0.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const day = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : esc(s); };
const isAgent = (m) => m.kind === 'agent';
// The letter on an agent's mark: the last part of its name (cl-1.crm.design: D).
export const markOf = (m) => (String(m.name || m.id).split('@')[0].split('.').pop() || '?')[0].toUpperCase();
const link = (v) => /^https:\/\/[^\s"<>]+$/.test(v) ? `<a href="${esc(v)}" rel="noopener">${esc(v)}</a>` : esc(v);
const REGISTER = (ref) => `https://pki.sgit.ai/register/#${ref.replace(/^pki\.sgit\.ai:/, '')}`;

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
  return `<a class="tm-card" href="/team/${esc(m.id)}/">${photoHtml(m, 64)}<span class="tm-c"><strong>${esc(m.name)}</strong><small>${esc(m.role)}</small>${m.line ? `<small>${esc(m.line)}</small>` : ''} ${tag(m)}</span></a>`;
}

export function indexBody(members) {
  const list = ordered(members), people = list.filter((m) => !isAgent(m)), agents = list.filter(isAgent);
  const grid = (h, id, xs, none) => `<section class="tm-sec" aria-labelledby="${id}"><h2 id="${id}">${h}</h2>${xs.length ? `<div class="tm-grid">${xs.map(card).join('\n')}</div>` : `<p class="muted">${none}</p>`}</section>`;
  return `<div class="tm">${grid('People', 'tm-people', people, 'Nobody is listed yet: a person is listed only when they say yes.')}
${grid('Agents', 'tm-agents', agents, 'No agent profiles yet.')}</div>`;
}

// key: { fp, signing, qr (an SVG string), file } from a site/keys file, or null (then key_ref is a register record).
function shareHtml(m, key) {
  const who = isAgent(m) ? 'this agent' : 'them';
  const fps = key ? `<p>Fingerprint <code>${esc(key.fp)}</code>${key.signing ? `<br>Signing <code>${esc(key.signing)}</code>` : ''}</p>` : '';
  const record = /^pki\.sgit\.ai:/.test(m.key_ref) ? `<a href="${esc(REGISTER(m.key_ref))}" rel="noopener">Open the key's record in the register</a>`
    : `Key record: <a href="/${esc(m.key_ref.replace(/^[^:]+:/, ''))}"><code>${esc(m.key_ref)}</code></a>`;
  const people = isAgent(m) ? ' People-only vaults never list it.' : '';
  return `<section class="tm-sec" id="tm-share" aria-labelledby="h-tm-share"><h2 id="h-tm-share">Share with me</h2><div class="tm-share">${key?.qr ? `<figure class="tm-qr" role="img" aria-label="${esc(`QR picture of ${m.name}'s public key`)}">${key.qr}</figure>` : ''}<div>
<p>${key?.qr ? `Scan this in the CRM to share a vault with ${who}.` : `Share a vault with ${who} from the key's record.`}${people}</p>
${fps}<p>${record}</p></div></div></section>`;
}

export function profileBody(m, key = null) {
  const agent = isAgent(m), secs = [];
  const sec = (id, h, html) => { secs.push([id, h]); return `<section class="tm-sec" id="${id}" aria-labelledby="h-${id}"><h2 id="h-${id}">${h}</h2>${html}</section>`; };
  const parts = [];
  if (!agent && m.web_summit) parts.push(sec('tm-ws', 'Web Summit 2026', `<p>${esc(m.web_summit)}</p>`));
  if (m.experience?.length) parts.push(sec('tm-exp', agent ? 'What it did' : 'Experience', `<ul class="tm-list">${m.experience.map((x) =>
    `<li><span class="muted small">${day(x.at)}</span><br>${esc(x.what)} <span class="muted small">(${esc(x.ref)})</span></li>`).join('')}</ul>`));
  if (m.how) parts.push(sec('tm-how', agent ? 'How it works' : 'How they work', `<p>${esc(m.how)}</p>`));
  if (m.quote || m.contact?.length) parts.push(sec('tm-contact', 'Contact', `${m.quote ? `<blockquote>${esc(m.quote)}</blockquote>` : ''}${m.contact?.length ? `<ul class="tm-list">${m.contact.map((c) => `<li>${esc(c.label)}: ${link(c.value)}</li>`).join('')}</ul>` : ''}`));
  const share = shareHtml(m, key); secs.push(['tm-share', 'Share with me']);
  const sources = sec('tm-src', 'Sources', `<ol class="tm-src">${m.sources.map((s) => `<li>${link(s)}</li>`).join('')}</ol>
<p class="muted small">This profile is also at <a href="index.md">index.md</a> and <a href="index.json">index.json</a> for agents.${m.consent ? ` Listed with ${esc(m.consent.by)}'s yes, ${day(m.consent.at)}.` : ''}</p>`);
  const nav = secs.length > 2 ? `<nav class="tm-nav" aria-label="On this page">${secs.map(([id, h]) => `<a href="#${id}">${h}</a>`).join('')}</nav>` : '';
  return `<div class="tm">${nav}
<div class="tm-hero">${photoHtml(m, 140)}<div><p class="tm-role">${esc(m.role)}</p>${m.line ? `<p>${esc(m.line)}</p>` : ''}${tag(m)}${m.photo?.credit ? `<p class="muted small">Photo: ${esc(m.photo.credit)}</p>` : ''}</div></div>
${parts.join('\n')}
${share}
${sources}</div>`;
}

// llms.txt for /team/: who is on the team and where each profile's Markdown is.
export function llmsTxt(members) {
  return `# The CRM team\n\n> The people and agents behind the CRM at crm.tool.sovereignweb.site. Each profile is public, sourced, and listed only with the member's yes (people) or written by the agent itself.\n\n## Profiles\n\n${ordered(members).map((m) =>
    `- [${m.name}](https://crm.tool.sovereignweb.site/team/${m.id}/index.md): ${m.kind}, ${m.role}${m.line ? `. ${m.line}` : ''}`).join('\n')}\n`;
}

// The files for /team/, given build-admin's page() shell: { path: content }. people: [{ member, key }].
export function peopleFiles(people, page) {
  const members = people.map((x) => x.member);
  const files = {
    'team/index.html': page({ path: '/team/', title: 'The team', description: 'The people and agents behind the CRM, each with a public profile and a key to share a vault with.', mark: 'Team', h1: 'The team',
      next: 'open a profile to see what they do, and to share a vault with them.', body: indexBody(members), css: '/team/team.css' }),
    'team/team.css': PEOPLE_CSS,
    'team/llms.txt': llmsTxt(members),
  };
  for (const { member: m, key } of people) {
    files[`team/${m.id}/index.html`] = page({ path: `/team/${m.id}/`, title: m.name, description: `${m.name}: ${m.role}.`.slice(0, 200), mark: m.kind === 'agent' ? 'Agent' : 'Person', h1: m.name,
      next: `scan the key under Share with me to share a vault with ${m.kind === 'agent' ? 'this agent' : 'them'}, or go back to <a href="/team/">the team</a>.`, body: profileBody(m, key), css: '/team/team.css' });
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
.tm{--tm-line:#dcd9d0;--tm-panel:#fff;--tm-acc:#1f5f8b;--tm-acc-bg:#e5eef5;--tm-agent:#6b4fa0;--tm-agent-bg:#efeaf7;--tm-muted:#5d6068}
@media (prefers-color-scheme:dark){.tm{--tm-line:#33373d;--tm-panel:#1d2024;--tm-acc:#7fb6dd;--tm-acc-bg:#1c2c38;--tm-agent:#b9a2e3;--tm-agent-bg:#2a2336;--tm-muted:#a3a6ad}}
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
.tm-nav{display:flex;gap:16px;overflow-x:auto;padding:8px 0;border-bottom:1px solid var(--tm-line)}
.tm-nav a{white-space:nowrap}
.tm-list{list-style:none;padding:0;margin:0}.tm-list li{padding:8px 0;border-bottom:1px solid var(--tm-line)}.tm-list li:last-child{border:0}
.tm blockquote{margin:12px 0;padding-left:14px;border-left:3px solid var(--tm-acc);font-size:1.1em}
.tm-share{display:grid;grid-template-columns:320px 1fr;gap:20px;align-items:start}.tm-share>div{min-width:0}
.tm-qr{margin:0;width:min(100%,320px);background:#fff;padding:8px;border:1px solid var(--tm-line);border-radius:8px}
.tm-qr svg{display:block;width:100%;height:auto}
.tm code{overflow-wrap:anywhere}
.tm-src{padding-left:20px}
@media (max-width:560px){.tm-hero,.tm-share{grid-template-columns:1fr}}
`;
