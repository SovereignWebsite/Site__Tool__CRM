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
 list:async()=>{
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
   if(mode==='both'||mode==='one'&&path.includes('0042'))throw Error('offline')
   if(mode==='closed')return JSON.stringify({...JSON.parse(files[path]),stage:'done'})
   if(mode==='deleted')return JSON.stringify({...JSON.parse(files[path]),deleted:{by:'Dev',at:'2026-12-16T09:20:00Z'}})
   if(mode==='bad'&&path.includes('0042'))return '{'
   if(mode==='dates')return JSON.stringify({...JSON.parse(files[path]),next_step_due:path.includes('0042')?'2024-02-29':'2025-02-29'})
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
      const active = () => p.evaluate(() => document.activeElement.innerText.trim());
      const key = async (label) => {
        for (let i = 0; i < 60; i++) { if ((await active()) === label) break; await p.keyboard.press('Tab'); }
        if ((await active()) !== label) throw new Error(`${at}: cannot reach "${label}" by Tab`);
        await p.keyboard.press('Enter');
      };
      const refresh = async (mode) => {
        await p.evaluate((m) => { window.mode = m; }, mode);
        await key('Refresh tasks');
        await p.locator('.task-panel button:disabled').waitFor({ state: 'detached' });
        check(await p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= document.querySelector('nav').getBoundingClientRect().bottom && r.bottom <= innerHeight; }), `${at} ${mode}: focus is not on screen`);
      };
      const verify = async (mode) => {
        const n = await rows.count(), t = await status.innerText();
        if (['normal', 'board', 'nested'].includes(mode)) check(n === 2 && t.includes('2 open tasks'), `${at} ${mode}: ${n} rows, "${t}"`);
        else if (['empty', 'closed', 'deleted'].includes(mode)) check(n === 0 && t.includes('0 open tasks'), `${at} ${mode}: ${n} rows, "${t}"`);
        else check(n === 0 && t.includes('unavailable'), `${at} ${mode}: ${n} rows, "${t}"`);
        check((await status.getAttribute('role')) === 'status', `${at} ${mode}: status has no role`);
        check((await p.locator('.task-panel button').getAttribute('aria-describedby')) === 'task-status', `${at} ${mode}: Refresh not described by the status`);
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
          await key('Check agenda');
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
          await p.clock.setFixedTime(new Date('2024-02-29T23:59:00Z'));
          await refresh('dates');
          const dated = rows.filter({ hasText: 'Offer two pilot dates' });
          await p.clock.setFixedTime(new Date('2024-03-01T00:01:00Z'));
          check((await status.innerText()).includes('2024-02-29 UTC') && (await dated.innerText()).includes('Due 2024-02-29'),
            `${at}: deadline should describe the last read until refreshed`);
          await refresh('dates');
          check((await status.innerText()).includes('2024-03-01 UTC'), `${at}: refresh did not advance the deadline day`);
          check(await dated.locator('time[datetime="2024-02-29"]').count() === 1 &&
            (await dated.innerText()).includes('Overdue · 2024-02-29'), `${at}: missing overdue date`);
          check((await rows.filter({ hasText: 'Check agenda' }).innerText()).includes('Check due date') &&
            await rows.locator('time').count() === 1, `${at}: impossible date presented as a deadline`);
          await refresh('normal');
          check(await rows.locator('.badge').count() === 0 && !(await status.innerText()).includes('Deadline status'), `${at}: stale date after refresh`);
          for (const mode of ['closed', 'deleted']) { await refresh(mode); await verify(mode); }
          await refresh('normal'); await verify('normal');
          // An interrupted read cannot restore an earlier total or take focus.
          await p.evaluate(() => { window.mode = 'late'; window.gate = new Promise((r) => { window.resume = r; }); });
          await key('Refresh tasks');
          await p.locator('.task-panel button:disabled').waitFor();
          await p.locator('nav button[data-view="overview"]').click();
          const retry = p.locator('.task-panel button');
          await retry.focus();
          await p.evaluate(() => window.resume());
          await waitFor(p, () => document.readyState === 'complete');
          await p.waitForTimeout(200);
          check(await retry.evaluate((e) => document.activeElement === e), `${at}: the interrupted read took focus`);
          await verify('interrupted');
          await refresh('normal'); await verify('normal');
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
