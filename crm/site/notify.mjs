// Notifications in the CRM, slice 1 (the outside team's first request, in their note in crm/notes/, Answers, 2 Dec 2026;
// signed cl-8.decisions record 2026-12-04__crm-feature-requests-final, item 1): a tag, a task assigned to you or claimed
// by someone else, a blocker and a call request reach the people they name, as a list on For you and a count on Today.
// The record's conditions, kept here:
// - in the app only: nothing is sent anywhere (no email, push or webhook); the list is worked out in this browser from
//   the vault that is already open, so it shows only to someone who can already read those records;
// - a notification carries ids and a short fixed label, never the record's text: what it is about is read on the
//   record's own page, through the link;
// - "new" is kept in this browser only: the time this person last looked at For you in this vault (localStorage), which
//   holds no content.
// By cl-8.crm.vault-share@dinis, 4 Dec 2026. Apache-2.0.

export const NOTIFY_KINDS = ['tag', 'assigned', 'claimed', 'blocker', 'call'];
const LABEL = {
  tag: { comment: 'You were tagged in a comment', challenge: 'You were tagged in a challenge', task: 'You were tagged in a task', initiative: 'You were tagged in an initiative' },
  assigned: 'A task was given to you',
  claimed: 'A task you are tagged in was claimed',
  blocker: 'A blocker was raised',
  call: 'You were asked to a call',
};
const HREF = { lead: (id) => `#/company/${id}`, task: (id) => `#/task/${id}`, initiative: (id) => `#/initiative/${id}`, decision: (id) => `#/decision/${id}`, page: () => '#/today' };
const href = (type, id) => (HREF[type] ? HREF[type](encodeURIComponent(id)) : '#/today');
const tagged = (r, pid) => Array.isArray(r?.tagged) && r.tagged.includes(pid);
const time = (t) => (Number.isNaN(Date.parse(t || '')) ? 0 : Date.parse(t));

// Every notification for person pid in vault v, newest first: [{ key, kind, label, at, href, about: { type, id } }].
// key is stable (the same event always has the same key). myName: this person's name as records write it in "by", so
// what they did themselves is left out. Nothing here copies a record's title or text.
export function notificationsFor(v, pid, { myName = '' } = {}) {
  if (!v || !pid) return [];
  const me = String(myName || '').trim().toLowerCase();
  const mine = (r) => (r?.by_id && r.by_id === pid) || (me && String(r?.by || '').trim().toLowerCase() === me);
  const out = [];
  const tasks = v.tasks || [], initiatives = v.initiatives || [];
  const owns = (type, id) => (type === 'task' ? tasks : type === 'initiative' ? initiatives : []).some((x) => x.id === id && x.owner_id === pid);
  // Nothing about a deleted task or initiative (a tombstone, slice 2): it has left every list.
  const gone = new Set([...(v.gone?.task || []), ...(v.gone?.initiative || [])].map((r) => `${r.id}`));
  for (const c of v.comments || []) {
    if (!c?.id || !c.on?.type || mine(c) || (['task', 'initiative'].includes(c.on.type) && gone.has(c.on.id))) continue;
    const about = { type: c.on.type, id: c.on.id }, base = { at: c.at, href: href(c.on.type, c.on.id), about, ref: { type: 'comment', id: c.id } };
    if (c.kind === 'call' && (c.call?.with?.includes(pid) || tagged(c, pid))) out.push({ key: `call:${c.id}`, kind: 'call', label: LABEL.call, ...base });
    else if (c.kind === 'blocker' && (tagged(c, pid) || owns(c.on.type, c.on.id))) out.push({ key: `blocker:${c.id}`, kind: 'blocker', label: LABEL.blocker, ...base });
    else if (tagged(c, pid) && ['comment', 'challenge'].includes(c.kind)) out.push({ key: `tag:${c.id}`, kind: 'tag', label: LABEL.tag[c.kind], ...base });
  }
  for (const t of tasks) {
    if (!t?.id) continue;
    const about = { type: 'task', id: t.id }, h = Array.isArray(t.history) ? t.history : [];
    // The line that gave the task its current owner: the last history line naming that owner.
    const given = t.owner_id ? [...h].reverse().find((x) => x?.owner && x.owner === t.owner) : null;
    if (t.owner_id === pid && given && !(me && String(given.by || '').trim().toLowerCase() === me)) {
      out.push({ key: `assigned:${t.id}:${given.at}`, kind: 'assigned', label: LABEL.assigned, at: given.at, href: href('task', t.id), about, ref: about });
    } else if (t.owner_id && t.owner_id !== pid && tagged(t, pid) && given) {
      out.push({ key: `claimed:${t.id}:${given.at}`, kind: 'claimed', label: LABEL.claimed, at: given.at, href: href('task', t.id), about, ref: about });
    }
    if (tagged(t, pid) && !(t.owner_id === pid && given)) {
      const by = h.find(() => true)?.by || t.owner || '';
      if (!(me && String(by).trim().toLowerCase() === me)) out.push({ key: `tag:task:${t.id}`, kind: 'tag', label: LABEL.tag.task, at: t.created_at || t.updated_at, href: href('task', t.id), about, ref: about });
    }
  }
  for (const i of initiatives) {
    if (!i?.id || !tagged(i, pid) || i.owner_id === pid) continue;
    const about = { type: 'initiative', id: i.id };
    out.push({ key: `tag:initiative:${i.id}`, kind: 'tag', label: LABEL.tag.initiative, at: i.created_at || i.updated_at, href: href('initiative', i.id), about, ref: about });
  }
  const seen = new Set();
  return out.filter((n) => n.at && !seen.has(n.key) && seen.add(n.key)).sort((a, b) => time(b.at) - time(a.at) || a.key.localeCompare(b.key));
}

// "New" in this browser: the time this person last opened For you in this vault. Only a time is kept, never content.
const SEEN = (vaultId, pid) => `crm.notify.seen.${vaultId || 'demo'}.${pid}`;
export function lastSeen(storage, vaultId, pid) { try { return storage?.getItem(SEEN(vaultId, pid)) || ''; } catch { return ''; } }
export function markSeen(storage, vaultId, pid, at = new Date().toISOString()) { try { storage?.setItem(SEEN(vaultId, pid), at); } catch {} }
// What a visit to For you has seen: up to now, or up to the newest one shown if a clock put that later.
export const seenUpTo = (list, now = new Date().toISOString()) => (list.length && time(list[0].at) > time(now) ? list[0].at : now);
export const isNew = (n, seen) => !seen || time(n.at) > time(seen);
export const newCount = (list, seen) => list.filter((n) => isNew(n, seen)).length;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const day = (t) => { const d = new Date(time(t)); return Number.isNaN(d.getTime()) || !time(t) ? '' : d.toISOString().slice(0, 10); };
// The section on For you. list: notificationsFor's; seen: lastSeen before this visit.
export function notificationsSection(list, seen) {
  const n = newCount(list, seen);
  const row = (x) => `<li class="notify notify-${esc(x.kind)}" data-key="${esc(x.key)}">${isNew(x, seen) ? '<span class="badge">New</span> ' : ''}<a href="${esc(x.href)}">${esc(x.label)}</a> <span class="small muted">${esc(day(x.at))}</span></li>`;
  return `<section class="notifications" aria-labelledby="h-notify"><h2 id="h-notify">Notifications</h2>
  <p class="small muted">${list.length ? `${n ? `${n} new since you last looked.` : 'Nothing new since you last looked.'} Tags, tasks given to you or claimed, blockers and call requests, in this vault. Open one to read it.` : 'Nothing yet. When someone tags you, gives you a task, raises a blocker or asks you to a call, it shows here.'}</p>
  ${list.length ? `<ul class="list notify-list">${list.slice(0, 50).map(row).join('')}</ul>` : ''}</section>`;
}
// The one line on Today, or '' when nothing is new.
export const todayLine = (list, seen) => { const n = newCount(list, seen); return n ? `<a class="button" id="notify-note" href="#/for">${n} new ${n === 1 ? 'notification' : 'notifications'} for you →</a>` : ''; };
