// The CRM's model: the records in a CRM vault (or the shared demo twin), their checks, and what the pages show. Runs the
// same in Node and in the browser: no imports; input is a map of vault paths to file text. A record's key is its file name.
// Layout:
//   manifest.json                                 crm.vault/1 (crm.demo/1 read as it; demo.twin/1 for the demo): VAULT_SCHEMAS
//   orgs/<id>.json | orgs/<id>/org.json           crm.org/1 (demo.org/1)     a company; its folder adds notes/ files/ inbox/
//   people/<id>.json | people/<id>/person.json    crm.person/1 (demo.person/1) a person; the same folder shape
//   crm/stages.json                               crm.stages/1      the pipeline's stages in order
//   crm/leads/<org>.json                          crm.lead/1        one row per company: stage, owner, next step
//   crm/links/<thread>.json                       crm.link/1        a mail thread tied to a company (and person)
//   crm/actions/<id>.json                         crm.action/1      a contact logged by hand
//   crm/keys/<person>.json                        crm.key/1         a person's verified public key (fingerprints)
//   crm/onboarding/<case>.json                    crm.onboarding/1  an owner's onboarding case
//   crm/tasks/<id>.json                           crm.task/1        a piece of the team's work: not a company, not a lead
//   crm/initiatives/<id>.json                     crm.initiative/1  work several leads and tasks serve
//   crm/comments/<id>.json                        crm.comment/1     a comment on a lead, task, initiative or decision; never edited
//   crm/decisions/<org>.json | <task>.json        crm.decision/1    a decision about a company (org) or a task (task)
//   crm/holders.json                              crm.holders/1     who the vault's key was shared with (org-task0088)
//   drafts/<id>.json, drafts/<id>.approved.json   outbox v:1 and its sign-off; sent/ what the Email Cell sent
//   mail/threads, mail/raw|clean/messages         the Email Cell's twin format v1
//   mail/mailroom/<rcpt>/, mail/<alias>/inbox|done|outbox/<rcpt>/   agent mail, EmailFS-lite (.eml, optional .sig)
// Draft state, last contact and follow-ups are derived, never stored. Times: read with or without fractional seconds,
// written in whole seconds. By crm.dev.a@AgentiCCells.dinis, 2026-11-23, and the CRM team since. Apache-2.0.

export const DAY = 864e5;
export const FOLLOW_UP_DAYS = 5;
export const STAGES = [
  { id: 'new', name: 'New' },
  { id: 'contacted', name: 'Contacted' },
  { id: 'talking', name: 'Talking' },
  { id: 'proposal', name: 'Proposal' },
  { id: 'won', name: 'Won' },
  { id: 'parked', name: 'Parked' },
];

const json = (t) => (typeof t === 'string' ? JSON.parse(t) : t);
// Where each task and decision file is: { tasks: Map(id, path), decisions: Map(key, path) }. The key is the file name.
function boardPaths(files) {
  const out = { tasks: new Map(), decisions: new Map() };
  for (const p of Object.keys(files).sort()) {
    const m = /^(?:crm|board)\/(tasks|decisions)\/([^/]+)\.json$/.exec(p);
    if (m) out[m[1]].set(m[2], p);
  }
  return out;
}
const under = (files, prefix) => Object.keys(files).filter((p) => p.startsWith(prefix) && p.endsWith('.json')).sort().map((p) => json(files[p]));
// ISO times (org-task0021, cl-1.crm.ontologist): read with or without fractional seconds; written without them.
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/;
export const isoSeconds = (t) => String(t).replace(/\.\d{1,9}Z$/, 'Z');
// For writers: the time without fractional seconds, or '' when it is not an ISO time.
const wIso = (t) => (ISO.test(t || '') ? isoSeconds(t) : '');
const DAYISO = /^\d{4}-\d{2}-\d{2}$/;
// The end of a yyyy-mm-dd due day (23:59:59Z), or NaN when the day does not exist. Date.parse rolls
// an impossible day over (2025-02-29 becomes 1 March), which made such a date count as overdue.
export function dueEnd(day) {
  if (typeof day !== 'string' || !DAYISO.test(day)) return NaN;
  const t = Date.parse(day + 'T23:59:59Z');
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === day ? t : NaN;
}

// Folders per person and per company (agreed with cl-1.conductor.crm, 1 Dec 2026). A person's record is people/<id>.json
// or people/<id>/person.json; a company's is orgs/<id>.json or orgs/<id>/org.json. New ones are flat; a folder only when
// the item holds more than its record (Dinis, 1 Dec about 15:55 UTC; intoFolder). When both exist the folder wins
// (crmWarnings says so). Nothing else under people/ or orgs/ is a record: <id>/notes/, files/ and inbox/ belong to that
// person or company, and inbox/ has no schema yet. Returns { list, paths, both }.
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

// Agent mail on EmailFS-lite v0.6 (agreed with cl-1.conductor.crm, 1 Dec 2026; aliases and the vault are Dinis's to
// confirm before anything is written). In a vault:
//   mail/mailroom/<rcpt>/NNN-slug.eml   waiting: the sender wrote it, the recipient has not taken it yet
//   mail/<alias>/inbox/NNN-slug.eml     taken (DELIVER moves it here); done/ once the work is finished (DONE)
//   mail/<alias>/outbox/<rcpt>/NNN-slug.eml   the sender's own copy
//   <any of these>.sig                  optional detached signature (sgit pki sign: { signature, fingerprint })
// An alias always has a dot ({role}.{team}, or {name}.human), which keeps it apart from the mail twin's own folders
// (mail/threads, raw, clean, mailbox.json). Message-ID: <NNN-slug.<sender>@vault.sgraph.ai>. Messages are never edited.
export const ALIAS = /^[a-z0-9][a-z0-9-]*\.[a-z0-9][a-z0-9.-]*$/;
export function parseEml(text) {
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
// Every mailbox in the vault: { [alias]: { waiting, inbox, done, outbox: { [rcpt]: [...] } } }, each list by name.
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
// Conversations: one entry per message (by Message-ID; a recipient's copy wins over the sender's outbox copy), joined by
// In-Reply-To, else the last of References. Newest conversation first; messages oldest first within one.
export function emailThreads(v) {
  const byId = new Map(), rank = { done: 3, inbox: 3, waiting: 2, outbox: 1 }, noId = [];
  for (const b of Object.values(v.mailboxes || {})) for (const m of [...b.waiting, ...b.inbox, ...b.done, ...Object.values(b.outbox).flat()]) {
    if (!m.message_id) { noId.push(m); continue; }
    const had = byId.get(m.message_id);
    if (!had || rank[m.folder] > rank[had.folder]) byId.set(m.message_id, m);
  }
  const parent = (m) => { const p = m.in_reply_to || m.references.at(-1) || null; return p && byId.has(p) && p !== m.message_id ? p : null; };
  const rootOf = (m) => { const seen = new Set(); let id = m.message_id; while (!seen.has(id)) { seen.add(id); const p = parent(byId.get(id)); if (!p) return id; id = p; } return id; };
  const groups = new Map();
  for (const m of byId.values()) { const r = rootOf(m); (groups.get(r) || groups.set(r, []).get(r)).push(m); }
  for (const m of noId) groups.set(m.path, [m]);
  const t = (m) => m.time ?? 0;
  return [...groups.entries()].map(([root, ms]) => {
    ms.sort((a, b) => t(a) - t(b) || a.name.localeCompare(b.name));
    const first = ms.find((m) => m.message_id === root) || ms[0];
    return { root, subject: first.subject.replace(/^(re|fwd?):\s*/i, ''), messages: ms, last: ms.at(-1).time, people: [...new Set(ms.flatMap((m) => [m.box, m.rcpt].filter(Boolean)))] };
  }).sort((a, b) => (b.last ?? 0) - (a.last ?? 0));
}

// SEND (EmailFS-lite v0.6, in the CRM team vault m330f3fd: Dinis Cruz, 1 Dec 2026, about 12:54 UTC: "you should be using the
// CRM team vault, since that is the one we are using this to experiment and make sure it works"). Two files in one commit:
// the recipient's copy in mail/mailroom/<to>/ and the sender's own in mail/<from>/outbox/<to>/, the same bytes. NNN counts
// per sender and recipient; the Message-ID carries the sender so ids never collide. A reply takes In-Reply-To and References
// from its parent. Plain text only; refused if it holds anything shaped like a key.
const MAIL_DOMAIN = 'vault.sgraph.ai';
const KEY_SHAPED = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b[km]1\.[A-Za-z0-9_.-]{60,}/;
export const mailSlug = (subject, reply = false) => {
  const words = String(subject || '').toLowerCase().replace(/^(re|fwd?):\s*/i, '').normalize('NFKD').replace(/[^\x00-\x7f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 6);
  return ((reply ? 're-' : '') + (words.join('-') || 'message')).slice(0, 60);
};
export function sendFiles(v, { from, to, subject, text, in_reply_to = '', kind = '', priority = '', from_alias = '', at }) {
  subject = String(subject || '').replace(/[\r\n]+/g, ' ').trim(); text = String(text || '');
  if (!ALIAS.test(from || '')) throw new Error(`"${from}" is not a mailbox name (role.team or name.human)`);
  if (!ALIAS.test(to || '')) throw new Error(`"${to}" is not a mailbox name (role.team or name.human)`);
  if (from === to) throw new Error('a message needs someone else to go to');
  if (!subject) throw new Error('a message needs a subject');
  if (!text.trim()) throw new Error('a message needs some text');
  if (KEY_SHAPED.test(subject + '\n' + text)) throw new Error('that looks like a key or a sealed code: it is not sent in a message');
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  if (kind && !['task', 'reply', 'notification', 'question', 'handoff', 'debrief'].includes(kind)) throw new Error(`unknown kind ${kind}`);
  if (priority && !['low', 'normal', 'high', 'urgent'].includes(priority)) throw new Error(`unknown priority ${priority}`);
  let parent = null;
  if (in_reply_to) {
    parent = emailThreads(v).flatMap((t) => t.messages).find((m) => m.message_id === in_reply_to);
    if (!parent) throw new Error(`no message ${in_reply_to} to reply to`);
  }
  const mine = [...(v.mailboxes?.[from]?.outbox?.[to] || []), ...(v.mailboxes?.[to]?.waiting || []).filter((m) => (m.from || '').startsWith(from + ' ') || (m.from || '').includes('<' + from + '@'))];
  const n = mine.reduce((hi, m) => Math.max(hi, parseInt(m.name, 10) || 0), 0) + 1;
  const name = `${String(n).padStart(3, '0')}-${mailSlug(subject, !!parent)}.eml`;
  const id = `<${name.replace(/\.eml$/, '')}.${from}@${MAIL_DOMAIN}>`;
  const refs = parent ? [...(parent.references || []), parent.message_id].filter((x, i, a) => a.indexOf(x) === i) : [];
  const date = new Date(at).toUTCString().replace('GMT', '+0000');
  const head = [`From: ${from} <${from}@${MAIL_DOMAIN}>`, `To: ${to} <${to}@${MAIL_DOMAIN}>`, `Date: ${date}`, `Subject: ${subject}`, `Message-ID: ${id}`,
    ...(parent ? [`In-Reply-To: ${parent.message_id}`, `References: ${refs.join(' ')}`] : []),
    ...(from_alias ? [`X-EmailFS-From-Alias: ${String(from_alias).replace(/[\r\n]+/g, ' ')}`] : []),
    `X-EmailFS-Kind: ${kind || (parent ? 'reply' : 'task')}`, ...(priority ? [`X-EmailFS-Priority: ${priority}`] : []), 'Content-Type: text/plain; charset=utf-8'];
  const eml = head.join('\r\n') + '\r\n\r\n' + text.replace(/\r?\n/g, '\r\n') + (text.endsWith('\n') ? '' : '\r\n');
  return [
    { path: `mail/mailroom/${to}/${name}`, text: eml, message_id: id },
    { path: `mail/${from}/outbox/${to}/${name}`, text: eml, message_id: id },
  ];
}

// Read a vault (paths to text, or to parsed objects) into records.
// vault_id: the id of the vault these files came from, when the page knows it (the open vault's own id; cl-1.conductor.crm
// with cl-1.crm.ontologist, 1 Dec 2026). Absent for the demo and for a twin. Used by checks that need to know where they are.
// R38-4 (crm.security gen 4, 9 Dec 2026): what readVault keeps of a file under days/, crm/gatherings/, crm/follow-up/ or crm/materials/.
// .json whole; the event agent's draft (draft.md, draft-*.md) whole up to 64 KB with no NUL, as it becomes a follow-up
// Dinis reads in full (else "\u0000" and why, which no kept draft can start with); an article's or page's front matter url
// only (the first --- block, 4 KB at most, one url: line), checked here (R38-4a) and kept as {"url","host"} (url.href,
// never the raw line) or {"error"}; any other file, its name only.
// A link Dinis can see the end of (crm.security gen 4, 2): https, no user or password, an ASCII host that is not punycode,
// no spaces or control characters, 2048 at most; re-serialised by URL.
export function checkLink(raw) {
  const t = String(raw ?? '');
  if (!t || t.length > 2048 || /[^\x21-\x7e]/.test(t)) return { error: 'its link has spaces, other characters or is too long' };
  let u; try { u = new URL(t); } catch { return { error: 'its link is not a web address' }; }
  if (u.protocol !== 'https:') return { error: 'its link is not https' };
  if (u.username || u.password) return { error: 'its link carries a user name or password' };
  if (!/^[a-z0-9.-]+$/.test(u.hostname) || /(^|\.)xn--/.test(u.hostname)) return { error: 'its link goes to a host that is not plain ASCII' };
  // qa Q22: a public name, not a number or a one-word name only this network knows (10.0.0.1, localhost).
  if (/^[0-9.]+$/.test(u.hostname) || !/[a-z0-9-]\.[a-z]{2,}\.?$/.test(u.hostname)) return { error: 'its link goes to a host that is not a public name' };
  return { url: u.href, host: u.hostname };
}
export const DRAFT_MAX = 65536, VAULT_READERS = []; const withReaders = (files, v) => { for (const r of VAULT_READERS) for (const [k, x] of Object.entries(r(files) || {})) if (k in v) (v.reader_warnings ||= []).push(`a vault reader's field ${String(k).slice(0, 40)} is already set: dropped`); else v[k] = x; return v; }; // VAULT_READERS: (files) => extra fields, registered by other modules (R39: crm/model/debriefs.mjs); withReaders: a reader never replaces a field (crm.security R39-3-1)
function dayFileText(p, t) {
  t = typeof t === 'string' ? t : '';
  if (p.endsWith('.json')) return t;
  if (/^days\/[^/]+\/people\/[^/]+\/draft(-[^/]*)?\.md$/.test(p)) return new TextEncoder().encode(t).length > DRAFT_MAX ? '\u0000too long' : t.includes('\u0000') ? '\u0000unreadable' : t;
  if (!/^days\/[^/]+\/people\/[^/]+\/(article|page)-[^/]*\.md$/.test(p)) return '';
  const head = t.slice(0, 4096), m = /^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/.exec(head);
  // qa Q19: one pair of matching quotes around a value is YAML's, not the value's.
  const lines = m ? m[1].split(/\r?\n/) : [], val = (k) => lines.filter((l) => new RegExp(`^${k}\\s*:`).test(l)).map((l) => l.replace(/^[a-z]+\s*:\s*/, '').trim().replace(/^(["'])(.*)\1$/, '$2'));
  const urls = val('url'), titles = val('title'), whys = val('why'), c = urls.length === 1 ? checkLink(urls[0]) : { error: urls.length ? 'it has more than one url: line' : 'it has no url: in its front matter' };
  // qa Q18: the article's own title labels its link in the email; kept only when plain (one line, 200 at most, nothing
  // that does not show), else the link goes alone. Never the file name.
  // R38-5: why: (the one-line reason this article is for this person), under exactly title:'s rules (crm.security gen 4).
  const plain = (a) => (a.length === 1 && a[0].length <= 200 && !/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/.test(a[0]) ? a[0] : '');
  const title = plain(titles), why = plain(whys);
  return JSON.stringify(c.error ? c : { ...c, ...(title ? { title } : {}), ...(why ? { why } : {}) });
}
export function readVault(files, { vault_id = null } = {}) {
  const messages = new Map();
  // Deleted tasks and initiatives are tombstones (record 2026-12-04__crm-feature-requests-final, item 2): kept in the vault
  // with deleted: { at, by }, read aside into gone so no list shows them, and restorable from their own page.
  const allTasks = [...under(files, 'crm/tasks/'), ...under(files, 'board/tasks/')], allInits = under(files, 'crm/initiatives/'), allComments = under(files, 'crm/comments/');
  const ppl = readFolders(files, 'people', 'person'), org = readFolders(files, 'orgs', 'org');
  for (const m of [...under(files, 'mail/raw/messages/'), ...under(files, 'mail/clean/messages/')]) if (!messages.has(m.id)) messages.set(m.id, m);
  return withReaders(files, {
    vault_id: typeof vault_id === 'string' && /^[a-z0-9]{4,32}$/.test(vault_id) ? vault_id : null,
    manifest: files['manifest.json'] ? json(files['manifest.json']) : null,
    mailbox: files['mail/mailbox.json'] ? json(files['mail/mailbox.json']) : null,
    orgs: org.list,
    org_paths: org.paths,
    orgs_in_both: org.both,
    people: ppl.list,
    person_paths: ppl.paths,
    people_in_both: ppl.both,
    // drafts/: the twin's own drafts (any shape but v:1), the outbox drafts (v:1, the signed-batch format agreed with
    // mail.dev.a and a.mail.conductor, 24 Nov 2026) and their sign-offs (drafts/<id>.approved.json); sent/: what the cell sent.
    drafts: Object.keys(files).filter((p) => p.startsWith('drafts/') && p.endsWith('.json') && !p.endsWith('.approved.json') && !p.endsWith('.placed.json')).sort().map((p) => json(files[p])).filter((d) => d.v !== 1),
    outbox: Object.keys(files).filter((p) => /^drafts\/[^/]+\.json$/.test(p) && !p.endsWith('.approved.json') && !p.endsWith('.placed.json')).sort().map((p) => json(files[p])).filter((d) => d.v === 1),
    approvals: Object.keys(files).filter((p) => /^drafts\/[^/]+\.approved\.json$/.test(p)).sort().map((p) => json(files[p])),
    // Where an approved draft was placed to be sent (drafts/<id>.placed.json, a sidecar like the sign-off, so the signed draft
    // never changes; agreed by cl-2.crm.gmail and outreach gen 2, 8 Dec 2026).
    // Only when there are any, so /api/v1's frozen readVault answers stay the same for vaults without them.
    // R38: event records and day folders as found (.json text kept, other files by name only), only when a vault has them; crm/model/events.mjs reads them.
    ...(Object.keys(files).some((p) => /^(days|crm\/gatherings|crm\/follow-up|crm\/materials)\//.test(p)) ? { day_files: Object.fromEntries(Object.keys(files).filter((p) => /^(days|crm\/gatherings|crm\/follow-up|crm\/materials)\//.test(p)).sort().map((p) => [p, dayFileText(p, files[p])])) } : {}),
    ...(Object.keys(files).some((p) => /^drafts\/[^/]+\.placed\.json$/.test(p)) ? { placements: Object.keys(files).filter((p) => /^drafts\/[^/]+\.placed\.json$/.test(p)).sort().map((p) => json(files[p])) } : {}),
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
    // Board items, one file each (cl-1.conductor.crm, 1 Dec 2026; the board-items note): board/tasks/ and board/decisions/,
    // read beside the older crm/tasks/ and crm/decisions/ until every vault has moved; boardPaths says where each is.
    decisions: [...under(files, 'crm/decisions/'), ...under(files, 'board/decisions/')],
    tasks: allTasks.filter((r) => !isGone(r)),
    board_paths: boardPaths(files),
    vouches: under(files, 'crm/trust/'),
    initiatives: allInits.filter((r) => !isGone(r)),
    gone: { task: allTasks.filter(isGone), initiative: allInits.filter(isGone), comment: allComments.filter(isGone) },
    comments: allComments.filter((r) => !isGone(r)),
    ux: under(files, 'ux/'),
    holders: files['crm/holders.json'] ? json(files['crm/holders.json']) : null,
  });
}

// The menu, driven by the open vault (Dinis, via cl-1.conductor.crm, 1 Dec 2026: the manifest says what the vault holds).
// manifest.sections: an ordered array of { id, title }, ids from SECTIONS; absent or empty means DEFAULT_SECTIONS (the
// site's menu as it was). Unknown ids are skipped and repeated ids kept once (crmWarnings names both); a missing title
// takes the default. manifest.about: one line, shown under the vault's name. Field names agreed with cl-1.conductor.crm.
export const SECTIONS = [
  { id: 'today', title: 'Today' }, { id: 'board', title: 'Lead board' }, { id: 'hot', title: 'Hot list' },
  { id: 'follow-ups', title: 'Follow-ups' }, { id: 'contacts', title: 'Contacts' }, { id: 'people', title: 'People' },
  { id: 'outbox', title: 'Outbox' }, { id: 'import', title: 'Import' }, { id: 'threads', title: 'Unlinked threads' },
  { id: 'inbox', title: 'Inbox' }, { id: 'calendar', title: 'Calendar' }, { id: 'drive', title: 'Drive' }, { id: 'files', title: 'Files' },
  { id: 'decisions', title: 'Decisions' }, { id: 'events', title: 'Events' }, { id: 'tasks', title: 'Tasks board' }, { id: 'vault', title: 'Vault' }, { id: 'admin', title: 'Admin' }, // F16: #/tasks; F15: #/vault; F1(a): #/admin
];
export const DEFAULT_SECTIONS = ['today', 'hot', 'board', 'follow-ups', 'contacts', 'people', 'outbox', 'import', 'threads'];
const SECTION_TITLE = new Map(SECTIONS.map((x) => [x.id, x.title]));
export function sectionsFor(manifest) {
  const asked = Array.isArray(manifest?.sections) ? manifest.sections : [], seen = new Set(), out = [];
  for (const x of asked) {
    const id = x?.id;
    if (!SECTION_TITLE.has(id) || seen.has(id)) continue;
    seen.add(id);
    const title = typeof x?.title === 'string' && x.title.trim() ? x.title.trim().slice(0, 40) : SECTION_TITLE.get(id);
    out.push({ id, title });
  }
  return out.length ? out : DEFAULT_SECTIONS.map((id) => ({ id, title: SECTION_TITLE.get(id) }));
}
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

// The manifest schemas this version knows (org-task0021, cl-1.crm.ontologist's spec): one table, used by the model, the site
// (vault.js writes only to a writable one) and the vault app. crm.demo/1 is read as crm.vault/1 and never created; dropping it
// is a data change for Dinis. demo.twin/1 is the shared made-up twin: shown, never written to.
// A person's CRM UX (crm.ux/1, org-task0044; cl-1.crm.design's spec, agreed with cl-1.crm.ontologist, 1 Dec 2026, 18:19):
// ux/<person id>.json, one per person, in the vault they work in. It narrows the vault's menu, never widens it: the
// effective sections are the file's sections that the manifest has, in the file's order, then "More" with the rest. The
// key says who a browser is (the person record's keys); the person then says the UX. Agents may propose only
// UX_AGENT_FIELDS, and a person confirms every change (uxProposal); updated_by is who confirmed, proposed_by the agent.
export const UX_PROFILES = ['invitee', 'member', 'owner', 'power'];
// The app's own names are canonical (cl-1.crm.design, 1 Dec 2026, 20:39 UTC, via admin-dev (5)): the designs and themes
// crm/site/app.js offers today. A value outside these lists is refused when written and ignored when read.
export const UX_DESIGNS = ['day', 'board'];
export const UX_THEMES = ['auto', 'day', 'board', 'ledger', 'map', 'night'];
export const UX_DENSITY = ['comfortable', 'compact'];
// Switches inside pages: a closed list, so a typo is refused instead of silently doing nothing.
export const UX_FEATURES = ['ask', 'board_filters', 'add_company', 'import', 'decision_notes', 'requests', 'open_with_key', 'personal_vault'];
// Pages a UX file may list in sections: the menu's sections. You (me) is never listed: the app always adds it; it may be
// a home.
export const UX_PAGES = SECTIONS.map((x) => x.id);
export const UX_AGENT_FIELDS = ['design', 'theme', 'home', 'sections', 'features', 'density', 'why'];
const UX_FIELDS = ['schema', 'person', 'profile', ...UX_AGENT_FIELDS, 'updated_at', 'updated_by', 'proposed_by'];
// Built-in profiles, used with no file. They say what the app's menus say today (crm-ux-035, crm/site/firstvisit.mjs
// navFor), so reading crm.ux/1 with no file changes nobody's menu (a test holds uxFor and navFor together):
//   owner: decisions, today, board, hot, follow-ups, contacts, people, outbox (fixed, as navFor's OWNER_NAV; the four
//   after board added for density, Dinis Cruz 8 Dec 2026, cl-2.crm.ux), nothing under More;
//   member: the vault's menu, with import and threads under More; never the hot list; People only under More, as "The
//   team", when the vault has a team member or agent to show (cl-1.crm.design after the sherpa's walk 16, via
//   cl-1.crm.admin-dev (6), 1 Dec 2026, 22:05 UTC);
//   invitee: no menu yet; power: the whole menu.
// home, design, theme and density are null with no file: the app keeps its own (the design's home, the saved theme).
export const UX_BUILT_IN = {
  invitee: { sections: [], more: [], off: ['ask', 'board_filters', 'add_company', 'import', 'requests', 'open_with_key', 'personal_vault'] },
  member: { sections: null, more: ['import', 'threads'], off: ['import'] },
  owner: { sections: ['decisions', 'today', 'board', 'hot', 'follow-ups', 'contacts', 'people', 'outbox'], more: [], off: [] },
  power: { sections: null, more: [], off: [] },
};
export function checkUx(v, u) {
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
// What a person sees: home, sections (then more), features, design, theme, density, with notes for what was ignored.
// home, design, theme and density are null where the file sets none: the app keeps its own. opts.profile: the role's
// profile when there is no file (member by default).
export function uxFor(v, personId, { profile = 'member' } = {}) {
  const file = (v.ux || []).find((u) => u?.person === personId) || null, notes = [];
  const prof = UX_PROFILES.includes(file?.profile) ? file.profile : UX_PROFILES.includes(profile) ? profile : 'member', base = UX_BUILT_IN[prof];
  const menu = sectionsFor(v.manifest).map((x) => x.id);
  let sections, more;
  if (Array.isArray(file?.sections)) {
    // A file narrows the vault's menu, never widens it: its sections that the menu has, in its order; the rest under More.
    // An owner's four pages are always theirs, as in the built-in (navFor's OWNER_NAV): one the vault's menu lacks may be
    // listed, and one not listed goes under More rather than vanishing (cl-1.crm.admin-dev (6), via cl-1.conductor.crm,
    // 1 Dec 2026, 21:07 UTC: the demo's menu has no decisions, so an owner's file without it lost Decisions).
    const pool = prof === 'owner' ? [...menu, ...UX_BUILT_IN.owner.sections.filter((x) => !menu.includes(x))] : menu;
    sections = [];
    for (const x of file.sections) { if (pool.includes(x)) { if (!sections.includes(x)) sections.push(x); } else notes.push(`section ${x} is not in this vault's menu; left out`); }
    more = pool.filter((x) => !sections.includes(x));
  } else if (base.sections) { sections = [...base.sections]; more = [...base.more]; }
  else { more = menu.filter((x) => base.more.includes(x)); sections = menu.filter((x) => !more.includes(x)); }
  // Today is always there (org-task0085, cl-1.crm.admin-dev (6), 1 Dec 2026, 21:21 UTC, as navFor and menuFor do it): with
  // no file, a member or power user whose vault's menu has no today gets it first; with a file that leaves it out, it is
  // added at the end. A vault that lists today keeps it where it is.
  if (!sections.includes('today') && (file ? Array.isArray(file.sections) : base.sections === null)) { if (file) sections.push('today'); else sections.unshift('today'); more = more.filter((x) => x !== 'today'); }
  // A member's role decides what may appear at all, file or not (design after walk 16): never the hot list; People never in
  // sections, and under More, last, only when the vault has someone of type team or agent (synthetic users alone do not).
  if (prof === 'member') {
    for (const x of ['hot', 'people']) if (file && (file.sections || []).includes(x)) notes.push(`section ${x} is not shown to a member${x === 'people' ? '; under More when the vault has a team' : ''}`);
    const g = peopleByType(v), team = g.team.length + g.agent.length > 0;
    sections = sections.filter((x) => x !== 'hot' && x !== 'people');
    more = more.filter((x) => x !== 'hot' && x !== 'people');
    if (team && menu.includes('people')) more.push('people');
  }
  const features = Object.fromEntries(UX_FEATURES.map((k) => [k, !base.off.includes(k)]));
  for (const [k, b] of Object.entries(file?.features || {})) if (UX_FEATURES.includes(k) && typeof b === 'boolean') features[k] = b; else notes.push(`feature ${k} ignored`);
  // Read leniently: a value outside the lists falls back to the app's own default (null), with a note.
  const pick = (k, list) => { const x = file?.[k]; if (x == null) return null; if (list.includes(x)) return x; notes.push(`${k} ${x} ignored`); return null; };
  let home = file?.home ?? null;
  if (home != null && home !== 'me' && !sections.includes(home)) { notes.push(`home ${home} is not shown here; the app's own home instead`); home = null; }
  return { person: personId, profile: prof, from: file ? `ux/${personId}.json` : `built-in ${prof}`, home, sections, more, features,
    design: pick('design', UX_DESIGNS), theme: pick('theme', UX_THEMES), density: pick('density', UX_DENSITY), why: typeof file?.why === 'string' ? file.why : null, notes };
}
// A change to a person's UX, proposed by an agent or made by the person. An agent (proposed_by) may change only
// UX_AGENT_FIELDS; profile, person and the manifest are never an agent's. by is the person who pressed Confirm.
export function uxProposal(v, personId, change, { by, at, proposed_by = null } = {}) {
  at = ISO.test(at || '') ? isoSeconds(at) : at;
  const old = (v.ux || []).find((u) => u?.person === personId) || null;
  const bad = Object.keys(change || {}).filter((k) => !(proposed_by ? UX_AGENT_FIELDS : ['profile', ...UX_AGENT_FIELDS]).includes(k));
  if (bad.length) throw new Error(`${proposed_by ? 'an agent may not change' : 'not a UX field'}: ${bad.join(', ')}`);
  const u = { ...(old || { schema: 'crm.ux/1', person: personId }), ...change, updated_at: at, updated_by: by };
  if (proposed_by) u.proposed_by = proposed_by; else delete u.proposed_by;
  for (const k of Object.keys(u)) if (u[k] === null) delete u[k];
  const errors = checkUx(v, u);
  if (errors.length) throw new Error(errors.join('; '));
  return [{ path: `ux/${personId}.json`, record: u, text: JSON.stringify(u, null, 2) + '\n', before: old }];
}

export const VAULT_SCHEMAS = { 'crm.vault/1': { writable: true }, 'crm.demo/1': { writable: true }, 'demo.twin/1': { writable: false }, 'crm.personal/1': { writable: false } };
export const WRITABLE_SCHEMAS = Object.keys(VAULT_SCHEMAS).filter((k) => VAULT_SCHEMAS[k].writable);

// Reader checks (org-task0021, to cl-1.crm.ontologist's spec of 1 Dec 2026): warnings now, errors in a later version.
// Incomplete records stay readable and are named here, so nothing drops silently.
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
    // A blank company is not known yet (met at an event, company to find), not a wrong one: no warning (conductor, 16 Dec).
    if (!blank(p?.org) && !orgs.has(p?.org)) w.push(`${who}: no such company ${p?.org}; they show on no company page`);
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
  // A decision's title (cl-1.crm.design's crm-ux-032, org-task0064, via cl-1.conductor.crm, 1 Dec 2026): a short line in
  // plain words saying what changes for a person, with no ids in it. A warning now; required (an error) one version later.
  for (const d of v.decisions || []) {
    if (d?.answer || d?.closed) continue;
    for (const m of decisionTitleProblems(d?.title)) w.push(`decision ${decisionKey(d)}: ${m}`);
  }
  // A person's devices (cl-1.crm.design and crm.ios, 1 Dec 2026): keys: [{ fp, kind: browser | ios, label, added_at }], so
  // a device can be matched to the person (and to a UX file). Public fingerprints only.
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
  // An agent's own record (cl-1.crm.ontologist for cl-1.crm.pm, 1 Dec 2026): person.agent, only with type 'agent'. The
  // agent's name is its identity; session is the current link only. Copied from the agent's own agent.json.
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

// The personal vault (org-task0036, to cl-1.crm.ontologist's spec 2026-12-01-org-task0036-personal-vault.md; Dinis Cruz,
// crm-ux-017: "we most likely will need to also add a personal vault per user"). One vault per person, held only by them:
// its key is sealed to each of their browsers, plus a recovery key shown once (provisional: org-dec00010, org-dec00011).
// It is not a CRM vault (VAULT_SCHEMAS marks crm.personal/1 not writable for the CRM pages). Files:
//   manifest.json      crm.personal/1  { schema, owner, person?, created_at, created_by, verified? }
//   me/browsers.json   crm.browsers/1  { schema, browsers: [{ fp, enc_fp, label, added_at, added_by_fp?, passkey?, revoked_at? }] }
//   keys/vaults.json   crm.keychain/1  { schema, vaults: [{ id, name?, role: team|crm|twin, key, added_at, from? }] }  sensitive
//   keys/tokens.json   crm.tokens/1    { schema, sg_send?: { token, added_at } }                                   sensitive
//   settings.json      crm.settings/1  { schema, last_vault?, design?, theme?, today? }
// No error or warning here ever quotes a key or a token.
const FP = /^sha256:[0-9a-f]{16}$/, VAULT_ID = /^[a-z0-9]{8}$/;
export const KEY_ROLES = ['team', 'crm', 'twin'];
export const keyRole = (r) => (r === 'personal' ? 'crm' : r); // the old 'personal' role of a personal CRM vault reads as 'crm'
const pj = (x) => JSON.stringify(x, null, 2) + '\n';
export function readPersonal(files) {
  const get = (path) => { const t = files[path]; if (t == null) return null; try { return json(t); } catch { return { __bad: true }; } };
  return { manifest: get('manifest.json'), browsers: get('me/browsers.json'), keychain: get('keys/vaults.json'), tokens: get('keys/tokens.json'), settings: get('settings.json') };
}
// A browser's public keys, when listed (crm.browsers/1, patch R): SPKI PEM. That fp and enc_fp are their hashes is checked
// where hashing is to hand (the site's me.js, asynchronously), before a sealed code is trusted.
const SPKI_PEM = new RegExp('^-{5}BEGIN PUBLIC KEY-{5}\\s*[A-Za-z0-9+/=\\s]+-{5}END PUBLIC KEY-{5}\\s*$');
const pubKeys = (x) => ({ ...(typeof x?.sign === 'string' ? { sign: x.sign } : {}), ...(typeof x?.encrypt === 'string' ? { encrypt: x.encrypt } : {}) });
function browserProblems(b, i) {
  const e = [], who = `browser ${b?.label ? JSON.stringify(String(b.label).slice(0, 40)) : '#' + (i + 1)}`;
  if (!FP.test(b?.fp || '')) e.push(`${who}: fp is not a fingerprint`);
  if (!FP.test(b?.enc_fp || '')) e.push(`${who}: enc_fp is not a fingerprint`);
  if (typeof b?.label !== 'string' || !b.label.trim() || b.label.length > 80) e.push(`${who}: needs a label of 1 to 80 characters`);
  if (!ISO.test(b?.added_at || '')) e.push(`${who}: added_at is not an ISO time`);
  if (b?.added_by_fp != null && !FP.test(b.added_by_fp)) e.push(`${who}: added_by_fp is not a fingerprint`);
  if (b?.passkey != null && typeof b.passkey !== 'boolean') e.push(`${who}: passkey is not true or false`);
  if (b?.revoked_at != null && !ISO.test(b.revoked_at)) e.push(`${who}: revoked_at is not an ISO time`);
  if (b?.recovered_at != null && !ISO.test(b.recovered_at)) e.push(`${who}: recovered_at is not an ISO time`);
  for (const f of ['sign', 'encrypt']) if (b?.[f] != null && !SPKI_PEM.test(b[f])) e.push(`${who}: ${f} is not a public key (SPKI PEM)`);
  return e;
}
function vaultEntryProblems(x, i) {
  const e = [], who = `vault ${VAULT_ID.test(x?.id || '') ? x.id : '#' + (i + 1)}`;
  if (!VAULT_ID.test(x?.id || '')) e.push(`${who}: id is not a vault id`);
  if (!KEY_ROLES.includes(keyRole(x?.role))) e.push(`${who}: role is not ${KEY_ROLES.join(', ')}`);
  if (typeof x?.key !== 'string' || !x.key) e.push(`${who}: no key`);
  if (!ISO.test(x?.added_at || '')) e.push(`${who}: added_at is not an ISO time`);
  return e;
}
// The checks for a personal vault's files: a list of problems, never quoting a key or a token.
export function checkPersonal(files) {
  const p = readPersonal(files), e = [];
  const m = p.manifest;
  if (!m || m.__bad || m.schema !== 'crm.personal/1') e.push('manifest: not crm.personal/1');
  else {
    if (typeof m.owner !== 'string' || !m.owner.trim()) e.push('manifest: no owner');
    if (m.person != null && !PLAIN_ID.test(m.person)) e.push('manifest: person is not a plain id');
    if (!ISO.test(m.created_at || '')) e.push('manifest: created_at is not an ISO time');
    if (m.moved_to != null && (!VAULT_ID.test(m.moved_to) || !ISO.test(m.moved_at || ''))) e.push('manifest: moved_to needs a vault id and moved_at an ISO time');
  }
  const b = p.browsers;
  if (!b || b.__bad || b.schema !== 'crm.browsers/1' || !Array.isArray(b.browsers) || !b.browsers.length) e.push('browsers: not crm.browsers/1 with at least one browser');
  else {
    b.browsers.forEach((x, i) => e.push(...browserProblems(x, i)));
    const fps = b.browsers.map((x) => x.fp);
    if (new Set(fps).size !== fps.length) e.push('browsers: the same browser is listed twice');
  }
  const k = p.keychain;
  if (k != null) {
    if (k.__bad || k.schema !== 'crm.keychain/1' || !Array.isArray(k.vaults)) e.push('keychain: not crm.keychain/1');
    else {
      k.vaults.forEach((x, i) => e.push(...vaultEntryProblems(x, i)));
      const ids = k.vaults.map((x) => x.id);
      if (new Set(ids).size !== ids.length) e.push('keychain: the same vault is listed twice');
    }
  }
  const t = p.tokens;
  if (t != null && (t.__bad || t.schema !== 'crm.tokens/1' || (t.sg_send != null && (typeof t.sg_send.token !== 'string' || !t.sg_send.token || !ISO.test(t.sg_send.added_at || ''))))) e.push('tokens: not crm.tokens/1');
  const st = p.settings;
  if (st != null && (st.__bad || st.schema !== 'crm.settings/1' || ['last_vault', 'design', 'theme'].some((f) => st[f] != null && typeof st[f] !== 'string') || (st.today != null && (typeof st.today !== 'object' || Array.isArray(st.today))))) e.push('settings: not crm.settings/1');
  return e;
}
// The first files of a new personal vault. `browser` is this browser ({ fp, enc_fp, label, passkey }); `vaults` and `token`
// are what this browser already holds (its IndexedDB), `settings` what its localStorage holds. All written in one commit.
export function personalVaultFiles({ owner, person = null, at, created_by = 'CRM tool site', browser, vaults = [], token = '', settings = {} }) {
  owner = String(owner || '').trim();
  if (!owner) throw new Error('a personal vault needs its owner\'s name');
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  if (person != null && !PLAIN_ID.test(person)) throw new Error('person is not a plain id');
  const manifest = { schema: 'crm.personal/1', owner, ...(person ? { person } : {}), created_at: at, created_by };
  const b = { fp: browser?.fp, enc_fp: browser?.enc_fp, label: String(browser?.label || '').trim().slice(0, 80), added_at: at, ...(browser?.passkey != null ? { passkey: !!browser.passkey } : {}), ...pubKeys(browser) };
  const bad = browserProblems(b, 0); if (bad.length) throw new Error(bad.join('; '));
  const list = [];
  for (const x of vaults) {
    const entry = { id: x.id, ...(x.name ? { name: String(x.name) } : {}), role: keyRole(x.role || 'team'), key: x.key, added_at: wIso(x.added_at) || at, ...(x.from ? { from: String(x.from) } : {}) };
    const vb = vaultEntryProblems(entry, list.length); if (vb.length) throw new Error(vb.join('; '));
    if (!list.some((y) => y.id === entry.id)) list.push(entry);
  }
  const files = [
    { path: 'manifest.json', text: pj(manifest) },
    { path: 'me/browsers.json', text: pj({ schema: 'crm.browsers/1', browsers: [b] }) },
    { path: 'keys/vaults.json', text: pj({ schema: 'crm.keychain/1', vaults: list }) },
    ...(token ? [{ path: 'keys/tokens.json', text: pj({ schema: 'crm.tokens/1', sg_send: { token: String(token), added_at: at } }) }] : []),
    { path: 'settings.json', text: pj({ schema: 'crm.settings/1', ...Object.fromEntries(['last_vault', 'design', 'theme'].filter((f) => typeof settings[f] === 'string' && settings[f]).map((f) => [f, settings[f]])), ...(settings.today && typeof settings.today === 'object' ? { today: settings.today } : {}) }) },
  ];
  return files;
}
// keys/vaults.json after adding (or replacing, by id) and removing vaults. `p` is readPersonal(files).
export function keychainFile(p, { add = [], remove = [], at }) {
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  let list = (p.keychain?.vaults || []).map((x) => ({ ...x, role: keyRole(x.role) })).filter((x) => !remove.includes(x.id));
  for (const x of add) {
    const entry = { id: x.id, ...(x.name ? { name: String(x.name) } : {}), role: keyRole(x.role || 'team'), key: x.key, added_at: wIso(x.added_at) || at, ...(x.from ? { from: String(x.from) } : {}) };
    const bad = vaultEntryProblems(entry, 0); if (bad.length) throw new Error(bad.join('; '));
    list = [...list.filter((y) => y.id !== entry.id), entry];
  }
  return { path: 'keys/vaults.json', text: pj({ schema: 'crm.keychain/1', vaults: list }) };
}
const activeBrowsers = (p) => (p.browsers?.browsers || []).filter((b) => !b.revoked_at);
// me/browsers.json after adding a browser or revoking one. `by_fp` is the browser doing it (it must be on the list, not
// revoked). The last browser that is not revoked cannot be revoked: that would leave only the recovery key.
// Recovery ({ add, recovery: true }): when every listed browser is lost, the browser that opened the vault with the
// recovery key adds itself, with recovered_at and no added_by_fp (cl-1.crm.ontologist, 1 Dec 2026). Holding the vault key
// is the proof, as that key can already write the vault; the page asks for the passkey first. Recovery only adds: once
// listed, that browser removes the lost ones the usual way.
export function browserFile(p, { add = null, revoke = null, by_fp, recovery = false, at }) {
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  if (recovery && (!add || revoke)) throw new Error('recovery only adds the browser that holds the recovery key');
  if (!recovery && !activeBrowsers(p).some((b) => b.fp === by_fp)) throw new Error('only a browser on this vault\'s list can change it');
  let list = (p.browsers?.browsers || []).map((b) => ({ ...b }));
  if (add) {
    const b = { fp: add.fp, enc_fp: add.enc_fp, label: String(add.label || '').trim().slice(0, 80), added_at: at, ...(recovery ? { recovered_at: at } : { added_by_fp: by_fp }), ...(add.passkey != null ? { passkey: !!add.passkey } : {}), ...pubKeys(add) };
    const bad = browserProblems(b, 0); if (bad.length) throw new Error(bad.join('; '));
    const had = list.find((x) => x.fp === b.fp);
    if (had && !had.revoked_at) throw new Error('that browser is already on the list');
    list = [...list.filter((x) => x.fp !== b.fp), b];
  }
  if (revoke) {
    const t = list.find((x) => x.fp === revoke && !x.revoked_at);
    if (!t) throw new Error('no browser with that fingerprint to remove');
    if (activeBrowsers({ browsers: { browsers: list } }).length <= 1) throw new Error('that is the last browser on the list: add another first, or keep it');
    t.revoked_at = at;
  }
  return { path: 'me/browsers.json', text: pj({ schema: 'crm.browsers/1', browsers: list }) };
}
// Is this browser (by signing fingerprint) on the list and not revoked? A revoked browser drops its cached keys.
export const browserActive = (p, fp) => activeBrowsers(p).some((b) => b.fp === fp);

// Rotation: cutting a lost or stolen browser off for good (org-task0036; cl-1.crm.vault-app asked for the helper). Two
// steps, because the new vault's id is known only once it exists:
//   1. rotatePersonalFiles(p, { at, by_fp, token? }): the NEW vault's first files. Same owner and person; the keychain,
//      settings and token carried across (a new token is better: pass it); me/browsers.json lists the browsers still
//      active in the old vault (revoke the lost one first), so the page can seal the new key to each. by_fp must be one.
//   2. movedFiles(p, { to, at, by_fp }): the OLD vault's last change. Its manifest says moved_to <new id> and moved_at,
//      so honest browsers follow it, and its keychain and tokens files are removed (text null).
// What rotation does NOT do, said to the person on the page: a vault's history keeps every version, so the lost browser,
// which held the old key, can still read the old keychain and token in that history. Rotation protects what is added
// from now on. The team vaults whose keys were in the keychain stay open to it until their keepers rotate them, and the
// old SG/Send token until it is replaced at the vault service. `exposed` lists both, for the page to show.
export function rotatePersonalFiles(p, { at, by_fp, token = '' }) {
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  if (!p?.manifest || p.manifest.schema !== 'crm.personal/1') throw new Error('not a personal vault');
  if (p.manifest.moved_to) throw new Error(`this vault has already moved to ${p.manifest.moved_to}`);
  const active = activeBrowsers(p), me = active.find((b) => b.fp === by_fp);
  if (!me) throw new Error('only a browser on this vault\'s list can rotate it');
  const files = personalVaultFiles({ owner: p.manifest.owner, person: p.manifest.person ?? null, at, browser: { ...me, label: me.label }, vaults: (p.keychain?.vaults || []).map((x) => ({ ...x, added_at: x.added_at })),
    token: token || p.tokens?.sg_send?.token || '', settings: p.settings || {} });
  // Every browser still active, as it was (keys included), the rotating one first.
  const keep = [me, ...active.filter((b) => b.fp !== by_fp)].map(({ revoked_at, ...b }) => b);
  const i = files.findIndex((f) => f.path === 'me/browsers.json');
  files[i] = { path: 'me/browsers.json', text: pj({ schema: 'crm.browsers/1', browsers: keep }) };
  return { files, seal_to: keep.filter((b) => b.fp !== by_fp).map((b) => ({ fp: b.fp, enc_fp: b.enc_fp, label: b.label })),
    exposed: { team_vaults: (p.keychain?.vaults || []).map((x) => x.id), token: !!p.tokens?.sg_send && !token } };
}
export function movedFiles(p, { to, at, by_fp }) {
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  if (!VAULT_ID.test(to || '')) throw new Error(`"${to}" is not a vault id`);
  if (!browserActive(p, by_fp)) throw new Error('only a browser on this vault\'s list can move it');
  const m = { ...p.manifest, moved_to: to, moved_at: at };
  return [{ path: 'manifest.json', text: pj(m) }, { path: 'keys/vaults.json', text: null }, ...(p.tokens ? [{ path: 'keys/tokens.json', text: null }] : [])];
}
// A sealed personal-vault key is kept only if the browser that sealed and signed it is on the vault's list, not revoked,
// once the vault is open; otherwise the key is discarded.
export const acceptsSealedFrom = (p, signer_fp) => FP.test(signer_fp || '') && browserActive(p, signer_fp);

// Things worth fixing that must not stop a vault opening (checkCrm's errors do stop it).
export function crmWarnings(v) {
  return [
    ...manifestWarnings(v.manifest),
    ...recordWarnings(v),
    ...(v.people_in_both || []).map((id) => `person ${id}: both people/${id}.json and people/${id}/person.json exist; the folder's is used`),
    ...(v.orgs_in_both || []).map((id) => `company ${id}: both orgs/${id}.json and orgs/${id}/org.json exist; the folder's is used`),
  ];
}

// Check the crm/ records and their references to orgs, people and threads.
export function checkCrm(v) {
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

// The thread's org: its link if there is one, else its person's org, else by the other party's domain.
export function threadOrg(v, t, idx = index(v)) {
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

// The last message of a thread, by date.
export function lastMessage(v, t) {
  const list = (t.messages || []).map((id) => v.messages.get(id)).filter(Boolean);
  return list.sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).at(-1) || null;
}

// Threads whose last message is ours and has had no reply for `days` or more, oldest wait first.
export function followUps(v, now, days = FOLLOW_UP_DAYS) {
  const idx = index(v), out = [];
  // The latest logged contact per company (a note does not count). A mail thread that waits on a reply stops counting
  // once anything was logged for that company at or after its last email: a reply clears it, and our own new
  // reaching out restarts the clock below (found by a.crm.studio, 24 Nov 2026).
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
  // Logged actions: a company whose latest contact (logged or mail) is us reaching out, 'days' or more ago.
  for (const o of v.orgs) {
    const last = timeline(v, o.id).find((e) => e.direction !== 'none');
    if (!last || last.type !== 'action' || last.direction !== 'out') continue;
    const waited = Math.floor((now - last.time) / DAY);
    if (waited < days) continue;
    out.push({ thread: null, action: last.id, subject: `${last.kind}: ${last.summary}`, sent: last.at, days: waited, org: o.id, person: last.person });
  }
  return out.sort((a, b) => b.days - a.days || String(a.thread || a.action).localeCompare(String(b.thread || b.action)));
}

// Draft state of a company: from drafts/ for its people. 'draft' if any waits, else 'sent' if any was sent, else 'none'.
export function draftState(v, orgId) {
  const ds = v.drafts.filter((d) => (d.org ?? v.people.find((p) => p.id === d.person)?.org) === orgId);
  // A draft still waiting is what needs doing, so it wins over one already sent (design review round 1: the board said
  // "Sent" while the company page showed a draft waiting).
  if (ds.some((d) => d.status === 'draft' || d.status === 'approved')) return { state: 'draft', count: ds.length };
  if (ds.some((d) => d.status === 'sent')) return { state: 'sent', count: ds.length };
  return { state: 'none', count: ds.length };
}

// The lead board: one row per company, in stage order then name.
export function leadBoard(v, now) {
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
  // Threads at this company still waiting on a reply: how many, and the longest wait (followUps is
  // sorted longest first).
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
      overdue: !!(l.next_step_due && dueEnd(l.next_step_due) < now),
      waiting: waiting.get(o.id) || null,
      synthetic: !!(o.synthetic || l.synthetic),
    };
  }).sort((a, b) => (order.get(a.stage) ?? 99) - (order.get(b.stage) ?? 99) || a.name.localeCompare(b.name));
}

// A company's page: the board row, its people, its threads (newest first) and its drafts.
export function company(v, orgId, now) {
  const idx = index(v);
  const row = leadBoard(v, now).find((r) => r.org === orgId);
  if (!row) return null;
  const threads = v.threads.filter((t) => threadOrg(v, t, idx)?.org === orgId).map((t) => {
    const m = lastMessage(v, t);
    return { id: t.id, subject: t.subject, last_date: m?.date || t.last_date, direction: m?.direction || null, person: threadOrg(v, t, idx).person, linked: idx.linkByThread.has(t.id) };
  }).sort((a, b) => Date.parse(b.last_date) - Date.parse(a.last_date));
  return { ...row, lead: v.leads.find((l) => l.org === orgId) || null, contacts: v.people.filter((p) => p.org === orgId), threads, drafts: v.drafts.filter((d) => (d.org ?? idx.person.get(d.person)?.org) === orgId) };
}

// The contacts list: one row per person, with their company and last contact.
export function contacts(v) {
  const orgName = new Map(v.orgs.map((o) => [o.id, o.name]));
  return v.people.map((p) => {
    const mine = v.threads.filter((t) => t.person === p.id || (t.participants || []).some((a) => (p.emails || []).includes(a)));
    const dates = mine.map((t) => lastMessage(v, t)?.date || t.last_date).sort();
    return { id: p.id, name: p.name, email: (p.emails || [])[0] || null, type: p.type || null, twin: p.twin || null, role: p.role || null, org: p.org, org_name: orgName.get(p.org) || null, key_fp: (v.keys || []).find((k) => k.person === p.id)?.fp || null, threads: mine.length, last_contact: dates.at(-1) || null };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

// Threads with no crm/links/ record, newest first, with the company they are matched to (if any).
export function unlinkedThreads(v) {
  const idx = index(v);
  return v.threads.filter((t) => !idx.linkByThread.has(t.id)).map((t) => {
    const m = lastMessage(v, t), who = threadOrg(v, t, idx);
    return { id: t.id, subject: t.subject, last_date: m?.date || t.last_date, org: who?.org ?? null, person: who?.person ?? null };
  }).sort((a, b) => Date.parse(b.last_date) - Date.parse(a.last_date));
}

// The exact file a hand-made link writes: { path, record, text }. Throws if it would not check out.
export function linkFile(v, { thread, org, person = null, by, at }) {
  const record = { schema: 'crm.link/1', thread, org, ...(person ? { person } : {}), linked_by: by, linked_at: at };
  const probe = { ...v, links: [...v.links.filter((k) => k.thread !== thread), record] };
  const errors = checkCrm(probe).filter((e) => e.startsWith(`link ${thread}:`));
  if (errors.length) throw new Error(errors.join('; '));
  if (!by || typeof by !== 'string') throw new Error('a link needs the name of who made it');
  if (!(at = wIso(at))) throw new Error('a link needs its time, as an ISO time');
  return { path: `crm/links/${thread}.json`, record, text: JSON.stringify(record, null, 2) + '\n' };
}

// Companies and people a person adds by hand, in their own CRM vault. The fields are the shared demo
// twin's (demo.org/1, demo.person/1, agreed with mail.dev.a), under the CRM's own schema names, so a
// reader of one reads the other. Ids are random, so two devices adding at once do not collide.
export const KINDS = ['prospect', 'customer', 'investor', 'partner', 'event', 'community', 'other'];
const EMAIL = /^[^\s@<>"]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
export const newId = (prefix, rand = () => crypto.getRandomValues(new Uint8Array(4))) =>
  prefix + '-' + Array.from(rand(), (b) => b.toString(16).padStart(2, '0')).join('');

// Where a company's record lives: where it already is, else a flat file (Dinis Cruz, 1 Dec 2026, about 15:55 UTC, via
// cl-1.crm.vault-app and cl-1.conductor.crm: "if a folder is only going to have one file, then it will be better to put
// that in shared parent folder"). A folder only once the company holds more than its record: intoFolder moves it there.
export const orgPath = (v, id) => v.org_paths?.get(id) || `orgs/${id}.json`;

// A node that is another CRM (Dinis Cruz, 1 Dec 2026: "You have a CRM of CRMs, one node in the CRM could be another
// complete different CRM"; agreed with cl-1.conductor.crm). On a company, optional: crm: { vault, name?, public_read? }.
// It opens lazily, only when a person asks, so a cycle (A points to B, B to A) is harmless. Never a private key. A public
// read key only in a vault that is not confidential, and only for the vault it names (cl-1.conductor.crm's ruling).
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
// The company file with its crm field set (or removed, with vault ''). Throws where checkCrm would refuse.
export function orgCrmFile(v, orgId, { vault = '', name = '', public_read = '' }) {
  const o = v.orgs.find((x) => x.id === orgId);
  if (!o) throw new Error(`no such company ${orgId}`);
  const rec = { ...o };
  if (!vault) delete rec.crm;
  else {
    if (!CRM_VAULT.test(vault)) throw new Error(`"${vault}" is not a vault id`);
    if (v.vault_id && vault === v.vault_id) throw new Error('that is this vault itself');
    rec.crm = { vault, ...(String(name).trim() ? { name: String(name).trim().slice(0, 80) } : {}), ...(public_read ? { public_read: String(public_read).trim() } : {}) };
    const errors = orgCrmErrors(v, rec);
    if (errors.length) throw new Error(errors.join('; '));
  }
  return [{ path: orgPath(v, orgId), record: rec, text: JSON.stringify(rec, null, 2) + '\n' }];
}
// The CRMs this CRM points to: one level, derived. public is true when a public read key is stored.
export const crmOf = (v) => (v.orgs || []).filter((o) => o?.crm && CRM_VAULT.test(o.crm.vault || '')).map((o) => ({ org: o.id, name: o.crm.name || o.name, vault: o.crm.vault, public: !!o.crm.public_read }));

// A new company and its lead row: two files, written together. Throws with a plain reason.
export function companyFiles(v, { id, name, domain = '', kind = 'prospect', owner, at, stage = 'new', next_step = '' }) {
  name = String(name || '').trim(); domain = String(domain || '').trim().toLowerCase();
  if (!name) throw new Error('a company needs a name');
  if (domain && !DOMAIN.test(domain)) throw new Error(`"${domain}" is not a domain (like example.com)`);
  if (domain && v.orgs.some((o) => (o.domain || '').toLowerCase() === domain)) throw new Error(`a company with domain ${domain} is already here`);
  if (v.orgs.some((o) => o.name.toLowerCase() === name.toLowerCase())) throw new Error(`"${name}" is already here`);
  if (!KINDS.includes(kind)) throw new Error(`unknown kind ${kind}`);
  if (!owner) throw new Error('a lead needs an owner');
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  const org = { schema: 'crm.org/1', id, name, ...(domain ? { domain } : {}), kind, added_by: owner, added_at: at };
  const lead = { schema: 'crm.lead/1', org: id, stage, owner, ...(next_step ? { next_step } : {}), updated_at: at };
  return [
    { path: orgPath(v, id), record: org, text: JSON.stringify(org, null, 2) + '\n' },
    { path: `crm/leads/${id}.json`, record: lead, text: JSON.stringify(lead, null, 2) + '\n' },
  ];
}

// A new person at a company: one file.
// met: where we met them, in a few words (a.crm.design, round 2 asks: 'the person on each card, and where we met').
// Who a person is (Dinis Cruz, 25 Nov 2026: "start with us (the team), some of our agents and some synthetic users ... to
// iron out the workflows"): 'team', 'agent' or 'synthetic'; none for an ordinary contact. twin is the address of their
// digital twin inbox (the Email Cell's simulated Gmail), where one is set. A team member may have no email yet: they add
// their own. A synthetic person is made up, on the reserved example domains only.
export const PERSON_TYPES = ['team', 'agent', 'synthetic', 'member'];
// A member (cl-1.crm.pm, org-task0078; cl-1.crm.ontologist, 1 Dec 2026): someone who joined the team's CRM, written at the
// sealed step, when Dinis has vouched for their code. Their typed name is never written to a vault (the self-serve join
// sends it sealed to cl-1.crm.onboarding only), so a member's record may have no name until they write it themselves;
// the page shows "New member" (personLabel). keys[].fp is the SIGNING fingerprint: the browser finds "me" by it
// (firstvisit.mjs personByKey). The id is fresh (newId('p')), never the fingerprint (keys change) nor the case
// id (a person outlives how they joined); the case's person field and the record's keys link the two.
// cl-1.crm.design: never fall back to an id, an email or a fingerprint. The site's displayName (shared/person.js) adds the
// second line ("No name yet") and "Add your name" for the member themself.
export const personLabel = (p) => (p?.name && String(p.name).trim()) || (p?.type === 'member' ? 'New member' : 'No name yet');
// The member's verified key (cl-4.crm.onboarding, 3 Dec 2026; traced by cl-4.crm.admin-dev: a member written with a
// fingerprint only has no k1 code, so Share it cannot seal a vault to them). With join, the crm.join/1 entry whose
// signature and fingerprints the writer has already checked (checkJoin here; the signature and the hashes are async, in
// the page or the agent's tool), memberFile also writes crm/keys/<id>.json, a crm.key/1 record made from the join's own
// public bundle (how 'join'), so the member is offered in Share it. Public halves only, never a bundle from anywhere
// else. verifier and verifier_fp are the writer's own key; the record comes back unsigned, for the writer to sign
// (me.js signKeyRecord, or the agent's own key) before it is written. Without join: the person record only, as before.
export function joinKeyCode(bundle) {
  const url = (b64) => String(b64).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const label = new TextEncoder().encode(String(bundle?.label || ''));
  let bin = ''; for (const c of label) bin += String.fromCharCode(c);
  return `k1.${url(pemDer(bundle?.encrypt))}.${url(pemDer(bundle?.sign))}.${url(btoa(bin))}`;
}
export function memberFile(v, caseId, { id, fp, role = '', by, at, join = null, verifier, verifier_fp }) {
  const c = (v.onboarding || []).find((o) => o.case === caseId);
  if (!c) throw new Error(`no case ${caseId}`);
  if (c.person) throw new Error(`${caseId} already has a person (${c.person})`);
  if (!c.org || !v.orgs.some((o) => o.id === c.org)) throw new Error(`${caseId} has no company; set the case's org first`);
  if (!/^p-[0-9a-f]{8}$/.test(id || '')) throw new Error("needs a fresh id from newId('p')");
  if (v.people.some((p) => p.id === id)) throw new Error(`${id} is already here`);
  if (!/^sha256:[0-9a-f]{16}$/.test(fp || '')) throw new Error('needs the signing fingerprint the code was checked against');
  if (v.people.some((p) => (p.keys || []).some((k) => k.fp === fp))) throw new Error(`key ${fp} is already someone's`);
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  role = String(role || '').trim().slice(0, 80);
  if (join != null) {
    const bad = checkJoin(join); if (bad.length) throw new Error(`the join entry does not check: ${bad.join('; ')}`);
    if (join.bundle.signing_fingerprint !== fp) throw new Error(`the join entry is for ${join.bundle.signing_fingerprint}, not ${fp}`);
  }
  const rec = { schema: 'crm.person/1', id, type: 'member', org: c.org, ...(role ? { role } : {}), keys: [{ fp, kind: 'browser', added_at: at }], added_by: by, added_at: at };
  const nv = { ...v, people: [...v.people, rec] };
  const key = join == null ? [] : [keyFile(keyRecord(nv, { person: id, code: joinKeyCode(join.bundle), fp, enc_fp: join.bundle.fingerprint, label: join.bundle.label || '', how: 'join', verified_by: by, verified_at: at, verifier, verifier_fp }))];
  return [{ path: personPath(v, id), record: rec, text: JSON.stringify(rec, null, 2) + '\n' }, ...key, ...onboardingFile(nv, caseId, { stage: c.stage, person: id, by, at })];
}
const RESERVED = /@(?:[a-z0-9-]+\.)*example\.(?:com|net|org)$|\.invalid$/i;
// Where a person's record lives: where it already is, else a flat file; a folder only once they hold more (intoFolder).
export const personPath = (v, id) => v.person_paths?.get(id) || `people/${id}.json`;
// The move that gives a flat company or person its own folder, for the writer that adds their first note, file or inbox
// item, in the same commit: the record goes to <dir>/<id>/<leaf>.json and the flat file is removed. Already in a folder: none.
export function intoFolder(v, kind, id) {
  const [dir, leaf, list, paths] = kind === 'org' ? ['orgs', 'org', v.orgs, v.org_paths] : kind === 'person' ? ['people', 'person', v.people, v.person_paths] : [];
  if (!dir) throw new Error('kind is org or person');
  const rec = list.find((x) => x.id === id); if (!rec) throw new Error(`no ${kind} ${id} here`);
  const now = paths?.get(id) || `${dir}/${id}.json`, to = `${dir}/${id}/${leaf}.json`;
  return now === to ? { files: [], remove: [] } : { files: [{ path: to, record: rec, text: JSON.stringify(rec, null, 2) + '\n' }], remove: [now] };
}
// Email is optional (cl-1.crm.admin-dev (6), 2 Dec 2026, org-task0088: people met at a summit often give a name and a company,
// or a profile link, but no email). link: one public profile address (https), for example the page they shared; it is
// not an email and nothing is sent to it. A person with no email gets no drafts (the email draft says so), and the import still
// asks for an email for anyone not of type team.
export const PERSON_LINK = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?::\d{2,5})?(?:\/[^\s<>"]*)?$/i;
export function personFile(v, { id, name, email, org, role = '', met = '', type = '', twin = '', alias = '', link = '', by, at }) {
  alias = String(alias || '').trim().toLowerCase();
  if (alias && !ALIAS.test(alias)) throw new Error(`"${alias}" is not a mailbox name (role.team or name.human)`);
  name = String(name || '').trim(); email = String(email || '').trim().toLowerCase(); type = String(type || '').trim().toLowerCase(); twin = String(twin || '').trim().toLowerCase();
  if (!name) throw new Error('a person needs a name');
  if (type && !PERSON_TYPES.includes(type)) throw new Error(`unknown type ${type} (team, agent, synthetic or member)`);
  if (email && !EMAIL.test(email)) throw new Error(`"${email}" is not an email address`);
  if (type === 'synthetic' && email && !RESERVED.test(email)) throw new Error(`a synthetic person's email must be on example.com, example.net, example.org or .invalid`);
  link = String(link || '').trim();
  if (link && (link.length > 300 || !PERSON_LINK.test(link))) throw new Error(`"${link}" is not an https address`);
  if (link && v.people.some((p) => p.link === link)) throw new Error(`${link} is already someone's link here`);
  if (twin && !(EMAIL.test(twin) && RESERVED.test(twin))) throw new Error(`a twin inbox must be on a reserved example domain`);
  if (!v.orgs.some((o) => o.id === org)) throw new Error(`no such company ${org}`);
  if (email && v.people.some((p) => (p.emails || []).map((e) => e.toLowerCase()).includes(email))) throw new Error(`${email} is already here`);
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  const first = name.split(/\s+/)[0];
  const person = { schema: 'crm.person/1', id, name, first, emails: email ? [email] : [], org, ...(type ? { type } : {}), ...(twin ? { twin } : {}), ...(alias ? { alias } : {}), ...(role ? { role: String(role).trim() } : {}), ...(String(met || '').trim() ? { met: String(met).trim().slice(0, 120) } : {}), ...(link ? { link } : {}), added_by: by, added_at: at };
  return [{ path: personPath(v, id), record: person, text: JSON.stringify(person, null, 2) + '\n' }];
}

// A new CRM vault's first files: its manifest (which marks it as a CRM vault the page may write to)
// and the stages.
// owner_fp: the making browser's signing fingerprint; access: 'people' unless the maker chose agents too (org-task0088).
export function newVaultFiles({ owner, at, name = '', owner_fp = null, access = 'people' }) {
  if (!owner) throw new Error('a CRM vault needs an owner name');
  if (owner_fp != null && !FPK.test(owner_fp)) throw new Error('owner_fp is not a signing fingerprint');
  if (!VAULT_ACCESS.includes(access)) throw new Error(`access is not ${VAULT_ACCESS.join(' or ')}`);
  const manifest = { schema: 'crm.vault/1', synthetic: false, ...(name ? { name } : {}), owner, ...(owner_fp ? { owner_fp } : {}), access, created_at: at, created_by: 'CRM tool site (crm.tool.sovereignweb.site)', twin: null };
  return [
    { path: 'manifest.json', text: JSON.stringify(manifest, null, 2) + '\n' },
    { path: 'crm/stages.json', text: JSON.stringify({ schema: 'crm.stages/1', stages: STAGES }, null, 2) + '\n' },
  ];
}

// Who holds a vault's key (org-task0088, make a vault and share it with chosen people; cl-1.crm.design's request, agreed
// with cl-1.crm.vault-app, 2 Dec 2026). Sharing stays off until Dinis answers org-dec00058.
// On the manifest (crm.vault/1):
//   owner_fp: the signing fingerprint of the browser that made the vault. "You are the owner" is read by owner_fp; a vault
//     made before it has none, and then the owner name is read as before (isVaultOwner).
//   access: 'people' (the default for a new vault) or 'people-and-agents': whether the maker may share the key with agents.
// crm/holders.json, crm.holders/1 { schema, holders: [{ fp, kind: 'person' | 'agent', name, added_at, added_by_fp }] }:
// appended by the maker's page after each seal (holdersAdd), so You can say "You and 1 person · no agents" (holderCounts).
// fp is the holder's signing fingerprint; the maker is not listed. A vault for people only lists no agent.
// The limit, in the design's own small print: "no agents" is kept by this app, not by cryptography; anyone holding the key
// could pass it on. The file records who the vault was shared with, nothing more.
export const VAULT_ACCESS = ['people', 'people-and-agents'];
export const HOLDER_KINDS = ['person', 'agent'];
const HOLDER_FIELDS = ['fp', 'kind', 'name', 'added_at', 'added_by_fp'];
const HOLDER_NAME = /^(?!.*(?:@|:\/\/|[<>]))[^\u0000-\u001f\u007f]{1,80}$/;
export function isVaultOwner(manifest, { fp = null, name = null } = {}) {
  if (!manifest) return false;
  if (manifest.owner_fp != null) return !!fp && manifest.owner_fp === fp;
  return !!name && typeof manifest.owner === 'string' && manifest.owner === name;
}
export function checkHolders(v, h) {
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
// The file after one more seal: the old list with this holder added (or its entry replaced, if the fp is there already).
export function holdersAdd(v, { fp, kind, name }, { at, by_fp }) {
  const old = v?.holders || null;
  const h = { fp, kind, name: String(name || '').trim(), added_at: at, added_by_fp: by_fp };
  const rec = { schema: 'crm.holders/1', holders: [...(old?.holders || []).filter((x) => x?.fp !== fp), h] };
  const errs = checkHolders(v, rec);
  if (errs.length) throw new Error(errs.join('; '));
  return [{ path: 'crm/holders.json', record: rec, text: JSON.stringify(rec, null, 2) + '\n', before: old }];
}
// For You: how many others hold the key, by kind (the reader's own fp is left out).
export function holderCounts(v, meFp = null) {
  const hs = (v?.holders?.holders || []).filter((x) => x && x.fp !== meFp);
  return { people: hs.filter((x) => x.kind === 'person').length, agents: hs.filter((x) => x.kind === 'agent').length };
}
// Is a key a person's or an agent's? Agent when any source says so: the senders' TRUSTED list (agents' keys), the
// register (pki.sgit.ai directory records: identity.body.kind), a crm.vouch/1 here (kind agent), a crm.key/1 here whose
// person is of type agent, or the maker's own answer. Person when a source says person and none says agent. Nothing
// says: { kind: null, ask: true }, and the page asks the maker. Agent wins a disagreement, so "no agents" errs safe.
export function holderKind(v, fp, { trusted = [], register = [], maker = null } = {}) {
  const says = [];
  if (trusted.some((t) => (t?.bundle?.signing_fingerprint ?? t?.signing_fingerprint) === fp)) says.push(['agent', 'trusted']);
  for (const r of register || []) if (r?.fp === fp && !r.revoked && !r.fixture) {
    const k = (r.statements || []).find((s) => s?.type === 'identity')?.body?.kind;
    if (k === 'agent' || k === 'person') says.push([k, 'register']);
  }
  for (const x of v?.vouches || []) if (x?.fp === fp && !x.revoked_at) says.push([x.kind === 'agent' ? 'agent' : 'person', 'vouch']);
  for (const k of v?.keys || []) if (k?.fp === fp) {
    const p = (v.people || []).find((q) => q?.id === k.person);
    if (p) says.push([p.type === 'agent' ? 'agent' : 'person', 'key']);
  }
  if (HOLDER_KINDS.includes(maker)) says.push([maker, 'maker']);
  const a = says.find(([k]) => k === 'agent'), p = says.find(([k]) => k === 'person');
  if (a) return { kind: 'agent', from: a[1], ask: false };
  if (p) return { kind: 'person', from: p[1], ask: false };
  return { kind: null, from: null, ask: true };
}

// Verified keys (Dinis Cruz, 24 Nov 2026: "When I give you a QR code, you should be actually connecting that QR code
// with the person ... each contact ... should then have a QR code that we have verified"). crm/keys/<person-id>.json,
// crm.key/1: { person, code (their pki.sgit.ai k1 key code), fp (its signing fingerprint), enc_fp, label, how ('qr',
// 'text', or 'join': from a member's signed crm.join/1 entry, memberFile; how it reached us), verified_by (a name), verified_at, verifier (the verifier's own k1 code), verifier_fp, sig }.
// sig is the verifier's ECDSA P-256 signature (base64, P1363) over the record without sig, in pki.sgit.ai's canonical
// statement form (keys.js canonicalBytes). The model checks the shape; the page checks the keys and the signature.
// One record per person: a new key replaces the old one, and the vault's history keeps the old.
const FPK = /^sha256:[0-9a-f]{16}$/, K1 = /^k1\.[A-Za-z0-9_-]{100,1200}\.[A-Za-z0-9_-]{60,200}\.[A-Za-z0-9_-]{0,200}$/;
export function keyRecord(v, { person, code, fp, enc_fp, label = '', how, verified_by, verified_at, verifier, verifier_fp }) {
  if (!v.people.some((p) => p.id === person)) throw new Error(`no such person ${person}`);
  if (!K1.test(code || '')) throw new Error('not a pki.sgit.ai key code');
  if (!FPK.test(fp || '') || !FPK.test(enc_fp || '')) throw new Error('a key needs both its fingerprints');
  if (!['qr', 'text', 'join'].includes(how)) throw new Error('how the key came must be qr, text or join');
  if (!verified_by) throw new Error('a verified key needs the name of who verified it');
  if (!(verified_at = wIso(verified_at))) throw new Error('needs the time, as an ISO time');
  if (!K1.test(verifier || '') || !FPK.test(verifier_fp || '')) throw new Error('needs the verifier\'s own key: log in on the You page');
  if (verifier_fp === fp) throw new Error('that is your own key');
  const other = (v.keys || []).find((k) => k.fp === fp && k.person !== person);
  if (other) throw new Error(`that key is already ${v.people.find((p) => p.id === other.person)?.name || other.person}'s`);
  return { schema: 'crm.key/1', person, code, fp, enc_fp, label: String(label).slice(0, 80), how, verified_by, verified_at, verifier, verifier_fp };
}
export const keyFile = (record) => ({ path: `crm/keys/${record.person}.json`, record, text: JSON.stringify(record, null, 2) + '\n' });
export const personKey = (v, person) => (v.keys || []).find((k) => k.person === person) || null;

// Actions: each thing the team does with a contact, logged by hand (Dinis, 24 Nov 2026: the team needs "a centralised
// place to put each contact and each action taken with them"). crm/actions/<id>.json, crm.action/1:
// { id, org, person?, kind, direction: 'out' | 'in' | 'none', at (yyyy-mm-dd or ISO time), by, summary, logged_at }.
// 'out' is us reaching out, 'in' is them answering, 'none' is a note or an internal step.
export const ACTION_KINDS = ['email', 'linkedin', 'call', 'meeting', 'message', 'note'];
const DAYISH = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z)?$/;
// An unreadable 'at' reads as 0: the action sorts as the oldest and still counts as a contact (crmWarnings names it).
const actionTime = (a) => { const t = typeof a?.at === 'string' ? a.at : ''; return DAYISO.test(t) ? Date.parse(t + 'T12:00:00Z') : ISO.test(t) ? Date.parse(t) : 0; };

export function actionFile(v, { id, org, person = null, kind, direction, at, by, summary, logged_at, simulated = false }) {
  summary = String(summary || '').trim();
  if (!v.orgs.some((o) => o.id === org)) throw new Error(`no such company ${org}`);
  if (person && v.people.find((p) => p.id === person)?.org !== org) throw new Error(`that person is not at this company`);
  if (!ACTION_KINDS.includes(kind)) throw new Error(`unknown kind ${kind}`);
  if (!['out', 'in', 'none'].includes(direction)) throw new Error(`unknown direction ${direction}`);
  at = DAYISO.test(at || '') ? at : wIso(at); // a full time may carry fractional seconds; it is written without them
  if (!DAYISH.test(at || '')) throw new Error('the date must be yyyy-mm-dd');
  if (!by) throw new Error('set your name first (top right)');
  if (!summary) throw new Error('say in a few words what happened');
  if (!(logged_at = wIso(logged_at))) throw new Error('needs the time, as an ISO time');
  if (simulated && v.people.find((p) => p.id === person)?.type !== 'synthetic') throw new Error('only a synthetic person can have a simulated action');
  const a = { schema: 'crm.action/1', id, org, ...(person ? { person } : {}), kind, direction, at, by, summary, logged_at, ...(simulated ? { simulated: true } : {}) };
  return [{ path: `crm/actions/${id}.json`, record: a, text: JSON.stringify(a, null, 2) + '\n' }];
}

// A lead row changed by hand: stage, owner, next step and its date. Returns the one file to write.
// links (slice 3): the lead's https links, one per line or a list; its other refs stay. Not given: refs unchanged.
export function leadEditFile(v, org, { stage, owner, next_step = '', next_step_due = '', links, at }) {
  if (!v.orgs.some((o) => o.id === org)) throw new Error(`no such company ${org}`);
  if (!v.stages.some((s) => s.id === stage)) throw new Error(`unknown stage ${stage}`);
  if (!owner) throw new Error('a lead needs an owner');
  if (next_step_due && !/^\d{4}-\d{2}-\d{2}$/.test(next_step_due)) throw new Error('the due date must be yyyy-mm-dd');
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  const old = v.leads.find((l) => l.org === org) || {};
  const lead = { ...old, schema: 'crm.lead/1', org, stage, owner, updated_at: at };
  if (next_step) lead.next_step = next_step; else delete lead.next_step;
  if (next_step_due) lead.next_step_due = next_step_due; else delete lead.next_step_due;
  if (links !== undefined) { const refs = withLinks(old.refs, httpsLinks(links)); if (refs.length) lead.refs = refs; else delete lead.refs; }
  return [{ path: `crm/leads/${org}.json`, record: lead, text: JSON.stringify(lead, null, 2) + '\n' }];
}

// Everything that happened with a company, newest first: logged actions and mail, in one list.
export function timeline(v, org) {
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

// The outbox: drafts in the signed-batch format, each with its latest sign-off and its send, if any.
// state: 'draft' (not signed off), 'approved' (signed off, not sent) or 'sent'.
export function outbox(v, org = null) {
  return (v.outbox || []).filter((d) => !org || d.crm?.org === org).map((d) => {
    const approved = (v.approvals || []).filter((a) => a.draft_id === d.id).sort((a, b) => String(b.signed_at).localeCompare(String(a.signed_at)))[0] || null;
    const sent = (v.sent || []).find((r) => r.draft_id === d.id) || null;
    return { draft: d, approved, sent, state: sent ? 'sent' : approved ? 'approved' : 'draft' };
  }).sort((a, b) => String(b.draft.created_at).localeCompare(String(a.draft.created_at)));
}

// A new outbox draft for one person: drafts/<id>.json, v:1. One To address, no Cc, no Bcc; attachments come later.
export function outboxDraftFile(v, { id, org, person, event = '', subject, text, in_reply_to = '', send_after = '', created_at, created_by }) {
  subject = String(subject || '').trim(); text = String(text || '');
  const p = v.people.find((x) => x.id === person);
  if (!v.orgs.some((o) => o.id === org)) throw new Error(`no such company ${org}`);
  if (!p || p.org !== org) throw new Error('choose a person at this company');
  const to = (p.emails || [])[0];
  if (!to || !EMAIL.test(to)) throw new Error(`${p.name} has no email address`);
  if (!emailBasis(p)) throw new Error(`${p.name} has no recorded basis for email: record one first (People, on the company's page)`);
  if (!subject) throw new Error('an email needs a subject');
  if (!text.trim()) throw new Error('an email needs some text');
  if (send_after && !(send_after = wIso(send_after))) throw new Error('send after must be an ISO time');
  if (!(created_at = wIso(created_at))) throw new Error('needs the time, as an ISO time');
  if (!created_by) throw new Error('set your name first (top right)');
  const d = { v: 1, id, crm: { org, person, ...(event ? { event: String(event) } : {}) }, to: [to], subject, text: text.endsWith('\n') ? text : text + '\n', attachments: [], ...(in_reply_to ? { in_reply_to } : {}), ...(send_after ? { send_after } : {}), created_at, created_by };
  return [{ path: `drafts/${id}.json`, record: d, text: JSON.stringify(d, null, 2) + '\n' }];
}
export const approvalFile = (a) => ({ path: `drafts/${a.draft_id}.approved.json`, record: a, text: JSON.stringify(a, null, 2) + '\n' });
// The basis for emailing a person (cl-8.decisions, 4 Dec 2026: a "no recorded basis, no draft" gate in the CRM's person
// record, in scope with no new record; it narrows and sends nothing). Which bases count is Dinis's call, with counsel's
// view: the CRM does not decide it. It keeps the basis in words, with who recorded it and when, and refuses to write an
// outbox draft to a person without one (outboxDraftFile); the Outbox will not offer a draft for sign-off once its
// person's basis is gone. The draft format itself carries no basis (Site__Agent__Mail b7a2da1): it stays here.
export const BASIS_MAX = 300;
export const emailBasis = (p) => { const b = p?.email_basis; return b && typeof b === 'object' && typeof b.text === 'string' && b.text.trim() && typeof b.by === 'string' && b.by && typeof b.at === 'string' && b.at ? b : null; };
// Record (or, with empty text, withdraw) a person's basis for email: the person's own record, rewritten with email_basis.
export function basisFile(v, { person, text, by, at }) {
  const p = (v?.people || []).find((x) => x.id === person);
  if (!p) throw new Error(`no person ${person} here`);
  text = String(text || '').trim();
  if (text.length > BASIS_MAX) throw new Error(`the basis is ${text.length} characters; at most ${BASIS_MAX}`);
  if (/[\r\n]/.test(text)) throw new Error('the basis is one line');
  if (!by) throw new Error('set your name first (top right)');
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  const { email_basis, ...rest } = p;
  if (!text && !email_basis) throw new Error(`${p.name} has no basis recorded to withdraw`);
  const next = text ? { ...rest, email_basis: { text, by, at } } : rest;
  return [{ path: personPath(v, p.id), record: next, text: JSON.stringify(next, null, 2) + '\n' }];
}
// Why an outbox draft may not be signed off on the CRM side (today: its person has no recorded basis); empty means none.
export function draftBasisProblems(v, d) {
  const p = (v?.people || []).find((x) => x.id === d?.crm?.person);
  if (!p) return ['its person is not in this vault'];
  return emailBasis(p) ? [] : [`${p.name} has no recorded basis for email`];
}

// The Gmail tool's sending rules (its send.js, vendored unedited in crm/vendor/gmail-send/) read an email as meta.json and a
// text. gmailMeta is an outbox draft in that shape: the Outbox runs the same rules before a person signs a draft off, so
// nothing is signed that the Gmail tool would refuse; the Gmail tool runs them again when it sends. The CRM never sends.
export const gmailMeta = (d) => ({ to: d?.to || [], subject: d?.subject || '', status: 'draft', ...(d?.in_reply_to ? { in_reply_to: d.in_reply_to } : {}) });
// How many outbox emails sent/ records as sent on a day (yyyy-mm-dd, UTC), simulated sends included: the Gmail tool's
// daily limit counts at send time, so the Outbox only shows it.
export const sentOnDay = (v, day) => (v.sent || []).filter((r) => String(r?.sent_at || '').startsWith(String(day).slice(0, 10))).length;

// Reached before? (Dinis, 24 Nov 2026, via a.maestro: "people I sent a nudge ... because I don't want to send a nudge to
// people that [I nudged] before".) Every time we reached out to this person (or, with no person, to the company): logged
// actions with direction 'out' and our last emails, newest first. Notes and their replies do not count.
export function reachedBefore(v, { org, person = null }) {
  return timeline(v, org).filter((e) => e.direction === 'out' && e.kind !== 'note' && (person ? e.person === person : true));
}
// The warning to show before logging another outreach, or null: "Already reached out 2 times, last on 2026-11-20 (email: ...)".
export function nudgeWarning(v, { org, person = null, direction }) {
  if (direction !== 'out') return null;
  const before = reachedBefore(v, { org, person });
  if (!before.length) return null;
  const who = person ? v.people.find((p) => p.id === person)?.name || person : v.orgs.find((o) => o.id === org)?.name || org;
  const last = before[0], day = String(last.at).slice(0, 10);
  return `Already reached out to ${who} ${before.length === 1 ? 'once' : before.length + ' times'}, last on ${day} (${last.kind}: ${last.summary}).`;
}

// Import: a spreadsheet the team fills in (CSV, one row per person or per company), turned into the CRM's own
// files, shown first, written in one go. A person supplies and enters the data; nothing is guessed: a cell left
// empty stays empty. Columns (header row, any order, case-insensitive; only "company" is required):
export const IMPORT_COLUMNS = ['company', 'domain', 'kind', 'person', 'email', 'role', 'met', 'type', 'twin', 'stage', 'owner', 'next_step', 'next_step_due', 'last_contact_date', 'last_contact_kind', 'last_contact_direction', 'last_contact_summary'];

// RFC 4180 CSV: quoted fields, doubled quotes, commas and newlines inside quotes. Returns rows of strings.
export function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false;
  const s = String(text || '').replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

// The files an import writes, and a plain report: { files, report: { orgs, people, leads, actions, skipped: [..] } }.
// Companies match existing ones by domain, then by name; people by email. Existing records are never changed.
export function importFiles(v, text, { by, at, newId: mk = newId }) {
  if (!by) throw new Error('set your name first (top right)');
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('no rows: the first line is the header, then one line per contact');
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  if (!head.includes('company')) throw new Error('the header needs a "company" column');
  const unknown = head.filter((h) => h && !IMPORT_COLUMNS.includes(h));
  const files = [], report = { orgs: 0, people: 0, leads: 0, actions: 0, skipped: [], unknown_columns: unknown };
  const orgs = [...v.orgs], people = [...v.people];
  const byDomain = new Map(orgs.filter((o) => o.domain).map((o) => [o.domain.toLowerCase(), o]));
  const byName = new Map(orgs.map((o) => [o.name.toLowerCase(), o]));
  const emails = new Set(people.flatMap((p) => (p.emails || []).map((e) => e.toLowerCase())));
  const leadOrgs = new Set(v.leads.map((l) => l.org));
  rows.slice(1).forEach((cells, n) => {
    const line = n + 2, r = Object.fromEntries(head.map((h, i) => [h, String(cells[i] ?? '').trim()]));
    const skip = (why) => report.skipped.push(`line ${line}: ${why}`);
    if (!r.company) return skip('no company');
    // A person named with no email is refused, and then the whole row is: no company is added for them alone
    // (c.crm.flows, 29 Nov 2026: "an import row with a blank person still adds an empty company"). A team member may
    // come without an email.
    if (r.person && !r.email && (r.type || '').toLowerCase() !== 'team') return skip('a person with no email is not added (add their email, or leave the person out)');
    const view = { ...v, orgs, people };
    let org = (r.domain && byDomain.get(r.domain.toLowerCase())) || byName.get(r.company.toLowerCase());
    if (!org) {
      const id = mk('o');
      let fs;
      try { fs = companyFiles(view, { id, name: r.company, domain: r.domain, kind: (r.kind || 'prospect').toLowerCase(), owner: r.owner || by, at, stage: v.stages.some((s) => s.id === (r.stage || '').toLowerCase()) ? r.stage.toLowerCase() : 'new', next_step: r.next_step }); }
      catch (e) { return skip(e.message); }
      if (r.next_step_due && /^\d{4}-\d{2}-\d{2}$/.test(r.next_step_due)) { fs[1].record.next_step_due = r.next_step_due; fs[1].text = JSON.stringify(fs[1].record, null, 2) + '\n'; }
      files.push(...fs); org = fs[0].record; orgs.push(org); leadOrgs.add(id); report.orgs++; report.leads++;
      if (org.domain) byDomain.set(org.domain, org); byName.set(org.name.toLowerCase(), org);
    }
    let personId = null;
    if (r.email || r.person) {
      if (!r.email && (r.type || '').toLowerCase() === 'team' && r.person) {
        if (people.some((p) => p.org === org.id && p.name.toLowerCase() === r.person.toLowerCase())) personId = people.find((p) => p.org === org.id && p.name.toLowerCase() === r.person.toLowerCase()).id;
        else { try { const [pf] = personFile({ ...v, orgs, people }, { id: mk('p'), name: r.person, email: '', role: r.role, met: r.met, type: 'team', twin: r.twin, org: org.id, by, at }); files.push(pf); people.push(pf.record); personId = pf.record.id; report.people++; } catch (e) { skip(e.message); } }
      } else if (!r.email) skip('a person with no email is not added (add their email, or leave the person out)');
      else if (emails.has(r.email.toLowerCase())) personId = people.find((p) => (p.emails || []).map((e) => e.toLowerCase()).includes(r.email.toLowerCase()))?.id || null;
      else {
        try {
          const [pf] = personFile({ ...v, orgs, people }, { id: mk('p'), name: r.person || r.email.split('@')[0], email: r.email, role: r.role, met: r.met, type: r.type, twin: r.twin, org: org.id, by, at });
          files.push(pf); people.push(pf.record); emails.add(r.email.toLowerCase()); personId = pf.record.id; report.people++;
        } catch (e) { skip(e.message); }
      }
    }
    if (r.last_contact_date) {
      const dir = { out: 'out', 'we reached out': 'out', in: 'in', 'they replied': 'in', none: 'none', note: 'none' }[(r.last_contact_direction || 'out').toLowerCase()] || 'out';
      try {
        const [af] = actionFile({ ...v, orgs, people }, { id: mk('a'), org: org.id, person: personId && people.find((p) => p.id === personId)?.org === org.id ? personId : null, kind: (r.last_contact_kind || 'email').toLowerCase(), direction: dir, at: r.last_contact_date, by, summary: r.last_contact_summary || `${r.last_contact_kind || 'contact'} (imported)`, logged_at: at });
        files.push(af); report.actions++;
      } catch (e) { skip(e.message); }
    }
  });
  return { files, report };
}

// The Day: what to do now, in order (design review round 1: "The first phone screen is the day's list"). Overdue next
// steps first, then follow-ups (we reached out, no reply in 5 days), then drafts waiting, then next steps due within a
// week; one card per company, under its most pressing reason. Counts by stage for the top of the page.
export function theDay(v, now, { soon = 7, owner = null } = {}) {
  // One card per company, with every reason it is here (a.crm.design, round 5 asks: "Today shows every reason a company has").
  // The card sorts by its most urgent reason: overdue, then waiting on a reply, then a draft, then due soon.
  const all = leadBoard(v, now), rows = owner ? all.filter((r) => r.owner === owner) : all;
  const dayOf = dueEnd;
  const byOrg = new Map();
  const add = (r, why, detail, order, key) => { const c = byOrg.get(r.org) || { ...r, reasons: [], key: [9, 0] }; c.reasons.push({ why, detail }); if (order < c.key[0] || (order === c.key[0] && key < c.key[1])) c.key = [order, key]; byOrg.set(r.org, c); };
  for (const r of rows) {
    if (r.overdue) add(r, 'overdue', `since ${r.next_step_due}`, 0, dayOf(r.next_step_due));
    if (r.waiting) add(r, 'follow-up', `no reply for ${r.waiting.days} days`, 1, -r.waiting.days);
    if (r.draft.state === 'draft') add(r, 'draft', r.draft.count > 1 ? `${r.draft.count} drafts` : 'ready to review', 2, 0);
    if (r.next_step_due && !r.overdue && dayOf(r.next_step_due) - now < soon * DAY) add(r, 'soon', `due ${r.next_step_due}`, 3, dayOf(r.next_step_due));
  }
  const person = (c) => {
    // The person to talk to: the one with a waiting draft, else the one on the waiting thread, else the company's first.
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

// The People page: the team, the agents and the synthetic users, each with their twin inbox and their latest action
// (Dinis Cruz, 25 Nov 2026: "some synthetic users which we need to also have a full UI to see (and act on them)").
export function peopleByType(v) {
  const orgName = new Map(v.orgs.map((o) => [o.id, o.name])), out = { team: [], agent: [], synthetic: [], member: [], contacts: 0 };
  for (const p of v.people) {
    if (!PERSON_TYPES.includes(p.type)) { out.contacts++; continue; }
    const acts = v.actions.filter((a) => a.person === p.id).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    out[p.type].push({ id: p.id, name: personLabel(p), org: p.org, org_name: orgName.get(p.org) || null, role: p.role || null, email: (p.emails || [])[0] || null, twin: p.twin || null, actions: acts.length, last: acts[0] || null });
  }
  for (const k of PERSON_TYPES) out[k].sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

// The hot list (Dinis Cruz, 26 Nov 2026, in maestro.b's session: "we need a CRM just to manage the ones that are hot now
// ... and the ones who are now actually editing this stuff"; brief 2026-11-26-onboarding-vaults.md). One record per site
// owner's case: crm/onboarding/<case-id>.json, crm.onboarding/1
//   { case, org?, person?, stage, waits, since (ISO: when this stage began), next_step?, next_step_due?,
//     history: [{ stage, waits, at, by }], updated_at, updated_by }
// Stages and case ids agreed with b.onboarding (26 Nov 2026, subject to Dinis's word): the case record holds no name or
// contact. In the case vault, org and person are absent; names come from the contacts vault, joined by case id, only in
// Dinis's browser. Case ids are random (case-xxxxxx), demo ids readable (demo-0001). By cl-2.crm.dev, 26 Nov 2026.
export const ONBOARDING_STAGES = [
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
export const WAITS = ['owner', 'keeper', 'dinis'];
// The member track (cl-1.crm.onboarding, 1 Dec 2026; agreed with cl-1.conductor.crm): a person joining a vault, by the
// invite workflow in crm/notes/2026-12-01-onboarding-invite-workflow.md. A case on it has track: 'member'; a case without
// a track is a site owner's, as before. 'opened' is the end: like 'paused', it leaves the hot list.
export const MEMBER_STAGES = [
  { id: 'invited', name: 'Invited', waits: 'owner' },
  { id: 'key-in', name: 'Key received', waits: 'keeper' },
  { id: 'sealed', name: 'Vault sealed', waits: 'owner' },
  { id: 'opened', name: 'Vault opened', waits: 'keeper' },
  { id: 'paused', name: 'Paused', waits: 'dinis' },
];
export const TRACKS = ['member'];
export const stagesFor = (track) => (track === 'member' ? MEMBER_STAGES : ONBOARDING_STAGES);
const DONE = new Set(['paused', 'opened']);
const CASE_ID = /^(case-[0-9a-f]{6,16}|demo-\d{4})$/;
export const newCaseId = (rand = () => crypto.getRandomValues(new Uint8Array(3))) => newId('case', rand);

// The one file a stage, wait or next-step change writes. A new stage starts a new 'since'; a new stage or a new wait adds
// to the history. waits defaults to the stage's usual one.
export function onboardingFile(v, caseId, { stage, waits = '', org = null, person = null, next_step = '', next_step_due = '', track = null, by, at }) {
  next_step = String(next_step || '').trim();
  if (!CASE_ID.test(caseId || '')) throw new Error('needs a case id (case-xxxxxx)');
  const prev = (v.onboarding || []).find((o) => o.case === caseId) || null;
  if (track && !TRACKS.includes(track)) throw new Error(`track must be ${TRACKS.join(', ')} or none`);
  if (track && prev && (prev.track || null) !== track) throw new Error('a case keeps its track: start a new case');
  track = track || prev?.track || null;
  const def = stagesFor(track).find((s) => s.id === stage);
  if (!def) throw new Error(`unknown stage ${stage}${track ? ` on the ${track} track` : ''}`);
  waits = waits || def.waits;
  if (!WAITS.includes(waits)) throw new Error(`waits must be ${WAITS.join(', ')}`);
  const old = (v.onboarding || []).find((o) => o.case === caseId) || null;
  org = org || old?.org || null; person = person || old?.person || null;
  if (org && !v.orgs.some((o) => o.id === org)) throw new Error(`no such company ${org}`);
  if (person && v.people.find((p) => p.id === person)?.org !== org) throw new Error('that person is not at this company');
  if (next_step_due && !DAYISO.test(next_step_due)) throw new Error('the due date must be yyyy-mm-dd');
  if (!by) throw new Error('set your name first (top right)');
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  const moved = !old || old.stage !== stage, changed = moved || old.waits !== waits;
  const rec = { schema: 'crm.onboarding/1', case: caseId, ...(track ? { track } : {}), ...(org ? { org } : {}), ...(person ? { person } : {}), stage, waits,
    since: moved ? at : old.since, history: [...(old?.history || []), ...(changed ? [{ stage, waits, at, by }] : [])], updated_at: at, updated_by: by };
  if (next_step) rec.next_step = next_step;
  if (next_step_due) rec.next_step_due = next_step_due;
  return [{ path: `crm/onboarding/${caseId}.json`, record: rec, text: JSON.stringify(rec, null, 2) + '\n' }];
}

// The hot list: every case not paused; overdue next steps first, then those waiting on Dinis, then the longest wait.
// The name is the company's when this vault has one (joined in the browser), else the case id. Counts by stage on top.
// track: undefined lists every case with the site owners' stage counts, as before; 'member' or 'site' lists one track.
export function hotList(v, now, track) {
  const all = (v.onboarding || []).filter((o) => track === undefined || (track === 'site' ? !o.track : o.track === track));
  const rows = all.filter((o) => !DONE.has(o.stage)).map((o) => {
    const order = new Map(stagesFor(o.track).map((s, i) => [s.id, i]));
    const org = (o.org && v.orgs.find((x) => x.id === o.org)) || null;
    const p = (o.person && v.people.find((x) => x.id === o.person)) || (org && v.people.find((x) => x.org === org.id)) || null;
    const stage = stagesFor(o.track).find((s) => s.id === o.stage);
    const overdue = !!(o.next_step_due && dueEnd(o.next_step_due) < now);
    return { case: o.case, org: org?.id || null, name: org?.name || o.case, person: p ? { id: p.id, name: p.name } : null, stage: o.stage,
      stage_name: stage?.name || o.stage, waits: o.waits, step: (order.get(o.stage) ?? 0) + 1, since: o.since,
      days: Math.max(0, Math.floor((now - Date.parse(o.since)) / DAY)), next_step: o.next_step || null, next_step_due: o.next_step_due || null,
      overdue, synthetic: !!(org?.synthetic || o.synthetic), ...(o.track ? { track: o.track } : {}) };
  }).sort((a, b) => (b.overdue - a.overdue) || ((b.waits === 'dinis') - (a.waits === 'dinis')) || (b.days - a.days) || a.name.localeCompare(b.name));
  return { rows, stages: stagesFor(track === 'member' ? 'member' : null).filter((s) => !DONE.has(s.id)).map((s) => ({ ...s, count: rows.filter((r) => r.stage === s.id && (r.track || null) === (track === 'member' ? 'member' : null)).length })),
    paused: all.filter((o) => o.stage === 'paused').length, opened: all.filter((o) => o.stage === 'opened').length };
}

// The dashboard (Dinis Cruz, 1 Dec 2026: Today "literally needs to be like a massive dashboard ... a very good feeling of
// what's going on, what do I need to know ... a big focus on what I need to do ... and some of the stats about this
// particular CRM"). Pure: the page draws it. me is the viewer's name; a lead is theirs when they own it.
// needsYou: their leads that are overdue, due within `soon` days, in a "Waiting on ..." stage, with a draft or a waiting thread.
// stats: counts for tiles, each with the board filter that lists the same rows. recent: the newest dated events.
// stale: open leads (not won or parked) untouched for staleDays.
const CLOSED = new Set(['won', 'parked']);
export function dashboard(v, now, { me = '', soon = 7, staleDays = 14, recentMax = 8 } = {}) {
  const rows = leadBoard(v, now), stageName = (id) => v.stages.find((s) => s.id === id)?.name || id;
  const dueSoon = (r) => r.next_step_due && !r.overdue && dueEnd(r.next_step_due) - now < soon * DAY;
  const waitingStage = (r) => /^waiting on\b/i.test(stageName(r.stage));
  const why = (r) => [r.overdue && 'overdue', r.waiting && 'follow-up', r.draft.state === 'draft' && 'draft', dueSoon(r) && 'soon', waitingStage(r) && 'waiting'].filter(Boolean);
  const mine = me ? rows.filter((r) => r.owner === me) : [];
  const order = { overdue: 0, 'follow-up': 1, draft: 2, soon: 3, waiting: 4 };
  const needsYou = mine.map((r) => ({ ...r, why: why(r) })).filter((r) => r.why.length)
    .sort((a, b) => order[a.why[0]] - order[b.why[0]] || (a.next_step_due || '9').localeCompare(b.next_step_due || '9') || a.name.localeCompare(b.name));
  const lead = new Map(v.leads.map((l) => [l.org, l]));
  const touched = (r) => Math.max(Date.parse(lead.get(r.org)?.updated_at || '') || 0, r.last_contact ? Date.parse(r.last_contact.date) : 0);
  const stale = rows.filter((r) => !CLOSED.has(r.stage) && touched(r) && now - touched(r) > staleDays * DAY).map((r) => ({ ...r, days: Math.floor((now - touched(r)) / DAY) })).sort((a, b) => b.days - a.days || a.name.localeCompare(b.name));
  const types = { team: 0, agent: 0, synthetic: 0, contact: 0 };
  for (const p of v.people) types[PERSON_TYPES.includes(p.type) ? p.type : 'contact']++;
  const owners = [...new Set(rows.map((r) => r.owner).filter(Boolean))].sort().map((o) => ({ owner: o, count: rows.filter((r) => r.owner === o).length }));
  const kinds = [...new Set(rows.map((r) => r.kind).filter(Boolean))].sort().map((k) => ({ kind: k, count: rows.filter((r) => r.kind === k).length }));
  const week = (t) => t && now - t >= 0 && now - t < 7 * DAY;
  const name = (org) => v.orgs.find((o) => o.id === org)?.name || org;
  const events = [
    ...(v.actions || []).map((a) => ({ t: actionTime(a), org: a.org, what: `${a.kind}${a.direction === 'out' ? ' out' : a.direction === 'in' ? ' in' : ''}`, text: a.summary || '', by: a.by || '', simulated: !!a.simulated, ...(typeof a.person === 'string' && a.person ? { person: a.person } : {}) })), // E2: the person, for the line's link
    ...v.leads.filter((l) => l.updated_at).map((l) => ({ t: Date.parse(l.updated_at), org: l.org, what: 'lead', text: `${stageName(l.stage)}${l.next_step ? ': ' + l.next_step : ''}`, by: l.owner || '' })),
    ...v.orgs.filter((o) => o.added_at).map((o) => ({ t: Date.parse(o.added_at), org: o.id, what: 'added', text: `${o.name} added`, by: o.added_by || '' })),
  ].filter((e) => e.t && e.t <= now + DAY).sort((a, b) => b.t - a.t);
  const recent = events.slice(0, recentMax).map((e) => ({ ...e, at: new Date(e.t).toISOString().replace(/\.\d+Z$/, 'Z'), name: name(e.org) }));
  return {
    needsYou, stale, recent,
    stats: {
      companies: rows.length, open: rows.filter((r) => !CLOSED.has(r.stage)).length, people: v.people.length, types,
      overdue: rows.filter((r) => r.overdue).length, soon: rows.filter(dueSoon).length,
      followUps: rows.filter((r) => r.waiting).length, drafts: rows.filter((r) => r.draft.state === 'draft').length,
      threads: v.threads.length, actionsWeek: (v.actions || []).filter((a) => week(actionTime(a))).length,
      noOwner: rows.filter((r) => !r.owner).length, mine: mine.length,
    },
    stages: v.stages.map((s) => ({ ...s, count: rows.filter((r) => r.stage === s.id).length })),
    owners, kinds,
  };
}

// The board's filters, from the address (#/board?stage=..&owner=..&kind=..&draft=..&due=overdue|soon&waiting=1&q=..).
// Every value on the board links to the filter that shows its rows (Dinis Cruz, 1 Dec 2026: "everything should be clicked").
export const BOARD_FILTERS = ['stage', 'owner', 'kind', 'draft', 'due', 'waiting', 'q'];
export function filterBoard(rows, f = {}, now = Date.now(), soon = 7) {
  const q = String(f.q || '').trim().toLowerCase();
  return rows.filter((r) => (!f.stage || r.stage === f.stage) && (!f.owner || (f.owner === '-' ? !r.owner : r.owner === f.owner)) && (!f.kind || r.kind === f.kind)
    && (!f.draft || r.draft.state === f.draft) && (!f.waiting || !!r.waiting)
    && (!f.due || (f.due === 'overdue' ? r.overdue : f.due === 'soon' ? !!(r.next_step_due && !r.overdue && dueEnd(r.next_step_due) - now < soon * DAY) : true))
    && (!q || [r.name, r.domain, r.owner, r.next_step, r.kind].some((x) => String(x || '').toLowerCase().includes(q))));
}


// Decisions (Dinis Cruz, 1 Dec 2026: "if this is a yes or no decision, I should have a big yes and a big no decision
// there ... and also I should have all the context that I need and the graph that I need in order to make this
// decision"). crm/decisions/<org>.json, crm.decision/1, beside the company (the board item) it belongs to:
//   { schema, org, question, options: [{ id, label, then }], recommendation (an option id), why, context: [lines],
//     blocks: [person ids waiting on it], asked_by, asked_at, due (yyyy-mm-dd), answer?: { option, note, by, at } }
// A decision is about one company (org) or one task (task), never both; its file is crm/decisions/<that id>.json
// (cl-1.crm.ontologist, 1 Dec 2026: a task held as a company plus a lead made answering mark a deal 'won').
// Answering a task's decision moves the task to 'done'; answering a company's moves its lead to 'won', as before.
const DECISION_ID = /^[a-z0-9-]{1,32}$/;
const decisionKey = (d) => d?.id ?? d?.task ?? d?.org;
// The one switch (cl-1.conductor.crm): a vault whose manifest says layout 'board/1' has moved its board items, so new tasks
// and decisions go to board/; any other vault keeps crm/tasks/ and crm/decisions/. A record already stored stays where it is.
export const BOARD_LAYOUT = 'board/1';
export const boardLayout = (v) => v?.manifest?.layout === BOARD_LAYOUT;
export const taskPath = (v, id) => v.board_paths?.tasks.get(id) || `${boardLayout(v) ? 'board' : 'crm'}/tasks/${id}.json`;
export const decisionPath = (v, key) => v.board_paths?.decisions.get(key) || `${boardLayout(v) ? 'board' : 'crm'}/decisions/${key}.json`;
export const decisionFor = (v, id) => (v.decisions || []).find((d) => decisionKey(d) === id) || null;
// What a decision's title must not hold: the ids people do not read (company and case ids, task ids, vault ids, keys'
// fingerprints, agent names, refs, email addresses). DECISION_TITLE_MAX is a ceiling; aim for about 70 characters.
export const DECISION_TITLE_MAX = 80;
// Each rule: what it finds, and what to say (cl-1.crm.design's wording: say what to do, and show the offending part).
// A person's first name is fine (people think of who is affected); naming anyone is still bound by consent.
const TITLE_IDS = [
  [/\b(?:org|person|case|demo)-[A-Za-z0-9]+/, (x) => `This title has a record id (${x}). Say what it is about in words.`],
  [/\btask\d{2,}\b/, (x) => `This title has a task id (${x}). Say what the task is in words.`],
  [/(?<![\w.:@-])(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{8}(?![\w-])/, (x) => `This title has a vault id (${x}). Say which vault in words, for example "the CRM team vault".`],
  [/\bsha256:[0-9a-f]*|\b[0-9a-f]{16,}\b/i, (x) => `This title has a fingerprint (${x}). Say whose key it is in words.`],
  [/\bcl-\d+\.[a-z][a-z0-9.-]*[a-z0-9]/, (x) => `This title has an agent name (${x}). Say what it does instead, for example "the QA check".`],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[A-Za-z0-9]/, (x) => `This title has an address (${x}). Say who in words.`],
  [/\b(?:crm|git|gh):\S+/, (x) => `This title has a link (${x}). Say what it points to in words.`],
];
export function decisionTitleProblems(title) {
  const t = String(title ?? '').trim();
  if (!t) return ['Add a title: one short line in plain words saying what changes for a person.'];
  const e = [];
  if (t.length > DECISION_TITLE_MAX) e.push(`This title is ${t.length} characters; keep it under ${DECISION_TITLE_MAX}.`);
  for (const [re, say] of TITLE_IDS) { const m = re.exec(t); if (m) e.push(say(m[0])); }
  return e;
}
export function checkDecision(v, d) {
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
  // cl-1.crm.decisions, 1 Dec 2026 (proposal 1): optional fields, so every older record stays valid.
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
// An answer is { option, note?, by, at, source? }. source is only for an answer given outside the page: the decider's own
// words, verbatim, with the session (and event) they were given in, so anyone can check them there. No agent answers for
// the decider (cl-1.crm.decisions, 1 Dec 2026).
// A session link, as person.agent.session (cl-1.crm.ontologist, 1 Dec 2026), so the words can be checked where they were given.
const SESSION_LINK = /^https:\/\/claude\.ai\/code\/session_[A-Za-z0-9]+$/;
// Dinis's priority (cl-1.crm.pm, agreed by cl-1.conductor.crm, 1 Dec 2026 about 17:00 UTC; cl-1.crm.decisions' proposal
// 3: "a 'Dinis's priority' field rather than be bent quietly"): a decision the decider called a priority in his own words
// goes to the top of decisionQueue, without a false due date. priority: { by, words, at, ref }: who said it (the
// decider), the words quoted, when, and where (a session link or a crm:, git:, gh: or vault: ref). Never inferred.
export function priorityProblems(pr) {
  if (!pr || typeof pr !== 'object' || Array.isArray(pr)) return ['is not { by, words, at, ref }'];
  const e = [];
  for (const k of Object.keys(pr)) if (!['by', 'words', 'at', 'ref'].includes(k)) e.push(`field ${k} is not allowed`);
  if (!String(pr.by || '').trim()) e.push('needs by (the decider, in his own words)');
  if (!String(pr.words || '').trim() || String(pr.words).length > 500) e.push('needs the words quoted (up to 500 characters)');
  if (!ISO.test(pr.at || '')) e.push('at is not an ISO time');
  if (!(SESSION_LINK.test(pr.ref || '') || parseRef(pr.ref))) e.push('ref is not a session link or a crm:, git:, gh: or vault: ref');
  return e;
}
// What counts as a priority (cl-1.crm.decisions, 1 Dec 2026, on org-dec00045 and 00046): the words must say that this
// decision is urgent or comes first. A quote about the decision's subject, a bug report, or general urgency ("we really
// need to streamline this") is not a priority, and setting one from it is inference. No field can check meaning, so this
// is the writer's rule: when in doubt, leave it unset and ask the decider.
export function priorityFile(v, key, { by, words, at, ref, clear = false }) {
  const d = decisionFor(v, key);
  if (!d) throw new Error(`no decision for ${key}`);
  if (d.answer || d.closed) throw new Error(`${key} is no longer open`);
  let rec;
  if (clear) { const { priority: _, ...rest } = d; rec = rest; }
  else {
    const pr = { by: String(by || '').trim(), words: String(words || '').trim(), at: wIso(at) || at, ref: String(ref || '').trim() };
    const e = priorityProblems(pr); if (e.length) throw new Error(`priority ${e.join('; ')}`);
    const decider = d.decider ? v.people.find((p) => p.id === d.decider) : null;
    if (decider?.name && ![decider.name, decider.name.split(/\s+/)[0]].map((x) => x.toLowerCase()).includes(pr.by.toLowerCase())) throw new Error(`priority is set from the decider's own words: ${decider.name}, not ${pr.by}`);
    rec = { ...d, priority: pr };
  }
  return [{ path: decisionPath(v, key), record: rec, text: JSON.stringify(rec, null, 2) + '\n' }];
}
const answerSource = (source) => {
  if (source == null) return {};
  const words = String(source.words || '').trim(), session = String(source.session || '').trim();
  if (!words || !SESSION_LINK.test(session)) throw new Error("an answer's source needs the words and a session link (https://claude.ai/code/session_...)");
  return { source: { words, session, ...(source.event ? { event: String(source.event) } : {}) } };
};
const answerRecord = (d, { option, note, by, at, source }) =>
  ({ ...d, answer: { option, ...(String(note).trim() ? { note: String(note).trim().slice(0, 500) } : {}), by, at, ...answerSource(source) } });
export function answerFiles(v, org, { option, note = '', by, at, source }) {
  const d = decisionFor(v, org);
  if (!d) throw new Error(`no decision for ${org}`);
  if (d.closed) throw new Error(`${org} is closed (${d.closed.reason}); it cannot be answered`);
  if (d.task) return answerTaskFiles(v, d, { option, note, by, at, source });
  const opt = (d.options || []).find((o) => o.id === option);
  if (!opt) throw new Error(`unknown option ${option}`);
  if (!by) throw new Error('an answer needs who gave it');
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  const rec = answerRecord(d, { option, note, by, at, source });
  // The lead moves only to the stage the vault marks done (crm.stages/1 { id, name, done: true }); with none marked, the
  // answer is recorded and the lead stays where it is. A decision is not a deal won (cl-1.conductor.crm, 1 Dec 2026).
  const done = v.stages.find((s) => s.done === true)?.id;
  const lead = done && d.org != null && v.leads.some((l) => l.org === org) ? leadEditFile(v, org, { stage: done, owner: (v.leads.find((l) => l.org === org) || {}).owner || by, next_step: `Decided: ${opt.label}${opt.then ? ' (' + opt.then + ')' : ''}`.slice(0, 200), at }) : [];
  return [{ path: decisionPath(v, org), record: rec, text: JSON.stringify(rec, null, 2) + '\n' }, ...lead];
}
// Closing a decision without an answer (cl-1.crm.decisions, 1 Dec 2026): stale (nothing waits on it any more), merged
// (into another decision, named) or withdrawn (by its asker). Never an answer, so it never reads as the decider's word.
// Only the decision file changes; the board item is moved by whoever keeps the board.
export const DECISION_CLOSE_REASONS = ['stale', 'merged', 'withdrawn'];
// closed.into: a decision key in this vault, or a crm: ref to a decision in another vault (cl-1.crm.ontologist, 1 Dec 2026).
function intoOk(v, into, self) {
  if (!into || into === self) return false;
  const r = parseRef(into);
  if (r) return r.kind === 'crm' && r.type === 'decision' && (r.vault !== v.vault_id || (r.id !== self && !!decisionFor(v, r.id)));
  return !!decisionFor(v, into);
}
export function closeDecisionFiles(v, id, { reason, into, by, at, note = '' }) {
  const d = decisionFor(v, id);
  if (!d) throw new Error(`no decision for ${id}`);
  if (d.answer) throw new Error(`${id} is answered; an answer is never undone by closing`);
  if (d.closed) throw new Error(`${id} is already closed`);
  if (!DECISION_CLOSE_REASONS.includes(reason)) throw new Error(`a reason is one of ${DECISION_CLOSE_REASONS.join(', ')}`);
  if (reason === 'merged' && !intoOk(v, into, id)) throw new Error('merged needs the decision it was merged into');
  if (!by) throw new Error('closing needs who did it');
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  const rec = { ...d, closed: { reason, ...(reason === 'merged' ? { into } : {}), by, at, ...(String(note).trim() ? { note: String(note).trim().slice(0, 500) } : {}) } };
  return [{ path: decisionPath(v, decisionKey(d)), record: rec, text: JSON.stringify(rec, null, 2) + '\n' }];
}
// What the decider answers first (cl-1.crm.decisions, 1 Dec 2026, proposal 2), from the record's own fields only:
//   tier now:   due by the end of tomorrow (or past) with an if_you_wait, or two or more blocked (each counted once);
//   tier week:  due within 7 days, or one blocked;   tier later: nothing waits (stale after 7 days asked).
// Inside a tier: a hard deadline (due by the end of tomorrow, with an if_you_wait; among them the earliest first), then more blocked, then those with a
// recommendation (one press), then the earliest due, then the oldest asked. Above all of it: a decision the decider
// called a priority in his own words (priority). Open means neither answered nor closed;
// decisions about a company and about a task alike.
export const DECISION_TIERS = ['now', 'week', 'later'];
// What a decision holds up (cl-1.crm.pm via cl-1.crm.decisions, 1 Dec 2026): its own board item (the company or task it
// is about), every lead or task whose refs cite it (crm:<vault>/decision/<key>), and the people in its blocks, each once.
// decisionQueue's `blocked` counts items and people but not the decision's own item, which every decision has (counting
// it would lift every decision a tier); `own` is given for a count that wants it.
export function decisionBlocks(v, key) {
  const d = decisionFor(v, key);
  if (!d) return { own: null, items: [], people: [] };
  const own = d.task ? `task/${d.task}` : d.org != null ? `lead/${d.org}` : null;
  const cite = (r) => { const x = parseRef(r); return x?.kind === 'crm' && x.type === 'decision' && x.id === key && (!v.vault_id || x.vault === v.vault_id); };
  const items = [...new Set([...v.leads.filter((l) => (l.refs || []).some(cite)).map((l) => `lead/${l.org}`), ...(v.tasks || []).filter((t) => (t.refs || []).some(cite)).map((t) => `task/${t.id}`)])].filter((x) => x !== own).sort();
  return { own, items, people: [...new Set(d.blocks || [])].sort() };
}
// When a decision is due, in ms: a day (yyyy-mm-dd) means the end of that day, UTC; an ISO time means that moment, for a
// deadline with a known hour (cl-1.crm.decisions, 1 Dec 2026, patch D3: hand-overs that stop opening at 01:51 UTC must
// outrank decisions due at the end of the same day). null when there is no due or it is neither form.
export const decisionDueAt = (d) => (d?.due == null ? null : DAYISO.test(d.due) ? Date.parse(d.due + 'T23:59:59Z') : ISO.test(d.due) ? Date.parse(d.due) : null);
export function decisionQueue(v, now = Date.now()) {
  const DAYMS = 86400000, end = (day) => Date.parse(day + 'T23:59:59Z'), today = end(new Date(now).toISOString().slice(0, 10));
  const name = (d) => (d.task ? (v.tasks || []).find((t) => t.id === d.task)?.title : d.org != null ? (v.orgs || []).find((o) => o.id === d.org)?.name : d.title || d.question) || decisionKey(d);
  const rows = (v.decisions || []).filter((d) => d && decisionKey(d) && d.answer == null && d.closed == null).map((d) => {
    const due = decisionDueAt(d), db = decisionBlocks(v, decisionKey(d)), blocked = db.items.length + db.people.length, waits = !!String(d.if_you_wait || '').trim();
    const tier = (due != null && due <= today + DAYMS && waits) || blocked >= 2 ? 'now' : (due != null && due <= today + 7 * DAYMS) || blocked === 1 ? 'week' : 'later';
    const asked = Date.parse(d.asked_at || '') || null;
    const challenges = openChallenges(v, 'decision', decisionKey(d)).length;
    return { id: decisionKey(d), about: d.task ? 'task' : 'company', name: name(d), d, tier, blocked, priority: !!d.priority, challenges, challenge_label: challengeLabel(challenges),
      hard: due != null && waits && due <= today + DAYMS, overdue: due != null && due < now,
      stale: tier === 'later' && asked != null && now - asked > 7 * DAYMS, due, asked };
  });
  const by = (f) => (a, b) => f(a) - f(b), last = (x) => (x == null ? Infinity : x);
  const order = [by((r) => (r.priority ? 0 : 1)), by((r) => DECISION_TIERS.indexOf(r.tier)), by((r) => (r.hard ? 0 : 1)), by((r) => (r.hard ? r.due : 0)), by((r) => -r.blocked),
    by((r) => (r.d.recommendation ? 0 : 1)), by((r) => last(r.due)), by((r) => last(r.asked))];
  return rows.sort((a, b) => { for (const f of order) { const x = f(a, b); if (x) return x; } return a.id.localeCompare(b.id); })
    .map(({ due, asked, ...r }) => r);
}
// The decision's graph: the decision in the middle, the people it blocks and its owner around it.
export function decisionGraph(v, org) {
  const d = decisionFor(v, org); if (!d) return null;
  if (d.task) {
    const t = (v.tasks || []).find((x) => x.id === d.task) || {};
    const person = (id) => { const p = v.people.find((x) => x.id === id); return p ? { id, name: p.name, type: p.type || 'contact' } : { id, name: id, type: 'unknown' }; };
    return { center: { id: d.task, name: t.title || d.task, answered: !!d.answer }, owner: t.owner || null, blocks: (d.blocks || []).map(person) };
  }
  const lead = v.leads.find((l) => l.org === org) || {};
  const person = (id) => { const p = v.people.find((x) => x.id === id); return p ? { id, name: p.name, type: p.type || 'contact' } : { id, name: id, type: 'unknown' }; };
  return { center: { id: org, name: (v.orgs.find((o) => o.id === org) || {}).name || org, answered: !!d.answer },
    owner: lead.owner || null, blocks: (d.blocks || []).map(person) };
}

// Tasks (cl-1.crm.ontologist, 1 Dec 2026, for cl-1.conductor.crm's org-task0015). The team's work items were held as a
// company (crm.org/1, id org-taskNNNN) plus a lead row on task stages: a task is neither, so it shows on the company
// list, counts as a company in the dashboard, and a decision on it marks a deal won. crm/tasks/<id>.json, crm.task/1:
//   { schema, id, title, stage, owner (display name), about? (company id), waiting_on? (display name, with stage
//     'waiting'), next_step?, next_step_due? (yyyy-mm-dd), created_at?, updated_at, was? (the old company id) }
export const TASK_STAGES = [
  { id: 'asked', name: 'Asked' }, { id: 'accepted', name: 'Accepted' }, { id: 'working', name: 'Working' },
  { id: 'waiting', name: 'Waiting' }, { id: 'done', name: 'Done' }, { id: 'parked', name: 'Parked' },
];
const TASK_DONE = new Set(['done', 'parked']);
// How a task in "Next for you" finishes (cl-1.crm.design via cl-1.conductor.crm, 1 Dec 2026): every item there needs a
// finish condition the browser can check, or a "Mark done" button that writes the task's stage. done_when on crm.task/1:
//   { kind: 'clicked', target: <a button id> } | { kind: 'visited', target: <a route, #/...> } | { kind: 'vault_created' }
//   | { kind: 'mark_done' } (the page shows "Mark done", which moves the task to its done stage).
// nextForYou(v, person) lists a person's open tasks for that pane; a task with no done_when is left out and named in
// `refused`, so the pane never shows an item that cannot finish.
export const DONE_WHEN_KINDS = ['clicked', 'visited', 'vault_created', 'mark_done'];
export function doneWhenProblems(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return ['is not an object'];
  const e = [];
  for (const k of Object.keys(d)) if (!['kind', 'target'].includes(k)) e.push(`field ${k} is not allowed`);
  if (!DONE_WHEN_KINDS.includes(d.kind)) e.push(`kind is not one of ${DONE_WHEN_KINDS.join(', ')}`);
  else if (d.kind === 'clicked' && !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(d.target || '')) e.push('target is not a button id');
  else if (d.kind === 'visited' && !/^#\/[A-Za-z0-9/_.-]{0,120}$/.test(d.target || '')) e.push('target is not a route (#/...)');
  else if (['vault_created', 'mark_done'].includes(d.kind) && d.target != null) e.push(`${d.kind} takes no target`);
  return e;
}
export function nextForYou(v, person) {
  const open = (v.tasks || []).filter((t) => t && !TASK_DONE.has(t.stage) && (t.owner_id === person || (Array.isArray(t.tagged) && t.tagged.includes(person))));
  const ok = (t) => t.done_when != null && !doneWhenProblems(t.done_when).length;
  return { items: open.filter(ok).map((t) => ({ id: t.id, title: t.title, done_when: t.done_when, next_step: t.next_step || null, due: t.next_step_due || null })),
    refused: open.filter((t) => !ok(t)).map((t) => ({ id: t.id, why: t.done_when == null ? 'no done_when (a finish the browser can check, or mark_done)' : doneWhenProblems(t.done_when).join('; ') })) };
}

// Self-serve join (org-task0063; cl-1.crm.onboarding's spec, AgentiCCells__Cell__Email work/crm.onboarding 02d9cda,
// crm/notes/2026-12-01-self-serve-join-spec.md; for cl-1.crm.vault-app). After Log in, the invitee's browser sends one
// entry, signed by its own signing key and sealed to cl-1.crm.onboarding's published key, appended to the onboarding lane:
//   { kind: 'crm.join/1', at, by (who invited, from the invite link), name (typed at Log in), bundle: { encrypt, sign
//     (SPKI PEM), label, fingerprint, signing_fingerprint, v? }, site_version }
// Nothing else. The name travels sealed to cl-1.crm.onboarding only and is never written to a repository or vault.
// The person then sends the code (joinCode: the signing fingerprint as four groups of four, upper case) to Dinis, who
// forwards it; onboarding finds the entry whose fingerprint matches (joinMatches) and checks the signature and that the
// bundle's keys hash to its fingerprints (async, in the page or the agent's tool, not in this pure model).
const JOIN_FIELDS = ['kind', 'at', 'by', 'name', 'bundle', 'site_version'], BUNDLE_FIELDS = ['v', 'encrypt', 'sign', 'label', 'fingerprint', 'signing_fingerprint'];
const PEM_PUBLIC = /^-{5}BEGIN PUBLIC KEY-{5}\s+[A-Za-z0-9+/=\s]+-{5}END PUBLIC KEY-{5}\s*$/;
const PLAIN_TEXT = (t, max) => typeof t === 'string' && t.trim().length > 0 && t.length <= max && !/[\u0000-\u001f\u007f<>]/.test(t);
export function checkJoin(x) {
  const e = [], at = `join ${x?.at ?? '?'}:`;
  if (!x || x.kind !== 'crm.join/1') return [`${at} kind is not crm.join/1`];
  for (const k of Object.keys(x)) if (!JOIN_FIELDS.includes(k)) e.push(`${at} field ${k} is not allowed`);
  if (!ISO.test(x.at || '')) e.push(`${at} at is not an ISO time`);
  if (!PLAIN_TEXT(x.by, 40)) e.push(`${at} by is not plain text of 1 to 40`);
  if (!PLAIN_TEXT(x.name, 80)) e.push(`${at} name is not plain text of 1 to 80`);
  if (typeof x.site_version !== 'string' || !/^[A-Za-z0-9._-]{1,32}$/.test(x.site_version)) e.push(`${at} site_version is not a version`);
  const b = x.bundle;
  if (!b || typeof b !== 'object' || Array.isArray(b)) e.push(`${at} bundle is not an object`);
  else {
    for (const k of Object.keys(b)) if (!BUNDLE_FIELDS.includes(k)) e.push(`${at} bundle field ${k} is not allowed`);
    for (const k of ['encrypt', 'sign']) if (!PEM_PUBLIC.test(b[k] || '')) e.push(`${at} bundle.${k} is not a public key (SPKI PEM)`);
    for (const k of ['fingerprint', 'signing_fingerprint']) if (!/^sha256:[0-9a-f]{16}$/.test(b[k] || '')) e.push(`${at} bundle.${k} is not a fingerprint`);
    if (b.label != null && !(typeof b.label === 'string' && b.label.length <= 80 && !/[\u0000-\u001f\u007f]/.test(b.label))) e.push(`${at} bundle.label is not printable text of up to 80`);
    if (b.v != null && b.v !== 1) e.push(`${at} bundle.v is not 1`);
    if (/PRIVATE/.test(JSON.stringify(b))) e.push(`${at} bundle holds a private part: refused`);
  }
  return e;
}
// The code the person sends to Dinis: 16 hex of the signing fingerprint, upper case, four groups of four (64 bits).
export const joinCode = (fp) => /^sha256:[0-9a-f]{16}$/.test(fp || '') ? fp.slice(7).toUpperCase().match(/.{4}/g).join(' ') : null;
// Does a code someone forwarded match this entry? Spaces, case and dashes do not matter.
export const joinMatches = (x, code) => !!x?.bundle?.signing_fingerprint && String(code || '').replace(/[\s-]/g, '').toLowerCase() === x.bundle.signing_fingerprint.slice(7);

// "For you" (since 24 Nov 2026): what waits for one browser, sealed to its key, at site/app/for/<fp as sha256-hex>/index.json,
// crm.for-you/1 { schema, about, items: [{ id, sealed_at, needed_by?, sealed, kind? }] }, and the list of browsers that
// have any, for/index.json, crm.for-you.index/1 { schema, about, fingerprints: ['sha256-<16 hex>'] }. An item's kind is
// 'decision' (a decision request; the default when absent) or 'handover' (a sealed vault key from the self-serve join,
// org-task0063), so the page knows what waits without opening it. Only fingerprints and sealed codes: nothing readable,
// except a hand-over's optional name: the vault's display name for the pickup screen (state R), display only
// (cl-1.crm.onboarding, agreed by cl-1.crm.vault-app, 1 Dec 2026). The file is public beside the browser's fingerprint,
// so the name is a generic team label ("CRM team"), never a customer's, prospect's or person's name; leave it out when in
// doubt. Plain text, 1 to 60 characters, no address, link or markup.
export const FOR_YOU_KINDS = ['decision', 'handover'];
export const FOR_YOU_NAME = /^(?!.*(?:@|:\/\/|[<>]))[^\u0000-\u001f\u007f]{1,60}$/;
export function checkForYou(list) {
  const e = [];
  if (!list || list.schema !== 'crm.for-you/1') return ['for-you: schema is not crm.for-you/1'];
  for (const k of Object.keys(list)) if (!['schema', 'about', 'items'].includes(k)) e.push(`for-you: field ${k} is not allowed`);
  if (!Array.isArray(list.items)) return [...e, 'for-you: items is not a list'];
  const ids = new Set();
  list.items.forEach((it, n) => {
    const at = `for-you item ${it?.id ?? n}:`;
    for (const k of Object.keys(it || {})) if (!['id', 'sealed_at', 'needed_by', 'sealed', 'kind', 'name'].includes(k)) e.push(`${at} field ${k} is not allowed`);
    if (!/^[A-Za-z0-9._-]{1,120}$/.test(it?.id || '')) e.push(`${at} id is not an id`); else if (ids.has(it.id)) e.push(`${at} listed twice`); else ids.add(it.id);
    if (!ISO.test(it?.sealed_at || '')) e.push(`${at} sealed_at is not an ISO time`);
    if (it?.needed_by != null && !DAYISH.test(it.needed_by)) e.push(`${at} needed_by is not a day or an ISO time`);
    if (typeof it?.sealed !== 'string' || !it.sealed) e.push(`${at} no sealed code`);
    if (it?.kind != null && !FOR_YOU_KINDS.includes(it.kind)) e.push(`${at} kind is not ${FOR_YOU_KINDS.join(' or ')}`);
    if (it?.name != null) {
      if (it.kind !== 'handover') e.push(`${at} name is only for a hand-over`);
      else if (typeof it.name !== 'string' || !FOR_YOU_NAME.test(it.name) || it.name.trim() !== it.name) e.push(`${at} name is not plain text of 1 to 60 characters (no address, link or markup)`);
    }
  });
  return e;
}

// A linked vault (Vault of Vaults, cl-1.crm.vault-app, 1 Dec 2026): subvaults/<name>.link.json says another vault is linked
// here read-only, e.g. the CRM's screens in their own vault. The format is SG/Vault's own sub-vault link, read by the vault
// UI and the SG/App host (SGraph-AI__App__Send dev, library/guides/vault-html/SUB-VAULTS-AND-LINKS.md, section 1), named
// crm.vault-link/1 here:
//   { vault_id (the child's public id), ref_id (unique; by convention lk-<12 hex>, matching sgit's .vault/owner/ro-links.json
//     record), label?, description?, public_id? (a published Public-Preview id), pin?: { mode: 'latest' } | { mode: 'commit',
//     commit: <commit id> } }
// It never holds a key: the read key is kept by sgit under .vault/owner/, outside the records. Any other field, or anything
// key-shaped in its text, is refused. The length limits are the CRM's own; SG/Vault sets none. A commit pin is how a UI
// release can be reviewed before a data vault takes it (vault-app). External-resource links (type, url) are not used here.
export const VAULT_LINK_PIN_MODES = ['latest', 'commit'];
export function checkVaultLink(x) {
  const e = [], at = `vault link ${x?.ref_id ?? '?'}:`;
  if (!x || typeof x !== 'object' || Array.isArray(x)) return [`${at} not an object`];
  for (const k of Object.keys(x)) if (!['vault_id', 'ref_id', 'label', 'pin', 'description', 'public_id'].includes(k)) e.push(`${at} field ${k} is not allowed (a link holds no key)`);
  if (!/^[a-z0-9]{4,32}$/.test(x.vault_id || '')) e.push(`${at} vault_id is not a vault id`);
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(x.ref_id || '')) e.push(`${at} ref_id is not an id (by convention lk-<12 hex>)`);
  if (x.label != null && (typeof x.label !== 'string' || !x.label.trim() || x.label.length > 80)) e.push(`${at} label is not text of 1 to 80`);
  if (x.description != null && (typeof x.description !== 'string' || x.description.length > 400)) e.push(`${at} description is not text of up to 400`);
  if (x.public_id != null && !/^[A-Za-z0-9_-]{1,64}$/.test(x.public_id)) e.push(`${at} public_id is not an id`);
  if (x.pin != null) {
    const p = x.pin, ok = p && typeof p === 'object' && (p.mode === 'latest' ? Object.keys(p).length === 1 : p.mode === 'commit' && Object.keys(p).length === 2 && /^[0-9a-f]{7,64}$/.test(p.commit || ''));
    if (!ok) e.push(`${at} pin is not { mode: latest } or { mode: commit, commit: <commit id> }`);
  }
  if (/sgit_|PRIVATE|[A-Za-z0-9_-]{32,}/.test(`${x.label ?? ''} ${x.description ?? ''}`)) e.push(`${at} its text holds something key-shaped: refused`);
  return e;
}

// A recipient: a public key on the site to seal hand-overs to (site/data/recipients/<agent>.json; cl-1.conductor.crm, 1
// Dec 2026). A recipient only, never a commit signer: the Signers gate reads site/keys/. Public keys as SPKI PEM; the
// drift check recomputes both fingerprints (sha256 of the SPKI DER, first 16 hex) and refuses any private part.
// v (optional, 1): the pki.sgit.ai bundle version, so the same file passes pki checkBundle (cl-1.crm.onboarding, 1 Dec 2026).
const RECIPIENT_FIELDS = ['schema', 'v', 'note', 'agent', 'label', 'purpose', 'created', 'approved_by', 'encrypt', 'fingerprint', 'sign', 'signing_fingerprint', 'source'];
export function checkRecipient(r) {
  const e = [], at = `recipient ${r?.agent ?? '?'}:`;
  if (!r || r.schema !== 'crm.recipient/1') return [`${at} schema is not crm.recipient/1`];
  for (const k of Object.keys(r)) if (!RECIPIENT_FIELDS.includes(k)) e.push(`${at} field ${k} is not known`);
  if (r.v != null && r.v !== 1) e.push(`${at} v is not 1`);
  if (!/^[a-z0-9][a-z0-9.-]*@[A-Za-z0-9.-]+$/.test(r.agent || '')) e.push(`${at} agent is not an agent name`);
  if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(r.label || '')) e.push(`${at} label is not a key label`);
  for (const f of ['purpose', 'approved_by', 'source']) if (!String(r[f] || '').trim()) e.push(`${at} no ${f}`);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/.test(r.created || '')) e.push(`${at} created is not an ISO time`);
  for (const [k, f] of [['encrypt', 'fingerprint'], ['sign', 'signing_fingerprint']]) {
    if (!/^sha256:[0-9a-f]{16}$/.test(r[f] || '')) e.push(`${at} ${f} is not a fingerprint`);
    if (!/^-{5}BEGIN PUBLIC KEY-{5}\s+[A-Za-z0-9+/=\s]+-{5}END PUBLIC KEY-{5}\s*$/.test(r[k] || '')) e.push(`${at} ${k} is not a public key (SPKI PEM)`);
  }
  if (/PRIVATE/.test(JSON.stringify(r))) e.push(`${at} holds a private part: refused`);
  return e;
}
export const pemDer = (pem) => String(pem || '').replace(/-{5}[^-]+-{5}/g, '').replace(/\s+/g, '');

// A team member's public profile (crm.team-member/1, org-task0090; cl-1.crm.design's spec, agreed with cl-1.crm.ontologist,
// 2 Dec 2026, 13:17 UTC): site/data/team/<id>.json, public and static, one per person or agent on the team page. id is the
// agent's name before the @ (for example cl-1.crm.ontologist), or a short slug for a person.
//   { schema, id, kind: 'person' | 'agent', name, role, line?, photo?: { file, credit }, web_summit?, experience?: [{ at, what,
//     ref }], how?, contact?: [{ label, value, consent? }], quote?, key_ref, consent?, sources: [ref, ...] }
// It is not a second directory: key_ref points at the key's record in the pki.sgit.ai register (pki.sgit.ai:sha256:<16 hex>)
// or a published key file (site/keys/<name>.json, optionally after owner/repo:), and never copies a key. Everything is
// public, so: a person is listed only on their own yes (consent { by, at }), and each of a person's contacts carries the
// same; a photo carries its credit; every profile cites at least one source; each experience entry has a ref (a commit, a
// walk or a record). No session links anywhere (the agents' llm view asked). Text is plain: no markup, no links in names.
export const TEAM_KINDS = ['person', 'agent'];
// picture (agents only; cl-1.crm.admin-dev (6), 2 Dec 2026, 14:35 UTC): the agent's own infographic, { file, alt, text }.
// file is an .svg beside the profile (under site/data/team/, no '..'); alt one plain line; text the picture in words, shown
// under it, so nothing is only in the picture. The page shows it with <img>, so no script in it runs; the drift check also
// opens the file and refuses script, event handlers and javascript: links all the same.
const TEAM_FIELDS = ['schema', 'id', 'kind', 'name', 'role', 'line', 'photo', 'picture', 'web_summit', 'experience', 'how', 'contact', 'quote', 'key_ref', 'consent', 'sources'];
const TEAM_PLAIN = /^(?!.*(?:@|:\/\/|[<>]))[^\u0000-\u001f\u007f]+$/;
const TEAM_TEXT = /^(?!.*[<>])[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+$/;
// key_ref also points at keys already on record in crm/team/keys/ (Site__Tool__CRM) or team/keys/ (the Email Cell): a
// pointer, so no key has to be copied into site/keys/ (that would be a key publication, Dinis's call; cl-1.crm.design).
const TEAM_KEY_REF = /^(?:pki\.sgit\.ai:sha256:[0-9a-f]{16}|(?:[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+:)?(?:site\/keys|crm\/team\/keys|team\/keys)\/[a-z0-9][a-z0-9.-]*\.json)$/;
const TEAM_PICTURE_FILE = /^(?!\/)(?!.*\.\.)[A-Za-z0-9_][A-Za-z0-9_./-]*\.svg$/;
const TEAM_DAY = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?Z)?$/;
// An SVG for the team page holds no script: no <script>, no on...= handler, no javascript: link, no foreignObject.
export const unsafeSvg = (text) => /<script\b|\son[a-z]+\s*=|javascript:|<foreignObject\b/i.test(String(text || ''));
const TEAM_SESSION_LINK = /claude\.ai\/code\/session|session_[0-9A-Za-z]{12,}/;
export function checkTeamMember(t) {
  const e = [], at = `team member ${t?.id ?? '?'}:`;
  if (!t || t.schema !== 'crm.team-member/1') return [`${at} schema is not crm.team-member/1`];
  for (const k of Object.keys(t)) if (!TEAM_FIELDS.includes(k)) e.push(`${at} field ${k} is not known`);
  if (!/^[a-z0-9][a-z0-9.-]{0,63}$/.test(t.id || '')) e.push(`${at} id is not a short name (lower case, digits, dots, dashes)`);
  if (!TEAM_KINDS.includes(t.kind)) e.push(`${at} kind is not person or agent`);
  const text = (f, max, re, need) => {
    const x = t[f];
    if (x == null) { if (need) e.push(`${at} no ${f}`); return; }
    if (typeof x !== 'string' || !x.trim() || x.trim() !== x || x.length > max || !re.test(x)) e.push(`${at} ${f} is not plain text of 1 to ${max} characters`);
  };
  text('name', 80, TEAM_PLAIN, true); text('role', 120, TEAM_PLAIN, true); text('line', 200, TEAM_TEXT, false);
  text('web_summit', 300, TEAM_TEXT, false); text('how', 600, TEAM_TEXT, false); text('quote', 300, TEAM_TEXT, false);
  const consentOk = (c) => c && typeof c === 'object' && !Array.isArray(c) && Object.keys(c).every((k) => ['by', 'at'].includes(k))
    && typeof c.by === 'string' && c.by.trim() && TEAM_PLAIN.test(c.by) && TEAM_DAY.test(c.at || '');
  if (t.consent != null && !consentOk(t.consent)) e.push(`${at} consent is not { by, at }`);
  if (t.kind === 'person' && t.consent == null) e.push(`${at} no consent: a person is listed only on their own yes`);
  if (t.photo != null) {
    const p = t.photo;
    if (!p || typeof p !== 'object' || Object.keys(p).some((k) => !['file', 'credit'].includes(k))) e.push(`${at} photo is not { file, credit }`);
    else {
      if (!/^(?!.*\.\.)[A-Za-z0-9_][A-Za-z0-9_./-]*\.(?:png|jpe?g|webp)$/.test(p.file || '')) e.push(`${at} photo.file is not an image path`);
      if (typeof p.credit !== 'string' || !p.credit.trim()) e.push(`${at} photo needs its credit`);
    }
  }
  if (t.picture != null) {
    const p = t.picture;
    if (t.kind !== 'agent') e.push(`${at} picture is for an agent's profile only`);
    if (!p || typeof p !== 'object' || Array.isArray(p) || Object.keys(p).some((k) => !['file', 'alt', 'text'].includes(k))) e.push(`${at} picture is not { file, alt, text }`);
    else {
      if (!TEAM_PICTURE_FILE.test(p.file || '')) e.push(`${at} picture.file is not an .svg path under site/data/team/`);
      if (typeof p.alt !== 'string' || !p.alt.trim() || p.alt.length > 200 || !TEAM_PLAIN.test(p.alt)) e.push(`${at} picture.alt is not one plain line of 1 to 200 characters`);
      if (typeof p.text !== 'string' || !p.text.trim() || p.text.length > 2000 || !TEAM_TEXT.test(p.text)) e.push(`${at} picture.text is not the picture in words (1 to 2000 characters, no markup)`);
    }
  }
  if (t.experience != null) {
    if (!Array.isArray(t.experience)) e.push(`${at} experience is not a list`);
    else t.experience.forEach((x, n) => {
      const w = `${at} experience ${n + 1}:`;
      if (!x || typeof x !== 'object' || Object.keys(x).some((k) => !['at', 'what', 'ref'].includes(k))) { e.push(`${w} is not { at, what, ref }`); return; }
      if (!TEAM_DAY.test(x.at || '')) e.push(`${w} at is not a day or an ISO time`);
      if (typeof x.what !== 'string' || !x.what.trim() || x.what.length > 300 || !TEAM_TEXT.test(x.what)) e.push(`${w} what is not plain text of 1 to 300 characters`);
      if (typeof x.ref !== 'string' || !x.ref.trim() || x.ref.length > 300) e.push(`${w} no ref (a commit, a walk or a record)`);
    });
  }
  if (t.contact != null) {
    if (!Array.isArray(t.contact)) e.push(`${at} contact is not a list`);
    else t.contact.forEach((c, n) => {
      const w = `${at} contact ${n + 1}:`;
      if (!c || typeof c !== 'object' || Object.keys(c).some((k) => !['label', 'value', 'consent'].includes(k))) { e.push(`${w} is not { label, value, consent? }`); return; }
      if (typeof c.label !== 'string' || !c.label.trim() || c.label.length > 40) e.push(`${w} label is not text of 1 to 40`);
      if (typeof c.value !== 'string' || !c.value.trim() || c.value.length > 200) e.push(`${w} value is not text of 1 to 200`);
      if (c.consent != null && !consentOk(c.consent)) e.push(`${w} consent is not { by, at }`);
      if (t.kind === 'person' && c.consent == null) e.push(`${w} a person's contact needs their consent { by, at }`);
    });
  }
  if (!TEAM_KEY_REF.test(t.key_ref || '')) e.push(`${at} key_ref is not pki.sgit.ai:sha256:<16 hex> or a site/keys/, crm/team/keys/ or team/keys/<name>.json path`);
  if (!Array.isArray(t.sources) || !t.sources.length) e.push(`${at} sources is not a list of at least one`);
  else t.sources.forEach((s, n) => { if (typeof s !== 'string' || !s.trim() || s.length > 300) e.push(`${at} source ${n + 1} is not text of 1 to 300`); });
  const all = JSON.stringify(t);
  if (TEAM_SESSION_LINK.test(all)) e.push(`${at} holds a session link: refused (public file)`);
  if (/PRIVATE|BEGIN PUBLIC KEY/.test(all)) e.push(`${at} holds a key: refused (point at it with key_ref)`);
  return e;
}

export function checkTask(v, t) {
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
// org-task0025 (1 Dec 2026): initiative?, owner_id? (the person who claimed it), scheduled_for? (shown as Booked), tagged?
// (person ids, agents included) and history (a line per new stage or owner: { stage, owner, at, by }). Fields not
// passed keep their old values.
export function taskFile(v, { id, title, stage = 'asked', owner, about = null, waiting_on = '', next_step = '', next_step_due = '', at, was = '', by = '', by_id = '', initiative, owner_id, scheduled_for, tagged, refs, done_when }) {
  at = ISO.test(at || '') ? isoSeconds(at) : at;
  const old = (v.tasks || []).find((t) => t.id === id) || null;
  const keep = (x, k) => (x === undefined ? old?.[k] : x || undefined);
  const ini = keep(initiative, 'initiative'), oid = keep(owner_id, 'owner_id'), when = keep(scheduled_for, 'scheduled_for'), tg = tagged === undefined ? old?.tagged : tagged, rf = refs === undefined ? old?.refs : refs;
  // done_when (nextForYou's finish): kept from the old record unless given; null clears it (cl-1.crm.pm, 1 Dec 2026: a move
  // through taskFile dropped it, so a task could not keep its finish).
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
// The task board: open tasks first, in stage order, overdue first within a stage.
export function taskBoard(v, now) {
  const order = new Map(TASK_STAGES.map((s, i) => [s.id, i]));
  return (v.tasks || []).map((t) => ({ ...t, open: !TASK_DONE.has(t.stage), overdue: !!(t.next_step_due && !TASK_DONE.has(t.stage) && dueEnd(t.next_step_due) < now) }))
    .sort((a, b) => (b.open - a.open) || (order.get(a.stage) - order.get(b.stage)) || (b.overdue - a.overdue) || String(a.next_step_due || '9').localeCompare(String(b.next_step_due || '9')) || a.id.localeCompare(b.id));
}
function answerTaskFiles(v, d, { option, note, by, at, source }) {
  const opt = (d.options || []).find((o) => o.id === option);
  if (!opt) throw new Error(`unknown option ${option}`);
  if (!by) throw new Error('an answer needs who gave it');
  if (!ISO.test(at || '')) throw new Error('needs the time, as an ISO time');
  const t = (v.tasks || []).find((x) => x.id === d.task);
  if (!t) throw new Error(`no such task ${d.task}`);
  at = isoSeconds(at);
  const rec = answerRecord(d, { option, note, by, at, source });
  const task = taskFile(v, { ...t, by, stage: 'done', next_step: `Decided: ${opt.label}${opt.then ? ' (' + opt.then + ')' : ''}`.slice(0, 200), next_step_due: '', at });
  return [{ path: decisionPath(v, d.task), record: rec, text: JSON.stringify(rec, null, 2) + '\n' }, ...task];
}
// Moving one board item held as a company plus a lead into a task. A stage named "Waiting on X" becomes 'waiting' with
// waiting_on X; other stage names map by name. Returns { files, remove }: the task (and its decision, now about the
// task) to write, and the company and lead paths to delete, in one commit. The person running it checks the list first.
// What a board item says as a task: its title without "Task:", its task stage and who it waits on. One rule for
// taskFromBoardItem and boardMigration (cl-1.crm.admin-dev found them apart, 1 Dec 2026): a stage named "Waiting on X"
// is waiting on X; else the lead's stage id by BOARD_STAGE_MAP (talking is working); else a task stage of that name.
function boardTaskFields(v, o, l) {
  const name = (v.stages.find((s) => s.id === l.stage)?.name || '').trim(), wait = /^waiting on\s+(.+)$/i.exec(name);
  const stage = wait ? 'waiting' : BOARD_STAGE_MAP[l.stage] || TASK_STAGES.find((s) => s.name.toLowerCase() === name.toLowerCase())?.id || null;
  return { title: String(o.name || '').replace(/^task:\s*/i, '').trim() || o.id, stage, waiting_on: wait ? wait[1].trim() : stage === 'waiting' ? 'Dinis' : '' };
}
// The id is kept by default (org-task0001 stays org-task0001), as boardMigration keeps it (cl-1.conductor.crm, 1 Dec 2026):
// board ids are quoted across repositories. The task goes where the vault's layout says (taskPath): crm/tasks/, or board/tasks/.
export function taskFromBoardItem(v, orgId, { at, id = orgId } = {}) {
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

// Board items, one file each (Dinis Cruz, 1 Dec 2026, about 15:50 and 15:55 UTC: "a big folder ... should be refactored
// into a smaller number of folders" and "if a folder is only going to have one file, then it will be better to put that in
// shared parent folder"; the board-items note, agreed by cl-1.conductor.crm). The migration, as a pure dry run: it writes
// nothing, and says what it would write, remove and change, item by item. Applied in one sgit commit by the holder of the
// vault's write token, once Dinis says yes.
//   - org-task*: orgs/<id> and crm/leads/<id> become board/tasks/<id>.json (crm.task/1). Ids are kept.
//   - org-dec*: orgs/<id>, crm/leads/<id> and crm/decisions/<id> become board/decisions/<id>.json (crm.decision/1, key id);
//     the lead gives decider and due where missing, and parked_at when it is parked.
//   - a decision about a task (org: an org-task id) becomes { task } beside it.
//   - real companies and people in a one-file folder become flat files.
//   - comments on a moved item, and crm: refs to one, follow it; the manifest gets layout board/1.
export const BOARD_STAGE_MAP = { new: 'asked', contacted: 'accepted', talking: 'working', proposal: 'waiting', won: 'done', parked: 'parked' };
export function boardMigration(files, { at } = {}) {
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  const v = readVault(files), out = {}, remove = new Set(), lines = [], problems = [];
  const leadOf = (id) => v.leads.find((l) => l.org === id) || null, orgPathOf = (id) => v.org_paths?.get(id) || orgPath(v, id);
  const isTask = (id) => /^org-task/.test(id), isDec = (id) => /^org-dec/.test(id);
  const taskIds = new Set(v.orgs.filter((o) => isTask(o.id)).map((o) => o.id)), decIds = new Set(v.orgs.filter((o) => isDec(o.id)).map((o) => o.id));
  const fixRef = (r) => { const x = parseRef(r); if (!x || x.kind !== 'crm' || !['lead', 'org'].includes(x.type)) return r;
    return taskIds.has(x.id) ? formatRef({ ...x, type: 'task' }) : decIds.has(x.id) ? formatRef({ ...x, type: 'decision' }) : r; };
  const fixRefs = (rec) => (Array.isArray(rec.refs) ? { ...rec, refs: rec.refs.map(fixRef) } : rec);
  const put = (path, rec) => { out[path] = JSON.stringify(rec, null, 2) + '\n'; };
  const strip = (name, word) => String(name || '').replace(new RegExp(`^${word}:\\s*`, 'i'), '').trim();
  for (const o of v.orgs.filter((x) => taskIds.has(x.id)).sort((a, b) => a.id.localeCompare(b.id))) {
    const l = leadOf(o.id) || {}, f = boardTaskFields(v, o, l), stage = f.stage || 'asked';
    if (!f.stage) problems.push(`${o.id}: lead stage ${l.stage ?? 'missing'} has no task stage; written as asked`);
    const t = fixRefs({ schema: 'crm.task/1', id: o.id, title: f.title, stage, owner: l.owner || o.added_by || 'unknown',
      ...(l.owner_id ? { owner_id: l.owner_id } : {}), ...(f.waiting_on ? { waiting_on: f.waiting_on } : {}),
      ...(l.next_step ? { next_step: l.next_step } : {}), ...(l.next_step_due ? { next_step_due: l.next_step_due } : {}),
      ...(Array.isArray(l.initiatives) && l.initiatives.length === 1 ? { initiative: l.initiatives[0] } : {}),
      ...(l.refs?.length ? { refs: l.refs } : {}), created_at: o.added_at || at, updated_at: l.updated_at || o.added_at || at });
    if (Array.isArray(l.initiatives) && l.initiatives.length > 1) problems.push(`${o.id}: serves ${l.initiatives.length} initiatives; a task holds one, so the first is kept`);
    put(`board/tasks/${o.id}.json`, t);
    const from = [orgPathOf(o.id), ...(l.org ? [`crm/leads/${o.id}.json`] : [])];
    from.forEach((x) => remove.add(x));
    const d = decisionFor(v, o.id);
    if (d) { const { org: _, ...rest } = d, nd = fixRefs({ ...rest, task: o.id }); put(`board/decisions/${o.id}.json`, nd); remove.add(v.board_paths.decisions.get(o.id)); from.push(v.board_paths.decisions.get(o.id)); }
    lines.push(`task ${o.id}: ${from.join(' + ')} -> board/tasks/${o.id}.json${d ? ` (and its decision -> board/decisions/${o.id}.json)` : ''}; stage ${l.stage ?? '-'} -> ${stage}`);
  }
  for (const o of v.orgs.filter((x) => decIds.has(x.id)).sort((a, b) => a.id.localeCompare(b.id))) {
    const l = leadOf(o.id) || {}, d = decisionFor(v, o.id);
    if (!d) { problems.push(`${o.id}: a decision item with no decision record; left where it is`); lines.push(`decision ${o.id}: left (no decision record)`); continue; }
    const { org: _, ...rest } = d, open = !d.answer && !d.closed;
    const nd = fixRefs({ ...rest, id: o.id, ...(d.title ? {} : { title: strip(o.name, 'Decision') }),
      ...(d.decider == null && l.owner_id ? { decider: l.owner_id } : {}), ...(d.due == null && l.next_step_due ? { due: l.next_step_due } : {}),
      ...(open && l.stage === 'parked' ? { parked_at: wIso(l.updated_at) || at } : {}) });
    if (l.stage === 'won' && open) problems.push(`${o.id}: its board item is done but the decision has no answer and is not closed; moved as open`);
    put(`board/decisions/${o.id}.json`, nd);
    const from = [orgPathOf(o.id), ...(l.org ? [`crm/leads/${o.id}.json`] : []), v.board_paths.decisions.get(o.id)];
    from.forEach((x) => remove.add(x));
    lines.push(`decision ${o.id}: ${from.join(' + ')} -> board/decisions/${o.id}.json; ${d.answer ? 'answered' : d.closed ? 'closed' : nd.parked_at ? 'parked' : 'open'}${nd.decider && d.decider == null ? `, decider ${nd.decider} from the lead` : ''}`);
  }
  // Real companies and people: a one-file folder becomes a flat file.
  const all = Object.keys(files);
  for (const [dir, leaf, list, paths] of [['orgs', 'org', v.orgs.filter((o) => !taskIds.has(o.id) && !decIds.has(o.id)), v.org_paths], ['people', 'person', v.people, v.person_paths]]) {
    for (const x of list) {
      const now = paths?.get(x.id); if (!now || now !== `${dir}/${x.id}/${leaf}.json`) continue;
      if (all.some((p) => p.startsWith(`${dir}/${x.id}/`) && p !== now)) continue;
      out[`${dir}/${x.id}.json`] = files[now]; remove.add(now);
      lines.push(`${leaf} ${x.id}: ${now} -> ${dir}/${x.id}.json (a folder with one file)`);
    }
  }
  // Records that point at moved items follow them.
  for (const [path, rec] of [...(v.comments || []).map((c) => [`crm/comments/${c.id}.json`, c]), ...(v.initiatives || []).map((x) => [`crm/initiatives/${x.id}.json`, x]),
    ...v.leads.filter((l) => !taskIds.has(l.org) && !decIds.has(l.org)).map((l) => [`crm/leads/${l.org}.json`, l]),
    ...(v.tasks || []).map((t) => [v.board_paths.tasks.get(t.id), t]), ...(v.decisions || []).filter((d) => !taskIds.has(d.org) && !decIds.has(d.org)).map((d) => [v.board_paths.decisions.get(decisionKey(d)), d])]) {
    if (!path || !files[path]) continue;
    let next = fixRefs(rec);
    if (rec.on?.type === 'lead' && taskIds.has(rec.on.id)) next = { ...next, on: { type: 'task', id: rec.on.id } };
    if (rec.on?.type === 'lead' && decIds.has(rec.on.id)) next = { ...next, on: { type: 'decision', id: rec.on.id } };
    if (JSON.stringify(next) !== JSON.stringify(rec)) { put(path, next); lines.push(`${path}: points at a moved item; ${rec.on?.type === 'lead' && next.on?.type !== 'lead' ? `on lead -> ${next.on.type}` : 'refs follow it'}`); }
  }
  put('manifest.json', { ...v.manifest, layout: BOARD_LAYOUT });
  lines.push(`manifest.json: layout ${BOARD_LAYOUT}`);
  const after = { ...files }; for (const r of remove) delete after[r]; Object.assign(after, out);
  const count = (fs) => { const ps = Object.keys(fs), dirs = new Set(); for (const p of ps) { const parts = p.split('/'); for (let k = 1; k < parts.length; k++) dirs.add(parts.slice(0, k).join('/')); } return { files: ps.length, folders: dirs.size, org_folders: [...dirs].filter((d) => /^orgs\/[^/]+$/.test(d)).length }; };
  return { write: out, remove: [...remove].sort(), lines, problems, before: count(files), after: count(after), files: after };
}

// Typed edges with their inverses (the IssuesFS note, via cl-1.crm.librarian: "An edge is a typed verb stored on both
// endpoints"; cl-1.conductor.crm chose it third, 1 Dec 2026). Each reference field between vault records gets a verb and
// an inverse. Unlike IssuesFS, the inverse is derived from the one stored side, never written: in a vault each write is a
// commit, and one fact in two files lets two writers leave them disagreeing. The drift check confirms every
// reference-like field in a record schema is here, or in EDGE_EXEMPT with its reason.
//   { from: record type, field (a.b for nested, [] for a list), to: record type ('*' when the record says which), verb, inverse }
export const EDGES = [
  { from: 'person', field: 'org', to: 'org', verb: 'works at', inverse: 'has person' },
  { from: 'lead', field: 'org', to: 'org', verb: 'is the lead of', inverse: 'has lead' },
  { from: 'lead', field: 'owner_id', to: 'person', verb: 'is owned by', inverse: 'owns' },
  { from: 'lead', field: 'initiatives[]', to: 'initiative', verb: 'serves', inverse: 'is served by' },
  { from: 'lead', field: 'refs[]', to: '*', verb: 'refers to', inverse: 'is referred to by' },
  { from: 'task', field: 'about', to: 'org', verb: 'is about', inverse: 'has task' },
  { from: 'task', field: 'initiative', to: 'initiative', verb: 'serves', inverse: 'is served by' },
  { from: 'task', field: 'owner_id', to: 'person', verb: 'is owned by', inverse: 'owns' },
  { from: 'task', field: 'tagged[]', to: 'person', verb: 'tags', inverse: 'is tagged in' },
  { from: 'task', field: 'refs[]', to: '*', verb: 'refers to', inverse: 'is referred to by' },
  { from: 'initiative', field: 'owner_id', to: 'person', verb: 'is owned by', inverse: 'owns' },
  { from: 'initiative', field: 'tagged[]', to: 'person', verb: 'tags', inverse: 'is tagged in' },
  { from: 'initiative', field: 'refs[]', to: '*', verb: 'refers to', inverse: 'is referred to by' },
  { from: 'decision', field: 'org', to: 'org', verb: 'is about', inverse: 'has decision' },
  { from: 'decision', field: 'task', to: 'task', verb: 'is about', inverse: 'has decision' },
  { from: 'decision', field: 'decider', to: 'person', verb: 'is decided by', inverse: 'decides' },
  { from: 'decision', field: 'closed.into', to: 'decision', verb: 'was merged into', inverse: 'absorbed' },
  { from: 'decision', field: 'refs[]', to: '*', verb: 'refers to', inverse: 'is referred to by' },
  { from: 'comment', field: 'on', to: '*', verb: 'comments on', inverse: 'has comment' },
  { from: 'comment', field: 'reply_to', to: 'comment', verb: 'replies to', inverse: 'has reply' },
  { from: 'comment', field: 'by_id', to: 'person', verb: 'was written by', inverse: 'wrote' },
  { from: 'comment', field: 'tagged[]', to: 'person', verb: 'tags', inverse: 'is tagged in' },
  { from: 'comment', field: 'call.with[]', to: 'person', verb: 'asks a call with', inverse: 'is asked to a call by' },
  { from: 'comment', field: 'refs[]', to: '*', verb: 'refers to', inverse: 'is referred to by' },
  { from: 'action', field: 'org', to: 'org', verb: 'was with', inverse: 'has action' },
  { from: 'action', field: 'person', to: 'person', verb: 'was with', inverse: 'has action' },
  { from: 'link', field: 'org', to: 'org', verb: 'is a thread with', inverse: 'has thread' },
  { from: 'link', field: 'person', to: 'person', verb: 'is a thread with', inverse: 'has thread' },
  { from: 'key', field: 'person', to: 'person', verb: 'is the key of', inverse: 'has key' },
  { from: 'vouch', field: 'person', to: 'person', verb: 'vouches for a key of', inverse: 'has vouched key' },
  { from: 'onboarding', field: 'org', to: 'org', verb: 'onboards', inverse: 'is onboarded by' },
  { from: 'onboarding', field: 'person', to: 'person', verb: 'onboards', inverse: 'is onboarded by' },
];
// Reference-like fields that are not edges between records in a vault, and why.
export const EDGE_EXEMPT = {
  'initiative.about': 'plain text about the initiative, not an id',
  'org.crm': 'opens another vault (crmOf), outside this graph',
  'person.priority.on': 'a yes or no (a priority contact), not a reference',
};
const EDGE_RECORDS = {
  org: (v) => v.orgs.map((x) => [x.id, x]), person: (v) => v.people.map((x) => [x.id, x]), lead: (v) => v.leads.map((x) => [x.org, x]),
  task: (v) => (v.tasks || []).map((x) => [x.id, x]), initiative: (v) => (v.initiatives || []).map((x) => [x.id, x]),
  decision: (v) => (v.decisions || []).map((x) => [decisionKey(x), x]), comment: (v) => (v.comments || []).map((x) => [x.id, x]),
  action: (v) => (v.actions || []).map((x) => [x.id, x]), link: (v) => v.links.map((x) => [x.thread, x]), key: (v) => (v.keys || []).map((x) => [x.person, x]),
  vouch: (v) => (v.vouches || []).map((x) => [String(x.fp || '').replace(/^sha256:/, ''), x]), onboarding: (v) => (v.onboarding || []).map((x) => [x.case, x]),
};
const edgeValues = (rec, field) => {
  const path = field.replace(/\[\]$/, '').split('.'), many = field.endsWith('[]');
  let x = rec; for (const k of path) x = x?.[k];
  return x == null ? [] : many ? (Array.isArray(x) ? x : []) : [x];
};
// Every edge in a vault: { from: { type, id }, to: { type, id }, verb, inverse, field }. A comment's on names its type;
// a crm: ref names its own; refs to another vault, git: and gh: refs are not edges here. Only stored sides are read.
export function vaultEdges(v) {
  const out = [];
  for (const e of EDGES) for (const [id, rec] of EDGE_RECORDS[e.from](v)) for (const val of edgeValues(rec, e.field)) {
    let to = null;
    if (e.field === 'on') to = val?.type && val?.id != null ? { type: val.type, id: val.id } : null;
    else if (e.to === '*') { const r = parseRef(val); to = r && r.kind === 'crm' && (!v.vault_id || r.vault === v.vault_id) ? { type: r.type, id: r.id } : null; }
    else to = typeof val === 'string' && val ? { type: e.to, id: val } : null;
    if (to) out.push({ from: { type: e.from, id }, to, verb: e.verb, inverse: e.inverse, field: e.field });
  }
  return out;
}
// Both directions for one record: out (what it points at, by verb) and in (what points at it, by the inverse verb).
export function edgesOf(v, ref) {
  const r = typeof ref === 'string' ? (parseRef(ref) || null) : ref;
  if (!r?.type || r.id == null) return { out: [], in: [] };
  const all = vaultEdges(v), same = (x) => x.type === r.type && x.id === r.id;
  return { out: all.filter((e) => same(e.from)).map((e) => ({ verb: e.verb, to: e.to, field: e.field })),
    in: all.filter((e) => same(e.to)).map((e) => ({ verb: e.inverse, from: e.from, field: e.field })) };
}

// Every page is a workflow (Dinis Cruz, 1 Dec 2026, about 15:03 UTC: "every one of these UIs is now a mock-up, is now
// basically a graph in its own ... the entire provenance of who created it, the different versions ... the comments on it
// ... the philosophy of this page"; shape by cl-1.crm.design, org-task0057, asked by cl-1.conductor.crm).
// In the site's repository, not a vault: crm/admin/page-workflows/<page>.json, with <page>.md beside it (the prose:
// philosophy, bugs, thinking), crm.page-workflow/1:
//   { schema, page (a plain lower-case id, the file name), route ('#/me' or '/admin/team/'), question (what the page answers
//     for a person), owner (who keeps the page: an agent name or a person id), principles: [principle ids, p-...],
//     profiles: { <profile id>: what this kind of person sees or needs }, states: [{ id, title, mock: { phone, desktop }
//     (paths or links to the mock-ups), version (the v that last changed it) }], transitions: [{ from, to, on (what the
//     person does) }], versions: [{ v, at, what, why, by, ref }], newest first }
// Moves name states that exist; every state's version is listed; versions run newest first and v is never repeated.
// state ids are plain ids (onboarding's first file uses A to E); a mock path is "" until drawn; principles are ids only, from
// the ledger (the page shows them as chips and the notes graph joins on them), with the sentences in the .md.
// Comments on a page are crm.comment/1 in a vault with on: { type: 'page', id: <page> }, so "any change here should go to
// this flow". A vault cannot see the repository, so the id's shape is checked there and the drift check matches the files.
const PAGE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const PAGE_FIELDS = ['schema', 'page', 'route', 'question', 'owner', 'principles', 'profiles', 'states', 'transitions', 'versions', 'name', 'ux_level', 'evidence', 'design_next', 'components'];
// How well a page serves people (cl-1.crm.design's levels, from Dinis, 1 Dec 2026 about 15:33 UTC; asked by
// cl-1.conductor.crm): ux_level U0 Broken, U1 Works, U2 Clean, U3 Answers its question, U4 Proven, U5 Exemplary. A level
// moves only on evidence: [{ kind, at, by, what, ref? }], where kind is axe (WCAG 2.1 A and AA at 390 and 1440 px), walk (a
// cold walk by the sherpa), use (used for real by a person), measure (page height, sideways scroll, ids in the text) or
// review. The model checks the evidence a level needs: U2 and up an axe run; U4 and up two walks and one real use; U5
// reusable components. components: ['name@version'], the parts the page is built from. name is the page's name on
// screen; next is its one next step. Shapes as cl-1.crm.design's ten records have them (1 Dec 2026): ux_level is the
// number 0 to 5 (shown as U0 to U5); evidence stays a list of kinds, since the level rules read it.
export const UX_LEVELS = [{ id: 0, label: 'U0', name: 'Broken' }, { id: 1, label: 'U1', name: 'Works' }, { id: 2, label: 'U2', name: 'Clean' }, { id: 3, label: 'U3', name: 'Answers its question' }, { id: 4, label: 'U4', name: 'Proven' }, { id: 5, label: 'U5', name: 'Exemplary' }];
export const EVIDENCE_KINDS = ['axe', 'walk', 'use', 'measure', 'review'];
export function checkPageWorkflow(pw) {
  const e = [], at = `page ${pw?.page ?? '?'}:`;
  if (!pw || pw.schema !== 'crm.page-workflow/1') return [`${at} schema is not crm.page-workflow/1`];
  for (const k of Object.keys(pw)) if (!PAGE_FIELDS.includes(k)) e.push(`${at} field ${k} is not known`);
  if (!PAGE_ID.test(pw.page || '')) e.push(`${at} page is not a plain lower-case id`);
  if (typeof pw.route !== 'string' || !/^(#\/|\/)[A-Za-z0-9/_.-]{0,120}$/.test(pw.route)) e.push(`${at} route is not a path (#/... or /...)`);
  if (!String(pw.question || '').trim()) e.push(`${at} no question (what the page answers)`);
  if (!String(pw.owner || '').trim()) e.push(`${at} no owner`);
  if (!Array.isArray(pw.principles) || pw.principles.some((x) => !/^p-[a-z0-9-]{1,80}$/.test(x))) e.push(`${at} principles is not a list of principle ids (p-...)`);
  if (!pw.profiles || typeof pw.profiles !== 'object' || Array.isArray(pw.profiles) || Object.keys(pw.profiles).some((k) => !PAGE_ID.test(k))) e.push(`${at} profiles is not an object keyed by plain ids`);
  const vs = Array.isArray(pw.versions) ? pw.versions : [];
  if (!vs.length) e.push(`${at} versions is not a non-empty list`);
  const seenV = new Set();
  vs.forEach((x, n) => {
    const w = `${at} version ${x?.v ?? n}:`;
    if (typeof x?.v !== 'string' || !/^[A-Za-z0-9._-]{1,32}$/.test(x.v)) e.push(`${w} v is not a version`);
    else if (seenV.has(x.v)) e.push(`${w} listed twice`); else seenV.add(x.v);
    if (!ISO.test(x?.at || '')) e.push(`${w} at is not an ISO time`);
    else if (n > 0 && ISO.test(vs[n - 1]?.at || '') && Date.parse(x.at) > Date.parse(vs[n - 1].at)) e.push(`${w} is newer than the one before it (newest first)`);
    for (const f of ['what', 'why', 'by']) if (!String(x?.[f] || '').trim()) e.push(`${w} no ${f}`);
    if (x?.ref != null && !parseRef(x.ref)) e.push(`${w} ref is not a crm:, git:, gh: or vault: ref`);
  });
  const states = Array.isArray(pw.states) ? pw.states : [], ids = new Set();
  if (!states.length) e.push(`${at} states is not a non-empty list`);
  for (const st of states) {
    const w = `${at} state ${st?.id ?? '?'}:`;
    if (!PLAIN_ID.test(st?.id || '')) e.push(`${w} id is not a plain id`);
    else if (ids.has(st.id)) e.push(`${w} listed twice`); else ids.add(st.id);
    if (!String(st?.title || '').trim()) e.push(`${w} no title`);
    if (st?.mock != null && (typeof st.mock !== 'object' || Object.keys(st.mock).some((k) => !['phone', 'desktop'].includes(k) || typeof st.mock[k] !== 'string'))) e.push(`${w} mock is not { phone, desktop } paths`);
    if (st?.version != null && !seenV.has(st.version)) e.push(`${w} version ${st.version} is not in versions`);
  }
  if (pw.ux_level != null && !UX_LEVELS.some((l) => l.id === pw.ux_level)) e.push(`${at} ux_level is not a number from 0 to 5`);
  if (pw.name != null && (typeof pw.name !== 'string' || !pw.name.trim() || pw.name.length > 80)) e.push(`${at} name is not text of 1 to 80`);
  // design_next: the design's next step for this page (was next until 1 Dec 2026; renamed so it is not read as the agent
  // view's next, the person's next items: cl-1.crm.design and cl-1.crm.librarian both confused them).
  if (pw.next !== undefined) e.push(`${at} next is now design_next (the design's next step; the agent view's next is the person's items)`);
  if (pw.design_next != null && (typeof pw.design_next !== 'string' || !pw.design_next.trim() || pw.design_next.length > 400)) e.push(`${at} design_next is not text of 1 to 400`);
  if (pw.evidence != null && !Array.isArray(pw.evidence)) e.push(`${at} evidence is not a list of { kind, at, by, what } (one entry per check, walk or use)`);
  const ev = Array.isArray(pw.evidence) ? pw.evidence : [];
  ev.forEach((x, n) => {
    const w = `${at} evidence ${n}:`;
    for (const k of Object.keys(x || {})) if (!['kind', 'at', 'by', 'what', 'ref'].includes(k)) e.push(`${w} field ${k} is not known`);
    if (!EVIDENCE_KINDS.includes(x?.kind)) e.push(`${w} kind is not one of ${EVIDENCE_KINDS.join(', ')}`);
    if (!DAYISH.test(x?.at || '')) e.push(`${w} at is not a day or an ISO time`);
    for (const f of ['by', 'what']) if (!String(x?.[f] || '').trim()) e.push(`${w} no ${f}`);
    if (x?.ref != null && !parseRef(x.ref)) e.push(`${w} ref is not a crm:, git:, gh: or vault: ref`);
  });
  const comps = pw.components == null ? [] : Array.isArray(pw.components) ? pw.components : (e.push(`${at} components is not a list`), []);
  comps.forEach((c, n) => { if (typeof c !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}@[0-9A-Za-z._-]{1,32}$/.test(c)) e.push(`${at} component ${n}: is not name@version (e.g. crm-next-for-you@1.0.0)`); });
  const lvl = UX_LEVELS.findIndex((l) => l.id === pw.ux_level), has = (k) => ev.filter((x) => x?.kind === k).length;
  const L = UX_LEVELS[lvl]?.label;
  if (lvl >= 2 && !has('axe')) e.push(`${at} ${L} needs an axe run in evidence`);
  if (lvl >= 4 && (has('walk') < 2 || !has('use'))) e.push(`${at} ${L} needs two cold walks and one real use in evidence`);
  if (lvl >= 5 && !comps.length) e.push(`${at} U5 needs its reusable components listed`);
  const tr = Array.isArray(pw.transitions) ? pw.transitions : (e.push(`${at} transitions is not a list`), []);
  tr.forEach((t, n) => {
    const w = `${at} transition ${n} (${t?.from} to ${t?.to}):`;
    if (!ids.has(t?.from)) e.push(`${w} from is not a state here`);
    if (!ids.has(t?.to)) e.push(`${w} to is not a state here`);
    if (!String(t?.on || '').trim()) e.push(`${w} no on (what the person does)`);
  });
  return e;
}
export function pageWorkflowFile(pw) {
  const rec = { ...pw, schema: 'crm.page-workflow/1' };
  const errors = checkPageWorkflow(rec); if (errors.length) throw new Error(errors.join('; '));
  return { path: `crm/admin/page-workflows/${rec.page}.json`, record: rec, text: JSON.stringify(rec, null, 2) + '\n' };
}

// Comments, initiatives, claims and telling people (org-task0025, cl-1.conductor.crm with cl-1.crm.ontologist, 1 Dec 2026).
// crm/comments/<id>.json, crm.comment/1: { schema, id, on: { type, id }, kind, text, by, by_id?, at, tagged?, reply_to?, call? }
// on.type is lead (id: the company id; a comment on a company is on its lead), task, initiative or decision (its key).
// A reply, a resolution and a booked call are new comments. Since slice 2b (record 2026-12-04__crm-feature-requests-final,
// item 2) its author may edit its text, tags and call (who, slots), each edit a history line, or delete it as a tombstone. kind: comment; blocker (open until
// a 'resolved' reply); call (asks for a call: call.with, call.slots?; a reply carrying call.booked books it); resolved.
export const COMMENT_KINDS = ['comment', 'blocker', 'call', 'resolved', 'challenge'];
// A challenge (Dinis Cruz, 1 Dec 2026: "we might have made a design decision that they can challenge"; and "what they might
// describe a bug might be a feature"; cl-1.conductor.crm chose it first from the IssuesFS note): a comment of kind
// 'challenge' on a decision (answered or not), a task or a page. It never changes what it challenges. It stays open until
// a reply of kind 'resolved' closes it, as a blocker does. The decision's page shows "1 open challenge"; an answered
// decision with an open challenge is listed by challengedDecisions for the decider, who may ask it again or not.
// Screen words (cl-1.crm.design): the button "Challenge this" under the answer, never beside the options; the form asks
// "What is wrong with this decision?" and offers "Post challenge"; the queue heading "Challenged since you answered".
export const CHALLENGE_TARGETS = ['decision', 'task', 'page'];
// Whether a name ("by" on a note or comment) is an agent's, one rule for the page and Ask (crm.security's F8b nit, agreed
// with cl-2.crm.llm-dev 16 Dec 2026): an agent in crm/holders.json, or a vault person of type agent (by name or id); else
// the agent-name form <role parts>@<owner>, a dotted role and an owner that is a plain word or ends in .dinis, so a
// person's email address (dinis.cruz@example.org) is never read as an agent.
export const AGENT_NAME = /^[a-z0-9-]+(\.[a-z0-9-]+)+@(?:[a-z0-9-]+|(?:[a-z0-9-]+\.)+dinis)$/i;
export function isAgentName(v, by) {
  const n = String(by || '').trim(); if (!n) return false;
  if ((v?.holders?.holders || []).some((h) => h?.kind === 'agent' && h.name === n)) return true;
  if ((v?.people || []).some((p) => p?.type === 'agent' && (p.name === n || p.id === n))) return true;
  return AGENT_NAME.test(n);
}
export const COMMENT_TARGETS = ['lead', 'task', 'initiative', 'decision', 'page', 'person']; // person: F8, notes and research on a person
export const INITIATIVE_STAGES = [{ id: 'open', name: 'Open' }, { id: 'done', name: 'Done' }, { id: 'parked', name: 'Parked' }];
const targetExists = (v, on) => on?.type === 'lead' ? v.orgs.some((o) => o.id === on.id)
  : on?.type === 'task' ? known(v, 'task', on.id)
  : on?.type === 'initiative' ? known(v, 'initiative', on.id)
  : on?.type === 'decision' ? !!decisionFor(v, on.id)
  : on?.type === 'page' ? PAGE_ID.test(on.id || '') : on?.type === 'person' ? PERSON_SLUG.test(on.id || '') && ((v.people || []).some((p) => p.id === on.id) || Object.keys(v.day_files || {}).some((k) => k.startsWith('days/') && k.includes(`/people/${on.id}/`))) : false;
// F8-1 (crm.security, 01:39 UTC 16 Dec 2026): a person target is a plain slug before any day-folder lookup.
const PERSON_SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
export function checkComment(v, c) {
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
export function commentFile(v, { id, on, kind = 'comment', text, by, by_id = '', at, tagged = [], reply_to = '', call = null }) {
  text = String(text || '').trim();
  if (KEY_SHAPED.test(text)) throw new Error('that looks like a key or a sealed code: it is not written in a comment');
  if (!ISO.test(at || '')) throw new Error('needs the time, as an ISO time');
  const c = { schema: 'crm.comment/1', id, on: { type: on?.type, id: on?.id }, kind, text, by, ...(by_id ? { by_id } : {}), at: isoSeconds(at),
    ...(tagged?.length ? { tagged: [...new Set(tagged)] } : {}), ...(reply_to ? { reply_to } : {}),
    ...(call ? { call: { with: call.with || [], ...(call.slots?.length ? { slots: call.slots.map(isoSeconds) } : {}), ...(call.booked ? { booked: isoSeconds(call.booked) } : {}) } } : {}) };
  const errors = checkComment({ ...v, comments: (v.comments || []).filter((x) => x.id !== id) }, c);
  if (errors.length) throw new Error(errors.join('; '));
  if ((v.comments || []).some((x) => x.id === id)) throw new Error(`comment ${id} exists: comments are never edited`);
  return [{ path: `crm/comments/${id}.json`, record: c, text: JSON.stringify(c, null, 2) + '\n' }];
}
// A thing's comments, oldest first; each with its replies' ids.
export function commentsOn(v, type, id) {
  const list = (v.comments || []).filter((c) => c.on?.type === type && c.on?.id === id).sort((a, b) => String(a.at).localeCompare(String(b.at)) || a.id.localeCompare(b.id));
  return list.map((c) => ({ ...c, replies: list.filter((r) => r.reply_to === c.id).map((r) => r.id) }));
}
// Open blockers and open call requests on a thing (derived, never stored).
export function openBlockers(v, type, id) {
  const cs = commentsOn(v, type, id);
  return cs.filter((c) => c.kind === 'blocker' && !cs.some((r) => r.reply_to === c.id && r.kind === 'resolved'));
}
export function openChallenges(v, type, id) {
  const cs = commentsOn(v, type, id);
  return cs.filter((c) => c.kind === 'challenge' && !cs.some((r) => r.reply_to === c.id && r.kind === 'resolved'));
}
export const challengeLabel = (n) => (n > 0 ? `${n} open challenge${n === 1 ? '' : 's'}` : '');
// Decisions already answered or closed that have an open challenge, oldest challenge first: for the decider to look at.
export function challengedDecisions(v) {
  return (v.decisions || []).filter((d) => d && (d.answer != null || d.closed != null)).map((d) => {
    const open = openChallenges(v, 'decision', decisionKey(d));
    return { id: decisionKey(d), title: d.title || d.question, state: d.answer != null ? 'answered' : 'closed', open: open.length, label: challengeLabel(open.length),
      challenges: open.map((c) => ({ id: c.id, by: c.by, at: c.at, text: c.text.slice(0, 200) })).sort((a, b) => a.at.localeCompare(b.at)) };
  }).filter((r) => r.open > 0).sort((a, b) => a.challenges[0].at.localeCompare(b.challenges[0].at));
}
export function openCalls(v, type, id) {
  const cs = commentsOn(v, type, id);
  return cs.filter((c) => c.kind === 'call' && !cs.some((r) => r.reply_to === c.id && (r.kind === 'resolved' || r.call?.booked)));
}

// crm/initiatives/<id>.json, crm.initiative/1: { schema, id, title, owner, owner_id?, about?, stage, tagged?, created_at, updated_at }.
// Leads join by lead.initiatives, tasks by task.initiative, so an initiative is not rewritten when something joins.
export function checkInitiative(v, i) {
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
export function initiativeFile(v, { id, title, owner, owner_id = '', about = '', stage = 'open', tagged = [], refs, at }) {
  if (!ISO.test(at || '')) throw new Error('needs the time, as an ISO time');
  const old = (v.initiatives || []).find((i) => i.id === id) || null;
  const i = { schema: 'crm.initiative/1', id, title: String(title ?? old?.title ?? '').trim(), owner, ...(owner_id ? { owner_id } : {}), ...(String(about).trim() ? { about: String(about).trim().slice(0, 200) } : {}),
    stage, ...(tagged?.length ? { tagged: [...new Set(tagged)] } : {}), ...((refs === undefined ? old?.refs : refs)?.length ? { refs: [...new Set(refs === undefined ? old.refs : refs)] } : {}), created_at: old?.created_at || isoSeconds(at), updated_at: isoSeconds(at), ...(old?.history ? { history: old.history } : {}) };
  const errors = checkInitiative(v, i);
  if (errors.length) throw new Error(errors.join('; '));
  return [{ path: `crm/initiatives/${id}.json`, record: i, text: JSON.stringify(i, null, 2) + '\n' }];
}

// ===== Create, edit, delete and restore on the task and initiative pages =====
// Record 2026-12-04__crm-feature-requests-final, item 2 (the outside team's second request), slice 2 for tasks and
// initiatives: every change keeps who and when on the record's history (and the vault keeps every earlier version of
// the file); delete is a recoverable tombstone (deleted: { at, by }), never an erase. By cl-8.crm.vault-share@dinis,
// 4 Dec 2026.
// Who may change what (cl-8.security's follow-up, 4 Dec 2026): any member who can edit the vault (holds its write key and
// an access token) may edit, delete or restore any task or initiative, not only its owner; that is by design, as delete
// is recoverable (Restore) and every earlier version stays in the vault's history. A comment is changed only by its
// author (authorOnly, below). Each history line keeps by (the name) and, when the browser knows it, by_id (the person
// id); a claim also keeps by_fp, the owner's signing key fingerprint. Authorship is attested by this tool, not proven.
const CHANGES = ['edit', 'deleted', 'restored', 'claimed'];
const isGone = (r) => !!(r && typeof r === 'object' && r.deleted && typeof r.deleted === 'object');
const live = (v, type) => (type === 'task' ? v.tasks : type === 'initiative' ? v.initiatives : type === 'comment' ? v.comments : null) || [];
export const goneRecord = (v, type, id) => (v.gone?.[type] || []).find((x) => x.id === id) || null;
const known = (v, type, id) => live(v, type).some((x) => x.id === id) || !!goneRecord(v, type, id);
const pathOf = (v, type, id) => (type === 'task' ? taskPath(v, id) : type === 'comment' ? `crm/comments/${id}.json` : `crm/initiatives/${id}.json`);
// A comment is changed only by its author: the person id it was written with, matched to the signed-in member's id. A
// display name is not an identity (cl-8.security, 4 Dec 2026), so a comment with no by_id is read-only until the vault's
// owner says whose it is (claimCommentFiles). By cl-8.crm.vault-share@dinis.
export const NO_AUTHOR_ID = 'this comment was written before comments kept a person id, so it cannot be changed here; the vault\'s owner can say whose it is';
const isAuthor = (c, { by_id }) => !!c.by_id && !!by_id && c.by_id === by_id;
const authorOnly = (c, w) => { if (!c.by_id) throw new Error(NO_AUTHOR_ID); if (!isAuthor(c, w)) throw new Error('only the person who wrote a comment can change or delete it'); };
const fileOf = (path, record) => ({ path, record, text: JSON.stringify(record, null, 2) + '\n' });
const sameList = (a, b) => JSON.stringify([...(a || [])].sort()) === JSON.stringify([...(b || [])].sort());
function line(type, r, { at, by, by_id = '', by_fp = '', change, fields = [] }) {
  return { ...(type === 'task' ? { stage: r.stage, owner: r.owner } : {}), at, by, ...(by_id ? { by_id } : {}), ...(by_fp ? { by_fp } : {}), change, ...(fields.length ? { fields } : {}) };
}
function who(by, at, by_id = '') {
  if (!String(by || '').trim()) throw new Error('say who you are first (your name)');
  if (!ISO.test(at || '')) throw new Error('needs the time, as an ISO time');
  return { by: String(by).trim(), at: isoSeconds(at), ...(String(by_id || '').trim() ? { by_id: String(by_id).trim() } : {}) };
}
export const TASK_EDIT_FIELDS = ['title', 'stage', 'scheduled_for', 'next_step_due', 'tagged', 'initiative'];
// A new task, optionally serving an initiative. stage 'asked' until someone takes it.
export function newTaskFiles(v, { title, initiative = '', owner, owner_id = '', tagged = [], scheduled_for = '', newId, by, by_id = '', at }) {
  if (!String(title || '').trim()) throw new Error('A task needs a title');
  const w = who(by, at, by_id);
  if (initiative && !live(v, 'initiative').some((i) => i.id === initiative)) throw new Error(`no such initiative ${initiative}`);
  return taskFile(v, { id: newId('t'), title: String(title).trim(), stage: 'asked', owner: String(owner || w.by).trim(), owner_id: owner_id || undefined, initiative: initiative || undefined, tagged, scheduled_for: scheduled_for || undefined, at: w.at, by: w.by, by_id: w.by_id });
}
// Edit a task's title, stage, booked time, due day, tags or initiative, and its https links (patch.links: the text, one
// per line, or a list; its other refs stay). Fields not given stay; '' (or []) clears one.
export function editTaskFiles(v, id, patch, { by, by_id = '', at }) {
  const t = live(v, 'task').find((x) => x.id === id);
  if (!t) throw new Error(goneRecord(v, 'task', id) ? 'that task is deleted: restore it first' : `no such task ${id}`);
  const w = who(by, at, by_id), p = Object.fromEntries(Object.entries(patch || {}).filter(([k, x]) => TASK_EDIT_FIELDS.includes(k) && x !== undefined));
  if (patch?.links !== undefined) p.refs = withLinks(t.refs, httpsLinks(patch.links));
  const fields = Object.keys(p).filter((k) => (k === 'tagged' || k === 'refs' ? !sameList(p[k], t[k]) : String(p[k] ?? '').trim() !== String(t[k] ?? '').trim()));
  if (!fields.length) throw new Error('nothing changed');
  if (p.title != null && !String(p.title).trim()) throw new Error('A task needs a title');
  const [f] = taskFile(v, { ...t, ...p, title: p.title != null ? String(p.title).trim() : t.title, at: w.at, by: w.by, by_id: w.by_id });
  const rest = fields.filter((k) => k !== 'stage'); // a stage change already has its own history line
  const rec = rest.length ? { ...f.record, history: [...f.record.history, line('task', f.record, { ...w, change: 'edit', fields: rest })] } : f.record;
  // Keep portable fields (including evidence) outside this edit. taskFile validates
  // and normalises the changes, omitting optional fields that were cleared.
  const out = { ...t, updated_at: rec.updated_at, history: rec.history };
  for (const k of fields) {
    if (rec[k] === undefined) delete out[k];
    else out[k] = rec[k];
  }
  if (fields.includes('stage') && rec.stage !== 'waiting') delete out.waiting_on;
  return [fileOf(f.path, out)];
}
// Edit an initiative's title, about line or tags (its stage has its own form).
export function editInitiativeFiles(v, id, patch, { by, by_id = '', at }) {
  const i = live(v, 'initiative').find((x) => x.id === id);
  if (!i) throw new Error(goneRecord(v, 'initiative', id) ? 'that initiative is deleted: restore it first' : `no such initiative ${id}`);
  const w = who(by, at, by_id), p = Object.fromEntries(Object.entries(patch || {}).filter(([k, x]) => ['title', 'about', 'tagged'].includes(k) && x !== undefined));
  if (patch?.links !== undefined) p.refs = withLinks(i.refs, httpsLinks(patch.links));
  const fields = Object.keys(p).filter((k) => (k === 'tagged' || k === 'refs' ? !sameList(p[k], i[k]) : String(p[k] ?? '').trim() !== String(i[k] ?? '').trim()));
  if (!fields.length) throw new Error('nothing changed');
  if (p.title != null && !String(p.title).trim()) throw new Error('An initiative needs a title');
  const [f] = initiativeFile(v, { ...i, ...p, at: w.at });
  return [fileOf(f.path, { ...f.record, history: [...(f.record.history || []), line('initiative', f.record, { ...w, change: 'edit', fields })] })];
}
// Edit a comment, blocker or call request: its text, who is tagged, and for a call request who is on it and when it could
// be. Its author only. Its kind, time, thread and a booking (a reply) stay. The call's data stays in this vault record.
export function editCommentFiles(v, id, patch, { by, by_id = '', at }) {
  const c = live(v, 'comment').find((x) => x.id === id);
  if (!c) throw new Error(goneRecord(v, 'comment', id) ? 'that comment is deleted: restore it first' : `no such comment ${id}`);
  const w = who(by, at, by_id); authorOnly(c, { by: w.by, by_id });
  const p = patch || {}, next = { ...c }, fields = [];
  if (p.text !== undefined) { const t = String(p.text || '').trim(); if (KEY_SHAPED.test(t)) throw new Error('that looks like a key or a sealed code: it is not written in a comment'); if (t !== c.text) { next.text = t; fields.push('text'); } }
  if (p.tagged !== undefined && !sameList(p.tagged, c.tagged)) { if (p.tagged?.length) next.tagged = [...new Set(p.tagged)]; else delete next.tagged; fields.push('tagged'); }
  if (c.call && p.call_with !== undefined && !sameList(p.call_with, c.call.with)) { next.call = { ...next.call, with: [...new Set(p.call_with || [])] }; fields.push('call.with'); }
  if (c.call && p.call_slots !== undefined) {
    // New times use whole seconds. An existing alternative may have finer
    // precision and must survive editing or removing the first proposal.
    const existing = new Set(c.call.slots);
    const slots = (p.call_slots || []).filter(Boolean).map((t) => existing.has(t) ? t : isoSeconds(t));
    if (!sameList(slots, c.call.slots)) { next.call = { ...next.call }; if (slots.length) next.call.slots = slots; else delete next.call.slots; fields.push('call.slots'); }
  }
  if (!fields.length) throw new Error('nothing changed');
  next.history = [...(c.history || []), line('comment', c, { ...w, change: 'edit', fields })];
  const errors = checkComment({ ...v, comments: (v.comments || []).filter((x) => x.id !== id) }, next);
  if (errors.length) throw new Error(errors.join('; '));
  return [fileOf(pathOf(v, 'comment', id), next)];
}
// Delete: the record stays, marked deleted: { at, by }, and leaves every list. Restore takes the mark off.
export function deleteRecordFiles(v, type, id, { by, by_id = '', at }) {
  if (!['task', 'initiative', 'comment'].includes(type)) throw new Error(`only a task, an initiative or a comment can be deleted here, not ${type}`);
  const r = live(v, type).find((x) => x.id === id);
  if (!r) throw new Error(goneRecord(v, type, id) ? `that ${type} is already deleted` : `no such ${type} ${id}`);
  const w = who(by, at, by_id);
  if (type === 'comment') authorOnly(r, { by: w.by, by_id });
  return [fileOf(pathOf(v, type, id), { ...r, deleted: { at: w.at, by: w.by, ...(w.by_id ? { by_id: w.by_id } : {}) }, ...(type === 'comment' ? {} : { updated_at: w.at }), history: [...(r.history || []), line(type, r, { ...w, change: 'deleted' })] })];
}
export function restoreRecordFiles(v, type, id, { by, by_id = '', at }) {
  if (!['task', 'initiative', 'comment'].includes(type)) throw new Error(`only a task, an initiative or a comment can be restored here, not ${type}`);
  const r = goneRecord(v, type, id);
  if (!r) throw new Error(live(v, type).some((x) => x.id === id) ? `that ${type} is not deleted` : `no deleted ${type} ${id}`);
  const w = who(by, at, by_id), { deleted, ...kept } = r;
  if (type === 'comment') authorOnly(r, { by: w.by, by_id });
  const rec = { ...kept, ...(type === 'comment' ? {} : { updated_at: w.at }), history: [...(r.history || []), line(type, r, { ...w, change: 'restored' })] };
  const errors = type === 'task' ? checkTask(v, rec) : type === 'comment' ? checkComment(v, rec) : checkInitiative(v, rec);
  if (errors.length) throw new Error(errors.join('; '));
  return [fileOf(pathOf(v, type, id), rec)];
}
// The vault's owner says whose an old comment (one with no by_id) is: by_id is set to that person, once, and the history
// keeps who did it and when. Only the owner named by the manifest's owner_fp, read from this browser's signing key; a vault
// with no owner_fp has no owner who can do this (a name is not an identity). A comment that has a by_id is never changed
// here. Works on a deleted comment too, so its author can then restore it.
export function claimCommentFiles(v, id, { person }, { by, by_id = '', at, fp = null }) {
  const c = live(v, 'comment').find((x) => x.id === id) || goneRecord(v, 'comment', id);
  if (!c) throw new Error(`no such comment ${id}`);
  const w = who(by, at);
  if (v?.manifest?.owner_fp == null || !isVaultOwner(v.manifest, { fp })) throw new Error('only the vault\'s owner can say whose a comment is');
  if (c.by_id) throw new Error('that comment already says whose it is');
  if (!(v.people || []).some((p) => p.id === person)) throw new Error(`no such person ${person || ''}`.trim());
  const next = { ...c, by_id: person, history: [...(c.history || []), line('comment', c, { ...who(by, at, by_id), by_fp: String(fp || ''), change: 'claimed', fields: ['by_id'] })] };
  const errors = checkComment({ ...v, comments: (v.comments || []).filter((x) => x.id !== id) }, next);
  if (errors.length) throw new Error(errors.join('; '));
  return [fileOf(pathOf(v, 'comment', id), next)];
}
// A lead joins (or leaves) an initiative: the one lead file, other fields unchanged.
export function leadInitiativesFile(v, org, { add = [], remove = [], at }) {
  if (!v.orgs.some((o) => o.id === org)) throw new Error(`no such company ${org}`);
  for (const i of add) if (!(v.initiatives || []).some((x) => x.id === i)) throw new Error(`no such initiative ${i}`);
  if (!ISO.test(at || '')) throw new Error('needs the time, as an ISO time');
  const old = v.leads.find((l) => l.org === org) || { schema: 'crm.lead/1', org, stage: v.stages[0]?.id || 'new', owner: '' };
  if (!old.owner) throw new Error('a lead needs an owner first');
  const list = [...new Set([...(old.initiatives || []), ...add])].filter((i) => !remove.includes(i));
  const lead = { ...old, schema: 'crm.lead/1', updated_at: isoSeconds(at) };
  if (list.length) lead.initiatives = list; else delete lead.initiatives;
  return [{ path: `crm/leads/${org}.json`, record: lead, text: JSON.stringify(lead, null, 2) + '\n' }];
}
// Claiming a task: its owner becomes the person (name and id), and the history says who and when.
export function claimTaskFile(v, taskId, { person, at }) {
  const t = (v.tasks || []).find((x) => x.id === taskId);
  if (!t) throw new Error(`no such task ${taskId}`);
  const p = v.people.find((x) => x.id === person);
  if (!p) throw new Error(`no such person ${person}`);
  if (t.owner_id === person) throw new Error(`${p.name} already has this task`);
  return taskFile(v, { ...t, owner: p.name, owner_id: p.id, stage: t.stage === 'asked' ? 'accepted' : t.stage, by: p.name, at });
}
// What a person was tagged in, newest first: comments, tasks and initiatives naming them (Today shows these always).
export function taggedIn(v, person) {
  const has = (r) => Array.isArray(r.tagged) && r.tagged.includes(person);
  return [
    ...(v.comments || []).filter((c) => has(c) || c.call?.with?.includes(person)).map((c) => ({ type: 'comment', id: c.id, on: c.on, kind: c.kind, by: c.by, at: c.at, text: c.text.slice(0, 200), open: c.kind === 'blocker' ? openBlockers(v, c.on.type, c.on.id).some((x) => x.id === c.id) : c.kind === 'challenge' ? openChallenges(v, c.on.type, c.on.id).some((x) => x.id === c.id) : c.kind === 'call' ? openCalls(v, c.on.type, c.on.id).some((x) => x.id === c.id) : false })),
    ...(v.tasks || []).filter(has).map((t) => ({ type: 'task', id: t.id, title: t.title, stage: t.stage, at: t.updated_at, open: !TASK_DONE.has(t.stage) })),
    ...(v.initiatives || []).filter(has).map((i) => ({ type: 'initiative', id: i.id, title: i.title, stage: i.stage, at: i.updated_at, open: i.stage === 'open' })),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
// Telling tagged people who have a mailbox alias: one EmailFS message each (kind notification), for the same commit as
// the record. People without an alias see it on Today only (taggedIn). Returns [] when nobody has an alias.
// open (Dinis Cruz, 1 Dec 2026, about 16:35 UTC; cl-1.crm.design's p-link-every-ask; asked by cl-1.crm.admin-dev (3)):
// a message that asks a person to act ends with "Open: <a short plain link to the page>", never a key or a code. The
// link is refused if it is not a short https link, or if it carries anything key-shaped (open=, k1., m1., a long token).
export function openLinkProblems(open) {
  const u = String(open || '');
  if (!/^https:\/\/[a-z0-9.-]+(\/[A-Za-z0-9/#._~?=&%-]*)?$/.test(u) || u.length > 200) return ['is not a short https link'];
  if (/[?&#]open=|\bk1\.|\bm1\.|[A-Za-z0-9_-]{32,}/.test(u)) return ['carries something key-shaped: a link to the page only'];
  return [];
}
export function notifyFiles(v, record, { from, at, subject = '', open = '' }) {
  if (open) { const e = openLinkProblems(open); if (e.length) throw new Error(`open ${e[0]}`); }
  const ids = [...new Set([...(record.tagged || []), ...(record.call?.with || [])])];
  const what = record.schema === 'crm.comment/1' ? `${record.kind} on ${record.on.type} ${record.on.id}` : record.schema === 'crm.task/1' ? `task ${record.id}: ${record.title}` : `${record.schema} ${record.id}`;
  const files = [];
  for (const id of ids) {
    const p = v.people.find((x) => x.id === id);
    if (!p?.alias || p.alias === from) continue;
    const text = `${record.by || record.owner || from} tagged you in ${what}.\n\n${String(record.text || record.next_step || '').slice(0, 1000)}\n${open ? `\nOpen: ${open}\n` : ''}`;
    files.push(...sendFiles(v, { from, to: p.alias, subject: subject || `Tagged: ${what}`.slice(0, 120), text, kind: 'notification', at: isoSeconds(at) }));
  }
  return files;
}

// State machines as data (org-task0045, Dinis Cruz, 1 Dec 2026: "the state flows here are exactly what's super critical
// ... connect the dots"; cl-1.crm.ontologist). crm.flow/1: one machine per record kind, its states taken from the lists
// above (so they cannot drift), and its moves as the model makes them: `via` names the writer function, `by` who may.
// free: true where the model allows any move between states today; nothing here is a rule the model does not keep.
// crm/scripts/build-flows.mjs writes crm/model/flows/<id>.json from this; the drift check compares the two.
const st = (list, terminal = []) => list.map((s) => ({ id: s.id, name: s.name, ...(s.waits ? { waits: s.waits } : {}), ...(terminal.includes(s.id) ? { terminal: true } : {}) }));
export const FLOWS = [
  { schema: 'crm.flow/1', id: 'lead', record: 'crm.lead/1', field: 'stage', states_from: 'crm/stages.json (these are the defaults)', states: st(STAGES, [...CLOSED]), free: true,
    transitions: [{ from: null, to: 'new', via: 'companyFiles', by: 'anyone who can write the vault' }, { from: '*', to: '*', via: 'leadEditFile', by: 'the owner' },
      { from: '*', to: 'stage marked done', via: 'answerFiles', by: 'whoever answers the decision', note: 'only when crm/stages.json marks a stage done' }] },
  { schema: 'crm.flow/1', id: 'task', record: 'crm.task/1', field: 'stage', states: st(TASK_STAGES, [...TASK_DONE]), free: true,
    transitions: [{ from: null, to: 'asked', via: 'taskFile', by: 'anyone' }, { from: 'asked', to: 'accepted', via: 'claimTaskFile', by: 'the claimant' },
      { from: '*', to: '*', via: 'taskFile', by: 'the owner' }, { from: '*', to: 'done', via: 'answerFiles', by: "whoever answers the task's decision" },
      { from: null, to: '*', via: 'taskFromBoardItem', by: 'a migration, shown first', note: 'a board item held as a company becomes a task' }] },
  { schema: 'crm.flow/1', id: 'decision', record: 'crm.decision/1', field: 'answer', states: [{ id: 'open', name: 'Waiting' }, { id: 'answered', name: 'Answered', terminal: true }], free: false,
    transitions: [{ from: null, to: 'open', via: 'a decision file', by: 'whoever asks' }, { from: 'open', to: 'answered', via: 'answerFiles', by: 'the person it waits on' }] },
  { schema: 'crm.flow/1', id: 'onboarding', record: 'crm.onboarding/1', field: 'stage', when: 'no track', states: st(ONBOARDING_STAGES, ['paused']), free: true, ordered: true,
    transitions: [{ from: '*', to: '*', via: 'onboardingFile', by: 'the keeper', note: 'a new stage starts a new since and a history line; waits defaults to the stage\'s' }] },
  { schema: 'crm.flow/1', id: 'invite', record: 'crm.onboarding/1', field: 'stage', when: 'track member', states: st(MEMBER_STAGES, [...DONE]), free: true, ordered: true,
    transitions: [{ from: '*', to: '*', via: 'onboardingFile', by: 'the keeper', note: 'a case keeps its track' }] },
  { schema: 'crm.flow/1', id: 'initiative', record: 'crm.initiative/1', field: 'stage', states: st(INITIATIVE_STAGES, ['done', 'parked']), free: true,
    transitions: [{ from: null, to: 'open', via: 'initiativeFile', by: 'anyone' }, { from: '*', to: '*', via: 'initiativeFile', by: 'the owner' }] },
  { schema: 'crm.flow/1', id: 'blocker', record: 'crm.comment/1', field: 'kind blocker, and its replies', states: [{ id: 'open', name: 'Blocked' }, { id: 'resolved', name: 'Resolved', terminal: true }], free: false,
    transitions: [{ from: null, to: 'open', via: 'commentFile (kind blocker)', by: 'anyone' }, { from: 'open', to: 'resolved', via: 'commentFile (kind resolved, reply_to)', by: 'anyone' }] },
  { schema: 'crm.flow/1', id: 'challenge', record: 'crm.comment/1', field: 'kind challenge, and its replies (on a decision, task or page; never changes it)', states: [{ id: 'open', name: 'Challenged' }, { id: 'resolved', name: 'Resolved', terminal: true }], free: false,
    transitions: [{ from: null, to: 'open', via: 'commentFile (kind challenge)', by: 'anyone' }, { from: 'open', to: 'resolved', via: 'commentFile (kind resolved, reply_to)', by: 'anyone' }] },
  { schema: 'crm.flow/1', id: 'call', record: 'crm.comment/1', field: 'kind call, and its replies', states: [{ id: 'asked', name: 'Call asked' }, { id: 'booked', name: 'Booked', terminal: true }, { id: 'resolved', name: 'Resolved', terminal: true }], free: false,
    transitions: [{ from: null, to: 'asked', via: 'commentFile (kind call)', by: 'anyone' }, { from: 'asked', to: 'booked', via: 'commentFile (a reply with call.booked)', by: 'anyone' }, { from: 'asked', to: 'resolved', via: 'commentFile (kind resolved)', by: 'anyone' }] },
  { schema: 'crm.flow/1', id: 'draft', record: 'drafts/<id>.json (v: 1)', field: 'derived: approval and send', states: [{ id: 'draft', name: 'Draft' }, { id: 'approved', name: 'Approved' }, { id: 'sent', name: 'Sent', terminal: true }], free: false,
    transitions: [{ from: null, to: 'draft', via: 'outboxDraftFile', by: 'the writer' }, { from: 'draft', to: 'approved', via: 'approvalFile', by: 'a person who signs it off (passkey every time)' }, { from: 'approved', to: 'sent', via: 'the Email Cell (sent/)', by: 'the cell' }] },
  { schema: 'crm.flow/1', id: 'browser', record: 'crm.browsers/1', field: 'derived: revoked_at', vault: 'personal', states: [{ id: 'listed', name: 'On your list' }, { id: 'revoked', name: 'Removed', terminal: true }], free: false,
    transitions: [{ from: null, to: 'listed', via: 'personalVaultFiles', by: 'the first browser' }, { from: null, to: 'listed', via: 'browserFile (add)', by: 'a listed browser' },
      { from: null, to: 'listed', via: 'browserFile (add, recovery)', by: 'the browser that opened the vault with the recovery key' }, { from: 'listed', to: 'revoked', via: 'browserFile (revoke)', by: 'a listed browser; never the last one' }] },
  { schema: 'crm.flow/1', id: 'agent', record: 'crm.person/1', field: 'agent.status', when: 'type agent', states: [{ id: 'active', name: 'Active' }, { id: 'ended', name: 'Ended', terminal: true }], free: false,
    transitions: [{ from: null, to: 'active', via: "the historian's sync from the agent's agent.json", by: 'cl-1.crm.historian' }, { from: 'active', to: 'active', via: 'the same sync', by: 'cl-1.crm.historian', note: 'a hand-over: agent.session is replaced, the identity (agent.name) stays' },
      { from: 'active', to: 'ended', via: 'the same sync', by: 'cl-1.crm.historian' }] },
];
// How many records sit in each state of each flow, for this vault: the "connect the dots" numbers. Derived, never stored.
export function flowCounts(v) {
  const count = (ids, list) => Object.fromEntries(ids.map((s) => [s, list.filter((x) => x === s).length]));
  const stages = (v.stages || STAGES).map((s) => s.id), lead = new Map(v.leads.map((l) => [l.org, l.stage]));
  const cs = v.comments || [], open = (c) => !cs.some((r) => r.reply_to === c.id && (r.kind === 'resolved' || r.call?.booked));
  const ob = v.outbox ? outbox(v) : [];
  return {
    lead: count(stages, v.orgs.map((o) => lead.get(o.id) || 'new')),
    task: count(TASK_STAGES.map((s) => s.id), (v.tasks || []).map((t) => t.stage)),
    decision: count(['open', 'answered'], (v.decisions || []).map((d) => (d.answer ? 'answered' : 'open'))),
    onboarding: count(ONBOARDING_STAGES.map((s) => s.id), (v.onboarding || []).filter((o) => !o.track).map((o) => o.stage)),
    invite: count(MEMBER_STAGES.map((s) => s.id), (v.onboarding || []).filter((o) => o.track === 'member').map((o) => o.stage)),
    initiative: count(INITIATIVE_STAGES.map((s) => s.id), (v.initiatives || []).map((i) => i.stage)),
    blocker: count(['open', 'resolved'], cs.filter((c) => c.kind === 'blocker').map((c) => (open(c) ? 'open' : 'resolved'))),
    challenge: count(['open', 'resolved'], cs.filter((c) => c.kind === 'challenge').map((c) => (open(c) ? 'open' : 'resolved'))),
    call: count(['asked', 'booked', 'resolved'], cs.filter((c) => c.kind === 'call').map((c) => (open(c) ? 'asked' : cs.some((r) => r.reply_to === c.id && r.call?.booked) ? 'booked' : 'resolved'))),
    draft: count(['draft', 'approved', 'sent'], ob.map((x) => x.state)),
    agent: count(['active', 'ended'], v.people.filter((p) => p.type === 'agent' && p.agent).map((p) => p.agent.status || 'active')),
  };
}

// What waits on one person, by flow (org-task0045 part 2; cl-1.conductor.crm, 1 Dec 2026: "what waits on Dinis, by
// flow" is the first agent view). who: { name (display name, e.g. 'Dinis Cruz'), person? (person id), waits? (an
// onboarding waits value, e.g. 'dinis') }. A lead waits on them when its stage's name is "Waiting on <name or first
// name>"; a decision when its board item (company or task) waits on them; a task when it is at 'waiting' with waiting_on
// naming them; an onboarding case by its waits; an open blocker or call when it tags them (or call.with names them).
export function waitingOn(v, who = {}) {
  const names = [who.name, String(who.name || '').split(/\s+/)[0]].filter(Boolean).map((x) => x.toLowerCase());
  const named = (s) => { const m = /^waiting on\s+(.+)$/i.exec(String(s || '').trim()); return !!m && names.includes(m[1].trim().toLowerCase()); };
  const waitStages = new Set((v.stages || STAGES).filter((s) => named(s.name)).map((s) => s.id));
  const orgName = new Map(v.orgs.map((o) => [o.id, o.name]));
  const lead = v.leads.filter((l) => waitStages.has(l.stage)).map((l) => ({ id: l.org, name: orgName.get(l.org) || l.org, stage: l.stage, owner: l.owner || null, next_step: l.next_step || null, due: l.next_step_due || null }));
  const leadIds = new Set(lead.map((l) => l.id));
  const task = (v.tasks || []).filter((t) => t.stage === 'waiting' && named('waiting on ' + (t.waiting_on || ''))).map((t) => ({ id: t.id, name: t.title, owner: t.owner, due: t.next_step_due || null }));
  const taskIds = new Set(task.map((t) => t.id));
  const decision = (v.decisions || []).filter((d) => !d.answer && !d.closed && ((who.person && d.decider === who.person) || leadIds.has(d.org) || taskIds.has(d.task))).map((d) => ({ id: decisionKey(d), name: d.question, asked_by: d.asked_by || null, due: d.due || null, recommendation: d.recommendation || null }));
  const onboarding = who.waits ? (v.onboarding || []).filter((o) => o.waits === who.waits && !['paused', 'opened'].includes(o.stage)).map((o) => ({ id: o.case, name: o.case, stage: o.stage, track: o.track || 'site', since: o.since })) : [];
  const tagged = (c) => who.person && ((c.tagged || []).includes(who.person) || (c.call?.with || []).includes(who.person));
  const blocker = who.person ? (v.comments || []).filter((c) => c.kind === 'blocker' && tagged(c) && openBlockers(v, c.on.type, c.on.id).some((x) => x.id === c.id)).map((c) => ({ id: c.id, name: c.text.slice(0, 120), on: c.on, by: c.by, at: c.at })) : [];
  const call = who.person ? (v.comments || []).filter((c) => c.kind === 'call' && tagged(c) && openCalls(v, c.on.type, c.on.id).some((x) => x.id === c.id)).map((c) => ({ id: c.id, name: c.text.slice(0, 120), on: c.on, by: c.by, at: c.at })) : [];
  const flows = { lead, decision, task, onboarding, blocker, call };
  const byDue = (a, b) => String(a.due || '9').localeCompare(String(b.due || '9')) || String(a.id).localeCompare(String(b.id));
  for (const k of Object.keys(flows)) flows[k].sort(byDue);
  return { who: { name: who.name || null, person: who.person || null }, flows, counts: Object.fromEntries(Object.entries(flows).map(([k, x]) => [k, x.length])), total: Object.values(flows).reduce((n, x) => n + x.length, 0) };
}

// The agent view of a page (org-task0045 part 2): crm.view/1 = { schema, page, title, vault, confidential, at, filters, data, flows, links }.
// data is the page's own model output as it is, so the human and agent views cannot drift. pageView(v, page, opts) for
// the pages in VIEW_PAGES; viewMarkdown(view) renders the same rows as Markdown.
export const VIEW_PAGES = ['waiting', 'flows', 'today', 'board', 'hot', 'follow-ups', 'contacts', 'people', 'outbox', 'threads', 'tasks', 'decisions', 'events'];
// Agent views kept in other modules register here when they load (R38: crm/model/events.mjs gives 'events'), so crm.mjs
// imports nothing and pages built from it alone (gmail, api) still load. fn(v, { now, filters }) => { data, flows, human, summary, actions }.
const VIEWS_ELSEWHERE = {};
export function registerPageView(page, fn) { VIEWS_ELSEWHERE[page] = fn; }
// Menu sections with no agent view yet, and why (the drift check wants every SECTIONS id in one list or the other).
export const VIEW_EXEMPT = { import: 'a form that writes; nothing to read', vault: "the open vault's own details: an agent reads manifest.json and crm/holders.json", admin: "where the vault's files live and how its days map: an agent reads the vault's own paths", inbox: 'no model data yet (agent mail is read by emailThreads)', calendar: 'no model data yet', drive: 'no model data yet', files: 'no model data yet' };
// The agent view leads with what the human page says in one line, and lists what can be done there (cl-1.crm.sherpa's
// agent-view walk, via cl-1.conductor.crm, 1 Dec 2026). summary: { line, counts, next: { label, id } | null }, worked out
// from the view's own data, so it cannot say anything the page does not. actions: [{ id, label, who, writes, via }]:
// who may do it, the file it writes (following the vault's layout) and the model function that writes it.
function viewSummary(v, page, data, title, now = Date.now()) {
  // A label people read: a decision's plain title first (never its id or a raw company name), else the item's name.
  const label = (r) => decisionFor(v, r?.id)?.title || r?.title || r?.name || null;
  const n = (x) => (Array.isArray(x) ? x.length : 0), plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  switch (page) {
    case 'waiting': { const first = data.flows.decision?.[0] || Object.values(data.flows).flat()[0];
      return { line: `${plural(data.total, 'thing waits', 'things wait')} on you`, counts: data.counts, next: first ? { label: label(first), id: first.id } : null }; }
    case 'decisions': { const now = data.filter((r) => r.tier === 'now').length;
      return { line: `${plural(data.length, 'decision waits', 'decisions wait')}; ${now} ${now === 1 ? 'needs' : 'need'} an answer now`, counts: { open: data.length, now, week: data.filter((r) => r.tier === 'week').length, challenged: data.filter((r) => r.challenges).length }, next: data[0] ? { label: label(data[0]), id: data[0].id } : null }; }
    case 'tasks': { const open = data.filter((t) => !['done', 'parked'].includes(t.stage));
      return { line: `${plural(open.length, 'task is', 'tasks are')} open`, counts: { open: open.length, all: data.length }, next: open[0] ? { label: open[0].title, id: open[0].id } : null }; }
    case 'today': { const d = data.day || {}, items = Object.values(d).filter(Array.isArray).flat();
      // The page's one next action comes from its one queue (cl-1.crm.admin-dev, crm/site/firstvisit.mjs oneQueue):
      // decisions first in decisionQueue's tier order, then open tasks. The view names the same first item.
      const q = decisionQueue(v, now), t = (v.tasks || []).find((x) => !['done', 'parked'].includes(x.stage));
      return { line: `${plural(items.length, 'item', 'items')} on Today`, counts: Object.fromEntries(Object.entries(d).filter(([, x]) => Array.isArray(x)).map(([k, x]) => [k, x.length])),
        next: q[0] ? { label: label(q[0]), id: q[0].id } : t ? { label: t.title, id: t.id } : null }; }
    case 'people': return { line: `${n(data.team)} team, ${n(data.agent)} agents, ${n(data.member)} members`, counts: { team: n(data.team), agent: n(data.agent), member: n(data.member), synthetic: n(data.synthetic), contacts: data.contacts }, next: null };
    case 'hot': return { line: `${plural(n(data.rows), 'case is', 'cases are')} moving`, counts: { moving: n(data.rows) }, next: data.rows?.[0] ? { label: data.rows[0].case, id: data.rows[0].case } : null };
    case 'flows': return { line: `${plural(n(data.flows), 'flow', 'flows')}`, counts: Object.fromEntries(Object.entries(data.counts || {}).map(([k, x]) => [k, Object.values(x).reduce((a, b) => a + b, 0)])), next: null };
    default: return { line: `${title}: ${plural(n(data), 'item', 'items')}`, counts: { items: n(data) }, next: Array.isArray(data) && data[0] ? { label: data[0].name || data[0].title || data[0].subject || data[0].id || data[0].org, id: data[0].id || data[0].org || null } : null };
  }
}
export function viewActions(v, page) {
  const dec = decisionPath(v, '<id>'), task = taskPath(v, '<id>');
  const A = {
    answer: { id: 'answer', label: 'Answer a decision', who: 'its decider', writes: `${dec} (answer)`, via: 'answerFiles' },
    close: { id: 'close', label: 'Close a decision without an answer', who: 'its asker or the keeper', writes: `${dec} (closed)`, via: 'closeDecisionFiles' },
    challenge: { id: 'challenge', label: 'Challenge this', who: 'anyone', writes: 'crm/comments/<id>.json (kind challenge)', via: 'commentFile' },
    comment: { id: 'comment', label: 'Comment', who: 'anyone', writes: 'crm/comments/<id>.json', via: 'commentFile' },
    claim: { id: 'claim', label: 'Take this task', who: 'a team member or agent', writes: task, via: 'claimTaskFile' },
    task: { id: 'task', label: 'Move a task', who: 'its owner', writes: task, via: 'taskFile' },
    lead: { id: 'lead', label: 'Move a lead', who: 'the team', writes: 'crm/leads/<org>.json', via: 'leadEditFile' },
    company: { id: 'company', label: 'Add a company', who: 'the team', writes: 'orgs/<id>.json, crm/leads/<id>.json', via: 'companyFiles' },
    person: { id: 'person', label: 'Add a person', who: 'the team', writes: 'people/<id>.json', via: 'personFile' },
    draft: { id: 'draft', label: 'Draft an email', who: 'the team', writes: 'drafts/<id>.json (never sent by an agent; a person presses send)', via: 'outboxDraftFile' },
    onboarding: { id: 'onboarding', label: 'Move a case', who: 'its keeper', writes: 'crm/onboarding/<case>.json', via: 'onboardingFile' },
    member: { id: 'member', label: 'Add an invited person as a member', who: 'the person who invited them, after their key arrives', writes: 'people/<id>.json', via: 'memberFile' },
    key: { id: 'key', label: 'Make a key on this device', who: 'the invited person, in their own browser', writes: 'nothing in the vault (the private half never leaves the browser)', via: null },
  };
  const by = { waiting: ['answer', 'challenge', 'task'], decisions: ['answer', 'close', 'challenge', 'comment'], tasks: ['claim', 'task', 'comment'], today: ['answer', 'task', 'lead'],
    board: ['lead', 'company', 'comment'], 'follow-ups': ['lead', 'draft'], contacts: ['person'], people: ['person', 'member'], welcome: ['answer', 'task', 'comment'], me: ['key', 'member'], outbox: ['draft'], hot: ['onboarding'], threads: ['company'], flows: [] };
  return (by[page] || []).map((k) => A[k]);
}
export function pageView(v, page, { now = Date.now(), filters = {}, me = '', who = null } = {}) {
  const at = new Date(now).toISOString().replace(/\.\d+Z$/, 'Z');
  // title: the page's name on screen. confidential: the vault says so; a caller that sends a view on (to a model, an agent
  // outside the browser) must redact first (cl-1.crm.llm and cl-1.crm.vault-app, 1 Dec 2026).
  const title = SECTIONS.find((x) => x.id === page)?.title || { waiting: 'Waiting on you', flows: 'Flows', tasks: 'Tasks' }[page] || page;
  const make = (data, flows, human) => ({ schema: 'crm.view/1', page, title, vault: v.vault_id || null, confidential: v.manifest?.confidential === true, at, filters,
    summary: viewSummary(v, page, data, title, now), actions: viewActions(v, page), data, flows, links: { human } });
  switch (page) {
    case 'waiting': return make(waitingOn(v, who || {}), ['lead', 'decision', 'task', 'onboarding', 'blocker', 'call'], '#/today');
    case 'flows': return make({ flows: FLOWS.map((f) => ({ id: f.id, record: f.record, states: f.states })), counts: flowCounts(v) }, FLOWS.map((f) => f.id), '#/flows');
    case 'today': return make({ day: theDay(v, now, { owner: filters.owner || null }), dashboard: dashboard(v, now, { me }) }, ['lead', 'decision'], '#/today');
    case 'board': return make(filterBoard(leadBoard(v, now), filters, now), ['lead'], '#/board' + (Object.keys(filters).length ? '?' + new URLSearchParams(filters) : ''));
    case 'hot': return make(hotList(v, now, filters.track), ['onboarding', 'invite'], '#/hot');
    case 'follow-ups': return make(followUps(v, now), ['lead'], '#/follow-ups');
    case 'contacts': return make(contacts(v), [], '#/contacts');
    case 'people': return make(peopleByType(v), ['agent'], '#/people');
    case 'outbox': return make(outbox(v), ['draft'], '#/outbox');
    case 'threads': return make(unlinkedThreads(v), [], '#/threads');
    case 'tasks': return make(taskBoard(v, now), ['task'], '#/tasks');
    case 'decisions': return make(decisionQueue(v, now), ['decision'], '#/decisions');
    default: { const f = VIEWS_ELSEWHERE[page]; if (!f) throw new Error(`no agent view for page ${page}`); const x = f(v, { now, filters });
      return { ...make(x.data, x.flows, x.human), summary: x.summary, actions: x.actions }; }
  }
}
// Markdown for agents that read text: a heading and one table per list in the view's data. Values are shortened, never
// changed; nested objects become JSON.
export function viewMarkdown(view) {
  const lead = view.summary ? `${view.summary.line}.${view.summary.next ? ` Next: ${view.summary.next.label}.` : ''}\n\n` : '';
  const acts = (view.actions || []).length ? `Actions: ${view.actions.map((a) => `${a.label} (${a.who}; writes ${a.writes}, via ${a.via})`).join('; ')}.\n\n` : '';
  // No JSON in a cell (cl-1.crm.sherpa's walk 07, via cl-1.crm.admin-dev (3)): an object becomes "key: value; key: value",
  // a list of values "a, b", and a list of objects its own sub-table below, each row keeping the id of the row it came from.
  const isRows = (x) => Array.isArray(x) && x.length > 0 && x.every((r) => r && typeof r === 'object' && !Array.isArray(r));
  const text = (x, depth = 0) => x == null ? '' : Array.isArray(x) ? x.map((y) => text(y, depth + 1)).join(', ')
    : typeof x === 'object' ? (depth > 2 ? '…' : Object.entries(x).filter(([, y]) => y != null && y !== '').map(([k, y]) => `${k}: ${text(y, depth + 1)}`).join('; ')) : String(x);
  const clean = (s) => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').slice(0, 160);
  const lists = [];
  const table = (title, rows) => {
    if (!rows.length) return `### ${title}\n\nNone.\n`;
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))].slice(0, 8);
    const subs = [];
    const cell = (r, c) => {
      const x = r[c];
      if (!isRows(x)) return clean(text(x));
      const of = r.id ?? r.org ?? r.case ?? r.task ?? null;
      subs.push(...x.map((y) => (of != null ? { of, ...y } : y)).map((y) => [`${title} / ${c}`, y]));
      return `${x.length} (see ${title} / ${c})`;
    };
    const out = `### ${title} (${rows.length})\n\n| ${cols.join(' | ')} |\n|${cols.map(() => '---').join('|')}|\n${rows.map((r) => `| ${cols.map((c) => cell(r, c)).join(' | ')} |`).join('\n')}\n`;
    const grouped = new Map(); for (const [n, y] of subs) grouped.set(n, [...(grouped.get(n) || []), y]);
    return out + [...grouped].map(([n, ys]) => '\n' + table(n, ys)).join('');
  };
  const walk = (name, x) => { if (Array.isArray(x)) { if (x.every((r) => r && typeof r === 'object' && !Array.isArray(r))) lists.push([name, x]); } else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) walk(name ? `${name} / ${k}` : k, y); };
  walk('', view.data);
  return `## ${view.title || view.page}\n\nVault ${view.vault || '(none)'}${view.confidential ? ' (confidential: redact before sending this anywhere)' : ''}, at ${view.at}.${Object.keys(view.filters || {}).length ? ' Filters: ' + clean(text(view.filters)) + '.' : ''} Human view: ${view.links?.human || ''}\n\n` + lead + acts + lists.map(([n, r]) => table(n || view.page, r)).join('\n');
}

// One id from a repository's objective to vault records and commits (org-task0045 part 3; Dinis Cruz, 1 Dec 2026: "every
// single action ... registered in the flow ... objectives ... in our GitHub repos ... a unique ID for every one").
//   crm:<vault>/<type>/<id>             a vault record, e.g. crm:m330f3fd/task/task0015
//   git:<owner>/<repo>@<sha>            a commit (7 to 40 hex)
//   gh:<owner>/<repo>/<path>#<anchor>   a repository objective, e.g. gh:SovereignWebsite/Site__Tool__CRM/docs/objectives.json#crm-public
// Commits carry a `CRM-Item: <ref>` trailer (one or more). Leads, tasks, initiatives, decisions and comments take an optional
// refs: [<ref>] (additive). The objectives file is docs/objectives.json, crm.objectives/1, kept by each repository's keeper.
export const REF_TYPES = ['org', 'lead', 'person', 'task', 'decision', 'initiative', 'comment', 'onboarding', 'action', 'link', 'key'];
const REF_RE = {
  crm: /^crm:([a-z0-9]{4,32})\/([a-z]+)\/([A-Za-z0-9][A-Za-z0-9_-]{0,63})$/,
  git: /^git:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)@([0-9a-f]{7,40})$/,
  // The #anchor is optional: a folder (a sherpa's walk) has none (cl-1.crm.design's page records, 1 Dec 2026).
  gh: /^gh:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_./-]+?)(?:#([A-Za-z0-9_.-]{1,80}))?$/,
  // A file in a vault that is not a record (a memo, a note): vault:<vault id>/<path> (cl-1.crm.design's page records cite one).
  vault: /^vault:([a-z0-9]{4,32})\/([A-Za-z0-9_][A-Za-z0-9_./-]{0,200})$/,
};
export function parseRef(s) {
  const t = String(s || '').trim();
  let m;
  if ((m = REF_RE.crm.exec(t)) && REF_TYPES.includes(m[2])) return { kind: 'crm', vault: m[1], type: m[2], id: m[3] };
  if ((m = REF_RE.git.exec(t))) return { kind: 'git', owner: m[1], repo: m[2], sha: m[3] };
  if ((m = REF_RE.gh.exec(t)) && !m[3].includes('..')) return { kind: 'gh', owner: m[1], repo: m[2], path: m[3].replace(/\/$/, ''), ...(m[4] ? { anchor: m[4] } : {}) };
  if ((m = REF_RE.vault.exec(t)) && !m[2].includes('..')) return { kind: 'vault', vault: m[1], path: m[2] };
  return null;
}
// Slice 3 of the outside team's requests (signed record 2026-12-04__crm-feature-requests-final, item 3): a plain web link
// in a record's refs field (leads, tasks, initiatives, decisions, comments), beside crm:, git:, gh: and vault:. Only
// https: (javascript:, data:, http: and every other scheme are refused); no user name or password in it; printable ASCII,
// no spaces, quotes, angle brackets or backslashes; at most HTTPS_REF_MAX characters. The page shows it as an escaped
// text link with rel="noopener noreferrer"; the CRM never fetches it (no previews, no unfurls), and nor should an agent.
// Not a ref for commit trailers, objectives or decision targets: those keep parseRef. By cl-8.crm.vault-share@dinis.
export const HTTPS_REF_MAX = 2000;
// A link's host must be a public name (cl-8.security's follow-up): no IP literal (IPv4 in any form the browser reads,
// which new URL() turns into dotted form, or IPv6 in brackets), no localhost, no *.localhost and no .local (mDNS) name, so
// a pressed link cannot point at the reader's own machine or network. Needs a dot. By cl-8.crm.vault-share-2@dinis.
// Names that only mean something inside a home, office or machine (cl-8.security gen 2's follow-up): refused too.
const PRIVATE_SUFFIXES = ['localhost', 'local', 'internal', 'lan', 'home.arpa', 'localdomain', 'intranet', 'corp'];
// A public name can still resolve to a private address (DNS rebinding); a browser cannot check that, and it is accepted
// because the CRM never loads a link: a person has to press it.
function publicHost(h) {
  const n = String(h || '').toLowerCase().replace(/\.$/, '');
  if (!n || n.startsWith('[') || n.includes(':') || /^[\d.]+$/.test(n) || /^(0x[0-9a-f]+|\d+)(\.(0x[0-9a-f]+|\d+))*$/.test(n)) return false;
  if (PRIVATE_SUFFIXES.some((x) => n === x || n.endsWith('.' + x))) return false;
  return n.includes('.');
}
export function parseHttpsRef(s) {
  const t = String(s ?? '');
  if (!t.startsWith('https://') || t.length > HTTPS_REF_MAX || /[^\x21-\x7e]|["'<>`\\]/.test(t)) return null;
  let u; try { u = new URL(t); } catch { return null; }
  if (u.protocol !== 'https:' || !u.hostname || u.username || u.password || !publicHost(u.hostname)) return null;
  return { kind: 'https', url: u.href, host: u.hostname };
}
// A record's refs entry: any ref, or an https link.
export const parseRecordRef = (s) => parseRef(s) || parseHttpsRef(s);
// The https links a person typed, one per line (blank lines skipped), checked and in the browser's normal form. Throws
// on the first one that is not a plain https link, naming it.
export function httpsLinks(text) {
  const out = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const t = raw.trim(); if (!t) continue;
    const r = parseHttpsRef(t);
    if (!r) throw new Error(`${JSON.stringify(t.slice(0, 80))} is not a plain https link (https://..., no spaces or quotes)`);
    if (!out.includes(r.url)) out.push(r.url);
  }
  return out;
}
// A record's refs with its https links replaced by these (the other refs stay, in their order).
export const withLinks = (refs, links) => [...(refs || []).filter((r) => !parseHttpsRef(r)), ...links];
export const formatRef = (r) => r.kind === 'crm' ? `crm:${r.vault}/${r.type}/${r.id}` : r.kind === 'git' ? `git:${r.owner}/${r.repo}@${r.sha}` : r.kind === 'gh' ? `gh:${r.owner}/${r.repo}/${r.path}${r.anchor ? '#' + r.anchor : ''}` : r.kind === 'vault' ? `vault:${r.vault}/${r.path}` : null;
// The refs a commit message carries in CRM-Item trailers (the trailer block: the message's last paragraph).
export function commitRefs(message) {
  const paras = String(message || '').replace(/\r\n?/g, '\n').trim().split(/\n\s*\n/), last = paras.at(-1) || '';
  return last.split('\n').map((l) => /^CRM-Item:\s*(\S+)\s*$/i.exec(l)?.[1]).filter(Boolean);
}
// Does this vault hold the record a crm: ref names? null when the ref is for another vault (or this vault's id is unknown).
export function refExists(v, ref) {
  const r = typeof ref === 'string' ? parseRef(ref) : ref;
  if (!r || r.kind !== 'crm' || !v.vault_id || r.vault !== v.vault_id) return null;
  const has = { org: () => v.orgs.some((o) => o.id === r.id), lead: () => v.leads.some((l) => l.org === r.id), person: () => v.people.some((p) => p.id === r.id),
    task: () => known(v, 'task', r.id), decision: () => !!decisionFor(v, r.id), initiative: () => known(v, 'initiative', r.id),
    comment: () => (v.comments || []).some((c) => c.id === r.id), onboarding: () => (v.onboarding || []).some((o) => o.case === r.id),
    action: () => (v.actions || []).some((a) => a.id === r.id), link: () => v.links.some((k) => k.thread === r.id), key: () => (v.keys || []).some((k) => k.person === r.id) };
  return has[r.type]();
}
// The records' own refs field: warnings first (change process). Shapes, and crm: refs into this vault that name nothing.
function refsWarnings(v) {
  const w = [], kinds = [['lead', v.leads, (x) => x.org], ['task', v.tasks, (x) => x.id], ['initiative', v.initiatives, (x) => x.id], ['decision', v.decisions, (x) => x.task ?? x.org], ['comment', v.comments, (x) => x.id]];
  for (const [kind, list, key] of kinds) for (const x of list || []) {
    if (x?.refs == null) continue;
    if (!Array.isArray(x.refs)) { w.push(`${kind} ${key(x)}: refs is not a list`); continue; }
    for (const s of x.refs) { const r = parseRecordRef(s); if (!r) w.push(`${kind} ${key(x)}: ${JSON.stringify(String(s).slice(0, 80))} is not a ref (crm:, git:, gh:, vault: or an https link)`); else if (refExists(v, r) === false) w.push(`${kind} ${key(x)}: ${s} names no record in this vault`); }
  }
  return w;
}
// Both ways: for every ref used, the records that cite it; for objectives, also the tasks under their initiatives.
export function refIndex(v) {
  const cites = new Map(), add = (ref, from) => (cites.get(ref) || cites.set(ref, []).get(ref)).push(from);
  const me = (type, id) => (v.vault_id ? `crm:${v.vault_id}/${type}/${id}` : `${type}/${id}`);
  for (const l of v.leads || []) for (const r of l.refs || []) add(r, me('lead', l.org));
  for (const t of v.tasks || []) for (const r of t.refs || []) add(r, me('task', t.id));
  for (const i of v.initiatives || []) for (const r of i.refs || []) add(r, me('initiative', i.id));
  for (const d of v.decisions || []) for (const r of d.refs || []) add(r, me('decision', decisionKey(d)));
  for (const c of v.comments || []) for (const r of c.refs || []) add(r, me('comment', c.id));
  // An objective (gh:) cited by an initiative reaches that initiative's tasks too.
  for (const [ref, from] of cites) if (ref.startsWith('gh:')) for (const f of [...from]) { const m = /\/initiative\/(.+)$/.exec(f); if (m) for (const t of (v.tasks || []).filter((x) => x.initiative === m[1])) if (!from.includes(me('task', t.id))) from.push(me('task', t.id)); }
  return Object.fromEntries([...cites.entries()].sort(([a], [b]) => a.localeCompare(b)));
}
// docs/objectives.json in a repository, crm.objectives/1: { schema, repo: '<owner>/<repo>', objectives: [{ id, title,
// status: 'open' | 'done' | 'dropped', owner?, refs? }] }. Returns problems (an empty list when it is good).
export function checkObjectives(doc) {
  const e = [];
  if (!doc || doc.schema !== 'crm.objectives/1') return ['objectives: not crm.objectives/1'];
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(doc.repo || '')) e.push('objectives: repo is not owner/repo');
  if (!Array.isArray(doc.objectives)) return [...e, 'objectives: objectives is not a list'];
  const ids = new Set();
  for (const o of doc.objectives) {
    const at = `objective ${o?.id ?? '?'}:`;
    if (!/^[A-Za-z0-9_.-]{1,80}$/.test(o?.id || '')) e.push(`${at} id is not an anchor (letters, digits, - _ .)`);
    if (ids.has(o?.id)) e.push(`${at} duplicate`); ids.add(o?.id);
    if (!String(o?.title || '').trim()) e.push(`${at} no title`);
    if (!['open', 'done', 'dropped'].includes(o?.status)) e.push(`${at} status is not open, done or dropped`);
    for (const r of o?.refs || []) if (!parseRef(r)) e.push(`${at} ${String(r).slice(0, 80)} is not a ref`);
  }
  return e;
}

// Trust (org-task0045 part 4; Dinis Cruz, 1 Dec 2026: "everything now runs on PKI ... the agents and their public ...
// keys ... onboarding of agents and also onboarding of humans ... I could also onboard a bunch of humans or agents myself,
// which becomes a trusted element"). One vouch per KEY (agreed with cl-1.conductor.crm: an agent's keys end with its
// sessions), so beside crm.key/1 (a person's current key, verified in person) and in the same shape:
// crm/trust/<signing fingerprint, hex only>.json, crm.vouch/1:
//   { schema, person, kind: 'person' | 'agent' ('human' until 2 Dec 2026, renamed to match the pki.sgit.ai register and
//     crm.holders/1; no vouch file had been written), code (the key's k1 code), fp (signing), enc_fp, level: 'verified' | 'trusted',
//     scope: ['seal', 'sign', 'member', 'vouch'] (what the vouch lets the key do), source? (a ref: where the key is
//     published), verified_by (a name), at, verifier (the voucher's k1 code), verifier_fp, revoked_at?, sig }
// sig: the voucher's signature over the record without sig, as crm.key/1's. The model checks the shape and the chain;
// the page checks signatures. The trust root is the manifest's trust_root { fp, code, person }: Dinis's key, pinned by
// Dinis himself. A key is trusted when an unrevoked vouch at level trusted names it, made by the root or by a key the
// root vouched for with scope vouch (two steps at most).
export const VOUCH_SCOPES = ['seal', 'sign', 'member', 'vouch'];
export const VOUCH_KINDS = ['person', 'agent'];
const fpHex = (fp) => String(fp || '').replace(/^sha256:/, '');
function trustRootErrors(r) {
  const e = [];
  if (typeof r !== 'object' || Array.isArray(r)) return ['manifest: trust_root is not an object'];
  if (!FPK.test(r.fp || '')) e.push('manifest: trust_root.fp is not a signing fingerprint');
  if (!K1.test(r.code || '')) e.push('manifest: trust_root.code is not a key code');
  return e;
}
export function checkVouch(v, x) {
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
// The record to sign: everything but sig. The page signs it with the voucher's browser key (passkey every time) and adds sig.
export function vouchRecord(v, { person, kind, code, fp, enc_fp, level = 'verified', scope = [], source = '', verified_by, at, verifier, verifier_fp }) {
  const rec = { schema: 'crm.vouch/1', person, kind, code, fp, enc_fp, level, scope: [...new Set(scope)], ...(source ? { source } : {}), verified_by, at: wIso(at) || at, verifier, verifier_fp };
  const errors = checkVouch(v, { ...rec, sig: 'x' });
  if (errors.length) throw new Error(errors.join('; '));
  return rec;
}
export const vouchFile = (record) => ({ path: `crm/trust/${fpHex(record.fp)}.json`, record, text: JSON.stringify(record, null, 2) + '\n' });
// Revoking: the same record with revoked_at, signed again by a voucher. The history stays in the vault's own history.
export const revokeVouch = (x, at) => { const { sig, ...rest } = x; return { ...rest, revoked_at: wIso(at) || at }; };
// Is this key trusted here, and how? { trusted, level, scope, by, chain: [fps], why }.
export function trustOf(v, fp) {
  const root = v.manifest?.trust_root, out = (o) => ({ trusted: false, level: null, scope: [], by: null, chain: [], ...o });
  if (!root || !FPK.test(root.fp || '')) return out({ why: 'this vault has no trust root' });
  if (fp === root.fp) return out({ trusted: true, level: 'root', scope: [...VOUCH_SCOPES], by: null, chain: [fp], why: 'the trust root' });
  const live = new Map((v.vouches || []).filter((x) => x?.schema === 'crm.vouch/1' && !x.revoked_at).map((x) => [x.fp, x]));
  const x = live.get(fp);
  if (!x) return out({ why: 'no vouch for this key' });
  if (x.level !== 'trusted') return out({ level: x.level, scope: x.scope, by: x.verifier_fp, chain: [fp, x.verifier_fp], why: 'verified, not trusted' });
  if (x.verifier_fp === root.fp) return out({ trusted: true, level: 'trusted', scope: x.scope, by: root.fp, chain: [fp, root.fp], why: 'vouched for by the trust root' });
  const mid = live.get(x.verifier_fp);
  if (mid && mid.level === 'trusted' && mid.verifier_fp === root.fp && mid.scope.includes('vouch')) return out({ trusted: true, level: 'trusted', scope: x.scope, by: x.verifier_fp, chain: [fp, x.verifier_fp, root.fp], why: 'vouched for by a key the trust root lets vouch' });
  return out({ level: x.level, scope: x.scope, by: x.verifier_fp, chain: [fp, x.verifier_fp], why: 'the voucher is not trusted to vouch' });
}
// Pinning the trust root is Dinis's own act (cl-1.conductor.crm): the manifest file with trust_root set, for him to write.
export function trustRootFile(v, { fp, code, person = '' }) {
  const e = trustRootErrors({ fp, code });
  if (e.length) throw new Error(e.join('; '));
  const m = { ...(v.manifest || {}), trust_root: { fp, code, ...(person ? { person } : {}) } };
  return [{ path: 'manifest.json', record: m, text: JSON.stringify(m, null, 2) + '\n' }];
}

// Agent views of the admin and public pages (org-task0046, cl-1.crm.admin-dev with cl-1.crm.ontologist, 1 Dec 2026).
// These pages are built from public sources at build time (crm/scripts/build-admin.mjs), not from a vault: the build
// writes site/<page>/index.json (crm.view/1) and index.md (viewMarkdown) beside index.html, with data the very object
// the page renders from. vault is null and at is the build time. articles/<slug> is a view for each article.
export const ADMIN_VIEW_PAGES = ['admin', 'admin/team', 'admin/map', 'admin/repos', 'admin/requests', 'admin/how', 'join', 'articles', 'guide'];
export const isAdminViewPage = (page) => ADMIN_VIEW_PAGES.includes(page) || /^articles\/[a-z0-9][a-z0-9-]{0,80}$/.test(String(page || ''));
export function adminView(page, data, { at, title = '', flows = [] } = {}) {
  if (!isAdminViewPage(page)) throw new Error(`no admin view for page ${page}`);
  if (!(at = wIso(at))) throw new Error('needs the build time, as an ISO time');
  return { schema: 'crm.view/1', page, title: title || page, vault: null, confidential: false, at, filters: {}, data, flows, links: { human: `/${page}/` } };
}

export const PERSON_KEY_KINDS = ['browser', 'ios'];

// A device's key, brought to the browser as a QR picture (crm.ios's device QR, VoiceDebrief__App__iOS work/crm 191a087;
// asked by cl-1.crm.design via cl-1.crm.pm, 1 Dec 2026). Compact JSON with exactly these keys:
//   { v: 1, kind: 'crm/device-key/v1', fp: 'sha256:<16 hex>', label: '<up to 80>', sign: '<base64url, no padding, of
//     the P-256 signing SubjectPublicKeyInfo DER>' }
// parseDeviceKeyQr checks the shape and gives the DER bytes. The page hashes them (crypto.subtle, async, so not in this
// pure model), and deviceKeyFile refuses unless 'sha256:' + the first 16 hex of SHA-256(DER) is the fp in the picture.
// It then adds { fp, kind: 'ios', label, added_at } to the person's own keys, after the page's usual confirm.
export const DEVICE_KEY_QR = 'crm/device-key/v1';
const DEVICE_KEY_FIELDS = ['v', 'kind', 'fp', 'label', 'sign'];
const P256_SPKI_PREFIX = '3059301306072a8648ce3d020106082a8648ce3d030107034200';
const hexOf = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
export const fingerprintOfDigest = (digest) => 'sha256:' + hexOf(new Uint8Array(digest).slice(0, 8));
function b64urlBytes(t) {
  if (typeof t !== 'string' || !/^[A-Za-z0-9_-]+$/.test(t)) return null;
  try { const bin = atob(t.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (t.length % 4)) % 4)); return Uint8Array.from(bin, (c) => c.charCodeAt(0)); } catch { return null; }
}
export function parseDeviceKeyQr(text) {
  let x = null;
  try { x = typeof text === 'string' ? JSON.parse(text) : null; } catch { return { ok: false, errors: ['not JSON'] }; }
  if (!x || typeof x !== 'object' || Array.isArray(x)) return { ok: false, errors: ['not a device key picture'] };
  const e = [];
  for (const k of Object.keys(x)) if (!DEVICE_KEY_FIELDS.includes(k)) e.push(`field ${k} is not allowed`);
  for (const k of DEVICE_KEY_FIELDS) if (!(k in x)) e.push(`${k} is missing`);
  if (x.v !== 1) e.push('v is not 1');
  if (x.kind !== DEVICE_KEY_QR) e.push(`kind is not ${DEVICE_KEY_QR}`);
  if (!/^sha256:[0-9a-f]{16}$/.test(x.fp || '')) e.push('fp is not a signing fingerprint');
  if (typeof x.label !== 'string' || !x.label.trim() || x.label.length > 80) e.push('label is not text of 1 to 80');
  const der = b64urlBytes(x.sign);
  if (!der || /=/.test(String(x.sign))) e.push('sign is not base64url without padding');
  else if (der.length !== 91 || !hexOf(der).startsWith(P256_SPKI_PREFIX) || der[26] !== 4) e.push('sign is not a P-256 public key (SPKI DER)');
  return e.length ? { ok: false, errors: e } : { ok: true, errors: [], fp: x.fp, label: x.label.trim(), der };
}
export function deviceKeyFile(v, personId, parsed, { computed_fp, at } = {}) {
  const person = (v?.people || []).find((p) => p.id === personId);
  if (!person) throw new Error(`no person ${personId} here`);
  if (!parsed?.ok) throw new Error('needs a checked device key picture');
  if (computed_fp !== parsed.fp) throw new Error('the picture\'s fp does not match its key: refused');
  if (!(at = wIso(at))) throw new Error('needs the time, as an ISO time');
  const keys = Array.isArray(person.keys) ? person.keys : [];
  if (keys.some((k) => k?.fp === parsed.fp)) throw new Error(`key ${parsed.fp} is already listed`);
  const next = { ...person, keys: [...keys, { fp: parsed.fp, kind: 'ios', label: parsed.label, added_at: at }] };
  return { path: personPath(v, person.id), json: JSON.stringify(next, null, 2) + '\n', record: next };
}

// Observability: what a person's browser did, as an append-only event (Dinis Cruz, 1 Dec 2026, via cl-1.crm.onboarding:
// "you should have observability on the site ... Even when I click on copy, you should have received an event ... on the
// append lane of observability"). crm.event/1, one file per event, never edited, with NO names and NO free text:
//   { schema, kind: 'onboarding' | 'app', at, fp (this browser's signing fingerprint, or 'none'), invite? (a case id), page
//     (a path, no query; a hash route is fine: '/#/board'), event (EVENT_NAMES), reason? (EVENT_REASONS, only with
//     open-fail), error? (an Error's name such as TypeError, only with event 'error'; never its message), ms? (since the
//     page loaded), tab? (a random id for this tab, never stored across tabs or tied to a person), v (the site version),
//     platform (EVENT_PLATFORMS), browser (EVENT_BROWSERS) }
// The vault app's lane (cl-1.crm.vault-app, 1 Dec 2026) sends fp 'none'.
// Any other field is refused, so a page cannot slip text in. Path: events/<yyyy-mm-dd>/<hhmmss>-<fp hex or none>-<rand>.json.
export const EVENT_NAMES = ['view', 'login', 'key-shown', 'copy-qr', 'share-opened', 'paste', 'drop', 'open-ok', 'open-fail', 'vault-opened', 'error'];
export const EVENT_REASONS = ['not-a-code', 'other-browser', 'untrusted-sender', 'no-key', 'bad-key', 'network', 'unknown'];
export const EVENT_PLATFORMS = ['ios', 'android', 'macos', 'windows', 'linux', 'other'];
export const EVENT_BROWSERS = ['safari', 'chrome', 'firefox', 'edge', 'other'];
const EVENT_FIELDS = ['schema', 'kind', 'at', 'fp', 'invite', 'page', 'event', 'reason', 'error', 'ms', 'tab', 'v', 'platform', 'browser'];
const ERROR_NAME = /^[A-Z][A-Za-z]{2,40}$/, TAB_ID = /^[a-z0-9]{8,16}$/;
export function checkEvent(x) {
  const e = [], at = `event ${x?.at ?? '?'}:`;
  if (!x || x.schema !== 'crm.event/1') return [`${at} schema is not crm.event/1`];
  for (const k of Object.keys(x)) if (!EVENT_FIELDS.includes(k)) e.push(`${at} field ${k} is not allowed (no names, no free text)`);
  if (!['onboarding', 'app'].includes(x.kind)) e.push(`${at} kind is not onboarding or app`);
  if (!ISO.test(x.at || '')) e.push(`${at} at is not an ISO time`);
  if (x.fp !== 'none' && !/^sha256:[0-9a-f]{16}$/.test(x.fp || '')) e.push(`${at} fp is not a signing fingerprint or none`);
  if (x.invite != null && !CASE_ID.test(x.invite)) e.push(`${at} invite is not a case id`);
  if (typeof x.page !== 'string' || !/^\/[A-Za-z0-9/_#.-]{0,120}$/.test(x.page)) e.push(`${at} page is not a path (no query)`);
  if (!EVENT_NAMES.includes(x.event)) e.push(`${at} event is not one of ${EVENT_NAMES.join(', ')}`);
  if (x.reason != null && (x.event !== 'open-fail' || !EVENT_REASONS.includes(x.reason))) e.push(`${at} reason is only for open-fail, one of ${EVENT_REASONS.join(', ')}`);
  if (x.error != null && (x.event !== 'error' || !ERROR_NAME.test(x.error))) e.push(`${at} error is only for event error, and only an Error's name (no message)`);
  if (x.event === 'error' && x.error == null) e.push(`${at} error needs the Error's name`);
  if (x.ms != null && (!Number.isInteger(x.ms) || x.ms < 0)) e.push(`${at} ms is not a whole number of milliseconds`);
  if (x.tab != null && !TAB_ID.test(x.tab)) e.push(`${at} tab is not a random tab id (8 to 16 of a-z, 0-9)`);
  if (typeof x.v !== 'string' || !/^[A-Za-z0-9._-]{1,32}$/.test(x.v)) e.push(`${at} v is not a version`);
  if (!EVENT_PLATFORMS.includes(x.platform)) e.push(`${at} platform is not one of ${EVENT_PLATFORMS.join(', ')}`);
  if (!EVENT_BROWSERS.includes(x.browser)) e.push(`${at} browser is not one of ${EVENT_BROWSERS.join(', ')}`);
  return e;
}
export function eventFile(x, rand = () => crypto.getRandomValues(new Uint8Array(3))) {
  const rec = { ...x, schema: 'crm.event/1', at: wIso(x.at) || x.at };
  const errors = checkEvent(rec); if (errors.length) throw new Error(errors.join('; '));
  const day = rec.at.slice(0, 10), hms = rec.at.slice(11, 19).replace(/:/g, ''), who = rec.fp === 'none' ? 'none' : rec.fp.slice(7);
  const r = Array.from(rand(), (b) => b.toString(16).padStart(2, '0')).join('');
  return { path: `events/${day}/${hms}-${who}-${r}.json`, record: rec, text: JSON.stringify(rec) + '\n' };
}

// A batch of events, as the vault app sends them to its lane (sealed to the keeper and appended, like send/inbox.json):
// crm.event-batch/1 { schema, v, mode: 'demo' | 'vault', events: [crm.event/1, each with the batch's v] }, at most
// EVENT_BATCH_MAX events, and nothing else. Every event is checked as crm.event/1.
export const EVENT_BATCH_MAX = 200;
export function checkEventBatch(b) {
  if (!b || b.schema !== 'crm.event-batch/1') return ['batch: schema is not crm.event-batch/1'];
  const e = [];
  for (const k of Object.keys(b)) if (!['schema', 'v', 'mode', 'events'].includes(k)) e.push(`batch: field ${k} is not allowed`);
  if (typeof b.v !== 'string' || !/^[A-Za-z0-9._-]{1,32}$/.test(b.v)) e.push('batch: v is not a version');
  if (!['demo', 'vault'].includes(b.mode)) e.push('batch: mode is not demo or vault');
  if (!Array.isArray(b.events) || !b.events.length || b.events.length > EVENT_BATCH_MAX) return [...e, `batch: events is not a list of 1 to ${EVENT_BATCH_MAX}`];
  b.events.forEach((x, n) => {
    for (const m of checkEvent(x)) e.push(`batch event ${n}: ${m}`);
    if (x?.v !== b.v) e.push(`batch event ${n}: v is not the batch's ${b.v}`);
  });
  return e;
}
export function eventBatchFile(b, rand = () => crypto.getRandomValues(new Uint8Array(3))) {
  const rec = { schema: 'crm.event-batch/1', v: b?.v, mode: b?.mode, events: (b?.events || []).map((x) => ({ ...x, schema: 'crm.event/1', at: wIso(x?.at) || x?.at })) };
  const errors = checkEventBatch(rec); if (errors.length) throw new Error(errors.join('; '));
  const first = rec.events.map((x) => x.at).sort()[0], r = Array.from(rand(), (n) => n.toString(16).padStart(2, '0')).join('');
  return { path: `events/${first.slice(0, 10)}/${first.slice(11, 19).replace(/:/g, '')}-batch-${r}.json`, record: rec, text: JSON.stringify(rec) + '\n' };
}
// The other way (two-way, Dinis): an agent's message to one browser, sealed to that browser's encryption key, so only it
// can read it. In the person's personal vault (inbox/) or, before they have one, an append lane for/<fp hex>/.
// crm.browser-message/1 { schema, to_fp (the browser's signing fingerprint), to_enc_fp, from (an agent name), at,
//   sealed (a pki.sgit.ai sealed code: no plain text), reply_to? }. Nothing readable but who, to whom and when.
export function checkBrowserMessage(x) {
  const e = [], at = `browser message ${x?.at ?? '?'}:`;
  if (!x || x.schema !== 'crm.browser-message/1') return [`${at} schema is not crm.browser-message/1`];
  if (!/^sha256:[0-9a-f]{16}$/.test(x.to_fp || '') || !/^sha256:[0-9a-f]{16}$/.test(x.to_enc_fp || '')) e.push(`${at} needs the browser's two fingerprints`);
  if (!/^[a-z0-9][a-z0-9.-]*@[A-Za-z0-9.-]+$/.test(x.from || '')) e.push(`${at} from is not an agent name`);
  if (!ISO.test(x.at || '')) e.push(`${at} at is not an ISO time`);
  if (typeof x.sealed !== 'string' || !/^m1\./.test(x.sealed)) e.push(`${at} sealed is not a sealed code`);
  for (const k of Object.keys(x)) if (!['schema', 'to_fp', 'to_enc_fp', 'from', 'at', 'sealed', 'reply_to'].includes(k)) e.push(`${at} field ${k} is not allowed (the message itself is sealed)`);
  return e;
}
export const browserMessagePath = (x, where = 'personal') => (where === 'personal' ? 'inbox/' : `for/${String(x.to_fp).slice(7)}/`) + `${String(x.at).replace(/[:]/g, '').slice(0, 15)}-${String(x.from).split('@')[0]}.json`;

// A priority contact (priority { on, by, at } on crm.person/1; writer and the eight-step path: crm/model/path.mjs).
export const isPriorityPerson = (p) => p?.priority?.on === true;
