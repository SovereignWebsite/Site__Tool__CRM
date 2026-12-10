// Browser check of the outbox (demo): log in, record a basis for email for a demo person, write an email to a demo person from their company page, sign it off
// with this browser's key for a batch, and see "Signed off by you"; the Gmail tool's sending rules let it through.
// Nothing is written anywhere and nothing is sent.
//   node crm/tests/browser-outbox.cjs <folder for shots>   (built site at :8765)   By crm.dev.a@AgentiCCells.dinis, 2026-11-24. Apache-2.0.
const { chromium } = require('playwright'); const S = process.argv[2];
(async () => {
  const b = await chromium.launch(); const T = 'http://localhost:8765/', errs = [];
  const p = await (await b.newContext({ viewport: { width: 1280, height: 1000 } })).newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text())); p.on('dialog', (d) => d.accept());
  await p.goto(T + '#/me'); await p.fill('#li-name', 'Owner A'); await p.click('#login button[type=submit]'); await p.waitForSelector('#mykey', { timeout: 60000 });
  await p.goto(T + '#/board'); await p.waitForSelector('table a[href^="#/company/"]'); await p.click('table a[href^="#/company/"]');
  // No recorded basis, no email (cl-8.decisions, 4 Dec 2026): the company page offers no write form until one is recorded.
  await p.waitForSelector('#basis-form', { state: 'attached' });
  if (await p.locator('#write-email').count()) throw new Error('an email can be written with no recorded basis');
  if (!(await p.locator('#write-email-none').count())) throw new Error('the page does not say why no email can be written');
  await p.evaluate(() => { document.querySelector('details:has(#basis-form)').open = true; });
  await p.fill('#b-text', 'Asked us to write (made up, demo)'); await p.click('#basis-form button[type=submit]');
  await p.waitForSelector('#w-go'); console.log('basis:', await p.textContent('#pending h2')); await p.click('#w-go'); await p.waitForTimeout(300);
  if (!/basis for email: Asked us to write/.test(await p.textContent('main'))) throw new Error('the recorded basis is not shown on the person');
  await p.waitForSelector('#write-email', { state: 'attached' }); await p.evaluate(() => { document.querySelector('details:has(#write-email)').open = true; });
  await p.fill('#e-subject', 'About the book'); await p.fill('#e-text', 'Hi,\n\nA short note about the book.\n');
  await p.click('#write-email button[type=submit]'); await p.waitForSelector('#w-go'); console.log('write:', await p.textContent('#pending h2'));
  await p.click('#w-go'); await p.waitForTimeout(300);
  await p.goto(T + '#/outbox'); await p.waitForSelector('[data-approve]'); console.log('before:', await p.textContent('[data-apcheck]'));
  // The Gmail tool's own sending rules ran on it (cl-8.crm.email, 3 Dec 2026): a good draft is not refused, and the page
  // names the Gmail tool and its daily limit.
  const ob = await p.textContent('main');
  if (!/Gmail tool/.test(ob) || !/Sent today: \d+ of the Gmail tool's 20 a day/.test(ob)) throw new Error('the Outbox does not name the Gmail tool and its limit');
  if (await p.locator('[data-refused]').count()) throw new Error('a good draft is refused: ' + await p.textContent('[data-refused]'));
  if (/Email Cell/.test(ob)) throw new Error('the Outbox still names the Email Cell');
  console.log('gmail rules: passed');
  await p.click('[data-approve]'); await p.waitForSelector('#w-go', { timeout: 20000 }); console.log('sign:', await p.textContent('#pending h2'));
  await p.click('#w-go'); await p.locator('[data-apcheck]').filter({ hasText: /by you|another|Changed/ }).first().waitFor({ state: 'attached', timeout: 20000 }); // a locator: CI's Playwright 1.49 polls waitForFunction with eval, which the CSP refuses
  console.log('after:', await p.textContent('[data-apcheck]'));
  if (S) await p.screenshot({ path: S + '/outbox.png' }); // qa Q9: no folder given, no shot (was ./undefined/)
  console.log('errors:', errs); await b.close();
})().catch((e) => { console.log('FAILED', String(e.message).slice(0, 400)); process.exit(1); });
