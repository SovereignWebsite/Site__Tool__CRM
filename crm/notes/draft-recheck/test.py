"""Run beside review.html with Python Playwright. Pass replay.html to reproduce the baseline."""
from pathlib import Path
import json, os, sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
baseline = len(sys.argv) > 1
page = root / (sys.argv[1] if baseline else "review.html")
fixture = json.loads(page.read_text().split('id="example">')[1].split('</script>')[0])
agenda = fixture['files'][fixture['links'][1]['draft']]


def go(label):
    for _ in range(22):
        if p.evaluate('document.activeElement.innerText') == label:
            break
        p.keyboard.press('Tab')
    else:
        raise AssertionError((label, p.inner_text('main')))
    y = p.evaluate('scrollY')
    p.keyboard.press('Enter')
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    return y


def returned(label, y):
    go('← Back')
    assert p.evaluate('[document.activeElement.innerText,scrollY]') == [label, y]


def run(change, action, view='Today'):
    p.add_init_script('window.record = ' + json.dumps(fixture) + '''
    window.calls = 0
    window.syntheticParent = {snapshot: async () => {
        calls++
        if (window.offline) throw Error('unavailable')
        if (window.delay) await new Promise(resolve => window.release = resolve)
        return structuredClone(record)
    }}''')
    p.goto(page.as_uri())
    p.wait_for_selector('article')
    go(view)
    y = go('Open t-0043')
    assert 'Next · Review lead' in p.inner_text('main')
    if action == 'mark':
        z = go('Inspect draft')
        assert p.inner_text('.paper') == agenda
    p.evaluate({
        'dataset': """record.dataset='Harbour'; record.files[record.links[1].draft]='Harbour agenda'""",
        'revision': """record.links[1].revision='r5'; record.files[record.links[1].draft]='New agenda'""",
        'offline': 'window.offline=true',
        'delay': 'window.delay=true',
        'stable': 'void 0'
    }[change])
    go('Inspect draft' if action == 'inspect' else 'Mark as read')
    calls = p.evaluate('calls')
    if baseline:
        assert calls == 1 and p.inner_text('.paper') == agenda
        if action == 'inspect':
            go('Mark as read')
        assert 'Mark as unread' in p.inner_text('main')
        go('← Back')
        returned('Open t-0043', y)
        assert p.locator('i').all_inner_texts() == ['Unread', 'Read']
        print(width, change, action, 'STALE original marked, only one snapshot')
        return
    assert calls == (2 if action == 'inspect' else 3)
    if change == 'delay':
        assert not p.is_visible('.paper')
        go('← Back')
        p.evaluate('release()')
        assert not p.is_visible('.paper') and p.evaluate('read.size') == 0
    elif change == 'stable':
        assert 'Mark as unread' in p.inner_text('main')
        returned('Inspect draft', z)
        returned('Open t-0043', y)
        assert p.locator('i').all_inner_texts() == ['Unread', 'Read']
        assert '2 open tasks' in p.inner_text('main')
    else:
        assert 'Draft hidden' in p.inner_text('main')
        assert not p.locator('.paper').count() and p.evaluate('read.size') == 0
        if change == 'revision' and action == 'mark':
            p.screenshot(path=f'blocked-{width}.png', full_page=True)
        if change == 'offline':
            go('Refresh tasks')
            assert 'unavailable' in p.inner_text('#notice')
            p.evaluate('window.offline=false')
        go('Refresh tasks')
        assert p.evaluate('document.activeElement.id') == 'open-t-0043'
        assert p.locator('i').all_inner_texts() == ['Unread', 'Unread']
        assert '2 open tasks' in p.inner_text('main')
        go('Open t-0043')
        go('Inspect draft')
        assert p.inner_text('.paper') == p.evaluate('record.files[record.links[1].draft]')
    print(width, view, change, action, 'PASS')


def check_read_agenda(change):
    p.add_init_script('window.record = ' + json.dumps(fixture) + """
    window.syntheticParent = {snapshot: async () => {
        if (window.offline) throw Error('offline')
        return record
    }}""")
    p.goto(page.as_uri())
    p.wait_for_selector('article')
    go('Open t-0043')
    go('Inspect draft')
    go('Mark as read')
    if change == 'unchanged':
        # Force recovery without changing the selected text or revision.
        p.evaluate('window.offline=true')
    if change.startswith('edited'):
        p.evaluate("record.files[record.links[1].draft]='Move the review to Friday?'")
    if change.endswith('r5'):
        p.evaluate("record.links[1].revision='r5'")
    go('Mark as unread')
    assert 'Draft hidden' in p.inner_text('main') and not p.locator('.paper').count()
    p.evaluate('window.offline=false')
    go('Refresh tasks')
    assert p.evaluate('document.activeElement.id') == 'open-t-0043'
    assert not p.locator('.paper').count() and '2 open tasks' in p.inner_text('main')
    if change == 'edited r4':
        assert 'Text changed under r4' in p.inner_text('#notice')
    unchanged = change == 'unchanged'
    assert p.locator('i').all_inner_texts() == ['Unread', 'Read' if unchanged else 'Unread']
    y = go('Open t-0043')
    z = go('Inspect draft')
    assert p.inner_text('.paper') == p.evaluate('record.files[record.links[1].draft]')
    go('Mark as unread' if unchanged else 'Mark as read')
    returned('Inspect draft', z)
    returned('Open t-0043', y)
    assert p.locator('i').all_inner_texts() == ['Unread', 'Unread' if unchanged else 'Read']
    print(width, 'previously read agenda', change, 'PASS')


def check_listing(case, startup=False):
    p.add_init_script('window.fixture = ' + json.dumps(fixture) + """
    window.mode = 'normal'
    window.syntheticParent = {snapshot: async () => {
        if (window.startPartial) return {dataset:fixture.dataset, links:fixture.links, files:{}}
        const copy = structuredClone(fixture)
        switch (mode) {
          case 'failed': throw Error('offline')
          case 'no files': copy.files = {}; break
          case 'no evidence': copy.files = {}; copy.links = []; break
          case 'complete empty': return {dataset:copy.dataset, links:[], files:{}, complete:true}
          case 'one missing': delete copy.files['crm/tasks/t-0042.json']; break
          case 'partial': copy.complete = false; break
        }
        return copy
    }}""")
    if startup:
        p.add_init_script("window.startPartial=true")
    p.goto(page.as_uri())
    p.wait_for_selector('article')
    if startup:
        assert 'Tasks unavailable' in p.inner_text('main')
        assert '0 open tasks' not in p.inner_text('main')
        p.evaluate('window.startPartial=false')
        go('Refresh tasks')
        assert '2 open tasks' in p.inner_text('main')
        print(width, 'partial startup retry PASS')
        return
    for action in ['Open t-0043', 'Inspect draft', 'Mark as read']:
        go(action)
    p.evaluate("mode='failed'")
    go('Mark as unread')
    assert 'Draft hidden' in p.inner_text('main')
    p.evaluate('c=>window.mode=c', case)
    go('Refresh tasks')
    assert not p.locator('.paper').count()
    main = p.inner_text('main')
    retry = p.get_by_role('button',name='Refresh tasks')
    if case in ('no files', 'complete empty'):
        p.screenshot(path=str(page.parent / (case.replace(' ','-')+f'-{width}.png')),full_page=True)
    if case == 'complete empty':
        assert '0 open tasks' in main
        assert 'no longer listed' not in p.inner_text('#notice')
        p.evaluate("mode='normal'")
        go('Refresh tasks')
        assert p.locator('i').all_inner_texts()==['Unread','Read']
        print(width, case, 'zero and reconnect PASS')
        return
    assert retry.count() == 1
    assert 'unavailable' in p.inner_text('#notice').lower()
    assert p.get_attribute('#notice','role')=='status'
    assert 'open tasks' not in main and 'Draft hidden' in main
    assert retry.evaluate('b => b === document.activeElement')
    p.evaluate("mode='normal'")
    go('Refresh tasks')
    assert p.evaluate('document.activeElement.id')=='open-t-0043'
    assert not p.locator('.paper').count()
    assert p.locator('i').all_inner_texts()==['Unread','Read']
    assert '2 open tasks' in p.inner_text('main')
    go('Open t-0043')
    go('Inspect draft')
    assert 'Mark as unread' in p.inner_text('main')
    print(width,case,'hidden, status, retry, focus, sibling unread, agenda read PASS')


def check_first_load(dataset, case):
    p.add_init_script('window.source = ' + json.dumps({**fixture,'dataset':dataset}) +
                      ';window.mode = '+json.dumps(case)+"""
    window.syntheticParent = {snapshot:async()=>{
        const d=structuredClone(source)
        if (mode==='omitted' || mode==='single') {
            const link=d.links.shift()
            delete d.files['crm/tasks/'+link.task+'.json']
            delete d.files[link.draft]
        }
        if (mode==='complete' || mode==='single') d.complete=true
        if (mode==='partial') d.complete=false
        return d
    }}""")
    p.goto(page.as_uri())
    p.wait_for_selector('article')
    blocked = case in ('omitted','partial') or (dataset=='Meadow' and case=='unknown')
    retry=p.get_by_role('button',name='Refresh tasks')
    if case=='omitted' and dataset=='Orchard':
        p.screenshot(path=f'first-{width}.png',full_page=True)
    if blocked:
        assert retry.count() == 1
        assert 'unavailable' in p.inner_text('#notice').lower()
        assert p.get_attribute('#notice','role')=='status'
        assert 'open tasks' not in p.inner_text('main')
        assert not p.locator('.paper,[id^="open-t-"]').count()
        assert retry.evaluate('b=>b===document.activeElement')
        p.evaluate("mode='complete'")
        go('Refresh tasks')
    ids=['t-0043'] if case=='single' else ['t-0042','t-0043']
    assert p.locator('i').all_inner_texts()==['Unread']*len(ids)
    expected = '1 open task' if case == 'single' else '2 open tasks'
    assert expected in p.inner_text('main').splitlines()
    for task in ids:
        go('Open '+task)
        assert task in p.inner_text('main')
        go('Inspect draft')
        link=next(x for x in fixture['links'] if x['task']==task)
        assert p.inner_text('.paper')==fixture['files'][link['draft']]
        go('← Back')
        go('← Back')
        assert p.evaluate('document.activeElement.id')=='open-'+task
    print(width,dataset,case,'opened',*ids,'PASS')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    print('Chromium', browser.version)
    for width in [390, 1366]:
        cases = [(c, a, 'Today') for c in ['dataset', 'revision', 'offline']
                 for a in ['inspect', 'mark']]
        if not baseline:
            cases += [('stable', 'mark', v) for v in ['Today', 'Board', 'Organisation']]
            cases += [('delay', a, 'Today') for a in ['inspect', 'mark']]
        if not baseline:
            for dataset in ('Orchard', 'Meadow'):
                for scenario in ('omitted', 'unknown', 'partial', 'single', 'complete'):
                    p = browser.new_page(viewport=dict(width=width, height=844 if width == 390 else 900))
                    p.set_default_timeout(2500)
                    check_first_load(dataset, scenario)
                    p.close()
            for case in ('failed','no files','complete empty','no evidence','one missing','partial','startup'):
                p = browser.new_page(viewport=dict(width=width, height=844 if width == 390 else 900))
                p.set_default_timeout(2400)
                check_listing(case, startup=case == 'startup')
                p.close()
            for change in ('unchanged', 'edited r4', 'edited r5', 'same text r5'):
                p = browser.new_page(viewport=dict(width=width, height=844 if width == 390 else 900))
                check_read_agenda(change)
                p.close()
        for case in cases:
            p = browser.new_page(viewport=dict(width=width, height=844 if width == 390 else 900))
            p.set_default_timeout(1800)
            run(*case)
            p.close()
    if not baseline:
        for width in (320, 390, 1366):
            p = browser.new_page(viewport=dict(width=width, height=844))
            p.goto(page.as_uri())
            go('Open t-0043')
            p.locator('select').focus()
            p.keyboard.press('ArrowDown')
            go('Inspect draft')
            assert 'Draft hidden' in p.inner_text('main')
            go('Refresh tasks')
            go('Open t-0043')
            go('Inspect draft')
            assert 'harbour schedule' in p.inner_text('.paper')
            print(width, 'standalone dataset switch PASS')
            p.close()
