// The access token for writing: asked once, then kept sealed to the browser (token.mjs). No real token: made-up
// strings. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as TK from '../site/token.mjs';

test('the token in memory wins, then the saved one, then the typed one', () => {
  assert.deepEqual(TK.pickToken({ held: 'h', saved: 's', typed: 't' }), { token: 'h', source: 'held' });
  assert.deepEqual(TK.pickToken({ held: '', saved: 's', typed: 't' }), { token: 's', source: 'saved' });
  assert.deepEqual(TK.pickToken({ saved: '  ', typed: ' t ' }), { token: 't', source: 'typed' });
  assert.deepEqual(TK.pickToken({}), { token: '', source: null });
});

test('a saved token means the write asks for nothing', () => {
  const first = TK.pickToken({ held: '', saved: 'kept-one', typed: '' });
  assert.equal(first.token, 'kept-one');
  assert.equal(TK.keepPlan({ source: first.source, ok: true, canSeal: true }), 'none'); // already kept: nothing to do
});

test('a typed token is kept only after a write with it went through', () => {
  assert.equal(TK.keepPlan({ source: 'typed', ok: true, canSeal: true }), 'browser');
  assert.equal(TK.keepPlan({ source: 'typed', ok: false, canSeal: true }), 'none');
  assert.equal(TK.keepPlan({ source: 'typed', ok: true, canSeal: false }), 'tab');
  assert.equal(TK.keepPlan({ source: 'held', ok: true, canSeal: true }), 'none');
});

test('the notes say where it is kept, and only that', () => {
  assert.match(TK.KEPT_NOTE.browser, /sealed to its own key/);
  assert.match(TK.KEPT_NOTE.tab, /this tab only/);
  assert.equal(TK.KEPT_NOTE.none, '');
  assert.equal(TK.TOKEN_SLOT, 'token:sg-send');
});

// R2-2 (cl-2.crm.security, Site__Agent__Security 307de3c): no silent use of a saved token; no token from a code kept
// without the person's yes.
test('the write panel says which token it will use', () => {
  assert.match(TK.usingLine('browser'), /kept on this browser sealed to its key/);
  assert.match(TK.usingLine('tab'), /in this tab/);
});

test('a token carried in a code is kept only on yes, and only from a trusted sender', () => {
  assert.equal(TK.grantPlan({ offered: true, trusted: true, confirmed: true }), 'keep');
  assert.equal(TK.grantPlan({ offered: true, trusted: true, confirmed: false }), 'skip');
  assert.equal(TK.grantPlan({ offered: true, trusted: false, confirmed: true }), 'none');
  assert.equal(TK.grantPlan({ offered: false, trusted: true, confirmed: true }), 'none');
});

test('the question names the sender and says when it would replace the kept token', () => {
  assert.match(TK.grantQuestion({ from: 'cl-2.crm.blackhat-eu' }), /from cl-2\.crm\.blackhat-eu\. Keep it on this browser/);
  assert.match(TK.grantQuestion({ from: 'x', replaces: true }), /in place of the one this browser already keeps/);
  assert.match(TK.grantQuestion({}), /from the sender/);
});

test('receive keeps a carried token only through grantPlan and the confirmToken answer (reads the code)', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../site/me.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('export async function receive('), src.indexOf('// The personal vault'));
  assert.match(body, /confirmToken/);
  assert.match(body, /grantPlan\(\{ offered, trusted, confirmed \}\) === 'keep'/);
  assert.equal((body.match(/keep\(id, 'token:sg-send'/g) || []).length, 1, 'one place keeps the token, after the plan');
  const app = await readFile(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /confirm: confirmSender, confirmToken,/);
  assert.match(app, /id="w-using"/);
  assert.match(app, /id="w-forget"/);
});

test('J-1: every loadVault that passes the saved token says it is the browser\'s (reads the code)', async () => {
  const { readFile } = await import('node:fs/promises');
  const app = await readFile(new URL('../site/app.js', import.meta.url), 'utf8');
  for (const m of app.matchAll(/loadVault\([^\n]*?ME\.savedToken\(\)\)?[^\n]*?\)/g)) assert.match(m[0], /'browser'\)$/, m[0]);
  assert.match(app, /TOKEN_WHERE = where \|\| \(token && !remember \? 'tab' : 'browser'\)/);
});
