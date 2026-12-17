"""Run with a built viewer path, e.g. python3 browser-vault-task-reads.py crm/_build/vault-app/index.html."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import os
import sys

source=Path(sys.argv[1]).resolve().as_uri()
tasks={}
for i, title, stage, owner, step in [
    (42,'Offer two pilot dates','working','Design','Select two dates before review.'),
    (43,'Check agenda','waiting','Dev','Confirm the review slot.')]:
    ident=f't-00{i}'
    tasks[f'crm/tasks/{ident}.json']=json.dumps(dict(schema='crm.task/1',id=ident,title=title,
        stage=stage,owner=owner,next_step=step,updated_at='2026-12-16T09:05:00Z'))

mock="""window.mode='normal'
window.sg={app:{writable:false},vfs:{
 list:async()=>{
   if(mode==='list error') throw Error('offline')
   if(mode==='empty')return []
   const rows=Object.keys(files).map(path=>({path}))
   if(mode==='duplicate')rows.push({path:'board/tasks/t-0042.json'})
   if(mode==='board')return rows.map(({path})=>({path:path.replace('crm/','board/')}))
   if(mode==='oversize')rows[0].size=6000000
   return rows
 },
 readText:async path=>{
   if (mode==='both' || mode==='one' && path.includes('0042'))throw Error('offline')
   if (mode==='closed')return JSON.stringify({...JSON.parse(files[path]),stage:'done'})
   if (mode==='deleted')return JSON.stringify({...JSON.parse(files[path]),deleted:{by:'Dev',at:'2026-12-16T09:20:00Z'}})
   if (mode==='bad' && path.includes('0042'))return '{'
   if (mode==='late')await window.gate
   return files[path.replace('board/','crm/')]
 }
}}"""

def key(label):
    for _ in range(60):
        if p.evaluate('document.activeElement.innerText.trim()')==label: break
        p.keyboard.press('Tab')
    else:raise AssertionError(label)
    p.keyboard.press('Enter')

def refresh(mode):
    p.evaluate('m=>window.mode=m',mode)
    key('Refresh tasks')
    p.locator('.task-panel button:disabled').wait_for(state='detached')
    assert p.evaluate('''() => {
        const rect = document.activeElement.getBoundingClientRect()
        return rect.top >= document.querySelector('nav').getBoundingClientRect().bottom && rect.bottom <= innerHeight
    }'''), (mode,width)

def verify(mode):
    if mode in ('normal','board'):
        assert rows.count()==2 and '2 open tasks' in status.inner_text()
    elif mode in ('empty','closed','deleted'):
        assert rows.count()==0 and '0 open tasks' in status.inner_text()
    else:
        assert rows.count()==0 and 'unavailable' in status.inner_text()
    assert status.get_attribute('role')=='status'
    assert p.locator('.task-panel button').get_attribute('aria-describedby')=='task-status'
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    print('Chromium',b.version)
    for width in (390,1366,320):
        for initial in ('normal','one','both','empty'):
            p=b.new_page(viewport=dict(width=width,height=844 if width<600 else 900))
            p.set_default_timeout(2500)
            errors=[]
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.add_init_script('window.files='+json.dumps(tasks)+';'+mock+';mode='+json.dumps(initial))
            p.goto(source)
            status=p.locator('#task-status')
            rows=p.locator('.task-list summary')
            status.wait_for()
            verify(initial)
            if initial!='normal':
                refresh('normal')
                verify('normal')
                assert p.evaluate("document.activeElement.innerText")=='Refresh tasks'
            else:
                key('Check agenda')
                assert 'Confirm the review slot' in p.inner_text('.task-list')
                assert 'crm/tasks/t-0043.json' in p.inner_text('.task-list')
                if os.getenv('CAPTURE'):
                    p.locator('.task-panel').screenshot(path=f'tasks-{width}.png')
                for mode in ['one','both','bad','duplicate','oversize','list error']:
                    refresh(mode)
                    verify(mode)
                    if mode=='one' and os.getenv('CAPTURE'):
                        p.locator('.task-panel').screenshot(path=f'retry-{width}.png')
                    assert p.evaluate('document.activeElement.innerText')=='Refresh tasks'
                refresh('normal')
                verify('normal')
                assert p.evaluate('document.activeElement.innerText')=='Check agenda'
                assert not p.locator('.task-list details[open]').count()
                p.keyboard.press('Enter')
                assert 'Dev' in p.inner_text('.task-list')
                refresh('board')
                verify('board')
                assert p.evaluate('document.activeElement.innerText')=='Refresh tasks'
                key('Check agenda')
                assert 'board/tasks/t-0043.json' in p.inner_text('.task-list')
                for mode in ('closed', 'deleted'):
                    refresh(mode)
                    verify(mode)
                refresh('normal')
                verify('normal')
                p.evaluate("mode='late'; window.gate=new Promise(resolve=>window.resume=resolve); void 0")
                key('Refresh tasks')
                p.locator('.task-panel button:disabled').wait_for()
                p.locator('nav button[data-view="overview"]').click()
                # A discarded read cannot restore an earlier task total or take focus.
                retry = p.locator('.task-panel button')
                retry.focus()
                p.evaluate('window.resume()')
                p.wait_for_function('document.readyState==="complete"')
                assert retry.evaluate('(e)=>document.activeElement===e')
                verify('interrupted')
                refresh('normal')
                verify('normal')
            assert not errors,errors
            print(width,initial,'PASS',flush=True)
            p.close()
