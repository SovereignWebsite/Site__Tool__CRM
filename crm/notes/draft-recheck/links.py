"""Run beside review.html with Python Playwright. --observe records previous behaviour."""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

page = Path(__file__).with_name('review.html').resolve()
fixture = json.loads(page.read_text().split('id="example">')[1].split('</script>')[0])
observe = '--observe' in sys.argv
parent = """
window.heads = 0
window.fault = ''
const stamp = {dataset:fixture.dataset, revision:'v1'}
const paths = Object.keys(fixture.files)
window.syntheticParent = {
  head:async()=>{
    const links=structuredClone(fixture.links)
    const result={...stamp,links,pages:2,total:paths.length}
    if (++heads % 2 === 0) {
      switch (fault) {
        case 'missing': links.pop(); break
        case 'reassigned': [links[0].draft,links[1].draft]=[links[1].draft,links[0].draft]; break
        case 'duplicate': links.push({...links[1]}); break
        case 'reordered': links.reverse(); break
        case 'revision': result.revision='v2'; break
      }
    }
    return result
  },
  page:async(scope,index)=>({...stamp,index,paths:paths.slice(2*index,2*index+2)}),
  read:async(scope,path)=>({...stamp,path,value:fixture.files[path]})
}
"""

def go(label):
    for _ in range(28):
        if p.evaluate('document.activeElement.innerText') == label:
            break
        p.keyboard.press('Tab')
    else:
        raise AssertionError(label)
    p.keyboard.press('Enter')
    p.locator('main button:disabled').wait_for(state='detached')
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')


def check(action, fault):
    p.add_init_script('window.fixture='+json.dumps(fixture)+';'+parent)
    p.goto(page.as_uri())
    p.wait_for_selector('article')
    go('Open t-0043')
    if action != 'inspect':
        go('Inspect draft')
    if action == 'unmark':
        go('Mark as read')
    p.evaluate('f=>window.fault=f', fault)
    go({'inspect':'Inspect draft','mark':'Mark as read','unmark':'Mark as unread'}[action])
    assert p.evaluate('heads') == {'inspect':4,'mark':6,'unmark':8}[action]
    if fault=='missing' and action!='unmark':
        p.screenshot(path=f'{action}-{width}.png',full_page=True)
    if fault in ('stable','reordered'):
        assert p.inner_text('.paper')==fixture['files'][fixture['links'][1]['draft']]
        assert ('Mark as unread' in p.inner_text('main')) == (action=='mark')
        go('← Back')
        go('← Back')
        assert p.locator('i').all_inner_texts()==['Unread','Read' if action=='mark' else 'Unread']
        return 'PASS consistent'
    if p.locator('.paper').count():
        assert observe
        return 'FAIL draft visible, '+p.locator('main button').last.inner_text()+' offered'
    assert 'Draft hidden' in p.inner_text('main')
    assert p.evaluate('read.size') == int(action=='unmark')
    if not observe:
        assert p.get_attribute('#notice','role')=='status'
        assert 'Refresh tasks' in p.inner_text('#notice')
        assert p.evaluate('document.activeElement.innerText')=='Refresh tasks'
    go('Refresh tasks')
    assert not p.locator('.paper').count() and 'open tasks' not in p.inner_text('main')
    assert p.evaluate('document.activeElement.innerText')=='Refresh tasks'
    p.evaluate("window.fault=''")
    go('Refresh tasks')
    assert p.evaluate('document.activeElement.id')=='open-t-0043'
    assert not p.locator('.paper').count() and '2 open tasks' in p.inner_text('main')
    assert p.locator('i').all_inner_texts()==['Unread','Read' if action=='unmark' else 'Unread']
    go('Open t-0043')
    go('Inspect draft')
    assert p.inner_text('.paper')==fixture['files'][fixture['links'][1]['draft']]
    assert ('Mark as unread' in p.inner_text('main'))==(action=='unmark')
    return 'PASS blocked, retry, focus and marks'

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    print(browser.version)
    for width in (390,1366):
        for action in ('inspect','mark','unmark'):
            for fault in ('missing','reassigned','duplicate','reordered','stable','revision'):
                p=browser.new_page(viewport=dict(width=width,height=844 if width==390 else 900))
                p.set_default_timeout(2000)
                print(width,action,fault,check(action,fault),flush=True)
                p.close()
