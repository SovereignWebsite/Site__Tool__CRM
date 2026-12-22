// Browser check of the agent in the CRM vault app (org-task0043, step 4b), with a mocked vault and a scripted sg.llm, so no
// real model is called. Checks: nothing is sent before "Say hello"; the greeting calls a tool and answers; every step is shown;
// the answer is labelled as a model's with its calls and cost; what the model gets holds no key code; Replay calls nothing;
// Export gives a crm.agent-log/1 log; a question with the agent ticked works; a confidential vault gets no "Say hello".
// Use: node crm/vault-app/build.mjs && node crm/tests/browser-vault-app-agent.cjs [built index.html] [screenshot dir]
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const file = process.argv[2] || path.join(__dirname, '..', '_build', 'vault-app', 'index.html');
const shots = process.argv[3] || null;
const HTML = fs.readFileSync(file, 'utf8');

function mockVault(opts) {
  const k1 = 'k1.' + 'A'.repeat(120) + '.' + 'B'.repeat(64) + '.';
  const files = {
    'manifest.json': JSON.stringify({ schema: 'crm.vault/1', synthetic: true, name: 'Agent test (mock)', owner: 'Owner A', created_at: '2026-12-01T01:00:00Z', twin: null, confidential: opts.confidential }),
    'crm/stages.json': JSON.stringify({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'New' }, { id: 'won', name: 'Done', done: true }] }),
    'orgs/o01.json': JSON.stringify({ id: 'o01', name: 'Example Analytics (mock)', domain: 'analytics.example.com', kind: 'prospect' }),
    'people/p01.json': JSON.stringify({ id: 'p01', name: 'Ana Costa', emails: ['ana.costa@analytics.example.com'], org: 'o01', role: 'CTO' }),
    'crm/keys/p01.json': JSON.stringify({ schema: 'crm.key/1', person: 'p01', code: k1, fp: 'sha256:0000000000000001' }),
    'crm/leads/o01.json': JSON.stringify({ schema: 'crm.lead/1', org: 'o01', stage: 'new', owner: 'Owner A', next_step: `Send the deck, code ${k1}`, next_step_due: '2026-12-03' }),
  };
  const list = async (prefix) => {
    prefix = String(prefix || '').replace(/^\/+/, '');
    const kids = new Map();
    for (const p of Object.keys(files)) {
      if (!p.startsWith(prefix)) continue;
      const rest = p.slice(prefix.length), i = rest.indexOf('/');
      if (i < 0) kids.set(rest, { path: '/' + p, name: rest, size: files[p].length, type: 'file' });
      else kids.set(rest.slice(0, i), { path: '/' + prefix + rest.slice(0, i), name: rest.slice(0, i), type: 'folder' });
    }
    return [...kids.values()];
  };
  window.__llm = { calls: [], writes: 0 };
  const script = opts.script.slice();
  const hold = opts.hold && new Promise((resolve) => { window.__llm.release = resolve; });
  const llm = {
    available: async () => ({ ok: true, model: 'anthropic/claude-sonnet-5.5', remaining: { calls: null, cost: 0.99 } }),
    models: async () => [{ id: 'anthropic/claude-sonnet-5.5' }],
    chat: async (req) => { window.__llm.calls.push(JSON.parse(JSON.stringify(req))); if (hold) await hold; const c = script.shift() || '{"answer":"(script ran out)"}'; return { content: c, model: 'anthropic/claude-sonnet-5.5', usage: { prompt_tokens: 500, completion_tokens: 30 }, cost: { value: 0.0013, source: 'stream usage.cost', estimated: true }, id: 'gen-mock' }; },
    usage: async () => ({ calls: window.__llm.calls.length, cost: 0.0013 * window.__llm.calls.length, remaining: { cost: 0.99 } }),
  };
  window.sg = { vfs: { list, readText: async (p) => { p = p.replace(/^\/+/, ''); if (!(p in files)) throw new Error('ENOENT'); return files[p]; }, write: async () => { window.__llm.writes++; } }, app: { writable: false }, ui: { preview: async () => ({ ok: true }) }, llm };
}

(async () => {
  const b = await chromium.launch();
  let bad = 0; const errs = [];
  const check = (tag, what, ok) => { console.log(tag, what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
  const open = async (width, opts) => {
    const p = await b.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(mockVault, opts);
    await p.route('https://vault-app.test/', (r) => r.fulfill({ contentType: 'text/html', body: HTML }));
    await p.goto('https://vault-app.test/');
    await p.waitForFunction(() => !/Loading|Reading|Listing/.test(document.getElementById('sub').textContent), null, { timeout: 10000 });
    return p;
  };
  for (const [width, tag] of [[1200, 'wide'], [390, 'phone']]) {
    const p = await open(width, { confidential: false, script: ['{"tool":"crm_summary","args":{},"why":"to see what is here"}', '{"tool":"board","args":{"stage":""}}', '{"answer":"Hello, Owner A. One lead is open: Example Analytics, the deck is due on 3 December."}', '{"tool":"find_person","args":{"name":"ana"}}', '{"answer":"Ana Costa is the CTO at Example Analytics."}', '{"tool":"draft_board_item","args":{"title":"Chase Example Analytics","about":"analytics"},"why":"asked"}', '{"answer":"Proposed: confirm it to get the text to add."}'] });
    await p.click('#ask-toggle'); await p.waitForSelector('#ask:not([hidden])');
    await p.waitForFunction(() => /Nothing is sent until you press Ask/.test(document.querySelector('#ask-status').textContent)); // S12's head line (was "Ready.")
    check(tag, 'the agent is offered, not ticked', await p.$eval('.ask-agent', (x) => !x.hidden) && !(await p.$eval('#ask-agent', (x) => x.checked)));
    check(tag, '"Say hello" is offered, and nothing is sent before it is pressed', await p.$eval('#ask-hello', (x) => !x.hidden) && (await p.evaluate(() => window.__llm.calls.length)) === 0);
    check(tag, 'the send notice names both actions', (await p.textContent('#ask-status')).includes('press Ask or Say hello'));
    check(tag, 'the greeting has a full touch target', (await p.locator('#ask-hello').boundingBox()).height >= 44);
    await p.fill('#ask-q', 'Keep this draft');
    await p.locator('#ask-hello').press('Enter');
    await p.waitForFunction(() => /Written by a model with tools/.test(document.querySelector('.ask-agent-turn .ask-label')?.textContent || ''));
    const steps = await p.$$eval('.ask-agent-turn .ask-steps li', (x) => x.map((e) => e.textContent));
    check(tag, 'every step is shown: model, tool, model, tool, model', steps.length === 5 && /^Tool crm_summary: to see what is here/.test(steps[1]) && /^Tool board/.test(steps[3]));
    check(tag, 'the answer is shown as text', /^Hello, Owner A\. One lead is open/.test(await p.textContent('.ask-agent-turn .ask-text')));
    const label = await p.textContent('.ask-agent-turn .ask-label');
    check(tag, 'labelled as a model\'s, with its calls and cost', /^Written by a model with tools: anthropic\/claude-sonnet-5\.5 via OpenRouter through the SG\/Vault host, .* UTC, 3 model calls, ~\$0\.0039 \(estimate\)$/.test(label));
    const calls = await p.evaluate(() => window.__llm.calls);
    const all = JSON.stringify(calls);
    check(tag, 'the model got the tool protocol and the board, and no key code', /Reply with exactly one JSON object/.test(calls[0].messages[0].content) && all.includes('Example Analytics (mock): New') && !all.includes('AAAAAAAAAA') && all.includes('[hidden]'));
    check(tag, 'the notice drops the one-time action after use', !(await p.textContent('#ask-status')).includes('Say hello'));
    check(tag, 'the greeting credits the choice', (await p.textContent('.ask-agent-turn .ask-q')) === 'You chose “Say hello”');
    check(tag, 'focus follows the enabled lookup option', await p.$eval('#ask-agent', (x) => x.checked && x === document.activeElement));
    check(tag, 'the draft stays in the box and out of the greeting', (await p.inputValue('#ask-q')) === 'Keep this draft' && !all.includes('Keep this draft'));
    await p.keyboard.press('Escape');
    check(tag, 'Escape closes Ask and returns focus', await p.isHidden('#ask') && await p.$eval('#ask-toggle', (x) => x === document.activeElement));
    if (await p.isHidden('#ask')) await p.locator('#ask-toggle').press('Enter');
    check(tag, '"Say hello" is not offered twice', await p.$eval('#ask-hello', (x) => x.hidden));
    await p.click('.ask-replay-btn');
    for (let i = 0; i < 12; i++) { const d = await p.$eval('.ask-replay-next', (x) => x.disabled); if (d) break; await p.click('.ask-replay-next'); }
    const replayed = await p.$$eval('.ask-replay li', (x) => x.length);
    check(tag, 'Replay steps through the log and calls nothing', replayed === 7 && (await p.evaluate(() => window.__llm.calls.length)) === 3);
    await p.click('.ask-export-btn');
    const exported = JSON.parse(await p.textContent('.ask-export'));
    check(tag, 'Export gives a crm.agent-log/1 log of the session', exported.schema === 'crm.agent-log/1' && exported.events.length === 7 && !JSON.stringify(exported).includes('AAAAAAAAAA'));
    // A typed question, with the agent ticked by hand.
    await p.check('#ask-agent');
    await p.fill('#ask-q', 'Who is Ana?'); await p.click('#ask-go');
    await p.waitForFunction(() => document.querySelectorAll('.ask-agent-turn .ask-label').length === 2 && /Written by a model with tools/.test(document.querySelectorAll('.ask-agent-turn .ask-label')[1].textContent));
    check(tag, 'a typed question goes through the agent, with the history', (await p.$$eval('.ask-agent-turn .ask-text', (x) => x[1].textContent)) === 'Ana Costa is the CTO at Example Analytics.' && (await p.evaluate(() => window.__llm.calls.at(-1).messages.some((m) => m.role === 'user' && /asked by|Say hello to me/.test(m.content)))));
    // A proposed board item: shown in words; Confirm gives the text to copy and writes nothing.
    await p.fill('#ask-q', 'Put chasing Example Analytics on the board'); await p.click('#ask-go');
    await p.waitForSelector('.ask-proposal .ask-confirm');
    const words = await p.textContent('.ask-proposal pre');
    check(tag, 'a board item is proposed in words', /^Chase Example Analytics\nStage: Asked\. Owner: Owner A\.\nSuggested ID org-task0001\.\nConfirm shows text to copy\. It does not save the task or reserve the ID\.\nCheck the path\. If taken, reload and ask again\.\n\nAbout: Example Analytics \(mock\)\./.test(words) && /Drafted by Owner A via cl-1\.crm\.llm browser agent/.test(words));
    await p.click('.ask-proposal .ask-confirm');
    await p.waitForSelector('.ask-proposal .ask-copy');
    const copy = await p.textContent('.ask-proposal .ask-copy');
    check(tag, 'Confirm offers the record to copy, as crm.task/1', copy.startsWith('crm/tasks/org-task0001.json\n') && JSON.parse(copy.slice(copy.indexOf('\n') + 1)).schema === 'crm.task/1');
    check(tag, 'nothing was written to the vault', (await p.evaluate(() => window.__llm.writes)) === 0);
    check(tag, 'no horizontal scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (shots) await p.screenshot({ path: path.join(shots, `vault-app-agent-${tag}.png`), fullPage: false });
    await p.close();
  }
  // Either entry point can have a request in flight when the person reopens the drawer.
  for (const first of ['ask-hello', 'ask-go']) {
    const p = await open(390, { confidential: false, hold: true, script: ['{"answer":"Ready"}'] });
    await p.locator('#ask-toggle').press('Enter');
    await p.locator('#ask-hello').waitFor();
    await p.fill('#ask-q', 'First question');
    await p.locator('#' + first).press('Enter');
    await p.waitForFunction(() => window.__llm.calls.length === 1);
    await p.keyboard.press('Escape');
    await p.locator('#ask-toggle').press('Enter');
    await p.fill('#ask-q', 'Next question');
    check(first, 'reopening keeps both sends disabled and Stop available',
      await p.isDisabled('#ask-go') && await p.isDisabled('#ask-hello') && await p.isVisible('#ask-stop'));
    check(first, 'no result shortcut while waiting', await p.isHidden('#ask-latest'));
    check(first, 'waiting is explained beside the draft', (await p.innerText('.ask-form')).includes('Waiting for a reply'));
    await p.keyboard.press('Enter');
    await p.locator('.ask-form').evaluate((form) => form.requestSubmit());
    if (first === 'ask-go') {
      await p.locator('#ask-stop').press('Enter');
      check(first, 'Stop returns focus to the draft', await p.$eval('#ask-q', q => document.activeElement === q));
      await p.keyboard.press('Escape');
      await p.locator('#ask-toggle').press('Enter');
      const message = await p.innerText('.ask-form');
      check(first, 'reopening preserves the stop request while sending is locked',
        message.includes('Stop requested') && !message.includes('Waiting for a reply') && await p.isDisabled('#ask-go'));
      await p.keyboard.press('Enter');
    }
    await p.locator('#ask-stop').focus();
    await p.evaluate(() => window.__llm.release());
    await p.waitForSelector('#ask-stop', { state: 'hidden' });
    check(first, 'the stop notice clears after settlement', !(await p.innerText('.ask-form')).includes('Stop requested'));
    check(first, 'one request, next draft intact', (await p.evaluate(() => window.__llm.calls.length)) === 1 && (await p.inputValue('#ask-q')) === 'Next question');
    check(first, 'focus returns from Stop and sending resumes', await p.$eval('#ask-q', (q) => document.activeElement === q) && await p.isEnabled('#ask-go'));
    await p.keyboard.press('Tab'); // Ask
    await p.keyboard.press('Tab'); // Go to latest result
    check(first, 'the result shortcut follows Ask and has a full touch target', await p.$eval('#ask-latest', (x) => x === document.activeElement && x.getBoundingClientRect().height >= 44));
    await p.keyboard.press('Enter');
    check(first, 'focus moves to the result without sending the draft', await p.evaluate(() =>
      document.activeElement === document.querySelector('.ask-answers > li:last-child .ask-text') &&
      document.querySelector('#ask-q').value === 'Next question' && window.__llm.calls.length === 1));
    check(first, 'only an unused greeting is offered again', (await p.isVisible('#ask-hello')) === (first === 'ask-go') && await p.isEnabled('#ask-hello'));
    await p.keyboard.press('Escape');
    check(first, 'Escape still closes Ask', await p.isHidden('#ask'));
    await p.close();
  }
  {
    const p = await open(1200, { confidential: true, script: ['{"answer":"never"}'] });
    await p.click('#ask-toggle'); await p.waitForSelector('#ask:not([hidden])');
    await p.waitForFunction(() => /Nothing is sent until you press Ask/.test(document.querySelector('#ask-status').textContent)); // S12's head line (was "Ready.")
    check('confidential', 'no greeting in the send notice', !(await p.textContent('#ask-status')).includes('Say hello'));
    check('confidential', 'no "Say hello", Ask off, nothing sent', await p.$eval('#ask-hello', (x) => x.hidden) && await p.$eval('#ask-go', (x) => x.disabled) && (await p.evaluate(() => window.__llm.calls.length)) === 0);
    await p.close();
  }
  console.log('errors:', errs); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
