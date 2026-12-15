// Browser check of the Ask panel, in demo mode, at desktop and phone width (no network): with no built-in model it says so
// plainly and cannot send; with a stand-in for Chrome's built-in model it sends only the company page's records, labels the
// answer as a model's with its cost, and reads it aloud only with a voice on the device, saying a model wrote it. Also: no
// request leaves the page, no horizontal scroll.
//   node crm/tests/browser-ask.cjs <out-folder>   (built site at http://localhost:8765)   By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
// Waits use locators: CI's Playwright 1.49 polls waitForFunction with eval, which the site's CSP refuses.
const { chromium } = require('playwright'); const S = process.argv[2];
const { go } = require('./lib/go.cjs'); // waits for the page asked for, not the previous page's heading
// The site's public data, made up (crm/tests/fixtures/team.json, decisions.json, repos.json), served where the live site
// serves /data/*.json.
const FX = (n) => require('path').join(__dirname, 'fixtures', `${n}.json`);
const withTeam = async (p) => { for (const n of ['team', 'decisions', 'repos']) await p.route(`**/data/${n}.json`, (r) => r.fulfill({ path: FX(n), contentType: 'application/json' }));
  // R9 (963969a) added /data/requests.json as a fourth source; an empty list here, so the page asks for it and gets no 404.
  await p.route('**/data/requests.json', (r) => r.fulfill({ body: JSON.stringify({ schema: 'crm.admin.requests/1', requests: [] }), contentType: 'application/json' })); };
const STAND_IN = () => {
  window.__prompts = [];
  window.LanguageModel = {
    availability: async () => 'available',
    create: async (o) => ({ async *promptStreaming(q) { window.__prompts.push({ init: o.initialPrompts, q }); yield 'Made-up answer '; yield 'about this company.'; }, destroy() {} }),
  };
};
const VOICES = () => {
  window.__spoken = [];
  const voices = [{ name: 'Remote UK', lang: 'en-GB', localService: false, voiceURI: 'remote' }, { name: 'Local UK', lang: 'en-GB', localService: true, voiceURI: 'local' }];
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => voices, speak: (u) => window.__spoken.push({ text: u.text, voice: u.voice.voiceURI }), cancel() {}, addEventListener() {} } });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
};
(async () => {
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const check = (tag, what, ok) => { console.log(tag, what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
  // No model in the browser.
  {
    const p = await b.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
    await withTeam(p);
    p.on('pageerror', (e) => errs.push(e.message));
    await go(p, 'http://localhost:8765/#/today');
    await p.click('#ask-toggle'); await p.waitForSelector('#ask:not([hidden])');
    await p.locator('#ask-status').filter({ hasText: /this browser has no built-in model|until you download the browser's model/ }).first().waitFor({ state: 'attached' });
    // S12 to S14 (a140a7c): with no model, Ask answers by searching the site's data, so the button stays on.
    check('none', 'says plainly that no model is available, and Ask still answers by search', !(await p.$eval('#ask-go', (x) => x.disabled)));
    await p.fill('#ask-q', 'What is on today?'); await p.click('#ask-go'); await p.waitForSelector('.ask-search');
    check('none', 'the answer is labelled as a search, not a model', /^Not a model:/.test(await p.textContent('.ask-search .ask-label')));
    check('none', 'names who sees what is sent', /Who sees what you send: Nobody else/.test(await p.textContent('.ask-who')));
    await p.close();
  }
  for (const [w, tag] of [[1200, 'wide'], [390, 'phone']]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
    await withTeam(p);
    const outside = [];
    p.on('request', (r) => { if (!r.url().startsWith('http://localhost:8765/')) outside.push(r.url()); });
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(STAND_IN); await p.addInitScript(VOICES);
    await p.goto('http://localhost:8765/#/board'); await p.waitForSelector('tbody tr');
    const href = await p.$eval('tbody a[href^="#/company/"]', (a) => a.getAttribute('href'));
    await go(p, 'http://localhost:8765/' + href);
    const name = await p.textContent('main h1');
    await p.click('#ask-toggle'); await p.waitForSelector('#ask:not([hidden])');
    await p.locator('#ask-status').filter({ hasText: /Answers with the model built into this browser, on this device/ }).first().waitFor({ state: 'attached' });
    check(tag, 'says what is sent and from where', /records? \(.*company.*\).*the demo \(made-up records\)/.test(await p.textContent('#ask-sent')));
    const ctx = await p.textContent('#ask-context');
    check(tag, 'the context is this company only', ctx.includes(`Page: ${name}`) && /\[company\]/.test(ctx));
    await p.fill('#ask-q', 'Summarise this company'); await p.click('#ask-go');
    await p.locator('.ask-label').filter({ hasText: /Written by a model/ }).first().waitFor({ state: 'attached' });
    const label = await p.textContent('.ask-label');
    check(tag, 'answer shown as text', (await p.textContent('.ask-text')) === 'Made-up answer about this company.');
    check(tag, 'labelled as a model\'s, with $0 and its source', /^Written by a model: chrome-built-in via this device .*, \$0 \(cost source: on device\)$/.test(label));
    const sent = await p.evaluate(() => window.__prompts[0]);
    check(tag, 'the model got the records as material and the question', /<records>/.test(sent.init[1].content) && sent.init[1].content.includes(name) && sent.q === 'Summarise this company');
    check(tag, 'session cost shown', /This panel: 1 question, \$0/.test(await p.textContent('#ask-total')));
    check(tag, 'only the voice on the device is offered', (await p.$$eval('#ask-voice option', (o) => o.map((x) => x.value))).join() === 'local');
    await p.click('.ask-answers button');
    const spoken = await p.evaluate(() => window.__spoken[0]);
    check(tag, 'read aloud with the local voice, saying a model wrote it', spoken.voice === 'local' && /^This answer was written by a model\. Made-up answer/.test(spoken.text));
    check(tag, 'hidden buttons stay hidden', await p.$eval('#ask-stop', (x) => getComputedStyle(x).display === 'none') && await p.$eval('#ask-download', (x) => getComputedStyle(x).display === 'none'));
    check(tag, 'no request left the page', outside.length === 0);
    check(tag, 'no horizontal scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (S) await p.screenshot({ path: `${S}/ask-${tag}.png` });
    await p.click('a[href="#/contacts"], nav a[href="#/contacts"]').catch(() => p.goto('http://localhost:8765/#/contacts'));
    await p.locator('#ask-context').filter({ hasText: /Page: Contacts/ }).first().waitFor({ state: 'attached' });
    check(tag, 'a new page starts a new conversation', (await p.$$('.ask-answers li')).length === 0);
    await p.close();
  }
  // The team (org-task0002): "Which agent looks after UX?" on a page with no records of its own.
  {
    const p = await b.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
    await withTeam(p); const outside = [];
    p.on('request', (r) => { if (!r.url().startsWith('http://localhost:8765/')) outside.push(r.url()); });
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await go(p, 'http://localhost:8765/#/people');
    await p.click('#ask-toggle'); await p.waitForSelector('.ask-team:not([hidden])');
    check('team, no model', 'offers the team, with its size', /Include the team's roles \(4 agents/.test(await p.textContent('.ask-team')));
    await p.fill('#ask-q', 'Which agent looks after UX?');
    check('team, no model', 'a question about who does what ticks the team by itself', await p.$eval('#ask-team', (x) => x.checked));
    check('team, no model', 'without a model the button searches the team', (await p.textContent('#ask-go')) === 'Search the team' && !(await p.$eval('#ask-go', (x) => x.disabled)));
    await p.click('#ask-go'); await p.waitForSelector('.ask-search');
    check('team, no model', 'the design agent comes first', /^From the site's team records, read [^\n]*:\nx\.design@Example\.test: Design rounds/.test(await p.textContent('.ask-search .ask-text')));
    check('team, no model', 'labelled as a search, not a model', /^Not a model: a search of the team's roles/.test(await p.textContent('.ask-search .ask-label')));
    check('team, no model', 'no request left the site', outside.length === 0);
    if (S) await p.screenshot({ path: `${S}/ask-team-search.png` });
    await p.close();
  }
  {
    const p = await b.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
    await withTeam(p);
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(STAND_IN); await p.addInitScript(VOICES);
    await go(p, 'http://localhost:8765/#/people');
    await p.click('#ask-toggle'); await p.waitForSelector('.ask-team:not([hidden])');
    await p.locator('#ask-status').filter({ hasText: /Answers with the model built into this browser, on this device/ }).first().waitFor({ state: 'attached' });
    await p.fill('#ask-q', 'Which agent looks after UX?');
    check('team, model', 'what is sent names the team data', /4 records \(4 team member.*public team data/.test(await p.textContent('#ask-sent')));
    await p.click('#ask-go');
    await p.locator('.ask-label').filter({ hasText: /Written by a model/ }).first().waitFor({ state: 'attached' });
    const sent = await p.evaluate(() => window.__prompts[0].init[1].content);
    check('team, model', 'the model got the team\'s roles, without keys or commits', sent.includes('[team member]') && sent.includes('x.design@Example.test') && sent.includes('Design rounds') && !sent.includes('sha256:') && !sent.includes('"commits"'));
    // A question about the page itself does not carry the team, unless the person ticks it.
    await p.goto('http://localhost:8765/#/board'); await p.waitForSelector('tbody tr');
    check('team, model', 'a new page with records drops the team ticked by the last page\'s words, before any typing', !(await p.$eval('#ask-team', (x) => x.checked)) && !/team member/.test(await p.textContent('#ask-sent')));
    // The question left in the box from the last page, sent with no typing (no input event): Ask still sends no automatic tick.
    await p.$eval('#ask-q', (x) => { x.value = 'Which agent looks after UX?'; });
    await p.click('#ask-go'); await p.locator('.ask-label').filter({ hasText: /Written by a model/ }).first().waitFor({ state: 'attached' });
    check('team, model', 'Ask pressed without typing on the new page sends no automatic tick', !(await p.evaluate(() => window.__prompts.at(-1).init[1].content)).includes('[team member]'));
    await p.fill('#ask-q', 'Summarise the board');
    check('team, model', 'a page question leaves the team out', !(await p.$eval('#ask-team', (x) => x.checked)) && !/team member/.test(await p.textContent('#ask-sent')));
    await p.check('#ask-team'); await p.fill('#ask-q', 'Summarise the board again');
    check('team, model', 'ticked by hand, it stays ticked', await p.$eval('#ask-team', (x) => x.checked) && /team member/.test(await p.textContent('#ask-sent')));
    await p.close();
  }
  // The decisions and the repositories (cl-1.conductor.crm, 1 Dec 2026): "which decisions are waiting on me?", "who is working on what?".
  {
    const p = await b.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
    await withTeam(p); const outside = [];
    p.on('request', (r) => { if (!r.url().startsWith('http://localhost:8765/')) outside.push(r.url()); });
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await go(p, 'http://localhost:8765/#/people');
    await p.click('#ask-toggle'); await p.waitForSelector('#ask-decisions:not([hidden])', { state: 'attached' }); await p.waitForSelector('.ask-src:has(#ask-repos):not([hidden])');
    check('data, no model', 'offers all three, with their sizes', /Include the decisions \(3, titles and who decides only\)/.test(await p.textContent('.ask-src:has(#ask-decisions)')) && /Include the repositories \(2:/.test(await p.textContent('.ask-src:has(#ask-repos)')));
    await p.fill('#ask-q', 'Which decisions are pending?');
    check('data, no model', 'a decisions question ticks the decisions, and only them', await p.$eval('#ask-decisions', (x) => x.checked) && !(await p.$eval('#ask-repos', (x) => x.checked)) && !(await p.$eval('#ask-team', (x) => x.checked)));
    check('data, no model', 'the button names what it searches', (await p.textContent('#ask-go')) === 'Search the decisions');
    await p.click('#ask-go'); await p.waitForSelector('.ask-search');
    const t = await p.textContent('.ask-search .ask-text');
    check('data, no model', 'lists the open decisions, not the closed one', /^From the site's decisions, read [^\n]*:\na relay for the example site: Owner A decides/.test(t) && t.includes('the example mail vault') && !t.includes('an old question'));
    check('data, no model', 'labelled as a search of the decisions', /^Not a model: a search of the decisions in \/data\/decisions\.json/.test(await p.textContent('.ask-search .ask-label')));
    await p.fill('#ask-q', 'Who is working on the vault app?');
    check('data, no model', 'a who-is-working question ticks the team and the repositories', await p.$eval('#ask-team', (x) => x.checked) && await p.$eval('#ask-repos', (x) => x.checked));
    await p.click('#ask-go'); await p.locator('.ask-search').nth(1).waitFor({ state: 'attached' }); if (await p.locator('.ask-search').count() !== 2) throw new Error('expected 2 .ask-search, got ' + await p.locator('.ask-search').count());
    const t2 = await p.$$eval('.ask-search .ask-text', (x) => x[1].textContent);
    check('data, no model', 'answers from both, each under its heading', /From the site's repositories, read [^\n]*:\nExample\/Site__Example__CRM \(dev\)/.test(t2) && /From the site's team records, read /.test(t2));
    check('data, no model', 'no request left the site', outside.length === 0);
    if (S) await p.screenshot({ path: `${S}/ask-data-search.png` });
    await p.close();
  }
  {
    const p = await b.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
    await withTeam(p);
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(STAND_IN); await p.addInitScript(VOICES);
    await go(p, 'http://localhost:8765/#/people');
    await p.click('#ask-toggle'); await p.waitForSelector('.ask-src:has(#ask-repos):not([hidden])');
    await p.locator('#ask-status').filter({ hasText: /Answers with the model built into this browser, on this device/ }).first().waitFor({ state: 'attached' });
    await p.fill('#ask-q', 'What decisions are waiting on me?');
    check('data, model', 'what is sent names the decisions data', /decision.*public .*decisions data/.test(await p.textContent('#ask-sent')));
    await p.click('#ask-go');
    await p.locator('.ask-label').filter({ hasText: /Written by a model/ }).first().waitFor({ state: 'attached' });
    const sent = await p.evaluate(() => window.__prompts[0].init[1].content);
    check('data, model', 'the model got the decisions by title and who decides, without source paths', sent.includes('[decision]') && sent.includes('a relay for the example site') && !sent.includes('made/up/'));
    await p.close();
  }
  console.log('errors:', errs); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
