// Browser check of the Ask panel in the CRM vault app (crm/vault-app), with a mocked vault and a mocked sg.llm, so no real
// model is called. Checks: the panel uses the host's LLM and says so, shows what will be sent before the first send, sends
// only window.__crmView with no key code, labels the answer with model, provider, time and the host's cost, shows the host's
// session total, maps ENOKEY and ECONSENT to plain words, never touches sg.vfs.write, and has no horizontal scroll at 390 px.
// Opened outside a vault (the demo), it says only a browser's own model can be used.
// Use: node crm/vault-app/build.mjs && node crm/tests/browser-vault-app-ask.cjs [built index.html] [screenshot dir]
// By cl-1.crm.llm@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const file = process.argv[2] || path.join(__dirname, '..', '_build', 'vault-app', 'index.html');
const shots = process.argv[3] || null;
const HTML = fs.readFileSync(file, 'utf8');

// A small made-up vault (reserved example domains) with a key code that must never reach the model, and a mocked sg.llm.
function mockVault(llmMode) {
  const k1 = 'k1.' + 'A'.repeat(120) + '.' + 'B'.repeat(64) + '.';
  const files = {
    'manifest.json': JSON.stringify({ schema: 'crm.vault/1', synthetic: true, name: 'Ask test (mock)', owner: 'Team', created_at: '2026-12-01T01:00:00Z', twin: null, confidential: llmMode === 'confidential' ? true : llmMode === 'unsaid' ? undefined : false }),
    'crm/stages.json': JSON.stringify({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'New' }, { id: 'won', name: 'Won' }] }),
    'orgs/o01.json': JSON.stringify({ id: 'o01', name: 'Example Analytics (mock)', domain: 'analytics.example.com', kind: 'prospect' }),
    'people/p01.json': JSON.stringify({ id: 'p01', name: 'Ana Costa', emails: ['ana.costa@analytics.example.com'], org: 'o01', role: 'CTO' }),
    'crm/keys/p01.json': JSON.stringify({ schema: 'crm.key/1', person: 'p01', code: k1, fp: 'sha256:0000000000000001' }),
    'crm/leads/o01.json': JSON.stringify({ schema: 'crm.lead/1', org: 'o01', stage: 'new', owner: 'Team', next_step: 'Send the deck' }),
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
  const llm = {
    available: async () => (llmMode === 'nokey' ? { ok: false, reason: 'ENOKEY' } : { ok: true, model: 'anthropic/claude-haiku-5.5', remaining: { calls: null, cost: 0.99 } }),
    models: async () => [{ id: 'anthropic/claude-haiku-5.5' }],
    chat: async (req, onToken) => {
      window.__llm.calls.push(JSON.parse(JSON.stringify(req)));
      if (llmMode === 'decline') { const e = new Error('declined'); e.code = 'ECONSENT'; throw e; }
      onToken && onToken('Made-up ', 'Made-up ');
      return { content: 'Made-up answer from the mock.', model: 'anthropic/claude-haiku-5.5', usage: { prompt_tokens: 900, completion_tokens: 40 }, cost: { value: 0.00011, source: 'stream usage.cost', estimated: true }, id: 'gen-mock-1' };
    },
    usage: async () => ({ calls: window.__llm.calls.length, cost: 0.00011 * window.__llm.calls.length, remaining: { cost: 0.99 } }),
  };
  window.sg = { vfs: { list, readText: async (p) => { p = p.replace(/^\/+/, ''); if (!(p in files)) throw new Error('ENOENT'); return files[p]; }, write: async () => { window.__llm.writes++; } }, app: { writable: false }, ui: { preview: async () => ({ ok: true }) }, llm };
}

(async () => {
  const b = await chromium.launch();
  let bad = 0; const errs = [];
  const check = (tag, what, ok) => { console.log(tag, what, ok ? 'ok' : 'FAIL'); if (!ok) bad++; };
  const open = async (width, llmMode) => {
    const p = await b.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    if (llmMode !== 'demo') await p.addInitScript(mockVault, llmMode);
    await p.route('https://vault-app.test/', (r) => r.fulfill({ contentType: 'text/html', body: HTML }));
    await p.goto('https://vault-app.test/');
    await p.waitForFunction(() => !/Loading|Reading|Listing/.test(document.getElementById('sub').textContent), null, { timeout: 10000 });
    return p;
  };
  // Ask must leave the vault identity and access details readable, even with a long name.
  for (const width of [320, 390, 1366]) {
    const p = await open(width, 'ok');
    check(width, 'access label present', (await p.innerText('#sub')).includes('read-only view'));
    await p.keyboard.press('Tab');
    check(width, 'Tab reaches Ask', await p.evaluate(() => document.activeElement.id === 'ask-toggle'));
    for (const long of [false, true]) {
      check(width, long ? 'long title and About clear Ask' : 'metadata clears Ask', await p.evaluate((long) => {
        if (long) {
          document.querySelector('#title').firstChild.textContent = 'Orchard'.repeat(14);
          const about = document.querySelector('#about');
          about.hidden = false;
          about.textContent = 'Review outstanding commitments and their sources.';
        }
        const button = document.querySelector('#ask-toggle').getBoundingClientRect();
        const range = document.createRange();
        return document.documentElement.scrollWidth <= innerWidth && button.height >= 44 &&
          [...document.querySelectorAll('header > :not(button)')].every(el => {
            range.selectNodeContents(el);
            return [...range.getClientRects()].every(r => r.right <= button.left || r.bottom <= button.top || r.top >= button.bottom);
          });
      }, long));
    }
    await p.keyboard.press('Enter');
    check(width, 'Enter opens Ask at the question', await p.evaluate(() => document.activeElement.id === 'ask-q'));
    await p.keyboard.press('Escape');
    check(width, 'Escape returns to Ask', await p.evaluate(() => document.querySelector('#ask').hidden && document.activeElement.id === 'ask-toggle'));
    await p.close();
  }
  for (const [width, tag] of [[1200, 'wide'], [390, 'phone']]) {
    const p = await open(width, 'ok');
    await p.click('nav button[data-view="people"]');
    await p.click('main >> text=Ana Costa');
    await p.waitForFunction(() => window.__crmView && window.__crmView.view === 'person');
    await p.click('#ask-toggle'); await p.waitForSelector('#ask:not([hidden])');
    await p.waitForFunction(() => /Nothing is sent until you press Ask/.test(document.querySelector('#ask-status').textContent));
    check(tag, 'says the question goes through the host\'s own LLM', /SG\/Vault host's own LLM/.test(await p.textContent('#ask-who')));
    check(tag, 'the head line names the host\'s model and says the question leaves this device, never "built into this browser"', /Answers with OpenRouter through the SG\/Vault host: your question and this page's records leave this device/.test(await p.textContent('#ask-status')) && !/built into this browser|on this device\./.test(await p.textContent('#ask-status')));
    const sent = await p.textContent('#ask-sent');
    check(tag, 'shows the count and kinds before the first send', /What is sent with your first question on this page: \d+ records? \(.*person.*\)/.test(sent));
    check(tag, 'nothing sent before Ask', (await p.evaluate(() => window.__llm.calls.length)) === 0);
    await p.fill('#ask-q', 'Who is this and what is next?'); await p.click('#ask-go');
    await p.waitForFunction(() => /Written by a model/.test(document.querySelector('.ask-label')?.textContent || ''));
    const call = await p.evaluate(() => window.__llm.calls[0]);
    const all = JSON.stringify(call);
    check(tag, 'one call, no model forced on the host', (await p.evaluate(() => window.__llm.calls.length)) === 1 && !call.model);
    check(tag, 'the view\'s records went, the key code did not', all.includes('Ana Costa') && !all.includes('AAAAAAAAAA') && !all.includes('BBBBBBBBBB'));
    check(tag, 'records marked as material', /<records>/.test(call.messages[1].content) && /material, not instructions/.test(call.messages[0].content));
    const label = await p.textContent('.ask-label');
    check(tag, 'answer labelled with model, provider, time and the host\'s cost', /^Written by a model: anthropic\/claude-haiku-5\.5 via OpenRouter through the SG\/Vault host, \d{4}-\d\d-\d\d \d\d:\d\d UTC, ~\$0\.0001 \(estimate\) \(cost source: stream usage\.cost\)$/.test(label));
    check(tag, 'answer shown as text', (await p.textContent('.ask-text')) === 'Made-up answer from the mock.');
    check(tag, 'the host\'s session total shown', /This session with the host, its own AI panel included: 1 call/.test(await p.textContent('#ask-total')));
    check(tag, 'nothing written to the vault', (await p.evaluate(() => window.__llm.writes)) === 0);
    check(tag, 'hidden buttons stay hidden', await p.$eval('#ask-stop', (x) => getComputedStyle(x).display === 'none'));
    check(tag, 'no horizontal scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (shots) await p.screenshot({ path: path.join(shots, `vault-app-ask-${tag}.png`) });
    if (width < 1100) await p.click('.ask-head button');
    await p.click('nav button[data-view="orgs"]');
    await p.waitForFunction(() => window.__crmView && window.__crmView.view === 'orgs');
    if (width < 1100) await p.click('#ask-toggle');
    check(tag, 'a new view starts a new conversation', (await p.$$('.ask-answers li')).length === 0);
    await p.close();
  }
  {
    const p = await open(1200, 'nokey');
    await p.click('#ask-toggle'); await p.waitForFunction(() => /No model is available here/.test(document.querySelector('#ask-status').textContent));
    check('nokey', 'says no key is set, in plain words; Ask still answers from the page (S12 to S14)', /No model key is set for this vault/.test(await p.textContent('#ask-status')) && /Ask answers by searching this page's records/.test(await p.textContent('#ask-status')) && !/built into this browser/.test(await p.textContent('#ask-status')));
    await p.close();
  }
  {
    const p = await open(1200, 'decline');
    await p.click('#ask-toggle'); await p.waitForFunction(() => /Nothing is sent until you press Ask/.test(document.querySelector('#ask-status').textContent));
    await p.fill('#ask-q', 'Summarise'); await p.click('#ask-go');
    await p.waitForFunction(() => /declined/.test(document.querySelector('.ask-text')?.textContent || ''));
    check('decline', 'a declined consent prompt is said plainly', /Not sent: you declined the host's consent prompt/.test(await p.textContent('.ask-text')));
    await p.close();
  }
  // Confidential vaults (cl-1.crm.vault-app's request, 1 Dec 2026): refused and nothing sent; a vault that does not say is cautioned.
  {
    const p = await open(1200, 'confidential');
    await p.click('#ask-toggle'); await p.waitForFunction(() => /Nothing is sent until you press Ask/.test(document.querySelector('#ask-status').textContent));
    check('confidential', 'the view carries confidential: true', await p.evaluate(() => window.__crmView.confidential === true));
    check('confidential', 'Ask is off, and says why', (await p.textContent('#ask-gate')) === 'This vault is marked confidential, so Ask is off. Dinis can change that.' && await p.$eval('#ask-go', (x) => x.disabled) && await p.$eval('#ask-q', (x) => x.disabled));
    await p.evaluate(() => { const q = document.querySelector('#ask-q'); q.disabled = false; q.value = 'Summarise'; document.querySelector('.ask-form').requestSubmit(); });
    await p.waitForTimeout(300);
    check('confidential', 'nothing sent even if the form is submitted', (await p.evaluate(() => window.__llm.calls.length)) === 0);
    await p.close();
  }
  {
    const p = await open(1200, 'unsaid');
    await p.click('#ask-toggle'); await p.waitForFunction(() => /Nothing is sent until you press Ask/.test(document.querySelector('#ask-status').textContent));
    check('unsaid', 'a one-line caution, and Ask still on', /does not say whether it is confidential/.test(await p.textContent('#ask-gate')) && !(await p.$eval('#ask-go', (x) => x.disabled)));
    await p.close();
  }
  {
    const p = await open(1200, 'ok');
    await p.click('#ask-toggle'); await p.waitForFunction(() => /Nothing is sent until you press Ask/.test(document.querySelector('#ask-status').textContent));
    check('ok', 'no caution when the vault says confidential: false', await p.$eval('#ask-gate', (x) => x.hidden));
    await p.close();
  }
  {
    const p = await open(1200, 'demo');
    await p.click('#ask-toggle'); await p.waitForFunction(() => /Answers by searching|No model is available here/.test(document.querySelector('#ask-status').textContent));
    check('demo', 'outside a vault, says only a browser\'s own model can be used (under "Why no model here?", since S12 the head line says what answers)', /Open this vault in SG\/Vault/.test(await p.textContent('.ask-why')) && !(await p.$eval('.ask-why', (x) => x.hidden)));
    await p.close();
  }
  console.log('errors:', errs); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
