// Tests for crm/llm/llm.mjs with fake providers only: no network, no key. Made-up records at reserved example domains.
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as LLM from '../llm/llm.mjs';
import { unsecret, redact, buildContext, messagesFor, costOf, formatCost, ledger, answerLabel, narrationText, localVoices, chromeLocal, sgVault, relay, ask, SYSTEM_PROMPT } from '../llm/llm.mjs';

const VIEW = {
  title: 'Example Analytics (demo)', vault: 'Example CRM (demo)',
  records: [
    { kind: 'company', data: { id: 'o01', name: 'Example Analytics (demo)', domain: 'analytics.example.com' } },
    { kind: 'person', data: { id: 'p01', name: 'Ana Costa', emails: ['ana.costa@analytics.example.com'] } },
    { kind: 'key', data: { person: 'p01', code: 'k1.' + 'A'.repeat(80), fp: 'sha256:0000000000000001' } },
  ],
};
const fakeKey = () => 'sk-or-v1-' + 'x'.repeat(40);

test('secrets are hidden before anything is sent', () => {
  assert.equal(unsecret(`key ${fakeKey()} end`), 'key [hidden] end');
  assert.equal(unsecret('m1.' + 'B'.repeat(70)), '[hidden]');
  assert.deepEqual(redact({ token: 'abc', nested: { password: 'x', ok: 'fine' } }), { token: '[hidden]', nested: { password: '[hidden]', ok: 'fine' } });
  const c = buildContext(VIEW);
  assert.ok(!c.text.includes('AAAA'), 'the key code is not in the context');
  assert.ok(c.text.includes('"code":"[hidden]"'));
  assert.ok(c.text.includes('ana.costa@analytics.example.com'));
  assert.equal(c.records, 3);
});

test('the context is capped and says what it left out', () => {
  const big = { title: 't', records: Array.from({ length: 50 }, (_, i) => ({ kind: 'note', data: 'x'.repeat(1000) + i })) };
  const c = buildContext(big, { maxChars: 5000 });
  assert.ok(c.truncated);
  assert.ok(c.chars < 5200);
  assert.match(c.text, /more records not sent/);
});

test('messages mark the records as material and refuse an empty question', () => {
  const m = messagesFor('Who is the contact?', buildContext(VIEW));
  assert.equal(m[0].content, SYSTEM_PROMPT);
  assert.match(m[1].content, /^<records>/);
  assert.equal(m.at(-1).content, 'Who is the contact?');
  assert.throws(() => messagesFor('  ', buildContext(VIEW)));
});

test('cost: reported wins, estimates carry a ~, unknown says so', () => {
  assert.deepEqual(costOf({ reported: 0.0012, source: 'OpenRouter usage.cost' }), { usd: 0.0012, source: 'OpenRouter usage.cost', estimated: false });
  const e = costOf({ usage: { in: 6000, out: 400 }, price: { in: 0.1e-6, out: 0.5e-6 } });
  assert.ok(Math.abs(e.usd - 0.0008) < 1e-12);
  assert.equal(formatCost(e), '~$0.0008 (estimate)');
  assert.equal(formatCost(costOf({})), 'cost unknown');
  assert.equal(formatCost({ usd: 0, estimated: false }), '$0');
  const b = ledger(); b.add({ cost: { usd: 0.01, estimated: false } }); b.add({ cost: e }); b.add({ cost: { usd: null } });
  const t = b.total(); assert.equal(t.n, 3); assert.equal(t.unknown, 1); assert.ok(t.estimated);
});

test('every answer is labelled, and narration says a model wrote it', () => {
  const l = answerLabel({ model: 'anthropic/claude-haiku-5.5', cost: { usd: 0.0008, estimated: true } }, { label: 'OpenRouter through the SG/Vault host' }, '2026-12-01T04:00:00Z');
  assert.equal(l, 'Written by a model: anthropic/claude-haiku-5.5 via OpenRouter through the SG/Vault host, 2026-12-01 04:00 UTC, ~$0.0008 (estimate)');
  assert.match(narrationText('Hello\n there'), /^This answer was written by a model\. Hello there$/);
  const voices = [{ name: 'Google UK English', lang: 'en-GB', localService: false }, { name: 'Daniel', lang: 'en-GB', localService: true }, { name: 'Amelie', lang: 'fr-FR', localService: true }];
  assert.deepEqual(localVoices(voices).map((v) => v.name), ['Daniel']);
});

test('chrome-local: absent, not downloaded, and a streamed answer at $0', async () => {
  assert.equal((await chromeLocal({}).available()).ok, false);
  assert.equal((await chromeLocal({ LanguageModel: { availability: async () => 'downloadable' } }).available()).canDownload, true);
  let seen = null;
  const LanguageModel = {
    availability: async () => 'available',
    create: async (o) => { seen = o; return { async *promptStreaming() { yield 'Ana '; yield 'Costa.'; }, destroy() {} }; },
  };
  const p = chromeLocal({ LanguageModel });
  assert.equal((await p.available()).ok, true);
  const deltas = [];
  const r = await ask({ provider: p, view: VIEW, question: 'Who?', onDelta: (t) => deltas.push(t) });
  assert.equal(r.content, 'Ana Costa.');
  assert.deepEqual(deltas, ['Ana ', 'Ana Costa.']);
  assert.equal(r.cost.usd, 0);
  assert.equal(seen.initialPrompts[0].role, 'system');
  assert.match(r.label, /^Written by a model: chrome-built-in via this device/);
});

test('sg-vault: maps the host reasons and passes the host cost through', async () => {
  assert.match((await sgVault({ llm: { available: async () => ({ ok: false, reason: 'ENOKEY' }) } }).available()).reason, /No model key/);
  const sg = { llm: {
    available: async () => ({ ok: true, model: 'anthropic/claude-haiku-5.5', remaining: { calls: null, cost: 1 } }),
    models: async () => [{ id: 'anthropic/claude-haiku-5.5' }],
    chat: async (req, on) => { on?.('Hi', 'Hi'); return { content: 'Hi', model: req.model, usage: { prompt_tokens: 10, completion_tokens: 2 }, cost: { value: 0.00002, source: 'stream', estimated: true }, id: 'g1' }; },
  } };
  const p = sgVault(sg, { model: 'anthropic/claude-haiku-5.5' });
  assert.deepEqual((await p.available()).models, ['anthropic/claude-haiku-5.5']);
  const book = ledger();
  const r = await ask({ provider: p, view: VIEW, question: 'Hello?', book });
  assert.deepEqual(r.usage, { in: 10, out: 2 });
  assert.equal(formatCost(r.cost), '~under $0.0001 (estimate)');
  assert.equal(book.calls.length, 1);
});

test('relay: https only, no Authorization header, OpenRouter cost used when present', async () => {
  assert.throws(() => relay({ baseUrl: 'http://relay.example.com/v1' }));
  let req = null;
  const fetchFn = async (url, init) => { req = { url, init }; return { ok: true, json: async () => ({ id: 'gen-1', model: 'anthropic/claude-haiku-5.5', choices: [{ message: { content: 'Answer' } }], usage: { prompt_tokens: 6000, completion_tokens: 400, cost: 0.00081 } }) }; };
  const p = relay({ baseUrl: 'https://relay.example.com/v1/', model: 'anthropic/claude-haiku-5.5', fetchFn });
  const r = await ask({ provider: p, view: VIEW, question: 'Summarise' });
  assert.equal(req.url, 'https://relay.example.com/v1/chat/completions');
  assert.equal(req.init.credentials, 'omit');
  assert.ok(!Object.keys(req.init.headers).some((h) => /authorization/i.test(h)));
  assert.ok(!req.init.body.includes('AAAA'));
  assert.deepEqual(r.cost, { usd: 0.00081, source: 'OpenRouter usage.cost', estimated: false });
  const p2 = relay({ baseUrl: 'https://relay.example.com/v1', model: 'm', prices: { m: { in: 1e-6, out: 1e-6 } }, fetchFn: async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: '' } }], usage: { prompt_tokens: 100, completion_tokens: 100 } }) }) });
  assert.equal((await ask({ provider: p2, view: VIEW, question: 'x' })).cost.estimated, true);
  const p3 = relay({ baseUrl: 'https://relay.example.com/v1', fetchFn: async () => ({ ok: false, status: 429 }) });
  await assert.rejects(ask({ provider: p3, view: VIEW, question: 'x' }), /429/);
});

test('confidential vaults: refused off the device, cautioned when unsaid, the browser model is neither', async () => {
  const { confidentialGate, CONFIDENTIAL_REFUSAL } = await import('../llm/llm.mjs');
  const off = { offDevice: true }, on = { offDevice: false };
  assert.equal(confidentialGate({ confidential: true }, off).refuse, CONFIDENTIAL_REFUSAL);
  assert.equal(CONFIDENTIAL_REFUSAL, 'This vault is marked confidential, so Ask is off. Dinis can change that.');
  assert.match(confidentialGate({ confidential: null }, off).caution, /does not say whether it is confidential/);
  assert.match(confidentialGate({}, off).caution, /does not say/);
  assert.deepEqual(confidentialGate({ confidential: false }, off), { refuse: null, caution: null });
  assert.deepEqual(confidentialGate({ confidential: true }, on), { refuse: null, caution: null });
  assert.equal(confidentialGate({ confidential: true }, { id: 'new' }).refuse, CONFIDENTIAL_REFUSAL, 'a provider without the flag is gated');
  assert.match(confidentialGate({ confidential: null }, {}).caution, /does not say/);
  assert.equal(confidentialGate({ confidential: true }, null).refuse, CONFIDENTIAL_REFUSAL);
  let called = 0;
  const p = { ...off, id: 'x', label: 'x', chat: async () => { called++; return { content: '' }; } };
  await assert.rejects(ask({ provider: p, view: { ...VIEW, confidential: true }, question: 'q' }), (e) => e.code === 'ECONFIDENTIAL');
  assert.equal(called, 0, 'nothing is sent for a confidential vault');
  assert.equal(chromeLocal({}).offDevice, false);
  assert.equal(sgVault({}).offDevice, true);
  assert.equal(relay({ baseUrl: 'https://relay.example.com/v1', fetchFn: async () => ({}) }).offDevice, true);
});

test('a provider that does not say where it sends is treated as off the device', async () => {
  const { confidentialGate, CONFIDENTIAL_REFUSAL } = await import('../llm/llm.mjs');
  assert.equal(confidentialGate({ confidential: true }, { id: 'x' }).refuse, CONFIDENTIAL_REFUSAL);
  assert.equal(confidentialGate({ confidential: true }, null).refuse, CONFIDENTIAL_REFUSAL);
  assert.equal(confidentialGate({ confidential: true }, { offDevice: false }).refuse, null);
});

test('the team: role-level records only, team questions spotted, and a labelled search without a model', async () => {
  const { teamRecords, isTeamQuestion, searchTeam, teamSearchText, TEAM_SEARCH_LABEL } = await import('../llm/llm.mjs');
  const { readFileSync } = await import('node:fs');
  const team = JSON.parse(readFileSync(new URL('./fixtures/team.json', import.meta.url), 'utf8'));
  const recs = teamRecords(team);
  assert.equal(recs.length, 4);
  assert.equal(recs[0].kind, 'team member');
  assert.deepEqual(Object.keys(recs[0].data).sort(), ['account', 'active', 'name', 'reports_to', 'role', 'state', 'waiting_on']);
  assert.ok(!JSON.stringify(recs).includes('sha256:') && !JSON.stringify(recs).includes('abc'), 'no keys or commits');
  assert.deepEqual(recs[0].data.waiting_on, ['A yes to round 2 (Owner A)']);
  assert.deepEqual(teamRecords(null), []);
  for (const q of ['Which agent looks after UX?', 'who handles the videos', 'What is the conductor waiting on?', 'Who is responsible for design?']) assert.ok(isTeamQuestion(q), q);
  for (const q of ['Summarise this company', 'What should I do next?']) assert.ok(!isTeamQuestion(q), q);
  const ux = searchTeam(team, 'Which agent looks after UX?');
  assert.equal(ux.matches[0].name, 'x.design@Example.test');
  assert.match(teamSearchText(ux), /^x\.design@Example\.test: Design rounds/);
  const vid = searchTeam(team, 'who does the videos?');
  assert.equal(vid.matches[0].name, 'x.studio@Example.test');
  assert.match(teamSearchText(vid), /not active lately/);
  assert.match(teamSearchText(searchTeam(team, 'who does payroll?')), /^No agent's role in the team data mentions payroll/);
  assert.match(TEAM_SEARCH_LABEL, /^Not a model/);
});

test('the decisions and the repositories: listed fields only, ticked by their words, and searched without a model', async () => {
  const L = await import('../llm/llm.mjs');
  const { readFileSync } = await import('node:fs');
  const fx = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}.json`, import.meta.url), 'utf8'));
  const dec = fx('decisions'), rep = fx('repos');
  const d = L.decisionRecords(dec);
  assert.equal(d.length, 3);
  assert.deepEqual(Object.keys(d[0].data).sort(), ['decides', 'due', 'since', 'state', 'title', 'waits']);
  assert.ok(!JSON.stringify(d).includes('made/up/'), 'no source paths');
  const r = L.repoRecords(rep);
  assert.deepEqual(Object.keys(r[0].data).sort(), ['active', 'branch', 'last_change', 'purpose', 'pushers', 'repo']);
  assert.ok(!JSON.stringify(r).includes('zz00made') && !JSON.stringify(r).includes('success'), 'no vaults or CI runs');
  const sd = L.dataSource('decisions'), sr = L.dataSource('repos');
  assert.ok(sd.words.test('What decisions are waiting on me?') && sr.words.test('Who is working on the vault app?'));
  assert.ok(!sd.words.test('Summarise this company') && !sr.words.test('Summarise this company'));
  // "What decisions are waiting?" names no decision, so it lists the open ones; the closed one is left out.
  const all = L.dataSearchText(sd, L.searchData(sd, dec, 'What decisions are waiting on me?'));
  assert.match(all, /^a relay for the example site: Owner A decides; x\.conductor@Example\.test waits; due 2026-12-04 \(open\)/);
  assert.ok(all.includes('the example mail vault') && !all.includes('an old question'));
  assert.match(L.dataSearchText(sd, L.searchData(sd, dec, 'anything about the mail vault?')), /^the example mail vault/);
  assert.match(L.dataSearchText(sr, L.searchData(sr, rep, 'who is working on the vault app?')), /^Example\/Site__Example__CRM \(dev\): .*last change 2026-12-01 11:30 by x\.design@Example\.test: vault app: a new viewer\.$/);
  assert.match(L.dataSearchText(sr, L.searchData(sr, rep, 'who pushes payroll?')), /^No repository mentions/);
  assert.equal(L.searchLabel([L.dataSource('team'), sd, sr]), 'Not a model: a search of the team\'s roles in /data/team.json, the decisions in /data/decisions.json and the repositories in /data/repos.json, by the words of your question.');
});

// Ask without a model, page first (cl-2.crm.sherpa walk 02 S12 to S14; ux gen 3 D1a to D1c). By cl-2.crm.llm-dev@dinis.
test('D1a: one line says what answers here', () => {
  assert.match(LLM.headLine({ ok: true }), /^Answers with the model built into this browser/);
  assert.match(LLM.headLine({ ok: false, canDownload: true }), /^Answers by searching the site's data until you download/);
  assert.equal(LLM.headLine({ ok: false }), "Answers by searching the site's data: this browser has no built-in model.");
  // An off-device provider (the vault app's SG/Vault host) is named and never called the browser's own (gen 12, 16 Dec 2026).
  assert.match(LLM.headLine({ ok: true }, { offDevice: true, label: 'OpenRouter through the SG/Vault host' }), /^Answers with OpenRouter through the SG\/Vault host: your question and this page's records leave this device\. Nothing is sent until you press Ask\.$/);
  assert.match(LLM.headLine({ ok: true }, { offDevice: false, label: 'this device (Chrome built-in model)' }), /^Answers with the model built into this browser/);
  assert.equal(LLM.headLine({ ok: false, reason: 'No model key is set for this vault.' }, { offDevice: true, label: 'x' }), 'No model is available here: No model key is set for this vault. Until then, Ask answers by searching this page\'s records.');
});

test('D1b: the page\'s own records are searched first, decisions by kind', () => {
  const view = { title: 'For you', records: [
    { kind: 'contact', data: { name: 'Ana Example', company: 'Acme Example' } },
    { kind: 'decision waiting', data: { title: 'Offer Acme Example a pilot?', question: 'Offer Acme Example a pilot?', due: '2026-11-25', token: 'should-not-show' } },
  ] };
  const r = LLM.searchPage(view, 'Which decisions are waiting on me?');
  assert.equal(r.matches[0].kind, 'decision waiting');
  assert.equal(LLM.pageSearchText(r), '[decision waiting] Offer Acme Example a pilot? · due: 2026-11-25');
  assert.doesNotMatch(JSON.stringify(r), /should-not-show/);
  assert.match(LLM.pageSearchText(LLM.searchPage(view, 'zebra')), /^Nothing on this page mentions zebra/);
  assert.deepEqual(LLM.searchPage({}, 'x').matches, []);
});

test('D1b: site data says where it is from and when it was read', () => {
  assert.equal(LLM.readLabel(LLM.dataSource('team'), { read: '2026-12-02T09:05Z' }), "From the site's team records, read 2 Dec 2026 09:05 UTC");
  assert.equal(LLM.readLabel(LLM.dataSource('decisions'), {}), "From the site's decisions, read at an unknown time");
});

test('D1b, D1c: the panel searches the page first, ticks site data by words only on pages without records, and Enter sends (reads the code)', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../llm/panel.mjs', import.meta.url), 'utf8');
  assert.match(src, /function untickAuto\(\) \{\n\s*if \(!pageRecords\(\)\.length\) return false;\n\s*let changed = false;\n\s*for \(const s of loaded\(\)\) if \(!s\.touched && s\.box\.checked\) \{ s\.box\.checked = false; changed = true; \}/);
  assert.match(src, /if \(pageRecords\(\)\.length\) \{ if \(untickAuto\(\)\) refresh\(\); return; \}\n\s*for \(const s of loaded\(\)\) \{ if \(s\.touched\) continue;/, 'on typing');
  assert.match(src, /if \(key !== viewKey\) \{ viewKey = key; history = \[\]; untickAuto\(\);/, 'on a new page');
  assert.match(src, /if \(!question \|\| blocked\) return;\n\s*if \(untickAuto\(\)\) refresh\(\);\n\s*if \(canSearch\(\)\)/, 'on Ask, before anything is built');
  assert.match(src, /parts\.unshift\(`On this page/);
  assert.match(src, /e\.key === 'Enter' && !e\.shiftKey && !e\.isComposing/);
  assert.match(src, /el\('div', \{ class: 'ask-row' \}, q, el\('div', \{ class: 'ask-buttons' \}, reviewCopy, go, stop\)\)/);
});

test('the answers are a polite live region, so an answer after Enter is heard (ux gen 3)', async () => {
  const { readFile } = await import('node:fs/promises');
  assert.match(await readFile(new URL('../llm/panel.mjs', import.meta.url), 'utf8'), /id: 'ask-answers', 'aria-live': 'polite'/);
});
