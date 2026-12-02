// The self-serve join's screens (crm/site/join.mjs, org-task0063): the step kept in this browser, what Send my key says,
// and the words of S, F, W and R. By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as JN from '../site/join.mjs';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('the step: send first, kept, cleared; only to=onboarding takes the route', () => {
  const s = mem();
  assert.equal(JN.readStep(s).step, 'send');
  JN.setStep(s, 'show', '2026-12-01T17:00:00Z'); assert.deepEqual(JN.readStep(s), { step: 'show', at: '2026-12-01T17:00:00Z' });
  s.setItem('crm.join.step', '{"step":"nonsense"}'); assert.equal(JN.readStep(s).step, 'send');
  JN.setStep(s, 'wait'); JN.clearStep(s); assert.equal(JN.readStep(s).step, 'send');
  assert.equal(JN.readStep(null).step, 'send');
  assert.equal(JN.selfServe({ to: 'onboarding' }), true); assert.equal(JN.selfServe({ by: 'Dinis' }), false); assert.equal(JN.selfServe(null), false);
});

test('Send my key says what happened in plain words', () => {
  assert.deepEqual(JN.sendResult({ sent: true }), { ok: true, text: 'Sent' });
  assert.equal(JN.sendResult({ sent: false, why: 'the sign-up lane is not set up yet' }, 'Sam').manual, true);
  assert.match(JN.sendResult({ sent: false, why: 'the sign-up lane is not set up yet' }, 'Sam').text, /Send your QR code to Sam instead\./);
  assert.equal(JN.sendResult(new Error('offline')).text, 'Your key did not send. Check your connection and press Send my key again.');
  assert.equal(JN.sendResult({ sent: false, why: 'sent less than a minute ago: wait a moment' }).text, 'Not sent: sent less than a minute ago: wait a moment.');
});

test('S, F, W and R, in the record\'s words; names are escaped', () => {
  assert.match(JN.joinSection({ step: { step: 'send' }, by: 'Sam' }), /id="join-send">Send my key<\/button>.*Sam's onboarding assistant, sealed so only it can read it/s);
  const f = JN.joinSection({ step: { step: 'show' }, by: 'Sam', code: '95DC 5729 1C18 3F80', qr: 'data:image/gif;base64,R0lG' });
  assert.match(f, /Show Sam it is you/); assert.match(f, /Share this with Sam/); assert.match(f, /read this out: <strong class="mono join-code">95DC 5729 1C18 3F80/);
  const now = Date.parse('2026-12-02T18:00:00Z');
  assert.doesNotMatch(JN.joinSection({ step: { step: 'wait', at: '2026-12-02T17:00:00Z' }, by: 'Sam', now }), /Still waiting/);
  assert.match(JN.joinSection({ step: { step: 'wait', at: '2026-12-01T17:00:00Z' }, by: 'Sam', now }), /Still waiting\. Send Sam the picture again/);
  assert.match(JN.readyHtml('Sam'), /Sam confirmed it's you\..*Open your vault/s);
  assert.doesNotMatch(JN.joinSection({ step: { step: 'send' }, by: '<b>x</b>' }), /<b>x/);
});

test('what joining lists, in plain words, beside Send my key', () => {
  assert.match(JN.JOIN_LISTING, /^Joining lists you on the team page: your full name, your role, a photo if Dinis has one, and your key's public part/);
  assert.match(JN.JOIN_LISTING, /you can ask to be taken off\.$/);
  assert.ok(JN.joinSection({ step: { step: 'send' }, by: 'Sam' }).includes(`<p class="small muted join-listing">${JN.JOIN_LISTING}</p>`));
});
