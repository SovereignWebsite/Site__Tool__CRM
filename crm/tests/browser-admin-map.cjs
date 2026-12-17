// Browser check of M1, the search-first agent map (/admin/map/; ChatGPT's Admin review, Site__Tool__CRM PR #6), on a real
// offline build (site/ plus crm/scripts/build-admin.mjs --offline, as tools/check.sh makes it), served on 8781:
//   the find box shows with the script, says the count, filters as you type (every word must match), keeps the query
//   after '#q='; a repository's name in a card filters to everyone wired to it and Back returns to the earlier filter;
//   a card opens from the keyboard; the cleanup list is folded after the agents; at 1440 with nothing open the page is
//   under 3,000 px; axe at 390 and 1440; no sideways scroll.
//   node crm/tests/browser-admin-map.cjs
// By cl-2.crm.dev@dinis gen 3, 17 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync, spawn } = require('child_process');
const { waitFor } = require('./lib/go.cjs');
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-map-')), out = path.join(root, 'out'), site = path.join(root, 'site');
fs.cpSync('site', site, { recursive: true });
execFileSync('node', ['crm/scripts/build-admin.mjs', '--offline', '--out', out], { stdio: 'ignore' });
fs.cpSync(out, site, { recursive: true });
const PORT = 8781, BASE = `http://localhost:${PORT}/admin/map/`;
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: site, stdio: 'ignore' });
const count = (p) => p.textContent('#map-count').then((t) => t.trim());
const shown = (p) => p.$$eval('.map-agent', (xs) => xs.filter((x) => !x.hidden).length);

(async () => {
  await new Promise((r) => setTimeout(r, 700));
  const b = await chromium.launch();
  try {
    for (const width of [1440, 390]) {
      const ctx = await b.newContext({ viewport: { width, height: 900 } }), p = await ctx.newPage(), at = String(width);
      p.on('pageerror', (e) => errors.push(`${at}: page error ${e.message}`));
      await p.goto(BASE); await p.locator('#map-find:not([hidden])').waitFor();
      const total = await p.$$eval('.map-agent', (xs) => xs.length);
      check(total > 1 && (await count(p)) === `${total} agents`, `${at}: the count reads "${await count(p)}" for ${total}`);
      check(await p.evaluate(() => document.querySelector('#map-find').compareDocumentPosition(document.querySelector('.map-agent')) & Node.DOCUMENT_POSITION_FOLLOWING), `${at}: the find box is not first`);
      check(await p.$eval('.map-cleanup', (d) => !d.open && d.compareDocumentPosition(document.querySelector('.map-agents')) & Node.DOCUMENT_POSITION_PRECEDING), `${at}: the cleanup list is not folded after the agents`);
      if (width === 1440) { const h = await p.evaluate(() => document.documentElement.scrollHeight); check(h < 3000, `${at}: the page is ${h} px tall with nothing open`); }
      check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at}: sideways scroll`);
      for (const v of (await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations) errors.push(`${at}: axe ${v.id} (${v.nodes.length})`);
      // Type: the count follows, every word must match, the query is in the address.
      await p.fill('#mq', 'crm');
      const n1 = await shown(p);
      check(n1 > 0 && n1 <= total && (await count(p)) === `${n1} of ${total} agents`, `${at}: "crm" shows ${n1}, count "${await count(p)}"`);
      check(/#q=crm$/.test(p.url()), `${at}: the query is not in the address (${p.url()})`);
      await p.fill('#mq', 'crm zz-no-such-word'); check((await shown(p)) === 0 && (await count(p)) === `0 of ${total} agents`, `${at}: a word nothing has still shows rows`);
      await p.fill('#mq', ''); check((await shown(p)) === total, `${at}: clearing does not show all`);
      // Keyboard: a card opens; its repository link filters; Back returns.
      await p.fill('#mq', 'crm');
      await p.focus('.map-agent:not([hidden]) summary'); await p.keyboard.press('Enter');
      check(await p.$eval('.map-agent:not([hidden]) details', (d) => d.open), `${at}: Enter does not open a card`);
      const link = p.locator('.map-agent:not([hidden]) details[open] a.map-q').first();
      if (await link.count()) {
        const repo = (await link.textContent()).trim().toLowerCase();
        await link.click();
        await waitFor(p, (r) => document.querySelector('#mq').value.toLowerCase() === r, repo, { timeout: 5000 }).catch(() => errors.push(`${at}: a repository link does not filter`));
        const rows = await p.$$eval('.map-agent', (xs) => xs.filter((x) => !x.hidden).map((x) => x.getAttribute('data-find')));
        check(rows.length > 0 && rows.every((t) => t.includes(repo)), `${at}: the repository filter shows rows without ${repo}`);
        await p.goBack();
        await waitFor(p, () => document.querySelector('#mq').value === 'crm', null, { timeout: 5000 }).catch(() => errors.push(`${at}: Back does not return to the earlier filter`));
        check((await shown(p)) === n1, `${at}: after Back ${await shown(p)} rows, not ${n1}`);
      } else errors.push(`${at}: an open card has no repository link`);
      await ctx.close();
    }
  } finally { await b.close(); server.kill(); fs.rmSync(root, { recursive: true, force: true }); }
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-admin-map (find box first, count, every word, query in the address, repository link filters and Back returns, keyboard opens a card, cleanup folded last, under 3,000 px at 1440, axe, 390 and 1440)');
  process.exit(errors.length ? 1 : 0);
})();
