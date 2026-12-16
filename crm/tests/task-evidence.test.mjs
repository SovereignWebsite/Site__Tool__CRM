// F17a: a task's evidence (crm/site/task-evidence.mjs). By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as TE from '../site/task-evidence.mjs';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

test('the folder sits beside the task file; unsafe ids give none', () => {
  assert.equal(TE.evidenceFolder('crm/tasks/f01.json', 'f01'), 'crm/tasks/f01/evidence/');
  assert.equal(TE.evidenceFolder('board/tasks/org-task0001.json', 'org-task0001'), 'board/tasks/org-task0001/evidence/');
  assert.equal(TE.evidenceFolder('crm/tasks/x.json', '../x'), null);
  assert.equal(TE.evidenceFolder('crm/tasks/x', 'x'), null);
});

test('captions from the README: one line per picture, plain, hidden characters dropped, capped', () => {
  const c = TE.captionsFrom('# Evidence\n- 2026-12-15-more-menu.png: The More menu, made up\n* `2026-12-15-b.webp`: Second ‮one\n- not a caption line\n- c.png: ' + 'x'.repeat(400));
  assert.equal(c.get('2026-12-15-more-menu.png'), 'The More menu, made up');
  assert.equal(c.get('2026-12-15-b.webp'), 'Second one');
  assert.equal(c.get('c.png').length, 300);
  assert.equal(c.size, 3);
});

test('mail refs: crm:thread and crm:draft only, ids checked; the section escapes notes and leaves README out', () => {
  const refs = ['https://example.org/x', 'crm:thread/t-123', 'crm:draft/d_9', 'crm:thread/../../etc', 'crm:other/x'];
  assert.deepEqual(TE.mailRefs(refs).map((x) => [x.kind, x.id, x.href]), [['thread', 't-123', '#/thread/t-123'], ['draft', 'd_9', '#/outbox#ob-d_9-head']]);
  const files = { 'crm/tasks/f01/evidence/README.md': '- a.png: A', 'crm/tasks/f01/evidence/note.md': 'Said <b>this</b>', 'crm/tasks/f01/evidence/deeper/x.md': 'no', 'crm/tasks/f02/evidence/n.md': 'other task' };
  const h = TE.evidenceSection('crm/tasks/f01/evidence/', files, refs, { esc });
  assert.match(h, /<summary>note\.md<\/summary><pre class="ev-text">Said &lt;b&gt;this&lt;\/b&gt;/);
  assert.doesNotMatch(h, /README|other task|deeper/);
  assert.match(h, /href="#\/thread\/t-123">Mail thread t-123/);
  assert.match(h, /Outbox draft d_9/);
  assert.equal(TE.evidenceSection(null, files, refs, { esc }), '');
});

test('F8 follow-up: the model\'s own ref form for a linked thread counts as a thread', () => {
  assert.deepEqual(TE.mailRefs(['crm:o5nxkkwh/link/t-77', 'crm:o5nxkkwh/person/p-1']).map((x) => [x.kind, x.id, x.href]), [['thread', 't-77', '#/thread/t-77']]);
});
