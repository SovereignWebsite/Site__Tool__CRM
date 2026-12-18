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
   if(mode==='late error') { await window.gate; throw Error('offline') }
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

def check_menu_focus():
    # The manifest renames People and removes Decisions. Follow the view,
    # independent of its label and whether it is a card or a menu button.
    short = [dict(id='contacts', title='Directory'), dict(id='today', title='Start')]
    card = '.grid .stat:last-child'
    cases = [
        ('nav [data-view=people]', 'nav [data-view=people]', short),
        ('nav [data-view=decisions]', 'nav [data-view=overview]', short),
        (card, card, short),
    ]
    # Just above both sticky breakpoints, a translated menu can hide the
    # top of the card even when a centre hit test and focus still pass.
    original = p.viewport_size
    if width == 1366:
        long_labels = [
            {'id': 'contacts', 'title': 'Pessoas e contactos da organização'},
            {'id': 'today', 'title': 'Resumo das atividades de hoje'},
            {'id': 'board', 'title': 'Oportunidades comerciais em curso'},
            {'id': 'hot', 'title': 'Oportunidades com prioridade elevada'},
            {'id': 'follow-ups', 'title': 'Acompanhamento de pedidos pendentes'},
            {'id': 'outbox', 'title': 'Mensagens a aguardar aprovação'},
            {'id': 'inbox', 'title': 'Mensagens recebidas pela equipa'},
            {'id': 'files', 'title': 'Ficheiros e documentos da organização'},
        ]
        cases.append((card, card, long_labels))
    for target, expected, sections in cases:
        if sections != short:
            p.set_viewport_size(dict(width=701, height=501))
        key('Check agenda')
        p.evaluate("""sections => {
            window.mode = 'late'
            window.gate = new Promise(resolve => window.resume = resolve)
            files['manifest.json'] = JSON.stringify({schema:'crm.vault/1',synthetic:true,
                sections})
        }""", sections)
        key('Refresh tasks')
        pending = p.locator('.task-panel button:disabled')
        pending.wait_for()
        p.locator('#ask-toggle').focus()
        for _ in range(36):
            if p.locator(target).evaluate('e => e === document.activeElement'):
                break
            p.keyboard.press('Tab')
        else:
            raise AssertionError(target)
        p.evaluate('window.resume()')
        pending.wait_for(state='detached')
        assert p.locator('nav button').first.inner_text().startswith(sections[0]['title'])
        assert not p.locator('nav [data-view=decisions]').count()
        assert p.evaluate('''() => document.querySelector('#ask-toggle').getBoundingClientRect().bottom
            <= document.querySelector('#sub').getBoundingClientRect().top''')
        assert p.locator(expected).evaluate("""e => {
            const r = e.getBoundingClientRect()
            return document.activeElement === e && r.height >= 44 &&
                r.top >= 0 && r.bottom <= innerHeight &&
                [r.top+1, r.top+r.height/2, r.bottom-1].every(y =>
                    e.contains(document.elementFromPoint(r.x + r.width/2, y)))
        }"""), (p.viewport_size, target)
        if sections != short:
            assert p.locator('nav').evaluate("""nav =>
                getComputedStyle(nav).position === 'static' &&
                document.documentElement.scrollWidth <= innerWidth
            """)
            p.set_viewport_size(original)
        p.evaluate("delete files['manifest.json']")
        refresh('normal')

def check_question_focus(mode):
    # Type into Ask while the current refresh is still pending. The next
    # keystroke must land in the same field, including on listing failure.
    key('Check agenda')
    p.evaluate("""m => {
        window.mode = m
        window.gate = new Promise(resolve => window.resume = resolve)
    }""", mode)
    key('Refresh tasks')
    pending = p.locator('.task-panel button:disabled')
    pending.wait_for()
    p.locator('#ask-toggle').press('Enter')
    question = p.locator('#ask-q')
    assert question.evaluate('e => e === document.activeElement')
    question.fill('Check agenda')
    p.evaluate('window.resume()')
    pending.wait_for(state='detached')
    verify('normal' if mode=='late' else 'list error')
    assert question.evaluate('e => e === document.activeElement')
    p.keyboard.type('?')
    assert question.input_value()=='Check agenda?'
    p.keyboard.press('Escape')
    assert p.evaluate("document.activeElement.id=='ask-toggle'")

def check_same_title():
    # A repeated label must still identify the selected record after a retry.
    assert not p.locator('.task-identity').count()
    def replace_tasks(title, stage):
        files = dict(tasks)
        for path, raw in tasks.items():
            item = json.loads(raw)
            if item['id']=='t-0042':
                item.update(title=title, stage=stage, owner='Dev')
            else:
                item.update(waiting_on='Design', next_step_due='2026-12-14')
            files[path] = json.dumps(item)
        p.evaluate('files => window.files = files', files)

    replace_tasks('Check agenda', 'working')
    refresh('normal')
    verify('normal')
    for _ in range(2):
        p.keyboard.press('Tab')
    selected = p.locator('details[data-path="crm/tasks/t-0043.json"] summary')
    assert selected.evaluate('e => document.activeElement === e')
    if os.getenv('CAPTURE'):
        p.locator('.task-panel').screenshot(path=f'twins-{width}.png')
    assert 't-0042' in rows.first.inner_text()
    assert 't-0043 · Owner Dev · Waiting on Design' in selected.inner_text()
    p.keyboard.press('Enter')
    assert 'Confirm the review slot' in p.inner_text('.task-list')
    refresh('one')
    verify('one')
    assert not p.locator('.task-identity').count()
    replace_tasks(' check   AGENDA ', 'waiting')
    refresh('normal')
    verify('normal')
    assert selected.evaluate('e => document.activeElement === e && !e.parentElement.open')
    assert 'different folder' not in status.inner_text()
    assert 't-0043' in rows.first.inner_text()  # Now first in the same stage by due date.
    p.evaluate('files => window.files = files', tasks)
    refresh('normal')
    assert rows.last.inner_text()=='Check agenda' and not p.locator('.task-identity').count()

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
                refresh('one')
                verify('one')
                assert 'board/tasks' not in status.inner_text()
                refresh('board')
                verify('board')
                if os.getenv('CAPTURE'):
                    p.locator('.task-panel').screenshot(path=f'move-{width}.png')
                assert 'different folder' in status.inner_text()
                assert p.locator('.task-source').count()==1
                assert 'board/tasks/t-0043.json' in rows.last.inner_text()
                assert not p.locator('.task-list details[open]').count()
                assert p.evaluate('document.activeElement.innerText')=='Refresh tasks'
                p.keyboard.press('Tab')
                p.keyboard.press('Tab')
                assert rows.last.evaluate('e => document.activeElement === e')
                p.keyboard.press('Enter')
                assert p.locator('.task-list details[open] dd').last.inner_text()=='board/tasks/t-0043.json'
                for mode in ('closed', 'deleted'):
                    refresh(mode)
                    verify(mode)
                    assert not p.locator('.task-source').count()
                    assert 'board/tasks' not in status.inner_text()
                    assert ('no longer in the open task list' in status.inner_text()) == (mode=='closed')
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
                check_menu_focus()
                check_same_title()
                check_question_focus('late')
                check_question_focus('late error')
            assert not errors,errors
            print(width,initial,'PASS',flush=True)
            p.close()
