// fill_form: the browser agent proposes values for one of the page's own forms, checked against what the form offers now
// (its choices, dates and limits); the page fills it in on Confirm and the person presses its button. Made-up data only.
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { proposeForm, makeFormTools } from '../llm/tools.mjs';
import { unsecret } from '../llm/llm.mjs';

const FORMS = { 'log-action': { title: 'Log an action', fields: { which_way: 'Which way', when: 'When', what_happened: 'What happened' } }, 'edit-hot': { title: 'Change a hot-list case', fields: { next_step: 'Your next step' } } };
const ON_PAGE = { 'log-action': { fields: { which_way: { kind: 'select', options: [{ value: 'out', label: 'We reached out' }, { value: 'in', label: 'They replied' }, { value: 'none', label: 'A note' }] }, when: { kind: 'date' }, what_happened: { kind: 'text', max: 40 } } } };
const opts = { forms: FORMS, present: (id) => ON_PAGE[id] || null };

test('proposeForm: values checked against the form on the page, said in words', () => {
  const r = proposeForm({ form: 'log-action', fields: { which_way: 'they replied', when: '2026-11-23', what_happened: 'Called about the pilot' } }, opts);
  assert.deepEqual(r.proposal.values, { which_way: 'in', when: '2026-11-23', what_happened: 'Called about the pilot' });
  assert.equal(r.proposal.words, 'Fill in "Log an action" on this page:\n- Which way: They replied\n- When: 2026-11-23\n- What happened: Called about the pilot\nYou then read it and press the form\'s own button. Nothing is sent or written by this.');
  assert.equal(proposeForm({ form: 'log-action', fields: { which_way: 'note' } }, opts).proposal.values.which_way, 'none', 'a label that holds the words, when only one does');
  assert.equal(proposeForm({ form: 'log-action', fields: { which_way: 'out' } }, opts).proposal.values.which_way, 'out', 'by value');
});

test('proposeForm refuses what the form does not offer, and says why', () => {
  const no = (a) => proposeForm(a, opts).error;
  assert.match(no({ form: 'send-now', fields: { a: 'b' } }), /no form "send-now"; the forms are: log-action, edit-hot/);
  assert.match(no({ form: 'edit-hot', fields: { next_step: 'x' } }), /not on this page; open the page it is on first/);
  assert.match(no({ form: 'log-action', fields: {} }), /give fields as an object/);
  assert.match(no({ form: 'log-action', fields: { colour: 'red' } }), /has no field "colour"; its fields are: which_way, when, what_happened/);
  assert.match(no({ form: 'log-action', fields: { which_way: 'by pigeon' } }), /Which way: "by pigeon" is not a choice; the choices are: We reached out; They replied; A note/);
  assert.match(no({ form: 'log-action', fields: { when: 'yesterday' } }), /When must be yyyy-mm-dd/);
  assert.match(no({ form: 'log-action', fields: { what_happened: 'x'.repeat(41) } }), /longer than 40 characters/);
});

test('makeFormTools: one act tool; a key-shaped value is refused', async () => {
  const [t, ...rest] = makeFormTools({ ...opts, hide: unsecret });
  assert.equal(rest.length, 0);
  assert.deepEqual([t.name, t.kind, t.args.fields.type], ['fill_form', 'act', 'object']);
  assert.match(t.args.form.about, /log-action \(Log an action: which_way, when, what_happened\)/);
  assert.equal((await t.run({ form: 'log-action', fields: { when: '2026-11-23' } })).proposal.kind, 'fill');
  assert.match(await t.run({ form: 'log-action', fields: { what_happened: 'code k1.' + 'A'.repeat(80) } }), /looks like a key or a secret/);
  assert.deepEqual(makeFormTools({ forms: {} }), []);
});
