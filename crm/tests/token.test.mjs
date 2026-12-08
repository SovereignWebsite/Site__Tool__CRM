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
