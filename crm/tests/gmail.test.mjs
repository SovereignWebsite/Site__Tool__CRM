// Tests for the Add to Gmail page (G0 Connect, G1 Add to Gmail), with made-up mail at reserved example domains and a
// stand-in for Google: no real token, no call to Google. By cl-2.crm.gmail@dinis gen 2, 9 Dec 2026. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildGmail } from '../scripts/build-gmail.mjs';

const OUT = buildGmail(mkdtempSync(join(tmpdir(), 'gmail-')));
const G = (f) => import(join(OUT, f));
const O = await G('oauth.mjs'), A = await G('api.mjs'), ADD = await G('add.mjs'), C = await G('config.mjs');
const { readVault, outboxDraftFile, approvalFile } = await G('crm.mjs');
const B = await G('signoff.mjs');
const { generate } = await import(join(OUT, 'vendor/pki/v0.2.28/keys.js'));
const { keyCode } = await import(join(OUT, 'vendor/pki/v0.2.28/message.js'));
const CFG = C.configFor('own-origin', '123-test.apps.googleusercontent.com');
const STATE = 'ab'.repeat(16);
const FAKE = 'test-token-not-real';

test('gmail page: CSP is the agreed one, with no inline script and no Google script', () => {
  const html = readFileSync(join(OUT, 'index.html'), 'utf8');
  const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.equal(csp, "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self' https://dev.send.sgraph.ai https://gmail.googleapis.com https://oauth2.googleapis.com; base-uri 'none'; form-action 'none'");
  assert.match(html, /<meta name="referrer" content="no-referrer">/);
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(html), 'no inline script');
  assert.ok(!/google\.com\/|gstatic|apis\.google/.test([...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]).join(' ')), 'no Google script');
  assert.ok(!html.includes('__URL__'), 'the page URL is filled in');
});

// The CSP as patch K (Security R2-1, Trusted Types) left it; G0 was written before K (fixup by cl-2.crm.llm-dev gen 6, 9 Dec 2026).
test('gmail page: the main CRM page CSP is unchanged', () => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  assert.equal(html.match(/Content-Security-Policy" content="([^"]+)"/)[1], "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://dev.send.sgraph.ai; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types crm-html");
});

test('gmail page: no send call anywhere in its own code, and only the agreed hosts', () => {
  for (const f of ['oauth.mjs', 'api.mjs', 'add.mjs', 'inbox.mjs', 'gmail.js', 'config.mjs']) {
    const src = readFileSync(join(OUT, f), 'utf8');
    assert.ok(!/messages\/send|messages\.send|drafts\/send|drafts\.send|\/send['"`?]/.test(src), `${f} sends nothing`);
    assert.ok(!/refresh_token['"]?\s*:|access_type=offline|localStorage\.setItem/.test(src) || f === 'oauth.mjs', `${f} keeps nothing at rest`);
    for (const h of src.match(/https:\/\/[a-z0-9.-]+/g) || []) assert.ok(['https://accounts.google.com', 'https://oauth2.googleapis.com', 'https://gmail.googleapis.com', 'https://mail.google.com', 'https://gmail.crm.tool.sovereignweb.site', 'https://crm.tool.sovereignweb.site', 'https://www.googleapis.com'].includes(h), `${f}: ${h}`);
  }
  assert.ok(!/localStorage/.test(readFileSync(join(OUT, 'gmail.js'), 'utf8')), 'the page uses no localStorage');
});

test('G0: sign-in URL asks for gmail.compose only, as a token, no offline access, with the configured client', () => {
  const u = new URL(O.authUrl(CFG, STATE));
  assert.equal(u.origin + u.pathname, O.AUTH_ENDPOINT);
  assert.equal(u.searchParams.get('scope'), 'https://www.googleapis.com/auth/gmail.compose');
  assert.equal(u.searchParams.get('response_type'), 'token');
  assert.equal(u.searchParams.get('client_id'), CFG.client_id);
  assert.equal(u.searchParams.get('redirect_uri'), 'https://gmail.crm.tool.sovereignweb.site/');
  assert.equal(u.searchParams.get('hd'), 'riskmandate.ai');
  assert.equal(u.searchParams.get('include_granted_scopes'), 'false');
  assert.equal(u.searchParams.get('access_type'), null);
  assert.throws(() => O.authUrl(C.configFor('own-origin', ''), STATE), /not set up yet/);
  assert.throws(() => O.authUrl(CFG, STATE, 'send'), /does not ask/);
  assert.throws(() => O.authUrl(CFG, 'short'), /state/);
  assert.equal(C.configFor('crm-origin', 'x').redirect_uri, 'https://crm.tool.sovereignweb.site/app/gmail/');
  assert.equal(C.CLIENT_ID, '', 'no client id until Dinis makes one');
});

test('G0: state is used once', () => {
  const m = new Map(), store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  O.keepState(store, STATE);
  assert.equal(O.takeState(store), STATE);
  assert.equal(O.takeState(store), '', 'a second answer finds no state');
  const hash = `#state=${STATE}&access_token=${FAKE}&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(O.COMPOSE_SCOPE)}`;
  assert.match(O.parseFragment(hash, '').error, /state/);
  assert.match(O.parseFragment(hash, 'cd'.repeat(16)).error, /state/);
  assert.equal(O.parseFragment(hash, STATE).token, FAKE);
  assert.deepEqual(O.parseFragment('', STATE), { none: true });
});

test('G0: any scope other than exactly gmail.compose is refused', () => {
  const h = (scope) => `#state=${STATE}&access_token=${FAKE}&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(scope)}`;
  for (const s of ['https://www.googleapis.com/auth/gmail.send', `${O.COMPOSE_SCOPE} https://www.googleapis.com/auth/gmail.readonly`, `${O.COMPOSE_SCOPE} https://mail.google.com/`, ''])
    assert.match(O.parseFragment(h(s), STATE).error, /not exactly|no access token/, s);
  assert.match(O.parseFragment(`#state=${STATE}&error=access_denied`, STATE).error, /access_denied/);
});

test('G0: tokeninfo and the account are checked before use', () => {
  const good = { aud: CFG.client_id, azp: CFG.client_id, scope: O.COMPOSE_SCOPE, expires_in: '3500' };
  assert.deepEqual(O.tokenInfoProblems(good, CFG), []);
  assert.match(O.tokenInfoProblems({ ...good, aud: 'other', azp: 'other' }, CFG).join(), /aud/);
  assert.match(O.tokenInfoProblems({ ...good, scope: `${O.COMPOSE_SCOPE} https://www.googleapis.com/auth/gmail.send` }, CFG).join(), /not exactly/);
  assert.match(O.tokenInfoProblems({ ...good, hd: 'example.com' }, CFG).join(), /riskmandate\.ai/);
  assert.match(O.tokenInfoProblems({ ...good, expires_in: '0' }, CFG).join(), /expired/);
  assert.match(O.tokenInfoProblems({ error_description: 'Invalid Value' }, CFG).join(), /Invalid Value/);
  assert.deepEqual(O.accountProblems({ emailAddress: 'someone@riskmandate.ai' }, CFG), []);
  assert.match(O.accountProblems({ emailAddress: 'someone@example.com' }, CFG).join(), /not a riskmandate\.ai account/);
});

// A stand-in for Google: records every call; never reaches the network.
function standIn() {
  const calls = [];
  const fetchFn = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body, auth: init.headers?.Authorization, referrerPolicy: init.referrerPolicy, credentials: init.credentials });
    const u = new URL(url);
    const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });
    if (u.host === 'oauth2.googleapis.com' && u.pathname === '/revoke') return reply(200, {});
    if (u.host === 'oauth2.googleapis.com' && u.pathname === '/tokeninfo') return reply(200, { aud: CFG.client_id, scope: O.COMPOSE_SCOPE, expires_in: '3500' });
    if (u.pathname.endsWith('/drafts') && init.method === 'POST') return reply(200, { id: 'r-made-up-1', message: { id: 'm-made-up-1', threadId: 't-made-up-1' } });
    if (/\/drafts\/[^/]+$/.test(u.pathname) && init.method === 'DELETE') return { ok: true, status: 204, json: async () => ({}) };
    return reply(404, { error: { message: 'not in the stand-in' } });
  };
  return { calls, fetchFn };
}

test('G0: Disconnect revokes at Google; calls carry the token only in the header, no referrer, no cookies', async () => {
  const s = standIn();
  assert.deepEqual(await A.revoke(s.fetchFn, FAKE), { ok: true, status: 200 });
  assert.equal(s.calls[0].url, 'https://oauth2.googleapis.com/revoke');
  assert.equal(s.calls[0].method, 'POST');
  assert.match(s.calls[0].body, /token=test-token-not-real/);
  await A.createDraft(s.fetchFn, FAKE, { raw: 'eA' });
  assert.equal(s.calls[1].auth, `Bearer ${FAKE}`);
  assert.ok(!s.calls[1].url.includes(FAKE));
  assert.equal(s.calls[1].referrerPolicy, 'no-referrer');
  assert.equal(s.calls[1].credentials, 'omit');
  assert.throws(() => A.getDraft(s.fetchFn, FAKE, '../send'), /not a Gmail draft id/);
  const info = await A.tokenInfo(s.fetchFn, FAKE);
  assert.equal(info.aud, CFG.client_id);
  const t = s.calls.at(-1);
  assert.equal(t.url, 'https://oauth2.googleapis.com/tokeninfo'); assert.equal(t.method, 'POST');
  assert.ok(!t.url.includes(FAKE), 'tokeninfo carries the token in the body, not the URL');
});

// A made-up vault: one company, one person with a basis, a verified signing key, one draft signed off by that key.
async function vault({ basis = true, sign = true, keyRecorded = true } = {}) {
  const files = {
    'orgs/o01.json': { id: 'o01', name: 'Example Analytics (demo)', domain: 'analytics.example.com', synthetic: true },
    'people/p01.json': { id: 'p01', org: 'o01', name: 'Pat Example (demo)', emails: ['pat@analytics.example.com'], ...(basis ? { email_basis: { text: 'Asked us to write (made up, test data)', by: 'Owner A', at: '2026-12-08T10:00:00Z' } } : {}) },
  };
  const withBasis = { ...files, 'people/p01.json': { ...files['people/p01.json'], email_basis: { text: 'x (test)', by: 'Owner A', at: '2026-12-08T10:00:00Z' } } };
  const [d] = outboxDraftFile(readVault(withBasis), { id: 'd-g1', org: 'o01', person: 'p01', subject: 'A made-up hello', text: 'Hello Pat, this is test data.', created_at: '2026-12-08T11:00:00Z', created_by: 'Owner A' });
  files[d.path] = d.text;
  const id = await generate('signer (test)');
  const bundle = id.bundle;
  if (sign) {
    const priv = await crypto.subtle.importKey('pkcs8', id.private.sign, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const spki = Uint8Array.from(atob(String(bundle.sign).replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
    const a = await B.approve(priv, spki, JSON.parse(d.text), B.newBatchId(new Date('2026-12-08T11:05:00Z')), new Date('2026-12-08T11:05:00Z'));
    const f = approvalFile(a); files[f.path] = f.text;
  }
  if (keyRecorded) files['crm/keys/p01.json'] = { schema: 'crm.key/1', person: 'p01', code: keyCode(bundle).code, fp: bundle.signing_fingerprint, enc_fp: bundle.fingerprint, label: '', how: 'text', verified_by: 'Owner A', verified_at: '2026-12-08T10:30:00Z', verifier: 'k1.x', verifier_fp: 'sha256:0000000000000000' };
  return files;
}

// The signer's fingerprint, from the draft's sign-off (or its key record when unsigned).
const fpOf = (files) => files['drafts/d-g1.approved.json'] ? JSON.parse(files['drafts/d-g1.approved.json']).key_fingerprint : files['crm/keys/p01.json']?.fp;
const check = async (files, approvers = [fpOf(files)]) => { const V = readVault(files); return ADD.addCheck(V, 'd-g1', await ADD.pinnedKeys(V, approvers)); };

test('G1: a signed-off draft with a basis passes, shows the exact email, and is placed as a Gmail draft only', async () => {
  const files = await vault(), V = readVault(files), pinned = await ADD.pinnedKeys(V, [fpOf(files)]);
  assert.equal(pinned.length, 1);
  const c = await ADD.addCheck(V, 'd-g1', pinned);
  assert.deepEqual(c.problems, []);
  assert.equal(c.signer, `Pat Example (demo) (${fpOf(files)})`, 'the fingerprint is shown beside the name');
  assert.deepEqual(c.message.to, ['pat@analytics.example.com']);
  const s = standIn();
  const res = await A.createDraft(s.fetchFn, FAKE, { raw: c.raw, threadId: c.message.threadId });
  assert.equal(s.calls.length, 1);
  assert.equal(s.calls[0].url, 'https://gmail.googleapis.com/gmail/v1/users/me/drafts');
  const body = JSON.parse(s.calls[0].body);
  assert.deepEqual(Object.keys(body), ['message']);
  const mime = Buffer.from(body.message.raw, 'base64url').toString('utf8');
  assert.match(mime, /^To: pat@analytics\.example\.com\r\nSubject: A made-up hello\r\n/);
  const f = await ADD.placedFile(c.row, res, { by: 'Owner A', at: '2026-12-08T11:10:00Z' });
  assert.equal(f.path, 'drafts/d-g1.placed.json');
  assert.deepEqual(Object.keys(f.record), ['v', 'draft_id', 'where', 'at', 'by', 'ref', 'draft_sha256']);
  assert.deepEqual(f.record.ref, { gmail_draft_id: 'r-made-up-1', gmail_message_id: 'm-made-up-1', gmail_thread_id: 't-made-up-1' });
  assert.equal(f.record.draft_sha256, c.row.approved.draft_sha256, 'the placing names the bytes that were signed off');
  assert.ok(!f.path.endsWith('d-g1.json'), 'never the draft itself');
  // Read back: the placing is not an Outbox draft, and the draft cannot be placed twice.
  const V2 = ADD.readGmailVault({ ...(await vault()), [f.path]: f.text });
  assert.equal(V2.outbox.length, 1);
  assert.equal(ADD.placedFor(V2, 'd-g1').length, 1);
  assert.deepEqual(ADD.unplacedFile('d-g1'), { path: 'drafts/d-g1.placed.json', text: null });
});

test('G1: refuses a changed draft, an unsigned draft, an unknown signer, a draft without basis, and one the rules refuse', async () => {
  const files = await vault();
  const changed = { ...files, 'drafts/d-g1.json': JSON.stringify({ ...JSON.parse(files['drafts/d-g1.json']), subject: 'Changed after sign-off' }, null, 2) + '\n' };
  assert.match((await check(changed)).problems.join(), /changed after it was signed off/);
  assert.match((await check(await vault({ sign: false }))).problems.join(), /not signed off/);
  assert.match((await check(await vault({ keyRecorded: false }))).problems.join(), /not pinned/);
  assert.match((await check(await vault({ basis: false }))).problems.join(), /no recorded basis/);
  const leaky = { ...files, 'drafts/d-g1.json': JSON.stringify({ ...JSON.parse(files['drafts/d-g1.json']), text: 'key: ' + '-----BEGIN ' + 'PRIVATE KEY-----' + '\n' }, null, 2) + '\n' };
  assert.match((await check(leaky)).problems.join(), /private key/);
  assert.match((await ADD.addCheck(readVault(files), 'nope', [])).problems.join(), /no Outbox draft/);
  const c = await ADD.addCheck(readVault(leaky), 'd-g1', []); assert.equal(c.raw, '', 'nothing to place when refused');
});

test('G1: a key record whose code is not its fingerprint is not pinned', async () => {
  const files = await vault();
  files['crm/keys/p01.json'] = { ...files['crm/keys/p01.json'], fp: 'sha256:1111111111111111' };
  assert.equal((await ADD.pinnedKeys(readVault(files), ['sha256:1111111111111111'])).length, 0);
});

test('G1 (security G1-1): a self-made key record with a well-formed verifier is refused unless its fingerprint is pinned in the build', async () => {
  const files = await vault();
  const rec = files['crm/keys/p01.json'];
  // Looks fully verified: a k1 verifier code, its fingerprint and a made-up signature; still not on the approvers list.
  files['crm/keys/p01.json'] = { ...rec, verifier: rec.code, verifier_fp: 'sha256:2222222222222222', sig: 'AAAA' };
  assert.match((await check(files, [])).problems.join(), /not pinned/);
  assert.match((await check(files, ['sha256:3333333333333333'])).problems.join(), /not pinned/);
  assert.deepEqual((await check(files)).problems, [], 'only a fingerprint pinned in the build makes a signer');
  assert.deepEqual(C.APPROVERS, [], 'no approver until the keeper pins one with Dinis\'s yes');
  assert.deepEqual(CFG.approvers, []);
});

test('experiment toggle: one entry, ux\'s shape, off by default', () => {
  const x = JSON.parse(readFileSync(new URL('../gmail/experiment.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(x).sort(), ['default', 'id', 'line', 'owner', 'title']);
  assert.equal(x.default, false);
});
