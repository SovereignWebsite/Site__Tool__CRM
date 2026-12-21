// Run with dev's pinned Playwright and a built vault viewer. Synthetic, no network.
// node crm/tests/browser-vault-task-snapshot.cjs path/to/crm-ui/index.html
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const source = pathToFileURL(process.argv[2]).href;

function fixture() {
  window.mode = 'plain';
  window.calls = [];
  window.reads = 0;
  const folder = { name: 'tasks', path: 'crm/tasks/', type: 'folder', size: 0 };
  const file = { name: 't-0042.json', path: 'crm/tasks/t-0042.json', type: 'file', size: 240 };
  const manifest = { name: 'manifest.json', path: 'manifest.json', type: 'file', size: 120 };
  let drafting = true;
  window.sg = {
    app: { writable: false },
    vfs: {
      async list(prefix) {
        calls.push(prefix);
        if (prefix === folder.path && window.gate) {
          window.waiting = true;
          await window.gate;
        }
        const items = [{ ...manifest }, folder, { ...file }];
        if (mode === 'base' || mode === 'changed') items[2].blob_id = 'fixture-only-' + mode;
        if (!prefix) return items;
        if (prefix !== folder.path) throw Error('Unexpected folder');
        if (mode === 'wrong') return [{ ...folder, path: 'board/tasks/' }, items[2]];
        if (mode === 'file') return [{ ...file, path: 'crm/tasks' }, items[2]];
        return items.slice(1);
      },
      async readText(path) {
        window.reads++;
        if (path === manifest.path) return JSON.stringify({ schema: 'crm.vault/1', name: 'Orchard',
          owner: 'Design', synthetic: true, confidential: false });
        if (path !== file.path) throw Error('Unexpected file');
        return JSON.stringify({ schema: 'crm.task/1', id: 't-0042', title: 'Choose a date', owner: 'Dev',
          stage: 'waiting', waiting_on: 'Design', next_step: 'Review the dates', refs: ['vault:evidence/dates.md'],
          updated_at: '2026-12-20T09:00:00Z' });
      }
    },
    llm: {
      models: async () => [], available: async () => ({ ok: true }),
      chat: async () => {
        const content = drafting ? { tool: 'draft_board_item', args: { title: window.secondDraft ? 'Review the venue' : 'Review dates', owner: 'Dev' }, why: 'Review' }
          : { answer: 'Finished' };
        drafting = !drafting;
        return { content: JSON.stringify(content) };
      }
    }
  };
}

async function review(p, mode) {
  const key = (selector, k = 'Enter') => p.locator(selector).last().press(k);
  const set = value => p.evaluate(m => { window.mode = m; }, value);
  const refresh = async () => {
    await key('.task-head button');
    await p.locator('.task-head button:enabled').waitFor();
  };
  const ask = async () => {
    await key('#ask-toggle');
    if (!await p.isChecked('#ask-agent')) await key('#ask-agent', 'Space');
    await p.fill('#ask-q', 'Draft a task');
    await key('#ask-go');
    await p.locator('.ask-confirm:enabled').last().waitFor();
  };
  await p.addInitScript(fixture);
  await p.goto(source);
  const status = p.locator('#task-status');
  assert.match(await status.innerText(), /1 open task.*open copy/s);
  assert.deepEqual(await p.evaluate(() => calls), ['', 'crm/tasks/']);
  if (mode.startsWith('pair')) {
    await set('wrong');
    await refresh();
    assert.match(await status.innerText(), /unavailable/);
    await set('base');
    await refresh();
    await ask();
    await p.evaluate(() => { window.secondDraft = true; });
    await p.fill('#ask-q', 'Draft another task');
    await key('#ask-go');
    const cards = p.locator('.ask-proposal');
    await cards.nth(1).locator('.ask-confirm:enabled').waitFor();
    const reverse = mode === 'pair-reverse' || mode === 'pair-away';
    const dismissed = cards.nth(reverse ? 1 : 0);
    const checked = cards.nth(reverse ? 0 : 1);
    await p.evaluate(change => {
      if (change) window.mode = 'changed';
      window.waiting = false;
      window.gate = new Promise(resolve => { window.release = resolve; });
    }, mode === 'pair-changed');
    await checked.locator('.ask-confirm').press('Enter');
    await p.waitForFunction(() => window.waiting);
    const before = await p.evaluate(() => [calls.length, window.reads]);
    await dismissed.locator('.ask-confirm + button').press('Enter');
    const note = dismissed.locator('.ask-result');
    const decision = await note.innerText();
    assert.match(decision, reverse ? /Draft 2 dismissed.*Review the venue.*Nothing was saved/s
      : /Draft 1 dismissed.*Review dates.*Nothing was saved/s);
    assert.deepEqual(await p.evaluate(() => [calls.length, window.reads]), before);
    const visible = () => note.evaluate(el => {
      const r = el.getBoundingClientRect(), drawer = document.querySelector('#ask').getBoundingClientRect();
      return r.top >= drawer.top && r.bottom <= drawer.bottom;
    });
    // Reproduce reading the dismissal near the bottom, or scrolling back
    // to the question before the earlier draft finishes checking.
    if (reverse) await note.evaluate(el => el.scrollIntoView({ block: 'end' }));
    if (mode === 'pair-away') await p.locator('#ask').evaluate(el => { el.scrollTop = 0; });
    assert.equal(await visible(), mode !== 'pair-away');
    await p.evaluate(() => { window.release(); window.gate = null; });
    if (mode !== 'pair-changed') {
      assert.match(await checked.locator('.ask-copy').innerText(), reverse ? /org-task0001\.json.*Review dates/s : /org-task0002\.json.*Review the venue/s);
    } else {
      await checked.locator('.ask-earlier').waitFor();
      assert.match(await status.innerText(), /unavailable/);
      assert.equal(await p.locator('.ask-copy').count(), 0);
    }
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
    assert.equal(await visible(), mode !== 'pair-away', 'Late copy changed visibility of the focused decision');
    if (mode === 'pair-away') assert.equal(await p.locator('#ask').evaluate(el => el.scrollTop), 0);
    assert.ok(await note.evaluate(el => el === document.activeElement));
    await p.keyboard.press('Escape');
    assert.ok(await p.evaluate(() => document.querySelector('#ask').hidden &&
      document.activeElement === document.querySelector('#ask-toggle')));
    await set('plain');
    await refresh();
    await key('#ask-toggle');
    assert.equal(await note.innerText(), decision);
    assert.equal(await dismissed.locator('button, summary, .ask-copy, .ask-earlier').count(), 0);
    assert.equal(await checked.locator('.ask-earlier').count(), 1);
    assert.equal(await p.locator('.ask-copy').count(), 0);
    return;
  }
  if (mode === 'dismiss' || mode === 'escape') {
    // A successful retry must not strand focus when the action disables itself.
    await set('wrong');
    await refresh();
    assert.match(await status.innerText(), /unavailable/);
    await set('plain');
    await refresh();
    assert.match(await status.innerText(), /1 open task/);
    await ask();
    const before = await p.evaluate(() => calls.length);
    await key(mode === 'dismiss' ? '.ask-confirm + button' : '.ask-confirm');
    if (mode === 'escape') await p.locator('.ask-copy').waitFor();
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
    assert.equal(await p.locator('.ask-copy').count(), mode === 'dismiss' ? 0 : 1);
    assert.ok(await p.evaluate(() => document.activeElement.matches('.ask-proposal .ask-result')));
    await p.keyboard.press('Escape');
    assert.ok(await p.evaluate(() => document.querySelector('#ask').hidden &&
      document.activeElement === document.querySelector('#ask-toggle')));
    if (mode === 'dismiss') {
      assert.equal(await p.evaluate(() => calls.length), before);
      await refresh();
      await key('#ask-toggle');
      const card = p.locator('.ask-proposal').first();
      assert.match(await card.innerText(), /Draft 1 dismissed.*Review dates.*Nothing was saved/s);
      assert.equal(await card.locator('button, summary, .ask-copy, .ask-draft-path').count(), 0);
      assert.equal(await p.locator('.ask-earlier:visible').count(), 0);
    }
    return;
  }
  if (mode === 'wrong' || mode === 'file') {
    await set(mode);
    await refresh();
    assert.match(await status.innerText(), /unavailable/);
    await set('plain');
    await refresh();
    assert.match(await status.innerText(), /1 open task/);
    return;
  }
  if (mode !== 'plain') {
    await set('base');
    await refresh();
  }
  await ask();
  await set(mode);
  await key('.ask-confirm');
  if (mode !== 'plain') {
    const notice = p.locator('.ask-proposal .ask-earlier').first();
    await notice.waitFor();
    assert.match(await notice.innerText(), /Nothing was saved/);
    assert.equal(await p.locator('.ask-copy').count(), 0);
    assert.ok(await notice.evaluate(e => document.activeElement === e));
    await p.keyboard.press('Tab');
    assert.ok(await p.evaluate(() => document.activeElement.matches('.ask-review-tasks')));
    await p.keyboard.press('Enter');
    assert.ok(await p.evaluate(() => document.activeElement.matches('.task-head button')));
    assert.match(await status.innerText(), mode === 'changed' ? /changed version/ : /previously listed version/);
    await refresh();
    await ask();
    await key('.ask-confirm');
  }
  assert.match(await p.locator('.ask-copy').innerText(), /org-task0001.json/);
  assert.doesNotMatch(await p.innerText('body'), /fixture-only-/);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1366, 320]) {
      for (const mode of ['plain', 'changed', 'lost', 'wrong', 'file', 'dismiss', 'escape', 'pair', 'pair-changed', 'pair-reverse', 'pair-away']) {
        const p = await browser.newPage({ viewport: { width, height: 844 } });
        p.setDefaultTimeout(6000);
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
        await review(p, mode);
        assert.deepEqual(errors, []);
        await p.close();
        console.log(width, mode, 'PASS');
      }
    }
  } finally { await browser.close(); }
})();
