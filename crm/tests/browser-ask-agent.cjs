// Browser check of the agent in the CRM tool site's Ask panel (org-task0059 step 1), in demo mode, at desktop and phone width,
// with a scripted stand-in for Chrome's built-in model, so no real model runs. Checks: the agent is offered but not ticked and
// nothing is sent before "Say hello"; every step is shown; page_view gives the page's agent view (crm.view/1 as Markdown) on a
// view page and the panel's records elsewhere; the answer is labelled as the on-device model's; draft_board_item is proposed
// in words and Confirm only offers text to copy; no request leaves the site; no horizontal scroll.
//   node crm/tests/browser-ask-agent.cjs [screenshot dir]   (built site at http://localhost:8765)
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
const { chromium } = require('playwright');
const { go } = require('./lib/go.cjs'); // waits for the page asked for, not the previous page's heading
const path = require('path');
const shots = process.argv[2] || null;
const BASE = 'http://localhost:8765/';

const STAND_IN = (script) => {
  window.__prompts = [];
  window.__script = script.slice();
  window.LanguageModel = {
    availability: async () => 'available',
    create: async (o) => ({
      // The agent asks without streaming, so the provider calls prompt(); promptStreaming is kept for the plain Ask.
      async prompt(q) { window.__prompts.push({ init: o.initialPrompts, q }); return window.__script.shift() || '{"answer":"(script ran out)"}'; },
      async *promptStreaming(q) { yield await this.prompt(q); },
      destroy() {},
    }),
  };
};
const SCRIPT = [
  '{"tool":"crm_summary","args":{},"why":"to see what is here"}',
  '{"tool":"page_view","args":{}}',
  '{"answer":"Hello, Owner A. The board is open; two leads need a next step."}',
  '{"tool":"draft_board_item","args":{"title":"Tidy the stages on the board","next_step":"List the stages in use","next_step_due":"2026-12-05"},"why":"asked"}',
  '{"answer":"Proposed: confirm it to get the text to add."}',
  '{"tool":"page_view","args":{}}',
  '{"answer":"This is one company\'s page."}',
  '{"tool":"fill_form","args":{"form":"edit-hot","fields":{"next_step":"x"}},"why":"wrong page on purpose"}',
  '{"tool":"fill_form","args":{"form":"log-action","fields":{"which_way":"They replied","when":"2026-11-22","what_happened":"Called about the pilot"}},"why":"to log the call"}',
  '{"answer":"Proposed: confirm it to fill in the form, then press its button."}',
  '{"tool":"open_page","args":{"page":"board","filters":"stage=New"},"why":"to show the new leads"}',
  '{"answer":"Proposed: confirm it to open the board."}',
];

(async () => {
  const b = await chromium.launch();
  let bad = 0; const errs = [];
  const check = (tag, what, ok) => { console.log(tag, what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
  for (const [width, tag] of [[1200, 'wide'], [390, 'phone']]) {
    const p = await b.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    const away = [];
    p.on('request', (r) => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) away.push(r.url()); });
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(STAND_IN, SCRIPT);
    for (const n of ['team', 'decisions', 'repos']) await p.route(`**/data/${n}.json`, (r) => r.fulfill({ path: path.join(__dirname, 'fixtures', `${n}.json`), contentType: 'application/json' }));
    // R9 (963969a) added /data/requests.json as a fourth source: an empty list, as browser-ask serves it, so no 404.
    await p.route('**/data/requests.json', (r) => r.fulfill({ body: JSON.stringify({ schema: 'crm.admin.requests/1', requests: [] }), contentType: 'application/json' }));
    await p.goto(BASE + '#/board'); await p.waitForSelector('tbody tr');
    await p.click('#ask-toggle'); await p.waitForSelector('#ask:not([hidden])');
    await p.waitForFunction(() => /Nothing is sent until you press Ask/.test(document.querySelector('#ask-status').textContent)); // S12's head line (was "Ready.")
    check(tag, 'the agent is offered, not ticked, and nothing is sent', !(await p.$eval('.ask-agent', (x) => x.hidden)) && !(await p.$eval('#ask-agent', (x) => x.checked)) && !(await p.$eval('#ask-hello', (x) => x.hidden)) && (await p.evaluate(() => window.__prompts.length)) === 0);
    await p.click('#ask-hello');
    await p.waitForFunction(() => /Written by a model with tools/.test(document.querySelector('.ask-agent-turn .ask-label')?.textContent || ''));
    const steps = await p.$$eval('.ask-agent-turn .ask-steps li', (x) => x.map((e) => e.textContent));
    check(tag, 'every step is shown: model, tool, model, tool, model', steps.length === 5 && /^Tool crm_summary/.test(steps[1]) && /^Tool page_view/.test(steps[3]));
    const shown = await p.$$eval('.ask-agent-turn .ask-steps li .ask-sent pre', (x) => x.map((e) => e.textContent));
    // Every string the model was given: the initial prompts' contents and each prompt.
    const given = await p.evaluate(() => window.__prompts.flatMap((x) => [x.q, ...(x.init || []).map((m) => m.content)]));
    check(tag, 'each tool step shows the exact text that went to the model', shown.length === 2 && shown.every((t) => t.length > 20 && given.some((g) => g.includes(JSON.stringify({ result: t })))));  // the agent sends {"result": text}
    check(tag, 'the answer is shown', /^Hello, Owner A\./.test(await p.textContent('.ask-agent-turn .ask-text')));
    const label = await p.textContent('.ask-agent-turn .ask-label');
    check(tag, 'labelled as the on-device model\'s, with its calls', /^Written by a model with tools: chrome-built-in via this device \(Chrome built-in model\), .* UTC, 3 model calls/.test(label));
    const sent = JSON.stringify(await p.evaluate(() => window.__prompts));
    check(tag, 'page_view gave the board\'s agent view (crm.view/1 as Markdown)', /## Lead board|## Board/.test(sent) && /\| [a-z_]+ \|/.test(sent));
    check(tag, 'the tool protocol went to the model', /Reply with exactly one JSON object/.test(sent));
    // open_page offers only the pages on this person's own menu (shown or under More) that have an agent view.
    const menuIds = await p.$$eval('header.bar nav a[href^="#/"]', (as) => [...new Set(as.map((a) => a.getAttribute('href').slice(2)).filter((x) => x !== 'me'))]);
    const offered = ((sent.match(/page: string \(one of: ([a-z, -]+), or company\)/) || [])[1] || '').split(', ').filter(Boolean);
    // The demo owner's menu has the Hot list under More since org-task0087 (nothing a role may use leaves the menu), so
    // it may be offered; a page not on the menu never is.
    check(tag, 'open_page offers only the person\'s own menu pages', offered.length > 0 && offered.every((x) => menuIds.includes(x)));
    const draft = 'Next question';
    await p.fill('#ask-q', draft);
    const replay = p.locator('.ask-replay-btn');
    await replay.press('Enter');
    await p.keyboard.press('Enter');
    check(tag, 'a session without task drafts has no draft shortcut', await p.locator('.ask-replay-draft').count() === 0);
    check(tag, 'Replay advances by keyboard', (await p.locator('.ask-replay li').count()) === 1);
    await p.locator('.ask-replay-close').press('Enter');
    check(tag, 'closing Replay keeps the draft and returns focus without another call',
      await replay.evaluate((x) => x === document.activeElement && x.getAttribute('aria-expanded') === 'false') &&
      (await p.inputValue('#ask-q')) === draft && (await p.evaluate(() => window.__prompts.length)) === 3);
    // A proposal: shown in words; Confirm only offers text to copy.
    await p.check('#ask-agent');
    await p.fill('#ask-q', 'Put tidying the stages on the board'); await p.click('#ask-go');
    await p.waitForSelector('.ask-proposal .ask-confirm');
    const words = await p.textContent('.ask-proposal pre');
    check(tag, 'a board item is proposed in words', /^Tidy the stages on the board\nStage: Asked\. Owner: Owner A\.\nSuggested ID org-task\d{4}\.\nConfirm shows text to copy\. It does not save the task or reserve the ID\.\nCheck the path\. If taken, reload and ask again\.\n\nNext step: List the stages in use\. Due 2026-12-05\./.test(words));
    const hash = await p.evaluate(() => location.hash);
    // By keyboard: Confirm disables itself, so focus must move to the card's result line, not fall to the page (T3, PR #17).
    await p.focus('.ask-proposal .ask-confirm'); await p.keyboard.press('Enter');
    await p.waitForSelector('.ask-proposal .ask-copy');
    check(tag, 'Confirm by keyboard keeps focus in the card, on its result line', await p.evaluate(() => document.activeElement.matches('.ask-proposal p.small') && /Copy this/.test(document.activeElement.textContent)));
    const copy = await p.textContent('.ask-proposal .ask-copy');
    check(tag, 'Confirm offers the crm.task/1 record to copy and changes nothing else', /^crm\/tasks\/org-task\d{4}\.json\n/.test(copy) && JSON.parse(copy.slice(copy.indexOf('\n') + 1)).schema === 'crm.task/1' && (await p.evaluate(() => location.hash)) === hash);
    const agentTurns = p.locator('.ask-agent-turn');
    // Even the first answer opens the whole session as it stands now.
    await agentTurns.first().locator('.ask-replay-btn').press('Enter');
    const history = agentTurns.first().locator('.ask-replay');
    check(tag, 'an earlier answer identifies the shared session', (await history.innerText()).includes('2 questions'));
    const calls = await p.evaluate(() => window.__prompts.length);
    await p.keyboard.press('Tab');
    check(tag, 'Tab reaches the task shortcut', await history.locator('.ask-replay-draft').evaluate(el =>
      el === document.activeElement && el.getBoundingClientRect().height >= 44));
    await p.keyboard.press('Enter');
    check(tag, 'jumping preserves the earlier steps and returns focus to Next step after the last draft',
      await history.locator('.ask-replay-draft').isDisabled() &&
      await history.locator('.ask-replay-next').evaluate(el => el === document.activeElement) &&
      await history.locator('.ask-steps > li:last-child').evaluate(el => el.matches('.ask-task-step')) &&
      (await history.locator('[role=status]').innerText()).includes('Task draft 1 of 1') &&
      (await p.evaluate(() => window.__prompts.length)) === calls);
    for (let i = 0; i < 30 && await history.locator('.ask-replay-next').isEnabled(); i++) await p.keyboard.press('Enter');
    const suggestion = await history.locator('.ask-task-step').innerText();
    check(tag, 'a preview is history, with its turn and a way to check the save',
      suggestion.includes('Turn 2') && suggestion.includes('draft_board_item') && suggestion.includes('Check the task list') &&
      !/waits for you|Source expired/.test(suggestion) && await history.locator('.ask-confirm,.ask-copy').count() === 0);
    const taskStep = await history.locator('.ask-task-step').evaluate(el => [...el.parentElement.children].indexOf(el) + 1);
    check(tag, 'the live list marker and the full replay identify the same draft step',
      await agentTurns.last().locator('.ask-steps-box .ask-task-step').evaluate(el => el.value) === taskStep);
    check(tag, 'the first draft identifies its replay step without a path reuse warning',
      suggestion.includes(`Step ${taskStep} · Suggested ID ${JSON.parse(copy.slice(copy.indexOf('\n') + 1)).id}`) &&
      await history.locator('.ask-reused-path').count() === 0);
    await p.keyboard.press('Enter');
    // Another page without an agent view: page_view gives the panel's records for it.
    const href = await p.$eval('tbody tr a[href^="#/company/"]', (a) => a.getAttribute('href'));
    await go(p, BASE + href);
    await p.fill('#ask-q', 'What is this page?'); await p.click('#ask-go');
    // The panel starts a fresh list of answers on a new page; the agent keeps its session.
    await p.waitForFunction(() => /Written by/.test([...document.querySelectorAll('.ask-agent-turn .ask-label')].at(-1)?.textContent || ''));
    const last = JSON.stringify((await p.evaluate(() => window.__prompts)).at(-1));
    check(tag, 'on a company page, page_view gives its records', /records/.test(last) && /company/.test(last));
    // fill_form: a form not on this page is refused (the model is told); the right one is proposed in words, and Confirm fills
    // it in, opens it and puts the person on its button, without submitting it.
    await p.fill('#ask-q', 'Log that they called back about the pilot'); await p.click('#ask-go');
    await p.waitForSelector('.ask-agent-turn:last-child .ask-proposal .ask-confirm');
    const fillWords = await p.textContent('.ask-agent-turn:last-child .ask-proposal pre');
    const told = JSON.stringify((await p.evaluate(() => window.__prompts)).at(-1));
    check(tag, 'fill_form: the wrong form is refused and the model told; the right one is proposed in words', /not on this page/.test(told) && /^Fill in "Log an action" on this page:\n- Which way: They replied\n- When: 2026-11-22\n- What happened: Called about the pilot\nYou then read it/.test(fillWords));
    check(tag, 'nothing is filled before Confirm', (await p.inputValue('#a-sum')) === '');
    await p.click('.ask-agent-turn:last-child .ask-proposal .ask-confirm');
    await p.waitForFunction(() => document.querySelector('#a-sum').value === 'Called about the pilot');
    const filled = await p.evaluate(() => ({ dir: document.querySelector('#a-dir').value, at: document.querySelector('#a-at').value, open: document.querySelector('#log-action').closest('details').open, focus: document.activeElement === document.querySelector('#log-action button[type="submit"]'), said: [...document.querySelectorAll('.ask-agent-turn:last-child .ask-proposal p.small')].at(-1).textContent }));
    check(tag, 'Confirm fills the form and puts the person on its button', filled.dir === 'in' && filled.at === '2026-11-22' && filled.open && filled.focus && /^Filled in\. Read it, then press the form's own button/.test(filled.said));
    check(tag, 'the form was not submitted (no "Log this action?" question)', !(await p.evaluate(() => /Log this action\?/.test(document.body.innerText))));
    // open_page: proposed in words; the page opens only on Confirm, and the agent's turns stay in the panel.
    await p.fill('#ask-q', 'Show me the new leads'); await p.click('#ask-go');
    await p.waitForSelector('.ask-agent-turn:last-child .ask-proposal .ask-confirm');
    const before = await p.evaluate(() => location.hash);
    check(tag, 'open_page is proposed in words, and nothing opens yet', (await p.textContent('.ask-agent-turn:last-child .ask-proposal pre')) === 'Open Lead board, showing only stage New.' && before === href);
    const turns = await p.$$eval('.ask-agent-turn', (x) => x.length);
    await p.click('.ask-agent-turn:last-child .ask-proposal .ask-confirm');
    await p.waitForFunction(() => location.hash === '#/board?stage=new'); await p.waitForSelector('tbody tr');
    check(tag, 'Confirm opens the board with the filter, and the agent\'s turns stay', (await p.textContent('.ask-agent-turn:last-child .ask-proposal p.small:last-child')) === 'Opened.' && (await p.$$eval('.ask-agent-turn', (x) => x.length)) === turns);
    check(tag, 'no request left the site', away.length === 0);
    check(tag, 'no horizontal scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (shots) await p.screenshot({ path: path.join(shots, `site-ask-agent-${tag}.png`), fullPage: false });
    // A provider can return an answer with no recorded events. Exercise the actual panel in isolation.
    const empty = BASE + 'empty-log-test';
    await p.route(empty, route => route.fulfill({ contentType: 'text/html',
      body: '<link rel="stylesheet" href="style.css"><button id="ask-toggle">Ask</button><aside class="ask" id="ask" hidden></aside>' }));
    await p.goto(empty);
    await p.evaluate(async () => {
      const { mountAsk } = await import('./panel.mjs');
      const llm = await import('./llm.mjs');
      mountAsk({ llm, provider: { id: 'test', label: 'Test', available: async () => ({ ok: true }) },
        getView: () => ({ title: 'Test', records: [{ kind: 'task', text: 'Example' }] }),
        agent: { create: () => ({ log: [], turn: async () => ({ answer: 'Ready' }) }) } });
    });
    await p.click('#ask-toggle');
    await p.check('#ask-agent');
    await p.fill('#ask-q', 'Show the board');
    await p.keyboard.press('Enter');
    await p.locator('.ask-replay-btn').press('Enter');
    check(tag, 'empty replay explains why Next is unavailable and focuses Close',
      (await p.innerText('.ask-replay [role=status]')).includes('No steps recorded') &&
      await p.isDisabled('.ask-replay-next') && await p.$eval('.ask-replay-close', el => el === document.activeElement));
    await p.keyboard.press('Enter');
    check(tag, 'empty replay closes by keyboard', await p.$eval('.ask-replay-btn', el =>
      el === document.activeElement && el.getAttribute('aria-expanded') === 'false'));
    await p.close();
  }
  console.log('errors:', errs); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
