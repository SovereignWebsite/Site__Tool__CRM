// The browser agent's page and UX tools (org-task0043, step 4): crm.ux/1 as cl-1.crm.design specified it on 1 Dec 2026, a
// made-up example from it as the fixture, and the agent proposing a change the person must confirm. No network.
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkUx, proposeUx, proposeUxModel, uxWords, uxChangeWords, makeBrowserTools } from '../llm/tools.mjs';
import { createAgent } from '../llm/agent.mjs';
import { unsecret } from '../llm/llm.mjs';

const EX = JSON.parse(readFileSync(new URL('./fixtures/agent-tools/ux-example.json', import.meta.url), 'utf8'));
const SECTIONS = ['me', 'today', 'board', 'people', 'decisions'];
const NOW = Date.parse('2026-12-01T16:00:00Z');

test('checkUx: the example fits crm.ux/1; unknown fields, bad values and foreign sections do not', () => {
  assert.deepEqual(checkUx(EX, { sections: SECTIONS }), []);
  assert.match(checkUx({ ...EX, colour: 'red' }).join(), /unknown field colour/);
  assert.match(checkUx({ ...EX, design: 'neon' }).join(), /design must be one of/);
  assert.match(checkUx({ ...EX, profile: 'god' }).join(), /profile must be one of/);
  assert.match(checkUx({ ...EX, person: 'Pat' }).join(), /person must look like/);
  assert.match(checkUx({ ...EX, sections: ['me', 'secret-page'] }, { sections: SECTIONS }).join(), /section secret-page is not in this vault/);
  assert.match(checkUx({ ...EX, features: { ask: 'yes' } }).join(), /features must be on or off/);
});

test('uxWords and uxChangeWords say it in words, not JSON', () => {
  assert.match(uxWords(EX), /^UX for person-example-invitee \(invitee\)\.\nDesign: day\.\nTheme: auto\.\nHome page: me\.\nSections: me, today\./);
  assert.match(uxWords(EX), /Off: ask, board_filters, add_company, import, decision_notes\./);
  assert.equal(uxWords(null), 'No UX file yet: the CRM shows its usual pages.');
  assert.equal(uxChangeWords(EX, { ...EX, design: 'board', features: { ...EX.features, ask: true } }), 'Design changes from day to board.\nAdds: Ask.');
});

test('proposeUx: only the fields an agent may change, checked against the schema, and never a no-op', () => {
  const ok = proposeUx(EX, { design: 'board', sections: 'me, today, board', features: 'ask=on' }, { sections: SECTIONS, by: 'Pat Example via cl-1.crm.llm browser agent', now: NOW });
  assert.ok(ok.proposal);
  assert.equal(ok.proposal.path, 'ux/person-example-invitee.json');
  assert.equal(ok.proposal.words, 'Design changes from day to board.\nSections change from me, today to me, today, board.\nAdds: Ask.');
  assert.equal(ok.proposal.after.person, 'person-example-invitee');
  assert.equal(ok.proposal.after.profile, 'invitee');
  assert.equal(ok.proposal.after.updated_by, 'Pat Example via cl-1.crm.llm browser agent');
  assert.equal(ok.proposal.after.updated_at, '2026-12-01T16:00:00Z');
  assert.deepEqual(checkUx(ok.proposal.after, { sections: SECTIONS }), []);
  assert.deepEqual(ok.proposal.before, EX);
  assert.match(proposeUx(EX, { profile: 'power' }).error, /may not change profile/);
  assert.match(proposeUx(EX, { person: 'person-x' }).error, /may not change person/);
  assert.match(proposeUx(EX, { sections: 'me, admin' }, { sections: SECTIONS }).error, /section admin is not in this vault/);
  assert.match(proposeUx(EX, { theme: 'neon' }).error, /theme must be one of/);
  assert.match(proposeUx(EX, { features: 'ask: yes' }).error, /name=on or name=off/);
  assert.match(proposeUx(EX, { design: 'day' }).error, /no change/);
  const fresh = proposeUx(null, { design: 'board' }, { person: 'person-new', now: NOW });
  assert.equal(fresh.proposal.after.schema, 'crm.ux/1');
  assert.equal(fresh.proposal.words, 'Design changes from not set to board.');
});

test('in the agent: page_view is redacted, a refused proposal reaches the model, a good one is logged and waits for the person', async () => {
  let ux = EX;
  const tools = makeBrowserTools({ getPageText: async () => `# Today\nkey k1.${'A'.repeat(70)}`, getUx: async () => ux, person: EX.person, sections: SECTIONS, by: 'Pat Example via cl-1.crm.llm browser agent', hide: unsecret, now: () => NOW });
  assert.deepEqual(tools.map((t) => t.name), ['page_view', 'ux_file', 'propose_ux_change']);
  const sent = [];
  const replies = ['{"tool":"page_view","args":{}}',  '{"tool":"propose_ux_change","args":{"profile":"power"},"why":"more power"}', '{"tool":"propose_ux_change","args":{"theme":"neon"}}', '{"tool":"propose_ux_change","args":{"design":"board","why":"You asked for the board first."},"why":"you asked"}', '{"answer":"I have proposed the board design; confirm it if you want it."}'];
  const model = { offDevice: true, chat: async ({ messages }) => { sent.push(messages.at(-1).content); return { content: replies.shift(), model: 'fake', cost: { usd: 0, estimated: false } }; } };
  const agent = createAgent({ provider: model, tools, now: () => new Date(NOW) });
  const r = await agent.turn('Make my home the board');
  assert.match(r.answer, /proposed the board design/);
  assert.match(sent[1], /\[hidden\]/);
  assert.ok(!sent[1].includes('AAAAAAAAAA'));
  assert.match(sent[2], /takes no argument \\"profile\\"/, 'the call check refuses a field the agent may not change');
  assert.match(sent[3], /Not proposed: the change does not fit crm\.ux\/1: theme must be one of/, 'the tool\'s own reason reaches the model');
  const p = agent.log.filter((e) => e.type === 'proposal');
  assert.equal(p.length, 1, 'only the good proposal is logged as one');
  assert.equal(p[0].proposal.path, 'ux/person-example-invitee.json');
  assert.equal(p[0].proposal.words, 'Design changes from day to board.\nReason given: You asked for the board first.');
  assert.deepEqual(ux, EX, 'nothing was written');
});

test('with the CRM model: the proposal is the model\'s own crm.ux/1 (uxProposal), confirmed by the person, proposed by the agent', async () => {
  const CRM = await import('../model/crm.mjs');
  const v = { people: [{ id: 'person-example-invitee', name: 'Example Invitee' }], ux: [] };
  const r = proposeUxModel(v, CRM, 'person-example-invitee', { design: 'board', features: 'ask=off', why: 'fewer pages' }, { now: NOW });
  assert.ok(r.proposal, r.error);
  assert.deepEqual(CRM.checkUx(v, r.proposal.after), []);
  assert.equal(r.proposal.path, 'ux/person-example-invitee.json');
  assert.equal(r.proposal.after.updated_by, 'person-example-invitee', 'updated_by is the person who presses Confirm');
  assert.equal(r.proposal.after.proposed_by, 'cl-1.crm.llm@SovereignWebsite.dinis');
  assert.equal(r.proposal.words, 'Design changes from not set to board.\nHides: Ask.\nReason given: fewer pages');
  assert.match(proposeUxModel(v, CRM, 'person-example-invitee', { profile: 'power' }, { now: NOW }).error, /an agent may not change profile/);
  assert.match(proposeUxModel(v, CRM, 'person-example-invitee', { features: 'telepathy=on' }, { now: NOW }).error, /does not fit crm\.ux\/1: .*feature telepathy/);
  assert.match(proposeUxModel(v, CRM, 'person-nobody', { design: 'board' }, { now: NOW }).error, /does not fit crm\.ux\/1/);
  // Through the tool: the model is used when it is given.
  const [, , t] = makeBrowserTools({ getPageText: () => 'x', getUx: () => null, person: 'person-example-invitee', v, crm: CRM, now: () => NOW });
  const out = await t.run({ theme: 'night' });
  assert.equal(out.proposal.after.proposed_by, 'cl-1.crm.llm@SovereignWebsite.dinis');
  assert.deepEqual(CRM.checkUx(v, out.proposal.after), []);
});

test('a proposal can add and hide features together, said in design\'s words; the full list goes into the file', async () => {
  const CRM = await import('../model/crm.mjs');
  const v = { people: [{ id: 'person-example-invitee', name: 'Example Invitee' }], ux: [{ schema: 'crm.ux/1', person: 'person-example-invitee', features: { import: true, board_filters: true }, updated_at: '2026-12-01T10:00:00Z', updated_by: 'person-example-invitee' }] };
  const r = proposeUxModel(v, CRM, 'person-example-invitee', { features: 'ask=on, import=off' }, { now: NOW });
  assert.ok(r.proposal, r.error);
  assert.equal(r.proposal.words, 'Adds: Ask.\nHides: Import.');
  assert.deepEqual(r.proposal.after.features, { import: false, board_filters: true, ask: true }, 'the full list, the untouched one kept');
  assert.deepEqual(CRM.checkUx(v, r.proposal.after), []);
});

test('with the model, the tool tells the agent the model\'s own designs, themes and densities', async () => {
  const CRM = await import('../model/crm.mjs');
  const v = { people: [{ id: 'person-example-invitee' }], ux: [] };
  const [, , t] = makeBrowserTools({ getPageText: () => 'x', getUx: () => null, person: 'person-example-invitee', v, crm: CRM });
  assert.equal(t.args.design.about, CRM.UX_DESIGNS.join('|'));
  assert.equal(t.args.theme.about, CRM.UX_THEMES.join('|'));
  assert.equal(t.args.density.about, CRM.UX_DENSITY.join('|'));
  // A stand-in model with other lists (as after patch AN): the hints follow it.
  const [, , t2] = makeBrowserTools({ getPageText: () => 'x', getUx: () => null, person: 'p', v, crm: { ...CRM, UX_DESIGNS: ['day', 'board'], UX_THEMES: ['auto', 'night'] } });
  assert.equal(t2.args.design.about, 'day|board');
  assert.equal(t2.args.theme.about, 'auto|night');
});
