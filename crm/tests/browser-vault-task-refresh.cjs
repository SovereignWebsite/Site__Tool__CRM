// Browser check of Ask in the vault app across a task refresh, the ChatGPT team's Site__Tool__CRM PR #14 (3e2aa4e),
// ported from their crm/tests/browser-vault-task-refresh.py to Node, so CI runs it. Synthetic tasks, a mocked window.sg
// (vfs and llm), no live service. A board item Ask proposed before the tasks were read again becomes "Earlier
// proposal · Nothing was written" and offers no text; while tasks are unreadable or a read is held, Ask
// says so (#ask-task-state) and proposes no board item; after a good read, a new proposal takes the next free ID
// (org-task0002 once org-task0001 is listed) and Confirm gives its text to copy. Escape closes the drawer and returns
// focus to the Ask button. Nested files under a task do not count. 390, 1366 and 320 px.
//   node crm/vault-app/build.mjs && node crm/tests/browser-vault-task-refresh.cjs crm/_build/vault-app/index.html
// Ported by cl-2.crm.llm-dev@dinis gen 13, 17 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const path = require('path');
const source = 'file://' + path.resolve(process.argv[2] || 'crm/_build/vault-app/index.html');
const failures = [];

const mock = `
window.mode = 'normal'
window.askAgain = true
window.sg = {
  app: {writable:false},
  vfs: {
    list: async () => {
      if (mode==='listing') throw Error('offline')
      const paths=['manifest.json','crm/tasks/t-0042.json','crm/tasks/t-0043.json']
      if (mode==='changed') paths.push('crm/tasks/org-task0001.json')
      if (mode==='nested') paths.push('crm/tasks/t-0042/evidence/note.json','board/tasks/t-0043/extra.json')
      return paths.map(path=>({path}))
    },
    readText: async path => {
      if (mode==='held') await window.gate
      if (path==='manifest.json') return JSON.stringify({schema:'crm.vault/1',name:'Orchard',synthetic:true,owner:'Design',confidential:false})
      if (path.includes('/evidence/') || path.endsWith('extra.json')) return '{"label":"Evidence"}'
      const first=path.includes('0042')
      if (mode==='both' || (mode==='one' && first)) throw Error('offline')
      if (mode==='bad' && first) return '{'
      return JSON.stringify({schema:'crm.task/1',id:path.split('/').pop().slice(0,-5),
        title:first?'Offer two pilot dates':'Check agenda',stage:'working',
        owner:mode==='noOwner' && first?'':'Dev',updated_at:'2026-12-16T09:05:00Z'})
    }
  },
  llm: {
    models:async()=>[], available:async()=>({ok:true}),
    chat:async ({messages})=>{
      if (window.pause) await window.pause
      const content=askAgain ? {tool:'draft_board_item',args:{title:'Synthetic review',owner:'Dev'},why:'Test'} : {answer:'Finished'}
      askAgain=!askAgain
      return {content:JSON.stringify(content)}
    }
  }
}
`;

(async () => {
  const b = await chromium.launch();
  console.log('Chromium', b.version());
  for (const width of [390, 1366, 320]) {
    for (const kase of ['one', 'both', 'listing', 'bad', 'noOwner', 'held', 'delayed', 'changed', 'nested', 'recover', 'interrupted']) {
      const p = await b.newPage({ viewport: { width, height: 844 } });
      p.setDefaultTimeout(3000);
      await p.route('**/*', (route) => (route.request().url().startsWith('file:') ? route.continue() : route.abort()));
      const errors = [];
      p.on('pageerror', (e) => errors.push(String(e)));
      const tag = `${width} ${kase}`;
      const check = (ok, what) => { console.log(tag, what, ok ? 'ok' : 'FAIL'); if (!ok) failures.push(`${tag}: ${what}`); };
      const press = async (selector, key = 'Enter') => { await p.locator(selector).last().focus(); await p.keyboard.press(key); };
      const toggle = async () => press((await p.isHidden('#ask')) ? '#ask-toggle' : '.ask-head button');
      const finished = () => p.locator('.ask-agent-turn .ask-text').last().filter({ hasText: 'Finished' }).waitFor({ state: 'attached' });
      const ask = async (delay = false) => {
        if (await p.isHidden('#ask')) await toggle();
        if (!(await p.isChecked('#ask-agent'))) await press('#ask-agent', 'Space');
        await p.locator('#ask-q').fill('Draft a task for review');
        await press('#ask-go');
        if (!delay) await finished();
      };
      const refresh = async (mode) => {
        if (await p.isVisible('#ask')) await toggle();
        await p.evaluate((m) => { window.mode = m; }, mode);
        await press('.task-head button');
        if (mode !== 'held') await p.locator('.task-head button:enabled').waitFor();
      };
      const cards = p.locator('.ask-proposal'), copies = p.locator('.ask-copy'), status = p.locator('#task-status');
      const confirm = async () => {
        await press('.ask-confirm');
        check((await copies.last().innerText()).includes('org-task0002.json'), 'the fresh draft gives org-task0002 to copy');
        check(await p.evaluate(() => document.activeElement.textContent.includes('Nothing was saved') && document.activeElement.textContent.includes('fresh copy') &&
          document.activeElement.matches('.ask-proposal p')), 'focus moves to the unsaved result');
        await p.keyboard.press('Tab');
        check(await copies.last().evaluate(el => el === document.activeElement && el.getAttribute('aria-label') === 'Task path and draft JSON'),
          'Tab reaches the labelled draft');
        await p.keyboard.press('Escape');
        check(await p.evaluate(() => document.querySelector('#ask').hidden && document.activeElement.id === 'ask-toggle'),
          'Escape returns from the draft to Ask');
      };
      try {
        await p.addInitScript(mock + (kase === 'recover' ? "mode='one'" : ''));
        await p.goto(source);
        await p.waitForSelector('#task-status');
        if (kase === 'delayed') await p.evaluate(() => { window.pause = new Promise((r) => { window.release = r; }); });
        if (kase === 'recover') {
          await press('nav button[data-view=files]');
          await toggle();
          await p.fill('#ask-q', 'Keep this question');
          await p.keyboard.press('Shift+Tab');
          check(await p.evaluate(() => document.activeElement.id === 'ask-task-link'), 'the pause notice offers a way to task status');
          await p.keyboard.press('Enter');
          check(await p.evaluate(() => {
            const button = document.querySelector('.task-head button');
            if (!button || document.activeElement !== button || !document.querySelector('#ask').hidden) return false;
            const box = button.getBoundingClientRect();
            return box.top >= document.querySelector('nav').getBoundingClientRect().bottom && box.bottom <= innerHeight;
          }), 'the shortcut closes Ask and focuses Refresh tasks below the menu');
          await toggle();
          check(await p.inputValue('#ask-q') === 'Keep this question', 'the unsent question survives the trip');
        }
        await ask(kase === 'delayed');
        if (kase === 'held' || kase === 'interrupted') await p.evaluate(() => { window.gate = new Promise((r) => { window.resume = r; }); });
        await refresh(kase === 'interrupted' ? 'held' : (kase === 'delayed' || kase === 'recover') ? 'changed' : kase);
        if (kase === 'delayed') {
          await p.evaluate(() => window.release());
          await toggle();
          await finished();
          check((await cards.count()) === 0, 'a draft whose answer arrives after the refresh is not shown as a proposal');
        } else if (kase === 'recover' || kase === 'changed') {
          await ask();
          const ok = (await cards.count()) > 0 && (await cards.last().innerText()).includes('org-task0002.json');
          check(ok, 'after a good read, the new proposal takes the next free ID');
          if (ok) {
            await confirm();
            await refresh('one');
            check((await copies.count()) === 0, 'the copy text goes when the tasks are read again');
          }
        } else if (kase === 'nested') {
          check((await status.innerText()).includes('2 open tasks') && (await p.evaluate(() => V.tasks.length)) === 2, 'nested files under a task do not count');
        } else {
          if (kase === 'interrupted') {
            await press('nav button[data-view=overview]');
            await p.evaluate(() => window.resume());
          }
          await toggle();
          if (await p.locator('.ask-confirm:enabled').count()) await press('.ask-confirm:enabled');
          await ask();
          const ok = (await copies.count()) === 0 && (await cards.count()) === 1 && (await p.locator('.ask-confirm:enabled').count()) === 0;
          check(ok && (kase === 'held' || (await status.innerText()).includes('unavailable')), 'the earlier proposal is inert and no new board item is proposed');
          check((await cards.first().innerText()).includes('Earlier'), 'the earlier proposal says so');
          check(await p.isVisible('#ask-task-state'), 'Ask says the task data is not available');
          check((await p.evaluate(() => document.activeElement.closest('#ask') !== null)), 'focus stays inside Ask when an earlier proposal expires');
          await p.keyboard.press('Escape');
          check((await p.evaluate(() => document.activeElement.id)) === 'ask-toggle', 'Escape closes Ask and focus returns to its button');
          await p.keyboard.press('Enter');
          check((await p.evaluate(() => document.activeElement.id)) === 'ask-q', 'Enter on the button opens Ask at the question');
          check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#ask').scrollWidth <= document.querySelector('#ask').clientWidth), 'no sideways scroll');
          if (kase === 'held') {
            await p.keyboard.press('Shift+Tab');
            await p.evaluate(() => window.resume());
            await p.locator('.task-head button:enabled').waitFor();
            check(await p.evaluate(() => document.activeElement.id === 'ask-q' && document.querySelector('#ask-task-state').hidden),
              'focus returns to the question when the shortcut disappears');
          }
          await refresh('changed');
          await ask();
          check(!(await p.isVisible('#ask-task-state')), 'the notice goes after a good read');
          await confirm();
          if (kase === 'listing') {
            await ask();
            const previous = await copies.last().innerText();
            await press('.ask-confirm', 'Tab');
            await p.keyboard.press('Enter');
            check(await p.evaluate(() => document.activeElement.matches('.ask-proposal p') &&
              document.activeElement.textContent.includes('Nothing was saved')), 'Not now keeps focus inside Ask');
            check((await copies.count()) === 1 && (await copies.last().innerText()) === previous,
              'Not now leaves the earlier copy alone');
            await p.keyboard.press('Escape');
            check(await p.evaluate(() => document.querySelector('#ask').hidden && document.activeElement.id === 'ask-toggle'),
              'Escape returns from dismissal to Ask');
          }
        }
      } catch (e) { failures.push(`${tag}: ${e.message.split('\n')[0]}`); console.log(tag, 'FAIL', e.message.split('\n')[0]); }
      check(errors.length === 0, `no page errors ${errors.join('; ')}`);
      await p.close();
    }
  }
  await b.close();
  console.log('errors:', JSON.stringify(failures));
  process.exit(failures.length ? 1 : 0);
})();
