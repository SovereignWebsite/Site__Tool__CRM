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
 for width in [1366,390,320]:
  page=b.new_page(viewport={'width':width,'height':780})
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
  click('Open contact →')
  assert 'Share the workshop agenda' in page.inner_text('main')
  click('Briefing')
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
  print(width,'pass')
  page.close()
