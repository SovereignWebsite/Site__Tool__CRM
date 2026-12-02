// The Ask panel on the public pages (crm/site/ask-public.js, org-task0059 step 3): what the model is given from a page.
// Made-up text only. By cl-1.crm.llm@SovereignWebsite.dinis, 2 Dec 2026. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewFromJson, viewFromDom } from '../site/ask-public.js';
import { buildContext } from '../llm/llm.mjs';

test('a page\'s agent view (crm.view/1) becomes one page record, with no vault and not confidential', () => {
  const v = viewFromJson({ schema: 'crm.view/1', page: 'admin/how', title: 'How a change reaches the live site', data: { text: '**Next:** run the checks.' } }, '/admin/how/');
  assert.deepEqual(v, { title: 'How a change reaches the live site', vault: 'none: a public page of this site', confidential: false, records: [{ kind: 'page', data: '**Next:** run the checks.' }] });
  assert.match(buildContext(v).text, /^Page: How a change reaches the live site\nVault: none: a public page of this site\n\n\[page\]\n\*\*Next:\*\* run the checks\.\n$/);
});

test('anything that is not crm.view/1 is not used; long text is cut', () => {
  assert.equal(viewFromJson({ schema: 'crm.admin.team/1' }, '/x/'), null);
  assert.equal(viewFromJson(null, '/x/'), null);
  assert.equal(viewFromJson({ schema: 'crm.view/1', data: { text: 'x'.repeat(20000) } }, '/x/').records[0].data.length, 12000);
  assert.equal(viewFromJson({ schema: 'crm.view/1', data: { rows: [1] } }, '/x/').title, '/x/');
});

test('without an agent view, the text of <main> is used', () => {
  const doc = { title: 'Join', querySelector: (s) => (s === 'main' ? { textContent: 'Step 1\n\n\n\nStep 2' } : null), body: null };
  assert.deepEqual(viewFromDom(doc, '/join/'), { title: 'Join', vault: 'none: a public page of this site', confidential: false, records: [{ kind: 'page', data: 'Step 1\n\nStep 2' }] });
  assert.deepEqual(viewFromDom({ title: '', querySelector: () => null, body: { textContent: '' } }, '/e/').records, []);
});
