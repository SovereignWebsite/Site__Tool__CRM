// Browser check for "Copy a problem report" (cl-1.crm.qa, org-task0016; Dinis Cruz, 1 Dec 2026: reports happen
// offline, so the page sends nothing). The footer button builds a report, scrubbed of keys, emails, phone numbers,
// invite and sealed-code values and a vault's ids and name, and copies it.
//   node crm/tests/browser-report.cjs   (built site at http://localhost:8765)
// By cl-1.crm.qa@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium, devices } = require('playwright');
const BASE = 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
(async () => {
  const b = await chromium.launch();
  for (const [n, o] of [['phone', devices['iPhone SE']], ['desktop', { viewport: { width: 1280, height: 800 } }]]) {
    const c = await b.newContext({ ...o, permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await c.newPage(); const pageErrors = [], requests = [];
    p.on('pageerror', (e) => pageErrors.push(e.message));
    p.on('request', (r) => requests.push(new URL(r.url()).host));
    await p.goto(BASE + '#/me?invite=case-ab12&by=Someone&wa=447700900123&mail=x%40example.com', { waitUntil: 'networkidle' });
    check(await p.locator('#report-open').isVisible(), `${n}: footer button visible`);
    await p.evaluate(() => { console.error('boom with sgit_private_vault_x (a made-up, too-short key) and a@b.example and +44 7700 900123'); });
    await p.click('#report-open'); await p.fill('#rp-what', 'The button did nothing'); await p.fill('#rp-expected', 'A vault to open');
    await p.waitForTimeout(300); const t = await p.inputValue('#rp-text');
    check(/What happened: The button did nothing/.test(t), `${n}: report has the description`);
    check(/Page: \/(app\/)?#\/me\n/.test(t), `${n}: route kept, invite query stripped`);
    check(!/447700|example\.com|case-ab12|Someone/.test(t), `${n}: no number, email or invite data in the report`);
    check(/<key>/.test(t) && /<email>/.test(t) && /<number>/.test(t) && !/sgit_private/.test(t), `${n}: console error captured and scrubbed`);
    check(/Open: demo/.test(t) && /Screen: \d+ x \d+/.test(t), `${n}: mode and screen size shown`);
    await p.click('#rp-copy'); await p.waitForTimeout(300);
    check((await p.evaluate(() => navigator.clipboard.readText()).catch(() => '')) === await p.inputValue('#rp-text'), `${n}: copied text equals the report`);
    const vw = p.viewportSize().width, box = await p.locator('#report').boundingBox();
    check(box && box.x >= 0 && box.x + box.width <= vw + 1, `${n}: dialog within the screen`);
    check(await p.evaluate(() => Math.max(document.documentElement.scrollWidth, innerWidth)) <= vw + 1, `${n}: page no wider than the screen`);
    await p.click('button[value=close]'); check(!(await p.locator('#report').evaluate((d) => d.open)), `${n}: closes`);
    await p.evaluate(() => { document.querySelector('#mode').textContent = 'Vault: Team ▾'; location.hash = '#/company/org-x0016'; });
    await p.waitForTimeout(500); await p.click('#report-open'); await p.waitForTimeout(300);
    const t2 = await p.inputValue('#rp-text');
    check(/#\/company\/<id>/.test(t2) && /Open: a vault \(name withheld\)/.test(t2) && !/Team|org-x0016/.test(t2), `${n}: vault id and name withheld`);
    check(requests.every((h) => h === 'localhost:8765'), `${n}: no request leaves the site`);
    check(pageErrors.length === 0, `${n}: no page errors (${pageErrors.join(' | ')})`);
    await c.close();
  }
  // QA-008: the dialog's opening refresh waits on /version.json; if it comes back after the person has typed, it must not
  // overwrite the report. The first /version.json answer is held back 1.5 s to force that order.
  // Only the first request made after the dialog opens is held back (other scripts read version.json on load too).
  { const c = await b.newContext(); const p = await c.newPage(); let armed = false;
    await p.route((u) => u.pathname === '/version.json', async (r) => { if (armed) { armed = false; await new Promise((x) => setTimeout(x, 1500)); } r.fulfill({ contentType: 'application/json', body: '{"version":"v0","commit":"abc"}' }); });
    await p.goto(BASE + '#/today', { waitUntil: 'networkidle' }); await p.waitForSelector('#report-open');
    armed = true; await p.click('#report-open'); await p.fill('#rp-what', 'typed before the first refresh came back'); await p.waitForTimeout(2500);
    check(/typed before the first refresh/.test(await p.inputValue('#rp-text')), 'a slow first refresh does not overwrite what was typed (QA-008)');
    await c.close(); }
  await b.close();
  if (errors.length) { console.error('FAIL\n  ' + errors.join('\n  ')); process.exit(1); }
  console.log('browser-report: ok (phone and desktop)');
})();
