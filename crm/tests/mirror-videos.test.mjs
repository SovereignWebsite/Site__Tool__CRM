// Tests for crm/tools/mirror-videos.mjs (org-task0005). cl-1.crm.admin-dev, 1 Dec 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { targetName, rewrite } from '../tools/mirror-videos.mjs';

const STUDIO = 'https://crm.agents.sovereignweb.site/factory/dinis-cruz/account-c/c.crm.studio/';

test('explainers keep the addresses /learn/ links to; short videos keep their names', () => {
  const existing = ['01-what-it-is', '05-agents-in-parallel', '10-for-you'];
  assert.equal(targetName('e05-a-team-of-agents', existing), '05-agents-in-parallel');
  assert.equal(targetName('e01-what-it-is', existing), '01-what-it-is');
  assert.equal(targetName('e12-new', existing), '12-new');
  assert.equal(targetName('v7-hot-list', existing), 'v7-hot-list');
});

test('a page gets its own address, same-site links, absolute studio links and the learn bar', () => {
  const html = `<head><link rel="canonical" href="${STUDIO}videos/e05-a-team-of-agents/"><meta property="og:image" content="${STUDIO}videos/e05-a-team-of-agents/share.jpg"></head>
<body><a href="https://crm.tool.sovereignweb.site/app/">Open</a><a href="../e01-what-it-is/">1</a><a href="../now.md">now</a><footer>f</footer></body>`;
  const out = rewrite(html, { slug: 'e05-a-team-of-agents', target: '05-agents-in-parallel', map: { 'e01-what-it-is': '01-what-it-is' }, bar: '<nav class="learn-nav" aria-label="Learn the CRM">bar</nav>', navcss: '<style>.learn-nav{}</style>' });
  assert.ok(out.includes('href="https://crm.tool.sovereignweb.site/learn/videos/05-agents-in-parallel/"'));
  assert.ok(out.includes('content="https://crm.tool.sovereignweb.site/learn/videos/05-agents-in-parallel/share.jpg"'));
  assert.ok(out.includes('href="/app/"'));
  assert.ok(out.includes('href="../01-what-it-is/"'));
  assert.ok(out.includes(`href="${STUDIO}now.md"`));
  assert.ok(out.includes('bar</nav>\n<footer>'));
  assert.ok(!out.includes('crm.agents.sovereignweb.site/factory/dinis-cruz/account-c/c.crm.studio/videos/'));
});
