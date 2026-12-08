// Trusted Types for the CRM pages (cl-2.crm.security R2-1): one policy, every HTML write through it, and the CSP that
// makes any other write throw. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as TT from '../site/tt.mjs';

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');

test('the policy lets the page\'s own HTML in', () => {
  for (const ok of ['<p class="warn">Not saved</p>', '<a href="#/for">3 decisions for you →</a>', '<option value="email">Email</option>',
    '<img alt="" src="data:image/png;base64,AAAA">', '<p>Turn this on = later, go online</p>', '<button type="button" data-fb-open>Feedback</button>', ''])
    assert.equal(TT.whyRefused(ok), '', ok);
});

test('the policy refuses HTML that would run code', () => {
  for (const bad of ['<script>x()</script>', '<SCRIPT src=x>', '<img src=x onerror=alert(1)>', '<a href="javascript:alert(1)">x</a>',
    '<a href=" JavaScript:x">x</a>', '<iframe src="x">', '<iframe srcdoc="x">', '<object data=x>', '<base href="//x">',
    '<meta http-equiv="refresh" content="0">', '<button formaction="javascript:x">', '<svg><a onclick="x">'])
    assert.notEqual(TT.whyRefused(bad), '', bad);
  assert.throws(() => TT.checkHTML('<img onerror=x>'), /refused by the page's policy/);
});

test('setHTML and addHTML write through the check and skip a missing element', () => {
  const el = { innerHTML: '', added: [], insertAdjacentHTML(w, h) { this.added.push([w, h]); } };
  TT.setHTML(el, '<p>hi</p>'); assert.equal(String(el.innerHTML), '<p>hi</p>');
  TT.addHTML(el, 'afterend', '<p>after</p>'); assert.deepEqual(el.added.map(([w, h]) => [w, String(h)]), [['afterend', '<p>after</p>']]);
  assert.throws(() => TT.setHTML(el, '<img onerror=x>'));
  assert.equal(TT.setHTML(null, '<p>x</p>'), null);
  assert.equal(TT.addHTML(undefined, 'afterend', '<p>x</p>'), undefined);
});

test('no page script writes HTML except through tt.mjs (reads the code)', async () => {
  for (const f of ['../site/app.js', '../site/report.js', '../site/send/request.js']) {
    const src = (await read(f)).replace(/\/\/[^\n]*/g, '');
    assert.doesNotMatch(src, /\.innerHTML\s*=(?!=)/, f + ': innerHTML assigned directly');
    assert.doesNotMatch(src, /\.insertAdjacentHTML\(/, f + ': insertAdjacentHTML called directly');
    assert.doesNotMatch(src, /\.outerHTML\s*=(?!=)|document\.write\(/, f);
  }
});

test('both pages require Trusted Types and allow only the crm-html policy', async () => {
  for (const f of ['../site/index.html', '../site/send/index.html']) {
    const csp = (await read(f)).match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    assert.match(csp, /require-trusted-types-for 'script'/, f);
    assert.match(csp, /(^|; )trusted-types crm-html($|;)/, f);
    assert.match(csp, /script-src 'self';/, f);
    for (const bad of ["'unsafe-inline'", "'unsafe-eval'", "'allow-duplicates'"]) assert.ok(!csp.includes(bad), `${f} has ${bad}`); // K-2
  }
});
