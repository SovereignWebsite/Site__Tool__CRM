// Experiments (R13) and the sandbox for vault-loaded code (Security F-B1). Synthetic data only.
// By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import * as EX from '../site/experiments.mjs';
import * as SB from '../site/sandbox.mjs';
import { readExperiments, experimentsPageArgs, EXPERIMENTS_JS } from '../admin/experiments.mjs';

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
const LIST = readExperiments();
const X = { id: 'two-ways', title: 'Two ways', line: 'x', owner: 'o', since: '2026-12-08', state: 'off', source: 'repo', variants: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }] };

test('the list checks out, and a bad one says why', () => {
  assert.deepEqual(EX.checkList(LIST), []);
  const bad = { schema: 'crm.experiments/1', experiments: [{ ...X, id: 'Bad Id', variants: [] }, { ...X, state: 'on', source: 'web' }, { ...X, variants: [1, 2, 3, 4].map((i) => ({ id: String(i), title: 't' })) }] };
  const errs = EX.checkList(bad).join('\n');
  for (const w of ['id must be', 'one to three variants', 'state must be', 'source must be', 'id used twice']) assert.match(errs, new RegExp(w));
});

test('every crm.flag.* the page reads has a row (E1)', async () => {
  const dir = new URL('../site/', import.meta.url), found = new Set();
  for (const f of await readdir(dir)) {
    if (!/\.(m?js)$/.test(f) || f === 'experiments.mjs') continue;
    for (const m of (await read('../site/' + f)).matchAll(/crm\.flag\.([a-z0-9-]+)/g)) found.add(m[1]);
  }
  const ids = new Set(LIST.experiments.map((x) => x.id));
  assert.ok(found.size >= 2);
  for (const id of found) assert.ok(ids.has(id), `crm.flag.${id} has no row in experiments.json`);
});

test('a switch is kept in this browser only and names a variant, or it is off (E2, E3)', () => {
  const s = mem();
  assert.equal(EX.stateOf(X, s), null); assert.equal(EX.stateWords(X, s), 'Off');
  EX.setState(X, s, 'b'); assert.equal(s.m.get('crm.flag.two-ways'), 'b'); assert.equal(EX.stateWords(X, s), 'On for you: B'); assert.ok(EX.isOn(X, s));
  assert.throws(() => EX.setState(X, s, 'c'), /no variant c/);
  EX.setState(X, s, null); assert.equal(s.m.has('crm.flag.two-ways'), false);
  s.setItem('crm.flag.two-ways', 'zzz'); assert.equal(EX.stateOf(X, s), null, 'a value naming no variant is off');
  s.setItem('crm.flag.two-ways', '0'); assert.equal(EX.stateOf(X, s), null);
  assert.equal(EX.stateOf(X, { getItem() { throw new Error('blocked'); } }), null, 'blocked storage is off');
  assert.equal(EX.stateWords({ ...X, state: 'promoted' }, s), 'Promoted');
  const one = LIST.experiments.find((x) => x.id === 'token-from-handover'); const t = mem(); EX.setState(one, t, '1');
  assert.equal(t.getItem('crm.flag.token-from-handover'), '1', 'the page\'s own check (=== "1") still reads it');
});

test('the tag says when code runs apart, and promote names the variant (E2, E4)', () => {
  const e = (s) => String(s).replace(/[&<>"']/g, '');
  assert.match(EX.tagHtml({ ...X, source: 'vault' }, e), /Experiment, runs apart from your vault keys/);
  assert.doesNotMatch(EX.tagHtml(X, e), /apart/);
  assert.equal(EX.promoteText(X, 'B'), 'Please promote the experiment "Two ways" (two-ways, B) into the main UI.');
});

test('Admin lists every experiment with its switch, works without script, and its script uses the same flag', () => {
  const a = experimentsPageArgs(LIST);
  assert.equal(a.path, '/admin/experiments/');
  for (const x of LIST.experiments) { assert.match(a.body, new RegExp(`id="exp-${x.id}"`)); assert.match(a.body, new RegExp(`crm\\.flag\\.${x.id}`)); }
  assert.match(a.body, /class="exp-switch" role="group"[^>]*hidden/);
  assert.match(a.body, /aria-pressed="true">Off</);
  assert.match(EXPERIMENTS_JS, /'crm\.flag\.' \+ id/);
  assert.match(EXPERIMENTS_JS, /crm\.feedback\.draft/);
  assert.doesNotMatch(EXPERIMENTS_JS, /fetch\(|XMLHttpRequest|indexedDB/, 'no network, no vault');
});

test('the sandbox is allow-scripts only, from its own path, with its own CSP (F-B1)', async () => {
  assert.equal(SB.SANDBOX, 'allow-scripts');
  const src = await read('../site/sandbox.mjs');
  assert.doesNotMatch(src.replace(/\/\/[^\n]*/g, ''), /allow-same-origin|allow-top-navigation|allow-popups|allow-forms|srcdoc/);
  const frame = await read('../site/experiments/frame.html');
  const csp = frame.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  for (const d of ["default-src 'none'", "connect-src 'none'", "frame-src 'none'", "form-action 'none'", "base-uri 'none'"]) assert.ok(csp.includes(d), d);
  assert.doesNotMatch(csp, /unsafe-(inline|eval)/);
  const main = (await read('../site/index.html')).match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(main, /script-src 'self';/, 'the main page CSP is not loosened for experiments');
  assert.doesNotMatch(main, /blob:[^;]*;?\s*$|script-src[^;]*blob:/);
});

test('messages are taken only from our frame, from an opaque origin, as data', () => {
  const win = {}, other = {};
  assert.equal(SB.acceptMessage({ source: other, origin: 'null', data: { channel: 'crm-exp', kind: 'ready' } }, win), null);
  assert.equal(SB.acceptMessage({ source: win, origin: 'https://crm.tool.sovereignweb.site', data: { channel: 'crm-exp', kind: 'ready' } }, win), null);
  assert.equal(SB.acceptMessage({ source: win, origin: 'null', data: { channel: 'crm-exp', kind: 'run-code' } }, win), null);
  assert.equal(SB.acceptMessage({ source: win, origin: 'null', data: 'ready' }, win), null);
  assert.deepEqual(SB.acceptMessage({ source: win, origin: 'null', data: { channel: 'crm-exp', kind: 'height', px: 1e9 } }, win), { kind: 'height', px: 4000 });
  const p = SB.acceptMessage({ source: win, origin: 'null', data: { channel: 'crm-exp', kind: 'propose-write', title: 'Add a note', files: [{ path: 'crm/notes/x.json', text: '{}' }, { path: 5 }, { path: 'y', text: {} }] } }, win);
  assert.deepEqual(p, { kind: 'propose-write', title: 'Add a note', files: [{ path: 'crm/notes/x.json', text: '{}' }] });
});

test('a run never carries a key or a token to the frame', () => {
  assert.deepEqual(SB.cleanData({ name: 'Ana Example', list: [1, true, null, { org: 'example.org' }] }), { name: 'Ana Example', list: [1, true, null, { org: 'example.org' }] });
  for (const bad of [{ token: 'x' }, { nested: { accessToken: 'x' } }, { vault_key: 'x' }, { key: 'x' }, { password: 'x' }, { note: 'abcdefabcdefabcdef12:abcdef12' }, { d: new Date() }])
    assert.throws(() => SB.cleanData(bad), undefined, JSON.stringify(bad));
});
