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
   if(mode==='dates')return JSON.stringify({...JSON.parse(files[path]),next_step_due:path.includes('0042')?'2024-02-29':'2025-02-29'})
   if(mode==='closed')return JSON.stringify({...JSON.parse(files[path]),stage:'done'})
   if(mode==='deleted')return JSON.stringify({...JSON.parse(files[path]),deleted:{by:'Dev',at:'2026-12-16T09:20:00Z'}})
   if(mode==='bad'&&path.includes('0042'))return '{'
   if(mode==='long'&&path.includes('0042'))return JSON.stringify({...JSON.parse(files[path]),next_step:'Review the attached note. '.repeat(260)})
   if(mode==='late')await window.gate
   return files[path.replace('board/','crm/')]
 }
}}`;

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1366, 320]) {
    for (const initial of ['normal', 'one', 'both', 'empty', 'nested']) {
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
        else if (['empty', 'closed', 'deleted'].includes(mode)) check(n === 0 && t.includes('0 open tasks'), `${at} ${mode}: ${n} rows, "${t}"`);
        else check(n === 0 && t.includes('unavailable'), `${at} ${mode}: ${n} rows, "${t}"`);
        check(await p.evaluate(() => {
          const panel = document.querySelector('.task-panel'), grid = document.querySelector('.grid');
          return panel.getBoundingClientRect().bottom <= grid.getBoundingClientRect().top;
        }), `${at} ${mode}: tasks should precede record counts`);
        check(await p.isVisible('.task-index button') === (n > 0), `${at} ${mode}: shortcut only for a nonempty list`);
        check((await status.getAttribute('role')) === 'status', `${at} ${mode}: status has no role`);
        check((await p.locator('.task-head button').getAttribute('aria-describedby')) === 'task-status', `${at} ${mode}: Refresh not described by the status`);
        check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at} ${mode}: sideways scroll`);
      };
      try {
        await status.waitFor();
        await verify(initial);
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
          // Walk back from the first count through both collapsed tasks and the shortcut.
          // Leave room for other controls between the summaries and Refresh.
          const settle = () => p.evaluate(() => new Promise(done => {
            // Allow the menu observer and the following focus check to run.
            requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));
          }));
          const stops = [];
          for (let i = 0; i < 10; i++) {
            await p.keyboard.press('Shift+Tab');
            const stop = await p.evaluate(() => {
              const el = document.activeElement, box = el.getBoundingClientRect();
              return { label: el.matches('summary') ? 'task' : el.innerText.trim(),
                gap: box.top - document.querySelector('nav').getBoundingClientRect().bottom,
                bottom: box.bottom };
            });
            check(stop.gap >= 5 && stop.bottom <= p.viewportSize().height,
              `${at}: ${stop.label} obscured on Shift+Tab (gap ${stop.gap}px)`);
            if (['task', 'Skip to record counts', 'Refresh tasks'].includes(stop.label)) stops.push(stop.label);
            if (stop.label === 'task' && stops.length === 1) {
              const original = p.viewportSize();
              const task = await p.evaluateHandle(() => document.activeElement);
              const visible = async label => {
                await settle();
                check(await task.evaluate(el => {
                  const box = el.getBoundingClientRect();
                  return el === document.activeElement && box.top >= document.querySelector('nav').getBoundingClientRect().bottom + 5
                    && box.bottom <= innerHeight - 5;
                }), at + ': focused task obscured after ' + label);
              };
              for (const viewport of [{ width: width === 320 ? 390 : 320, height: 360 }, original]) {
                await p.setViewportSize(viewport);
                await visible('resize to ' + viewport.width);
              }
              // Menu padding can change without resizing its content or the window.
              const menu = p.locator('nav');
              await menu.evaluate(el => el.style.paddingBottom = '64px');
              await visible('menu growth');
              await menu.evaluate(el => el.style.removeProperty('padding-bottom'));
              await visible('menu reset');
              await task.dispose();
            }
            if (stop.label === 'Refresh tasks') break;
          }
          check(stops.join('|') === 'task|task|Skip to record counts|Refresh tasks', at + ': reverse task order');
          // Opening the second task collapses the first above it. Check after
          // toggle, when the focused title may have moved behind the menu.
          await p.evaluate(() => scrollTo(0, 0));
          await key('Offer two pilot dates');
          const checkOpenTask = async action => {
            await settle();
            check(await rows.first().evaluate(el => {
              const title = el.getBoundingClientRect();
              const fields = el.parentElement.querySelector('dl').getBoundingClientRect();
              return el === document.activeElement && el.parentElement.open
                && title.top >= document.querySelector('nav').getBoundingClientRect().bottom + 5
                && fields.bottom <= innerHeight - 5;
            }), at + ': task title or source off screen after ' + action);
          };
          await checkOpenTask('opening');
          if (width > 320) {
            // The title keeps focus as the fields wrap below it.
            await p.setViewportSize({ width: 320, height: 568 });
            await checkOpenTask('narrowing');
            await p.setViewportSize(size);
            await checkOpenTask('restoring the viewport');
          }
          await key('Check agenda');
          await settle();
          check(await rows.nth(1).evaluate(el => {
            const box = el.getBoundingClientRect();
            return el === document.activeElement && el.parentElement.open
              && document.querySelectorAll('.task-list details[open]').length === 1
              && box.top >= document.querySelector('nav').getBoundingClientRect().bottom + 5
              && box.bottom <= innerHeight - 5;
          }), at + ': switching tasks hid the focused title');
          if (width === 320) await p.setViewportSize(size);
          const list = await p.innerText('.task-list');
          check(list.includes('Confirm the review slot') && list.includes('crm/tasks/t-0043.json'), `${at}: the open task does not show its step and source`);
          for (const mode of ['one', 'both', 'bad', 'duplicate', 'oversize', 'list error']) {
            await refresh(mode); await verify(mode);
            check((await active()) === 'Refresh tasks', `${at} ${mode}: focus is "${await active()}"`);
          }
          await refresh('normal'); await verify('normal');
          check((await active()) === 'Check agenda', `${at}: focus did not return to the open task ("${await active()}")`);
          check(!(await p.locator('.task-list details[open]').count()), `${at}: a task is open after refresh`);
          await p.keyboard.press('Enter');
          check((await p.innerText('.task-list')).includes('Dev'), `${at}: Enter does not open the task`);
          await refresh('board'); await verify('board');
          check((await active()) === 'Refresh tasks', `${at} board: focus is "${await active()}"`);
          await key('Check agenda');
          check((await p.innerText('.task-list')).includes('board/tasks/t-0043.json'), `${at}: board layout source not shown`);
          await refresh('dates');
          const dated = rows.filter({ hasText: 'Offer two pilot dates' });
          check(await dated.locator('time[datetime="2024-02-29"]').count() === 1 &&
            (await dated.innerText()).includes('Overdue · 2024-02-29'), `${at}: missing overdue date`);
          check((await rows.filter({ hasText: 'Check agenda' }).innerText()).includes('Check due date') &&
            await rows.locator('time').count() === 1, `${at}: impossible date presented as a deadline`);
          await refresh('normal');
          check(await rows.locator('.badge').count() === 0, `${at}: stale date after refresh`);
          for (const mode of ['closed', 'deleted']) { await refresh(mode); await verify(mode); }
          await refresh('normal'); await verify('normal');
          // Reading the source at the end of a long task leaves focus on its
          // summary. Closing it from the keyboard should bring that title back.
          await refresh('long');
          for (const closeKey of ['Enter', 'Space']) {
            await key('Offer two pilot dates');
            await settle();
            await rows.first().evaluate(el => el.parentElement.querySelector('dd:last-child').scrollIntoView({ block: 'end' }));
            await settle();
            check(await rows.first().evaluate(el => el === document.activeElement && el.parentElement.open
              && el.getBoundingClientRect().bottom < document.querySelector('nav').getBoundingClientRect().bottom),
              at + ': long task did not scroll past its title');
            await p.keyboard.press(closeKey);
            await settle();
            check(await rows.first().evaluate(el => {
              const box = el.getBoundingClientRect();
              return el === document.activeElement && !el.parentElement.open
                && box.top >= document.querySelector('nav').getBoundingClientRect().bottom + 5
                && box.bottom <= innerHeight - 5;
            }), at + ': focused task hidden after closing with ' + closeKey);
          }
          await refresh('normal');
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

          // A pointer click leaves focus on the summary while the reader scrolls elsewhere.
          await rows.first().click();
          await p.evaluate(() => scrollTo(0, 480));
          await settle();
          const reading = await p.evaluate(() => scrollY);
          await p.setViewportSize({ width, height: size.height - 55 });
          await settle();
          check(reading > 0 && await p.evaluate(() => scrollY) === reading, at + ': resize returned to a clicked task');
          await p.setViewportSize(size);
          await rows.first().click();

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
