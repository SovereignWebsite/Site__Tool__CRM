"""Playwright test of a built viewer or a VoV loader with sibling crm-ui/.
Run python3 browser-vault-task-refresh.py path/to/index.html. No live services.
"""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

source = Path(sys.argv[1]).resolve()
observe = '--observe' in sys.argv
mock = """
window.mode = 'normal'
window.askAgain = true
window.sg = {
  app: {writable:false},
  vfs: {
    list: async prefix => {
      if (mode==='folderFail') {
        if (!prefix) return [{name:'board/'},{path:'crm/tasks/t-0042.json'}]
        if (prefix==='board/') return [{name:'tasks/'}]
        throw Error('hidden-host-detail')
      }
      if (mode==='listing') throw Error('offline')
      if (mode==='missingListing') return null
      if (mode==='partialListing') return [{path:'crm/tasks/t-0042.json'},{}]
      const paths=['manifest.json','crm/tasks/t-0042.json','crm/tasks/t-0043.json']
      if (mode==='absentManifest') return paths.slice(1).map(path=>({path}))
      if (mode==='largeManifest') return paths.map(path=>({path,size:path==='manifest.json'?5242881:123}))
      if (mode==='changed' || window.retained) paths.push('crm/tasks/org-task0001.json')
      if (mode==='nested') paths.push('crm/tasks/t-0042/evidence/note.json','board/tasks/t-0043/extra.json')
      return paths.map(path=>({path}))
    },
    readText: async path => {
      if (mode==='held') await window.gate
      if (path==='manifest.json') {
        if (mode==='offlineManifest') throw Error('synthetic-host-detail')
        if (mode==='invalidManifest') return '{'
        if (mode==='arrayManifest') return '[]'
        return JSON.stringify({schema:'crm.vault/1',name:'Orchard',synthetic:true,owner:'Design',
          confidential:false,layout:window.boardTest?'board/1':undefined})
      }
      if (path.includes('/evidence/') || path.endsWith('extra.json')) return '{"label":"Evidence"}'
      const first=path.includes('0042')
      if (mode==='both' || (mode==='one' && first)) throw Error('offline')
      if (mode==='bad' && first) return '{'
      return JSON.stringify({schema:'crm.task/1',id:path.split('/').pop().slice(0,-5),
        ...(window.retained && path.endsWith('org-task0001.json') ? {deleted:{at:'2026-12-17T09:05:00Z',by:'Dev'}} : {}),
        ...(mode==='edited' && first ? {next_step:'Revised without changing the timestamp'} : {}),
        title:first?'Offer two pilot dates':'Check agenda',stage:'working',
        owner:mode==='noOwner' && first?'':'Dev',updated_at:'2026-12-16T09:05:00Z'})
    }
  },
  llm: {
    models:async()=>[], available:async()=>({ok:true}),
    chat:async ({messages})=>{
      if (window.pause) await window.pause
      const content=askAgain ? {tool:'draft_board_item',args:{title:window.second?'Second draft':'Synthetic review',next_step:window.step||'',owner:'Dev',...window.proposalFields},why:'Test'} : {answer:'Finished'}
      askAgain=!askAgain
      return {content:JSON.stringify(content)}
    }
  }
}
"""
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

def press(selector, key='Enter'):
    p.locator(selector).last.focus()
    p.keyboard.press(key)

def toggle():
    press('#ask-toggle' if p.is_hidden('#ask') else '.ask-head button')

def ask(delay=False):
    if p.is_hidden('#ask'):
        toggle()
    q = p.locator('#ask-q')
    if not p.is_checked('#ask-agent'):
        press('#ask-agent','Space')
    q.fill('Draft a task for review')
    press('#ask-go')
    if not delay:
        finished()

def finished():
    p.locator('.ask-agent-turn .ask-text').last.filter(has_text='Finished').wait_for(state='attached')

def refresh(mode):
    if p.is_visible('#ask'):
        toggle()
    p.evaluate('m=>window.mode=m',mode)
    press('.task-head button')
    if mode!='held':
        p.locator('.task-head button:enabled').wait_for()

def check_folder_retry():
    retry = p.get_by_role('button', name='Retry opening vault')
    retry.wait_for()
    p.keyboard.press('Tab')
    for attempt in range(2):
        assert retry.evaluate('e => document.activeElement === e && e.getBoundingClientRect().height >= 44')
        assert p.is_hidden('#ask-toggle') and not p.locator('#task-status').count()
        assert 'check folder access' in p.inner_text('#read-status')
        assert 'hidden-host-detail' not in p.inner_text('body')
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if attempt:
            p.evaluate("mode='normal'")
        p.keyboard.press('Enter')
        if not attempt:
            p.locator('#read-status + .task-head button:enabled').wait_for()
    p.wait_for_selector('#task-status')
    if source.parent.name=='loader':
        assert p.evaluate('window.__crmUiFrom')=='subvaults/crm-ui/'
    assert '2 open tasks' in p.inner_text('#task-status')
    assert p.is_visible('#ask-toggle')
    assert p.evaluate("document.activeElement.matches('nav [aria-current=page]')")


def check_mixed_root(case):
    ask()
    p.evaluate(r"""kind => {
        window.calls = []
        window.excludedReads = []
        const read = sg.vfs.readText
        sg.vfs.readText = async path => {
            if (/^(subvaults|crm-ui-fallback|\.vault|\.sg_vault)\//.test(path)) excludedReads.push(path)
            return read(path)
        }
        sg.vfs.list = async prefix => {
            calls.push(prefix)
            const root = [{name:'manifest.json'}, {name:'crm/'}, {name:'board/'},
                {path:'subvaults/crm-ui/app.js'}, {path:'.vault/meta'}]
            const crm = {path:'crm/tasks/t-0042.json'}
            const board = {path:'board/tasks/t-0043.json'}
            const taken = {name:'org-task0001.json'}
            if (!prefix) {
                if (mode==='full') {
                    const folder = kind==='mixedCrm' ? 'crm' : 'board'
                    return [...root, crm, board, {path:folder+'/tasks/org-task0001.json'}]
                }
                if (kind==='mixedBoard') root.push(crm)
                if (kind==='mixedCrm') root.push(board, {name:'crm/tasks/'})
                return root
            }
            if (prefix==='board/' || prefix==='crm/') return [{name:'tasks/'}]
            const hidden = kind==='mixedCrm' ? 'crm/tasks/' : 'board/tasks/'
            if (mode==='fail' && prefix===hidden) throw Error('hidden-host-detail')
            if (prefix!=='crm/tasks/' && prefix!=='board/tasks/') throw Error('Unexpected directory')
            const item = prefix==='crm/tasks/' ? crm : board
            return prefix===hidden ? [item,taken] : [item]
        }
    }""", case)
    refresh('partial')
    assert '3 open tasks' in status.inner_text(), status.inner_text()
    assert not p.locator('.ask-confirm:enabled,.ask-copy').count()
    assert not p.evaluate("calls.some(path=>/^(subvaults|crm-ui-fallback|[.]vault|[.]sg_vault)/.test(path))")
    assert not p.evaluate('excludedReads.length')
    refresh('fail')
    assert 'unavailable' in status.inner_text() and 'owner' in status.inner_text()
    assert 'hidden-host-detail' not in p.inner_text('body')
    assert p.evaluate("document.activeElement.matches('.task-head button')")
    assert not p.locator('.task-list details').count()
    ask()
    assert not p.locator('.ask-confirm:enabled,.ask-copy').count()
    refresh('partial')
    assert '3 open tasks' in status.inner_text()
    ask()
    confirm('board/tasks/org-task0002.json')
    p.evaluate('calls.length=0')
    refresh('full')
    assert '3 open tasks' in status.inner_text()
    assert p.evaluate('calls')==['','crm/tasks/','board/tasks/']


def check_folder_comparison(case):
    p.evaluate("""() => {
        window.calls = []
        sg.vfs.list = async prefix => {
            calls.push(prefix)
            const a = {path:'crm/tasks/t-0042.json',blob_id:'private-marker-a'}
            const b = {path:'board/tasks/t-0043.json'}
            const taken = {path:'board/tasks/org-task0001.json'}
            const root = [{name:'manifest.json'}, {name:'crm/'}, {name:'board/tasks/'}, a, b]
            if (!prefix) return mode==='restored' ? [...root,taken] : root
            if (prefix==='crm/tasks/') {
                if (mode==='pause') await new Promise(resolve=>window.release=resolve)
                if (mode==='version') return [{...a,blob_id:'private-marker-b'}]
                if (mode==='failed') throw Error('private-marker-c')
                return [{name:'t-0042.json',blob_id:a.blob_id}]
            }
            if (prefix!=='board/tasks/') throw Error('Unexpected folder')
            if (mode==='swap') return [taken]
            if (mode==='missing') return []
            return mode==='extra' || mode==='restored' ? [taken,b] : [b]
        }
    }""")
    refresh('normal')
    assert '2 open tasks' in status.inner_text()
    ask()
    mode = case.split('_')[1]
    if mode=='extra':
        refresh(mode)
    else:
        p.evaluate('m=>window.mode=m', mode)
        press('.ask-confirm')
        if mode=='pause':
            p.wait_for_function("typeof window.release==='function'")
            press('.ask-check-stop')
            before = p.evaluate('calls.length')
            p.evaluate('release()')
            p.evaluate('new Promise(r=>requestAnimationFrame(()=>r(true)))')
            assert p.evaluate('calls.length')==before and not copies.count()
            p.evaluate("mode='normal'")
            confirm('board/tasks/org-task0001.json')
            return
        notice = cards.first.locator('.ask-earlier')
        notice.wait_for()
        assert 'Nothing was saved' in notice.inner_text()
        assert notice.evaluate('e=>e===document.activeElement && e.scrollWidth<=e.clientWidth+1')
        p.keyboard.press('Tab')
        assert p.evaluate("document.activeElement.matches('.ask-review-tasks')")
        p.keyboard.press('Enter')
    assert p.evaluate("document.activeElement.matches('.task-head button')")
    warning = status.inner_text()
    reason = {'version':'different versions','failed':'folder access'}.get(mode,'different task lists')
    assert 'unavailable' in warning and reason in warning and 'owner' in warning
    assert 'private-marker' not in p.inner_text('body')
    assert not copies.count() and not p.locator('.task-list details').count()
    ask()
    assert not p.locator('.ask-confirm:enabled,.ask-copy').count()
    refresh('restored')
    assert '3 open tasks' in status.inner_text()
    ask()
    confirm('board/tasks/org-task0002.json')


def check_interrupted_id(case):
    ask()
    if case=='seenOverlap':
        ask()
    # A folder preceding the filename can stall the walk even though
    # both entries arrived together. Exercise relative and full paths.
    p.evaluate('''kind => {
        window.listCalls = 0
        // A copy removed by a late error can still have been visible.
        window.copyAppeared = false
        new MutationObserver(changes=>{
            for (const change of changes) for (const node of change.addedNodes)
                if (node.matches?.('.ask-copy')) window.copyAppeared = true
        }).observe(document.querySelector('#ask'),{childList:true,subtree:true})
        sg.vfs.list = async prefix => {
            window.listCalls++
            if (!prefix) return [{path:'manifest.json'},{name:'crm/'}]
            if (prefix==='crm/') return [{name:'tasks/'}]
            if (prefix==='crm/tasks/') {
                const rows = [{name:'t-0042.json'},{name:'t-0043.json'}]
                if (mode==='normal') return rows
                const name = kind==='seenOther' ? 'org-task0009.json' : 'org-task0001.json'
                const entry = kind==='seenOverlap' ? {path:prefix+name} : {name}
                if (mode==='restored') return [...rows,entry]
                return [...rows,{name:'archive/'},entry]
            }
            if (prefix!=='crm/tasks/archive/' || mode==='fail') throw Error('hidden-folder-detail')
            await new Promise(resolve=>window.release=resolve)
            return []
        }
        window.mode = kind==='seenFailure' ? 'fail' : 'held'
    }''',case)
    press('.ask-confirm')
    if case!='seenFailure':
        p.wait_for_function("typeof window.release==='function'")
        if case!='seenOverlap':
            press('.ask-check-stop')
        p.evaluate("window.mode='normal'")
        cards.first.locator('.ask-confirm').press('Enter')
    if case=='seenOther':
        copies.first.wait_for()
        assert 'org-task0001.json' in copies.first.inner_text()
        p.evaluate('release()')
        return
    notice = cards.first.locator('.ask-earlier')
    notice.wait_for()
    message = notice.inner_text()
    assert 'earlier listing' in message and 'Ask the owner' in message
    assert 'org-task' not in message and 'hidden-folder-detail' not in message
    assert 'unavailable' in status.inner_text() and 'both folders' in status.inner_text()
    assert not copies.count() and notice.evaluate('e=>e===document.activeElement')
    if case!='seenFailure':
        before = p.evaluate('listCalls')
        p.evaluate('release()')
        p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
        assert p.evaluate('listCalls')==before and not copies.count()
    assert not p.evaluate('window.copyAppeared')
    p.keyboard.press('Tab')
    review = cards.first.locator('.ask-review-tasks')
    assert review.evaluate('''e=>{
        const r=e.getBoundingClientRect()
        return e===document.activeElement && r.height>=44 && r.top>=0 &&
            r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth
    }''')
    p.keyboard.press('Enter')
    assert p.is_hidden('#ask') and p.evaluate("document.activeElement.matches('.task-head button')")
    refresh('normal')
    ask()
    assert not p.locator('.ask-confirm:enabled,.ask-copy').count()
    assert 'earlier listing' in p.inner_text('#ask-task-state')
    refresh('restored')
    ask()
    confirm('board/tasks/org-task0002.json')


def check_shown(case):
    def show(index, folder, number, title):
        card = cards.nth(index)
        card.locator('.ask-confirm').press('Enter')
        copy = card.locator('.ask-copy')
        copy.wait_for()
        result = card.locator('.ask-result')
        assert result.evaluate('e=>e===document.activeElement')
        assert copy.get_attribute('aria-describedby') == result.get_attribute('id')
        assert 'Task not saved' in result.inner_text() and 'not reserved' in result.inner_text()
        assert 'Ask the owner' in result.inner_text()
        assert result.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        p.keyboard.press('Tab')
        assert copy.evaluate('e=>e===document.activeElement')
        path, raw = copy.inner_text().split('\n',1)
        record = json.loads(raw)
        ident = f'org-task{number:04}'
        assert path == f'{folder}/tasks/{ident}.json'
        assert record['id']==ident and record['title']==title

    ask()
    if case=='shownCancel':
        # Closing during the check never displayed a copy.
        p.evaluate('''() => {
            document.querySelector('.ask-confirm').click()
            document.querySelector('.ask-head button').click()
        }''')
        assert not copies.count()
    else:
        if case=='shownReverse':
            p.evaluate('window.second=true')
            ask()
            show(1,'crm',2,'Second draft')
        show(0,'crm',1,'Synthetic review')
    if case=='shownRefresh':
        refresh('one')
        assert 'unavailable' in status.inner_text()
    p.evaluate('window.boardTest=true')
    refresh('normal')
    assert not copies.count() and not p.locator('.is-shown').count()
    p.evaluate('window.second=true')
    ask()
    expired = cards.first.locator('.ask-earlier').inner_text()
    assert ('Text was shown' in expired) == (case!='shownCancel')
    expected = {'shownCancel':1,'shownRefresh':2,'shownReverse':3}[case]
    show(-1,'board',expected,'Second draft')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')


def check_missing_id(case):
    # A successful listing omitted a previously seen task. The new layout
    # proposes the same filename in the other folder.
    p.evaluate('''() => {
        const list = sg.vfs.list
        sg.vfs.list = async prefix => (await list(prefix)).filter(f=>f.path==='manifest.json')
        window.restoreList = () => { sg.vfs.list = list }
    }''')
    press('.task-list summary')
    for _ in range(2):
        refresh('normal')
        assert '0 open tasks' in status.inner_text() and 'Save unverified' in status.inner_text()
    if case=='idLate':
        p.evaluate('window.pause=new Promise(r=>window.release=r);void 0')
        ask(True)
        p.locator('#ask-q').fill('New question')
        p.evaluate('window.release()')
        finished()
        assert p.evaluate("document.activeElement.id==='ask-q' && document.activeElement.value==='New question'")
    else:
        ask()
    assert not cards.count() and not copies.count()
    notice = p.locator('#ask-task-state')
    assert 'earlier listing' in notice.inner_text() and 'Nothing was saved' in notice.inner_text()
    assert 'org-task' not in notice.inner_text()
    assert p.evaluate("!JSON.stringify(window.__crmView).includes('org-task0001')")
    if case=='idLate':
        p.keyboard.press('Shift+Tab')
    review = p.locator('#ask-id-review')
    assert review.get_attribute('aria-describedby')=='ask-task-state'
    assert review.evaluate('''e=>{
        const r=e.getBoundingClientRect()
        return e===document.activeElement && r.height>=44 && r.top>=0 &&
            r.bottom<=innerHeight && r.right<=innerWidth && r.left>=0
    }''')
    p.keyboard.press('Enter')
    assert p.is_hidden('#ask') and p.evaluate("document.activeElement.matches('.task-head button')")
    assert '0 open tasks' in status.inner_text()
    p.evaluate('restoreList()')
    p.keyboard.press('Enter')
    p.locator('.task-head button:enabled').wait_for()
    assert '1 open task' in status.inner_text()
    ask()
    assert notice.is_hidden() and review.is_hidden()
    confirm('board/tasks/org-task0002.json')


def check_stop_resize(stop, phase):
    # Focus alone is insufficient when a short drawer hides the control.
    for height in (320, 220, 844):
        p.set_viewport_size(dict(width=width, height=height))
        p.evaluate('() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))')
        assert stop.evaluate('''e => {
            const r = e.getBoundingClientRect()
            const line = e.previousElementSibling.getBoundingClientRect()
            const drawer = e.closest('#ask')
            return e === document.activeElement && line.top >= 0 && r.top >= 5 &&
                r.height >= 44 && r.bottom <= innerHeight - 5 && r.right <= innerWidth - 5 &&
                getComputedStyle(e).outlineStyle !== 'none' && drawer.scrollWidth <= drawer.clientWidth + 1
        }'''), (phase, width, height)
        if height == 220 and os.getenv('CAPTURE'):
            p.screenshot(path=f'{phase}-{width}-short.png')

def resize_with_focus(control):
    # Focus identity alone can pass while the entire control is off screen.
    for size in (dict(width=1366, height=768), dict(width=width, height=480)):
        p.set_viewport_size(size)
        p.evaluate('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))')
        assert control.evaluate('''e => {
            const r = e.getBoundingClientRect(), panel = document.querySelector('#ask')
            return document.activeElement === e && r.top >= 5 && r.bottom <= innerHeight - 5 &&
                panel.scrollWidth <= panel.clientWidth + 1
        }'''), (width, control.get_attribute('class'), size)

def check_short_drawer(copy):
    # A fixed-height draft can retain focus while both outline edges are clipped.
    # Follow a specific character within the JSON across height-only changes.
    anchor = copy.evaluate_handle('''e => {
        const text = e.firstChild, start = text.data.indexOf('W'.repeat(100))
        if (start < 0) throw Error('Missing long draft')
        const range = document.createRange()
        range.setStart(text, start + 280)
        range.setEnd(text, start + 281)
        e.scrollTop += range.getBoundingClientRect().top - e.getBoundingClientRect().top - 36
        return {range, top: e.scrollTop, y: range.getBoundingClientRect().top - e.getBoundingClientRect().top}
    }''')
    for height in (256, 249, 200, 480):
        p.set_viewport_size(dict(width=width, height=height))
        p.evaluate('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))')
        assert copy.evaluate('''(e, a) => {
            const r = e.getBoundingClientRect(), c = a.range.getBoundingClientRect()
            return document.activeElement === e && r.top >= 5 && r.bottom <= innerHeight - 5 &&
                getComputedStyle(e).outlineStyle !== 'none' && e.scrollWidth <= e.clientWidth + 1 &&
                a.top > 0 && Math.abs(e.scrollTop - a.top) <= 1 && Math.abs(c.top - r.top - a.y) <= 1 &&
                a.range.startContainer === e.firstChild && c.top >= r.top && c.bottom <= r.bottom
        }''', anchor), (width, height)
    anchor.dispose()

    # Shrinking at End should keep both the final field and closing brace
    # readable. Home must release that position on the next shrink.
    for key in ('End', 'Home'):
        copy.evaluate('''e => {
            window.draftScrolled = new Promise(resolve => {
                e.addEventListener('scrollend', () => resolve(true), { once: true })
                setTimeout(() => resolve(false), 3000)
            })
        }''')
        p.keyboard.press(key)
        assert p.evaluate('() => window.draftScrolled'), key
        for height in (200, 480):
            p.set_viewport_size(dict(width=width, height=height))
            p.evaluate('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))')
            assert copy.evaluate('''(e, key) => {
                if (document.activeElement !== e) return false
                if (key === 'Home') return e.scrollTop <= 1
                const text = e.firstChild, start = text.data.lastIndexOf('"by": ')
                if (start < 0 || Math.abs(e.scrollHeight - e.clientHeight - e.scrollTop) > 1) return false
                const range = document.createRange(), box = e.getBoundingClientRect()
                range.setStart(text, start)
                range.setEnd(text, text.length)
                return [...range.getClientRects()].every(r => r.top >= box.top - 1 && r.bottom <= box.bottom + 1)
            }''', key), (width, height, key)

def check(case, ok):
    print(width, case, 'PASS' if ok else 'FAIL', flush=True)
    if not observe:
        assert ok, case

def confirm(expected_path='org-task0002.json'):
    press('.ask-confirm')
    copy = p.locator('.ask-copy').last
    assert expected_path in copy.inner_text()
    if not observe:
        result = p.locator('.ask-result').last
        assert result.evaluate('e=>document.activeElement===e')
        assert 'Task not saved' in result.inner_text()
        p.keyboard.press('Tab')
        assert copy.evaluate('e=>document.activeElement===e')
        assert 'Draft ' in copy.get_attribute('aria-label')
        assert copy.get_attribute('aria-label').endswith(' · Synthetic review')
        assert json.loads(copy.inner_text().split('\n', 1)[1])['title'] == 'Synthetic review'

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    print('Chromium', b.version)
    for width in (390,1366,320):
        for case in ('compare_extra','compare_swap','compare_missing','compare_version','compare_failed','compare_pause','folderFail','mixedUi','mixedBoard','mixedCrm','seenFailure','seenStop','seenOverlap','seenOther','shownRefresh','shownReverse','shownCancel','idReplaced','idMissing','idLate','recheckLeaf','recheckLeafTaken','recheckWalk','recheckFallback','recheckDeep','recheckStop','recheckFinish','recheckClose','recheckBlocked','recheckChanged','recheckEdited','recheckUnreadable','recheckNested','recheckLate','recheckRetained','one','both','listing','missingListing','partialListing','offlineManifest','absentManifest','largeManifest','invalidManifest','arrayManifest','bad','noOwner','held','delayed','changed','nested','recover','interrupted','closePending','closeReady','mixed','sameTitle','longSteps','oversize','directResize','expireButton','expireResult','expireCopy','expireQuestion','expireReview','brief','undated'):
            p = b.new_page(viewport=dict(width=width,height=480 if case in ('oversize', 'directResize') else 844))
            p.set_default_timeout(3000)
            p.route('**/*', lambda route: route.continue_() if route.request.url.startswith('file:') else route.abort())
            errors = []
            p.on('pageerror',lambda e:errors.append(str(e)))
            mixed_root = case in ('mixedUi','mixedBoard','mixedCrm')
            board_test = case.endswith('Manifest') or case.startswith(('recheck','seen','compare_')) or mixed_root
            initial = {'recover':'one', 'folderFail':'folderFail'}.get(case, 'normal')
            p.add_init_script(mock + ';window.boardTest=' + json.dumps(board_test) + ';mode=' + json.dumps(initial))
            if case == 'recheckRetained':
                p.add_init_script("window.retained = true")
            p.goto(source.as_uri())
            if case == 'folderFail':
                check_folder_retry()
                check(case, not errors)
                p.close()
                continue
            p.wait_for_selector('#task-status')
            if source.parent.name=='loader':
                assert p.evaluate('window.__crmUiFrom')=='subvaults/crm-ui/'
            cards = p.locator('.ask-proposal')
            copies = p.locator('.ask-copy')
            status = p.locator('#task-status')
            if mixed_root or case.startswith('compare_'):
                if mixed_root:
                    check_mixed_root(case)
                else:
                    check_folder_comparison(case)
                check(case, not errors)
                p.close()
                continue
            if case.startswith('seen'):
                check_interrupted_id(case)
                check(case, not errors)
                p.close()
                continue
            if case.startswith('shown'):
                check_shown(case)
                check(case, not errors)
                p.close()
                continue
            if case in ('idReplaced','idMissing','idLate'):
                p.evaluate('''() => {
                    window.boardTest = true
                    sg.vfs.list = async () => [{path:'manifest.json'},{path:'crm/tasks/org-task0001.json'}]
                }''')
                refresh('normal')
                if case=='idReplaced':
                    # The next ID is missing while a lower one is present.
                    p.evaluate('''() => {
                        sg.vfs.list = async () => [{path:'manifest.json'},{path:'board/tasks/org-task0002.json'}]
                    }''')
                    refresh('normal')
                    p.evaluate('''() => {
                        sg.vfs.list = async () => [{path:'manifest.json'},{path:'crm/tasks/org-task0001.json'}]
                    }''')
                    refresh('normal')
                    press('nav button[data-view=files]')
                    ask()
                    assert not cards.count() and not copies.count()
                    assert 'earlier listing' in p.inner_text('#ask-task-state')
                    assert p.evaluate("document.activeElement.id==='ask-id-review'")
                    p.keyboard.press('Enter')
                    assert p.is_hidden('#ask') and p.evaluate("document.activeElement.matches('.task-head button')")
                    assert '1 open task' in status.inner_text()
                else:
                    check_missing_id(case)
                assert not errors, errors
                check(case, True)
                p.close()
                continue
            if case=='delayed':
                p.evaluate('window.pause=new Promise(r=>window.release=r);void 0')
            if case == 'brief':
                p.evaluate('''window.proposalFields = {
                    next_step: 'Check <pilot> dates', next_step_due: '2028-02-29',
                    why: 'Compare <b>both</b> offers'
                }''')
            if case == 'recheckEdited':
                press('nav button[data-view=files]')
            ask(case=='delayed')
            if case.startswith('recheck'):
                if case in ('recheckLeaf','recheckLeafTaken'):
                    # A host lists filenames relative to the requested folder.
                    # Keep the original files in crm/ and the active layout in board/.
                    p.evaluate('''taken => {
                        const rows = taken
                            ? [{name:'t-0042.json'}, {name:'t-0043.json'}, {path:'org-task0001.json'}]
                            : [{path:'t-0042.json'}, {path:'t-0043.json'}]
                        const folders = new Map([
                            ['', [{name:'manifest.json'}, {name:'crm/'}]],
                            ['crm/', [{name:'tasks/'}]],
                            ['crm/tasks/', rows]
                        ])
                        sg.vfs.list = async prefix => folders.get(prefix)
                    }''', case=='recheckLeafTaken')
                if case == 'recheckLeaf':
                    confirm('board/tasks/org-task0001.json')
                    refresh('normal')
                    assert '2 open tasks' in status.inner_text()
                    assert p.locator('.task-list summary').count() == 2
                    assert not copies.count()
                elif case in ('recheckWalk','recheckFallback','recheckDeep'):
                    # Retry while one old list call is held. Releasing it must
                    # neither walk another folder nor retry the obsolete root.
                    # Adapted from Dev round 43. The root is itself one listing.
                    sequence = ['', 'crm/', 'crm/tasks/']
                    held = {'recheckFallback': 0, 'recheckWalk': 1, 'recheckDeep': 2}[case]
                    p.evaluate('''holdAt => {
                        const tree = new Map([
                            ['', [{name:'manifest.json'}, {name:'crm',dir:true}]],
                            ['crm/', [{name:'tasks',dir:true}]],
                            ['crm/tasks/', [{name:'t-0042.json'}, {name:'t-0043.json'}]]
                        ])
                        window.listCalls = []
                        let first = true
                        sg.vfs.list = async prefix => {
                            listCalls.push(prefix)
                            if (first && prefix === holdAt) {
                                first = false
                                await new Promise(resolve => window.releaseOld = resolve)
                                if (!holdAt) throw Error('obsolete synthetic listing')
                            }
                            return tree.get(prefix)
                        }
                    }''', sequence[held])
                    press('.ask-confirm')
                    p.wait_for_function("typeof window.releaseOld === 'function'")
                    assert not copies.count()
                    p.keyboard.press('Tab')
                    line = cards.first.locator('.ask-check-progress')
                    meter = line.locator('progress')
                    label = ['Listing folders…', '1 folder listed', '2 folders listed'][held]
                    assert line.inner_text() == label and meter.get_attribute('value') is None
                    assert meter.get_attribute('aria-label') == (
                        f'Draft 1 · {label}' if held else 'Listing folders for Draft 1')
                    check_stop_resize(cards.first.locator('.ask-check-stop'), case)
                    p.keyboard.press('Space')
                    assert cards.first.locator('.ask-confirm').evaluate('e => e === document.activeElement && !e.disabled')
                    p.keyboard.press('Enter')
                    copies.first.wait_for()
                    before = copies.first.text_content()
                    calls = p.evaluate('listCalls.slice()')
                    assert calls == sequence[:held + 1] + sequence
                    p.evaluate('window.releaseOld()')
                    p.evaluate('new Promise(done => requestAnimationFrame(() => done(true)))')
                    assert p.evaluate('listCalls.slice()') == calls
                    assert copies.count() == 1 and copies.first.text_content() == before
                    assert '2 open tasks' in status.inner_text()
                elif case in ('recheckStop', 'recheckFinish', 'recheckClose'):
                    # Stop a single read-only check, then retry before it settles.
                    p.evaluate('''() => {
                        const read = sg.vfs.readText
                        window.releases = []
                        sg.vfs.readText = async path => {
                            if (path.endsWith('/t-0043.json'))
                                await new Promise((resolve, reject) => releases.push({resolve, reject}))
                            return read(path)
                        }
                    }''')
                    press('.ask-confirm')
                    result = cards.first.locator('.ask-result')
                    meter = cards.first.get_by_role('progressbar', name='Checking files for Draft 1')
                    stop = cards.first.get_by_role('button', name='Stop checking · Draft 1', exact=True)
                    p.wait_for_function('releases.length === 1 && document.querySelector(".ask-check-progress progress")?.value === 2')
                    assert meter.evaluate('e => e.max === 3') and not copies.count()
                    assert result.evaluate('e => e === document.activeElement')
                    p.keyboard.press('Tab')
                    assert stop.evaluate('''e => {
                        const r=e.getBoundingClientRect()
                        return e === document.activeElement && r.height >= 44 && r.top >= 0 &&
                          r.bottom <= innerHeight && r.right <= innerWidth && getComputedStyle(e).outlineStyle !== 'none'
                    }''')
                    if case == 'recheckStop':
                        assert meter.get_attribute('aria-valuetext') == '2 of 3 checked'
                        check_stop_resize(stop, case)
                    if os.getenv('CAPTURE') and case == 'recheckStop':
                        p.screenshot(path=f'checking-{width}.png')
                    if case == 'recheckClose':
                        p.keyboard.press('Escape')
                        assert p.evaluate("document.activeElement.id === 'ask-toggle'")
                        p.evaluate("releases[0].resolve()")
                        p.keyboard.press('Enter')
                        assert 'dismissed' in result.inner_text() and not copies.count()
                        assert not cards.first.locator('.ask-check-stop, progress').count()
                    else:
                        if case == 'recheckStop':
                            p.keyboard.press('Space')
                            assert 'Check stopped' in result.inner_text() and not copies.count()
                            assert cards.first.locator('.ask-confirm').evaluate('e => e === document.activeElement && !e.disabled')
                            assert not cards.first.locator('.ask-check-stop, progress').count()
                            p.keyboard.press('Enter')
                            p.wait_for_function('releases.length === 2')
                            p.evaluate("releases[0].reject(Error('obsolete synthetic failure'))")
                            p.evaluate('new Promise(resolve => requestAnimationFrame(() => resolve(true)))')
                            assert stop.is_visible() and '2 open tasks' in status.inner_text()
                            assert not copies.count() and not p.is_visible('#ask-task-state')
                        p.evaluate("releases.at(-1).resolve()")
                        copies.first.wait_for()
                        assert not cards.first.locator('.ask-check-stop, progress').count()
                        assert result.evaluate('e => e === document.activeElement')
                        p.keyboard.press('Tab')
                        assert copies.first.evaluate('e => e === document.activeElement')
                        assert copies.count() == 1 and 'Task not saved' in result.inner_text()
                elif case == 'recheckRetained':
                    # Older allocators suggest a retained Restore ID. Block
                    # that card before it exposes an occupied destination.
                    if not cards.count():
                        assert 'earlier listing' in p.inner_text('#ask-task-state')
                        assert p.is_visible('#ask-id-review')
                        assert not copies.count() and '2 open tasks' in status.inner_text()
                    else:
                        confirm('board/tasks/org-task0002.json')
                elif case == 'recheckLate':
                    p.evaluate('''() => {
                        const read = sg.vfs.readText
                        sg.vfs.readText = async path => {
                            if (path !== 'manifest.json') return read(path)
                            sg.vfs.readText = read
                            await new Promise(resolve => window.release = resolve)
                            throw Error('synthetic-host-detail')
                        }
                    }''')
                    press('.ask-confirm')
                    p.wait_for_function("typeof window.release === 'function'")
                    assert 'Checking task files' in cards.first.locator('.ask-result').inner_text()
                    refresh('changed')
                    ask()
                    confirm()
                    before = copies.first.text_content()
                    p.evaluate('window.release()')
                    p.evaluate('new Promise(done => requestAnimationFrame(() => done(true)))')
                    assert copies.count() == 1 and copies.first.text_content() == before
                    assert '3 open tasks' in status.inner_text() and not p.is_visible('#ask-task-state')
                elif case == 'recheckNested':
                    p.evaluate("window.mode='nested'")
                    confirm('board/tasks/org-task0001.json')
                else:
                    mode, reason = {
                        'recheckLeafTaken': ('changed', 'ID is now in use'),
                        'recheckChanged': ('changed', 'ID is now in use'),
                        'recheckEdited': ('edited', 'manifest changed'),
                        'recheckBlocked': ('one', 'could not be checked'),
                        'recheckUnreadable': ('one', 'could not be checked'),
                    }[case]
                    if case in ('recheckUnreadable','recheckBlocked'):
                        confirm('board/tasks/org-task0001.json')
                        ask()
                    if case == 'recheckBlocked':
                        # Hold the second task until a new draft is visible.
                        p.evaluate('''() => {
                            const read = sg.vfs.readText
                            sg.vfs.readText = async path => {
                                if (!path.endsWith('/t-0043.json')) return read(path)
                                sg.vfs.readText = read
                                await new Promise(resolve => window.release = resolve)
                                throw Error('synthetic-host-detail')
                            }
                        }''')
                    p.evaluate('m => window.mode=m', mode)
                    press('.ask-confirm')
                    notice = cards.last.locator('.ask-earlier')
                    assert reason in notice.inner_text() and 'Nothing was saved' in notice.inner_text()
                    assert notice.evaluate('e => e === document.activeElement')
                    assert not copies.count() and not p.locator('.task-list summary').count()
                    p.keyboard.press('Tab')
                    review = cards.last.get_by_role('button', name='Go to Refresh tasks', exact=True)
                    assert review.evaluate('''e => {
                        const r=e.getBoundingClientRect()
                        return e === document.activeElement && r.height >= 44 &&
                            r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth
                    }''')
                    if os.getenv('CAPTURE'):
                        p.screenshot(path=f'{case}-{width}.png')
                    p.keyboard.press('Enter')
                    assert p.is_hidden('#ask') and 'unavailable' in status.inner_text()
                    assert p.locator('.task-head button').evaluate('e => e === document.activeElement')
                    if mode == 'one':
                        p.evaluate("window.mode='normal'")
                    p.keyboard.press('Enter')
                    p.locator('.task-head button:enabled').wait_for()
                    assert 'open tasks' in status.inner_text()
                    if case == 'recheckLeafTaken':
                        assert '3 open tasks' in status.inner_text()
                    ask()
                    # A competing 0001 or copy text already shown for 0001
                    # advances the number. An edited file alone does not.
                    advance = mode == 'changed' or case in ('recheckUnreadable','recheckBlocked')
                    confirm('board/tasks/org-task0002.json' if advance else 'board/tasks/org-task0001.json')
                    if case == 'recheckBlocked':
                        assert copies.count() == 1
                        before = copies.first.text_content()
                        p.evaluate('window.release()')
                        p.evaluate('new Promise(done => requestAnimationFrame(() => done(true)))')
                        assert copies.count() == 1 and copies.first.text_content() == before
                        assert '2 open tasks' in status.inner_text()
                        assert 'synthetic-host-detail' not in p.locator('body').inner_text()
                check(case, not errors)
                p.close()
                continue
            if case in ('brief','undated'):
                assert p.evaluate("document.activeElement.id === 'ask-q'")
                card = cards.first
                brief = card.locator('.ask-brief')
                assert brief.locator('h3').inner_text() == 'Synthetic review'
                assert 'Owner Dev' in brief.inner_text()
                assert 'ID not reserved' in brief.inner_text()
                assert 'next free number' not in card.text_content()
                assert 'Confirm shows text' not in card.text_content()
                if case == 'brief':
                    assert brief.locator('time').get_attribute('datetime') == '2028-02-29'
                    assert 'Due 29 Feb 2028' in brief.inner_text()
                    assert 'Check <pilot> dates' in brief.inner_text()
                else:
                    assert 'No step proposed' in brief.inner_text()
                    assert 'No date proposed' in brief.inner_text()
                    assert not brief.locator('time').count()
                summary = brief.locator('summary')
                assert summary.get_attribute('aria-label') == 'Draft source and stage · Draft 1'
                summary.focus()
                p.keyboard.press('Enter')
                assert 'Drafted by Design' in brief.inner_text()
                if case == 'brief':
                    assert 'Compare <b>both</b> offers' in brief.inner_text()
                    assert not brief.locator('b, pilot').count()
                assert brief.evaluate('e => e.scrollWidth <= e.clientWidth + 1')
                p.keyboard.press('Tab')
                assert card.locator('.ask-confirm').evaluate('e => e === document.activeElement')
                if os.getenv('CAPTURE'):
                    p.screenshot(path=f'{case}-{width}.png')
                p.keyboard.press('Enter')
                copies.first.wait_for()
                assert 'active and deleted' in card.locator('.ask-result').inner_text()
                p.keyboard.press('Tab')
                assert copies.first.evaluate('e => e === document.activeElement')
                path, raw = copies.first.inner_text().split('\n', 1)
                assert path == brief.locator('code').inner_text()
                record = json.loads(raw)
                assert record['owner'] == 'Dev' and record['title'] == 'Synthetic review'
                if case == 'brief':
                    assert record['next_step_due'] == '2028-02-29' and record['next_step'] == 'Check <pilot> dates'
                else:
                    assert 'next_step_due' not in record and 'next_step' not in record
                check(case, not errors)
                p.close()
                continue
            if case.startswith('expire'):
                target = cards.first.locator('.ask-confirm')
                if case in ('expireCopy', 'expireResult'):
                    confirm('org-task0001.json')
                    target = copies.first
                    if case == 'expireResult':
                        target = cards.first.locator('.ask-result')
                elif case == 'expireQuestion':
                    target = p.locator('#ask-q')
                elif case == 'expireReview':
                    ask()
                    press('.ask-confirm')
                    copies.last.wait_for()
                    p.evaluate('''() => {
                        document.querySelector('.ask-confirm').click()
                        document.querySelector('.ask-head button').click()
                    }''')
                    p.keyboard.press('Enter')
                    target = p.locator('#ask-review-copy')
                target.focus()
                assert target.evaluate('e => e === document.activeElement')
                # Trigger refresh without moving focus from the open drawer.
                p.evaluate("document.querySelector('.task-head button').click()")
                p.locator('.task-head button:enabled').wait_for()
                expected = p.locator('#ask-q') if case in ('expireReview', 'expireQuestion') else cards.first.locator('.ask-earlier')
                assert expected.evaluate('''e => {
                    const r = e.getBoundingClientRect()
                    return e === document.activeElement && r.top >= 0 && r.bottom <= innerHeight
                }'''), case
                assert not copies.count() and not p.locator('#ask-review-copy').count()
                if os.getenv('CAPTURE') and case == 'expireCopy':
                    p.screenshot(path=f'expired-{width}.png')
                p.keyboard.press('Escape')
                assert p.evaluate("document.activeElement.id === 'ask-toggle'")
                check(case, not errors)
                p.close()
                continue
            if board_test:
                assert 'board/tasks/org-task0001.json' in cards.first.inner_text()
                refresh(case)
                assert 'manifest.json' in status.inner_text() and 'unavailable' in status.inner_text()
                assert 'synthetic-host-detail' not in p.inner_text('body')
                assert not p.locator('.task-list details').count()
                assert 'Orchard' in p.inner_text('#title')
                assert p.locator('.task-head button').evaluate('e => e === document.activeElement')
                if os.getenv('CAPTURE') and case=='offlineManifest':
                    p.locator('.task-panel').screenshot(path=f'manifest-{width}.png')
                ask()
                assert 'verify the draft folder' in p.inner_text('#ask-task-state')
                assert cards.count()==1 and not copies.count() and not p.locator('.ask-confirm:enabled').count()
                refresh('normal')
                assert '2 open tasks' in status.inner_text()
                ask()
                assert not p.is_visible('#ask-task-state')
                confirm('board/tasks/org-task0001.json')
                check(case, not errors)
                p.close()
                continue
            if case == 'directResize':
                confirm('org-task0001.json')
                copy = copies.first
                before = copy.text_content()
                def resize(height):
                    p.set_viewport_size(dict(width=width, height=height))
                    p.evaluate('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))')

                def shrink_under(target):
                    # Park focus near the bottom, then measure before any more keys.
                    resize(480)
                    height = target.evaluate('''e => {
                        const panel = document.querySelector('#ask')
                        panel.scrollTop += e.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom + 12
                        return e.getBoundingClientRect().height
                    }''')
                    resize(300)
                    return target.evaluate('''(e, height) => {
                        const r = e.getBoundingClientRect()
                        const panel = document.querySelector('#ask').getBoundingClientRect()
                        return document.activeElement === e && r.height === height &&
                            r.top >= panel.top + 5 && r.bottom <= panel.bottom - 5 &&
                            getComputedStyle(e).outlineStyle !== 'none'
                    }''', height)

                visible = shrink_under(copy)
                if not observe:
                    for label in ('Read aloud', 'Replay', 'Export the log'):
                        p.keyboard.press('Tab')
                        action = p.get_by_role('button', name=label, exact=True)
                        assert shrink_under(action), label
                        assert action.evaluate('e => e.getBoundingClientRect().height >= 44')
                        assert copy.evaluate('e => e.scrollTop <= 1')
                    for _ in range(3):
                        p.keyboard.press('Shift+Tab')
                    assert copy.evaluate('e => document.activeElement === e')
                check(case, visible and copy.evaluate('e => e.scrollTop <= 1') and copy.text_content() == before)
                assert not errors, errors
                p.close()
                continue
            if case in ('sameTitle', 'longSteps', 'oversize') and not observe:
                steps = ('Check dates', 'Send agenda', 'Reserve room')
                prefix = 'Before confirming the next date for the pilot, arrange a review on '
                if case == 'longSteps':
                    steps = ('Monday', 'Tuesday', 'Wednesday')
                if case == 'oversize':
                    steps = ('Review',) * 3
                    full_step = 'Review ' + 'W' * 720 + ' [hidden]'
                for step in steps:
                    if case == 'oversize':
                        step = full_step
                    if case == 'longSteps':
                        step = prefix + step + ' with the team and circulate the agreed agenda before the meeting.'
                    p.evaluate('s => window.step = s', step)
                    ask()
                # Confirm in reverse order. Dismiss the unfinished first card.
                for index in (3, 2, 1):
                    cards.nth(index).locator('.ask-confirm').press('Enter')
                before = copies.all_text_contents()
                p.evaluate('''() => {
                    document.querySelector('.ask-confirm').click()
                    document.querySelector('.ask-head button').click()
                }''')
                p.keyboard.press('Enter')
                choices = p.locator('.ask-copy-choices button:not(.ask-full-steps)')
                assert choices.count() == 3
                step_toggle = p.locator('.ask-full-steps')
                assert step_toggle.count() == int(case != 'sameTitle')
                for i, step in enumerate(reversed(steps)):
                    p.locator('#ask-q').focus()
                    for _ in range(i + 1):
                        p.keyboard.press('Tab')
                    if i == 2:
                        assert p.evaluate('document.activeElement.tagName') == 'SUMMARY'
                        p.keyboard.press('Enter')
                        p.keyboard.press('Tab')
                    assert choices.nth(i).evaluate('e => e === document.activeElement')
                    assert step in choices.nth(i).inner_text()
                    if case == 'oversize' and i == 2:
                        p.keyboard.press('Tab')
                        p.keyboard.press('Enter')
                        for j, button in enumerate(choices.all()):
                            assert f'Draft {4 - j} ' in button.inner_text()
                            description = button.get_attribute('aria-describedby')
                            assert description and p.locator('#' + description).inner_text() == 'Next step · ' + full_step
                        p.keyboard.press('Shift+Tab')
                    if case == 'longSteps' and i == 2:
                        p.keyboard.press('Tab')
                        for key, full in [('Enter', True), ('Space', False)]:
                            p.keyboard.press(key)
                            assert step_toggle.evaluate('''e => {
                                const r = e.getBoundingClientRect()
                                return document.activeElement === e && r.top >= 5 && r.bottom <= innerHeight - 5
                            }''')
                            assert step_toggle.get_attribute('aria-expanded') == str(full).lower()
                            for j, day in enumerate(steps):
                                assert (prefix + day in choices.nth(2 - j).inner_text()) == full
                                assert (prefix + day in copies.nth(j).get_attribute('aria-label')) == full
                        p.keyboard.press('Shift+Tab')
                    p.keyboard.press('Enter')
                    target = copies.nth(2 - i)
                    assert target.evaluate('e => e === document.activeElement')
                    assert step in target.get_attribute('aria-label')
                    assert f'Draft {4 - i} ' in target.get_attribute('aria-label')
                    assert target.text_content() == before[2 - i]
                    # Cover both compact and expanded copies, including a grouped choice.
                    resize = case == 'oversize' and width < 600 and i in (0, 2)
                    if case == 'oversize' and i in (0, 2):
                        check_short_drawer(target)
                    if resize:
                        resize_with_focus(target)
                    p.keyboard.press('Tab')
                    assert p.evaluate("document.activeElement.matches('.ask-back-to-drafts')")
                    if resize:
                        resize_with_focus(p.locator('.ask-back-to-drafts'))
                    if case != 'sameTitle' and i == 2:
                        p.locator('.ask-copy-choices details').evaluate('e => e.open = false')
                    p.keyboard.press('Enter')
                    assert choices.nth(i).evaluate('e => e === document.activeElement')
                if case == 'oversize':
                    assert choices.last.evaluate('''e => {
                        const r = e.getBoundingClientRect(), panel = document.querySelector('#ask')
                        return Math.min(r.top, innerHeight - r.bottom, r.left, innerWidth - r.right) >= 5 &&
                            panel.scrollWidth <= panel.clientWidth + 1
                    }''')
                    assert copies.all_text_contents() == before
                    p.keyboard.press('Tab')
                    p.keyboard.press('Space')
                    assert not p.locator('.ask-step-detail,.ask-copy-choices [aria-describedby]').count()
                    p.keyboard.press('Enter')
                    assert p.locator('.ask-step-detail').count() == 3
                refresh('one')
                assert not p.locator('.ask-step-detail').count()
                assert not copies.count() and not choices.count()
                assert not p.locator('.ask-back-to-drafts').count()
                assert not errors, errors
                check(case, True)
                p.close()
                continue
            if case == 'mixed' and not observe:
                # Prepare two cards. Finish the second, then close in the same
                # turn as the first confirmation, before its callback resolves.
                p.evaluate("window.second = true")
                ask()
                press('.ask-confirm')
                ready = copies.last.inner_text()
                assert json.loads(ready.split('\n', 1)[1])['title'] == 'Second draft'
                p.evaluate('''() => {
                    document.querySelector('.ask-confirm').click()
                    document.querySelector('.ask-head button').click()
                }''')
                p.keyboard.press('Enter')
                assert p.evaluate('document.activeElement.id') == 'ask-q'
                assert 'Second draft' in p.inner_text('#ask-copy-notice')
                p.keyboard.press('Tab')
                assert p.evaluate('document.activeElement.id') == 'ask-review-copy'
                p.keyboard.press('Enter')
                assert copies.count() == 1 and copies.first.inner_text() == ready
                assert copies.first.evaluate('e=>document.activeElement===e')
                refresh('normal')
                assert not copies.count() and p.locator('#ask-review-copy').is_hidden()
                assert not p.text_content('#ask-copy-notice')
                assert not errors, errors
                check(case, True)
                p.close()
                continue
            if case in ('closePending', 'closeReady'):
                if case == 'closePending':
                    # Close in the same turn, before the async copy callback resolves.
                    p.evaluate('''() => {
                        document.querySelector('.ask-confirm').click()
                        document.querySelector('.ask-head button').click()
                    }''')
                else:
                    press('.ask-confirm')
                    copies.last.wait_for()
                    press('.ask-head button')
                assert p.evaluate('document.activeElement.id') == 'ask-toggle'
                p.keyboard.press('Enter')
                assert p.evaluate('document.activeElement.id') == 'ask-q'
                notice = p.locator('#ask-copy-notice')
                if case == 'closePending':
                    assert notice.is_visible()
                    assert p.locator('#ask-q').get_attribute('aria-describedby') == 'ask-copy-notice'
                    assert 'dismissed' in cards.first.inner_text() and not copies.count()
                else:
                    assert copies.count() == 1 and notice.is_hidden()
                refresh('normal')
                assert p.locator('#ask-q').get_attribute('aria-describedby') is None
                assert not copies.count() and 'Earlier proposal' in cards.first.text_content()
                assert not errors, errors
                check(case, True)
                p.close()
                continue
            if case == 'nested' and not observe:
                assert cards.first.get_by_role('button', name='Show draft text · Draft 1', exact=True).is_visible()
                assert 'Draft 1 · Not saved' in cards.first.inner_text()
                assert 'Drafted by draft_board_item: Test (copy only, nothing saved)' in p.locator('.ask-steps').inner_text()
                dismiss = cards.first.get_by_role('button', name='Dismiss · Draft 1', exact=True)
                dismiss.focus()
                if os.getenv('CAPTURE'):
                    p.screenshot(path=f'draft-{width}.png')
                p.keyboard.press('Enter')
                assert 'Nothing was saved' in cards.first.inner_text()
                assert p.locator('.ask-result').last.evaluate('e=>document.activeElement===e')
                assert not copies.count()
            if case in ('held','interrupted'):
                p.evaluate('window.gate=new Promise(r=>window.resume=r);void 0')
            refresh('held' if case=='interrupted' else 'changed' if case in ('delayed','recover') else case)
            if case=='delayed':
                p.evaluate('window.release()')
                toggle()
                finished()
                check(case,cards.count()==0)
            elif case in ('recover','changed'):
                ask()
                ok = cards.count() > 0 and 'org-task0002.json' in cards.last.inner_text()
                check(case,ok)
                if ok:
                    confirm()
                    refresh('one')
                    if not observe:
                        assert not copies.count()
            elif case=='nested':
                check(case,'2 open tasks' in status.inner_text() and p.evaluate('V.tasks.length')==2)
            else:
                if case=='interrupted':
                    press('nav button[data-view=overview]')
                    p.evaluate('window.resume()')
                toggle()
                if p.locator('.ask-confirm:enabled').count():
                    press('.ask-confirm:enabled')
                ask()
                ok = not copies.count() and cards.count()==1 and not p.locator('.ask-confirm:enabled').count()
                check(case,ok and (case=='held' or 'unavailable' in status.inner_text()))
                if not observe:
                    assert 'Earlier' in cards.first.inner_text()
                    assert p.is_visible('#ask-task-state')
                    p.keyboard.press('Escape')
                    assert p.evaluate('document.activeElement.id')=='ask-toggle'
                    p.keyboard.press('Enter')
                    assert p.evaluate('document.activeElement.id')=='ask-q'
                    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("#ask").scrollWidth<=document.querySelector("#ask").clientWidth')
                    if case=='one' and os.getenv('CAPTURE'):
                        cards.first.screenshot(path=f'earlier-{width}.png')
                    if case=='held':
                        p.evaluate('window.resume()')
                    refresh('changed')
                    ask()
                    assert not p.is_visible('#ask-task-state')
                    confirm()
            assert not errors, errors
            p.close()
