// The first visit (org-task0064; cl-1.crm.design's ledger crm-ux-030 to 035, prototypes "Welcome and Next for You" and
// "Decided for You", 1 Dec 2026). Pure helpers, shared by app.js and the tests: who the reader is (their profile), the
// menu for that profile, the first open of a vault in this browser, the one decisions line on Today, and the items of
// "Next for you" that can finish. Nothing here reads the page or the network; storage is passed in.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.

// The reader's profile. 'invitee': came from an invite link and has no vault open yet. 'owner': the open vault is their
// own personal vault, or the vault's manifest names them (the name set in this browser) as its owner; the demo is shown
// as its owner sees it (Owner A). 'member': anyone else with a vault open.
export const PROFILES = ['owner', 'member', 'invitee'];
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase() && String(a || '').trim() !== '';
export function profileFor({ mode = 'demo', manifest = null, name = '', vaultRole = '', invited = false } = {}) {
  if (mode === 'demo') return invited ? 'invitee' : 'owner';
  if (vaultRole === 'crm' || vaultRole === 'personal' || manifest?.schema === 'crm.personal/1') return 'owner';
  if (same(manifest?.owner, name)) return 'owner';
  return 'member';
}

// The menu by profile (crm-ux-035). Owner: Decisions, Today, Board, People, then You. Member: the vault's own sections
// (manifest.sections, through the model's sectionsFor), then You. Invitee: You only. Ask is a button and the theme lives
// on You, for every profile.
export const OWNER_NAV = [{ id: 'decisions', title: 'Decisions' }, { id: 'today', title: 'Today' }, { id: 'board', title: 'Board' }, { id: 'people', title: 'People' }];
export function navFor(profile, sections) {
  const you = { id: 'me', title: 'You' };
  if (profile === 'invitee') return [you];
  if (profile === 'owner') return [...OWNER_NAV, you];
  return [...(sections || []), you];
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

// A decision's title in plain words (crm-ux-032): its short title, else its question. Ids, refs and key names stay under
// "Show the record".
export const plainTitle = (d) => String(d?.title || d?.question || '').trim() || 'A decision';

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
