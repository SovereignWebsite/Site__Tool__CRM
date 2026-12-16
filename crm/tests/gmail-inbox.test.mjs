// Tests for I1, the inbox read only on the Gmail page (Dinis, 16 Dec 2026: "the ability to access the inbox"), with
// made-up mail at reserved example domains and a stand-in for Google: no real token, no call to Google.
// By cl-2.crm.dev@dinis gen 1, 16 Dec 2026. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildGmail } from '../scripts/build-gmail.mjs';

const OUT = buildGmail(mkdtempSync(join(tmpdir(), 'gmail-inbox-')));
const G = (f) => import(join(OUT, f));
const O = await G('oauth.mjs'), A = await G('api.mjs'), I = await G('inbox.mjs'), C = await G('config.mjs');
const CFG = C.configFor('own-origin', '123-test.apps.googleusercontent.com');
const STATE = 'cd'.repeat(16);
const FAKE = 'test-token-not-real';
const b64u = (s) => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

test('I1: the inbox asks for exactly gmail.readonly, as its own token', () => {
  const u = new URL(O.authUrl(CFG, STATE, 'inbox'));
  assert.equal(u.searchParams.get('scope'), 'https://www.googleapis.com/auth/gmail.readonly');
  assert.equal(u.searchParams.get('response_type'), 'token');
  assert.equal(u.searchParams.get('include_granted_scopes'), 'false');
  assert.equal(u.searchParams.get('access_type'), null);
  assert.deepEqual(Object.keys(O.SCOPES).sort(), ['compose', 'inbox']);
  const ok = O.parseFragment(`#access_token=${FAKE}&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(O.READ_SCOPE)}&state=${STATE}`, STATE, 'inbox');
  assert.equal(ok.token, FAKE);
  // compose granted when inbox was asked, or both together: refused.
  assert.ok(O.parseFragment(`#access_token=${FAKE}&token_type=Bearer&scope=${encodeURIComponent(O.COMPOSE_SCOPE)}&state=${STATE}`, STATE, 'inbox').error);
  assert.ok(O.parseFragment(`#access_token=${FAKE}&token_type=Bearer&scope=${encodeURIComponent(O.READ_SCOPE + ' ' + O.COMPOSE_SCOPE)}&state=${STATE}`, STATE, 'inbox').error);
  assert.ok(O.parseFragment(`#access_token=${FAKE}&token_type=Bearer&scope=${encodeURIComponent(O.READ_SCOPE)}&state=${STATE}`, STATE, 'compose').error, 'a read token is never taken as compose');
  const info = { aud: CFG.client_id, scope: O.READ_SCOPE, expires_in: '3000' };
  assert.deepEqual(O.tokenInfoProblems(info, CFG, 'inbox'), []);
  assert.ok(O.tokenInfoProblems(info, CFG, 'compose').length);
});

test('I1: which scope was asked is kept beside the state, used once, and anything odd reads as compose', () => {
  const m = new Map(); const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  O.keepWant(store, 'inbox'); assert.equal(O.takeWant(store), 'inbox'); assert.equal(O.takeWant(store), 'compose');
  O.keepWant(store, 'send'); assert.equal(O.takeWant(store), 'compose');
});

test('I1: only threads list and get, read only; ids and page tokens checked; token in the header only', async () => {
  const calls = [];
  const f = async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, json: async () => ({ threads: [{ id: '18c0ffee' }], nextPageToken: 'n1' }) }; };
  const page = await A.listThreads(f, FAKE, { q: 'from:ana@example.com', max: 500 });
  assert.equal(page.nextPageToken, 'n1');
  const u = new URL(calls[0].url);
  assert.equal(u.pathname, '/gmail/v1/users/me/threads');
  assert.equal(u.searchParams.get('maxResults'), '50');
  assert.equal(u.searchParams.get('q'), 'from:ana@example.com');
  assert.equal(calls[0].init.method, undefined, 'a GET');
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${FAKE}`);
  assert.ok(!calls[0].url.includes(FAKE));
  assert.equal(calls[0].init.credentials, 'omit'); assert.equal(calls[0].init.referrerPolicy, 'no-referrer');
  await A.threadHeads(f, FAKE, '18c0ffee'); assert.match(calls[1].url, /threads\/18c0ffee\?format=metadata&metadataHeaders=From/);
  await A.getThread(f, FAKE, '18c0ffee'); assert.match(calls[2].url, /threads\/18c0ffee\?format=full$/);
  assert.throws(() => A.getThread(f, FAKE, '../drafts'), /thread id/);
  assert.throws(() => A.listThreads(f, FAKE, { pageToken: 'a b' }), /page token/);
  const src = readFileSync(join(OUT, 'api.mjs'), 'utf8');
  assert.ok(!/\/(modify|batchModify|trash|untrash|import|send)\b|\/labels\b|\/messages['"`?\/]/.test(src), 'api.mjs changes no mail and reads threads only');
  assert.equal(A.openThreadInGmail('18c0ffee'), 'https://mail.google.com/mail/u/0/#all/18c0ffee');
});

const MSG = (parts, headers = {}) => ({ id: 'm1', labelIds: ['INBOX'], snippet: 'It&#39;s ready &amp; waiting', payload: { mimeType: 'multipart/alternative', headers: Object.entries({ From: 'Ana Example <ANA@example.com>', To: 'me@example.org', Subject: 'The plan', Date: 'Tue, 15 Dec 2026 10:00:00 +0000', ...headers }).map(([name, value]) => ({ name, value })), parts } });

test('I1: a row from metadata: last sender, first subject, count, unread, snippet as text', () => {
  const r = I.threadRow({ id: 't1', snippet: 'It&#39;s ready &amp; waiting &lt;b&gt;', messages: [MSG([]), { ...MSG([], { From: 'Bo <bo@example.net>', Subject: 'Re: The plan' }), labelIds: ['UNREAD'] }] });
  assert.equal(r.subject, 'The plan'); assert.equal(r.from, 'Bo <bo@example.net>'); assert.equal(r.count, 2); assert.equal(r.unread, true);
  assert.equal(r.snippet, "It's ready & waiting <b>");
  assert.equal(I.threadRow({ id: 't2', messages: [] }).subject, '(no subject)');
});

test('I1: text/plain wins; HTML only is stripped to text, never kept as HTML; attachments by name only', () => {
  const m = I.messageView(MSG([{ mimeType: 'text/plain', body: { data: b64u('Hello Ana,\r\nsee you.') } }, { mimeType: 'text/html', body: { data: b64u('<p>Hello</p>') } }, { mimeType: 'application/pdf', filename: 'deck.pdf', body: { size: 20480, attachmentId: 'x' } }]));
  assert.equal(m.text, 'Hello Ana,\nsee you.'); assert.equal(m.fromHtml, false);
  assert.deepEqual(m.attachments, [{ name: 'deck.pdf', size: 20480 }]);
  const h = I.messageView(MSG([{ mimeType: 'text/html', body: { data: b64u('<html><head><style>p{}</style><script>alert(1)</script></head><body><p>Hi &amp; welcome</p><img src="https://tracker.example.com/p.gif"><a href="https://example.com/x">link</a><br>Bye</body></html>') } }]));
  assert.equal(h.fromHtml, true);
  assert.equal(h.text, 'Hi & welcome\nlink\nBye');
  assert.ok(!/[<>]|alert|tracker/.test(h.text));
  const nested = I.messageView(MSG([{ mimeType: 'multipart/mixed', parts: [{ mimeType: 'multipart/alternative', parts: [{ mimeType: 'text/plain', body: { data: b64u('deep text') } }] }] }]));
  assert.equal(nested.text, 'deep text');
  assert.equal(I.messageView(MSG([])).text, "It's ready & waiting", 'no body: the snippet, as text');
});

test('I1: hidden characters flagged; text cut at 64 KB', () => {
  assert.equal(I.messageView(MSG([{ mimeType: 'text/plain', body: { data: b64u('pay ‮otni‬ now') } }])).hidden, true);
  assert.equal(I.messageView(MSG([{ mimeType: 'text/plain', body: { data: b64u('plain') } }])).hidden, false);
  const big = I.messageView(MSG([{ mimeType: 'text/plain', body: { data: b64u('x'.repeat(70000)) } }]));
  assert.equal(big.cut, true); assert.equal(big.text.length, I.MAX_TEXT);
});

test('I1: the sender\'s address, and the CRM search link carries it only after #', () => {
  assert.equal(I.addressOf('Ana Example <ANA@example.com>'), 'ana@example.com');
  assert.equal(I.addressOf('bo@example.net'), 'bo@example.net');
  assert.equal(I.addressOf('"Weird" <not an address>'), '');
  assert.equal(I.crmSearch(CFG.crm, 'ana@example.com'), 'https://crm.tool.sovereignweb.site/app/#/search?q=ana%40example.com');
  assert.equal(I.crmSearch(CFG.crm, ''), '');
});

test('I1: the page shows mail with textContent only, keeps the read token in memory only, and has its own section', () => {
  const js = readFileSync(join(OUT, 'gmail.js'), 'utf8'), html = readFileSync(join(OUT, 'index.html'), 'utf8');
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(js), 'no HTML insertion');
  assert.ok(!/(local|session)Storage\.setItem\([^)]*READ/.test(js), 'the read token is never stored');
  assert.match(js, /pagehide', \(\) => \{ TOKEN = ''; READ = '';/);
  assert.match(html, /id="i-connect">Read my inbox</);
  assert.match(html, /read only/);
});

test('the Gmail page build holds every module its scripts import (vault.js grew writeresult.mjs and vault-cache.mjs)', () => {
  const seen = new Set(); const todo = ['gmail.js'];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    const src = readFileSync(join(OUT, f), 'utf8');
    for (const m of src.matchAll(/^\s*import[^'"]*['"](\.\/[^'"]+)['"]/gm)) {
      const dep = join(f, '..', m[1]).replace(/^\.\//, '');
      assert.ok(readFileSync(join(OUT, dep), 'utf8').length > 0, `${f} imports ${m[1]}, which the build must copy`);
      todo.push(dep);
    }
  }
  assert.ok(seen.has('writeresult.mjs') && seen.has('vault-cache.mjs'));
});
