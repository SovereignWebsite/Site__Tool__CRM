// Build the CRM site's admin and build section and the join guide as static files, from public sources only.
// Writes <out>/data/{team,repos,decisions,requests}.json and the pages admin/, admin/team/, admin/repos/, admin/how/,
// admin/requests/, join/
// (plain HTML, no page script, so the site's CSP needs nothing new), and workshop/ from crm/workshop/ (one same-origin
// script file, no inline script: org-task0061). Copy <out>/ over Site__Tool__CRM site/ to deploy.
//
//   node crm/scripts/build-admin.mjs [--out crm/site-admin] [--tool <Site__Tool__CRM clone, default this one>]
//        [--conductor <Site__Agent__Conductor clone>] [--agents-crm <Site__Agent__CRM clone>]
//        [--legacy <AgentiCCells__Cell__Email clone>] [--gh] [--offline]
//
// Sources, each named on the page with the time it was read:
// - this repository (Site__Tool__CRM, where the CRM's source lives in crm/ since 1 Dec 2026): crm/team/<agent>/agent.json
//   (crm.agent/1) on dev (HEAD) and on every origin/work/crm.* branch, git log and the Agent: trailers of those
//   branches, crm/team/keys/*.json;
// - with --legacy, the same from AgentiCCells__Cell__Email's origin/work/crm.* branches, where the source lived until
//   1 Dec 2026 (history only: nobody works there now);
// - the clones given: their git log and trailers; Site__Agent__Conductor's conductor.crm area (agent.json, decisions/);
//   Site__Agent__CRM's site/factory/index.json and the agent.json files it lists;
// - checks: workflow runs from `gh api` (with --gh, using that session's own access) or else the public GitHub API,
//   unauthenticated; and for each Pages site, its live /version.json and newest release tag against the head of dev,
//   which needs no API at all. Skipped with --offline. No token is read into this script, sent by it or written.
// Session links are left out (SHOW_SESSIONS) until Dinis says yes for this site.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPages, setAdminDrawers } from '../admin/pages.mjs';
import { guideViews } from '../admin/views.mjs';
import { declaredWiring, nameCheck, cleanup } from '../admin/map.mjs';
import { checkExperiment } from '../admin/workshop.mjs';
import { parseRequests, REQUESTS_FILE } from '../admin/requests.mjs'; // the CRM of the CRM (R9): Dinis's requests
import { localRefs } from '../admin/page-records.mjs';
import { checkTeamMember, unsafeSvg } from '../model/crm.mjs';
import { keyRefParts, refsOf, HOME_REPO, newKeyOf } from '../admin/people.mjs';
import { keyCode, qrKey } from '../vendor/pki/v0.2.28/message.js';
import qrcode from '../vendor/qrcode-generator/2.0.4/qrcode.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SHOW_SESSIONS = false; // Dinis has not yet said yes to session links on this site (asked 1 Dec 2026).
const ACTIVE_DAYS = 7;
const CONDUCTOR_AREA = 'site/factory/dinis-cruz/cl-1/conductor.crm';
const TOOL_REPO = 'SovereignWebsite/Site__Tool__CRM';
const LEGACY_REPO = 'AgentiCCells/AgentiCCells__Cell__Email', LEGACY_MAIN = 'origin/work/crm.dev.a';
// An agent replaced by a newer one: left off /admin/team/, kept on the map's cleanup list until its session is archived.
// cl-1.crm.design, 1 Dec 2026: "Please also swap a.crm.design for cl-1.crm.design in the team list."
export const SUPERSEDED = { 'a.crm.design@SovereignWebsite.dinis': 'cl-1.crm.design@SovereignWebsite.dinis' };

// Vaults by id and purpose only, as cl-1.conductor.crm listed them (msg, 1 Dec 2026 11:56 UTC). Others are left out.
export const VAULTS = [
  { id: 'm330f3fd', purpose: 'CRM team: board, decisions and people; non-confidential, may be published' },
  { id: 'yiy6okw9', purpose: 'Our work: agents, projects and synthetic users; non-confidential' },
  { id: 'kg37tfil', purpose: 'Team contacts: non-confidential test vault' },
  { id: 'egw210lk', purpose: 'The demo CRM vault (synthetic)' },
  { id: 'zxehwe8t', purpose: 'The CRM Requests lane (people write requests to the keeper)' },
];

// The workshop's source: { experiments, files }. Files are the .js and .css at crm/workshop/ and in each experiment's
// folder, copied as they are; an experiment.json that does not check stops the build.
const WS_FILE = /^[a-z0-9][a-z0-9-]*\.(js|css)$/; // .js, not .mjs: a server that does not know .mjs sends it as octet-stream, and a module is refused
export function readWorkshop(dir) {
  if (!existsSync(dir)) return { experiments: [], files: {} };
  const experiments = [], files = {};
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.isFile() && WS_FILE.test(e.name)) files[e.name] = readFileSync(join(dir, e.name), 'utf8');
    if (!e.isDirectory() || !existsSync(join(dir, e.name, 'experiment.json'))) continue;
    experiments.push(checkExperiment(JSON.parse(readFileSync(join(dir, e.name, 'experiment.json'), 'utf8')), e.name));
    for (const f of readdirSync(join(dir, e.name)).sort()) if (WS_FILE.test(f)) files[`${e.name}/${f}`] = readFileSync(join(dir, e.name, f), 'utf8');
  }
  return { experiments, files };
}

const git = (cwd, ...a) => { try { return execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };

// /team/ (org-task0090): site/data/team/<id>.json (crm.team-member/1), each checked by the model and named after its id;
// a file that fails is left out and said so. The key comes from the published key file key_ref names in this checkout
// (site/keys/<name>.json): its fingerprints, and a QR picture of the pki.sgit.ai/qr/key/v1 object the CRM reads. A key
// in another repository or in the register is linked to, not read.
// The key's fingerprints and QR from a published key file's JSON: a bundle inside, or the flat pki file (crm/team/keys).
export function keyFromJson(k, file) {
  if (!k || typeof k !== 'object' || /PRIVATE/.test(JSON.stringify(k))) return null;
  const b = typeof k.bundle === 'string' ? (() => { try { return JSON.parse(k.bundle); } catch { return null; } })() : (k.bundle ?? (k.encrypt && k.sign ? k : null));
  if (!b?.encrypt || !b?.sign) return null;
  const text = qrKey({ fp: k.signing_fingerprint, label: b.label || '', code: keyCode(b).code }), qr = qrcode(0, 'M'); qr.addData(text); qr.make();
  const status = typeof k.status === 'string' && /^[a-z][a-z-]{0,19}$/.test(k.status) ? k.status : null;
  return { fp: k.fingerprint || null, signing: k.signing_fingerprint || null, file, status, text, qr: qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) };
}
// This repository's site/keys/ or crm/team/keys/ file, from the checkout.
export function keyFor(site, ref) {
  const r = keyRefParts(ref); if (!r || !r.home || r.path.startsWith('team/')) return null;
  return keyFromJson(readJson(join(site, r.path)), r.path);
}
// Another repository's published key file, read from its dev branch on GitHub (design, 15:07 UTC: every profile's
// Share with me carries the QR). Public files only; skipped with --offline, when the profile keeps its link alone.
export async function remoteKeys(people, { offline = false, get = (u) => fetch(u, { signal: AbortSignal.timeout(10000) }) } = {}) {
  if (offline) return people;
  for (const x of people) {
    if (x.key) continue;
    const r = keyRefParts(x.member.key_ref); if (!r || r.home) continue;
    try { const res = await get(`https://raw.githubusercontent.com/${r.repo}/dev/${r.path}`); if (res.ok) x.key = keyFromJson(await res.json(), `${r.repo}:${r.path}`); } catch { /* the link stays */ }
  }
  return people;
}
// Mark every commit object ({ repo, hash }) found in `roots` with pushed: false when the clone it came from has it on
// no remote branch (this checkout's HEAD before a push). Read with git only; nothing is fetched.
export function markUnpushed(roots, clones) {
  const known = new Map();
  const onRemote = (cwd, hash) => {
    const k = `${cwd}:${hash}`;
    if (!known.has(k)) known.set(k, git(cwd, 'branch', '-r', '--contains', hash) !== '');
    return known.get(k);
  };
  const walk = (o, repo) => { // repo: the nearest one named above, for a commit that does not name its own
    if (Array.isArray(o)) { o.forEach((x) => walk(x, repo)); return; }
    if (!o || typeof o !== 'object') return;
    const here = typeof o.repo === 'string' ? o.repo : repo;
    if (typeof o.hash === 'string' && /^[0-9a-f]{7,40}$/.test(o.hash)) {
      const cwd = clones[String(here || '').split('/').pop()];
      if (cwd && !onRemote(cwd, o.hash)) o.pushed = false;
    }
    Object.values(o).forEach((x) => walk(x, here));
  };
  roots.forEach((r) => walk(r, null));
}
// Each profile's ref and source links, asked once each (HEAD): one that does not answer 2xx or 3xx is shown as text and
// logged, so a profile's bad ref never turns the deploy red (keeper (2), 15:13 UTC). Skipped with --offline, when every
// link is kept and tools/check.sh's link check reports a bad one before it lands.
// Does an address answer? A 4xx other than 429 is a clear no; an error, a 429 or a 5xx is asked again (three tries,
// a pause between), and only then counted as a no: a busy moment must not turn a good link into text.
async function answers(u, head, wait) {
  for (let i = 0; i < 4; i++) {
    try { const st = (await head(u)).status; if (st < 400) return true; if (![403, 429].includes(st) && st < 500) return false; } catch { /* asked again */ }
    if (i < 3) await wait(1500 * 2 ** i); // GitHub answers a burst of unauthenticated requests with 403 or 429: back off
  }
  return false;
}
// A file on GitHub is asked for on raw.githubusercontent.com (a lighter page, the same answer: there or not); a file in
// this repository is looked up in the checkout instead, with no request at all (keeper (2), 15:31 UTC).
const BLOB = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/blob\/dev\/(.+)$/;
const COMMIT = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/commit\/([0-9a-f]{7,40})$/;
export async function deadRefs(people, { offline = false, log = (s) => console.error(s), head = (u) => fetch(u, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(10000) }), wait = (ms) => new Promise((r) => setTimeout(r, ms)), local = () => null, localCommit = () => null, pace = 300 } = {}) {
  // This repository's commits are looked up in the checkout even offline (git only, nothing asked): a commit no remote
  // branch holds is not pushed, and stays text (cl-4.crm.design, 3 Dec 2026). One the clone does not have (shallow) is
  // unknown here, so it is asked like any other address online, and shown as text offline. Everything else is asked
  // only online.
  const seen = new Map();
  for (const x of people) {
    x.dead = [];
    for (const u of refsOf(x.member)) {
      if (!seen.has(u)) {
        const c = COMMIT.exec(u), b = BLOB.exec(u);
        const here = c && c[1] === HOME_REPO ? localCommit(c[2]) : b && b[1] === HOME_REPO ? local(decodeURIComponent(b[2])) : null;
        if (here !== null) seen.set(u, here);
        // Offline, another repository's commit cannot be checked (a private or deleted repository answers 404, and
        // tools/check.sh then fails), so it stays text; online it is asked like any address (keeper, 13:41 UTC).
        else if (offline) seen.set(u, c ? 'unchecked' : true);
        else { seen.set(u, await answers(b ? `https://raw.githubusercontent.com/${b[1]}/dev/${b[2]}` : u, head, wait)); await wait(pace); }
      }
      const ok = seen.get(u);
      if (ok !== true && !x.dead.includes(u)) { x.dead.push(u); log(`team: ${x.member.id}: ${u} ${ok === 'unchecked' ? 'not checked offline' : 'does not answer'}, shown as text`); }
    }
  }
  return people;
}
// Each site/keys/*.json for newKeyOf (people.mjs): when it was added, from git only (the commit that added it), its own
// status, and its own "replaces" (the key file it replaces). In a shallow clone the first commit seen would read as
// adding every file, so no date is given there; nor for a file not yet committed. Never a date made up.
// superseded_by names a key file (site/keys/<name>.json) or an agent (<name>@<owner>, whose key is site/keys/<name>.json);
// either way only a file that is there counts.
function successorFile(dir, v) {
  if (typeof v !== 'string') return null;
  const m = /^site\/keys\/([a-z0-9][a-z0-9.-]*)\.json$/.exec(v) || /^([a-z0-9][a-z0-9.-]*)(?:@[A-Za-z0-9.-]+)?$/.exec(v);
  return m && existsSync(join(dir, `${m[1]}.json`)) ? `site/keys/${m[1]}.json` : null;
}
export function keyDates(site) {
  const dir = join(site, 'site/keys'); if (!existsSync(dir)) return [];
  const full = git(site, 'rev-parse', '--is-shallow-repository') === 'false';
  return readdirSync(dir).filter((f) => /^[a-z0-9][a-z0-9.-]*\.json$/.test(f)).sort().map((f) => {
    const k = readJson(join(dir, f)) || {}, added = full ? git(site, 'log', '--diff-filter=A', '--format=%cI', '-1', '--', `site/keys/${f}`) : '';
    return { file: `site/keys/${f}`, added: added ? new Date(added).toISOString().replace(/\.\d+Z$/, 'Z') : null,
      status: typeof k.status === 'string' ? k.status : null, replaces: typeof k.replaces === 'string' && /^site\/keys\/[a-z0-9][a-z0-9.-]*\.json$/.test(k.replaces) ? k.replaces : null,
      superseded_by: successorFile(dir, k.superseded_by) };
  });
}
// Every published key in this repository's site/keys/ that no profile's key_ref names: an agent each, named after its
// file, so /team/keys.json carries a new agent's key as soon as it lands (teamKeys). keys: keyDates, for replaced_by.
export function siteKeys(site, people, keys = []) {
  const dir = join(site, 'site/keys'); if (!existsSync(dir)) return [];
  const named = new Set(people.map((x) => keyRefParts(x.member.key_ref)).filter((r) => r?.home).map((r) => r.path));
  return readdirSync(dir).filter((f) => /^[a-z0-9][a-z0-9.-]*\.json$/.test(f) && !named.has(`site/keys/${f}`)).sort().flatMap((f) => {
    const id = f.slice(0, -'.json'.length), key = keyFromJson(readJson(join(dir, f)), `site/keys/${f}`);
    if (!key) return [];
    const m = { id, name: id, kind: 'agent', key_ref: `site/keys/${f}` };
    return [{ ...m, key: addedOf(key, keys), newKey: newKeyOf(m, keys) }];
  });
}
const addedOf = (key, keys) => key ? { ...key, added: (keys || []).find((k) => k.file === key.file)?.added || null } : key;
export const withNewKeys = (people, keys) => people.map((x) => ({ ...x, key: addedOf(x.key, keys), newKey: newKeyOf(x.member, keys) }));
export function readPeople(site, log = (s) => console.error(s)) {
  const dir = join(site, 'site/data/team'); if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().flatMap((f) => {
    const m = readJson(join(dir, f)), errs = m ? checkTeamMember(m) : ['not JSON'];
    if (!errs.length && `${m.id}.json` !== f) errs.push(`named ${f}, not after its id`);
    // An agent's picture (picture { file, alt, text }): there, and no script in it (the model's unsafeSvg), or the profile is left out.
    if (!errs.length && m.picture) { const pf = join(dir, m.picture.file); if (!existsSync(pf)) errs.push(`picture ${m.picture.file} is not there`); else if (unsafeSvg(readFileSync(pf, 'utf8'))) errs.push(`picture ${m.picture.file} holds script: refused`); }
    if (errs.length) { log(`team: site/data/team/${f} left out: ${errs.join('; ')}`); return []; }
    return [{ member: m, key: keyFor(site, m.key_ref) }];
  });
}

// Where a clone stands against the remote's dev (full commit ids): in step, behind, ahead (local commits not pushed) or
// diverged. A remote commit the clone does not have means behind (or diverged): either way, pull first.
export function cloneState(cwd, head, remote) {
  if (!cwd || !head || !remote || head === remote) return { state: 'in step' };
  const short = (c) => c.slice(0, 7);
  const isAncestor = (a, b) => { try { execFileSync('git', ['merge-base', '--is-ancestor', a, b], { cwd, stdio: 'ignore' }); return true; } catch { return false; } };
  const known = (() => { try { execFileSync('git', ['cat-file', '-e', `${remote}^{commit}`], { cwd, stdio: 'ignore' }); return true; } catch { return false; } })();
  if (known && isAncestor(remote, head)) {
    const n = Number(git(cwd, 'rev-list', '--count', `${remote}..${head}`) || 0);
    return { state: 'ahead', ahead: n, note: `the clone was ${n} commit${n === 1 ? '' : 's'} ahead of origin dev (${short(remote)}), not yet pushed`, warning: `(${short(head)}) is ${n} commit${n === 1 ? '' : 's'} ahead of origin dev (${short(remote)}): the page shows work that is not pushed or live; push first, or build from origin dev` };
  }
  if (known && !isAncestor(head, remote)) return { state: 'diverged', note: `the clone had diverged from origin dev (${short(remote)})`, warning: `(${short(head)}) has diverged from origin dev (${short(remote)}): rebase on it and build again` };
  return { state: 'behind', note: `the clone was behind origin dev (${short(remote)})`, warning: `(${short(head)}) is behind origin dev (${short(remote)}): pull it and build again` };
}

// Text from other agents' files is public already, but the page never carries session links or email addresses.
// f19-1 (crm.security, 03:16 UTC 16 Dec): vault ids in prose become "[vault id]" on the public pages: the build's own
// known ids, and any eight-character id (lower case and digits, with a digit) within a few words of "vault".
export function scrubVaultIds(t, known = VAULTS.map((v) => v.id)) {
  let out = String(t || '');
  for (const id of known) out = out.split(id).join('[vault id]');
  return out.replace(/\b(vaults?\b[^.;:]{0,40}?)\b(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{8}\b/gi, '$1[vault id]')
    .replace(/\b(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{8}\b(?=[^.;:]{0,20}\bvault)/gi, '[vault id]');
}
// f19-2: a line Admin publishes from an agent's own files must hold no address (beyond the agent-name form, which scrub
// keeps) and nothing key-shaped. The build fails rather than publish one.
const KEY_SHAPED = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b[km]1\.[A-Za-z0-9_.-]{60,}|sgit_private_|\b[a-z0-9]{24,}:[a-z0-9]{8}\b/;
export function publicLineProblems(s) {
  const t = String(s || ''), out = [];
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z0-9.-]+/.test(t.replace(/[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)*dinis\b/g, ''))) out.push('an address');
  if (KEY_SHAPED.test(t)) out.push('something key-shaped');
  return out;
}

// f19 (PR #6's Admin review, 16 Dec 2026): what a decision asks, read from its public record in Site__Agent__Conductor
// (the fields cl-1.conductor.crm writes: **What it is.**, **Options** (a list), **Recommendation:**, **Blocked:**,
// **Answer it**). Each scrubbed (sessions, addresses) and cut at 600 characters; missing fields are left out.
export function decisionDetail(text) {
  const cut = (x) => { const t = scrubVaultIds(scrub(String(x || '').replace(/\s+/g, ' ').trim())); return t.length > 600 ? t.slice(0, 599) + '…' : t; };
  const field = (re) => { const m = String(text).match(re); return m ? cut(m[1]) : ''; };
  const what = field(/^\*\*What it is\.?\*\*:?\s*([^\n]+(?:\n(?!\s*\n|\*\*)[^\n]+)*)/m);
  const optBlock = (String(text).match(/^\*\*Options:?\*\*:?\s*\n((?:\s*(?:[-*]|\d+\.)\s+[^\n]+\n?)+)/m) || [])[1] || '';
  const options = optBlock.split('\n').map((l) => l.replace(/^\s*(?:[-*]|\d+\.)\s+/, '')).filter(Boolean).slice(0, 8).map(cut);
  const out = { what, options, recommendation: field(/^\*\*Recommendation:?\*\*:?\s*([^\n]+)/m), blocks: field(/^\*\*Blocked:?\*\*:?\s*([^\n]+)/m), answer: field(/^\*\*Answer it\*\*\s*([^\n]+)/m) };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => (Array.isArray(v) ? v.length : v)));
}

export function scrub(s) {
  return String(s ?? '')
    .replace(/https?:\/\/claude\.ai\/code\/session_[A-Za-z0-9]+/g, '[session]')
    .replace(/\bsession_[A-Za-z0-9]{10,}\b/g, '[session]')
    .replace(/[A-Za-z0-9._%+-]+@(?![A-Za-z0-9-]+\.dinis\b|AgentiCCells\b)[A-Za-z0-9-]+\.[A-Za-z0-9.-]+/g, '[address]');
}

const SEP = '\u001f';
// The last n commits of a ref: hash, time, subject, Agent: trailer (the final paragraph, as Signers reads it).
export function commits(cwd, ref, n = 5) {
  const out = git(cwd, 'log', `-${n}`, `--format=%h${SEP}%cI${SEP}%s${SEP}%(trailers:key=Agent,valueonly,separator=%x2C)`, ref);
  return out ? out.split('\n').map((l) => { const [hash, time, subject, agent] = l.split(SEP); return { hash, time, subject: scrub(subject), agent: (agent || '').trim() || null }; }) : [];
}
// Who pushes: the Agent: trailers of the branch's own line (first parent), so commits merged in from helpers do not count.
export function commitsFirstParent(cwd, ref, n) {
  const out = git(cwd, 'log', '--first-parent', `-${n}`, `--format=%(trailers:key=Agent,valueonly,separator=%x2C)`, ref);
  return out ? out.split('\n').map((agent) => ({ agent: agent.trim() || null })) : [];
}
const pushers = (cwd, ref) => [...new Set(commitsFirstParent(cwd, ref, 30).map((c) => c.agent).filter(Boolean).flatMap((a) => a.split(',').map((x) => x.trim())))];

// One label per account, whatever the source calls it ("cl-1", "cl-1 (account A)", "account-a", "C").
export function account(s) {
  const t = String(s || '').toLowerCase();
  if (/cl-1|account[- ]?a\b|^a$/.test(t)) return 'A (cl-1)';
  if (/cl-2|account[- ]?b\b|^b$/.test(t)) return 'B (cl-2)';
  if (/account[- ]?c\b|^c$/.test(t)) return 'C';
  return s ? String(s) : null;
}

function normaliseWaiting(w) {
  if (!w) return [];
  const cap = (x) => { const t = scrubVaultIds(scrub(x)); return t.length > 600 ? t.slice(0, 599) + '…' : t; }; // f19-2: the same scrub and a 600 cap
  return (Array.isArray(w) ? w : [w]).map((x) => (typeof x === 'string' ? { what: cap(x) } : { what: cap(x.what), who: scrub(x.who || ''), since: x.since || null }));
}

// One agent card from any agent.json shape in use (crm.agent/1, Site__Agent__* areas, crm.dev.a's agent.area/1).
export function agentCard(j, source, extra = {}) {
  const name = j.name && j.name.includes('@') ? j.name : j.agent || j.name;
  const card = {
    name, account: account(j.account || extra.account), role: scrub(j.role || ''), state: scrub(j.state || 'not stated'),
    reports_to: j.reports_to || null, updated: j.updated || null, waiting_on: normaliseWaiting(j.waiting_on),
    key: j.key ? { fingerprint: j.key.fingerprint || null, signing_fingerprint: j.key.signing_fingerprint || null } : null,
    repos: Array.isArray(j.repos) ? j.repos.filter((r) => r && r.repo).map((r) => ({ repo: r.repo, branch: r.branch || null })) : [], source, commits: [],
    wired: declaredWiring(j), has_session: Boolean(j.session), in_crm_team: /crm\/team\//.test(source),
  };
  if (SHOW_SESSIONS && j.session) card.session = j.session;
  return card;
}

const ago = (iso, now) => (iso ? (now - Date.parse(iso)) / 86400000 : Infinity);

// Workflow runs for a repository, newest first, from the first source that answers:
// 1. `gh api` when --gh is given and gh is installed (it uses whatever access that session already has; nothing is
//    read into this script, written or printed); 2. the public GitHub API, unauthenticated. null when neither answers.
async function workflowRuns(repo, { offline, useGh }) {
  if (offline) return { runs: null, why: 'built offline' };
  const shape = (list, via) => ({ via, runs: list.map((x) => ({ workflow: x.name, branch: x.head_branch, commit: (x.head_sha || '').slice(0, 7), state: x.conclusion || x.status, time: x.updated_at, url: x.html_url })) });
  if (useGh) {
    try {
      const out = execFileSync('gh', ['api', `repos/${repo}/actions/runs?per_page=40`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000 });
      return shape(JSON.parse(out).workflow_runs || [], 'gh api');
    } catch {}
  }
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/actions/runs?per_page=40`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'crm-admin-build' }, signal: AbortSignal.timeout(6000) });
    if (r.ok) return shape((await r.json()).workflow_runs || [], 'public GitHub API');
    return { runs: null, why: `GitHub API answered ${r.status}` };
  } catch { return { runs: null, why: 'GitHub API did not answer' }; }
}

// Deploy evidence that needs no API: the live site's /version.json (its version, commit and run) and the newest release
// tag (pages.yml tags each commit it deployed), compared with the head of dev.
export function deployState({ live, tag, head, headTime, now }) {
  if (!live && !tag) return null;
  const deployed = live?.commit || tag?.commit || null;
  const atHead = deployed && head && head.startsWith(deployed.slice(0, 7));
  const minutes = headTime ? (now - Date.parse(headTime)) / 60000 : Infinity;
  const state = atHead ? 'live at the head of dev' : minutes < 15 ? 'deploying the latest push' : 'the latest push is not live (its checks may have failed)';
  return { state, version: live?.version || tag?.name || null, commit: deployed ? deployed.slice(0, 7) : null, run: live?.run || null, built: live?.built_at || null };
}

async function liveVersion(host, offline) {
  if (offline || !host) return null;
  try { const r = await fetch(`https://${host}/version.json`, { signal: AbortSignal.timeout(6000) }); return r.ok ? await r.json() : null; } catch { return null; }
}
function lastTag(repo, offline) {
  if (offline) return null;
  const out = git(ROOT, 'ls-remote', '--tags', `https://github.com/${repo}.git`, 'v*');
  const tags = out.split('\n').filter(Boolean).map((l) => { const [commit, ref] = l.split('\t'); return { commit, name: ref.replace('refs/tags/', '') }; })
    .filter((t) => /^v\d+\.\d+\.\d+$/.test(t.name));
  const n = (t) => t.name.slice(1).split('.').map(Number);
  tags.sort((a, b) => { const x = n(a), y = n(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
  return tags.pop() || null;
}

// The checks for one branch: its newest runs (one per workflow) and, for a Pages site, whether dev is live.
export function checksFor(all, branch, deploy) {
  const runs = [];
  for (const r of all.runs || []) if (r.branch === branch && !runs.some((x) => x.workflow === r.workflow)) runs.push(r);
  if (!runs.length && !deploy) return all.runs ? { state: 'no workflow runs on this branch' } : { state: 'not read', why: `${all.why}; no live version.json or release tag either` };
  return { via: runs.length ? all.via : null, runs: runs.slice(0, 3), deploy: deploy || null, why: runs.length ? null : all.why || null };
}

export async function buildAdmin({ out = join(ROOT, 'crm/site-admin'), tool, conductor, agentsCrm, legacy, offline = false, useGh = false, now = Date.now() } = {}) {
  const read = new Date(now).toISOString().slice(0, 16) + 'Z';
  const site = tool || ROOT; // Site__Tool__CRM: dev is its HEAD; helpers' branches are origin/work/crm.*
  const siteHead = git(site, 'rev-parse', '--short', 'HEAD');
  const helperRefs = (cwd) => git(cwd, 'for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin/work/crm.*').split('\n').filter(Boolean);
  const branches = helperRefs(site);
  const legacyBranches = legacy ? helperRefs(legacy) : [];

  // Agents: crm/team/<name>/agent.json on dev and every CRM branch (the newest "updated" wins), then the agent sites.
  const agents = new Map();
  const put = (card) => {
    const k = card.name; const old = agents.get(k);
    if (!old) { agents.set(k, card); return; }
    // Each source adds what it knows: a session or wiring recorded anywhere counts; the newest file wins the rest.
    const merged = (card.updated || '') > (old.updated || '') ? { ...old, ...card } : { ...card, ...old };
    merged.has_session = old.has_session || card.has_session;
    merged.in_crm_team = Boolean(old.in_crm_team || card.in_crm_team);
    merged.wired = (merged.wired && merged.wired.length) ? merged.wired : (old.wired?.length ? old.wired : card.wired);
    agents.set(k, merged);
  };
  const teamFiles = (cwd, ref, label) => {
    for (const p of git(cwd, 'ls-tree', '-r', '--name-only', ref, 'crm/team/').split('\n').filter((x) => x.endsWith('/agent.json'))) {
      const j = (() => { try { return JSON.parse(git(cwd, 'show', `${ref}:${p}`)); } catch { return null; } })();
      if (j && (j.name || j.agent)) put(agentCard(j, `${label} ${p}`));
    }
  };
  teamFiles(site, 'HEAD', 'Site__Tool__CRM dev');
  for (const b of branches) teamFiles(site, b, `Site__Tool__CRM ${b.replace('origin/', '')}`);
  for (const b of legacyBranches) teamFiles(legacy, b, `AgentiCCells__Cell__Email (legacy) ${b.replace('origin/', '')}`);
  // crm.dev.a's area (agent.area/1), the CRM's first keeper, kept as history.
  const old = (() => { try { return JSON.parse(git(site, 'show', 'HEAD:crm/handover/agent.json')); } catch { return null; } })();
  if (old?.name && !agents.has(old.name)) put(agentCard({ ...old, account: 'A (cl-1)' }, 'Site__Tool__CRM dev crm/handover/agent.json'));
  const decisions = [];
  if (conductor && existsSync(join(conductor, CONDUCTOR_AREA, 'agent.json'))) {
    const c = readJson(join(conductor, CONDUCTOR_AREA, 'agent.json'));
    const src = `Site__Agent__Conductor ${git(conductor, 'rev-parse', '--short', 'HEAD')} ${CONDUCTOR_AREA}/agent.json`;
    put(agentCard({ ...c, reports_to: 'Dinis Cruz', repos: [{ repo: 'SovereignWebsite/Site__Agent__Conductor', branch: 'dev' }, { repo: TOOL_REPO, branch: 'dev' }] }, src));
    // Helpers conductor.crm lists but which have not yet written crm/team/<name>/: shown from its record.
    for (const t of c.team || []) put(agentCard({ agent: t.agent, account: 'cl-1', role: t.role, state: t.state || 'not stated', reports_to: 'cl-1.conductor.crm@SovereignWebsite.dinis', branch: t.branch, repo: t.repo, session: t.session }, `${src} (team list)`));
    const dir = join(conductor, CONDUCTOR_AREA, 'decisions');
    for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => x.endsWith('.md')).sort() : []) {
      const text = readFileSync(join(dir, f), 'utf8');
      const m = text.match(/^# Decision:\s*(.+)$/m);
      if (!m) continue; // plans and notes are not decisions
      const rel = `${CONDUCTOR_AREA}/decisions/${f}`;
      const since = git(conductor, 'log', '--diff-filter=A', '--format=%cI', '--', rel).split('\n').pop() || git(conductor, 'log', '-1', '--format=%cI', '--', rel);
      const decided = /^##\s*Decided\b/im.test(text);
      const due = (text.match(/^\*\*Due:?\*\*:?\s*(\d{4}-\d{2}-\d{2})/im) || [])[1] || null;
      decisions.push({ ...decisionDetail(text), id: f.replace(/\.md$/, ''), last_changed: git(conductor, 'log', '-1', '--format=%cI', '--', rel) || null, url: `https://github.com/SovereignWebsite/Site__Agent__Conductor/blob/dev/${rel}`, title: scrubVaultIds(scrub(m[1].trim())), decides: 'Dinis Cruz', blocked: 'cl-1.conductor.crm', since: since || null, due, state: decided ? 'decided' : 'open', source: `Site__Agent__Conductor ${rel}` });
    }
  }
  if (agentsCrm && existsSync(join(agentsCrm, 'site/factory/index.json'))) {
    const idx = readJson(join(agentsCrm, 'site/factory/index.json'));
    const head = git(agentsCrm, 'rev-parse', '--short', 'HEAD');
    for (const o of idx?.owners || []) for (const a of o.accounts || []) for (const g of a.agents || []) {
      const p = join(agentsCrm, 'site', g.agent_json || '');
      const j = readJson(p);
      const account = (a.account || '').replace(/^account-/, '').toUpperCase();
      if (j) put(agentCard({ ...j, account: j.account || account }, `Site__Agent__CRM ${head} site${g.agent_json}`));
      else put(agentCard({ agent: g.agent, role: g.role, account }, `Site__Agent__CRM ${head} site/factory/index.json`));
    }
  }

  // Latest commits per agent, from the repositories read here, matched on the Agent: trailer.
  const logs = [];
  for (const b of branches) logs.push(...commits(site, b, 40).map((c) => ({ ...c, repo: 'Site__Tool__CRM', branch: b.replace('origin/', '') })));
  for (const b of legacyBranches) logs.push(...commits(legacy, b, 40).map((c) => ({ ...c, repo: 'AgentiCCells__Cell__Email', branch: b.replace('origin/', '') })));
  for (const [cwd, repo] of [[site, 'Site__Tool__CRM'], [conductor, 'Site__Agent__Conductor'], [agentsCrm, 'Site__Agent__CRM']]) if (cwd) logs.push(...commits(cwd, 'HEAD', 40).map((c) => ({ ...c, repo, branch: 'dev' })));
  const seen = new Set();
  for (const card of agents.values()) {
    card.commits = logs.filter((c) => c.agent && c.agent.split(',').map((x) => x.trim()).includes(card.name))
      .sort((x, y) => (y.time > x.time ? 1 : -1)).filter((c) => { const k = card.name + c.hash; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 5);
    const last = [card.commits[0]?.time, card.updated].filter(Boolean).sort().pop() || null;
    card.last_activity = last;
    card.active = ago(last, now) <= ACTIVE_DAYS;
  }
  // Where each agent's signed commits sit: the first-parent line of each branch read (merged-in commits do not count).
  const fp = [];
  const fpOf = (cwd, ref, repo, branch) => { const out = git(cwd, 'log', '--first-parent', '-80', `--format=%(trailers:key=Agent,valueonly,separator=%x2C)`, ref); for (const l of out.split('\n')) for (const a of l.split(',').map((x) => x.trim()).filter(Boolean)) fp.push({ agent: a, at: `${repo}@${branch}` }); };
  // A helper branch counts only its commits not yet on dev: they all start from it.
  for (const b of branches) fpOf(site, `HEAD..${b}`, 'Site__Tool__CRM', b.replace('origin/', ''));
  for (const b of legacyBranches) fpOf(legacy, b === LEGACY_MAIN ? b : `${LEGACY_MAIN}..${b}`, 'AgentiCCells__Cell__Email', b.replace('origin/', ''));
  for (const [cwd, repo] of [[site, 'Site__Tool__CRM'], [conductor, 'Site__Agent__Conductor'], [agentsCrm, 'Site__Agent__CRM']]) if (cwd) fpOf(cwd, 'HEAD', repo, 'dev');
  // Session status and the repositories each session was started with (crm/team/sessions.json, read from the owner's
  // account; no ids or links). An agent not in it shows "not checked".
  const sessions = readJson(join(ROOT, 'crm/team/sessions.json'));
  for (const card of agents.values()) {
    const s = sessions?.sessions?.find((x) => x.agent === card.name);
    card.session_status = s ? s.status : null;
    card.session_started_with = s ? s.started_with : [];
    card.session_branch = s ? s.branch : null;
  }
  for (const [o, n] of Object.entries(SUPERSEDED)) if (agents.has(o) && agents.has(n)) agents.get(o).superseded_by = n;
  for (const card of agents.values()) {
    card.pushed = [...new Set(fp.filter((x) => x.agent === card.name).map((x) => x.at))];
    card.name_check = nameCheck(card.name, card.role, card.account);
  }

  // Keys published in this repository (crm/team/keys/), matched to agents by name.
  const keyDir = join(ROOT, 'crm/team/keys');
  for (const f of readdirSync(keyDir).filter((x) => x.endsWith('.json'))) {
    const k = readJson(join(keyDir, f));
    const card = k?.agent && agents.get(k.agent);
    if (card && !card.key) card.key = { fingerprint: k.fingerprint, signing_fingerprint: k.signing_fingerprint };
    if (card) card.key_file = `crm/team/keys/${f}`;
  }

  // Repositories wired to the CRM. Site__Tool__CRM first: dev (the live site and the CRM's source), then each helper's
  // work/crm.* branch there.
  const repos = [];
  const siteRuns = await workflowRuns(TOOL_REPO, { offline, useGh });
  const purposes = { 'work/crm.vault-app': 'helper: the CRM vault as an app', 'work/crm.llm': 'helper: the Ask panel and models', 'work/crm.onboarding': 'helper: onboarding and invites', 'work/crm.admin-dev': 'helper: this admin section and the join guide' };
  const helperRows = (cwd, repo, refs, base, legacyNote) => {
    for (const b of refs) {
      const name = b.replace('origin/', '');
      const last = commits(cwd, b, 1)[0] || null;
      const main = b === base;
      const range = main ? b : `${base}..${b}`;
      const ahead = main ? null : Number(git(cwd, 'rev-list', '--count', range) || 0);
      repos.push({ repo, branch: name, purpose: legacyNote ? `${legacyNote}${purposes[name] ? `; was ${purposes[name]}` : ''}` : purposes[name] || 'CRM work branch', visibility: 'public', last, ahead, ahead_of: main ? null : (base === 'HEAD' ? 'dev' : base.replace('origin/', '')), pushers: pushers(cwd, range), active: ago(last?.time, now) <= ACTIVE_DAYS, ci: legacyNote ? { state: 'legacy: not read' } : checksFor(siteRuns, name, null), source: `git, read ${read}` });
    }
  };
  for (const [cwd, repo, purpose, host] of [[site, TOOL_REPO, "the live site, crm.tool.sovereignweb.site (Pages from dev), and the CRM's source in crm/: only cl-1.conductor.crm merges here and deploys", 'crm.tool.sovereignweb.site'], [conductor, 'SovereignWebsite/Site__Agent__Conductor', "conductor.crm's area: state, decisions, team", 'conductor.agents.sovereignweb.site'], [agentsCrm, 'SovereignWebsite/Site__Agent__CRM', "account C's CRM agents and the explainers (crm.agents.sovereignweb.site)", 'crm.agents.sovereignweb.site']]) {
    const last = cwd ? commits(cwd, 'HEAD', 1)[0] : null;
    const head = cwd ? git(cwd, 'rev-parse', 'HEAD') : null;
    // A clone that is not at the remote's dev gives a wrong page: say so, here and on the page. Behind: pull and build
    // again. Ahead: commits not yet pushed are on the page as if live (cl-1.conductor.crm, 1 Dec 2026: yes to this warning).
    const remote = !cwd || offline ? null : (git(ROOT, 'ls-remote', `https://github.com/${repo}.git`, 'refs/heads/dev').split('\t')[0] || null);
    const clone = cloneState(cwd, head, remote);
    if (clone.warning) console.warn(`warning: the ${repo} clone ${clone.warning}`);
    const deploy = deployState({ live: await liveVersion(host, offline), tag: lastTag(repo, offline), head, headTime: last?.time, now });
    const ci = checksFor(repo === TOOL_REPO ? siteRuns : await workflowRuns(repo, { offline, useGh }), 'dev', deploy);
    repos.push({ repo, branch: 'dev', purpose, host, visibility: 'public', last, pushers: cwd ? pushers(cwd, 'HEAD') : [], active: ago(last?.time, now) <= ACTIVE_DAYS, ci, source: cwd ? `git, read ${read}${clone.note ? `; ${clone.note}` : ''}` : 'not read' });
    if (repo === TOOL_REPO && cwd) helperRows(cwd, TOOL_REPO, branches, 'HEAD', null);
  }
  if (legacy) helperRows(legacy, LEGACY_REPO, legacyBranches, LEGACY_MAIN, 'legacy: where the CRM\'s source lived until 1 Dec 2026; nobody works here now');

  const team = { schema: 'crm.admin.team/1', read, from: `Site__Tool__CRM ${siteHead}`, sessions_shown: SHOW_SESSIONS, agents: [...agents.values()].sort((a, b) => (a.account || 'z').localeCompare(b.account || 'z') || a.name.localeCompare(b.name)) };
  const reposOut = { schema: 'crm.admin.repos/1', read, active_days: ACTIVE_DAYS, repos, vaults: VAULTS };
  const decisionsOut = { schema: 'crm.admin.decisions/1', read, about: 'Open decisions: title, who decides and who waits, and what each asks (from its public record, scrubbed; vault ids hidden).', decisions };
  // f19-2: nothing Admin publishes from agents' files or decision records may hold an address or anything key-shaped.
  const bad = [
    ...team.agents.flatMap((a) => (a.waiting_on || []).map((w) => [`${a.name}'s waiting_on`, w.what])),
    ...decisions.flatMap((d) => [d.title, d.what, d.recommendation, d.blocks, d.answer, ...(d.options || [])].map((x) => [`decision ${d.id}`, x])),
  ].flatMap(([where, x]) => publicLineProblems(x).map((p) => `${where}: ${p}`));
  if (bad.length) throw new Error(`build-admin: not published, a public line holds ${bad.join('; ')}`);

  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'data'), { recursive: true });
  const w = (p, s) => { mkdirSync(dirname(join(out, p)), { recursive: true }); writeFileSync(join(out, p), s); };
  w('data/team.json', JSON.stringify(team, null, 1) + '\n');
  w('data/repos.json', JSON.stringify(reposOut, null, 1) + '\n');
  w('data/decisions.json', JSON.stringify(decisionsOut, null, 1) + '\n');
  // Dinis's requests of the CRM tool (R9), from the conductor clone's requests table; none when it is not there.
  const reqPath = conductor ? join(conductor, REQUESTS_FILE) : '';
  const reqOut = reqPath && existsSync(reqPath)
    ? { ...parseRequests(readFileSync(reqPath, 'utf8'), { scrub, source: `Site__Agent__Conductor ${git(conductor, 'rev-parse', '--short', 'HEAD')} ${REQUESTS_FILE}` }), read }
    : { schema: 'crm.admin.requests/1', read, source: null, about: 'No requests table was given to this build.', requests: [] };
  w('data/requests.json', JSON.stringify(reqOut, null, 1) + '\n');
  const mapOut = { schema: 'crm.admin.map/1', read, sessions_shown: SHOW_SESSIONS, sessions_checked: sessions?.checked || null, sessions_checked_from: sessions?.checked_from || null, idle_days: 2, old_days: 5, cleanup: cleanup(team.agents, { now }) };
  w('data/map.json', JSON.stringify(mapOut, null, 1) + '\n');
  // The page records (org-task0057): crm/admin/page-workflows/<page>.json with its <page>.md, from this checkout.
  const pwDir = join(ROOT, 'crm/admin/page-workflows');
  const pageRecords = existsSync(pwDir) ? readdirSync(pwDir).filter((f) => f.endsWith('.json')).sort().map((f) => ({ rec: readJson(join(pwDir, f)), md: existsSync(join(pwDir, f.replace(/\.json$/, '.md'))) ? readFileSync(join(pwDir, f.replace(/\.json$/, '.md')), 'utf8') : '' })).filter((x) => x.rec?.schema === 'crm.page-workflow/1').map((x) => ({ ...x, rec: localRefs(x.rec, (p) => existsSync(join(ROOT, p))) })) : [];
  // The workshop (org-task0061): crm/workshop/<id>/experiment.json beside the piece's code, and the workshop's own files.
  const workshop = readWorkshop(join(ROOT, 'crm/workshop'));
  const inCheckout = (p) => { try { execFileSync('git', ['cat-file', '-e', `HEAD:${p}`], { cwd: site, stdio: 'ignore' }); return true; } catch { return false; } };
  const kd = keyDates(site), people = withNewKeys(await deadRefs(await remoteKeys(readPeople(site), { offline }), { offline, local: inCheckout, localCommit: (sha) => git(site, 'rev-parse', '--verify', '--quiet', `${sha}^{commit}`) ? git(site, 'branch', '-r', '--contains', sha) !== '' : null }), kd), otherKeys = siteKeys(site, people, kd);
  // A commit no remote branch holds (this checkout's HEAD before a push) is not linked: GitHub answers 404 for it, and
  // tools/check.sh, which builds these pages before the push, would fail its link check (keeper (2), 15:17 UTC).
  markUnpushed([team, reposOut], { Site__Tool__CRM: site, Site__Agent__Conductor: conductor, Site__Agent__CRM: agentsCrm });
  setAdminDrawers(existsSync(join(site, 'site/app/admin-drawers.js'))); // Ask and Feedback for the owner, once the deployed app has them (patch Z)
  for (const [p, html] of Object.entries(renderPages({ team, repos: reposOut, decisions: decisionsOut, requests: reqOut, map: mapOut, pageRecords, workshop, people, otherKeys, at: new Date(now).toISOString().replace(/\.\d+Z$/, 'Z') }))) w(p, html);
  // The guide is cl-1.crm.librarian's page, and so are its agent views (site/guide/index.{json,md}): read and carried as
  // they are, never overwritten by a view scraped from its HTML; made from the page only when the site has neither
  // (org-task0046). The librarian adds the rel=alternate links itself.
  const g = guideViews((p) => { const f = join(ROOT, 'site', p); return existsSync(f) ? readFileSync(f, 'utf8') : null; }, new Date(now).toISOString().replace(/\.\d+Z$/, 'Z'));
  for (const m of g.warn) console.warn('guide: ' + m);
  for (const [p, s] of Object.entries(g.files)) w(p, s);
  return { out, agents: team.agents.length, repos: repos.length, open: decisions.filter((d) => d.state === 'open').length, cleanup: mapOut.cleanup.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2); const opt = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  buildAdmin({ out: opt('--out'), tool: opt('--tool'), conductor: opt('--conductor'), agentsCrm: opt('--agents-crm'), legacy: opt('--legacy'), offline: a.includes('--offline'), useGh: a.includes('--gh') })
    .then((r) => console.log(`built ${r.out}: ${r.agents} agents, ${r.repos} repositories, ${r.open} open decisions, ${r.cleanup} cleanup items`));
}
