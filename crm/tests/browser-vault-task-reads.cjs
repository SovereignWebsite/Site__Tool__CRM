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
   if(mode==='closed'||mode==='parked')return JSON.stringify({...JSON.parse(files[path]),stage:mode==='closed'?'done':'parked'})
   if(mode==='deleted')return JSON.stringify({...JSON.parse(files[path]),deleted:{by:'Dev',at:'2026-12-16T09:20:00Z'}})
   if(mode==='bad'&&path.includes('0042'))return '{'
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
          if (width === 320) await p.setViewportSize(size);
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

          // A copied Ask draft is a path plus text. Never infer that it was saved.
          if (width === 320) await p.setViewportSize({ width, height: 568 });
          await key('Check agenda');
          const file = 'crm/tasks/t-0043.json';
          const editor = p.locator('.task-list details[open] .draft-check');
          const toggle = editor.getByRole('button', { name: 'Compare a draft · t-0043' });
          const field = editor.locator('textarea'), result = editor.getByRole('status');
          await toggle.waitFor();
          await p.keyboard.press('Tab');
          const focused = el => el === document.activeElement;
          check(await toggle.evaluate(focused), at + ': Tab should reach comparison');
          // Use the current fixture, including any evidence revisions from earlier refreshes.
          const draft = file + '\n' + await p.evaluate(path => window.files[path], file);
          // A software keyboard can shrink the viewport after focus has already moved.
          const resizeEditor = async (button, input) => {
            const original = p.viewportSize();
            await button.press('Enter');
            await input.fill(draft);
            await input.evaluate(el => el.setSelectionRange(12, 19));
            const short = { width, height: width === 320 ? 336 : width === 390 ? 400 : 460 };
            const landscape = { width: 800, height: 320 };
            for (const viewport of [short, landscape, original]) {
              await p.setViewportSize(viewport);
              // Wait for the sticky menu to rewrap and the next paint to reposition focus.
              await p.evaluate(() => new Promise(done => {
                requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));
              }));
              check(await input.evaluate(el => {
                const actions = el.closest('.draft-check').querySelector('.draft-actions');
                return document.activeElement === el && el.selectionStart === 12 && el.selectionEnd === 19 &&
                  el.getBoundingClientRect().top >= document.querySelector('nav').getBoundingClientRect().bottom &&
                  actions.getBoundingClientRect().bottom <= innerHeight;
              }) && await input.inputValue() === draft, at + ': keep draft selection and actions visible at ' + viewport.height);
            }
            // Keep the layout viewport unchanged while a keyboard covers part of it.
            const fits = await input.evaluate(async el => {
              const actions = el.closest('.draft-check').querySelector('.draft-actions');
              const menu = document.querySelector('nav');
              const height = el.getBoundingClientRect().height;
              const resize = async () => {
                visualViewport.dispatchEvent(new Event('resize'));
                await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));
              };
              try {
                const offset = 36;
                const bottom = menu.getBoundingClientRect().height + 144;
                Object.defineProperties(visualViewport, {
                  height: { configurable: true, value: bottom - offset },
                  offsetTop: { configurable: true, value: offset }
                });
                el.style.marginBottom = '22px';
                await resize();
                const r = el.getBoundingClientRect();
                const visible = r.top >= menu.getBoundingClientRect().bottom && r.height >= 64 &&
                  actions.getBoundingClientRect().bottom <= bottom && el.selectionStart === 12 && el.selectionEnd === 19;
                const refresh = document.querySelector('.task-head button');
                refresh.focus({ preventScroll: true });
                delete visualViewport.height;
                delete visualViewport.offsetTop;
                await resize();
                return visible && document.activeElement === refresh && el.getBoundingClientRect().height === height;
              } finally {
                delete visualViewport.height;
                delete visualViewport.offsetTop;
                el.style.removeProperty('margin-bottom');
                el.focus();
              }
            });
            check(fits && await input.inputValue() === draft, at + ': fit actions and restore draft after keyboard dismissal');
            await p.keyboard.press('Escape');
            check(await button.evaluate(focused) && !await input.inputValue(), at + ': Escape after resize');
          };
          await resizeEditor(toggle, field);
          for (const [text, expected] of [
            [draft + '\r\n', 'matches this copy'],
            [draft.replace('Dev', 'Design'), 'Text differs'],
            [draft.replace('crm/', 'board/'), 'Different path'],
            [file, 'Include the path']
          ]) {
            await p.keyboard.press('Enter');
            check(await field.evaluate(focused) && !await field.inputValue(), at + ': focus empty draft field');
            await field.fill(text);
            await p.keyboard.press('Tab');
            await p.keyboard.press('Enter');
            check((await result.innerText()).includes(expected) && !await field.inputValue(), at + ': ' + expected);
            check(await toggle.evaluate(el => el === document.activeElement &&
              el.getBoundingClientRect().top >= document.querySelector('nav').getBoundingClientRect().bottom &&
              document.getElementById(el.getAttribute('aria-describedby')).getBoundingClientRect().bottom <= innerHeight),
              at + ': comparison result or focus obscured');
          }
          await p.keyboard.press('Enter');
          await field.fill('synthetic-unsubmitted');
          await p.keyboard.press('Shift+Tab');
          await p.keyboard.press('Escape');
          check(await toggle.evaluate(focused) && await field.isHidden() && !await field.inputValue() &&
            !await result.textContent() && await p.evaluate(() => !JSON.stringify(window.__crmView).includes('synthetic-unsubmitted')),
            at + ': Escape from the expanded toggle must clear the draft and result');
          await p.keyboard.press('Enter');
          await field.fill(draft);
          await editor.getByRole('button', { name: 'Cancel' }).press('Enter');
          check(await toggle.evaluate(focused) && !await field.inputValue(), at + ': cancel retains focus only');
          if (width === 320) await p.setViewportSize(size);

          // The path check stays near Refresh even when the task left the open list.
          const byPath = p.locator('.task-list > .draft-check');
          const pathToggle = byPath.getByRole('button', { name: 'Check a draft by path' });
          const paste = byPath.locator('textarea');
          const compare = async (text, expected) => {
            await pathToggle.press('Enter');
            await paste.fill(text);
            await p.keyboard.press('Tab');
            await p.keyboard.press('Enter');
            check(await pathToggle.evaluate((el, wanted) => el === document.activeElement &&
              document.getElementById(el.getAttribute('aria-describedby')).innerText.includes(wanted), expected)
              && !await paste.inputValue(), at + ': ' + expected);
          };
          await refresh('normal');
          await p.locator('.task-head button').focus();
          await p.keyboard.press('Tab');
          await p.keyboard.press('Tab');
          check(await pathToggle.evaluate(focused), at + ': path comparison should precede the task rows');
          await resizeEditor(pathToggle, paste);
          const record = JSON.parse(draft.slice(draft.indexOf('\n') + 1));
          for (const stage of ['done', 'parked']) {
            await refresh(stage === 'done' ? 'closed' : stage);
            check(await rows.count() === 0, at + ': inactive task in open list');
            const text = file + '\n' + JSON.stringify({ ...record, stage });
            const label = stage === 'done' ? 'Done' : 'Parked';
            await compare(text, 't-0043 · ' + label + '. Draft text matches this copy');
            await compare(text.replace('Dev', 'Design'), label + '. Text differs');
            await compare(text.replace('crm/', 'board/'), 'No current task');
          }
          await compare('manifest.json\n{}', 'Use the task path');
          await pathToggle.press('Enter');
          await paste.fill('synthetic-unsubmitted');
          const retained = await paste.elementHandle();
          await refresh('one');
          check(!await byPath.count() && await retained.evaluate(el => !el.isConnected && !el.value),
            at + ': failed refresh should clear and remove the checker');
          await refresh('deleted');
          check(!await byPath.count(), at + ': no checker for deleted tasks alone');
          await refresh('normal');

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
