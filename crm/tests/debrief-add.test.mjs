// R39-0c, "Add a detail" (crm/site/debrief-add.mjs) under cl-8.crm.security's A1 to A6 and C1 to C6 (Site__Agent__Security
// a05c486). Made-up people at example domains only; keys made here for the test. By cl-8.crm.llm-dev@dinis gen 2,
// 10 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as CRM from '../model/crm.mjs';
import * as DB from '../model/debriefs.mjs';
import * as ADD from '../site/debrief-add.mjs';
import { canonicalBytes, verifyStatement, b64, pem, fingerprint } from '../vendor/pki/v0.2.28/keys.js';
import { makeReadTools } from '../llm/tools.mjs';

const j = (o) => JSON.stringify(o);
const MARK = 'ZZ-ADD-MARKER-5521';
const files = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', name: 'Made-up Conference week' }),
  'crm/gatherings/made-up-2026.json': j({ schema: 'crm.gathering/1', id: 'made-up-2026', name: 'Made-up Conference 2026', starts: '2026-12-08', ends: '2026-12-10', added_by: 'day-agent', added_at: '2026-12-08T08:00:00Z' }),
  'people/ana-a.json': j({ schema: 'crm.person/1', id: 'ana-a', name: 'Ana Example', emails: ['ana@acme.example'], added_at: '2026-12-09T10:00:00Z' }),
  'days/2026-12-09/people/ana-a/record.json': j({ schema: 'bh.person/1', id: 'person:ana-a', day: '2026-12-09', name: 'Ana Example', added_at: '2026-12-09T10:00:00Z' }),
  'days/2026-12-09/people/ana-a/notes.md': '# Who\n\nA made-up person.\n',
  'days/2026-12-09/people/bo-b/record.json': j({ schema: 'bh.person/1', id: 'person:bo-b', day: '2026-12-09', name: 'Bo Example' }),
});
const read = (f) => CRM.readVault(f);
async function keyPair() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const der = new Uint8Array(await crypto.subtle.exportKey('spki', k.publicKey));
  return { priv: k.privateKey, sign: pem(der, 'PUBLIC KEY'), fp: await fingerprint(der) };
}
const signWith = async (k, rec) => ({ ...rec, sig: b64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.priv, canonicalBytes(rec)))) });
const AT = '2026-12-11T09:12:00Z', STEM = '20261211t091200z-1a2b3c4d';

test('R39-0c: the stem is the UTC time and 8 hex, lower case; the path comes from the reader\'s own list (A1, C2)', () => {
  assert.equal(ADD.addStem(new Date('2026-12-11T09:12:00.456Z'), () => Uint8Array.from([0x1a, 0x2b, 0x3c, 0x4d])), STEM);
  assert.match(ADD.addStem(), ADD.STEM);
  const v = read(files());
  const { path, record } = ADD.additionFile(v, { date: '2026-12-09', slug: 'ana-a', text: 'Met again.\r\nLikes tea.', by: 'Made-up Owner', at: AT, stem: STEM, signer: 'sha256:0123456789abcdef' });
  assert.equal(path, `days/2026-12-09/people/ana-a/added/${STEM}.json`);
  assert.deepEqual(record, { schema: 'bh.addition/1', id: STEM, debrief: 'days/2026-12-09/people/ana-a', by: 'Made-up Owner', at: AT, text: 'Met again.\nLikes tea.', signer: 'sha256:0123456789abcdef' });
  for (const p of path.split('/')) assert.match(p.replace(/\.json$/, ''), /^[a-z0-9-]+$/, 'each part [a-z0-9-]');
  const bad = (o, re) => assert.throws(() => ADD.additionFile(v, { date: '2026-12-09', slug: 'ana-a', text: 'x', by: 'O', at: AT, stem: STEM, signer: 'sha256:0123456789abcdef', ...o }), re);
  bad({ slug: '../bo-b' }, /no debrief here/); bad({ slug: 'zz-z' }, /no debrief here/); bad({ date: '2026-12-9' }, /no debrief here/); bad({ slug: 'Ana-A' }, /no debrief here/);
  bad({ stem: '20261211T091200Z' }, /not made by this page/); bad({ stem: '../x' }, /not made by this page/);
  bad({ at: 'tomorrow' }, /clock/); bad({ signer: '' }, /Log in first/);
  bad({ text: '   ' }, /Write the detail first/); bad({ text: 'é'.repeat(8193) }, /over 16 KB/);
});

test('R39-0c: create only: a detail never replaces a file, and one save is exactly one new path under added/ (A2)', () => {
  const f = { ...files(), [`days/2026-12-09/people/ana-a/added/${STEM}.json`]: j({ schema: 'bh.addition/1', at: AT, text: 'there' }) };
  assert.throws(() => ADD.additionFile(read(f), { date: '2026-12-09', slug: 'ana-a', text: 'x', by: 'O', at: AT, stem: STEM, signer: 'sha256:0123456789abcdef' }), /already here/);
  const { path } = ADD.additionFile(read(files()), { date: '2026-12-09', slug: 'ana-a', text: 'x', by: 'O', at: AT, stem: STEM, signer: 'sha256:0123456789abcdef' });
  const before = Object.keys(files()), after = Object.keys({ ...files(), [path]: '{}' });
  assert.deepEqual(after.filter((p) => !before.includes(p)), [path]);
  assert.ok(path.startsWith('days/2026-12-09/people/ana-a/added/') && path.split('/').length === 6);
  // The app's write path refuses a file marked create that is already there (the guard's words are in app.js).
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /f\.create && FILES\[f\.path\] != null/); assert.match(app, /f\.create && fresh\.now\?\.\[f\.path\] != null/);
});

test('R39-0c: signatures: "You added" only on this browser\'s key with a passing check; others only against keys trusted here (A6, C1, C4)', async () => {
  const me = await keyPair(), other = await keyPair(), stranger = await keyPair();
  const base = { schema: 'bh.addition/1', id: STEM, debrief: 'days/2026-12-09/people/ana-a', by: 'Made-up Owner', at: AT, text: `Met again. ${MARK}` };
  const ctx = (o = {}) => ({ stem: STEM, ref: 'days/2026-12-09/people/ana-a', mine: { fp: me.fp, sign: me.sign }, keyFor: async (fp) => (fp === other.fp ? { sign: other.sign, label: 'Made-up Teammate' } : null), verify: verifyStatement, ...o });
  // C1: the one canonical form, trailing newline included.
  assert.equal(new TextDecoder().decode(canonicalBytes(base)).slice(-1), '\n');
  const mine = await signWith(me, { ...base, signer: me.fp });
  assert.equal((await ADD.additionState(mine, ctx())).state, 'mine');
  assert.equal(ADD.stateWords({ state: 'mine' }).head, 'You added this');
  // A changed text, a signer field naming my key over another key's signature, a stranger's key carried in the record.
  assert.equal((await ADD.additionState({ ...mine, text: 'changed' }, ctx())).state, 'bad');
  const forged = await signWith(stranger, { ...base, signer: me.fp });
  assert.equal((await ADD.additionState(forged, ctx())).state, 'bad', 'naming my key is not enough (P4)');
  const theirs = await signWith(other, { ...base, signer: other.fp });
  assert.deepEqual(await ADD.additionState(theirs, ctx()), { state: 'checked', fp: other.fp, label: 'Made-up Teammate' });
  const unknown = await signWith(stranger, { ...base, signer: stranger.fp, key: stranger.sign });
  assert.deepEqual(await ADD.additionState(unknown, ctx()), { state: 'unchecked', fp: stranger.fp }, 'a key carried in the record is never used (C4)');
  assert.match(ADD.stateWords({ state: 'unchecked', fp: stranger.fp }, 'X').line, /not checked/);
  // C2, C6: id, debrief and signer must be in what was signed, and match the file.
  assert.equal((await ADD.additionState(await signWith(me, { ...base, signer: me.fp, id: 'other' }), ctx())).state, 'bad');
  assert.equal((await ADD.additionState(await signWith(me, { ...base, signer: me.fp, debrief: 'days/2026-12-09/people/bo-b' }), ctx())).state, 'bad');
  assert.equal((await ADD.additionState({ ...base }, ctx())).state, 'unsigned');
  // No log-in here: my own signature is then checked like anyone's, never "You added".
  assert.equal((await ADD.additionState(mine, ctx({ mine: null }))).state, 'unchecked');
});

test('R39-0c: the reader says why a signed addition is refused (C2, C6) and never drops it', async () => {
  const me = await keyPair();
  const ref = 'days/2026-12-09/people/ana-a', P = `${ref}/added/`;
  const ok = await signWith(me, { schema: 'bh.addition/1', id: STEM, debrief: ref, by: 'O', at: AT, text: 'good', signer: me.fp });
  const f = { ...files(),
    [`${P}${STEM}.json`]: j(ok),
    [`${P}20261211t091300z-00000000.json`]: j(ok), // a copy under another name
    [`${P}20261211t091400z-00000000.json`]: j(await signWith(me, { schema: 'bh.addition/1', id: '20261211t091400z-00000000', by: 'O', at: AT, text: 'no ref', signer: me.fp })),
    [`${P}20261211t091500z-00000000.json`]: j({ schema: 'bh.addition/1', at: AT, text: 'old, unsigned' }),
  };
  const d = DB.debrief(read(f), '2026-12-09', 'ana-a');
  assert.deepEqual(d.since.items.map((i) => [i.text, i.signed]).sort(), [['good', true], ['old, unsigned', false]]);
  assert.deepEqual(d.since.bad.map((b) => b.why).sort(), ['it is signed, but what was signed does not name this debrief, its file and its signer', 'its id is not its file name']);
  const DBV = await import('../site/debriefs-view.mjs');
  const h = DBV.debriefPage(read(f), '2026-12-09', 'ana-a');
  assert.match(h, new RegExp(`data-addcheck="${P}${STEM}\\.json"`)); assert.match(h, /checking the signature/);
  assert.match(h, /Not signed: who added this is not checked\./); assert.doesNotMatch(h, /You added/, 'the page alone never says "You added"');
  const shown = ADD.shownAdditions(read(f), [`${P}${STEM}.json`, '../x', `${P}missing.json`]);
  assert.deepEqual(shown.map((s) => [s.stem, s.ref]), [[STEM, ref]]);
});

test('R39-0c: the form and the confirm step: text shown whole and escaped, hidden characters said, only on person pages', async () => {
  const v = read(files()), DBV = await import('../site/debriefs-view.mjs');
  const form = ADD.formFor(v, '2026-12-09', 'ana-a', '<b>kept</b>');
  assert.match(form, /<h2 id="add-h">Add a detail<\/h2>/); assert.match(form, /&lt;b&gt;kept&lt;\/b&gt;<\/textarea>/);
  assert.equal(ADD.formFor(v, '2026-12-09', 'zz-z'), ''); assert.equal(ADD.formFor(v, '../x', 'ana-a'), '');
  assert.match(DBV.debriefPage(v, '2026-12-09', 'ana-a', 'person', { add: form }), /Add a detail/);
  assert.doesNotMatch(DBV.debriefPage(v, '2026-12-09', 'ana-a'), /Add a detail/, 'no block unless the app gives one');
  const c = ADD.confirmHtml({ text: 'line one\n<script>x</script>‮evil', signer: 'sha256:0123456789abcdef', at: AT });
  assert.match(c, /<pre class="add-text" tabindex="0">line one\n&lt;script&gt;x&lt;\/script&gt;‮evil<\/pre>/);
  assert.match(c, /1 character that does not show \(line 2\)/); assert.match(c, /^<p>This is added as you wrote it:<\/p>/);
  assert.match(c, /It is a new file, signed by this browser's key sha256:0123456789abcdef; nothing in the debrief changes, and it cannot be changed or removed afterwards\./);
  // ux gen 2 A1 to A6 (16:02 UTC).
  assert.equal(ADD.countLine(''), 'Write something to add.'); assert.equal(ADD.countLine('é'.repeat(1200)), '1,200 of 16,000 characters');
  assert.equal(ADD.countLine('x'.repeat(16002)), 'Too long by 2 characters. Shorten it to add.');
  assert.equal(ADD.canAdd('  '), false); assert.equal(ADD.canAdd('x'.repeat(16001)), false); assert.equal(ADD.canAdd('ok'), true);
  assert.match(form, /<label for="add-text">What to add to this debrief<\/label>/); assert.match(form, /cannot be changed or removed afterwards/);
  assert.match(ADD.formFor(v, '2026-12-09', 'ana-a', ''), /<button type="submit" disabled>/);
  const w = ADD.addWords({ at: AT, signer: 'sha256:0123456789abcdef' });
  assert.deepEqual([w.go, w.back, w.done], ['Add it', 'Go back and edit', 'Added at 09:12 UTC on 2026-12-11, signed by this browser\'s key sha256:0123456789abcdef.']);
  assert.equal(w.fail('Not saved: the vault service did not answer. Nothing was written.'), 'Could not add this detail: the vault service did not answer. Nothing was written; what you wrote is still in the box.');
  assert.throws(() => ADD.additionFile(v, { date: '2026-12-09', slug: 'ana-a', text: 'x'.repeat(16001), by: 'O', at: AT, stem: STEM, signer: 'sha256:0123456789abcdef' }), /Too long by 1 character\. Shorten it to add\./);
});

test('R39-0c: the text stays out of storage, logs, the network, Ask and the agent (A5)', async () => {
  const src = readFileSync(new URL('../site/debrief-add.mjs', import.meta.url), 'utf8').replace(/^\/\/.*$/gm, '');
  assert.ok(!/\b(localStorage|sessionStorage|indexedDB|console|fetch|XMLHttpRequest|WebSocket|sendBeacon|postMessage|import\()\b/.test(src), 'debrief-add.mjs: no storage, log or network');
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8'), wire = app.slice(app.indexOf('function wireAdd()'), app.indexOf('function wireActions()'));
  assert.ok(wire.length > 100 && !/\b(localStorage|sessionStorage|console)\b/.test(wire), 'wireAdd keeps the text in memory only');
  const me = await keyPair();
  const f = { ...files(), [`days/2026-12-09/people/ana-a/added/${STEM}.json`]: j(await signWith(me, { schema: 'bh.addition/1', id: STEM, debrief: 'days/2026-12-09/people/ana-a', by: 'O', at: AT, text: `Secret ${MARK}`, signer: me.fp })) };
  const v = read(f), now = Date.parse('2026-12-11T12:00:00Z');
  const tools = makeReadTools({ v, crm: CRM, now, hide: (x) => x, cap: (x) => x });
  const args = { company: { name_or_id: 'acme' }, find_person: { name: 'ana' }, due: { days: 30 } };
  for (const t of tools) assert.ok(!String(await t.run(args[t.name] || {})).includes(MARK), t.name);
  for (const page of CRM.VIEW_PAGES) { let t = ''; try { t = CRM.viewMarkdown(CRM.pageView(v, page, { now })); } catch {} assert.ok(!t.includes(MARK), page); }
  const EVV = await import('../site/events-view.mjs'), EV = await import('../model/events.mjs');
  for (const g of EV.gatherings(v)) for (const o of [JSON.stringify(EVV.eventAskRecords(v, g.id)), EVV.eventPage(v, g.id, {}), EVV.eventPersonPage(v, g.id, 'ana-a', {})]) assert.ok(!String(o).includes(MARK), g.id);
});

// R39-0d, "Ask the researcher" (crm.security B1 to B6, D1 to D5, Security 97a2661). Made-up data only.
test('R39-0d: the ask record and path: from the reader\'s own list, 1 KB, create only, exactly one new path (B1, D4)', () => {
  const v = read(files());
  const { path, record } = ADD.askFile(v, { date: '2026-12-09', slug: 'ana-a', what: 'Where does Ana work now?\r\n', by: 'Made-up Owner', at: AT, stem: STEM, signer: 'sha256:0123456789abcdef' });
  assert.equal(path, `days/2026-12-09/people/ana-a/research/asks/${STEM}.json`);
  assert.deepEqual(record, { schema: 'bh.research-ask/1', id: STEM, debrief: 'days/2026-12-09/people/ana-a', what: 'Where does Ana work now?\n', created: AT, by: 'Made-up Owner', signer: 'sha256:0123456789abcdef' });
  const bad = (o, re) => assert.throws(() => ADD.askFile(v, { date: '2026-12-09', slug: 'ana-a', what: 'x', by: 'O', at: AT, stem: STEM, signer: 'sha256:0123456789abcdef', ...o }), re);
  bad({ slug: '../bo-b' }, /no debrief here/); bad({ stem: '20261211T120000Z' }, /not made by this page/); bad({ at: 'now' }, /clock/);
  bad({ what: ' ' }, /question first/); bad({ what: 'é'.repeat(513) }, /over 1 KB/); bad({ signer: '' }, /Log in first/);
  assert.throws(() => ADD.askFile(read({ ...files(), [path]: '{}' }), { date: '2026-12-09', slug: 'ana-a', what: 'x', by: 'O', at: AT, stem: STEM, signer: 'sha256:0123456789abcdef' }), /already here/);
  const after = Object.keys({ ...files(), [path]: '{}' }).filter((p) => !(p in files()));
  assert.deepEqual(after, [path]); assert.ok(path.startsWith('days/2026-12-09/people/ana-a/research/asks/'));
});

test('R39-0d: reading asks: signed checks, "You asked" only on this browser\'s key, answered only by findings present (C2, C4, C6, D2)', async () => {
  const me = await keyPair(), stranger = await keyPair();
  const ref = 'days/2026-12-09/people/ana-a', A = `${ref}/research/asks/`;
  const body = { schema: 'bh.research-ask/1', id: STEM, debrief: ref, what: 'Is ‮this right?', created: AT, by: 'O', signer: me.fp };
  const mine = await signWith(me, body);
  const f = { ...files(),
    [A + STEM + '.json']: j(mine),
    [A + STEM + '.reply.json']: j({ answer_findings: ['9'] }), // lists a finding that is not there (D2)
    [A + '20261211t121000z-00000000.json']: j(mine), // a copy under another name
    [A + '20261211t122000z-00000000.json']: j(await signWith(me, { ...body, id: '20261211t122000z-00000000', debrief: undefined })),
    [A + '20261211T123000Z.json']: j({ schema: 'bh.research-ask/1', by: 'O', created: '2026-12-11T12:30:00Z', what: 'old form, unsigned' }),
    [A + '20261211T124000Z.json']: j({ schema: 'bh.research-ask/1', by: 'O', created: '2026-12-11T12:40:00Z', what: 'answered one' }),
    [`${ref}/research/1.json`]: j({ schema: 'bh.finding/1', claim: 'A made-up claim.', researcher: 'r', written_at: '2026-12-11T13:00:00Z', ask: '20261211T124000Z' }),
  };
  const d = DB.debrief(read(f), '2026-12-09', 'ana-a'), asks = d.since.items.filter((i) => i.kind === 'ask');
  assert.deepEqual(asks.map((i) => [i.what, i.state, i.signed]).sort(), [['Is ‮this right?', 'taken', true], ['answered one', 'answered', false], ['old form, unsigned', 'waiting', false]]);
  assert.deepEqual(d.since.bad.map((b) => b.why).sort(), ['it is signed, but what was signed does not name this debrief, its file and its signer', 'its id is not its file name']);
  const ctx = { stem: STEM, ref, mine: { fp: me.fp, sign: me.sign }, keyFor: async () => null, verify: verifyStatement };
  assert.equal((await ADD.additionState(mine, ctx)).state, 'mine');
  assert.equal(ADD.stateWords({ state: 'mine' }, 'O', 'ask', '11 Dec 09:12').head, 'You asked this, 11 Dec 09:12');
  assert.equal(ADD.stateWords({ state: 'unchecked', fp: stranger.fp }, 'O', 'ask', '11 Dec 09:12').head, 'Asked 11 Dec 09:12; says it was asked by O');
  assert.equal((await ADD.additionState(await signWith(stranger, body), ctx)).state, 'bad', 'naming my key is not enough');
  assert.equal((await ADD.additionState({ ...mine, what: 'changed' }, ctx)).state, 'bad');
  const DBV = await import('../site/debriefs-view.mjs'), h = DBV.debriefPage(read(f), '2026-12-09', 'ana-a');
  assert.match(h, new RegExp(`data-addcheck="${A}${STEM}\\.json"`)); assert.match(h, /data-kind="ask"/);
  assert.match(h, /This text has 1 character that does not show, on line 1\./, 'D1: hidden characters said');
  assert.deepEqual(ADD.shownAdditions(read(f), [`${A}${STEM}.json`]).map((x) => [x.stem, x.ref]), [[STEM, ref]]);
});

test('R39-0d3: a record signed by a trusted key with by "Dinis Cruz" never heads as his; the label leads, the claim is said (crm.security R39-0c-2, R39-0d2-1)', async () => {
  const mate = await keyPair(), me = await keyPair();
  const ref = 'days/2026-12-09/people/ana-a', W = '11 Dec 09:12';
  const add = await signWith(mate, { schema: 'bh.addition/1', id: STEM, debrief: ref, by: 'Dinis Cruz', at: AT, text: 'Made up.', signer: mate.fp });
  const ask = await signWith(mate, { schema: 'bh.research-ask/1', id: STEM, debrief: ref, what: 'Made up?', created: AT, by: 'Dinis Cruz', signer: mate.fp });
  const ctx = { stem: STEM, ref, mine: { fp: me.fp, sign: me.sign }, keyFor: async (fp) => (fp === mate.fp ? { sign: mate.sign, label: 'Made-up Teammate' } : null), verify: verifyStatement };
  for (const rec of [add, ask]) assert.equal((await ADD.additionState(rec, ctx)).state, 'checked');
  const s = await ADD.additionState(add, ctx);
  const a = ADD.stateWords(s, 'Dinis Cruz'), q = ADD.stateWords(await ADD.additionState(ask, ctx), 'Dinis Cruz', 'ask', W);
  assert.equal(a.head, 'Added by Made-up Teammate'); assert.equal(q.head, `Asked ${W} by Made-up Teammate`);
  for (const w of [a, q]) assert.doesNotMatch(w.head, /Dinis Cruz/);
  assert.match(a.line, /the signature checks\. The file says it was added by Dinis Cruz\.$/); assert.match(q.line, /the signature checks\. The file says it was asked by Dinis Cruz\.$/);
  assert.doesNotMatch(ADD.stateWords(s, 'made-up teammate ').line, /The file says/, 'not said when by is the label');
  // Every other state says the record only claims it, for asks too; the line names an ask as asked.
  for (const st of ['unchecked', 'bad', 'unsigned']) {
    const w = ADD.stateWords({ state: st, fp: mate.fp }, 'Dinis Cruz', 'ask', W);
    assert.equal(w.head, `Asked ${W}; says it was asked by Dinis Cruz`); assert.doesNotMatch(w.line, /who added/); assert.doesNotMatch(w.line, /The file says/);
  }
  // Before the check runs, the page built for the browser says the same, never "Asked ... by Dinis Cruz".
  const f = { ...files(), [`${ref}/research/asks/${STEM}.json`]: j(ask), [`${ref}/added/${STEM}.json`]: j(add) };
  const DBV = await import('../site/debriefs-view.mjs'), h = DBV.debriefPage(read(f), '2026-12-09', 'ana-a');
  assert.match(h, /Asked [^<]*; says it was asked by Dinis Cruz<\/strong>/); assert.doesNotMatch(h, /Asked [^<;]* by Dinis Cruz/);
  assert.match(h, /Says it was added by Dinis Cruz, /); assert.doesNotMatch(h, />Added by Dinis Cruz/);
});

test('R39-0d: the form and confirm: only on person pages, question whole and escaped, hidden characters said; no cancel (B6)', async () => {
  const v = read(files()), DBV = await import('../site/debriefs-view.mjs');
  const form = ADD.askFormFor(v, '2026-12-09', 'ana-a', '<i>kept</i>');
  assert.match(form, /<h2 id="ask-h">Ask the researcher<\/h2>/); assert.match(form, /&lt;i&gt;kept&lt;\/i&gt;<\/textarea>/);
  assert.equal(ADD.askFormFor(v, '2026-12-09', 'zz-z'), '');
  assert.match(DBV.debriefPage(v, '2026-12-09', 'ana-a', 'person', { ask: form }), /Ask the researcher/);
  const c = ADD.askConfirmHtml({ what: 'q\n<script>x</script>‮', signer: 'sha256:0123456789abcdef', created: AT });
  assert.match(c, /<pre class="add-text" tabindex="0">q\n&lt;script&gt;x&lt;\/script&gt;‮<\/pre>/); assert.match(c, /1 character that does not show \(line 2\)/);
  const src = readFileSync(new URL('../site/debrief-add.mjs', import.meta.url), 'utf8') + readFileSync(new URL('../site/debriefs-view.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src.replace(/^\s*\/\/.*$/gm, ''), /cancel|withdraw/i, 'no cancel in scope (B6)');
});

test('R39-0d: the question stays out of storage, logs, the network, Ask and the agent (B2, B5, D5)', async () => {
  const me = await keyPair(), ref = 'days/2026-12-09/people/ana-a';
  const f = { ...files(),
    [`${ref}/research/asks/${STEM}.json`]: j(await signWith(me, { schema: 'bh.research-ask/1', id: STEM, debrief: ref, what: `Q-${MARK}`, created: AT, by: 'O', signer: me.fp })),
    [`${ref}/research/1.json`]: j({ schema: 'bh.finding/1', claim: `C-${MARK}`, researcher: 'r', written_at: '2026-12-11T13:00:00Z', ask: STEM, sources: [{ url: `https://news.example.com/S-${MARK}`, title: `S-${MARK}` }] }),
  };
  const v = read(f), now = Date.parse('2026-12-11T12:00:00Z');
  const tools = makeReadTools({ v, crm: CRM, now, hide: (x) => x, cap: (x) => x });
  const args = { company: { name_or_id: 'acme' }, find_person: { name: 'ana' }, due: { days: 30 } };
  for (const t of tools) assert.ok(!String(await t.run(args[t.name] || {})).includes(MARK), t.name);
  for (const page of CRM.VIEW_PAGES) { let t = ''; try { t = CRM.viewMarkdown(CRM.pageView(v, page, { now })); } catch {} assert.ok(!t.includes(MARK), page); }
  const EVV = await import('../site/events-view.mjs'), EV = await import('../model/events.mjs');
  for (const g of EV.gatherings(v)) for (const o of [JSON.stringify(EVV.eventAskRecords(v, g.id)), EVV.eventPage(v, g.id, {}), EVV.eventPersonPage(v, g.id, 'ana-a', {})]) assert.ok(!String(o).includes(MARK), g.id);
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8'), wire = app.slice(app.indexOf('function wireAdd()'), app.indexOf('function wireActions()'));
  assert.match(wire, /#ask-research/); assert.ok(!/\b(localStorage|sessionStorage|console|fetch)\b/.test(wire));
});

// R39-0d2: ux gen 2 Q1 to Q7 (16:08 UTC), crm.security R39-0d-1, qa Q39 to Q41 (QA 0cdc4e6). Made-up data only.
test('R39-0d2: ask words, an unsigned ask said, heads never from an unchecked by, NUL refused', async () => {
  const v = read(files()), DBV = await import('../site/debriefs-view.mjs');
  assert.equal(ADD.askCountLine(''), 'Write a question to ask.'); assert.equal(ADD.askCountLine('x'.repeat(12)), '12 of 1,000 characters');
  assert.equal(ADD.askCountLine('x'.repeat(1001)), 'Too long by 1 character. Shorten it to ask.'); assert.equal(ADD.canAsk('x'.repeat(1001)), false);
  const form = ADD.askFormFor(v, '2026-12-09', 'ana-a', '');
  assert.match(form, /<label for="ask-what">What should the researcher find out\?<\/label>/); assert.match(form, /may search the public web for it/); assert.match(form, /<button type="submit" disabled>/);
  const w = ADD.askWords(); assert.deepEqual([w.go, w.back], ['Ask it', 'Go back and edit']);
  assert.equal(w.fail('Not saved: x. Nothing was written.'), 'Could not send this question: x. Nothing was written; your question is still in the box.');
  const base = { date: '2026-12-09', slug: 'ana-a', by: 'O', at: AT, stem: STEM, signer: 'sha256:0123456789abcdef' };
  assert.throws(() => ADD.askFile(v, { ...base, what: 'x'.repeat(1001) }), /Too long by 1 character\. Shorten it to ask\./);
  assert.throws(() => ADD.askFile(v, { ...base, what: 'a\u0000b' }), /NUL/); assert.throws(() => ADD.additionFile(v, { ...base, text: 'a\u0000b' }), /NUL/);
  // Q39: the heading never takes the record's own "by" as fact.
  assert.equal(ADD.stateWords({ state: 'checked', fp: 'sha256:0123456789abcdef', label: 'Made-up Teammate' }, 'Dinis Cruz').head, 'Added by Made-up Teammate');
  for (const st of ['unchecked', 'bad', 'unsigned']) assert.equal(ADD.stateWords({ state: st, fp: 'sha256:0123456789abcdef' }, 'Dinis Cruz').head, 'Says it was added by Dinis Cruz');
  const ref = 'days/2026-12-09/people/ana-a';
  const f = { ...files(),
    [`${ref}/added/20261211t091500z-00000000.json`]: j({ schema: 'bh.addition/1', at: AT, by: 'Dinis Cruz', text: 'unsigned' }),
    [`${ref}/added/20261211t091600z-00000000.json`]: j({ schema: 'bh.addition/1', at: AT, by: 'O', text: 'a\u0000b' }),
    [`${ref}/research/asks/20261211T120000Z.json`]: j({ schema: 'bh.research-ask/1', by: 'O', created: '2026-12-11T12:00:00Z', what: 'unsigned ask' }),
    [`${ref}/research/asks/20261211T121000Z.json`]: j({ schema: 'bh.research-ask/1', by: 'O', created: '2026-12-11T12:10:00Z', what: 'a\u0000b' }),
    [`${ref}/research/1.json`]: j({ schema: 'bh.finding/1', claim: 'c1', researcher: 'r', written_at: '2026-12-11T13:00:00Z', ask: '20261211T120000Z' }),
    [`${ref}/research/2.json`]: j({ schema: 'bh.finding/1', claim: 'c2', researcher: 'r', written_at: '2026-12-11T14:30:00Z', ask: '20261211T120000Z' }),
  };
  const h = DBV.debriefPage(read(f), '2026-12-09', 'ana-a'), d = DB.debrief(read(f), '2026-12-09', 'ana-a');
  assert.match(h, /Says it was added by Dinis Cruz, /); assert.doesNotMatch(h, />Added by Dinis Cruz/);
  assert.match(h, /unsigned ask<\/p><p class="small muted">Not signed: who asked this is not checked\.<\/p>/);
  assert.match(h, /Answered 2 times; the latest at 11 Dec 14:30\./);
  assert.deepEqual(d.since.bad.map((b) => b.why).filter((x) => /NUL/.test(x)), ['it has a NUL character', 'it has a NUL character']);
  assert.match(ADD.confirmHtml({ text: '\u202E', signer: 'sha256:0123456789abcdef', at: AT }), /1 character that does not show/);
});
