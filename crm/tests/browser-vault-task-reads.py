"""Run with a built viewer or linked loader path, e.g. python3 browser-vault-task-reads.py crm/_build/vault-app/index.html."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import os
import sys

source = Path(sys.argv[1]).resolve()
tasks={}
for i, title, stage, owner, step in [
    (42,'Offer two pilot dates','working','Design','Select two dates before review.'),
    (43,'Check agenda','waiting','Dev','Confirm the review slot.')]:
    ident=f't-00{i}'
    tasks[f'crm/tasks/{ident}.json']=json.dumps(dict(schema='crm.task/1',id=ident,title=title,
        stage=stage,owner=owner,next_step=step,updated_at='2026-12-16T09:05:00Z'))

mock="""window.mode='normal'
window.sg={app:{writable:false},vfs:{
 list:async prefix=>{
   if(mode==='manifest size')return [{path:'manifest.json'},...Object.keys(files).map(path=>({path}))]
   if(mode==='leaf' || mode==='wrong parent'){
     if(!prefix)return [{path:'crm/'},{path:'board/'}]
     if(prefix==='crm/' || prefix==='board/')return [{path:'tasks/'}]
     if(prefix==='crm/tasks/')return [{path:'t-0042.json'}]
     if(prefix==='board/tasks/')return [{path:mode==='leaf'?'t-0043.json':'crm/tasks/t-0042.json'}]
     throw Error('unexpected folder')
   }
   if(mode==='missing root') return null
   if(mode==='manifest error') return [{path:'manifest.json'},...Object.keys(files).map(path=>({path}))]
   if(mode==='malformed') return [{path:'crm/tasks/t-0042.json'}, {name:'  '}]
   if(mode==='nested missing' || mode==='nested empty' || mode==='nested full'){
     if(!prefix) return [{name:'crm/'},{name:'board/'}]
     if(prefix==='crm/' || prefix==='board/') return [{name:'tasks/'}]
     if(prefix==='crm/tasks/') return [{name:'t-0042.json'}]
     if(prefix==='board/tasks/') return mode==='nested missing' ? null :
       mode==='nested empty' ? [] : [{name:'t-0043.json'}]
     throw Error('unexpected folder')
   }
   if(mode==='late error') { await window.gate; throw Error('offline') }
   if(mode==='list error') throw Error('offline')
   if(mode==='empty')return []
   const rows=Object.keys(files).map(path=>({path}))
   if(mode==='duplicate' || mode==='mixed errors')rows.push({path:'board/tasks/t-0042.json'})
   if(mode==='board')return rows.map(({path})=>({path:path.replace('crm/','board/')}))
   if(mode==='oversize')rows[0].size=6000000
   return rows
 },
 readText:async path=>{
   window.readCount=(window.readCount||0)+1
   if (mode==='manifest size' && path==='manifest.json')return JSON.stringify({note:'é'.repeat(2621440)})
   if (mode==='manifest error' && path==='manifest.json') throw Error('synthetic-host-detail')
   if (mode==='both' || mode==='one' && path.includes('0042'))throw Error('offline')
   if (mode==='mixed errors' && path.includes('0043')) throw Error('synthetic-host-detail')
   if (mode==='sibling') {
     if(path.includes('0042')) throw Error('synthetic-host-detail')
     return JSON.stringify({...JSON.parse(files[path]),stage:'done'})
   }
   if (mode==='invalid owner')return JSON.stringify({...JSON.parse(files[path]),owner:''})
   if (mode==='outcome')return files[path]
   if (mode==='closed')return JSON.stringify({...JSON.parse(files[path]),stage:'done'})
   if (mode==='deleted')return JSON.stringify({...JSON.parse(files[path]),deleted:{by:'Dev',at:'2026-12-16T09:20:00Z'}})
   if (mode==='bad' && path.includes('0042'))return '{'
   if (mode==='late')await window.gate
   return files[path.replace('board/','crm/')]
 }
}}"""

if source.parent.name == 'loader':
    folder = source.parent.parent / 'crm-ui'
    for suffix, tag in [('Css', 'style'), ('Js', 'script')]:
        name = 'app.' + suffix.lower()
        mock += f"""
sg.load{suffix}=async path=>{{
  if (path!=='subvaults/crm-ui/{name}') throw Error('Unexpected path')
  const el=document.createElement('{tag}')
  el.textContent={json.dumps((folder / name).read_text())}
  document.head.append(el)
}}
"""

def key(label):
    for _ in range(60):
        # A focused task may also carry a revision notice below its title.
        if p.evaluate('document.activeElement.innerText.trim()').splitlines()[:1] == [label]: break
        p.keyboard.press('Tab')
    else:raise AssertionError(label)
    p.keyboard.press('Enter')

def refresh(mode):
    p.evaluate('m=>window.mode=m',mode)
    key('Refresh tasks')
    p.locator('.task-head button:disabled').wait_for(state='detached')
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
    assert p.locator('.task-head button').get_attribute('aria-describedby')=='task-status'
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')

def check_limits():
    path = 'crm/tasks/t-0043.json'
    # The listed size is stale. Generate valid multibyte JSON in the page
    # and vary its UTF-8 size by one byte without a second host read.
    p.evaluate('''path=>{
        window.previews = 0
        sg.ui = {preview: async () => { window.previews++ }}
        const list = sg.vfs.list
        sg.vfs.list = async prefix => (await list(prefix)).map(f =>
            f.path === path ? {...f, size:123} : f)
        const task = JSON.parse(files[path])
        window.resizeTask = delta => {
            const empty = JSON.stringify({...task,note:''})
            const left = 5242880 + delta - new TextEncoder().encode(empty).length
            files[path] = JSON.stringify({...task,note:'é'.repeat(Math.floor(left/2))+'x'.repeat(left%2)})
        }
    }''',path)
    for delta in (-1,0,1):
        p.evaluate('n=>resizeTask(n)',delta)
        before = p.evaluate('readCount')
        refresh('normal')
        assert p.evaluate('readCount')==before+2
        if delta<=0:
            verify('normal')
        else:
            verify('oversize')
            assert '5 MB' in status.inner_text()
    p.locator('nav [data-view="files"]').press('Enter')
    link = p.get_by_role('button',name=path,exact=True)
    assert 'Over 5 MB' in link.locator('xpath=ancestor::tr').inner_text()
    assert '123 B' not in p.inner_text('#main')
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    record = p.evaluate('path=>window.__crmView.records.find(r=>r.data.path===path).data',path)
    assert record == {'path':path, 'overLimit':True}
    link.press('Enter')
    assert p.evaluate('previews') == 0
    assert 'exceeds the 5 MB limit' in p.inner_text('#main')
    assert p.evaluate('readCount')==before+2
    p.locator('nav [data-view="overview"]').press('Enter')
    p.evaluate('t=>window.files=t',tasks)
    refresh('manifest size')
    verify('manifest size')
    assert 'manifest.json exceeds' in status.inner_text()
    refresh('normal')
    verify('normal')
    assert '5 MB' not in status.inner_text()


def check_failures():
    selected = p.locator('details[data-path="crm/tasks/t-0043.json"] summary')
    selected.press('Enter')
    p.keyboard.press('Tab')
    p.keyboard.press('Space')
    assert p.locator('.task-record pre').count()==1
    unreadable = 'One task file could not be read'
    duplicate = 'Two folders contain the same task ID'
    for mode, reasons in [
        ('sibling', [unreadable]), ('duplicate', [duplicate]),
        ('mixed errors', [duplicate, unreadable]), ('both', ['2 task files could not be read']),
        ('bad', ['Task data is invalid']), ('invalid owner', ['Task data is invalid']),
        ('oversize', ['exceeds the 5 MB limit'])
    ]:
        refresh(mode)
        verify(mode)
        message = status.inner_text()
        assert status.locator('.task-reason').count()==len(reasons)
        for reason in reasons:
            assert message.count(reason)==1, (mode,message)
        assert (duplicate in message)==(duplicate in reasons)
        assert ('Refresh tasks to try again' in message)==(mode in ('sibling','mixed errors','both'))
        assert 'synthetic-host-detail' not in message and 't-004' not in message
        assert 'marked done' not in message and 'Check agenda' not in message
        assert not p.locator('.task-outcome, .task-record pre, .task-changes').count()
        assert p.locator('.task-head button').evaluate('e=>e===document.activeElement')
        assert status.evaluate('e => e.getBoundingClientRect().bottom <= innerHeight')
        if os.getenv('CAPTURE') and mode in ('duplicate','mixed errors'):
            p.screenshot(path=f'failure-{mode}-{width}.png')
    refresh('normal')
    verify('normal')
    assert not p.locator('.task-reason').count()
    assert selected.evaluate('e=>e===document.activeElement && !e.parentElement.open')


def check_missing_selection():
    selected = rows.last
    selected.press('Enter')
    p.keyboard.press('Tab')
    p.keyboard.press('Space')
    assert 'Matching text alone cannot verify a save' in p.inner_text('.task-record .note')
    p.keyboard.press('Escape')
    for mode in ('empty','empty','one','empty'):
        refresh(mode)
        verify(mode)
        message = status.inner_text()
        assert ('Save unverified' in message) == (mode=='empty')
        assert ('vault, branch and revision' in message) == (mode=='empty')
        assert 'Check agenda' not in message and 't-0043' not in message
        assert not p.locator('.task-record pre, .task-revision, .task-changes').count()
        assert status.evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight')
    refresh('normal')
    assert selected.evaluate('s=>s===document.activeElement && !s.parentElement.open')
    assert not p.locator('.task-outcome, .task-revision').count()
    # Opening another row and closing it ends the previous selection.
    selected.press('Enter')
    p.evaluate("delete files['crm/tasks/t-0043.json']")
    refresh('normal')
    assert 'Save unverified' in status.inner_text()
    # Force the close before the queued toggle runs. A keyboard user
    # can also trigger this by pressing Enter twice in quick succession.
    rows.first.evaluate('e => { e.click(); e.click() }')
    assert not p.locator('.task-panel[data-restore]').count()
    rows.first.press('Enter')
    rows.first.press('Enter')
    refresh('normal')
    assert '1 open task' in status.inner_text() and not p.locator('.task-outcome').count()


def check_outcomes():
    path = 'crm/tasks/t-0043.json'
    summary = p.locator(f'details[data-path="{path}"] summary')
    outcome = status.locator('.task-outcome')
    for mode, expected in [('done', 'marked done'), ('parked', 'is parked'),
                           ('removed', 'marked deleted'), ('missing', 'was not listed'),
                           ('moved', 'different folder')]:
        summary.press('Enter')
        p.keyboard.press('Tab')
        p.keyboard.press('Space')
        assert p.locator('.task-record pre').count() == 1
        p.evaluate('''([path, mode]) => {
            const task = JSON.parse(files[path])
            if (mode === 'removed') task.deleted = {by:'Test actor',at:task.updated_at}
            else task.stage = mode === 'moved' ? 'done' : mode
            delete files[path]
            const dest = mode === 'moved' ? path.replace('crm/', 'board/') : path
            if (mode !== 'missing') files[dest] = JSON.stringify(task)
        }''', [path,mode])
        refresh('outcome')
        assert rows.count()==1 and '1 open task' in status.inner_text()
        assert expected in outcome.inner_text()
        if mode!='done': assert 'marked done' not in status.inner_text()
        if mode!='removed': assert 'deleted' not in status.inner_text()
        assert 'Test actor' not in p.inner_text('body') and 'Check agenda' not in status.inner_text()
        assert not p.locator('.task-record pre, .task-changes, .task-revision, .task-list details[open]').count()
        assert p.locator('.task-head button').evaluate('e=>e===document.activeElement')
        assert status.evaluate('''e => {
            const r = e.getBoundingClientRect()
            return r.bottom <= innerHeight && e.scrollWidth <= e.clientWidth + 1
        }''')
        if os.getenv('CAPTURE') and mode=='removed':
            p.screenshot(path=f'outcome-{width}.png')
        p.evaluate('data=>window.files=data', tasks)
        refresh('normal')
        assert rows.count()==2 and not outcome.count()
    summary.press('Enter')
    refresh('one')
    verify('one')
    assert not outcome.count()
    refresh('normal')
    assert not outcome.count() and summary.evaluate('e=>e===document.activeElement')


def check_handover():
    path = 'crm/tasks/t-0043.json'
    row = p.locator(f'details[data-path="{path}"]')
    summary = row.locator('summary')
    summary.press('Enter')
    p.evaluate('''path => {
        const task = JSON.parse(files[path])
        delete task['<b>internal</b>']
        delete task.refs
        task.owner = 'Design'
        task.next_step = 'Review the new dates.'
        task.waiting_on = 'Dev'
        task.flag = false
        task.rank = 0
        files[path] = JSON.stringify(task)
    }''', path)
    refresh('handover')
    assert summary.evaluate('e => e === document.activeElement && !e.parentElement.open')
    p.keyboard.press('Enter')
    changes = row.locator('.task-changes')
    assert changes.locator('dt').all_inner_texts() == ['Removed', 'Changed', 'Added']
    assert changes.locator('dd').all_inner_texts() == [
        'References, 1 other field', 'Owner, Next step', 'Waiting on, 2 other fields']
    assert 'internal' not in row.inner_text() and 'earlier evidence' not in row.inner_text()
    assert 'Review the new dates.' in row.inner_text()
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    if os.getenv('CAPTURE'):
        row.screenshot(path=f'handover-{width}.png')
    p.keyboard.press('Tab')
    assert row.locator('.task-record button').evaluate('e=>e===document.activeElement')
    p.keyboard.press('Space')
    assert json.loads(row.locator('pre').text_content())['owner']=='Design'
    p.keyboard.press('Escape')
    refresh('normal')
    assert not changes.count()

def check_revision():
    path = 'crm/tasks/t-0043.json'
    row = p.locator(f'details[data-path="{path}"]')
    summary = row.locator('summary')
    notice = summary.locator('.task-revision')
    def preview():
        summary.press('Enter')
        p.keyboard.press('Tab')
        p.keyboard.press('Space')
        return row.locator('pre').text_content()

    def compare(changed):
        before = p.evaluate('window.readCount')
        refresh('revision')
        assert p.evaluate('window.readCount') == before + 2
        assert summary.evaluate('e=>e===document.activeElement && !e.parentElement.open')
        assert not p.locator('.task-record pre').count()
        assert p.locator('.task-revision').count() == 1
        assert notice.inner_text() == ('Source file changed. Review again.' if changed
                                       else 'Source file unchanged since last load.')
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert 'synthetic-marker' not in p.inner_text('body')

    assert not notice.count()
    original = preview()
    assert json.loads(original)['extension']['apiKey'] == '[hidden]'
    # Same timestamp and identical filtered JSON, but different file text.
    p.evaluate("path => files[path] = files[path].replace('marker-A', 'marker-B')", path)
    compare(True)
    if os.getenv('CAPTURE'):
        p.screenshot(path=f'revision-{width}.png')
    changes = row.locator('.task-changes')
    assert preview() == original
    assert changes.locator('dd').all_inner_texts() == ['1 other field']
    assert 'extension' not in changes.inner_text()
    # A change in the other file alone must leave this one unchanged.
    p.evaluate("files['crm/tasks/t-0042.json'] += ' '")
    compare(False)
    assert not changes.count()
    assert preview() == original
    p.evaluate("path => files[path] = files[path].replace('Confirm', 'Change')", path)
    compare(True)
    assert 'Change the review slot' in preview()
    assert changes.locator('dd').all_inner_texts() == ['Next step']
    assert 'Confirm the review slot' not in row.inner_text()
    # A formatting change alone must not invent a field edit.
    p.evaluate('''path => {
        const task = JSON.parse(files[path])
        task.extension = Object.fromEntries(Object.entries(task.extension).reverse())
        files[path] = JSON.stringify(task, null, 2)
    }''', path)
    compare(True)
    assert not changes.count()
    preview()
    refresh('one')
    verify('one')
    assert not p.locator('.task-revision, .task-changes').count()
    refresh('revision')
    assert summary.evaluate('e=>e===document.activeElement && !e.parentElement.open')
    assert not p.locator('.task-revision, .task-changes').count()
    preview()
    refresh('board')
    assert 'different folder' in status.inner_text()
    assert not p.locator('.task-revision, .task-changes').count()


def check_record():
    # Read the displayed revision, even when the backing file has since changed.
    path = 'board/tasks/t-0043.json'
    row = p.locator(f'details[data-path="{path}"]')
    summary = row.locator('summary')
    button = row.locator('.task-record button')
    record = row.locator('.task-record pre')
    summary.press('Enter')
    p.keyboard.press('Tab')
    assert button.evaluate('e => e === document.activeElement')
    assert button.inner_text() == 'Show source record'
    reads, context = p.evaluate('[window.readCount, JSON.stringify(window.__crmView)]')
    p.evaluate('''() => {
        const key = 'crm/tasks/t-0043.json'
        files[key] = JSON.stringify({...JSON.parse(files[key]),next_step:'Changed after loading'})
    }''')
    p.keyboard.press('Space')
    assert button.get_attribute('aria-expanded') == 'true'
    assert record.get_attribute('aria-label') == 'Source record · ' + path
    assert record.evaluate('''e => {
        const r = e.getBoundingClientRect()
        return e === document.activeElement && r.top >= 5 && r.bottom <= innerHeight - 5 &&
            r.left >= 5 && r.right <= innerWidth - 5 && e.scrollWidth <= e.clientWidth + 1 &&
            getComputedStyle(e).outlineStyle !== 'none'
    }''')
    data = json.loads(record.text_content())
    assert data['id'] == 't-0043' and data['next_step'] == 'Confirm the review slot.'
    assert data['history'][0]['token'] == '[hidden]' and 'synthetic-marker' not in record.text_content()
    assert data['history'][0]['extra'] == [dict(api_key='[hidden]',apiKey='[hidden]',
        refresh_token='[hidden]',label='Keep this field')]
    assert 'Filtered JSON' in row.locator('.task-record .note').inner_text()
    assert p.evaluate("JSON.parse(files['crm/tasks/t-0043.json']).history[0].extra[0].api_key") == 'synthetic-marker'
    assert '<b>annotation</b>' in record.text_content() and not record.locator('b').count()
    assert [reads,context] == p.evaluate('[window.readCount, JSON.stringify(window.__crmView)]')
    if os.getenv('CAPTURE'):
        p.screenshot(path=f'source-{width}.png')
    p.keyboard.press('End')
    p.wait_for_function('document.activeElement.scrollTop > 0')
    p.keyboard.press('Escape')
    assert button.evaluate('e => e === document.activeElement')
    assert button.get_attribute('aria-expanded')=='false' and not record.count()
    p.keyboard.press('Enter')
    p.keyboard.press('Shift+Tab')
    p.keyboard.press('Space')
    assert not record.count() and row.evaluate('e=>e.open')
    button.press('Enter')
    summary.press('Enter')
    record.wait_for(state='detached')
    summary.press('Enter')
    assert button.get_attribute('aria-expanded')=='false'
    button.press('Enter')
    refresh('wrong parent')
    verify('wrong parent')
    assert not p.locator('.task-record pre').count()
    refresh('leaf')
    assert summary.evaluate('e => e === document.activeElement && !e.parentElement.open')
    assert not record.count() and rows.count()==2
    p.keyboard.press('Enter')
    button.press('Enter')
    assert json.loads(record.text_content())['next_step']=='Changed after loading'
    refresh('normal')
    assert 'different folder' in status.inner_text() and not p.locator('.task-record pre').count()
    assert not p.locator('.task-list details[open]').count()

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
        pending = p.locator('.task-head button:disabled')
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
    pending = p.locator('.task-head button:disabled')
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

def check_deadlines():
    # Freeze the synthetic board clock. A due day lasts until the end of that UTC day.
    path = 'crm/tasks/t-0043.json'
    day = '2028-02-29'
    files = dict(tasks)
    item = dict(json.loads(tasks[path]), waiting_on='Design', next_step_due=day)
    summary = p.locator('details[data-path="crm/tasks/t-0043.json"] summary')
    for stamp, due, label in (
        ('2028-02-29T23:59:59.001Z', day, 'Due 29 Feb 2028'),
        ('2028-02-29T23:59:59.999Z', day, 'Due 29 Feb 2028'),
        ('2028-03-01T00:00:00Z', day, 'Overdue · 29 Feb 2028'),
        ('2028-03-01T00:00:00Z', '2028-02-30', 'Check due date'),
        ('2028-03-01T00:00:00Z', '0000-01-01', 'Check due date'),
        ('2028-02-28T12:00:00Z', day, 'Due 29 Feb 2028'),
    ):
        files['manifest.json'] = json.dumps(dict(schema='crm.vault/1', synthetic=True, generated_at=stamp))
        files[path] = json.dumps(dict(item, next_step_due=due))
        p.evaluate('files => window.files = files', files)
        refresh('normal')
        verify('normal')
        assert 'Owner Dev · Waiting on Design' in summary.inner_text()
        assert summary.locator('.task-due').inner_text() == label
        # The loader styles its own warning with 24px padding. A deadline
        # must stay inline with the queue metadata on both UI paths.
        assert summary.locator('.task-due').evaluate("""el =>
            getComputedStyle(el).padding === '0px' &&
            getComputedStyle(el).fontSize === getComputedStyle(el.parentElement).fontSize
        """)
        if due == day:
            assert summary.locator('time').get_attribute('datetime') == day
            assert not p.get_by_text('Recorded due date', exact=True).count()
        else:
            assert not summary.locator('time').count()
            summary.press('Enter')
            opened = p.locator('.task-list details[open]')
            assert due + ' is invalid' in opened.inner_text() and path in opened.inner_text()
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
            if os.getenv('CAPTURE'):
                opened.screenshot(path=f'invalid-{width}.png')
            summary.press('Enter')
    p.evaluate('files => window.files = files', tasks)
    refresh('normal')
    assert not p.locator('.task-due').count()

def check_deadline_order():
    # Both waiting. A bad day cannot take the place of a real deadline.
    files = dict(tasks)
    files['manifest.json'] = json.dumps(dict(schema='crm.vault/1', synthetic=True,
                                            generated_at='2028-03-01T00:00:00Z'))
    path = 'crm/tasks/t-0043.json'
    selected = p.locator(f'details[data-path="{path}"] summary')

    def update(first, second):
        for name, due in zip(tasks, (first, second)):
            files[name] = json.dumps(dict(json.loads(tasks[name]), stage='waiting', next_step_due=due))
        p.evaluate('files => window.files = files', files)
        refresh('normal')
        verify('normal')

    update('2028-03-01', '2028-02-30')
    assert '1 due date needs checking.' in status.inner_text()
    assert 'Due 1 Mar 2028' in rows.first.inner_text()
    p.keyboard.press('Tab')
    p.keyboard.press('Tab')
    assert selected.evaluate('e => document.activeElement === e')
    p.keyboard.press('Enter')
    assert path in p.locator('.task-list details[open]').inner_text()
    if os.getenv('CAPTURE'):
        p.locator('.task-panel').screenshot(path=f'order-{width}.png')
    update('2028-03-01', '2028-02-29')
    assert 'checking' not in status.inner_text()
    assert 'Overdue · 29 Feb 2028' in rows.first.inner_text()
    assert selected.evaluate('e => e === document.activeElement && !e.parentElement.open')
    update('0000-01-01', '2028-02-30')
    assert '2 due dates need checking.' in status.inner_text()
    refresh('one')
    verify('one')
    assert 'checking' not in status.inner_text()
    p.evaluate('files => window.files = files', tasks)
    refresh('normal')
    assert 'checking' not in status.inner_text()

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
    assert selected.locator('time').get_attribute('datetime') == '2026-12-14'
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

def check_open_retry():
    retry = p.get_by_role('button', name='Retry opening vault')
    retry.wait_for()
    assert p.locator('#ask-toggle').is_hidden() and not status.count()
    assert retry.evaluate('e => e.getBoundingClientRect().height >= 44')
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    if os.getenv('CAPTURE'):
        p.screenshot(path=f'open-{width}.png')
    p.keyboard.press('Tab')
    assert retry.evaluate('e => document.activeElement === e')
    if initial == 'manifest error':
        assert 'manifest.json' in p.inner_text('#read-status')
        assert 'synthetic-host-detail' not in p.inner_text('body')
    else:
        p.evaluate("mode='list error'")
    p.keyboard.press('Enter')
    p.get_by_text('still unavailable', exact=False).wait_for()
    assert retry.evaluate('e => document.activeElement === e')
    assert 'offline' not in p.inner_text('body')
    p.evaluate("mode='nested full'")
    p.keyboard.press('Enter')
    status.wait_for()
    assert p.locator('#ask-toggle').is_visible()
    assert p.locator('nav [aria-current=page]').evaluate('e => document.activeElement === e')
    verify('normal')
    key('Check agenda')
    assert 'board/tasks/t-0043.json' in p.inner_text('.task-list')
    for mode in ('nested missing', 'malformed', 'missing root'):
        refresh(mode)
        verify(mode)
    refresh('nested full')
    verify('normal')
    assert rows.last.evaluate('e => document.activeElement === e && !e.parentElement.open')
    refresh('nested empty')
    assert rows.count() == 1 and '1 open task' in status.inner_text()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    print('Chromium',b.version)
    for width in (390,1366,320):
        for initial in ('missing root','manifest error','normal','one','both','empty','leaf','revision','handover','outcome','failures','manifest size','missing selection'):
            p=b.new_page(viewport=dict(width=width,height=844 if width<600 else 900))
            p.set_default_timeout(2500)
            errors=[]
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.add_init_script('window.files='+json.dumps(tasks)+';'+mock+';mode='+json.dumps(initial))
            p.goto(source.as_uri())
            status=p.locator('#task-status')
            rows=p.locator('.task-list summary')
            if initial=='manifest size':
                retry = p.get_by_role('button', name='Retry opening vault')
                retry.wait_for()
                assert 'manifest.json exceeds' in p.inner_text('#read-status')
                assert not rows.count() and p.is_hidden('#ask-toggle')
                p.keyboard.press('Tab')
                assert retry.evaluate('e=>e===document.activeElement')
                p.evaluate("mode='normal'")
                p.keyboard.press('Enter')
                status.wait_for()
                verify('normal')
                check_limits()
                assert not errors,errors
                print(width,initial,'PASS',flush=True)
                p.close()
                continue
            if initial in ('missing root','manifest error'):
                check_open_retry()
                assert not errors, errors
                print(width, initial, 'PASS', flush=True)
                p.close()
                continue
            status.wait_for()
            if source.parent.name == 'loader':
                assert p.evaluate('window.__crmUiFrom') == 'subvaults/crm-ui/'
            if initial=='failures':
                check_failures()
                assert not errors,errors
                print(width,initial,'PASS',flush=True)
                p.close()
                continue
            if initial in ('outcome','missing selection'):
                if initial=='outcome': check_outcomes()
                else: check_missing_selection()
                assert not errors,errors
                print(width,initial,'PASS',flush=True)
                p.close()
                continue
            if initial=='handover':
                p.evaluate('''() => {
                    const path = 'crm/tasks/t-0043.json'
                    files[path] = JSON.stringify({...JSON.parse(files[path]),
                        refs:['earlier evidence'], '<b>internal</b>':null})
                }''')
                refresh(initial)
                check_handover()
                assert not errors,errors
                print(width,initial,'PASS',flush=True)
                p.close()
                continue
            if initial=='revision':
                p.evaluate('''() => {
                    const path = 'crm/tasks/t-0043.json'
                    files[path] = JSON.stringify({...JSON.parse(files[path]),
                        extension:{apiKey:'synthetic-marker-A',label:'Keep'}})
                }''')
                refresh(initial)
                check_revision()
                assert not errors,errors
                print(width,initial,'PASS',flush=True)
                p.close()
                continue
            if initial=='leaf':
                assert rows.count()==2 and '2 open tasks' in status.inner_text()
                p.evaluate('''() => {
                    const key = 'crm/tasks/t-0043.json'
                    const task = JSON.parse(files[key])
                    task.history = [{stage:'waiting',by:'<b>annotation</b>',at:task.updated_at,
                        token:'synthetic-marker',note:'W'.repeat(600),
                        extra:[{api_key:'synthetic-marker',apiKey:'synthetic-marker',
                            refresh_token:'synthetic-marker',label:'Keep this field'}]}]
                    files[key] = JSON.stringify(task)
                }''')
                refresh('leaf')
                check_record()
                assert not errors,errors
                print(width,initial,'PASS',flush=True)
                p.close()
                continue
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
                    # The selected board file is absent. A closed task with
                    # that ID in crm/ cannot establish what happened to it.
                    assert ('different folder' in status.inner_text()) == (mode=='closed')
                    assert 'marked done' not in status.inner_text()
                refresh('normal')
                verify('normal')
                p.evaluate("mode='late'; window.gate=new Promise(resolve=>window.resume=resolve); void 0")
                key('Refresh tasks')
                p.locator('.task-head button:disabled').wait_for()
                p.locator('nav button[data-view="overview"]').click()
                # A discarded read cannot restore an earlier task total or take focus.
                retry = p.locator('.task-head button')
                retry.focus()
                p.evaluate('window.resume()')
                p.wait_for_function('document.readyState==="complete"')
                assert retry.evaluate('(e)=>document.activeElement===e')
                verify('interrupted')
                refresh('normal')
                verify('normal')
                check_menu_focus()
                check_deadlines()
                check_deadline_order()
                check_same_title()
                check_question_focus('late')
                check_question_focus('late error')
            assert not errors,errors
            print(width,initial,'PASS',flush=True)
            p.close()
