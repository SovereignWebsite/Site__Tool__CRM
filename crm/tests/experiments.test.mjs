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
const X = { id: 'two-ways', title: 'Two ways', line: 'x', owner: 'o', since: '2026-12-08', state: 'off', source: 'repo', fields: [], variants: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }] };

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
  assert.match(EX.tagHtml({ ...X, source: 'vault' }, e), /Experiment, runs apart from your vault keys, sees only what this page gives it/);
  assert.doesNotMatch(EX.tagHtml(X, e), /apart/);
  assert.equal(EX.promoteText(X, 'B'), 'Please promote the experiment "Two ways" (two-ways, B) into the main UI.');
});

test('Admin lists every experiment with its switch, works without script, and its script uses the same flag', () => {
  const a = experimentsPageArgs(LIST);
  assert.equal(a.path, '/admin/experiments/');
  for (const x of LIST.experiments) { assert.match(a.body, new RegExp(`id="exp-${x.id}"`)); assert.match(a.body, new RegExp(`title="crm\\.flag\\.${x.id}"`)); }
  assert.doesNotMatch(a.body, /<code>crm\.flag/, 'the flag name is for agents, in a title, not in the line');
  const v = experimentsPageArgs({ ...LIST, experiments: [{ ...X, source: 'vault' }] }).body;
  assert.match(v, /class="exp-warn">Its code comes from a vault: it runs apart from your vault keys and sees only what this page gives it, which it could still send elsewhere\./);
  assert.match(EXPERIMENTS_JS, /On in this browser only\. Open the app to try it\./);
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

test('the hello is taken only from our frame, an opaque origin, with this run\'s nonce and one port', () => {
  const win = {}, other = {}, port = { p: 1 }, n = SB.newNonce();
  assert.match(n, /^[0-9a-f]{32}$/); assert.notEqual(n, SB.newNonce());
  const hello = (o) => ({ source: win, origin: 'null', ports: [port], data: { channel: 'crm-exp', kind: 'hello', nonce: n }, ...o });
  assert.equal(SB.acceptHello(hello(), win, n), port);
  assert.equal(SB.acceptHello(hello({ source: other }), win, n), null);
  assert.equal(SB.acceptHello(hello({ origin: 'https://crm.tool.sovereignweb.site' }), win, n), null);
  assert.equal(SB.acceptHello(hello({ data: { channel: 'crm-exp', kind: 'hello', nonce: 'old' } }), win, n), null, 'a navigated or stale frame');
  assert.equal(SB.acceptHello(hello({ ports: [] }), win, n), null);
  assert.equal(SB.acceptHello(hello({ ports: [port, port] }), win, n), null);
  assert.equal(SB.acceptHello(hello(), win, ''), null);
});

test('port messages are data of known kinds only', () => {
  assert.equal(SB.acceptPortMessage({ channel: 'crm-exp', kind: 'run-code' }), null);
  assert.equal(SB.acceptPortMessage('height'), null);
  assert.deepEqual(SB.acceptPortMessage({ channel: 'crm-exp', kind: 'height', px: 1e9 }), { kind: 'height', px: 4000 });
  const p = SB.acceptPortMessage({ channel: 'crm-exp', kind: 'propose-write', title: 'Add a note', files: [{ path: 'crm/notes/x.json', text: '{}' }, { path: 5 }, { path: 'y', text: {} }] });
  assert.deepEqual(p, { kind: 'propose-write', title: 'Add a note', files: [{ path: 'crm/notes/x.json', text: '{}' }] });
});

test('the run goes over the frame\'s port, never to a window with targetOrigin "*" (reads the code)', async () => {
  const src = (await read('../site/sandbox.mjs')).replace(/\/\/[^\n]*/g, '');
  assert.match(src, /port\.postMessage\(payload\)/);
  assert.doesNotMatch(src, /contentWindow\.postMessage/);
  assert.match(src, /`\$\{FRAME_SRC\}#\$\{nonce\}`/);
  const frame = await read('../site/experiments/frame.js');
  assert.match(frame, /new MessageChannel\(\)/);
  assert.match(frame, /parent\.postMessage\(\{ channel: 'crm-exp', kind: 'hello', nonce \}, '\*', \[ch\.port2\]\)/);
  assert.doesNotMatch(frame, /addEventListener\('message'/, 'the frame takes nothing from the window');
});

test('a run never carries a key or a token to the frame', () => {
  assert.deepEqual(SB.cleanData({ name: 'Ana Example', list: [1, true, null, { org: 'example.org' }] }), { name: 'Ana Example', list: [1, true, null, { org: 'example.org' }] });
  for (const bad of [{ token: 'x' }, { nested: { accessToken: 'x' } }, { vault_key: 'x' }, { key: 'x' }, { password: 'x' }, { note: 'abcdefabcdefabcdef12:abcdef12' }, { d: new Date() }])
    assert.throws(() => SB.cleanData(bad), undefined, JSON.stringify(bad));
});

// R28 / L-1 and R29 / L-2 (cl-2.crm.security gen 2, Site__Agent__Security 68b9a03, 430a880).
async function runFrame({ origin, framed = true }) {
  const vm = await import('node:vm');
  const sent = [], root = { textContent: '', kids: [], replaceChildren(...k) { this.kids = k; this.textContent = k.map((x) => x.textContent).join('\n'); } };
  const parent = { postMessage: (...a) => sent.push(a) };
  class MessageChannel { constructor() { this.port1 = { postMessage() {}, onmessage: null }; this.port2 = {}; } }
  const ctx = { document: { getElementById: () => root, createElement: (tag) => ({ tag, textContent: '' }) }, location: { hash: '#n0nce' }, MessageChannel, URL, Blob, console };
  ctx.self = { origin }; ctx.parent = framed ? parent : ctx.self; ctx.self = Object.assign(ctx.self, {}); if (!framed) ctx.parent = ctx.self;
  vm.runInNewContext(await read('../site/experiments/frame.js'), ctx);
  return { sent, text: root.textContent, head: root.kids[0]?.tag || '' };
}
test('L-1: the frame sends no hello unless its origin is opaque and it is framed', async () => {
  assert.equal((await runFrame({ origin: 'null' })).sent.length, 1, 'sandboxed and framed: one hello');
  for (const o of [{ origin: 'https://crm.tool.sovereignweb.site' }, { origin: 'http://localhost:8766' }, { origin: 'null', framed: false }]) {
    const r = await runFrame(o);
    assert.equal(r.sent.length, 0, JSON.stringify(o)); assert.match(r.text, /^Experiment\nExperiments run here only when the CRM tool opens this page in its sealed frame\./);
    assert.equal(r.head, 'h1', 'unframed, the notice has a heading of its own (axe page-has-heading-one)');
  }
});

test('L-2: a run gets only declared fields; vault code needs its SHA-256 and signer, and must match', async () => {
  assert.deepEqual(SB.declaredOnly({ name: 'Ana Example', org: 'Acme Example', email: 'a@example.org' }, ['name', 'org']), { name: 'Ana Example', org: 'Acme Example' });
  assert.deepEqual(SB.declaredOnly({ name: 'x' }, []), {});
  assert.throws(() => SB.declaredOnly({ token: 'x' }, ['token']));
  const code = 'export default () => {}', h = await SB.sha256Hex(code);
  assert.match(h, /^[0-9a-f]{64}$/);
  await assert.rejects(SB.runSandboxed({}, { code }), /from its row/);
  await assert.rejects(SB.runSandboxed({}, { exp: { ...X, source: 'vault', fields: [] }, code }), /SHA-256 and signer/);
  await assert.rejects(SB.runSandboxed({}, { exp: { ...X, source: 'vault', fields: [], signer: 's', sha256: '0'.repeat(64) }, code }), /not the code its row names/);
  const errs = EX.checkList({ schema: 'crm.experiments/1', experiments: [{ ...X, fields: undefined }, { ...X, id: 'v-one', source: 'vault', fields: [] }] }).join('\n');
  assert.match(errs, /fields must list/); assert.match(errs, /vault code needs its sha256 and signer/);
  assert.equal(LIST.experiments.filter((x) => x.source === 'vault').length, 0, 'no vault experiment is listed until a signed one exists');
});

test('L-2: a frame that loads a second time is removed (reads the code)', async () => {
  const src = await read('../site/sandbox.mjs');
  assert.match(src, /if \(\+\+loads > 1\) \{ port\?\.close\(\); f\.remove\(\);/);
});
