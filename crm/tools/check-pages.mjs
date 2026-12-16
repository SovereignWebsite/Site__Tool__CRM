// P1 (cl-2.crm.conductor's plan 2026-12-16__page-folders-and-feedback-loop, approved 17:37 UTC 16 Dec; Dinis Cruz 16:47 UTC:
// "yes to all three, public folders, built in first, feedback vault lane"): one folder per CRM page, crm/pages/<page-id>/,
// holding page.json (crm.page/1), items/<page-id>-NNNN.json (crm.page-item/1: stories, features, bugs, risks, with his
// words and a status) and a generated README.md. This checks them all, refuses anything not fit for a public repository,
// and gives the built-in data (/data/pages.json) the Admin Pages view and the side panel read.
//   node crm/tools/check-pages.mjs            check; exit 1 on any error
//   node crm/tools/check-pages.mjs --write    also write each folder's README.md
//   node crm/tools/check-pages.mjs --json F   also write the built-in data to F
// No dependencies. By cl-2.crm.dev@dinis gen 2, 16 Dec 2026. Apache-2.0.
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const KINDS = ['story', 'feature', 'bug', 'risk'];
export const STATUSES = ['asked', 'accepted', 'building', 'in-review', 'live', 'parked'];
export const SCOPES = ['vault', 'all'];
export const LINK_KINDS = ['task', 'request', 'patch', 'commit', 'pr', 'review', 'feedback'];
export const URL_HOSTS = ['github.com', 'crm.tool.sovereignweb.site', 'gmail.google.tool.sovereignweb.site'];
const PAGE_ID = /^[a-z][a-z0-9-]{1,30}$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/;
// Who may be named: Dinis Cruz, and agents by their names (role@dinis, a.role@SovereignWebsite.dinis).
const AGENT = /^[a-z0-9][a-z0-9.-]*@(?:SovereignWebsite\.)?dinis$/;
// P1-2 (crm.security): an agent name ends there, so jo@dinis.example.org is not stripped to ".example.org".
const AGENT_IN_TEXT = /\b[a-z0-9][a-z0-9.-]*@(?:SovereignWebsite\.)?dinis(?![\w-]|\.[A-Za-z])/g;
const who = (s) => s === 'Dinis Cruz' || AGENT.test(String(s || ''));

// Public-safe: the folders are in a public repository, so words about the CRM only. Machine checks for what a machine can
// see; a company or person from a vault cannot be seen this way, and stays crm.workflow's rule (crm.security spot-checks).
export const REFUSE = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/, 'an email address'],
  [/sgit_|-----BEGIN|PRIVATE KEY|ghp_[A-Za-z0-9]|github_pat_|xox[bpa]-|\bsk-[A-Za-z0-9]{16}/i, 'a key or token'],
  [/[A-Za-z0-9-]{4,}:[a-z0-9]{8,32}\b/, 'something shaped like a vault key'],
  [/\bvaults?\s+(?=[a-z]*\d)[a-z0-9]{8}\b/i, 'a vault id (say "the feedback vault", not its id)'], // ids mix letters and digits
  [/\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}/, 'a phone number'],
  [/[<>]|javascript:/i, 'markup (plain text only)'],
];
const safe = (v) => { const s = String(v ?? '').replace(AGENT_IN_TEXT, ''); for (const [re, what] of REFUSE) if (re.test(s)) return what; return null; };
// P1-1 (crm.security): only the schema's keys, at every level; anything else is refused, and only these are published.
export const KEYS = {
  page: ['schema', 'id', 'title', 'route', 'purpose', 'reads', 'owner', 'workflow'],
  item: ['schema', 'id', 'page', 'kind', 'title', 'text', 'scope', 'status', 'source', 'links', 'updated_at', 'history'],
  source: ['by', 'at', 'where', 'words'], link: ['kind', 'ref', 'url'], history: ['status', 'at', 'by'],
};
const extra = (o, keys) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o).filter((k) => !keys.includes(k)) : []);
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]));
const len = (v, n) => typeof v === 'string' && v.trim() && v.length <= n;

export function checkPage(dir, id, page, { root } = {}) {
  const e = [], at = `crm/pages/${id}/page.json`;
  if (!page || page.schema !== 'crm.page/1') return [`${at}: schema is not crm.page/1`];
  for (const k of extra(page, KEYS.page)) e.push(`${at}: ${k} is not a crm.page/1 field`);
  if (page.id !== id) e.push(`${at}: id ${page.id} is not its folder ${id}`);
  if (!len(page.title, 80)) e.push(`${at}: title missing or longer than 80`);
  if (!len(page.route, 80)) e.push(`${at}: route missing`);
  if (!len(page.purpose, 600)) e.push(`${at}: purpose missing or longer than 600`);
  if (!Array.isArray(page.reads) || page.reads.some((r) => !len(r, 80))) e.push(`${at}: reads is not a list of paths`);
  if (!who(page.owner)) e.push(`${at}: owner is not an agent name`);
  if (page.workflow != null && (!/^crm\/admin\/page-workflows\/[a-z0-9-]+\.json$/.test(page.workflow) || (root && !existsSync(join(root, page.workflow))))) e.push(`${at}: workflow ${page.workflow} is not a page-workflow record`);
  for (const k of ['title', 'route', 'purpose']) { const w = safe(page[k]); if (w) e.push(`${at}: ${k} holds ${w}`); }
  for (const r of page.reads || []) { const w = safe(r); if (w) e.push(`${at}: reads holds ${w}`); }
  return e;
}

export function checkItem(id, file, it) {
  const e = [], at = `crm/pages/${id}/items/${file}`;
  if (!it || it.schema !== 'crm.page-item/1') return [`${at}: schema is not crm.page-item/1`];
  for (const k of extra(it, KEYS.item)) e.push(`${at}: ${k} is not a crm.page-item/1 field`);
  if (it.source != null && (typeof it.source !== 'object' || Array.isArray(it.source))) e.push(`${at}: source is not an object`);
  for (const k of extra(it.source, KEYS.source)) e.push(`${at}: source.${k} is not a field`);
  for (const [i, l] of (Array.isArray(it.links) ? it.links : []).entries()) for (const k of extra(l, KEYS.link)) e.push(`${at}: links[${i}].${k} is not a field`);
  for (const [i, h] of (Array.isArray(it.history) ? it.history : []).entries()) for (const k of extra(h, KEYS.history)) e.push(`${at}: history[${i}].${k} is not a field`);
  if (!new RegExp(`^${id}-\\d{4}$`).test(it.id || '')) e.push(`${at}: id ${it.id} is not ${id}-NNNN`);
  if (`${it.id}.json` !== file) e.push(`${at}: the file name is not its id`);
  if (it.page !== id) e.push(`${at}: page ${it.page} is not its folder ${id}`);
  if (!KINDS.includes(it.kind)) e.push(`${at}: kind is not ${KINDS.join(', ')}`);
  if (!STATUSES.includes(it.status)) e.push(`${at}: status is not ${STATUSES.join(', ')}`);
  if (!SCOPES.includes(it.scope)) e.push(`${at}: scope is not ${SCOPES.join(' or ')}`);
  if (!len(it.title, 120)) e.push(`${at}: title missing or longer than 120`);
  if (!len(it.text, 2000)) e.push(`${at}: text missing or longer than 2000`);
  const s = it.source || {};
  if (!who(s.by)) e.push(`${at}: source.by is not Dinis Cruz or an agent name`);
  if (!TIME.test(s.at || '')) e.push(`${at}: source.at is not a UTC time`);
  if (!len(s.where, 200)) e.push(`${at}: source.where missing`);
  if (s.words != null && !len(s.words, 2000)) e.push(`${at}: source.words longer than 2000`);
  if (!Array.isArray(it.links)) e.push(`${at}: links is not a list`);
  for (const [i, l] of (it.links || []).entries()) {
    if (!LINK_KINDS.includes(l?.kind)) e.push(`${at}: links[${i}].kind is not ${LINK_KINDS.join(', ')}`);
    if (!len(l?.ref, 120)) e.push(`${at}: links[${i}].ref missing`);
    if (l?.url != null) { let u = null; try { u = new URL(l.url); } catch {} if (!u || u.protocol !== 'https:' || !URL_HOSTS.includes(u.hostname)) e.push(`${at}: links[${i}].url is not https on ${URL_HOSTS.join(', ')}`); }
    const w = safe(l?.ref); if (w) e.push(`${at}: links[${i}].ref holds ${w}`);
  }
  if (!TIME.test(it.updated_at || '')) e.push(`${at}: updated_at is not a UTC time`);
  for (const [i, h] of (it.history || []).entries()) {
    if (!STATUSES.includes(h?.status) || !TIME.test(h?.at || '') || !who(h?.by)) e.push(`${at}: history[${i}] needs a status, a UTC time and who`);
  }
  if (it.history != null && !Array.isArray(it.history)) e.push(`${at}: history is not a list`);
  for (const [k, v] of [['title', it.title], ['text', it.text], ['source.where', s.where], ['source.words', s.words]]) { const w = safe(v); if (w) e.push(`${at}: ${k} holds ${w}`); }
  return e;
}

// The README a folder carries, made from its page and items, so it reads well on GitHub too.
export function readme(page, items) {
  const by = (k) => items.filter((x) => x.kind === k);
  const line = (x) => `- **${x.id}** (${x.status}, ${x.scope === 'all' ? 'every CRM' : 'this vault'}): ${x.title}${x.source?.words ? `\n  - "${x.source.words}" (${x.source.by}, ${x.source.at})` : ''}`;
  return [`# ${page.title} (\`${page.route}\`)`, '', page.purpose, '', `Owner: ${page.owner}.${page.workflow ? ` Workflow record: ${page.workflow}.` : ''} Reads: ${page.reads.length ? page.reads.join(', ') : 'nothing from a vault'}.`, '',
    ...['story', 'feature', 'bug', 'risk'].flatMap((k) => { const l = by(k); return l.length ? [`## ${{ story: 'Stories', feature: 'Features', bug: 'Bugs', risk: 'Risks' }[k]}`, '', ...l.map(line), ''] : []; }),
    'Generated by crm/tools/check-pages.mjs --write from page.json and items/. Edit those, not this file.', ''].join('\n');
}

const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return undefined; } };
// Every page folder, checked. ids: the page ids that must each have a folder (the router's list).
export function checkPages(root, { ids = [], write = false } = {}) {
  const base = join(root, 'crm/pages'), errors = [], pages = [];
  const dirs = existsSync(base) ? readdirSync(base).filter((d) => statSync(join(base, d)).isDirectory()).sort() : [];
  for (const id of ids) if (!dirs.includes(id)) errors.push(`crm/pages/${id}/: no folder for this page`);
  for (const id of dirs) {
    if (!PAGE_ID.test(id)) { errors.push(`crm/pages/${id}/: not a page id`); continue; }
    if (ids.length && !ids.includes(id)) errors.push(`crm/pages/${id}/: not a page the CRM has`);
    const dir = join(base, id), page = readJson(join(dir, 'page.json'));
    const pe = checkPage(dir, id, page, { root }); errors.push(...pe);
    const itemDir = join(dir, 'items'), files = existsSync(itemDir) ? readdirSync(itemDir).filter((f) => !f.startsWith('.')).sort() : [];
    const items = [];
    for (const f of files) {
      if (!f.endsWith('.json')) { errors.push(`crm/pages/${id}/items/${f}: only .json items here`); continue; }
      const it = readJson(join(itemDir, f));
      if (it === undefined) { errors.push(`crm/pages/${id}/items/${f}: not JSON`); continue; }
      const ie = checkItem(id, f, it); errors.push(...ie); if (!ie.length) items.push(it);
    }
    if (pe.length) continue;
    const want = readme(page, items), have = existsSync(join(dir, 'README.md')) ? readFileSync(join(dir, 'README.md'), 'utf8') : null;
    if (write) { if (have !== want) writeFileSync(join(dir, 'README.md'), want); } else if (have !== want) errors.push(`crm/pages/${id}/README.md: out of date (run node crm/tools/check-pages.mjs --write)`);
    pages.push({ page, items });
  }
  return { errors, pages };
}

// The built-in data: each page with its items and counts by kind and status, for Admin's Pages view and the side panel.
export function pagesJson(pages) {
  const count = (items, key) => Object.fromEntries([...new Set(items.map((x) => x[key]))].sort().map((k) => [k, items.filter((x) => x[key] === k).length]));
  const item = (x) => ({ ...pick(x, KEYS.item), source: pick(x.source, KEYS.source), links: (x.links || []).map((l) => pick(l, KEYS.link)), ...(x.history ? { history: x.history.map((h) => pick(h, KEYS.history)) } : {}) });
  return { schema: 'crm.pages/1', pages: pages.map(({ page, items }) => ({ ...pick(page, KEYS.page), counts: { kind: count(items, 'kind'), status: count(items, 'status') }, items: items.map(item) })) };
}

// The router's pages (app.js KNOWN_PAGES, less '' and the agent views' 'for') and the pages outside it (P1's table).
export const OUTSIDE_ROUTER = ['admin-team', 'changes', 'requests', 'feedback', 'ask', 'gmail'];
export function routerPages(root) {
  const m = readFileSync(join(root, 'crm/site/app.js'), 'utf8').match(/const KNOWN_PAGES = \[([^\]]*)\]/);
  if (!m) throw new Error('KNOWN_PAGES not found in crm/site/app.js');
  return [...m[1].matchAll(/'([^']*)'/g)].map((x) => x[1]).filter((x) => x && x !== 'for');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const ids = [...routerPages(root), ...OUTSIDE_ROUTER];
  const write = process.argv.includes('--write'), j = process.argv.indexOf('--json');
  const { errors, pages } = checkPages(root, { ids, write });
  if (j > 0 && process.argv[j + 1]) writeFileSync(process.argv[j + 1], JSON.stringify(pagesJson(pages), null, 1) + '\n');
  if (errors.length) { console.log(errors.join('\n')); console.log(`check-pages: ${errors.length} error(s) in ${pages.length} page(s)`); process.exit(1); }
  console.log(`check-pages: ${pages.length} pages, ${pages.reduce((n, p) => n + p.items.length, 0)} items, no errors`);
}
