// Browser check of the workshop (org-task0061): /workshop/ and /workshop/<id>/ as build-admin writes them, with the app
// under /app/ as deployed. At 390 and 1440: the index's "Show" filter; an experiment's control bar (Width sets the frame's
// width; Try it as: sets the frame's design and theme; a theme other than Auto turns light or dark off); the frame takes
// only values from its fixed lists, and never writes the address's words into the page; axe finds nothing on the index,
// an experiment and its frame. Fails on any 4xx or 5xx from the local site and on any page error. Made-up data only.
//   node crm/scripts/build-site.mjs && NODE_PATH=<folder with @axe-core/playwright@4.10.1>/node_modules node crm/tests/browser-workshop.cjs
// Builds the admin pages itself (build-admin --offline) into a temporary folder, and serves it on port 8767.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawn, execFileSync } = require('child_process');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const BUILD = process.argv[2] || 'crm/_build/site';
const PORT = 8767, ORIGIN = `http://localhost:${PORT}`;
if (!fs.existsSync(path.join(BUILD, 'index.html'))) { console.log(`NOT RUN: no built site at ${BUILD} (run node crm/scripts/build-site.mjs first)`); process.exit(2); }

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-workshop-'));
execFileSync('node', ['crm/scripts/build-admin.mjs', '--offline', '--out', root], { stdio: 'ignore' });
fs.cpSync(BUILD, path.join(root, 'app'), { recursive: true });
fs.cpSync('site/policy', path.join(root, 'policy'), { recursive: true });
fs.writeFileSync(path.join(root, 'index.html'), '<!doctype html><title>root</title>');
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: root, stdio: 'ignore' });

const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
const seen = (loc, timeout = 8000) => loc.first().waitFor({ state: 'attached', timeout }).then(() => true, () => false);
async function axe(page, label) {
  const r = await new AxeBuilder({ page }).analyze();
  for (const v of r.violations) fails.push(`${label}: axe ${v.id} (${v.nodes.length})`);
}

(async () => {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(ORIGIN + '/workshop/')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  const b = await chromium.launch();
  try {
    for (const w of [390, 1440]) {
      const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
      const p = await ctx.newPage();
      p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(ORIGIN)) fails.push(`${w}: ${r.status()} ${r.url().slice(ORIGIN.length)}`); });
      p.on('pageerror', (e) => fails.push(`${w}: page error: ${e.message}`));

      // The index.
      await p.goto(ORIGIN + '/workshop/');
      check(((await p.textContent('main h1')) || '').trim() === 'Workshop', `${w} index: h1 is not Workshop`);
      const cards = p.locator('.ws-card');
      const n = await cards.count();
      check(n >= 3, `${w} index: ${n} cards, not at least 3`);
      check(await seen(p.locator('fieldset.ws-show legend', { hasText: 'Show' })), `${w} index: no Show filter`);
      const labels = (await p.locator('fieldset.ws-show label').allTextContents()).map((s) => s.trim());
      check(labels.join('|') === 'Trying|Ready to move|Moved|Dropped|All', `${w} index: Show reads ${labels.join(', ')}`);
      check((await cards.first().locator('.ws-chip').textContent()).trim() === 'Trying', `${w} index: the first card is not Trying`);
      await p.locator('fieldset.ws-show label', { hasText: 'Dropped' }).click();
      check(await seen(p.locator('.ws-count', { hasText: 'Showing 0 Dropped.' })), `${w} index: Dropped does not say Showing 0 Dropped.`);
      check((await p.locator('.ws-card:visible').count()) === 0, `${w} index: Dropped still shows cards`);
      await p.locator('fieldset.ws-show label', { hasText: 'Trying' }).click();
      check((await p.locator('.ws-card:visible').count()) === n, `${w} index: Trying does not show the ${n} Trying cards`);
      await p.locator('fieldset.ws-show label', { hasText: 'All' }).click();
      check((await p.locator('.ws-card:visible').count()) === n, `${w} index: All does not show every card`);
      await axe(p, `${w} /workshop/`);

      // An experiment.
      await p.locator('.ws-card a.ws-try').first().click();
      await p.locator('iframe.ws-frame').waitFor();
      const id = new URL(p.url()).pathname.split('/')[2];
      const frame = p.locator('iframe.ws-frame');
      check(/^Live experiment: /.test((await frame.getAttribute('title')) || ''), `${w} ${id}: the frame has no "Live experiment:" title`);
      check(await seen(p.locator('fieldset legend', { hasText: 'Width' })) && await seen(p.locator('fieldset legend', { hasText: 'Try it as:' })), `${w} ${id}: no Width or Try it as: fieldset`);
      const inner = p.frameLocator('iframe.ws-frame');
      check(await seen(inner.locator('main h1')), `${w} ${id}: the piece did not draw`);
      check(await seen(inner.locator('html[data-design="day"][data-theme="day"]')), `${w} ${id}: the frame did not start as The Day, light`);
      await p.selectOption('#theme', 'night');
      check(await seen(inner.locator('html[data-theme="night"]')), `${w} ${id}: Theme Night did not reach the frame`);
      check(await p.locator('#mode').isDisabled(), `${w} ${id}: light or dark is not off with a theme other than Auto`);
      await p.selectOption('#design', 'board');
      check(await seen(inner.locator('html[data-design="board"]')), `${w} ${id}: Design The Board did not reach the frame`);
      check(/design=board&theme=night&mode=light$/.test((await frame.getAttribute('src')) || ''), `${w} ${id}: the frame's address is ${await frame.getAttribute('src')}`);
      await p.selectOption('#theme', 'auto');
      check(await p.locator('#mode').isEnabled(), `${w} ${id}: light or dark is still off with Auto`);
      await p.selectOption('#mode', 'dark');
      check(await seen(inner.locator('html[data-theme="night"]')), `${w} ${id}: Auto and Dark did not draw Night`);
      // Width: Fit first and the default, the frame as wide as the stage; the stage runs the page's width less 16 px a side;
      // a width wider than the stage says so (sherpa walk 13).
      const widthLabels = (await p.locator('fieldset.ws-width label').allTextContents()).map((t) => t.trim());
      check(widthLabels.join('|') === 'Fit|390|820|1440' && await p.locator('input[name="width"][value="fit"]').isChecked(), `${w} ${id}: Width reads ${widthLabels.join(', ')}, Fit not the default`);
      const fit = await p.evaluate(() => { const st = document.querySelector('.ws-stage'), f = document.getElementById('ws-frame'), cs = getComputedStyle(st); return { stage: Math.round(st.getBoundingClientRect().width), inner: Math.round(st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)), frame: Math.round(f.getBoundingClientRect().width), page: window.innerWidth }; });
      check(Math.abs(fit.frame - fit.inner) <= 1, `${w} ${id}: Fit is not the stage's width ${JSON.stringify(fit)}`);
      check(Math.abs(fit.stage - (fit.page - 32)) <= 1, `${w} ${id}: the stage is not the page's width less 32 px ${JSON.stringify(fit)}`);
      check(await p.locator('#ws-wider').isHidden(), `${w} ${id}: Fit says it is wider than the screen`);
      for (const width of ['1440', '820', '390']) {
        await p.locator('fieldset.ws-width label', { hasText: new RegExp(`^ ?${width}$`) }).click();
        check((await frame.getAttribute('width')) === width && Math.round((await frame.boundingBox()).width) === Number(width), `${w} ${id}: Width ${width} did not set the frame's width`);
        const over = Number(width) > fit.inner + 16;
        check((await p.locator('#ws-wider').isVisible()) === over, `${w} ${id}: Width ${width}: "Wider than your screen" ${over ? 'missing' : 'shown'}`);
      }
      check(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${w} ${id}: the page scrolls sideways`);
      await axe(p, `${w} /workshop/${id}/`);

      // The frame alone: words outside its lists are not used, and are never written into the page.
      await p.goto(`${ORIGIN}/workshop/${id}/frame.html?design=%3Cimg%20src%3Dx%3E&theme=%3Cscript%3E&mode=evil`);
      check(await seen(p.locator('html[data-design="day"][data-theme="day"]')), `${w} frame: values outside the lists were not refused`);
      check(await seen(p.locator('main h1')), `${w} frame: the piece did not draw with a bad address`);
      check(!(await p.content()).includes('<img src="x"') && (await p.locator('main script, main img[src="x"]').count()) === 0, `${w} frame: the address's words reached the page`);
      await axe(p, `${w} /workshop/${id}/frame.html`);

      // Each piece on its own, under both designs and a dark theme: it draws, and axe finds nothing.
      // All 42 combinations (cl-1.crm.design's check): 3 pieces, 2 designs, Auto light and dark and the five themes, folds open.
      for (const piece of ['decisions', 'welcome-next', 'the-board']) for (const design of ['day', 'board']) for (const [theme, mode] of [['auto', 'light'], ['auto', 'dark'], ['day', 'light'], ['board', 'light'], ['ledger', 'light'], ['map', 'light'], ['night', 'light']]) {
        await p.goto(`${ORIGIN}/workshop/${piece}/frame.html?design=${design}&theme=${theme}&mode=${mode}`);
        check(await seen(p.locator('main .ws-band')), `${w} ${piece} ${design}: the piece did not draw`);
        await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
        await p.waitForTimeout(150);
        await axe(p, `${w} ${piece} ${design} ${theme} ${mode}`);
      }
      // The Board's page opens its piece in The Board; under its heading, what needs you next (walk 13).
      await p.goto(`${ORIGIN}/workshop/the-board/`);
      check((await p.locator('#design').inputValue()) === 'board' && /design=board/.test((await p.locator('#ws-frame').getAttribute('src')) || ''), `${w} the-board: does not open as The Board`);
      // The Welcome's prototype note is on its page, not in the frame.
      await p.goto(`${ORIGIN}/workshop/welcome-next/`);
      check(await seen(p.locator('.ws-note', { hasText: 'Prototype by cl-1.crm.design' })), `${w} welcome-next: the prototype note is not on the page`);
      check((await p.frameLocator('iframe.ws-frame').locator('text=Prototype by cl-1.crm.design').count()) === 0, `${w} welcome-next: the prototype note is still in the frame`);
      // The Board: columns under The Board, the table under The Day; Move asks first, in a sentence.
      await p.goto(`${ORIGIN}/workshop/the-board/frame.html?design=board`);
      check(await seen(p.locator('.columns .col')), `${w} the-board: no columns under The Board`);
      check(((await p.textContent('.ws-needs')) || '').trim() === 'Needs you: Oakmere Studio (demo), a question, and 1 more', `${w} the-board: the Needs you line reads "${await p.textContent('.ws-needs')}"`);
      await p.selectOption('select[data-move="d01"]', 'talking');
      check(await seen(p.locator('.ws-confirm p', { hasText: 'Move Harbour Lantern Ltd (demo) to Talking? You become its owner.' })), `${w} the-board: Move did not ask first`);
      await p.click('[data-yes]');
      check(await seen(p.locator('#col-talking b', { hasText: '2' })), `${w} the-board: the move did not happen`);
      await p.goto(`${ORIGIN}/workshop/the-board/frame.html?design=day`);
      check(await seen(p.locator('table.grid')) && (await p.locator('.columns').count()) === 0, `${w} the-board: no table under The Day`);
      // Decisions: Reverse this, with its confirm, and the card reads Reversed by you.
      await p.goto(`${ORIGIN}/workshop/decisions/frame.html`);
      // Words from walk 13: the role once on a backer's chip, Review and answer, Why (N), the rule that let it decide for
      // you, and Today counting the same set as the section.
      const chipText = ((await p.locator('article#demo-dec-104 .chip').first().textContent()) || '').replace(/\s+/g, ' ').trim();
      check(/^✓ ?Security$/.test(chipText), `${w} decisions: a chip reads "${chipText}"`);
      check(await seen(p.locator('[data-review]', { hasText: 'Review and answer' })), `${w} decisions: no Review and answer`);
      check(await seen(p.locator('article#demo-dec-104 summary', { hasText: /^Why \(2\)$/ })) && (await p.locator('summary', { hasText: /^Evidence/ }).count()) === 0, `${w} decisions: Evidence is not Why (N)`);
      check(!/delegation rule/.test(await p.textContent('main')) && /the rule that let it decide for you/.test(await p.textContent('main')), `${w} decisions: still says delegation rule`);
      const forN = ((await p.textContent('[data-n-for]')) || '').trim();
      check(new RegExp(`; ${forN} decided for you`).test((await p.textContent('[data-today]')) || ''), `${w} decisions: Today and the section count different sets`);
      // Walk 14: Review and answer goes to the first decision waiting for you (its heading takes focus), and is gone once
      // none waits; the team credit is on the experiment page, under the question, not in the piece.
      await p.click('[data-review]');
      const firstWait = p.locator('[data-wait] article:not(.mine)').first(), firstId = await firstWait.getAttribute('id');
      check(await p.evaluate(() => document.activeElement?.matches('[data-wait] article h3') && document.activeElement.closest('article').id) === firstId, `${w} decisions: Review and answer did not focus the first waiting decision (${firstId})`);
      check((await p.locator('p.note').count()) === 0, `${w} decisions: the team credit is still in the piece`);
      const c = p.locator('article#demo-dec-104');
      await c.locator('[data-reverse]').click();
      check(await seen(c.locator('.confirm', { hasText: 'Reverse this?' })), `${w} decisions: Reverse this did not ask first`);
      await c.locator('[data-do-reverse]').click();
      check(await seen(p.locator('article#demo-dec-104 .state', { hasText: 'Reversed by you' })), `${w} decisions: the card does not read Reversed by you`);
      for (let i = 0; i < 10 && await p.locator('[data-wait] article:not(.mine) [data-answer]').count(); i++) await p.locator('[data-wait] article:not(.mine) [data-answer]').first().click();
      check((await p.locator('[data-wait] article:not(.mine)').count()) === 0 && (await p.locator('[data-review]').count()) === 0, `${w} decisions: Review and answer still shows when nothing waits`);
      await p.goto(`${ORIGIN}/workshop/decisions/`);
      check(await seen(p.locator('.ws-question + .ws-note', { hasText: 'Rules shown on every card' })), `${w} decisions: the team credit is not under the question on the experiment page`);
      await ctx.close();
    }
  } finally { await b.close(); server.kill(); fs.rmSync(root, { recursive: true, force: true }); }
  if (fails.length) { console.log('FAIL\n' + fails.map((f) => '  ' + f).join('\n')); process.exit(1); }
  console.log('PASS: the workshop at 390 and 1440 (index filter, control bar, frame lists, each piece in all 42 design and theme combinations, Move and Reverse this, axe)');
})().catch((e) => { server.kill(); console.log('FAIL: ' + e.message); process.exit(1); });
