// The lead follow-up screens (org-task0025): comments with blockers, calls and replies; initiatives; taking a task;
// what a person was tagged in. The model side (commentFile, initiativeFile, leadInitiativesFile, claimTaskFile, taggedIn)
// is cl-1.conductor.crm's and cl-1.crm.ontologist's, in crm/model/crm.mjs. Here: the HTML only, from the vault as read,
// and the files a form prepares. Nothing here reads the page or the network; app.js wires the buttons and "Write it".
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { ticks as editTicks, proposalTime, proposalLabel, validProposal } from './crud.mjs';
import { commentsOn, openBlockers, openCalls, openChallenges, commentFile, initiativeFile, leadInitiativesFile, claimTaskFile, taggedIn, notifyFiles, INITIATIVE_STAGES, isAgentName, AGENT_NAME } from './crm.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const day = (iso) => { const t = Date.parse(iso || ''); return t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };
const when = (iso) => { const t = Date.parse(iso || ''); return t ? `${day(iso)}, ${new Date(t).toISOString().slice(11, 16)} UTC` : ''; };
const personName = (v, id) => (v.people || []).find((p) => p.id === id)?.name || id;
// A person's name as the pages show it (org-task0078, cl-1.crm.design): their name, or "New member" in the muted colour,
// never an id or an email. To move into the shared displayName(person) when org-task0078 lands.
export const displayName = (p) => String(p?.name || '').trim();
export const nameHtml = (name) => (String(name || '').trim() ? esc(String(name).trim()) : '<span class="muted">New member</span>');
const authorHtml = (v, c) => { const p = c.by_id ? (v.people || []).find((x) => x.id === c.by_id) : null; return nameHtml(p ? displayName(p) : c.by); };
const iniStage = (id) => INITIATIVE_STAGES.find((s) => s.id === id)?.name || id;

// Who can be tagged: the team and its agents. A vault without them lists everyone, and says so.
export function tagCandidates(v) {
  const team = (v.people || []).filter((p) => p.type === 'team' || p.type === 'agent');
  const list = team.length ? team : (v.people || []);
  return { all: !team.length, people: [...list].sort((a, b) => String(a.name).localeCompare(String(b.name))) };
}

// The open state of one comment, as its badge says it.
function openKind(v, c) {
  if (c.kind === 'blocker') return openBlockers(v, c.on.type, c.on.id).some((x) => x.id === c.id) ? 'blocker' : '';
  if (c.kind === 'call') return openCalls(v, c.on.type, c.on.id).some((x) => x.id === c.id) ? 'call' : '';
  if (c.kind === 'challenge') return openChallenges(v, c.on.type, c.on.id).some((x) => x.id === c.id) ? 'challenge' : '';
  return '';
}
// The badge says the state first, so a screen reader hears it first (cl-1.crm.design): "Open blocker", "Call asked" while
// open, "Resolved"; a closed blocker or call keeps its plain kind.
const BADGE = { blocker: ['Open blocker', 'Blocker'], call: ['Call asked', 'Call'], resolved: ['Resolved', 'Resolved'], challenge: ['Open challenge', 'Challenge'] };
function badge(v, c) {
  if (c.call?.booked) return `<span class="badge ok">Call booked: ${esc(when(c.call.booked))}</span>`;
  const b = BADGE[c.kind]; if (!b) return '';
  const open = !!openKind(v, c);
  return `<span class="badge${open ? ' warn' : ''}">${open ? b[0] : b[1]}</span>`;
}

// One comment and, under it, its replies (a reply's replies stay under the comment they answer).
// F8-2 (crm.security, 01:39 UTC 16 Dec 2026): what an agent writes is untrusted text, so its notes say so on the page. An
// agent's name is <role parts>@<owner> (cl-2.crm.workflow@dinis, a.crm.dev@SovereignWebsite.dinis); a person's has no '@'.
export const isAgentAuthor = (by) => AGENT_NAME.test(String(by || '').trim()); // the form only; pages use isAgentName(v, by)
function commentItem(v, c, all, canEdit, who = null) {
  const open = openKind(v, c), replies = all.filter((r) => r.reply_to === c.id);
  const tags = [...(c.tagged || [])].map((id) => esc(personName(v, id))).join(', ');
  const withWho = (c.call?.with || []).map((id) => esc(personName(v, id))).join(', ');
  const mine = canEdit && isAuthorOf(c, who);
  const acts = canEdit ? `<p class="c-acts"><button type="button" class="small quiet" data-c-reply="${esc(c.id)}" data-c-open="${esc(open)}">Reply</button>${open ? ` <button type="button" class="small quiet" data-c-reply="${esc(c.id)}" data-c-open="${esc(open)}" data-c-as="resolved">Mark resolved</button>` : ''}${open === 'call' ? ` <button type="button" class="small quiet" data-c-reply="${esc(c.id)}" data-c-open="call" data-c-as="book">Book the call</button>` : ''}${mine ? ` <button type="button" class="small quiet" data-delete="comment" data-id="${esc(c.id)}">Delete</button>` : ''}</p>${mine ? commentEditForm(v, c) : ''}${noIdNote(v, c, who)}` : '';
  return `<li class="comment${isAgentName(v, c.by) ? ' by-agent' : ''}" id="c-${esc(c.id)}"><p class="c-head">${badge(v, c)} <strong>${authorHtml(v, c)}</strong>${isAgentName(v, c.by) ? ' <span class="small warn agent-note">an agent\'s note: its own words, not checked</span>' : ''} <span class="small muted">${esc(day(c.at))}</span></p>
  <p class="c-text">${esc(c.text)}</p>${withWho ? `<p class="small">On the call: ${withWho}${(c.call.slots || []).length ? `<br>Proposed times: ${c.call.slots.map((s) => esc(proposalLabel(s))).join(' or ')}` : ''}</p>` : ''}${tags ? `<p class="small muted">Tagged: ${tags}</p>` : ''}
  ${acts}${replies.length ? `<ul class="list replies">${replies.map((r) => commentItem(v, r, all, canEdit, who)).join('')}</ul>` : ''}</li>`;
}

// The Comments section of a lead, task or initiative: the thread and, where the vault can be written, the form.
// Slice 2b (record 2026-12-04__crm-feature-requests-final, item 2): the author of a comment, blocker or call request may
// edit its text, tags and, for a call, who is on it and when it could be, or delete it (a tombstone, restorable here).
// who: { pid, name } of the reader. By cl-8.crm.vault-share@dinis, 4 Dec 2026.
// By person id only (cl-8.security: a display name is not an identity). An old comment with no by_id is read-only, with a
// plain line saying why; the vault's owner (who.owner, read from owner_fp) can say whose it is.
const isAuthorOf = (c, who) => !!who && !!c.by_id && !!who.pid && c.by_id === who.pid;
const NO_ID_LINE = 'Written before comments kept a person id, so nobody can edit or delete it here.';
function claimForm(v, c, who) {
  if (!who?.owner) return '';
  const n = esc(c.id), name = String(c.by || '').trim().toLowerCase();
  const people = [...(v.people || [])].sort((a, b) => (String(b.name || '').trim().toLowerCase() === name) - (String(a.name || '').trim().toLowerCase() === name) || String(a.name).localeCompare(String(b.name)));
  return ` <details class="c-claim"><summary class="small">Say whose it is</summary><form class="open inline" data-c-claim="${n}" autocomplete="off">
    <label>Written by <select name="cc-person">${people.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>
    <button type="submit">Show what will be written</button> <span class="warn"></span>
    <span class="small muted">As the vault's owner. Its history keeps who said so and when.</span></form></details>`;
}
const noIdNote = (v, c, who) => (c.by_id ? '' : `<p class="small muted no-author-id">${NO_ID_LINE}${claimForm(v, c, who)}</p>`);
function firstProposal(id, slots) {
  const [first, ...others] = slots || [];
  // Browsers omit zero seconds from datetime-local values. Match that spelling
  // so submitting an untouched form never looks like a change.
  const valid = validProposal(first);
  const value = valid ? String(first).slice(0, 19).replace(/(T\d{2}:\d{2}):00$/, '$1') : '';
  const note = first && !valid
    ? `<strong>Check the first proposed time.</strong> Leave blank to keep ${esc(proposalTime(first))} or enter a replacement.`
    : first ? `Clear the field to remove ${esc(proposalTime(first))}.` : 'You can leave the time open.';
  const remove = first && !valid ? `<div class="ticks"><label class="tick"><input type="checkbox" name="ce-remove-invalid" aria-describedby="ce-times-${id}"> Remove the invalid first time</label></div>` : '';
  const retained = others.length ? `<br>Other times will stay. ${others.map((s) => esc(proposalLabel(s))).join(' and ')}.` : '';
  return `<p class="small muted" id="ce-times-${id}">${note}${retained}</p>
    <label>First proposed time (UTC) <input name="ce-slot" type="datetime-local" step="1" value="${esc(value)}" aria-describedby="ce-times-${id}"></label>${remove}`;
}
function commentEditForm(v, c) {
  const n = esc(c.id);
  return `<details class="c-edit"><summary class="small">Edit</summary><form class="open" data-c-edit="${n}" autocomplete="off">
    <label class="wide">Text <textarea name="ce-text" rows="3" maxlength="2000" required>${esc(c.text)}</textarea></label>
    ${c.call ? `${editTicks(v, `ce-with-${n}`, c.call.with || [], true)}${firstProposal(n, c.call.slots)}` : ''}
    ${editTicks(v, `ce-tag-${n}`, c.tagged || [])}
    <button type="submit">Show what will be written</button> <span class="warn" role="status"></span></form></details>`;
}
function deletedComments(v, type, id, who) {
  const g = (v.gone?.comment || []).filter((c) => c.on?.type === type && c.on?.id === id);
  if (!g.length) return '';
  return `<details class="record deleted-comments"><summary>Deleted comments <span class="small muted">${g.length}</span></summary><ul class="list">${g.map((c) => `<li><span class="small muted">${esc(c.kind)} by ${authorHtml(v, c)}, deleted on ${esc(day(c.deleted?.at))}</span>${isAuthorOf(c, who) ? ` <button type="button" class="small" data-restore="comment" data-id="${esc(c.id)}">Restore it</button>` : ''}${who ? noIdNote(v, c, who) : ''}</li>`).join('')}</ul></details>`;
}
export function commentsSection(v, type, id, { canEdit = false, who = null } = {}) {
  const all = commentsOn(v, type, id), top = all.filter((c) => !c.reply_to || !all.some((p) => p.id === c.reply_to));
  const nOpen = openBlockers(v, type, id).length, nCalls = openCalls(v, type, id).length;
  const summary = [nOpen ? `${nOpen} open blocker${nOpen === 1 ? '' : 's'}` : '', nCalls ? `${nCalls} call${nCalls === 1 ? '' : 's'} to book` : ''].filter(Boolean).join(', ');
  return `<section class="comments" aria-labelledby="h-comments"><h2 id="h-comments">Comments${all.length ? ` <span class="small muted">${all.length}</span>` : ''}</h2>
  ${summary ? `<p class="warn">${esc(summary)}.</p>` : ''}
  <ul class="list comment-list">${top.map((c) => commentItem(v, c, all, canEdit, who)).join('') || '<li class="muted">No comments yet.</li>'}</ul>
  ${deletedComments(v, type, id, canEdit ? who : null)}
  ${canEdit ? commentForm(v, type, id) : ''}</section>`;
}

function ticks(name, people, legend) {
  return `<fieldset class="ticks" data-ticks="${name}"><legend>${esc(legend)}</legend>${people.map((p) => `<label class="tick"><input type="checkbox" name="${name}" value="${esc(p.id)}"> ${esc(p.name)}</label>`).join('') || '<span class="muted small">Nobody to list yet.</span>'}</fieldset>`;
}
function commentForm(v, type, id) {
  const c = tagCandidates(v);
  return `<details class="add" id="c-add"><summary>Add a comment</summary><form id="c-form" data-on-type="${esc(type)}" data-on-id="${esc(id)}" class="open" autocomplete="off">
    <input type="hidden" id="c-reply" value="">
    <p id="c-replying" class="small" hidden></p>
    <label>What <select id="c-kind"><option value="comment">Comment</option><option value="blocker">Blocker (stays open until resolved)</option><option value="call">Ask for a call</option></select></label>
    <label class="wide">Text <textarea id="c-text" rows="3" maxlength="2000" required></textarea></label>
    <div id="c-call" hidden>${ticks('c-with', c.people, 'Who should be on the call')}<label>Could be (UTC) <input id="c-slot" type="datetime-local"></label></div>
    <div id="c-book" hidden><label>Booked for (UTC) <input id="c-booked" type="datetime-local"></label></div>
    ${ticks('c-tag', c.people, c.all ? 'Tag people (no team members here yet, so everyone is listed)' : 'Tag people')}
    <button type="submit">Show what will be written</button> <button type="button" id="c-cancel-reply" class="quiet" hidden>Not a reply</button> <span id="form-error" class="warn"></span></form></details>`;
}

// The files the comment form prepares: the comment and, for tagged people with a mailbox, a notification each.
// form: { type, id, kind ('comment', 'blocker', 'call', 'resolved' or 'book'), text, reply_to, tagged, with, slot, booked }.
// base: the app's address, for the short plain link each tag's message ends with (Dinis's link rule, 1 Dec 2026, 16:35 UTC).
export function commentFormFiles(v, form, { newId, by, by_id = '', at, from = '', base = 'https://crm.tool.sovereignweb.site/app/' }) {
  const parent = form.reply_to ? (v.comments || []).find((c) => c.id === form.reply_to) : null;
  const iso = (local) => (local ? new Date(local.length === 16 ? local + ':00Z' : local).toISOString() : '');
  let kind = form.kind, call = null;
  if (kind === 'book') {
    if (!parent?.call) throw new Error('Book the call answers a call that was asked');
    if (!form.booked) throw new Error('Give the day and time it is booked for');
    kind = 'comment'; call = { with: parent.call.with, booked: iso(form.booked) };
  } else if (kind === 'call') {
    if (!(form.with || []).length) throw new Error('Tick who should be on the call');
    call = { with: form.with, ...(form.slot ? { slots: [iso(form.slot)] } : {}) };
  }
  const files = commentFile(v, { id: newId('c'), on: { type: form.type, id: form.id }, kind, text: form.text, by, by_id, at, tagged: form.tagged || [], reply_to: form.reply_to || '', call });
  if (from) files.push(...notifyFiles(v, files[0].record, { from, at, open: base + HREF[form.type](form.id) }));
  return files;
}

// A summary of what the comment form will write, in plain words (the files fold under it).
export function commentSummary(v, files) {
  const c = files[0].record, tags = (c.tagged || []).map((id) => esc(personName(v, id)));
  const what = c.call?.booked ? `Books the call for ${esc(when(c.call.booked))}` : c.kind === 'resolved' ? 'Marks it resolved' : c.kind === 'blocker' ? 'A blocker, open until someone marks it resolved' : c.kind === 'call' ? `Asks for a call with ${c.call.with.map((id) => esc(personName(v, id))).join(', ')}` : c.reply_to ? 'A reply' : 'A comment';
  const told = files.length - 1;
  return `<p>${what}, by ${nameHtml(c.by)}:</p><blockquote>${esc(c.text)}</blockquote>${tags.length ? `<p class="small">Tagged: ${tags.join(', ')}. ${told ? `${told} of them get${told === 1 ? 's' : ''} a message in their mailbox; the others see it on Today.` : 'They see it on Today.'}</p>` : ''}<p class="small muted">A comment is never edited: a correction is a new comment.</p>`;
}

// ===== Initiatives =====
// A lead's initiatives, for its facts, with Leave buttons and a Join form where the vault can be written.
export function leadInitiatives(v, org, { canEdit = false } = {}) {
  const lead = (v.leads || []).find((l) => l.org === org), ids = lead?.initiatives || [];
  const list = ids.map((i) => (v.initiatives || []).find((x) => x.id === i) || { id: i, title: i });
  const can = (v.initiatives || []).filter((i) => i.stage === 'open' && !ids.includes(i.id));
  const shown = list.map((i) => `<a href="#/initiative/${esc(i.id)}">${esc(i.title)}</a>${canEdit ? ` <button type="button" class="small quiet" data-ini-leave="${esc(i.id)}" data-org="${esc(org)}" aria-label="Leave ${esc(i.title)}">Leave initiative</button>` : ''}`).join(', ');
  const join = canEdit && can.length ? `<details class="add inline-add"><summary>Join an initiative</summary><form id="ini-join" data-org="${esc(org)}" class="open inline" autocomplete="off">
    <label>Initiative <select id="ini-pick">${can.map((i) => `<option value="${esc(i.id)}">${esc(i.title)}</option>`).join('')}</select></label>
    <button type="submit">Show what will be written</button> <span id="form-error" class="warn"></span></form></details>` : '';
  return `<dt>Initiatives</dt><dd>${shown || '<span class="muted">None</span>'} <a class="small" href="#/initiatives">All initiatives</a>${join}</dd>`;
}
// Plain summaries for the initiative writes (the files fold under them).
export function initiativeSummary(v, files, what) {
  const r = files[0].record, ini = (id) => esc((v.initiatives || []).find((i) => i.id === id)?.title || r.title || id);
  const org = (id) => esc((v.orgs || []).find((o) => o.id === id)?.name || id);
  if (what === 'join' || what === 'leave') { const before = (v.leads || []).find((l) => l.org === r.org)?.initiatives || [], now = r.initiatives || [];
    const changed = what === 'join' ? now.filter((i) => !before.includes(i)) : before.filter((i) => !now.includes(i));
    return `<p>${org(r.org)} ${what === 'join' ? 'joins' : 'leaves'} ${changed.map(ini).join(', ')}.</p><p class="small muted">Only the lead's list of initiatives changes.</p>`; }
  if (what === 'new') return `<p>A new initiative, <strong>${esc(r.title)}</strong>, owned by ${esc(r.owner)}, open.</p>${r.about ? `<p class="small">${esc(r.about)}</p>` : ''}`;
  return `<p><strong>${esc(r.title)}</strong> becomes ${esc(iniStage(r.stage))}.</p>`;
}
export const joinFiles = (v, org, ini, at) => leadInitiativesFile(v, org, { add: [ini], at });
export const leaveFiles = (v, org, ini, at) => leadInitiativesFile(v, org, { remove: [ini], at });

const leadsOf = (v, id) => (v.leads || []).filter((l) => (l.initiatives || []).includes(id));
const tasksOf = (v, id) => (v.tasks || []).filter((t) => t.initiative === id);

export function initiativesPage(v, { canEdit = false, me = '' } = {}) {
  const list = [...(v.initiatives || [])].sort((a, b) => INITIATIVE_STAGES.findIndex((s) => s.id === a.stage) - INITIATIVE_STAGES.findIndex((s) => s.id === b.stage) || String(a.title).localeCompare(String(b.title)));
  return `<h1>Initiatives</h1><p class="muted">Work that several leads and tasks serve. A lead joins one from its page; a task names its initiative.</p>
  ${canEdit ? `<details class="add"><summary>Start an initiative</summary><form id="ini-new" class="open" autocomplete="off">
    <label>Title <input id="ini-title" required maxlength="120"></label>
    <label class="wide">About <input id="ini-about" maxlength="200" placeholder="one line: what it is for"></label>
    <label>Owner <input id="ini-owner" value="${esc(me)}" required></label>
    <button type="submit">Show what will be written</button> <span id="form-error" class="warn"></span></form></details>` : ''}
  <div class="scroll"><table class="grid"><thead><tr><th>Initiative</th><th>Stage</th><th>Owner</th><th>Leads</th><th>Tasks</th></tr></thead><tbody>
  ${list.map((i) => `<tr><td><a href="#/initiative/${esc(i.id)}">${esc(i.title)}</a>${i.about ? `<div class="small muted">${esc(i.about)}</div>` : ''}</td><td>${esc(iniStage(i.stage))}</td><td>${esc(i.owner)}</td><td>${leadsOf(v, i.id).length}</td><td>${tasksOf(v, i.id).length}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No initiatives yet.</td></tr>'}
  </tbody></table></div>`;
}

export function initiativePage(v, id, { canEdit = false, back = { h: '#/initiatives', t: 'Initiatives' }, orgName = (x) => x, taskStage = (x) => x, who = null } = {}) {
  const i = (v.initiatives || []).find((x) => x.id === id);
  if (!i) return `<p>No such initiative. <a href="#/initiatives">All initiatives</a></p>`;
  const leads = leadsOf(v, id), tasks = tasksOf(v, id);
  return `<p><a href="${esc(back.h)}">← ${esc(back.t)}</a></p>
  <h1>${esc(i.title)}</h1>${i.about ? `<p class="lead">${esc(i.about)}</p>` : ''}
  <dl class="facts"><dt>Stage</dt><dd>${esc(iniStage(i.stage))}</dd><dt>Owner</dt><dd>${esc(i.owner)}</dd>${(i.tagged || []).length ? `<dt>Tagged</dt><dd>${i.tagged.map((p) => esc(personName(v, p))).join(', ')}</dd>` : ''}<dt>Started</dt><dd>${esc(day(i.created_at))}</dd></dl>
  ${canEdit ? `<details class="add"><summary>Change its stage</summary><form id="ini-stage" data-ini="${esc(id)}" class="open inline" autocomplete="off">
    <label>Stage <select id="ini-stage-pick">${INITIATIVE_STAGES.map((s) => `<option value="${esc(s.id)}"${s.id === i.stage ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <button type="submit">Show what will be written</button> <span id="form-error" class="warn"></span></form></details>` : ''}
  <h2>Leads <span class="small muted">${leads.length}</span></h2>
  <ul class="list">${leads.map((l) => `<li><a href="#/company/${esc(l.org)}">${esc(orgName(l.org))}</a> <span class="muted small">${esc(l.owner || 'no owner')}${l.next_step ? ' · next: ' + esc(l.next_step) : ''}</span></li>`).join('') || '<li class="muted">No lead has joined yet. A lead joins from its company page.</li>'}</ul>
  <h2>Tasks <span class="small muted">${tasks.length}</span></h2>
  <ul class="list">${tasks.map((t) => `<li><a href="#/task/${esc(t.id)}">${esc(t.title || t.id)}</a> <span class="muted small">${esc(taskStage(t.stage))} · ${esc(t.owner || 'nobody yet')}</span></li>`).join('') || '<li class="muted">No task serves it yet.</li>'}</ul>
  ${commentsSection(v, 'initiative', id, { canEdit, who })}`;
}
export function newInitiativeFiles(v, { title, about, owner, newId, at }) {
  if (!String(title || '').trim()) throw new Error('An initiative needs a title');
  if (!String(owner || '').trim()) throw new Error('An initiative needs an owner');
  return initiativeFile(v, { id: newId('i'), title, about, owner: owner.trim(), stage: 'open', at });
}
// A stage change keeps its own history line: who (by, and by_id when the browser knows the person id), when, and
// fields ['stage'] (cl-8.security gen 2's follow-up: before, a stage change left no who and when on the initiative).
export function initiativeStageFiles(v, id, stage, at, { by = '', by_id = '' } = {}) {
  const i = (v.initiatives || []).find((x) => x.id === id);
  if (!i) throw new Error(`no such initiative ${id}`);
  if (i.stage === stage) throw new Error(`It is already ${iniStage(stage)}`);
  if (!String(by).trim()) throw new Error('say who you are first (your name)');
  const [f] = initiativeFile(v, { ...i, stage, at });
  const line = { at: f.record.updated_at, by: String(by).trim(), ...(String(by_id).trim() ? { by_id: String(by_id).trim() } : {}), change: 'edit', fields: ['stage'] };
  const record = { ...f.record, history: [...(f.record.history || []), line] };
  return [{ ...f, record, text: JSON.stringify(record, null, 2) + '\n' }];
}

// ===== Tasks: taking one, and its history =====
// The Take this task button, or why it is not offered. person: the reader's person id in this vault, or null.
export function claimPanel(v, task, person, { canEdit = false } = {}) {
  if (!canEdit || !(v.tasks || []).some((t) => t.id === task.id)) return '';
  if (task.owner_id && task.owner_id === person) return '<p class="small muted">This task is yours.</p>';
  if (!person) return '<p class="small muted">To take this task, you need to be one of this vault\'s people (log in on You).</p>';
  return `<p><button type="button" id="task-claim" data-task="${esc(task.id)}">Take this task</button></p>`;
}
// The last change of owner, for the facts: "Taken by <name>, <day>".
export function takenLine(task) {
  const h = [...(task.history || [])].reverse().find((x) => x.owner);
  return h && h.owner === task.owner ? `<span class="small muted">Taken by ${esc(h.by || h.owner)}, ${esc(day(h.at))}</span>` : '';
}
export const claimFiles = (v, id, person, at) => claimTaskFile(v, id, { person, at });
export function claimSummary(v, files) { const t = files[0].record; return `<p>${esc(t.owner)} takes <strong>${esc(t.title || t.id)}</strong>${t.stage === 'accepted' ? '; it moves to accepted' : ''}.</p><p class="small muted">The task's history records who took it and when.</p>`; }

// ===== Today: what tags you =====
// Open blockers and calls that tag a person, as items of the one queue behind Next for you (after decisions, before tasks;
// cl-1.crm.design), and everything open that tags them, for one folded line under it.
const WHERE = { lead: (v, id, orgName) => orgName(id), task: (v, id) => (v.tasks || []).find((t) => t.id === id)?.title || id, initiative: (v, id) => (v.initiatives || []).find((i) => i.id === id)?.title || id, decision: (v, id) => (v.decisions || []).find((d) => (d.id ?? d.task ?? d.org) === id)?.title || 'a decision', page: (v, id) => id };
export const HREF = { lead: (id) => `#/company/${id}`, task: (id) => `#/task/${id}`, initiative: (id) => `#/initiative/${id}`, decision: (id) => `#/decision/${id}`, page: () => '#/today' };
const orgNameOf = (v) => (id) => (v.orgs || []).find((o) => o.id === id)?.name || id;
export function taggedQueue(v, person) {
  if (!person) return [];
  return taggedIn(v, person).filter((x) => x.type === 'comment' && x.open && ['blocker', 'call'].includes(x.kind)).reverse().map((x) => ({
    id: `comment:${x.id}`, kind: x.kind, title: `${x.kind === 'call' ? 'Call asked' : 'Open blocker'}: ${WHERE[x.on.type](v, x.on.id, orgNameOf(v))}`,
    why: `${x.by}: ${String(x.text).split('\n')[0].slice(0, 120)}`, action: { label: 'Open', href: HREF[x.on.type](x.on.id) }, done_when: { kind: 'state' } }));
}
export function taggedLine(v, person) {
  if (!person) return '';
  const open = taggedIn(v, person).filter((x) => x.open);
  if (!open.length) return '';
  const line = (x) => {
    if (x.type === 'comment') { const kind = { call: 'Call asked', blocker: 'Open blocker', challenge: 'Open challenge' }[x.kind] || 'Comment';
      return `<li><span class="badge">${kind}</span> on <a href="${esc(HREF[x.on.type](x.on.id))}">${esc(WHERE[x.on.type](v, x.on.id, orgNameOf(v)))}</a> <span class="small muted">${nameHtml(x.by)}, ${esc(day(x.at))}: ${esc(String(x.text).split('\n')[0].slice(0, 120))}</span></li>`; }
    return `<li><span class="badge">${x.type === 'task' ? 'Task' : 'Initiative'}</span> <a href="${esc(HREF[x.type](x.id))}">${esc(x.title)}</a></li>`;
  };
  return `<details class="tagged"><summary>${open.length} ${open.length === 1 ? 'thing tags' : 'things tag'} you. <span class="show">Show</span></summary><ul class="list">${open.map(line).join('')}</ul></details>`;
}
