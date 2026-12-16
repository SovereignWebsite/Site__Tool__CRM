// P2b: the feedback box's record, path and offer (crm/site/page-feedback.mjs), under crm.security's Q1 to Q3, F-1 and
// B-1 to B-5 (Site__Agent__Security 47423cf, 5f1ab67). Made-up values. By cl-2.crm.dev@dinis gen 3, 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as PF from '../site/page-feedback.mjs';
import { FEEDBACK_VAULT_ID } from '../site/feedback-vault.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KNOWN = ['today', 'board', 'person', 'company'];
const base = { page: 'board', known: KNOWN, text: 'The board should say who waits.', at: '2026-12-16T19:30:00Z', id: '2026-12-16-0123456789ab', signer: 'sha256:0123456789abcdef', version: 'abc1234' };

test('Q1: the vault is the reviewed constant, and the built site ships that same id (no stand-in can ship)', () => {
  assert.equal(FEEDBACK_VAULT_ID, 'o5nxkkwh');
  const src = readFileSync(join(ROOT, 'crm/site/feedback-vault.mjs'), 'utf8');
  assert.equal((src.match(/export /g) || []).length, 1, 'the module exports the id alone');
  const built = join(ROOT, 'crm/_build/site/feedback-vault.mjs');
  if (existsSync(built)) assert.equal(readFileSync(built, 'utf8'), src, 'the built module is the source module, unchanged');
  assert.doesNotMatch(readFileSync(join(ROOT, 'crm/site/page-feedback.mjs'), 'utf8'), /o5nxkkwh/, 'the id lives in one place only');
});

test('B-1, F-1, Q2: the record holds the listed fields only; no route, no name; by is "the owner"', () => {
  const { path, record } = PF.feedbackFile(base);
  assert.deepEqual(Object.keys(record), PF.FIELDS);
  assert.equal(record.by, 'the owner');
  assert.equal(record.schema, 'crm.page-feedback/1');
  assert.equal(path, 'crm/feedback/board/2026-12-16-0123456789ab.json');
  assert.ok(!('route' in record));
  const p = PF.feedbackFile({ ...base, page: 'person' });
  assert.equal(p.path, 'crm/feedback/person/2026-12-16-0123456789ab.json');
  assert.doesNotMatch(JSON.stringify(p.record), /#\//, 'nothing of the address reaches the record');
});

test('B-2: the path cannot be steered: page from the allowlist only, id only as made here', () => {
  for (const page of ['../manifest', 'board/../../x', 'unknown-page', '', 'Board', 'person/p1']) assert.throws(() => PF.feedbackFile({ ...base, page }), /no notes folder/, page);
  for (const id of ['../x', '2026-12-16-XYZ', '2026-12-16', 'a/b', '2026-12-16-0123456789ab/../x']) assert.throws(() => PF.feedbackFile({ ...base, id }), /file name/, id);
  const ids = new Set(Array.from({ length: 50 }, () => PF.feedbackId(new Date('2026-12-16T19:30:00Z'))));
  assert.equal(ids.size, 50, 'crypto random: no two the same');
  for (const id of ids) assert.match(id, PF.ID);
  assert.equal(PF.feedbackId(new Date('2026-12-16T23:59:59Z'), () => new Uint8Array([0, 1, 2, 253, 254, 255])), '2026-12-16-000102fdfeff');
});

test('B-3: plain text, capped at 2,000 characters, line breaks kept, NUL refused; a time from the clock and a signer', () => {
  assert.equal(PF.feedbackFile({ ...base, text: 'a\r\nb\rc' }).record.text, 'a\nb\nc');
  assert.ok(PF.feedbackFile({ ...base, text: 'é'.repeat(2000) }));
  assert.throws(() => PF.feedbackFile({ ...base, text: 'x'.repeat(2001) }), /1 characters too long/);
  assert.throws(() => PF.feedbackFile({ ...base, text: '   \n' }), /Write something/);
  assert.throws(() => PF.feedbackFile({ ...base, text: 'a\u0000b' }), /NUL/);
  assert.throws(() => PF.feedbackFile({ ...base, text: 42 }), /Write something/);
  assert.throws(() => PF.feedbackFile({ ...base, at: '2026-12-16' }), /clock/);
  assert.throws(() => PF.feedbackFile({ ...base, signer: '' }), /Log in/);
  assert.equal(PF.feedbackFile({ ...base, version: '<b>' }).record.site_version, 'unknown');
  assert.equal(PF.countLine(''), 'Write something to send.');
  assert.equal(PF.countLine('x'.repeat(2003)), 'Too long by 3 characters. Shorten it to send.');
  assert.equal(PF.canSend('x'.repeat(2001)), false);
});

test('B-5: offered only with the key, a log-in, a write key, ownership and a token; each lack says why', () => {
  const all = { held: true, signer: true, writable: true, owns: 'owner', token: true };
  assert.deepEqual(PF.offer(all), { ok: true });
  for (const owns of ['root', 'created']) assert.equal(PF.offer({ ...all, owns }).ok, true);
  assert.match(PF.offer({ ...all, held: false }).why, /does not keep the feedback vault's key/);
  assert.match(PF.offer({ ...all, signer: false }).why, /Log in first/);
  assert.match(PF.offer({ ...all, writable: false }).why, /only a read key/);
  for (const owns of [null, '', 'member', undefined]) assert.match(PF.offer({ ...all, owns }).why, /not the feedback vault's owner/);
  assert.match(PF.offer({ ...all, token: false }).why, /no access token/);
  assert.equal(PF.offer().ok, false);
});

test('the drawer shows the words whole and escaped, and points to the sealed Feedback drawer', () => {
  const { path, record } = PF.feedbackFile({ ...base, text: '<img src=x onerror=alert(1)> & more' });
  const html = PF.confirmHtml({ ...record, sig: 'x' }, path, { esc });
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt; &amp; more/);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /not the vault open here/);
  for (const state of ['start', 'no', 'box']) assert.match(PF.sectionHtml({ esc, state, why: '<b>', keep: '<i>', pageTitle: '<u>' }), /data-fb-open/);
  assert.doesNotMatch(PF.sectionHtml({ esc, state: 'box', keep: '<i>', pageTitle: '<u>' }), /<i>|<u>/);
  assert.match(PF.failLine('a file is already at that place.'), /^Not sent: a file is already at that place\. Nothing was written/);
});
