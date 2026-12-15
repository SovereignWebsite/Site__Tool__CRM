// Feedback with pasted screenshots (org-task0089): feedback.mjs's pure parts. Made-up data. By cl-1.crm.admin-dev,
// 2 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as FB from '../site/feedback.mjs';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('the route sent with it keeps the path and demo= only', () => {
  assert.equal(FB.safeRoute('#/company/o06?log=1'), '#/company/<id>', 'F5-4: a company id is not sent either');
  assert.equal(FB.safeRoute('#/today?demo=member&who=mine'), '#/today?demo=member');
  assert.equal(FB.safeRoute('#/me?open=sgit_private_vault_abc:def'), '#/me');
  assert.equal(FB.safeRoute('#/x<script>'), '#/xscript');
});

test('Sent with it: route, version, screen, theme, profile, time; nothing else', () => {
  const c = FB.sentWith({ hash: '#/board?owner=Ana', version: 'v0.1.230 (abc1234)', width: 390.4, height: 844, dark: true, profile: 'owner', at: '2026-12-02T13:59:01.123Z' });
  assert.deepEqual(Object.keys(c).sort(), ['at', 'profile', 'route', 'screen', 'theme', 'version']);
  assert.equal(FB.sentWithLine(c), 'Page #/board · version v0.1.230 (abc1234) · screen 390x844 · dark · owner · 2026-12-02 13:59 UTC');
});

test('the dialog: Dinis\'s note above the screenshots, verbatim; the people-only line only for a people-only vault; escaped', () => {
  const c = FB.sentWith({ hash: '#/today', profile: 'member', at: '2026-12-02T14:00:00Z' });
  const d = FB.dialogHtml({ context: c, draft: '<b>hi</b>' });
  assert.ok(d.indexOf(FB.esc(FB.NOTE)) > 0 && d.indexOf(FB.esc(FB.NOTE)) < d.indexOf('id="fb-zone"'), 'the note is above the screenshot area');
  assert.equal(FB.NOTE, "Please don't share data in screenshots: no contacts, emails or other private details. Your message and screenshots go to Dinis and the team's agents.");
  assert.doesNotMatch(d, /people-only/); assert.match(FB.dialogHtml({ context: c, peopleOnly: true }), /This vault is people-only\. Screenshots of it will reach the agents too\./);
  assert.doesNotMatch(d, /<b>hi/); assert.match(d, /id="fb-send">Send<\/button>/); assert.match(d, /id="fb-choose">Choose a photo<\/button>/);
  assert.match(FB.thumbHtml({ url: 'blob:x', alt: '' }, 1), /alt="Screenshot 2"/);
  assert.doesNotMatch(FB.thumbHtml({ url: 'blob:x', alt: '"><img src=x>' }, 0), /<img src=x>/);
});

test('the message: words required, at most five pictures, alt text defaults', () => {
  const c = FB.sentWith({ hash: '#/today' });
  assert.throws(() => FB.feedbackMessage({ text: '  ', context: c }), /write what happened/);
  assert.throws(() => FB.feedbackMessage({ text: 'x', pictures: Array(4).fill({ type: 'image/webp', data: 'AA' }), context: c }), /at most 3/);
  assert.equal(FB.fitsTogether([700000, 700000], 100000), true); assert.equal(FB.fitsTogether([700000, 700000], 300000), false); // 1.5 MB in all
  const m = FB.feedbackMessage({ text: ' The board is slow. ', pictures: [{ type: 'image/webp', data: 'AA' }], context: c, from: 'Pat Example' });
  assert.equal(m.type, 'crm.feedback/v1'); assert.equal(m.text, 'The board is slow.'); assert.equal(m.pictures[0].alt, 'Screenshot 1');
});

test('the draft and Your feedback, kept in this browser', () => {
  const s = mem();
  FB.keepDraft(s, 'half a thought'); assert.equal(FB.readDraft(s), 'half a thought'); FB.keepDraft(s, ''); assert.equal(FB.readDraft(s), '');
  FB.noteSent(s, { text: 'First line\nmore', pictures: 2, at: '2026-12-02T14:00:00Z' });
  assert.equal(FB.sentList(s)[0].first, 'First line');
  assert.match(FB.yourFeedbackHtml(FB.sentList(s)), /<h2 id="h-your-feedback">Your feedback<\/h2>.*First line.*2026-12-02 · 2 pictures/s);
  assert.equal(FB.yourFeedbackHtml([]), '');
});

test('who it goes to, and the signed request (vault-app limits, envelope v3)', async () => {
  const { LIMITS } = await import('../site/feedback-seal.mjs');
  assert.equal(FB.MAX_PICTURES, LIMITS.pictures); assert.equal(FB.MAX_TOTAL, LIMITS.picturesBytes);
  assert.equal(FB.recipientsLine([{ kind: 'person', name: 'dinis.cruz' }, { kind: 'agent', name: 'cl-1.conductor.crm@SovereignWebsite.dinis' }, { kind: 'agent', name: 'cl-1.crm.pm' }]), 'Goes to: Dinis Cruz, cl-1.conductor.crm, cl-1.crm.pm.');
  assert.equal(FB.recipientsLine([]), '');
  const message = FB.feedbackMessage({ text: 'Made up', context: { route: '#/today' }, from: 'Pat Example' });
  const bundle = { signing_fingerprint: 'sha256:aa', fingerprint: 'sha256:bb', encrypt: 'E', sign: 'S', label: 'L', secret: 'never' };
  const r = FB.signedRequest({ message, sig: 'SIG', bundle, site: 'https://crm.example', at: '2026-12-02T14:00:00Z' });
  assert.equal(r.type, 'crm.feedback/v1'); assert.equal(r.signed.sig, 'SIG'); assert.equal(r.signed.key, 'sha256:aa');
  assert.deepEqual(JSON.parse(r.items_json), message); assert.equal(r.signed.bundle.secret, undefined);
  assert.equal(FB.b64(new TextEncoder().encode('hi')), 'aGk=');
});

test('F5, E2: Feedback names the person or thread page, never whose it is', () => {
  assert.equal(FB.safeRoute('#/person/ana-example'), '#/person/<id>');
  assert.equal(FB.safeRoute('#/thread/t-001'), '#/thread/<id>');
  assert.equal(FB.safeRoute('#/search?q=ana'), '#/search');
  assert.equal(FB.safeRoute('#/debrief/2026-12-09/person/ana-a'), '#/debrief/2026-12-09/person/<id>', 'F5-4-1');
  assert.equal(FB.safeRoute('#/debrief/2026-12-09/company/acme'), '#/debrief/2026-12-09/company/<id>');
  assert.equal(FB.safeRoute('#/event/days-2026-12-09/ana-a'), '#/event/days-2026-12-09/<id>');
  assert.equal(FB.safeRoute('#/draft/ana-a'), '#/draft/<id>');
  assert.equal(FB.safeRoute('#/debriefs/2026-12-09'), '#/debriefs/2026-12-09', 'a day is not a person');
  assert.equal(FB.safeRoute('#/today'), '#/today');
});
