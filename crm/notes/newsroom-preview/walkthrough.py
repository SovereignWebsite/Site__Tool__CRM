from playwright.sync_api import sync_playwright
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
import os
root=Path(__file__).resolve().parent
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'site')))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 for width,height in [(1366,780),(760,568),(390,844),(320,568)]:
  page=b.new_page(viewport={'width':width,'height':height})
  page.set_default_timeout(2000)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/newsroom.html')
  def check():
   page.wait_for_timeout(100)
   assert not errors, errors
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  def click(t):
   page.get_by_text(t,exact=True).first.click()
   check()
  check()
  click('3 people with replies due')
  assert page.locator('.rowlink').count()==3
  replies=page.locator('.replies li')
  assert replies.count()==2
  assert 'Due 12:00' in replies.first.inner_text() and 'Due 16:00' in replies.last.inner_text()
  assert 'board pack' in replies.first.locator('blockquote').inner_text()
  assert 'workshop agenda' in replies.last.locator('blockquote').inner_text()
  assert '08:50' in replies.last.locator('figcaption').inner_text()
  def focus_visible():
   assert page.evaluate('''() => {
    const box = document.activeElement.getBoundingClientRect()
    return box.top >= 0 && box.bottom <= innerHeight
   }''')
  def tab_to(selector):
   for _ in range(8):
    if page.evaluate('(s)=>document.activeElement.matches(s)',selector): return
    page.keyboard.press('Tab')
   raise AssertionError(selector)
  tab_to('.reply[href="#thread/maya-agenda"]')
  page.keyboard.press('Enter');check()
  assert '08:50' in page.inner_text('main') and '08:42' not in page.inner_text('main')
  click('Mark as read');click('← Back')
  assert page.evaluate('document.activeElement.hash')=='#thread/maya-agenda'
  focus_visible()
  assert replies.count()==2 and 'Unread' in replies.first.inner_text() and '· Read' in replies.last.inner_text()
  click('Open contact →')
  assert 'Share the workshop agenda' in page.inner_text('main')
  click('Briefing')
  # Restore the original unread fixture for the independent briefing walkthrough.
  page.reload();check()
  a=page.locator('a.rowlink[href="#thread/maya-agenda"]')
  a.focus()
  y=page.evaluate('scrollY')
  a.press('Enter');check()
  assert 'board pack' not in page.inner_text('main')
  click('Inspect draft')
  assert 'workshop' in page.locator('main textarea').input_value()
  click('Mark as read');click('← Back')
  assert page.evaluate('document.activeElement.textContent')=='Inspect draft'
  click('← Back')
  assert page.evaluate('document.activeElement.hash')=='#thread/maya-agenda'
  assert page.evaluate('scrollY')==y,(page.evaluate('scrollY'),y)
  assert '4 replies' in page.inner_text('main') and 'Read' in a.inner_text()
  assert page.locator('.primary').first.inner_text()=='Review thread →'
  click('Review thread →');click('Inspect draft')
  assert 'Tuesday' in page.locator('main textarea').input_value()
  click('Mark as read');click('← Back');click('Mark complete');click('Briefing')
  assert '3 replies' in page.inner_text('main') and 'Leo' in page.locator('.lead').inner_text()
  # Completing the first deadline moves Maya below Leo. Keep her remaining task selected.
  click('Threads')
  page.locator('a[href="#thread/maya"]').press('Enter');check()
  click('Reopen');click('People')
  tab_to('.reply[href="#thread/maya"]')
  page.keyboard.press('Enter');check()
  click('Mark complete');click('← Back')
  assert page.evaluate('document.activeElement.hash')=='#people/mine/maya'
  focus_visible()
  assert replies.count()==1 and '16:00' in replies.first.inner_text()
  assert '12:00' not in page.inner_text('main')
  click('All people · 5')
  assert 'Share the workshop agenda' in page.locator('.rowlink').first.inner_text()
  # Equivalent titles and equal deadlines should still lead to distinct evidence.
  page.evaluate("""async () => {
   const {stories} = await import('./newsroom-model.mjs')
   for (const task of stories.filter(t => t.name === 'Maya Chen')) {
    task.title = 'Review café'.normalize(task.id === 'maya' ? 'NFC' : 'NFD')
    task.due = '12:00'
   }
   location.hash = 'threads'
  }""")
  page.locator('h1',has_text='Threads').wait_for()
  page.locator('a[href="#thread/maya"]').press('Enter');check()
  click('Reopen');click('People')
  assert replies.count()==2
  assert replies.first.locator('.reply').inner_text().endswith(' · maya')
  assert replies.last.locator('.reply').inner_text().endswith(' · maya-agenda')
  tab_to('.reply[href="#thread/maya-agenda"]')
  page.keyboard.press('Enter');check()
  assert page.locator('h1').inner_text().endswith(' · maya-agenda')
  assert '08:50' in page.inner_text('main') and '08:42' not in page.inner_text('main')
  print(width,'pass')
  page.close()
