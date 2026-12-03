// /team/ (org-task0090): profiles read from site/data/team/, checked, rendered as static pages with a QR of the key.
// Made-up people and agents only; the agent's key file is a copy of a published public key (no secret in it).
// By cl-1.crm.admin-dev, 2 Dec 2026. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPeople, keyFor, keyDates, withNewKeys, siteKeys } from '../scripts/build-admin.mjs';
import { execFileSync } from 'node:child_process';
import { peopleFiles, peopleData, markOf, ordered, profileBody, roleOf, newKeyOf, teamKeys } from '../admin/people.mjs';
import { page } from '../admin/pages.mjs';
import { parseQrText } from '../vendor/pki/v0.2.28/message.js';
import { views } from '../admin/views.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PERSON = { schema: 'crm.team-member/1', id: 'sam-example', kind: 'person', name: 'Sam Example', role: 'Organiser (made up)', line: 'Runs the stand (made up).',
  web_summit: 'Ran the stand on day one (made up).', experience: [{ at: '2025-01-01', what: 'Organiser, Example Co (made up)', ref: 'walk 01 (made up)' }],
  contact: [{ label: 'Profile', value: 'https://example.com/sam?a=1&b="2"', consent: { by: 'Sam Example', at: '2026-12-02' } }, { label: 'CV', value: 'https://example.com/cv?a=1&b=2', consent: { by: 'Sam Example', at: '2026-12-02' } }],
  quote: 'Made-up words.', key_ref: 'pki.sgit.ai:sha256:0123456789abcdef', consent: { by: 'Sam Example', at: '2026-12-02' }, sources: ['A made-up note, 2 Dec 2026'] };
const AGENT = { schema: 'crm.team-member/1', id: 'cl-9.crm.example', kind: 'agent', name: 'cl-9.crm.example', role: 'An example agent (made up)', line: 'Does made-up things.',
  experience: [{ at: '2026-12-02', what: 'Made a made-up page.', ref: 'commit 0000000 (made up)' }], how: 'Reads, then writes (made up).',
  contact: [{ label: 'Repo', value: 'SovereignWebsite/Site__Example (made up)' }], key_ref: 'site/keys/cl-9.crm.example.json', sources: ['crm/team (made up)'] };

function site() {
  const s = mkdtempSync(join(tmpdir(), 'crm-team-'));
  mkdirSync(join(s, 'site/data/team'), { recursive: true }); mkdirSync(join(s, 'site/keys'), { recursive: true });
  copyFileSync(join(ROOT, 'site/keys/cl-1.crm.pm.json'), join(s, 'site/keys/cl-9.crm.example.json'));
  const w = (f, o) => writeFileSync(join(s, 'site/data/team', f), JSON.stringify(o));
  w('sam-example.json', PERSON); w('cl-9.crm.example.json', AGENT);
  w('no-yes.json', { ...PERSON, id: 'no-yes', consent: undefined }); // a person without their yes
  w('wrong-name.json', { ...AGENT, id: 'cl-9.crm.other' }); // not named after its id
  // Agents' pictures (picture { file, alt, text }): a plain SVG is kept; one with script, or missing, leaves the profile out.
  writeFileSync(join(s, 'site/data/team/cl-9.crm.pic.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>');
  writeFileSync(join(s, 'site/data/team/cl-9.crm.bad.svg'), '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');
  const pic = (id, file) => ({ ...AGENT, id, name: id, picture: { file, alt: 'How it works, made up', text: 'A made-up picture, in words.' } });
  w('cl-9.crm.pic.json', pic('cl-9.crm.pic', 'cl-9.crm.pic.svg'));
  w('cl-9.crm.bad.json', pic('cl-9.crm.bad', 'cl-9.crm.bad.svg'));
  w('cl-9.crm.gone.json', pic('cl-9.crm.gone', 'cl-9.crm.gone.svg'));
  return s;
}

test("an agent's picture: shown with <img> and in words; script or a missing file leaves the profile out", () => {
  const s = site(), log = [];
  const people = readPeople(s, (x) => log.push(x));
  assert.ok(people.some((x) => x.member.id === 'cl-9.crm.pic') && !people.some((x) => /bad|gone/.test(x.member.id)));
  assert.match(log.join('\n'), /cl-9\.crm\.bad\.json left out: picture cl-9\.crm\.bad\.svg holds script: refused/);
  assert.match(log.join('\n'), /cl-9\.crm\.gone\.json left out: picture cl-9\.crm\.gone\.svg is not there/);
  const html = peopleFiles(people)['team/cl-9.crm.pic/index.html'];
  assert.match(html, /<h2 id="h-tm-pic">In one picture<\/h2><figure class="tm-pic"><img src="\/data\/team\/cl-9\.crm\.pic\.svg" alt="How it works, made up"><\/figure><p>A made-up picture, in words\.<\/p>/);
  assert.doesNotMatch(peopleFiles(people)['team/cl-9.crm.example/index.html'], /tm-pic"/);
  rmSync(s, { recursive: true, force: true });
});

test('readPeople: checked files only, each with its key', () => {
  const s = site(), log = [];
  const people = readPeople(s, (x) => log.push(x));
  assert.deepEqual(people.map((x) => x.member.id).sort(), ['cl-9.crm.example', 'cl-9.crm.pic', 'sam-example']);
  assert.equal(log.length, 4); assert.match(log.join('\n'), /no-yes\.json left out: .*no consent/); assert.match(log.join('\n'), /wrong-name\.json left out: named wrong-name\.json, not after its id/);
  const agent = people.find((x) => x.member.kind === 'agent');
  assert.match(agent.key.signing, /^sha256:[0-9a-f]{16}$/); assert.match(agent.key.qr, /^<svg/);
  const q = parseQrText(agent.key.text); assert.equal(q.kind, 'key'); assert.equal(q.fp, agent.key.signing); // what the CRM reads when it is scanned
  assert.equal(people.find((x) => x.member.kind === 'person').key, null); // a register record is linked to, not read
  assert.equal(keyFor(s, 'Other/Repo:site/keys/cl-9.crm.example.json'), null);
  rmSync(s, { recursive: true, force: true });
});

test('the pages: index, profiles, llms.txt and agent views; nothing invented, nothing unescaped, no session links', () => {
  const s = site(); const people = readPeople(s, () => {});
  const files = peopleFiles(people);
  const all = { ...files, ...views(files, peopleData(people), '2026-12-02T14:00:00Z') };
  assert.ok(all['team/index.html'] && all['team/sam-example/index.html'] && all['team/cl-9.crm.example/index.html'] && all['team/team.css']);
  assert.ok(all['team/index.md'] && all['team/sam-example/index.md'] && all['team/cl-9.crm.example/index.json']);
  const idx = all['team/index.html'];
  assert.ok(idx.indexOf('Sam Example') < idx.indexOf('cl-9.crm.example')); // people first
  assert.match(idx, /<meta name="twitter:card"/);
  assert.doesNotMatch(idx, /Admin and build|class="next"/); assert.match(idx, /<a href="\/team\/" aria-current="page">Team<\/a>/); // the public shell (design, 14:36 UTC)
  const p = all['team/sam-example/index.html'], a = all['team/cl-9.crm.example/index.html'];
  assert.match(p, /<h2 id="h-tm-ws">Web Summit 2026<\/h2>/); assert.match(p, /<h2 id="h-tm-exp">Experience<\/h2>/); assert.doesNotMatch(p, /How they work/); // no "how": no section
  assert.match(p, /<li>Profile: https:\/\/example\.com\/sam\?a=1&amp;b=&quot;2&quot;<\/li>/); // a quote in it: text, not a link
  assert.match(p, /<li>CV: <a href="https:\/\/example\.com\/cv\?a=1&amp;b=2" rel="noopener">/);
  assert.match(p, /Key record: <code>sha256:0123456789abcdef<\/code> in the <a href="https:\/\/pki\.sgit\.ai\/" rel="noopener">pki\.sgit\.ai<\/a> register/); assert.doesNotMatch(p, /pki\.sgit\.ai\/register/); // no page that answers 404
  assert.match(p, /Listed with Sam Example's yes, 2 Dec 2026\./);
  assert.match(a, /What it did/); assert.match(a, /How it works/); assert.doesNotMatch(a, /Web Summit/);
  assert.match(a, /<figure class="tm-qr" role="img" aria-label="QR picture of cl-9\.crm\.example&#39;s public key"><svg/);
  assert.match(a, /People-only vaults never list it\./);
  assert.match(all['team/llms.txt'], /- \[Sam Example\]\(https:\/\/crm\.tool\.sovereignweb\.site\/team\/sam-example\/index\.md\): person, Organiser \(made up\)/);
  for (const [f, body] of Object.entries(all)) assert.doesNotMatch(String(body), /session_[0-9A-Za-z]{12,}|claude\.ai\/code\/session/, `${f} holds a session link`);
  assert.equal(JSON.parse(all['team/cl-9.crm.example/index.json']).data.key.qr, undefined);
  // team/keys.json: the public keys Share it offers, each as its QR carries it (fingerprint and k1 code), with name and kind.
  const tk = JSON.parse(all['team/keys.json']);
  assert.equal(tk.schema, 'crm.team-keys/1'); assert.deepEqual(tk.keys.map((k) => [k.id, k.kind]), [['cl-9.crm.example', 'agent'], ['cl-9.crm.pic', 'agent']]); // Sam's key is in the register: not read
  assert.match(tk.keys[0].fp, /^sha256:[0-9a-f]{16}$/); assert.match(tk.keys[0].code, /^k1\./); assert.doesNotMatch(all['team/keys.json'], /PRIVATE|session/);
  rmSync(s, { recursive: true, force: true });
});

test('marks, order, and a profile with only what is required', () => {
  assert.equal(markOf({ name: 'cl-1.crm.design@SovereignWebsite.dinis' }), 'D');
  assert.deepEqual(ordered([AGENT, PERSON]).map((m) => m.kind), ['person', 'agent']);
  const bare = profileBody({ ...AGENT, line: undefined, experience: undefined, how: undefined, contact: undefined }, null);
  assert.doesNotMatch(bare, /What it did|How it works|Contact|tm-nav/);
  assert.match(bare, /Share with me/); assert.match(bare, /Sources/);
});

test('a key record links where it is published (keeper, 14:46 UTC)', async () => {
  const { keyRecordUrl } = await import('../admin/people.mjs');
  assert.equal(keyRecordUrl('site/keys/cl-1.crm.keeper.json'), '/keys/cl-1.crm.keeper.json');
  assert.equal(keyRecordUrl('SovereignWebsite/Site__Tool__CRM:site/keys/x.json'), '/keys/x.json');
  assert.equal(keyRecordUrl('SovereignWebsite/Site__Agent__Design:site/keys/cl-1.crm.design.json'), 'https://github.com/SovereignWebsite/Site__Agent__Design/blob/dev/site/keys/cl-1.crm.design.json');
  assert.equal(keyRecordUrl('pki.sgit.ai:sha256:0123456789abcdef'), null);
  const bare = profileBody({ ...AGENT }, null);
  assert.match(bare, /href="\/keys\/cl-9\.crm\.example\.json"/); assert.doesNotMatch(bare, /href="\/site\//);
});

test('key_ref in all its forms (the ontologist AX): served, linked on GitHub, and read for the QR only here', () => {
  const s = mkdtempSync(join(tmpdir(), 'crm-team-')); mkdirSync(join(s, 'crm/team/keys'), { recursive: true });
  copyFileSync(join(ROOT, 'crm/team/keys/cl-1-crm-admin-dev-sovereignwebsite.json'), join(s, 'crm/team/keys/cl-9-example.json'));
  return import('../admin/people.mjs').then(({ keyRecordUrl }) => {
    assert.equal(keyRecordUrl('crm/team/keys/cl-9-example.json'), 'https://github.com/SovereignWebsite/Site__Tool__CRM/blob/dev/crm/team/keys/cl-9-example.json');
    assert.equal(keyRecordUrl('AgentiCCells/AgentiCCells__Cell__Email:team/keys/x.json'), 'https://github.com/AgentiCCells/AgentiCCells__Cell__Email/blob/dev/team/keys/x.json');
    assert.equal(keyRecordUrl('crm/team/keys/../x.json'), null);
    const k = keyFor(s, 'crm/team/keys/cl-9-example.json'); // the flat pki file: encrypt and sign at the top
    assert.match(k.signing, /^sha256:[0-9a-f]{16}$/); assert.equal(parseQrText(k.text).fp, k.signing);
    assert.equal(keyFor(s, 'Other/Repo:crm/team/keys/cl-9-example.json'), null);
    rmSync(s, { recursive: true, force: true });
  });
});

test('design 15:07 UTC: refs as short links, the QR for a key in another repository, a nav that wraps', async () => {
  const { refHtml, refUrl } = await import('../admin/people.mjs');
  const { remoteKeys } = await import('../scripts/build-admin.mjs');
  assert.equal(refHtml('crm/admin/page-workflows/today.json', { short: true }), '<a href="https://github.com/SovereignWebsite/Site__Tool__CRM/blob/dev/crm/admin/page-workflows/today.json" rel="noopener" title="crm/admin/page-workflows/today.json">today.json</a>');
  assert.equal(refUrl('gh:SovereignWebsite/Site__Agent__Conductor/site/factory/x/now.md'), 'https://github.com/SovereignWebsite/Site__Agent__Conductor/blob/dev/site/factory/x/now.md');
  assert.equal(refUrl('SovereignWebsite/Site__Agent__Design:site/keys/d.json'), 'https://github.com/SovereignWebsite/Site__Agent__Design/blob/dev/site/keys/d.json');
  assert.match(refHtml('https://example.com/a/b/', { short: true }), />b\/<\/a>$/);
  assert.equal(refHtml('commits 328e1a5 and 7158905', { short: true }), 'commits 328e1a5 and 7158905');
  assert.equal(refUrl('crm/../x.json'), null); assert.equal(refHtml('<b>x</b>'), '&lt;b&gt;x&lt;/b&gt;');
  // A key in another repository: fetched from its dev branch (public), the QR made from it; offline, the link alone.
  const pm = JSON.parse((await import('node:fs')).readFileSync(join(ROOT, 'site/keys/cl-1.crm.pm.json'), 'utf8'));
  const urls = [], people = [{ member: { ...AGENT, key_ref: 'SovereignWebsite/Site__Agent__Example:site/keys/x.json' }, key: null }];
  await remoteKeys(people, { offline: true, get: async (u) => { urls.push(u); return { ok: true, json: async () => pm }; } });
  assert.equal(people[0].key, null); assert.equal(urls.length, 0);
  await remoteKeys(people, { get: async (u) => { urls.push(u); return { ok: true, json: async () => pm }; } });
  assert.deepEqual(urls, ['https://raw.githubusercontent.com/SovereignWebsite/Site__Agent__Example/dev/site/keys/x.json']);
  assert.match(people[0].key.qr, /^<svg/); assert.equal(parseQrText(people[0].key.text).fp, pm.signing_fingerprint);
  const priv = [{ member: { ...AGENT, key_ref: 'O/R:site/keys/y.json' }, key: null }];
  await remoteKeys(priv, { get: async () => ({ ok: true, json: async () => ({ ...pm, note: ['-----BEGIN', 'PRIVATE', 'KEY-----'].join(' ') }) }) });
  assert.equal(priv[0].key, null); // anything holding a private key is refused
  const html = profileBody(people[0].member, people[0].key);
  assert.match(html, /Scan this to share a vault with this agent\./); assert.match(html, /Or, without a camera: Key record: <a href="https:\/\/github\.com\/SovereignWebsite\/Site__Agent__Example\/blob\/dev\/site\/keys\/x\.json">/);
  const { PEOPLE_CSS } = await import('../admin/people.mjs');
  assert.match(PEOPLE_CSS, /\.tm-nav\{display:flex;flex-wrap:wrap/); assert.doesNotMatch(PEOPLE_CSS, /\.tm-nav\{[^}]*overflow-x/);
});

test('a ref that does not answer is shown as text, and logged; offline, nothing is asked (keeper (2), 15:13 UTC)', async () => {
  const { deadRefs } = await import('../scripts/build-admin.mjs');
  const m = { ...AGENT, experience: [{ at: '2026-12-02', what: 'Made up.', ref: 'gh:Example/Repo/gone.md' }, { at: '2026-12-02', what: 'Made up.', ref: 'crm/model/crm.mjs' }], sources: ['gh:Example/Repo/gone.md'] };
  const asked = [], log = [], people = [{ member: m, key: null }];
  await deadRefs(people, { offline: true, head: async (u) => { asked.push(u); return { status: 200 }; } });
  assert.equal(asked.length, 0); assert.deepEqual(people[0].dead, []);
  await deadRefs(people, { log: (s) => log.push(s), head: async (u) => { asked.push(u); return { status: /gone/.test(u) ? 404 : 200 }; } });
  assert.equal(asked.length, 2); // each address asked once
  assert.deepEqual(people[0].dead, ['https://github.com/Example/Repo/blob/dev/gone.md']);
  assert.match(log.join('\n'), /cl-9\.crm\.example: https:\/\/github\.com\/Example\/Repo\/blob\/dev\/gone\.md does not answer, shown as text/);
  const html = profileBody(m, null, { dead: people[0].dead });
  assert.doesNotMatch(html, /href="https:\/\/github\.com\/Example\/Repo/); assert.match(html, /\(gh:Example\/Repo\/gone\.md\)/);
  assert.match(html, /<a href="https:\/\/github\.com\/SovereignWebsite\/Site__Tool__CRM\/blob\/dev\/crm\/model\/crm\.mjs" rel="noopener" title="crm\/model\/crm\.mjs">crm\.mjs<\/a>/);
  // A busy moment (an error, then a 503) is asked again, and the link is kept when it then answers.
  let n = 0; const flaky = [{ member: { ...AGENT, experience: [], sources: ['crm/model/crm.mjs'] }, key: null }];
  await deadRefs(flaky, { wait: async () => {}, head: async () => { n++; if (n === 1) throw new Error('reset'); return { status: n === 2 ? 503 : 200 }; } });
  assert.equal(n, 3); assert.deepEqual(flaky[0].dead, []);
});

test("a ref in this repository is looked up in the checkout; GitHub's 403 is a busy moment, asked again (keeper (2), 15:31 UTC)", async () => {
  const { deadRefs } = await import('../scripts/build-admin.mjs');
  const m = { ...AGENT, experience: [{ at: '2026-12-02', what: 'Made up.', ref: 'crm/model/crm.mjs' }, { at: '2026-12-02', what: 'Made up.', ref: 'crm/gone.json' }], sources: ['gh:Example/Repo/x.md'] };
  const asked = [], people = [{ member: m, key: null }]; let n = 0;
  await deadRefs(people, { wait: async () => {}, local: (p) => p === 'crm/model/crm.mjs',
    head: async (u) => { asked.push(u); n++; return { status: n === 1 ? 403 : 200 }; } });
  assert.deepEqual(asked, ['https://raw.githubusercontent.com/Example/Repo/dev/x.md', 'https://raw.githubusercontent.com/Example/Repo/dev/x.md']); // only another repository goes over HTTP, on raw
  assert.deepEqual(people[0].dead, ['https://github.com/SovereignWebsite/Site__Tool__CRM/blob/dev/crm/gone.json']); // not in the checkout
});

// A newer key (cl-4.conductor.crm and design's review, 3 Dec 2026): linked by an explicit "replaces" in the newer key
// file; by name only as a softer fallback, only for a key no longer active, and only across accounts. Made up.
const K = (file, added, status = 'active', replaces = null) => ({ file: `site/keys/${file}.json`, added, status, replaces: replaces && `site/keys/${replaces}.json` });
const agentWith = (id) => ({ ...AGENT, id, name: id, key_ref: `site/keys/${id}.json` });
test('newer key: explicit replaces, along a chain, worded firmly; a profile whose key replaces another says so', () => {
  assert.equal(roleOf('cl-1.crm.keeper-2'), 'crm.keeper'); assert.equal(roleOf('cl-4.crm.keeper@dinis'), 'crm.keeper');
  const keys = [K('cl-1.crm.keeper', '2026-12-02T12:42:00Z'), K('cl-4.crm.keeper', '2026-12-03T12:50:00Z', 'active', 'cl-1.crm.keeper'), K('cl-5.crm.keeper', '2026-12-04T09:00:00Z', 'active', 'cl-4.crm.keeper')];
  const old = agentWith('cl-1.crm.keeper');
  assert.deepEqual(newKeyOf(old, keys), { how: 'replaces', file: 'site/keys/cl-5.crm.keeper.json', since: '2026-12-04T09:00:00Z', current: false });
  const html = profileBody(old, null, { newKey: newKeyOf(old, keys) });
  assert.match(html, /<p class="tm-newkey"><strong>New key since 4 Dec 2026<\/strong>: <a href="\/keys\/cl-5\.crm\.keeper\.json"><code>site\/keys\/cl-5\.crm\.keeper\.json<\/code><\/a>\. A vault shared with the key here must be shared again; the QR picture here is the earlier key\.<\/p>/);
  assert.ok(html.indexOf('tm-newkey') > html.indexOf('id="tm-share"'));
  const mid = newKeyOf(agentWith('cl-5.crm.keeper'), keys);
  assert.deepEqual(mid, { how: 'replaces', file: 'site/keys/cl-5.crm.keeper.json', since: '2026-12-04T09:00:00Z', current: true, replaces: 'site/keys/cl-4.crm.keeper.json' });
  assert.match(profileBody(agentWith('cl-5.crm.keeper'), null, { newKey: mid }), /New key since 4 Dec 2026<\/strong>: this key replaces <a href="\/keys\/cl-4\.crm\.keeper\.json">/);
  // No date in git (a shallow clone): still linked, without a date. A loop in "replaces" ends.
  assert.equal(newKeyOf(old, [K('cl-1.crm.keeper', null), K('cl-4.crm.keeper', null, 'active', 'cl-1.crm.keeper')]).since, null);
  assert.match(profileBody(old, null, { newKey: newKeyOf(old, [K('cl-4.crm.keeper', null, 'active', 'cl-1.crm.keeper')]) }), /<strong>New key<\/strong>: /);
  assert.equal(newKeyOf(old, [K('cl-1.crm.keeper', 'x', 'active', 'cl-4.crm.keeper'), K('cl-4.crm.keeper', 'y', 'active', 'cl-1.crm.keeper')]).file, 'site/keys/cl-4.crm.keeper.json');
  assert.equal(newKeyOf({ ...old, kind: 'person' }, keys), null);
});
test('newer key by name: never while the old key is active, never within one account, softly worded across accounts', () => {
  const old = agentWith('cl-1.crm.keeper');
  // Today's files: every key active, none says "replaces": nothing at all, though cl-4.crm.keeper is newer by name.
  const today = [K('cl-1.crm.keeper', '2026-12-02T12:42:00Z'), K('cl-1.crm.keeper-2', '2026-12-02T14:50:00Z'), K('cl-4.crm.keeper', '2026-12-03T12:50:00Z')];
  assert.equal(newKeyOf(old, today), null);
  assert.equal(newKeyOf(agentWith('cl-1.crm.keeper-2'), today), null);
  // The old key says it ended: within one account (keeper and keeper-2 ran side by side) still nothing by name.
  const ended = [K('cl-1.crm.keeper', '2026-12-02T12:42:00Z', 'ended'), K('cl-1.crm.keeper-2', '2026-12-02T14:50:00Z')];
  assert.equal(newKeyOf(old, ended), null);
  // Across accounts, active and later: "There may be a newer key for this role".
  const across = [...ended, K('cl-4.crm.keeper', '2026-12-03T12:50:00Z'), K('cl-4.crm.keeper-old', '2026-12-01T00:00:00Z'), K('cl-5.crm.keeper', '2026-12-04T00:00:00Z', 'ended')];
  const n = newKeyOf(old, across);
  assert.deepEqual(n, { how: 'maybe', file: 'site/keys/cl-4.crm.keeper.json', since: '2026-12-03T12:50:00Z', current: false });
  assert.match(profileBody(old, null, { newKey: n }), /<p class="tm-newkey">There may be a newer key for this role: <a href="\/keys\/cl-4\.crm\.keeper\.json"><code>site\/keys\/cl-4\.crm\.keeper\.json<\/code><\/a>\. If it is this agent's, a vault shared with the key here must be shared again\.<\/p>/);
  // An ended key with no date: nothing by name (never a made-up order).
  assert.equal(newKeyOf(old, [K('cl-1.crm.keeper', null, 'ended'), K('cl-4.crm.keeper', '2026-12-03T12:50:00Z')]), null);
  assert.doesNotMatch(profileBody(old, null, {}), /tm-newkey/);
});
test('keyDates: each key file with the commit that added it, its status and replaces; no dates in a shallow clone', () => {
  const s = site();
  const at = (d, ...a) => execFileSync('git', a, { cwd: s, stdio: 'ignore', env: { ...process.env, GIT_COMMITTER_DATE: d, GIT_AUTHOR_DATE: d, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } });
  at('2026-12-02T12:00:00Z', 'init', '-q'); at('2026-12-02T12:00:00Z', 'add', 'site/keys/cl-9.crm.example.json');
  at('2026-12-02T12:00:00Z', '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '--no-gpg-sign', '-m', 'one');
  const k = JSON.parse(readFileSync(join(ROOT, 'site/keys/cl-4.crm.pm.json'), 'utf8'));
  writeFileSync(join(s, 'site/keys/cl-10.crm.example.json'), JSON.stringify({ ...k, replaces: 'site/keys/cl-9.crm.example.json' }));
  at('2026-12-03T13:00:00Z', 'add', 'site/keys/cl-10.crm.example.json');
  at('2026-12-03T13:00:00Z', '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '--no-gpg-sign', '-m', 'two');
  writeFileSync(join(s, 'site/keys/cl-11.crm.example.json'), JSON.stringify({ ...k, replaces: '../../etc/passwd' })); // not committed; a bad replaces
  assert.deepEqual(keyDates(s), [
    { file: 'site/keys/cl-10.crm.example.json', added: '2026-12-03T13:00:00Z', status: 'active', replaces: 'site/keys/cl-9.crm.example.json', superseded_by: null },
    { file: 'site/keys/cl-11.crm.example.json', added: null, status: 'active', replaces: null, superseded_by: null },
    { file: 'site/keys/cl-9.crm.example.json', added: '2026-12-02T12:00:00Z', status: 'active', replaces: null, superseded_by: null }]);
  const people = withNewKeys(readPeople(s, () => {}), keyDates(s));
  assert.equal(people.find((x) => x.member.id === 'cl-9.crm.example').newKey.file, 'site/keys/cl-10.crm.example.json');
  assert.equal(people.find((x) => x.member.id === 'sam-example').newKey, null);
  assert.equal(teamKeys(people, siteKeys(s, people, keyDates(s))).find((x) => x.id === 'cl-10.crm.example').added, '2026-12-03T13:00:00Z');
  const c = mkdtempSync(join(tmpdir(), 'crm-shallow-'));
  execFileSync('git', ['clone', '-q', '--depth', '1', `file://${s}`, c], { stdio: 'ignore' });
  assert.ok(keyDates(c).every((x) => x.added === null));
  rmSync(s, { recursive: true, force: true }); rmSync(c, { recursive: true, force: true });
});
// /team/keys.json (cl-4.crm.design's live check, 3 Dec 2026): every key in site/keys/, not only the profiles' ones, each
// with its file's own status; replaced_by only from an explicit "replaces", may_be_replaced_by from the softer name match.
test('team keys: profiles first, then every other site/keys file, each once, with status and replaced_by', () => {
  const s = site();
  const pm4 = JSON.parse(readFileSync(join(ROOT, 'site/keys/cl-4.crm.pm.json'), 'utf8'));
  writeFileSync(join(s, 'site/keys/cl-10.crm.example.json'), JSON.stringify({ ...pm4, replaces: 'site/keys/cl-9.crm.example.json' }));
  copyFileSync(join(ROOT, 'site/keys/cl-1.crm.keeper.json'), join(s, 'site/keys/cl-9.crm.other.json'));
  copyFileSync(join(ROOT, 'site/keys/cl-1.crm.pm.json'), join(s, 'site/keys/cl-9.crm.dup.json')); // the same key as a profile's
  writeFileSync(join(s, 'site/keys/broken.json'), '{ not json');
  const dates = keyDates(s); // not a git repository: no dates, the files' own status and replaces only
  const people = withNewKeys(readPeople(s, () => {}), dates);
  const others = siteKeys(s, people, dates);
  assert.deepEqual(others.map((o) => o.id), ['cl-10.crm.example', 'cl-9.crm.dup', 'cl-9.crm.other']);
  const keys = teamKeys(people, others);
  const ids = keys.map((k) => k.id);
  assert.ok(ids.indexOf('cl-9.crm.example') < ids.indexOf('cl-10.crm.example'), 'profiles come first');
  assert.ok(!ids.includes('cl-9.crm.dup') && !ids.includes('broken'));
  const ex = keys.find((k) => k.id === 'cl-9.crm.example'), nw = keys.find((k) => k.id === 'cl-10.crm.example'), ot = keys.find((k) => k.id === 'cl-9.crm.other');
  assert.equal(ex.status, 'active'); assert.equal(ex.replaced_by, 'site/keys/cl-10.crm.example.json'); assert.equal(ex.file, 'site/keys/cl-9.crm.example.json');
  assert.equal(nw.kind, 'agent'); assert.equal(nw.replaced_by, undefined);
  assert.equal(ot.replaced_by, undefined); assert.equal(ot.may_be_replaced_by, undefined);
  for (const k of keys) { assert.match(k.fp, /^sha256:[0-9a-f]{16}$/); assert.match(k.code, /^k1\./); assert.doesNotMatch(JSON.stringify(k), /PRIVATE/); }
  assert.deepEqual(JSON.parse(peopleFiles(people, others)['team/keys.json']).keys, keys);
  rmSync(s, { recursive: true, force: true });
});

// cl-4.decisions C4 (3 Dec 2026): an older key file marked "superseded" with "superseded_by" (a key file or an agent) is
// as firm a link as "replaces" in the newer one. Made-up files; real public keys.
test('superseded_by in the older key file: a firm link, by key file or agent name, only to a file that is there', () => {
  const S = (file, added, by) => ({ file: `site/keys/${file}.json`, added, status: 'superseded', replaces: null, superseded_by: by && `site/keys/${by}.json` });
  const keys = [S('cl-1.crm.keeper', '2026-12-02T12:42:00Z', 'cl-4.crm.keeper'), K('cl-4.crm.keeper', '2026-12-03T12:50:00Z'),
    S('cl-1.crm.keeper-2', '2026-12-02T14:50:00Z', 'cl-4.crm.keeper')];
  for (const id of ['cl-1.crm.keeper', 'cl-1.crm.keeper-2']) assert.deepEqual(newKeyOf(agentWith(id), keys), { how: 'replaces', file: 'site/keys/cl-4.crm.keeper.json', since: '2026-12-03T12:50:00Z', current: false });
  assert.match(profileBody(agentWith('cl-1.crm.keeper'), null, { newKey: newKeyOf(agentWith('cl-1.crm.keeper'), keys) }), /<strong>New key since 3 Dec 2026<\/strong>/);
  // keyDates reads it from the file: a key file path or an agent name; a name with no key file here is dropped.
  const s = site(), k = JSON.parse(readFileSync(join(ROOT, 'site/keys/cl-1.crm.pm.json'), 'utf8'));
  copyFileSync(join(ROOT, 'site/keys/cl-4.crm.pm.json'), join(s, 'site/keys/cl-10.crm.example.json'));
  writeFileSync(join(s, 'site/keys/cl-9.crm.example.json'), JSON.stringify({ ...k, status: 'superseded', superseded_by: 'cl-10.crm.example@dinis' }));
  writeFileSync(join(s, 'site/keys/cl-9.crm.a.json'), JSON.stringify({ ...k, superseded_by: 'site/keys/cl-10.crm.example.json' }));
  writeFileSync(join(s, 'site/keys/cl-9.crm.b.json'), JSON.stringify({ ...k, superseded_by: 'cl-99.crm.nobody@dinis' }));
  writeFileSync(join(s, 'site/keys/cl-9.crm.c.json'), JSON.stringify({ ...k, superseded_by: '../../etc/passwd' }));
  const by = Object.fromEntries(keyDates(s).map((x) => [x.file, x.superseded_by]));
  assert.equal(by['site/keys/cl-9.crm.example.json'], 'site/keys/cl-10.crm.example.json');
  assert.equal(by['site/keys/cl-9.crm.a.json'], 'site/keys/cl-10.crm.example.json');
  assert.equal(by['site/keys/cl-9.crm.b.json'], null); assert.equal(by['site/keys/cl-9.crm.c.json'], null);
  const people = withNewKeys(readPeople(s, () => {}), keyDates(s)), keysJson = teamKeys(people, siteKeys(s, people, keyDates(s)));
  assert.equal(keysJson.find((x) => x.id === 'cl-9.crm.example').replaced_by, 'site/keys/cl-10.crm.example.json');
  assert.equal(keysJson.find((x) => x.id === 'cl-9.crm.example').status, 'superseded');
  rmSync(s, { recursive: true, force: true });
});

// Commit refs as links (cl-4.crm.design, 3 Dec 2026): "owner/repo sha", several shas, or this repository by its bare
// name; this repository's commits checked in the checkout (unpushed stays text, even offline); others asked online.
test('commit refs: each sha a link to its commit; unpushed or unanswering stays text', async () => {
  const { refHtml, commitRef, refsOf } = await import('../admin/people.mjs');
  const { deadRefs } = await import('../scripts/build-admin.mjs');
  assert.deepEqual(commitRef('SovereignWebsite/Site__Tool__CRM d448ef7'), { repo: 'SovereignWebsite/Site__Tool__CRM', shas: ['d448ef7'] });
  assert.deepEqual(commitRef('Site__Tool__CRM 34c13a5'), { repo: 'SovereignWebsite/Site__Tool__CRM', shas: ['34c13a5'] });
  assert.equal(commitRef('Other__Repo 34c13a5'), null); // a bare name other than this repository: not guessed
  assert.deepEqual(commitRef('SovereignWebsite/Site__Tool__CRM 29ba3c1, 5a5cfcc, f32e383').shas, ['29ba3c1', '5a5cfcc', 'f32e383']);
  assert.equal(commitRef('commits 328e1a5 and 7158905'), null); assert.equal(commitRef('SovereignWebsite/X <b>'), null);
  assert.equal(refHtml('SovereignWebsite/Site__Tool__CRM d448ef7', { short: true }), 'Site__Tool__CRM <a href="https://github.com/SovereignWebsite/Site__Tool__CRM/commit/d448ef7" rel="noopener">d448ef7</a>');
  assert.equal(refHtml('PrompTugal/PrompTugal__News__Website 85cc24187, e7c21d07e'),
    'PrompTugal/PrompTugal__News__Website <a href="https://github.com/PrompTugal/PrompTugal__News__Website/commit/85cc24187" rel="noopener">85cc24187</a>, <a href="https://github.com/PrompTugal/PrompTugal__News__Website/commit/e7c21d07e" rel="noopener">e7c21d07e</a>');
  const home = 'https://github.com/SovereignWebsite/Site__Tool__CRM/commit/';
  assert.equal(refHtml('Site__Tool__CRM aaaaaaa, bbbbbbb', { short: true, dead: [home + 'aaaaaaa'] }), `Site__Tool__CRM aaaaaaa, <a href="${home}bbbbbbb" rel="noopener">bbbbbbb</a>`);
  const m = { ...AGENT, experience: [{ at: '2026-12-02', what: 'Made up.', ref: 'Site__Tool__CRM aaaaaaa, bbbbbbb, ccccccc' }, { at: '2026-12-02', what: 'Made up.', ref: 'Example/Repo ddddddd' }], sources: ['crm (made up)'] };
  assert.deepEqual(refsOf(m), [home + 'aaaaaaa', home + 'bbbbbbb', home + 'ccccccc', 'https://github.com/Example/Repo/commit/ddddddd']);
  // aaaaaaa pushed, bbbbbbb only local (unpushed), ccccccc not in this clone (unknown): offline nothing is asked, and
  // only commits checked here stay links; another repository's commit (it may be private or gone: 404) stays text.
  const localCommit = (h) => ({ aaaaaaa: true, bbbbbbb: false }[h] ?? null);
  const asked = [], off = [{ member: m, key: null }], offLog = [];
  await deadRefs(off, { offline: true, localCommit, log: (l) => offLog.push(l), head: async (u) => { asked.push(u); return { status: 200 }; } });
  assert.equal(asked.length, 0); assert.deepEqual(off[0].dead, [home + 'bbbbbbb', home + 'ccccccc', 'https://github.com/Example/Repo/commit/ddddddd']);
  assert.match(offLog.join('\n'), /Example\/Repo\/commit\/ddddddd not checked offline, shown as text/);
  const on = [{ member: m, key: null }];
  await deadRefs(on, { localCommit, log: () => {}, wait: async () => {}, pace: 0, head: async (u) => { asked.push(u); return { status: /ddddddd/.test(u) ? 404 : 200 }; } });
  assert.deepEqual(asked, [home + 'ccccccc', 'https://github.com/Example/Repo/commit/ddddddd']);
  assert.deepEqual(on[0].dead, [home + 'bbbbbbb', 'https://github.com/Example/Repo/commit/ddddddd']);
  const html = profileBody(m, null, { dead: on[0].dead });
  assert.match(html, /\(Site__Tool__CRM <a href="[^"]+\/commit\/aaaaaaa" rel="noopener">aaaaaaa<\/a>, bbbbbbb, <a href="[^"]+\/commit\/ccccccc" rel="noopener">ccccccc<\/a>\)/);
  assert.match(html, /\(Repo ddddddd\)/);
});
// Design, v0.1.275: an agent's name never breaks at its hyphen ("cl-" / "4.decisions"); the h1 sits 24 px under the nav.
test('agent names stay on one line wherever they show; text is still escaped; people names wrap', async () => {
  const { nb, PEOPLE_CSS } = await import('../admin/people.mjs');
  assert.equal(nb('Takes open decisions to cl-4.decisions. <b>'), 'Takes open decisions to <span class="tm-nb">cl-4.decisions</span>. &lt;b&gt;');
  assert.equal(nb('cl-1.crm.keeper-2 and cl-4.crm.keeper'), '<span class="tm-nb">cl-1.crm.keeper-2</span> and <span class="tm-nb">cl-4.crm.keeper</span>');
  assert.equal(nb('Sam Example (made up)'), 'Sam Example (made up)');
  assert.equal(nb('x-cl-4 and cl-.x'), 'x-cl-4 and cl-.x');
  assert.match(PEOPLE_CSS, /\.tm-nb\{white-space:nowrap\}/);
  assert.match(PEOPLE_CSS, /\.tm-main\{[^}]*padding:8px 16px 32px/); assert.match(PEOPLE_CSS, /\.tm-main>h1\{margin-top:16px\}/);
  const html = profileBody({ ...AGENT, line: 'Reports to cl-4.conductor.crm.' });
  assert.match(html, /Reports to <span class="tm-nb">cl-4\.conductor\.crm<\/span>\./);
});
