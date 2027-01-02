// The first visit (org-task0064; cl-1.crm.design's ledger crm-ux-030 to 035, prototypes "Welcome and Next for You" and
// "Decided for You", 1 Dec 2026). Pure helpers, shared by app.js and the tests: who the reader is (their profile), the
// menu for that profile, the first open of a vault in this browser, the one decisions line on Today, and the items of
// "Next for you" that can finish. Nothing here reads the page or the network; storage is passed in.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.

// The reader's profile. 'invitee': came from an invite link and has no vault open yet. 'owner': the open vault is a
// personal vault this browser holds, or this browser's signing fingerprint is the vault's trust root or one of the keys of
// the person the trust root names (crm.key/1 records, or the person's keys[]). Never from a typed name: anyone can type
// one (cl-1.crm.design, 1 Dec 2026). The demo is shown as its owner sees it. 'member': anyone else with a vault open.
export const PROFILES = ['owner', 'member', 'invitee'];
// The person in this vault whose key is this browser's (signing fingerprint), or null.
export function personByKey(v, fp) {
  if (!fp || !v) return null;
  const k = (v.keys || []).find((x) => x && x.fp === fp);
  if (k?.person) return k.person;
  return (v.people || []).find((p) => Array.isArray(p?.keys) && p.keys.some((x) => x && x.fp === fp))?.id || null;
}
// owns: me.js ownsVault's answer for this browser ('owner' by the manifest's owner_fp, 'root', 'created' or null;
// cl-1.crm.vault-app, display only).
// A real vault that records no owner (no trust_root, no owner_fp) reads as "power" (Dinis Cruz, 2 Dec 2026, via
// cl-1.conductor.crm and cl-1.crm.design: the first users are power users; nothing is hidden), never a bare member.
export function profileFor({ mode = 'demo', manifest = null, vaultRole = '', invited = false, fp = null, v = null, owns = null } = {}) {
  if (mode === 'demo') return invited ? 'invitee' : 'owner';
  if (vaultRole === 'crm' || vaultRole === 'personal' || manifest?.schema === 'crm.personal/1') return 'owner';
  if (owns === 'owner' || owns === 'root' || owns === 'created') return 'owner';
  const root = manifest?.trust_root;
  if (fp && root && typeof root === 'object') {
    if (root.fp === fp) return 'owner';
    if (root.person && personByKey(v, fp) === root.person) return 'owner';
  }
  if (!(root && typeof root === 'object') && !manifest?.owner_fp) return 'power';
  return 'member';
}

// A decision's title in plain words (crm-ux-032): its title; until every decision has one, its question with ids taken
// out: org-, case-, person- and task ids become plain nouns, 8-character vault ids "the vault", agent names "an agent",
// and fingerprints go. Ids, refs and key names
// stay under "Show the record".
const ID_WORDS = [
  [/\bsha256:[0-9a-f]{6,64}\b/g, ''],
  [/\b(?:cl|account)-\d+\.[a-z0-9-]+(?:\.[a-z0-9-]+)*(?:@[A-Za-z0-9.-]+)?/g, 'an agent'],
  [/\b[a-z0-9-]+\.[a-z0-9.-]+@[A-Za-z][A-Za-z0-9.-]+\b/g, 'an agent'],
  [/\borg-task\d+\b|\btask\d{3,}\b/g, 'a task'],
  [/\borg-dec\d+\b/g, 'a decision'],
  [/\bcase-[a-z0-9]+\b/g, 'an invitation'],
  [/\bperson-[a-z0-9]+\b/g, 'a person'],
  [/\borg-[a-z0-9]*\d[a-z0-9]*\b/g, 'a company'],
  [/\b(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{8}\b/g, 'the vault'],
];
export function stripIds(text) {
  let s = String(text || '');
  for (const [re, to] of ID_WORDS) s = s.replace(re, to);
  // Two replaced words in a row read badly ("an agent asks an agent"): keep only the first (cl-1.crm.design).
  const WORDS = '(a task|a decision|an invitation|a person|a company|the vault|an agent)';
  s = s.replace(new RegExp(`${WORDS}((?:\\s+\\S+){0,1}\\s+)${WORDS}`, 'g'), (m, a, mid) => `${a}${mid.replace(/\s+$/, '')}`.replace(/\s+(to|for|of|and|asks|with)$/, ''));
  return s.replace(/\(\s*[,;]?\s*\)/g, '').replace(/\s+([,.;:?!])/g, '$1').replace(/([,;:])(?=[,;:.?!])/g, '').replace(/\s{2,}/g, ' ').trim();
}
export const plainTitle = (d) => String(d?.title || '').trim() || stripIds(d?.question) || 'A decision';

// The menu by profile (crm-ux-035). Owner: Decisions, Today, Board, People, then You. Member: the vault's own sections
// (manifest.sections, through the model's sectionsFor), with Import and Unlinked threads under More, then You. After the
// sherpa's walk 16 (cl-1.crm.design, 22:04 UTC) the role decides what a member's menu may carry at all: never the Hot list
// (the site owner's pipeline); People never in the main list, only under More as "The team", and only when the vault has
// team members or agents to show (opts.team), so no menu link leads to a page that only points elsewhere.
// Invitee: no menu until a vault is open. Ask is a button and the theme lives on You, for every profile.
// navFor -> { items: [{ id, title }], more: [{ id, title }] }
// "Lead board", the page's own name, in the menu too (cl-1.crm.design, org-task0076: one name in both places).
// Density (Dinis Cruz, ~02:07 UTC 8 Dec 2026, on his picture 5 of More: "you should show all the ones that are relevant
// here ... some of those should be on the main thing"; cl-2.crm.ux with cl-2.crm.designer's icons): the owner's bar also
// carries Hot list, Follow-ups, Contacts and Outbox; More keeps the rare ones (Import, Unlinked threads).
export const OWNER_NAV = [{ id: 'decisions', title: 'Decisions' }, { id: 'today', title: 'Today' }, { id: 'board', title: 'Lead board' }, { id: 'hot', title: 'Hot list' }, { id: 'follow-ups', title: 'Follow-ups' }, { id: 'contacts', title: 'Contacts' }, { id: 'people', title: 'People' }, { id: 'outbox', title: 'Outbox' }];
export const MORE_IDS = ['import', 'threads'];
export const MEMBER_NEVER = ['hot'];
export const TEAM_TITLE = 'The team';
export function navFor(profile, sections, { team = false } = {}) {
  const you = { id: 'me', title: 'You' };
  if (profile === 'invitee') return { items: [], more: [] };
  if (profile === 'owner') return { items: [...OWNER_NAV, you], more: [] };
  const all = (sections || []).filter((x) => !(profile === 'member' && MEMBER_NEVER.includes(x.id)));
  const people = profile === 'member' && all.some((x) => x.id === 'people');
  const inMenu = (x) => !MORE_IDS.includes(x.id) && !(profile === 'member' && x.id === 'people');
  // Today for members (org-task0085, cl-1.crm.design via cl-1.crm.pm): first when the vault's menu has no today section.
  const today = all.some((x) => x.id === 'today') ? [] : [{ id: 'today', title: 'Today' }];
  return { items: [...today, ...all.filter(inMenu), you], more: [...all.filter((x) => MORE_IDS.includes(x.id)), ...(people && team ? [{ id: 'people', title: TEAM_TITLE }] : [])] };
}

// The menu from a person's UX (org-task0044 slice 1, read only; cl-1.crm.design's rules, 1 Dec 2026). ux is the model's
// uxFor(V, person, { profile }) or null; usable is the menu sections this site has a page for, [{ id, title }].
// Every id is checked against usable before use, so a UX file can name only pages that exist here: (1) the invitee has no
// menu until a vault is open; (2) Today and You are never hidden: Today is added at the end when a file leaves it out, You always last;
// (3) a page the person cannot use is skipped, never a dead link; More keeps the file's order and repeats nothing above it.
// menuFor -> { items: [{ id, title }], more: [{ id, title }] }
export function menuFor(profile, ux, usable, { team = false } = {}) {
  if (profile === 'invitee') return { items: [], more: [] };
  // A member's role rules (navFor's), whatever the file or the model's built-in says: no Hot list, and People only under
  // More, as "The team", when there is a team to show.
  const member = profile === 'member';
  const titles = new Map((usable || []).filter((x) => x && typeof x.id === 'string' && !(member && (MEMBER_NEVER.includes(x.id) || x.id === 'people'))).map((x) => [x.id, x.title || x.id]));
  // The owner can always use OWNER_NAV's four pages, whatever the manifest lists (as navFor), under the menu's own names.
  if (profile === 'owner') for (const x of OWNER_NAV) titles.set(x.id, x.title);
  const list = (ids) => (Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string' && id !== 'me' && titles.has(id));
  const ids = [];
  for (const id of list(ux?.sections)) if (!ids.includes(id)) ids.push(id);
  // Today: a file that leaves it out gets it at the end (rule 2); with no file a member gets it first, as navFor
  // (org-task0085), and an owner's built-in already has it.
  if (!ids.includes('today')) { if (String(ux?.from || '').startsWith('ux/')) ids.push('today'); else ids.unshift('today'); }
  const more = [];
  for (const id of list(ux?.more)) if (!ids.includes(id) && !more.includes(id)) more.push(id);
  // An owner never loses one of OWNER_NAV's pages: one a file leaves out goes under More (a vault's menu may not list it).
  if (profile === 'owner') for (const x of OWNER_NAV) if (!ids.includes(x.id) && !more.includes(x.id)) more.push(x.id);
  if (member && team && (usable || []).some((x) => x?.id === 'people')) { titles.set('people', TEAM_TITLE); more.push('people'); }
  const item = (id) => ({ id, title: titles.get(id) || (id === 'today' ? 'Today' : id) });
  return keepAll(profile, { items: [...ids.map(item), { id: 'me', title: 'You' }], more: more.map(item) }, usable, { team });
}
// Nothing a role may use ever leaves the menu; it can only move under More (Dinis Cruz, 2 Dec 2026, via cl-1.crm.design
// and cl-1.conductor.crm, org-task0087: "all the other things should still show up ... they shouldn't be the first ones
// that are visible ... it should be easy to find"). The pages a role may use: every section the vault's menu lists that
// this site has a page for, and an owner's four (OWNER_NAV) whatever the manifest says; never the Hot list for a member
// (the site owner's pipeline, design after walk 16); People for a member only as "The team" when there is a team to show
// (otherwise it only points to Contacts). The first row holds at most FIRST_ROW pages plus You; the rest go under More,
// after what is already there, in the vault's order.
// With icons the bar holds eight pages plus You in one row from 641 px (cl-2.crm.designer's patch C); was 4.
export const FIRST_ROW = 8;
export function mayUse(profile, usable, { team = false } = {}) {
  if (profile === 'invitee') return [];
  const ids = (usable || []).map((x) => x?.id).filter((id) => typeof id === 'string' && MENU_HREFS[id] && id !== 'me');
  // An owner or a power user may use every page this site has (nothing hidden): the vault's own first, then the rest.
  if (profile === 'owner' || profile === 'power') for (const id of [...OWNER_NAV.map((x) => x.id), ...Object.keys(MENU_HREFS)]) if (id !== 'me' && !ids.includes(id)) ids.push(id);
  return ids.filter((id) => !(profile === 'member' && (MEMBER_NEVER.includes(id) || (id === 'people' && !team))));
}
export function keepAll(profile, menu, usable, opts = {}) {
  if (profile === 'invitee') return { items: [], more: [] };
  const titles = new Map((usable || []).filter((x) => x && typeof x.id === 'string').map((x) => [x.id, x.title || x.id]));
  if (profile === 'owner') for (const x of OWNER_NAV) titles.set(x.id, x.title);
  if (profile === 'member') titles.set('people', TEAM_TITLE);
  for (const [id, t] of Object.entries(MENU_TITLES)) if (!titles.has(id)) titles.set(id, t);
  const you = menu.items.filter((x) => x.id === 'me');
  let items = menu.items.filter((x) => x.id !== 'me'), more = [...menu.more];
  const shown = new Set([...items, ...more].map((x) => x.id));
  for (const id of mayUse(profile, usable, opts)) if (!shown.has(id)) { more.push({ id, title: titles.get(id) || id }); shown.add(id); }
  if (items.length > FIRST_ROW) { more = [...items.slice(FIRST_ROW), ...more]; items = items.slice(0, FIRST_ROW); }
  return { items: [...items, ...(you.length ? you : [{ id: 'me', title: 'You' }])], more };
}
// The pages this site has, by menu id (the app's menu and the agent views share it).
// The pages' own names, for a page the vault's menu does not list (sectionsFor gives the rest).
export const MENU_TITLES = { decisions: 'Decisions', today: 'Today', hot: 'Hot list', board: 'Lead board', 'follow-ups': 'Follow-ups', contacts: 'Contacts', people: 'People', outbox: 'Outbox', import: 'Import', threads: 'Unlinked threads', tasks: 'Tasks board', vault: 'Vault', admin: 'Admin' };
export const MENU_HREFS = { me: '#/me', decisions: '#/decisions', today: '#/today', hot: '#/hot', board: '#/board', 'follow-ups': '#/follow-ups', contacts: '#/contacts', people: '#/people', outbox: '#/outbox', import: '#/import', threads: '#/threads', tasks: '#/tasks', vault: '#/vault', admin: '#/admin' }; // tasks: F16's board; vault: F15's Vault page; admin: F1(a)
// The menu a person sees, from the model's uxFor (or null) and the vault's sections (the model's sectionsFor).
export const myMenu = (profile, ux, sections, opts = {}) => menuFor(profile, ux, (sections || []).filter((x) => MENU_HREFS[x?.id]), opts);
// The same menu for the agent views (org-task0044: /app/agent/ shows the menu the person sees).
export const menuDoc = (menu) => { const r = (x) => ({ id: x.id, title: x.title, route: MENU_HREFS[x.id] }); return { items: menu.items.map(r), more: menu.more.map(r) }; };
// The home a later open goes to: the UX's home if the person can use it, else the profile's default (rule 3).
export function homeFor(ux, items, fallback) {
  const ok = new Set((items || []).map((x) => x.id));
  return typeof ux?.home === 'string' && ok.has(ux.home) ? ux.home : fallback;
}
// The menu's markup. hrefs maps an id to its page; esc escapes text for HTML. More (cl-1.crm.design, org-task0087, after
// Dinis's screenshot on 2 Dec): a real dropdown, a button with aria-expanded and a panel that floats under it without
// pushing the layout (wired in app.js: Esc, a click outside and choosing an item close it, focus back to the button). In
// the phone drawer the panel is always listed, after the first row, under a "More" label. The button is marked when the
// current page is under it, and that link carries aria-current; absent when more is empty.
// The icons the sprite in index.html draws, one per menu id (MENU_HREFS), plus more and dot; icon() is the markup for one.
export const NAV_ICONS = new Set(['today', 'decisions', 'hot', 'board', 'follow-ups', 'contacts', 'people', 'outbox', 'import', 'threads', 'me', 'tasks', 'vault', 'admin']);
export const icon = (id) => `<svg class="i" aria-hidden="true" focusable="false"><use href="#i-${id}"></use></svg>`;
// E (Dinis Cruz, 16 Dec 2026: "use the existing Gmail tool site for the email pages"): Email, Sovereign Mail's own site, in
// a new tab, never an iframe or script of it here; in More, after the pages. A fixed address, nothing from a vault.
export const EMAIL_SITE = 'https://gmail.google.tool.sovereignweb.site';
// The only pages of the mail tool the CRM links to (Issues__CRM 2: a link went to /app/draft/, which never existed). A new
// one is added here after it answers live; crm/tests/mail-pages.test.mjs holds every link to this list, and
// crm/tools/check-mail-pages.mjs asks each one live when a change lands. Never a person's address in a link, not after '#' either.
export const MAIL_PAGES = ['/', '/app/mailbox/', '/designs/onboarding/'];
export const MAILBOX_URL = `${EMAIL_SITE}/app/mailbox/`;
export const emailLink = () => `<a href="${MAILBOX_URL}" target="_blank" rel="noopener noreferrer" class="nav-out">${icon('outbox')}<span class="lbl">Email (Inbox, Drafts, Received) ↗</span></a>`;
export function menuHtml(menu, { hrefs, esc, current = null, email = false }) {
  // Icon navigation (cl-2.crm.designer, Dinis Cruz ~02:07 UTC 8 Dec 2026: "start using the little icons ... so you have more
  // space"): each link carries its icon from the sprite in index.html and its title as text in span.lbl, so the name is
  // always in the page (shown, or as a tip on hover and focus); an id with no icon of its own gets the dot.
  const link = (x) => `<a href="${esc(hrefs[x.id])}"${x.id === current ? ' aria-current="page"' : ''}>${icon(NAV_ICONS.has(x.id) ? x.id : 'dot')}<span class="lbl">${esc(x.title)}</span></a>`;
  const ok = (x) => typeof hrefs[x.id] === 'string';
  const items = menu.items.filter(ok), more = menu.more.filter(ok), here = more.some((x) => x.id === current);
  return items.map(link).join('\n') + (more.length ? `\n<div class="nav-more${here ? ' here' : ''}"><button type="button" class="nav-more-btn" aria-expanded="false" aria-controls="nav-more-panel">${icon('more')}<span class="lbl">More</span></button><div class="nav-more-panel" id="nav-more-panel" hidden><p class="nav-more-h">More</p>${more.map(link).join('')}${email ? emailLink() : ''}</div></div>` : '');
}
// The design and theme a UX asks for, each only if it is on the model's list (designs, themes); null means the browser's
// own choice, so an unknown value never breaks the page.
export function lookFor(ux, { designs = [], themes = [] } = {}) {
  const pick = (x, list) => (typeof x === 'string' && list.includes(x) ? x : null);
  return { design: pick(ux?.design, designs), theme: pick(ux?.theme, themes) };
}
// The one read-only line on You (rule 4): "How it looks for you: <design>, <theme>. <why>" from a file, or "Built-in for
// members" (owners, invitees) with none. Plain text; the caller escapes it. labels maps a design or theme to its name.
export function uxLine(ux, profile, { designs = [], themes = [], labels = {} } = {}) {
  const who = { owner: 'owners', invitee: 'invitees', member: 'members', power: 'power users' }[profile] || 'members';
  if (!ux || !String(ux.from || '').startsWith('ux/')) return `Built-in for ${who}`;
  const look = lookFor(ux, { designs, themes }), name = (x) => labels[x] || (x ? x[0].toUpperCase() + x.slice(1) : '');
  const parts = [look.design, look.theme].filter(Boolean).map(name);
  const why = typeof ux.why === 'string' && ux.why.trim() && ux.why.length <= 200 ? ` ${ux.why.trim().replace(/[\u0000-\u001f]/g, ' ')}` : '';
  return `How it looks for you: ${parts.length ? parts.join(', ') : 'your browser\'s own'}.${why}`;
}

// Pages at the top of the menu have no trail of where you have been (crm-ux-034).
export const TOP_PAGES = new Set(['today', 'decisions', 'board', 'people', 'welcome', 'me', 'hot', 'follow-ups', 'contacts', 'outbox', 'import', 'threads', 'for', 'open']);
export const isTopPage = (page) => TOP_PAGES.has(page || 'today');

// The first open of a vault in this browser goes to #/welcome (crm-ux-030); later opens go to the person's home. A flag
// per vault id in this browser's storage, never sent anywhere. Storage that throws (private windows) counts as opened,
// so nobody is sent to the welcome over and over.
export const openedKey = (vaultId) => `crm.opened.${vaultId}`;
export function firstOpen(storage, vaultId) {
  if (!vaultId) return false;
  try { return storage.getItem(openedKey(vaultId)) == null; } catch { return false; }
}
export function markOpened(storage, vaultId, at = new Date().toISOString()) {
  if (!vaultId) return;
  try { storage.setItem(openedKey(vaultId), at); } catch {}
}
export const landingFor = (first, home = '#/today') => (first ? '#/welcome' : home);

// The one decisions line on Today (crm-ux-031). Today never lists decisions. The owner sees how many wait; anyone else sees
// a line only for decisions whose decider is them (their person id in this vault). null: no line.
export function decisionsLine(profile, queue, personId = null) {
  const mine = profile === 'owner' ? queue : queue.filter((x) => personId && x.d?.decider === personId);
  const n = mine.length;
  if (!n) return null;
  return { n, text: `${n} ${n === 1 ? 'decision waits' : 'decisions wait'} for you.`, href: '#/decisions' };
}


// Next for you (crm-ux-031, the model's nextForYou): only items that can finish. An item is done when its done_when is met
// in this browser (a button clicked, a route visited, a vault created), or when its task's stage was written as done
// ("Mark done", which the model's nextForYou already leaves out). The pane is not drawn when nothing is left.
//   seen: { clicked: Set of button ids, visited: Set of routes, vault_created: boolean }
export function doneInBrowser(item, seen = {}) {
  const w = item?.done_when || {};
  if (w.kind === 'clicked') return !!seen.clicked?.has(w.target);
  if (w.kind === 'visited') return !!seen.visited?.has(w.target);
  if (w.kind === 'vault_created') return !!seen.vault_created;
  return false;
}
export function nextItems(nfy, seen = {}) {
  return (nfy?.items || []).filter((x) => !doneInBrowser(x, seen));
}
// What the item's button does: go to a route, press a button, make a vault, or mark it done.
export function itemAction(item) {
  const w = item?.done_when || {};
  if (w.kind === 'visited') return { kind: 'go', href: w.target, label: 'Open' };
  if (w.kind === 'clicked') return { kind: 'press', target: w.target, label: 'Do it' };
  if (w.kind === 'vault_created') return { kind: 'go', href: '#/me', label: 'Start my vault' };
  return { kind: 'mark', label: 'Mark done' };
}

// Where the browser keeps what it has seen for done_when, per vault: clicked button ids and visited routes.
export const seenKey = (vaultId) => `crm.seen.${vaultId || 'demo'}`;
export function readSeen(storage, vaultId) {
  let raw = null; try { raw = JSON.parse(storage.getItem(seenKey(vaultId)) || 'null'); } catch {}
  const list = (x) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string').slice(-200) : []);
  return { clicked: new Set(list(raw?.clicked)), visited: new Set(list(raw?.visited)) };
}
export function noteSeen(storage, vaultId, kind, value) {
  if (!['clicked', 'visited'].includes(kind) || typeof value !== 'string' || !value) return;
  const s = readSeen(storage, vaultId); if (s[kind].has(value)) return;
  s[kind].add(value);
  try { storage.setItem(seenKey(vaultId), JSON.stringify({ clicked: [...s.clicked], visited: [...s.visited] })); } catch {}
}

// One queue for "Next for you", on Today and the welcome alike (org-task0076; cl-1.crm.design: the page and the pane
// must never disagree): the decisions waiting for this person first, then their tasks that can finish, then what needs
// them (overdue, then due soon, as the dashboard orders it). Each item is in crm-next-for-you's shape:
//   { id, title, why, action: { label, href }, done_when: { kind } }.
// decisions: decisionQueue rows already filtered for the profile; tasks: nextItems(); needs: dashboard().needsYou.
export function oneQueue({ decisions = [], tasks = [], needs = [] } = {}, { href = {}, whyText = {}, dueText = () => '' } = {}) {
  const dec = decisions.map((x) => ({ id: `decision:${x.id}`, kind: 'decision', title: plainTitle(x.d), why: [x.d.why ? String(x.d.why) : '', dueText(x)].filter(Boolean).join(' ') || 'Only you can decide this.',
    action: { label: 'Decide', href: href.decision ? href.decision(x.id) : `#/decision/${x.id}` }, done_when: { kind: 'answered' } }));
  const tsk = tasks.map((t) => ({ id: t.id, kind: 'task', title: t.title, why: t.next_step || '', action: itemAction(t).kind === 'go' ? { label: itemAction(t).label, href: itemAction(t).href } : { label: itemAction(t).label }, done_when: t.done_when, task: t }));
  const nd = needs.map((r) => {
    const w = (r.why || [])[0], draft = w === 'draft';
    return { id: `lead:${r.org}`, kind: 'lead', title: r.next_step ? `${r.name}: ${r.next_step}` : r.name, why: whyText[w] || '',
      action: draft && href.draft ? { label: 'Review the draft', href: href.draft(r) } : { label: 'Log the follow-up', href: `#/company/${r.org}?log=1` }, done_when: { kind: 'state' } };
  });
  return [...dec, ...tsk, ...nd];
}
