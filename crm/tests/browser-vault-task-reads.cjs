// Browser check of the vault app's "Open tasks" panel, the ChatGPT team's Site__Tool__CRM PR #14 (riskmandate-agent:
// 7936474, ae21c3f, 3e2aa4e), ported from their crm/tests/browser-vault-task-reads.py (and the "nested" case of
// browser-vault-task-refresh.py) to Node, so CI runs it. Synthetic tasks and a mocked window.sg.vfs, no live service.
// An unreadable, invalid, duplicate or oversized task file, or a failed listing, makes the total "unavailable", never
// zero; Refresh tasks reads again and puts focus back on the task that was open, else on the button; a read that is
// interrupted cannot restore an old total or take focus; nested files under a task do not count (crm.workflow's
// anchor, ^(crm|board)/tasks/[^/]+\.json$). 390, 1366 and 320 px.
//   node crm/vault-app/build.mjs && node crm/tests/browser-vault-task-reads.cjs crm/_build/vault-app/index.html
// Ported by cl-2.crm.dev@dinis gen 3, 17 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const path = require('path');
const { waitFor } = require('./lib/go.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const source = 'file://' + path.resolve(process.argv[2] || 'crm/_build/vault-app/index.html');
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

const tasks = {};
for (const [i, title, stage, owner, step] of [[42, 'Offer two pilot dates', 'working', 'Design', 'Select two dates before review.'], [43, 'Check agenda', 'waiting', 'Dev', 'Confirm the review slot.']]) {
  const id = `t-00${i}`;
  tasks[`crm/tasks/${id}.json`] = JSON.stringify({ schema: 'crm.task/1', id, title, stage, owner, next_step: step, updated_at: '2026-12-16T09:05:00Z' });
}
const mock = `window.mode='normal'
window.sg={app:{writable:false},vfs:{
 list:async prefix=>{
   if(mode.startsWith('slow-')){
     if(!prefix)return [{name:'crm',dir:true},{name:'board',dir:true}]
     if(prefix==='crm/'||prefix==='board/')return [{name:'tasks',dir:true}]
     if(prefix==='crm/tasks/')return [{name:'t-0042.json'}]
     if(prefix==='board/tasks/'){
       await window.gate
       if(mode==='slow-error')throw Error('offline')
       return [{name:'t-0043.json'}]
     }
     throw Error('unexpected folder')
   }
   if(mode==='no root')return null
   if(mode==='no entry')return [{name:'manifest.json'},{}]
   if(mode==='no folder'||mode==='empty folder'){
     if(!prefix)return [{name:'crm',dir:true}]
     if(prefix==='crm/')return [{name:'tasks',dir:true}]
     return mode==='no folder'?null:[]
   }
   if(mode==='list error') throw Error('offline')
   if(mode==='empty')return []
   const rows=Object.keys(files).map(path=>({path}))
   if(mode==='duplicate')rows.push({path:'board/tasks/t-0042.json'})
   if(mode==='board')return rows.map(({path})=>({path:path.replace('crm/','board/')}))
   if(mode==='oversize')rows[0].size=6000000
   if(mode==='nested')rows.push({path:'crm/tasks/t-0042/evidence/note.json'},{path:'board/tasks/t-0043/extra.json'})
   return rows
 },
 readText:async path=>{
   if(path.includes('/evidence/')||path.endsWith('extra.json'))return '{"label":"Evidence"}'
   if(['both','slow-both'].includes(mode)||['one','slow-one'].includes(mode)&&path.includes('0042'))throw Error('offline')
   if(mode==='closed')return JSON.stringify({...JSON.parse(files[path]),stage:'done'})
   if(mode==='deleted')return JSON.stringify({...JSON.parse(files[path]),deleted:{by:'Dev',at:'2026-12-16T09:20:00Z'}})
   if(mode==='bad'&&path.includes('0042'))return '{'
   if(mode==='late')await window.gate
   return files[path.replace('board/','crm/')]
 }
}}`;

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1366, 320]) {
    for (const initial of ['normal', 'one', 'both', 'empty', 'nested', 'list error']) {
      const ctx = await b.newContext({ viewport: { width, height: width < 600 ? 844 : 900 } }), p = await ctx.newPage(), at = `${width} ${initial}`, pageErrors = [];
      p.setDefaultTimeout(4000);
      p.on('pageerror', (e) => pageErrors.push(e.message));
      await p.addInitScript(`window.files=${JSON.stringify(tasks)};${mock};mode=${JSON.stringify(initial)}`);
      await p.goto(source);
      const status = p.locator('#task-status'), rows = p.locator('.task-list summary');
      const active = () => p.evaluate(() => document.activeElement.matches('summary') ? document.activeElement.firstChild.textContent.trim() : document.activeElement.innerText.trim());
      const key = async (label) => {
        for (let i = 0; i < 60; i++) { if ((await active()) === label) break; await p.keyboard.press('Tab'); }
        if ((await active()) !== label) throw new Error(`${at}: cannot reach "${label}" by Tab`);
        await p.keyboard.press('Enter');
      };
      const refresh = async (mode) => {
        await p.evaluate((m) => { window.mode = m; }, mode);
        await key('Refresh tasks');
        await p.locator('.task-head button:disabled').waitFor({ state: 'detached' });
        check(await p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= document.querySelector('nav').getBoundingClientRect().bottom && r.bottom <= innerHeight; }), `${at} ${mode}: focus is not on screen`);
      };
      const verify = async (mode) => {
        const n = await rows.count(), t = await status.innerText();
        if (['normal', 'board', 'nested'].includes(mode)) check(n === 2 && t.includes('2 open tasks'), `${at} ${mode}: ${n} rows, "${t}"`);
        else if (['empty', 'empty folder', 'closed', 'deleted'].includes(mode)) check(n === 0 && t.includes('0 open tasks'), `${at} ${mode}: ${n} rows, "${t}"`);
        else check(n === 0 && t.includes('unavailable'), `${at} ${mode}: ${n} rows, "${t}"`);
        check(await p.evaluate(() => {
          const panel = document.querySelector('.task-panel'), grid = document.querySelector('.grid');
          return panel.getBoundingClientRect().bottom <= grid.getBoundingClientRect().top;
        }), `${at} ${mode}: tasks should precede record counts`);
        check(await p.isVisible('.task-index button') === (n > 0), `${at} ${mode}: shortcut only for a nonempty list`);
        check((await status.getAttribute('role')) === 'status', `${at} ${mode}: status has no role`);
        check((await p.locator('.task-head button').getAttribute('aria-describedby')).split(' ').includes('task-status'), `${at} ${mode}: Refresh not described by the status`);
        check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at} ${mode}: sideways scroll`);
      };
      try {
        if (initial === 'list error') {
          const retry = p.getByRole('button', { name: 'Retry vault read' });
          await retry.waitFor();
          check(!await status.count() && !(await p.innerText('main')).includes('offline'), at + ': no count or host detail before recovery');
          check(await p.locator('#ask-toggle').isDisabled(), at + ': Ask available before first read');
          for (const v of (await new AxeBuilder({ page: p }).include('.vault-recovery').withTags(['wcag2a', 'wcag2aa']).analyze()).violations) errors.push(at + ': axe ' + v.id);

          // Disconnect while a listing is pending. The result cannot authorize
          // task drafts or send the reader to an empty Overview.
          await p.evaluate(() => {
            window.host = window.sg;
            window.mode = 'normal';
            window.calls = 0;
            window.gate = new Promise(resolve => { window.resume = resolve; });
            const list = host.vfs.list;
            host.vfs.list = async prefix => { window.calls++; await window.gate; return list(prefix); };
          });
          await p.keyboard.press('Tab');
          check((await active()) === 'Retry vault read', at + ': Retry should be the first Tab stop');
          await p.keyboard.press('Enter');
          await p.keyboard.press('Space');
          check(await retry.getAttribute('aria-disabled') === 'true' && await p.evaluate(() => window.calls === 1), at + ': duplicate retry');
          await p.evaluate(() => { delete window.sg; window.resume(); });
          await p.locator('#main button:not([aria-disabled])').waitFor();
          check((await active()) === 'Retry vault read' && await p.evaluate(() => !taskLoad && !DEMO_MODE), at + ': lost host should leave focus on Retry and drafts paused');
          await p.evaluate(() => { window.sg = window.host; });
          await p.keyboard.press('Enter');
          await status.waitFor();
          check((await active()) === 'Refresh tasks' && await p.locator('#ask-toggle').isEnabled(), at + ': recovery should focus Refresh and enable Ask');
        } else await status.waitFor();
        await verify(initial === 'list error' ? 'normal' : initial);
        for (const v of (await new AxeBuilder({ page: p }).include('.task-panel').withTags(['wcag2a', 'wcag2aa']).analyze()).violations) errors.push(`${at}: axe ${v.id} (${v.nodes.length})`);
        if (initial === 'nested') check(await p.evaluate(() => V.tasks.length) === 2, `${at}: nested files counted as tasks`);
        else if (initial !== 'normal') {
          await refresh('normal'); await verify('normal');
          check((await active()) === 'Refresh tasks', `${at}: focus after refresh is "${await active()}"`);
        } else {
          await key('Refresh tasks');
          await p.locator('.task-head button:enabled').waitFor();
          await p.keyboard.press('Tab');
          check((await active()) === 'Skip to record counts', `${at}: shortcut follows Refresh`);
          const size = p.viewportSize();
          if (width === 320) await p.setViewportSize({ width, height: 360 });
          await p.keyboard.press('Enter');
          check(await p.evaluate(() => {
            const heading = document.querySelector('.record-counts'), box = heading.getBoundingClientRect();
            return document.activeElement === heading && box.top >= document.querySelector('nav').getBoundingClientRect().bottom
              && box.top >= 0 && box.bottom <= innerHeight;
          }), `${at}: heading must receive visible focus`);
          check(await p.evaluate(() => getComputedStyle(document.querySelector('nav')).position === 'sticky'), `${at}: the menu must stay sticky`);
          await p.keyboard.press('Tab');
          check(await p.evaluate(() => document.activeElement === document.querySelector('.stat')), `${at}: first count follows heading`);
          await p.setViewportSize(size);
          // Walk both ways with the wrapped menu pinned. A count can have
          // DOM focus while the menu hides its label and focus ring.
          if (width === 320) await p.setViewportSize({ width, height: 568 });
          const counts = p.locator('.grid .stat');
          const last = await counts.count() - 1;
          for (let step = 1; step <= 2 * last; step++) {
            const forward = step <= last;
            const index = forward ? step : 2 * last - step;
            await p.keyboard.press(forward ? 'Tab' : 'Shift+Tab');
            check(await counts.nth(index).evaluate(el => {
              const box = el.getBoundingClientRect();
              const top = Math.max(0, document.querySelector('nav').getBoundingClientRect().bottom);
              return el === document.activeElement && box.top >= top && box.bottom <= innerHeight;
            }), `${at}: count ${index} obscured on ${forward ? 'Tab' : 'Shift+Tab'}`);
          }
          if (width === 320) await p.setViewportSize(size);
          // A revision can change without changing any field shown in the task.
          const revise = revision => p.evaluate(value => {
            const path = 'crm/tasks/t-0043.json';
            const task = JSON.parse(window.files[path]);
            task.x_evidence = { source: 'synthetic-note', revision: value };
            window.files[path] = JSON.stringify(task);
          }, revision);
          if (width === 320) await p.setViewportSize({ width, height: 568 });
          await revise('r2');
          await refresh('normal');
          await key('Check agenda');
          await revise('r3');
          await refresh('normal');
          const agenda = p.locator('.task-list details[data-path="crm/tasks/t-0043.json"]');
          check(await agenda.locator('summary').evaluate(el => el === document.activeElement &&
            el.innerText.includes('File changed') && !el.parentElement.open),
            `${at}: changed file should be identified on the focused, collapsed task`);
          await p.keyboard.press('Enter');
          await waitFor(p, () => {
            const row = document.querySelector('.task-list details[open]');
            return row?.querySelector('.msg.warn')?.getBoundingClientRect().bottom <= innerHeight &&
              row.querySelector('summary').getBoundingClientRect().top >= document.querySelector('nav').getBoundingClientRect().bottom;
          });
          check((await agenda.innerText()).includes('earlier draft') && !(await agenda.innerHTML()).includes('synthetic-note'),
            `${at}: explain the change without copying custom evidence into the page`);
          await refresh('normal');
          const comparison = p.locator('#task-comparison');
          check(await agenda.locator('summary').evaluate(el => el === document.activeElement &&
            !el.parentElement.open && el.innerText.includes('Same text in this copy') &&
            !el.innerText.includes('File changed') && el.getAttribute('aria-describedby') === 'task-status task-comparison'),
            `${at}: matching text should replace the old warning on the focused task`);
          check(await p.locator('.task-list summary[aria-describedby="task-status"]').count() === 1 &&
            (await comparison.textContent()).includes('reopen the vault'), `${at}: save guidance belongs to the compared task only`);
          await p.keyboard.press('Enter');
          await waitFor(p, () => {
            const row = document.querySelector('.task-list details[open]');
            return row?.querySelector('.msg')?.getBoundingClientRect().bottom <= innerHeight &&
              row.querySelector('summary').getBoundingClientRect().top >= document.querySelector('nav').getBoundingClientRect().bottom;
          });
          check((await agenda.innerText()).includes('compare the source file') && !(await agenda.innerHTML()).includes('synthetic-note'),
            `${at}: explain how to check a save without showing evidence fields`);
          if (width === 320) await p.setViewportSize(size);
          const list = await p.innerText('.task-list');
          check(list.includes('Confirm the review slot') && list.includes('crm/tasks/t-0043.json'), `${at}: the open task does not show its step and source`);
          const notice = p.locator('#task-selection');
          for (const mode of ['one', 'both', 'bad', 'duplicate', 'oversize', 'list error', 'no root', 'no entry', 'no folder']) {
            await refresh(mode); await verify(mode);
            check(await comparison.count() === 0 && await notice.count() === 0 && await p.evaluate(() => !taskLoad), `${at} ${mode}: failed read should pause drafts without a selection verdict`);
            check((await active()) === 'Refresh tasks', `${at} ${mode}: focus is "${await active()}"`);
          }
          await revise('r4');
          await refresh('normal'); await verify('normal');
          check(await comparison.count() === 0 && !await agenda.locator('.msg').count(), `${at}: a failed read cannot supply a baseline`);
          check((await active()) === 'Check agenda', `${at}: focus did not return to the open task ("${await active()}")`);
          check(!(await p.locator('.task-list details[open]').count()), `${at}: a task is open after refresh`);
          await p.keyboard.press('Enter');
          check((await p.innerText('.task-list')).includes('Dev'), `${at}: Enter does not open the task`);
          await refresh('board'); await verify('board');
          check((await active()) === 'Refresh tasks', `${at} board: focus is "${await active()}"`);
          check(await notice.isVisible() && (await notice.innerText()).includes('previous location') &&
            await p.locator('.task-head button').getAttribute('aria-describedby') === 'task-status task-selection',
            `${at}: Refresh must explain the missing selection`);
          check(await rows.evaluateAll(els => els.every(el => el.getAttribute('aria-describedby') === 'task-status')),
            `${at}: unrelated tasks repeat the selection notice`);
          await refresh('board');
          check(await notice.count() === 0 && await p.locator('.task-head button').getAttribute('aria-describedby') === 'task-status',
            `${at}: stale selection notice after another refresh`);
          await key('Check agenda');
          check((await p.innerText('.task-list')).includes('board/tasks/t-0043.json'), `${at}: board layout source not shown`);
          await refresh('empty folder'); await verify('empty folder');
          check(await notice.isVisible() && await p.evaluate(() => !!taskLoad), `${at}: valid empty folder should explain the selection and allow drafts`);
          await refresh('list error');
          check(await notice.count() === 0 && await status.evaluate(el => el.textContent.includes('unavailable')), `${at}: retry error retained a stale notice`);
          for (const mode of ['closed', 'deleted']) { await refresh(mode); await verify(mode); }
          await refresh('normal'); await verify('normal');
          // An interrupted read cannot restore an earlier total or take focus.
          await p.evaluate(() => { window.mode = 'late'; window.gate = new Promise((r) => { window.resume = r; }); });
          await key('Refresh tasks');
          await p.locator('.task-head button:disabled').waitFor();
          await p.locator('nav button[data-view="overview"]').click();
          const retry = p.locator('.task-head button');
          await retry.focus();
          await p.evaluate(() => window.resume());
          await waitFor(p, () => document.readyState === 'complete');
          await p.waitForTimeout(200);
          check(await retry.evaluate((e) => document.activeElement === e), `${at}: the interrupted read took focus`);
          await verify('interrupted');
          await refresh('normal'); await verify('normal');

          // Tab away while the second folder is pending. The reader's new
          // destination must survive both a rebuild and an in-place error.
          if (width === 320) await p.setViewportSize({ width, height: 360 });
          await key('Offer two pilot dates');
          for (const [mode, index] of [['slow-full', 0], ['slow-one', 1], ['slow-both', 0], ['slow-retry', 1], ['slow-error', 0]]) {
            await p.evaluate(m => { window.mode = m; window.gate = new Promise(r => { window.resume = r; }); }, mode);
            await p.locator('.task-head button').press('Enter');
            await p.locator('.task-head button:disabled').waitFor();
            await p.keyboard.press('Tab');
            if (index) await p.keyboard.press('Tab');
            const count = p.locator('.grid .stat').nth(index);
            check(await count.evaluate(el => el === document.activeElement), `${at} ${mode}: Tab missed the count`);
            await p.evaluate(() => window.resume());
            await p.locator('.task-head button:enabled').waitFor();
            await verify(['slow-full', 'slow-retry'].includes(mode) ? 'normal' : mode);
            check(await count.evaluate(el => {
              const box = el.getBoundingClientRect();
              return el === document.activeElement && box.top >= Math.max(0, document.querySelector('nav').getBoundingClientRect().bottom)
                && box.bottom <= innerHeight;
            }), `${at} ${mode}: count lost visible focus`);
          }
        }
      } catch (e) { errors.push(`${at}: ${e.message.split('\n')[0]}`); }
      for (const e of pageErrors) errors.push(`${at}: page error ${e}`);
      await ctx.close();
    }
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-vault-task-reads (unreadable, invalid, duplicate, oversized or unlisted tasks: total unavailable, never zero; Refresh restores focus; axe on the panel; an interrupted read takes nothing; nested files not counted; 390, 1366, 320)');
  process.exit(errors.length ? 1 : 0);
})();
