from playwright.sync_api import expect, sync_playwright
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
import os
import re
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
  def follow_source(route,words):
   selector='main a.email-link[href="#thread/'+route+'"]'
   page.locator(selector).press('Enter');check()
   target=page.locator('article.email-target')
   assert target.evaluate('el=>el===document.activeElement')
   assert words in target.inner_text()
   focus_visible()
   page.go_back();check()
   assert page.locator(selector).evaluate('el=>el===document.activeElement')
   focus_visible()
  # Keep the same citation focused when People switches between one and two columns.
  page.locator('.rowlink[aria-current]').focus()
  page.keyboard.press('Tab')
  assert page.evaluate('document.activeElement.hash')=='#thread/maya'
  tab_to('.replies a[href$="/agenda-request"]')
  opposite=(844,390) if width<760 else (320,568)
  for w,h in [opposite,(320,568),(568,320),(width,height)]:
   page.set_viewport_size({'width':w,'height':h})
   check()
   assert page.evaluate('document.activeElement.hash')=='#thread/maya-agenda/email/agenda-request'
   focus_visible()
   selected,following=page.locator('.rowlink').nth(0).bounding_box(),page.locator('.rowlink').nth(1).bounding_box()
   preview=page.locator('.people-grid .note').bounding_box()
   if w<760:
    assert selected['y']+selected['height']<=preview['y']+1
    assert preview['y']+preview['height']<=following['y']+1
   else:
    assert preview['x']>selected['x']+selected['width']
  follow_source('maya-agenda/email/agenda-request','workshop agenda')
  assert 'Unread' in replies.last.inner_text()
  page.locator('.reply[href="#thread/maya"]').focus()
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
  follow_source('maya/email/pilot-request','board pack')
  assert page.locator('a.primary').first.get_attribute('href')=='#thread/maya'
  assert '4 replies due today' in page.inner_text('main')
  # Establish who acts and why before drafting, even on a short phone.
  for task,actor,reason in [('sam','Waiting on Sam Reed','reviewing the price'),
                            ('asha','Check first','No explicit request'),
                            ('maya','Your reply · Due 12:00','board pack')]:
   page.evaluate('(s)=>location.hash="thread/"+s',task);check()
   context=page.locator('.thread-context')
   assert actor in context.inner_text() and reason in context.inner_text()
   assert context.evaluate('e=>e.getBoundingClientRect().top>=0 && e.getBoundingClientRect().bottom<=innerHeight')
   assert context.locator('a').get_attribute('href')=='#contact/'+task
   assert page.locator('.commitment-toggle').count()==int(task=='maya')
  assert '15 Dec, 16:20' in page.inner_text('section') and '16 Dec, 08:42' in page.inner_text('section')
  tab_to('.thread-context a');page.keyboard.press('Enter');check()
  assert page.inner_text('h1')=='Maya Chen'
  page.go_back();check();focus_visible()
  assert page.evaluate('document.activeElement.matches(".thread-context a")')
  # A contact can have an earlier reply than the thread we came from.
  page.evaluate("location.hash='thread/maya-agenda'");check()
  page.get_by_text('Maya Chen · Northstar Labs',exact=True).press('Enter');check()
  for control in ['.note a','.note button']:
   expect(page.locator(control)).to_have_accessible_description('Share the workshop agenda')
  assert page.locator('.contact-next').evaluate('e=>e.getBoundingClientRect().top>=0 && e.getBoundingClientRect().bottom<=innerHeight')
  pilot='main a[href="#thread/maya"]'
  assert page.locator(pilot).count()==1
  tab_to('.contact-next');focus_visible()
  assert 'Due 12:00' in page.inner_text('.contact-next')
  assert page.locator('.note a').get_attribute('href')=='#thread/maya-agenda'
  for action,selector in [('Mark complete','aside .rowlink'),('Reopen','.contact-next')]:
   page.keyboard.press('Enter');check()
   assert 'board pack' in page.inner_text('main')
   page.get_by_role('button',name=action,exact=True).press('Enter');check()
   page.go_back();check();focus_visible()
   assert page.locator(pilot).evaluate('(a,s)=>a===document.activeElement && a.matches(s)',selector)
   assert page.locator('.note a').get_attribute('href')=='#thread/maya-agenda'
  page.evaluate("location.hash='contact/maya'");check()
  assert not page.locator('.contact-next').count() and 'Due 12:00' in page.inner_text('.note')
  # The introduction comes from a meeting note, outside the email timeline.
  meeting=page.locator('.introduction details')
  meeting.locator('summary').press('Space');check()
  assert '12 Nov 2026' in meeting.inner_text() and 'introduced me to Maya Chen' in meeting.inner_text()
  assert meeting.evaluate('e=>{const b=e.getBoundingClientRect();return b.top>=0 && b.bottom<=innerHeight}')
  page.keyboard.press('Tab');check();focus_visible()
  assert page.evaluate('document.activeElement.hash')=='#contact/leo'
  page.keyboard.press('Enter');check()
  assert page.inner_text('h1')=='Leo Ortiz' and 'No note about how you met Leo Ortiz.' in page.inner_text('aside')
  # The reverse path uses the same note once, despite Maya’s two threads.
  connection=page.locator('aside .introduction')
  assert connection.count()==1 and 'Web Summit · 12 Nov 2026' in connection.inner_text()
  assert 'introduced me to Maya Chen' in connection.inner_text()
  connection.get_by_role('link',name='View Maya Chen').press('Enter');check()
  assert page.inner_text('h1')=='Maya Chen' and not meeting.evaluate('e=>e.open')
  page.go_back();check();focus_visible()
  assert page.evaluate('document.activeElement.hash')=='#contact/maya'
  page.go_back();check();focus_visible()
  assert meeting.evaluate('e=>e.open') and page.evaluate('document.activeElement.hash')=='#contact/leo'
  page.keyboard.press('Shift+Tab');page.keyboard.press('Enter');check()
  assert not meeting.evaluate('e=>e.open')
  # A dated link at the viewport edge should also reveal its exact quotation.
  first_source=page.locator('.contact-email .email-link').first
  page.get_by_role('checkbox',name='Only this thread',exact=True).focus()
  first_source.evaluate("a=>a.scrollIntoView({block:'end'})")
  page.keyboard.press('Tab');check()
  def check_contact_source():
   focus_visible()
   assert first_source.evaluate('''a=>{
     const card=a.closest('article'), box=card.getBoundingClientRect()
     return document.activeElement===a &&
       document.getElementById(a.getAttribute('aria-describedby'))===card.querySelector('blockquote') &&
       (box.height+16>innerHeight || (box.top>=4 && box.bottom<=innerHeight-4))
   }''')
  check_contact_source()
  for w,h in [(568,320),(320,568),(width,height)]:
   page.set_viewport_size({'width':w,'height':h});check()
   check_contact_source()
  follow_source('maya-agenda/email/agenda-request','workshop agenda')
  check_contact_source()
  page.keyboard.press('Shift+Tab');check()
  # Narrow the contact history without changing the selected task or losing a citation.
  only=page.get_by_role('checkbox',name='Only this thread',exact=True)
  expect(only).to_have_accessible_description('Offer two pilot dates')
  assert page.locator('.contact-email').count()==3
  tab_to('.contact-filter input');focus_visible()
  page.keyboard.press('Space');check();focus_visible()
  assert only.is_checked() and page.inner_text('#contact-count')=='2 of 3 emails'
  assert page.locator('.contact-email .email-link').evaluate_all('''links=>links.every(a=>
    document.getElementById(a.getAttribute('aria-describedby'))===a.closest('article').querySelector('blockquote'))''')
  assert not page.locator('.contact-email a[href*="agenda"]').count()
  assert page.locator('.note a').get_attribute('href')=='#thread/maya'
  tab_to('.contact-email a[href$="/pilot-promise"]')
  follow_source('maya/email/pilot-promise','two possible dates')
  assert only.is_checked() and page.locator('.contact-email').count()==2
  for _ in range(3): page.keyboard.press('Shift+Tab')
  assert only.evaluate('e=>e===document.activeElement')
  page.keyboard.press('Space');check();focus_visible()
  assert not only.is_checked() and page.locator('.contact-email').count()==3
  assert 'agenda' in page.locator('.contact-email').first.inner_text()
  sent=page.get_by_role('checkbox',name='Emails I sent',exact=True)
  page.keyboard.press('Shift+Tab');check();focus_visible()
  assert sent.evaluate('e=>e===document.activeElement')
  page.keyboard.press('Space');check()
  assert page.inner_text('#contact-count')=='1 of 3 emails'
  assert 'two possible dates' in page.locator('.contact-email').inner_text()
  follow_source('maya/email/pilot-promise','two possible dates')
  assert sent.is_checked() and not only.is_checked()
  sent.press('Space');check()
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
  # Recover a completed reply before the queue is empty.
  pilot=page.locator('.completed a[href="#thread/maya"]')
  assert pilot.count()==1 and 'pilot dates' in pilot.inner_text()
  assert page.locator('main a[href="#thread/maya"]').count()==1
  pilot.press('Enter');check()
  assert 'board pack' in page.inner_text('main')
  page.get_by_role('button',name='Reopen',exact=True).press('Enter');check()
  page.go_back();check();focus_visible()
  assert page.locator('main .primary').evaluate('el=>el===document.activeElement && el.hash==="#thread/maya"')
  assert not page.locator('.completed').count() and '4 replies' in page.inner_text('main')
  page.keyboard.press('Enter');check()
  click('Mark complete')
  page.go_back();check();focus_visible()
  assert pilot.evaluate('el=>el===document.activeElement')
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
  # All people keeps each completed thread and its own evidence, even for one person.
  assert replies.count()==2 and 'Due 16:00' in replies.first.inner_text()
  assert 'Completed replies · 1' in page.inner_text('.people-grid .note')
  assert 'board pack' in replies.last.inner_text() and 'You promised' not in replies.last.inner_text()
  assert replies.evaluate_all('''rows=>rows.every(row=>{
    const source=row.querySelector('.email-link')
    return document.getElementById(source.getAttribute('aria-describedby'))===row.querySelector('blockquote')
  })''')
  replies.first.locator('.reply').press('Enter');check()
  click('Mark complete')
  page.go_back();check();focus_visible()
  assert page.evaluate('document.activeElement.hash')=='#thread/maya-agenda'
  assert 'Completed replies · 2' in page.inner_text('.people-grid .note')
  assert not page.locator('.replies .due').count()
  assert 'Maya needs the outline' not in page.inner_text('.people-grid .note')
  assert replies.evaluate_all("rows=>rows.map(r=>r.querySelector('.reply').hash)")==['#thread/maya-agenda','#thread/maya']
  page.keyboard.press('Tab');check();focus_visible()
  assert page.evaluate('document.activeElement.hash')=='#thread/maya-agenda/email/agenda-request'
  follow_source('maya-agenda/email/agenda-request','workshop agenda')
  page.keyboard.press('Enter');check()
  click('Reopen')
  page.go_back();check();focus_visible()
  assert page.evaluate('document.activeElement.hash')=='#thread/maya-agenda/email/agenda-request'
  assert 'Due 16:00' in replies.first.inner_text() and 'board pack' in replies.last.inner_text()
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
  # An unfinished note belongs to the task and original email revision.
  private=page.locator('main button.private-note')
  expect(private).to_have_accessible_name('Private task note')
  feedback=page.locator('#feedback')
  field=page.locator('dialog textarea')
  earlier=page.locator('#earlier article p')
  def open_panel(button):
   button.press('Enter');check()
   assert field.evaluate('e => e === document.activeElement')
   focus_visible()
  def close_panel(button,save=False):
   if save:
    page.keyboard.press('Tab')
    assert page.locator('dialog [value=save]').evaluate('e => e === document.activeElement')
    page.keyboard.press('Enter')
   else:
    page.keyboard.press('Escape')
   check()
   assert button.evaluate('e => e === document.activeElement')
   focus_visible()
  open_panel(private)
  assert 'maya-agenda' in page.inner_text('#context') and '08:50' in page.inner_text('#context')
  words='  Agenda only\nSecond line  '
  field.fill(words)
  source_toggle=page.locator('#context summary')
  page.keyboard.press('Shift+Tab');check();focus_visible()
  assert source_toggle.evaluate('e=>e===document.activeElement')
  assert source_toggle.inner_text()=='Original email · Maya · 16 Dec, 08:50'
  page.keyboard.press('Enter');check()
  assert 'workshop agenda' in page.inner_text('#context q')
  assert page.inner_text('#context small')=='agenda-request'
  page.keyboard.press('Tab');check();focus_visible()
  assert field.evaluate('e=>e===document.activeElement') and field.input_value()==words
  close_panel(private)
  expect(private).to_have_accessible_name('Resume private task note')
  state=page.locator('#feedback-state')
  assert state.is_hidden()
  open_panel(feedback)
  assert 'Public' in page.inner_text('#destination') and 'Maya' not in page.inner_text('dialog')
  assert field.input_value()=='' and not earlier.count()
  def review_feedback():
   page.keyboard.press('Tab')
   assert page.locator('#proceed').evaluate('e=>e===document.activeElement')
   page.keyboard.press('Enter');check()
   assert page.evaluate('document.activeElement.id')=='panel'
   assert page.locator('#review').is_visible() and not page.locator('#past').is_visible()
   focus_visible()
  def confirm_feedback():
   page.keyboard.press('Tab')
   assert page.evaluate('document.activeElement.id')=='edit-feedback'
   page.keyboard.press('Tab')
   assert page.evaluate('document.activeElement.value')=='confirm'
   focus_visible()
   page.keyboard.press('Enter');check()
  page.locator('#category select').select_option('Page design')
  public='  Move <header>\nKeep both lines.  '
  field.fill(public)
  review_feedback()
  assert page.text_content('#review-text')==public
  assert page.inner_text('#review-category')=='Page design'
  assert not page.locator('#review-text *').count()
  assert all(s not in page.inner_text('dialog') for s in ('Maya','maya-agenda','08:50','Agenda only'))
  close_panel(feedback)
  expect(feedback).to_have_accessible_name('Product feedback Draft')
  original=page.url
  page.evaluate("location.hash='activity'");check()
  assert state.is_hidden() and not state.text_content()
  page.go_back();check()
  assert page.url==original and state.inner_text()=='Draft'
  open_panel(feedback)
  assert field.input_value()==public and not earlier.count()
  assert page.locator('#category select').input_value()=='Page design'
  review_feedback()
  page.keyboard.press('Tab')
  page.keyboard.press('Enter');check()
  assert field.evaluate('e=>e===document.activeElement') and field.input_value()==public
  field.fill('Move the heading')
  review_feedback()
  # If the text disappears, validation must return to the visible editor.
  field.evaluate("e=>e.value=''")
  confirm_feedback()
  assert field.is_visible() and field.evaluate('e=>e===document.activeElement')
  assert not earlier.count()
  field.fill('Move the heading')
  review_feedback()
  # A changed form value cannot be silently confirmed against a stale preview.
  field.evaluate("e=>e.value='Move the heading up'")
  confirm_feedback()
  assert page.text_content('#review-text')=='Move the heading up'
  assert not earlier.count() and page.evaluate('document.activeElement.id')=='panel'
  confirm_feedback()
  assert feedback.evaluate('e=>e===document.activeElement')
  expect(feedback).to_have_accessible_name('Product feedback 1 saved')
  open_panel(feedback)
  assert earlier.all_text_contents()==['Move the heading up']
  assert page.inner_text('#earlier strong')=='Page design'
  # Check the saved wording without submitting or losing an unfinished draft.
  saved=page.locator('#check-feedback')
  assert saved.inner_text()=='Check saved feedback (1)'
  draft='  Still editing\nLine two  '
  field.fill(draft)
  close_panel(feedback)
  expect(feedback).to_have_accessible_name('Product feedback Draft · 1 saved')
  open_panel(feedback)
  assert field.input_value()==draft
  tab_to('#check-feedback');page.keyboard.press('Enter');check();focus_visible()
  receipt=page.locator('.feedback-entry')
  assert receipt.evaluate('e=>e===document.activeElement')
  expect(receipt).to_have_accessible_description('Move the heading up')
  assert 'Nothing published' in receipt.inner_text()
  page.keyboard.press('Tab');check();focus_visible()
  assert page.evaluate('document.activeElement.textContent')=='Return to editor'
  page.keyboard.press('Enter');check();focus_visible()
  assert field.evaluate('e=>e===document.activeElement') and field.input_value()==draft
  assert earlier.count()==1
  field.fill('   ')
  page.keyboard.press('Tab')
  page.keyboard.press('Enter');check()
  assert not page.locator('#review').is_visible() and earlier.count()==1
  field.fill('')
  close_panel(feedback)
  assert state.inner_text()=='1 saved'
  open_panel(private)
  assert field.input_value()==words and not earlier.count()
  assert not saved.is_visible() and not receipt.count()
  close_panel(private,True)
  expect(private).to_have_accessible_name('Private task note 1 note saved in this tab · Latest is Note 1')
  page.evaluate("location.hash='contact/maya'");check()
  expect(private).to_have_accessible_name('Private task note')
  open_panel(private)
  assert field.input_value()=='' and not earlier.count()
  field.fill('Pilot only')
  close_panel(private)
  page.evaluate("location.hash='contact/maya-agenda'");check()
  open_panel(private)
  assert field.input_value()=='' and earlier.all_text_contents()==[words]
  field.fill('Check agenda')
  close_panel(private)
  expect(private).to_have_accessible_name('Resume private task note 1 note saved in this tab · Latest is Note 1')
  assert 'Check agenda' not in page.inner_text('main')
  page.evaluate("""async () => {
   const {stories} = await import('./newsroom-model.mjs')
   stories.find(t=>t.id==='maya-agenda').messages.push(['09:09','Maya','New example'])
   location.hash='thread/maya-agenda'
  }""");check()
  expect(private).to_have_accessible_name('Resume private task note 1 note saved in this tab · Latest is Note 1')
  open_panel(private)
  assert field.input_value()=='Check agenda'
  assert 'Draft from an earlier revision' in page.inner_text('#context')
  assert '08:50' in source_toggle.inner_text() and 'This email is unchanged.' in source_toggle.inner_text()
  assert not page.locator('#context details').evaluate('e=>e.open')
  source_toggle.press('Space');check()
  assert 'workshop agenda' in page.inner_text('#context q') and 'New example' not in page.inner_text('#context')
  field.focus()
  assert '08:50 · Earlier revision' in page.inner_text('#earlier')
  assert 'This email is unchanged.' in page.inner_text('#earlier summary')
  assert not page.locator('#earlier .current-email').count()
  page.keyboard.press('Tab')
  assert page.inner_text('#proceed')=='Review note'
  page.keyboard.press('Enter');check();focus_visible()
  assert 'This email is unchanged' in page.inner_text('#context')
  assert page.inner_text('#review-text')=='Check agenda'
  confirm_feedback()
  assert private.evaluate('e=>e===document.activeElement')
  expect(private).to_have_accessible_name('Private task note 2 notes saved in this tab · Latest is Note 2')
  open_panel(private)
  assert '09:09' in page.inner_text('#context') and field.input_value()==''
  assert page.inner_text('#earlier').count('Earlier revision')==2
  close_panel(private)
  page.reload();check()
  open_panel(private)
  assert not earlier.count() and field.input_value()==''
  close_panel(private)
  # An email can change while the note or its review is open.
  page.evaluate("location.hash='thread/maya/email/pilot-promise'");check()
  open_panel(private)
  field.fill(words)
  def correct_promise(text):
   page.evaluate("""async text=>{
    const {stories}=await import('./newsroom-model.mjs')
    stories[0].messages[0][2]=text
   }""",text)
  correct_promise('One date')
  page.keyboard.press('Tab')
  page.keyboard.press('Enter');check();focus_visible()
  assert page.evaluate('document.activeElement.id')=='panel'
  assert page.inner_text('#panel')=='Review private note'
  assert page.text_content('#review-text')==words and not earlier.count()
  assert 'two possible dates' in page.locator('#context q').first.inner_text()
  assert page.inner_text('.current-email q')=='One date'
  assert page.inner_text('#context .changed-fields')=='Changed · wording'
  assert page.inner_text('#context .current-email mark')=='One date'
  page.keyboard.press('Tab')
  page.keyboard.press('Enter');check()
  assert page.inner_text('#proceed')=='Review note' and field.input_value()==words
  assert 'Draft from an earlier revision' in page.inner_text('#context')
  page.keyboard.press('Tab')
  page.keyboard.press('Enter');check()
  correct_promise('Another correction')
  confirm_feedback()
  assert page.inner_text('.current-email q')=='Another correction' and not earlier.count()
  assert page.locator('#panel:focus').inner_text()=='Note not saved'
  expect(page.locator('#panel')).to_have_accessible_description(
   re.compile('The thread changed during review'))
  assert page.text_content('#review-text')==words
  assert page.locator('#context .note-warning').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight')
  assert page.locator('#panel').evaluate('''e=>{
   const title=e.getBoundingClientRect(), close=e.previousElementSibling.getBoundingClientRect()
   return title.right+6<=close.left || title.top>=close.bottom+6
  }''')
  # A second correction with the same timestamp also needs a fresh review.
  correct_promise('Final correction')
  confirm_feedback()
  assert page.inner_text('.current-email q')=='Final correction' and not earlier.count()
  assert page.locator('#panel:focus').inner_text()=='Note not saved'
  confirm_feedback()
  assert private.evaluate('e=>e===document.activeElement')
  open_panel(private)
  assert earlier.all_text_contents()==[words]
  # A newer thread revision can change the specific email used for a saved note.
  tab_to('#earlier summary')
  focus_visible()
  assert 'Email changed' in page.inner_text('#earlier summary')
  page.keyboard.press('Enter');check()
  assert 'two possible dates' in page.locator('#earlier q').first.inner_text()
  assert page.inner_text('#earlier .current-email q')=='Final correction'
  assert earlier.all_text_contents()==[words]
  close_panel(private)
  # Never use a similar email as a replacement for missing or ambiguous evidence.
  page.evaluate("location.hash='thread/maya'");check()
  for duplicate in [True,False]:
   page.evaluate("""async duplicate => {
    const {stories}=await import('./newsroom-model.mjs')
    const task=stories[0]
    if (duplicate) task.messages.push(['15 Dec, 16:20','You','Wrong promise','pilot-promise'])
    else task.messages=task.messages.filter(m=>m[3]!=='pilot-promise')
   }""",duplicate)
   open_panel(private)
   tab_to('#earlier summary')
   assert 'cannot be identified' in page.inner_text('#earlier summary')
   page.keyboard.press('Enter');check()
   assert page.locator('#earlier q').count()==1
   assert 'two possible dates' in page.inner_text('#earlier q')
   assert earlier.all_text_contents()==[words]
   close_panel(private)
  open_panel(feedback)
  assert not earlier.count() and not page.locator('dialog .note-source').count()
  close_panel(feedback)
  page.reload();check()
  # Two citations in one thread must not share an unfinished note.
  def visit_email(key):
   page.evaluate("key=>location.hash='thread/maya/email/'+key",key);check()
  visit_email('pilot-promise')
  open_panel(private)
  assert '15 Dec, 16:20' in page.inner_text('#context')
  assert 'tomorrow' in page.inner_text('#context q')
  field.fill('Promise only')
  close_panel(private)
  visit_email('pilot-request')
  open_panel(private)
  assert field.input_value()=='' and 'board pack' in page.inner_text('#context q')
  field.fill('Request only')
  close_panel(private)
  visit_email('pilot-promise')
  open_panel(private)
  assert field.input_value()=='Promise only'
  close_panel(private,True)
  expect(private).to_have_accessible_name('Private email note 1 note saved in this tab · Latest is Note 1')
  visit_email('pilot-request')
  expect(private).to_have_accessible_name('Resume private email note')
  open_panel(private)
  assert field.input_value()=='Request only' and earlier.all_text_contents()==['Promise only']
  page.locator('#earlier summary').press('Enter');check()
  assert 'tomorrow' in page.inner_text('#earlier q')
  assert page.inner_text('#earlier small')=='pilot-promise'
  close_panel(private)
  open_panel(feedback)
  assert 'Promise only' not in page.inner_text('dialog') and not page.locator('dialog q').count()
  close_panel(feedback)
  # Activity reports only the note state of the exact citation.
  click('Activity')
  saved_email=page.locator('.event:has(a[href="#thread/maya/email/pilot-promise"])')
  draft_email=page.locator('.event:has(a[href="#thread/maya/email/pilot-request"])')
  assert page.locator('.event-notes').count()==2
  assert saved_email.locator('.event-notes').inner_text()=='1 private note saved · This tab only'
  assert draft_email.locator('.event-notes').inner_text()=='Unfinished private note · This tab only'
  assert 'Request only' not in page.inner_text('main') and 'Promise only' not in page.inner_text('main')
  # Only directly annotated emails qualify, including unfinished notes.
  with_notes=page.get_by_role('checkbox',name='With private notes',exact=True)
  tab_to('.activity-notes input')
  page.keyboard.press('Space');check();focus_visible()
  assert page.inner_text('#email-count')=='2 of 9 emails · With private notes'
  assert saved_email.count()==draft_email.count()==1
  page.locator('#email-search').fill('workshop');check()
  assert not page.locator('.event').count()
  page.keyboard.press('Enter');check();focus_visible()
  assert with_notes.is_checked()
  expect(page.get_by_role('button',name='Include emails without notes')).to_be_focused()
  page.keyboard.press('Enter');check();focus_visible()
  assert not with_notes.is_checked() and with_notes.evaluate('e=>e===document.activeElement')
  assert page.locator('#email-search').input_value()=='workshop'
  assert page.locator('.event').count()==1
  # Neither filter alone reveals the workshop email. Offer a single recovery.
  page.keyboard.press('Space');check()
  page.get_by_role('radio',name='All',exact=True).press('ArrowLeft');check()
  assert page.get_by_role('radio',name='Sent',exact=True).is_checked()
  assert not page.locator('.event').count()
  tab_to('.show-matches');focus_visible()
  expect(page.locator('.show-matches')).to_have_accessible_name('Show 1 received email without notes')
  page.keyboard.press('Enter');check();focus_visible()
  assert page.evaluate("document.activeElement.value==='received'")
  assert not with_notes.is_checked() and page.locator('#email-search').input_value()=='workshop'
  assert page.inner_text('#email-count')=='1 of 6 received emails'
  assert 'workshop agenda' in page.inner_text('.event')
  page.keyboard.press('ArrowLeft');check()
  tab_to('.activity-notes input')
  page.keyboard.press('Space');check()
  page.locator('#email-search').fill('Request only');check()
  assert not page.locator('.event').count()
  page.locator('#email-search').fill('Maya board pack');check()
  page.keyboard.press('Enter');check();focus_visible()
  assert draft_email.locator('a:focus').count()==1
  page.keyboard.press('Enter');check()
  assert page.locator('article.email-target:focus').count()==1
  page.keyboard.press('Tab');check();focus_visible()
  assert page.locator('article.email-target .private-note:focus').count()==1
  expect(private).to_have_accessible_name('Resume private email note')
  expect(private).to_have_accessible_description('Maya · Email · 16 Dec, 08:42')
  open_panel(private)
  assert field.input_value()=='Request only'
  close_panel(private,True)
  expect(private).to_have_accessible_name('Private email note 1 note saved in this tab · Latest is Note 2')
  page.keyboard.press('Tab');check();focus_visible()
  assert page.evaluate("document.activeElement.hash")=='#draft/maya'
  page.go_back();check();focus_visible()
  assert draft_email.locator('a:focus').count()==1
  assert with_notes.is_checked() and page.locator('#email-search').input_value()=='Maya board pack'
  assert draft_email.locator('.event-notes').inner_text()=='1 private note saved · This tab only'
  assert draft_email.locator('blockquote').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight')
  assert not page.locator('.event-notes .due').count()
  visit_email('missing')
  assert not private.count() and 'Private note unavailable' in page.inner_text('main')
  # An updated email must not silently change the basis of a private reply.
  page.evaluate("location.hash='thread/maya'");check()
  click('Inspect draft')
  reply=page.get_by_role('textbox',name='Private reply draft')
  sample='  Tuesday or Thursday?\nSecond line  '
  long_reply='A long paragraph that wraps on a phone. '*45+'Last letter'
  reply.fill(long_reply)
  # Keep the real selection and focus ring when a keyboard reduces the visible area.
  page.keyboard.press('Control+End')
  page.keyboard.press('Shift+ArrowLeft')
  def check_draft_view():
   check()
   assert reply.input_value()==long_reply
   assert reply.evaluate('''q=>{
    const v=visualViewport, box=q.getBoundingClientRect(), style=getComputedStyle(q)
    const ring=parseFloat(style.outlineWidth)+parseFloat(style.outlineOffset)
    return q===document.activeElement && q.selectionStart===q.value.length-1 &&
     q.selectionEnd===q.value.length && box.top-ring>=v.offsetTop &&
     q.scrollHeight-q.scrollTop-q.clientHeight<=parseFloat(style.paddingBottom)+1 &&
     box.bottom+ring<=v.offsetTop+v.height
   }''')
  check_draft_view()
  page.set_viewport_size({'width':320,'height':320})
  check_draft_view()
  page.set_viewport_size({'width':width,'height':320})
  check_draft_view()
  page.set_viewport_size({'width':width,'height':height})
  check_draft_view()
  # Simulate a keyboard overlay without changing the layout viewport.
  for offset in [0,48]:
   page.evaluate('''top=>{
    Object.defineProperties(visualViewport,{
     height:{value:160,configurable:true},offsetTop:{value:top,configurable:true}
    })
    visualViewport.dispatchEvent(new Event(top?'scroll':'resize'))
   }''',offset)
   check_draft_view()
  page.evaluate('''()=>{
   delete visualViewport.height
   delete visualViewport.offsetTop
   visualViewport.dispatchEvent(new Event('resize'))
  }''')
  check_draft_view()
  # Select one word or a single character spanning several UTF-16 code units.
  for ending,shortcut in [('Example','Control+Shift+ArrowLeft'),('Example ','Control+Shift+ArrowLeft'),
                          ('e\u0301','Shift+ArrowLeft'),('👩🏽‍💻','Shift+ArrowLeft')]:
   page.set_viewport_size({'width':390,'height':844})
   reply.fill(long_reply+' '+ending)
   page.keyboard.press('Control+End')
   page.keyboard.press(shortcut);check()
   page.set_viewport_size({'width':320,'height':240});check()
   assert reply.input_value()==long_reply+' '+ending
   assert reply.evaluate('''(q,ending)=>q===document.activeElement &&
    q.selectionDirection==='backward' && q.selectionEnd===q.value.length &&
    q.value.slice(q.selectionStart)===ending &&
    q.scrollHeight-q.clientHeight-q.scrollTop<=10''',ending)
  # Rereading the first line takes precedence over a selection at the end.
  for resume in [False, True]:
   page.set_viewport_size({'width':390,'height':844});check()
   reply.fill(long_reply+' Example ')
   page.keyboard.press('Control+End')
   page.keyboard.press('Control+Shift+ArrowLeft');check()
   reply.evaluate('q=>q.scrollTop=0');check()
   if resume:
    reply.evaluate('q=>q.scrollTop=q.scrollHeight');check()
   page.set_viewport_size({'width':320,'height':240});check()
   assert reply.evaluate('''(q,resume)=>q===document.activeElement &&
    q.selectionDirection==='backward' && q.value.slice(q.selectionStart,q.selectionEnd)==='Example ' &&
    (resume ? q.scrollHeight-q.clientHeight-q.scrollTop<=10 : q.scrollTop===0)''',resume)
  # A single reference can be longer than the entire field.
  page.set_viewport_size({'width':390,'height':844})
  reference='Ref: '+'W'*800
  reply.fill(reference)
  page.keyboard.press('Control+End')
  page.keyboard.press('Control+Shift+ArrowLeft');check()
  reply.evaluate('q=>q.scrollTop=0')
  page.set_viewport_size({'width':320,'height':240});check()
  assert reply.input_value()==reference
  assert reply.evaluate('''q=>q===document.activeElement && q.selectionDirection==='backward' &&
   q.selectionStart===5 && q.selectionEnd===q.value.length && q.scrollTop===0''')
  reply.fill(long_reply)
  # Rereading the beginning should survive a height change outside the field.
  page.keyboard.press('Control+End')
  reply.evaluate('q=>q.scrollTop=0')
  page.set_viewport_size({'width':320,'height':300});check()
  assert reply.evaluate('q=>q.scrollTop===0 && q.selectionStart===q.value.length')
  page.set_viewport_size({'width':width,'height':height});check()
  reply.evaluate("q=>{q.setSelectionRange(12,q.value.length,'backward');q.scrollTop=0}")
  page.set_viewport_size({'width':320,'height':240});check()
  assert reply.evaluate("q=>q.scrollTop===0 && q.selectionStart===12 && q.selectionDirection==='backward'")
  page.set_viewport_size({'width':width,'height':height});check()
  reply.fill(sample)
  # Verify the original promise in place, without losing the private reply.
  past=page.locator('.earlier-emails')
  assert past.locator('summary').inner_text()=='Earlier emails (1)'
  assert not past.evaluate('e=>e.open')
  assert '16 Dec, 08:42' in page.inner_text('.reply-source figcaption')
  for _ in range(4): page.keyboard.press('Shift+Tab')
  assert past.locator('summary').evaluate('e=>e===document.activeElement')
  page.keyboard.press('Space');check();focus_visible()
  assert 'You · Email · 15 Dec, 16:20' in past.inner_text()
  assert 'two possible dates' in past.inner_text() and 'board pack' not in past.inner_text()
  page.keyboard.press('Tab');check();focus_visible()
  assert page.evaluate('document.activeElement.textContent')=='Return to draft'
  page.keyboard.press('Enter');check();focus_visible()
  assert not past.evaluate('e=>e.open') and reply.evaluate('e=>e===document.activeElement')
  assert reply.input_value()==sample
  # A new message and a second change during review must preserve the selection.
  reply.evaluate("e=>e.setSelectionRange(2,9,'backward')")
  page.keyboard.press('Shift+Tab')
  assert page.evaluate('document.activeElement.textContent')=='Simulate new email'
  page.keyboard.press('Enter');check()
  assert page.evaluate('document.activeElement.id')=='reply-status'
  focus_visible()
  assert not past.count()
  assert reply.evaluate('e=>[e.selectionStart,e.selectionEnd,e.selectionDirection]')==[2,9,'backward']
  assert 'Email changed' in page.inner_text('#reply-status')
  assert not page.locator('.reply-source mark, .reply-source .changed-fields').count()
  assert 'Maya Chen · Northstar Labs · Your reply · Due 12:00' in page.inner_text('#reply-context')
  assert page.locator('.reply-source figcaption').all_text_contents()==['Maya · Email · 16 Dec, 09:10','Maya · Email · 16 Dec, 08:42']
  assert reply.input_value()==sample
  tab_to('summary')
  page.keyboard.press('Space');check()
  assert 'Thursday is no longer possible.' in page.inner_text('details')
  assert 'board pack' in page.inner_text('details')
  tab_to('.reply-source button')
  # A change during review needs another check, even at the same timestamp.
  page.evaluate("""async () => {
   const {stories} = await import('./newsroom-model.mjs')
   stories.find(s=>s.id==='maya').messages.at(-1)[2]='Tuesday works.'
  }""")
  page.keyboard.press('Enter');check()
  assert page.evaluate('document.activeElement.id')=='reply-status'
  assert 'Tuesday works.' in page.inner_text('.reply-source')
  assert '08:42' in page.inner_text('.reply-source')
  assert reply.input_value()==sample
  tab_to('.reply-source button')
  page.keyboard.press('Enter');check()
  assert reply.evaluate('e => e===document.activeElement')
  focus_visible()
  assert reply.input_value()==sample and page.locator('.reply-source figure').count()==1
  assert reply.evaluate('e=>[e.selectionStart,e.selectionEnd,e.selectionDirection]')==[2,9,'backward']
  assert page.get_by_role('button',name='Mark as read',exact=True).count()==1
  click('← Back')
  assert page.evaluate('document.activeElement.textContent')=='Check wording'
  expect(page.locator('aside a.primary')).to_have_accessible_description('Draft predates the reviewed email change')
  assert 'Mark complete' in page.inner_text('main')
  click('Check wording')
  assert reply.input_value()==sample and 'Email changed' not in page.inner_text('main')
  page.evaluate("""async () => {
   const {stories} = await import('./newsroom-model.mjs')
   stories.find(s=>s.id==='maya').messages[0][2]='Earlier correction'
   location.hash='draft/maya-agenda'
  }""");check()
  assert not past.count()
  assert 'workshop' in reply.input_value() and 'Tuesday works.' not in page.inner_text('main')
  page.go_back();check()
  assert 'An earlier message changed' in page.inner_text('main') and reply.input_value()==sample
  versions=page.locator('.revision-group')
  assert 'Earlier correction' in versions.first.inner_text() and 'two possible dates' in versions.last.inner_text()
  assert 'Tuesday works.' not in versions.first.inner_text()
  page.reload();check()
  reply.fill(sample)
  page.keyboard.press('Shift+Tab')
  page.keyboard.press('Shift+Tab')
  assert page.evaluate('document.activeElement.textContent')=='Simulate earlier correction'
  page.keyboard.press('Enter');check();focus_visible()
  assert page.evaluate('document.activeElement.id')=='reply-status'
  assert 'one possible date' in versions.first.inner_text() and 'two possible dates' in versions.last.inner_text()
  tab_to('.reply-source button')
  page.keyboard.press('Enter');check();focus_visible()
  assert reply.input_value()==sample and not versions.count()
  assert reply.evaluate('e=>e===document.activeElement')
  page.reload();check()
  assert 'Tuesday or Thursday suit' in reply.input_value() and '09:10' not in page.inner_text('main')
  # A new email must not obscure a correction to an earlier promise.
  reply.fill(sample)
  for _ in range(3): page.keyboard.press('Shift+Tab')
  assert page.evaluate('document.activeElement.textContent')=='Simulate correction and new email'
  page.keyboard.press('Enter');check();focus_visible()
  assert page.evaluate('document.activeElement.id')=='reply-status'
  assert 'multiple changes' in page.inner_text('#reply-status')
  assert versions.count()==2 and not page.locator('.reply-source details').evaluate('e=>e.open')
  current=versions.first.locator('blockquote').all_text_contents()
  previous=versions.last.locator('blockquote').all_text_contents()
  assert len(current)==3 and len(previous)==2
  assert 'one possible date' in current[0] and 'two possible dates' in previous[0]
  assert current[1]==previous[1] and 'board pack' in current[1]
  assert 'Thursday is no longer possible' in current[2]
  assert versions.locator('mark').all_text_contents()==['one possible date','two possible dates']
  assert versions.locator('.changed-fields').all_text_contents()==['Changed · wording']
  assert not versions.first.locator('figure').nth(1).locator('mark').count()
  assert not versions.first.locator('figure').last.locator('mark').count()
  # Editing the wording must not hide an outstanding evidence review.
  reply.press('Control+End')
  reply.press('x')
  assert page.inner_text('#reply-origin')=='Your edits'
  reply.evaluate("e=>e.setSelectionRange(2,9,'backward')")
  page.keyboard.press('Shift+Tab');check();focus_visible()
  review=page.get_by_role('button',name='Review email changes',exact=True)
  assert review.evaluate('e=>e===document.activeElement')
  page.keyboard.press('Enter');check();focus_visible()
  assert page.evaluate("document.activeElement.id==='reply-status'")
  tab_to('.reply-source .actions button:last-child')
  assert page.evaluate('document.activeElement.textContent')=='Keep editing'
  page.keyboard.press('Space');check();focus_visible()
  assert reply.evaluate('e=>[e===document.activeElement,e.selectionStart,e.selectionEnd,e.selectionDirection]')==[True,2,9,'backward']
  assert versions.count()==2 and review.is_visible() and reply.input_value()==sample+'x'
  reply.press('ControlOrMeta+z');check()
  assert reply.input_value()==sample
  review.press('Space');check()
  tab_to('.reply-source button')
  page.keyboard.press('Space');check();focus_visible()
  assert not versions.count() and reply.input_value()==sample and not review.count()
  assert reply.evaluate('e=>e===document.activeElement')
  page.reload();check()
  # Review changed drafts beside the correct deadline, including two tasks for one person.
  warning=page.locator('.draft-warning a')
  page.get_by_text('Simulate new email',exact=True).press('Enter');check()
  page.locator('nav a[href="#briefing"]').press('Enter');check()
  assert not warning.count()  # Untouched suggestion
  for task in ['maya','maya-agenda']:
   page.evaluate("task=>location.hash='draft/'+task",task);check()
   reply.fill(sample+task)
   page.evaluate('''async task=>{
    const {stories}=await import('./newsroom-model.mjs')
    stories.find(s=>s.id===task).messages[0][2]+=' Corrected.'
    location.hash='briefing'
   }''',task);check()
  assert warning.count()==2 and 'Second line' not in page.inner_text('main')
  page.locator('.demo-checks summary').press('Enter');check()
  page.get_by_text('Threads changed during refresh',exact=True).press('Enter');check()
  assert not warning.count()
  page.keyboard.press('Tab');page.keyboard.press('Enter');check()
  assert warning.count()==2
  for task in ['maya-agenda','maya']:
   shortcut=page.locator('.draft-warning a[href="#draft/'+task+'"]')
   assert 'Maya Chen' in shortcut.get_attribute('aria-label')
   shortcut.press('Enter');check()
   assert reply.input_value()==sample+task and 'Email changed' in page.inner_text('#reply-status')
   title='Offer two pilot dates' if task=='maya' else 'Share the workshop agenda'
   expect(reply).to_have_accessible_description(
    ' '.join([title]+[page.locator('#reply-'+part).text_content() for part in ['context','status','origin','notice']]))
   reminder=page.locator('.reply-reminder')
   assert reminder.is_visible()==(width<760)
   if width<760:
    assert reminder.inner_text()=='Maya Chen · Northstar Labs\n'+title
   page.go_back();check();focus_visible()
   assert shortcut.evaluate('e=>e===document.activeElement')
   page.keyboard.press('Enter');check()
   page.get_by_text('I reviewed the thread',exact=True).press('Enter');check()
   assert reply.input_value()==sample+task
   page.get_by_text('← Back',exact=True).press('Enter');check();focus_visible()
   assert shortcut.evaluate('e=>e===document.activeElement')
   assert shortcut.inner_text()=='Check wording'
   # Keep the focus ring clear of the reason when the action wraps on a phone.
   assert shortcut.evaluate('''link=>{
    const r=link.previousElementSibling.getBoundingClientRect(), a=link.getBoundingClientRect()
    const style=getComputedStyle(link)
    const clearance=parseFloat(style.outlineWidth)+parseFloat(style.outlineOffset)
    return a.left-r.right>=clearance || a.top-r.bottom>=clearance
   }''')
   assert 'Maya Chen' in shortcut.get_attribute('aria-label')
   assert 'Second line' not in page.inner_text('main')
   page.keyboard.press('Enter');check()
   assert reply.input_value()==sample+task and 'Check the wording' in page.inner_text('#reply-origin')
   # Undo restores both the private wording and the revision it was based on.
   reply.press('Control+End')
   reply.press('x')
   assert page.inner_text('#reply-origin')=='Your edits'
   reply.press('ControlOrMeta+z')
   assert reply.input_value()==sample+task and 'Check the wording' in page.inner_text('#reply-origin')
   page.go_back();check();focus_visible()
   assert shortcut.evaluate('e=>e===document.activeElement') and shortcut.inner_text()=='Check wording'
   page.keyboard.press('Enter');check()
   reply.fill('Revised '+task)
   page.go_back();check();focus_visible()
   assert not shortcut.count() and page.evaluate('document.activeElement.hash')=='#thread/'+task
   assert '4 replies due today' in page.inner_text('main')
  assert not warning.count()
  page.reload();check()
  # Activity links must land on one email, even within a shared thread.
  click('Activity')
  events=page.locator('.event-link')
  assert events.count()==9
  assert len(set(events.all_inner_texts()))==9
  assert 'From Maya Chen' in events.nth(1).inner_text()
  assert '16:00' in page.locator('.event').nth(1).inner_text()
  request='.event-link[href="#thread/maya/email/pilot-request"]'
  promise='.event-link[href="#thread/maya/email/pilot-promise"]'
  assert len(set(events.evaluate_all("els=>els.map(e=>e.getAttribute('aria-describedby'))")))==9
  expect(page.locator('.event-link[href="#thread/sam/email/price-review"]')).to_have_accessible_description('Waiting on Sam Reed')
  expect(page.locator('.event-link[href="#thread/asha/email/signed"]')).to_have_accessible_description('Check first · No explicit request for a reply.')
  # Match terms within a single message and return to the exact citation.
  search=page.get_by_role('searchbox',name='Find an email')
  tab_to('#email-search')
  tab_to('.mail-direction input:checked')
  for event in events.all():
   page.keyboard.press('Tab')
   assert event.evaluate('''e=>{
    const status=document.getElementById(e.getAttribute('aria-describedby'))
    return e===document.activeElement && e.getBoundingClientRect().top>=0 &&
      status.getBoundingClientRect().bottom<=innerHeight
   }''')
  # Match the reply deadline independently of the email timestamp and wording.
  search.fill('  Maya DUE 12:00  ');check()
  assert events.count()==2 and page.locator('.event-status mark').all_text_contents()==['Due 12:00']*2
  assert not page.locator('.event blockquote mark').count()
  search.press('Enter');check();focus_visible()
  expect(page.locator(request)).to_be_focused()
  expect(page.locator(request)).to_have_accessible_description('Your reply · Due 12:00')
  page.keyboard.press('Escape');check()
  search.fill('Maya due 16:00');check()
  assert events.count()==1 and 'workshop' in events.first.inner_text()
  assert page.inner_text('.event-status mark')=='Due 16:00'
  # A company can have several threads. Keep matches within one email.
  search.fill('Northstar Labs');check()
  assert not page.locator('.event-status mark').count()
  assert events.count()==3 and all('Northstar Labs' in t for t in events.all_inner_texts())
  # Both citations follow the pilot task. The workshop has its own deadline.
  tab_to(request);page.keyboard.press('Enter');check()
  page.locator('.commitment-toggle').press('Enter');check()
  page.go_back();check();focus_visible()
  for selector in [request,promise]:
   expect(page.locator(selector)).to_have_accessible_description('Completed in this demo. No email sent.')
  expect(events.first).to_have_accessible_description('Your reply · Due 16:00')
  assert page.locator(request).evaluate('e=>e===document.activeElement && e.nextElementSibling.getBoundingClientRect().bottom<=innerHeight')
  page.keyboard.press('Enter');check()
  page.locator('.commitment-toggle').press('Enter');check()
  page.go_back();check()
  expect(page.locator(promise)).to_have_accessible_description('Your reply · Due 12:00')
  search.fill('  PACK northSTAR ');check()
  assert events.count()==1
  assert page.locator('.event mark').all_text_contents()==['pack']
  expect(events.first).to_have_accessible_description('Your reply · Due 12:00 “Could you send both options before noon? I’m putting the board pack together.”')
  tab_to(request);page.keyboard.press('Enter');check()
  assert 'board pack' in page.inner_text('article.email-target')
  page.go_back();check();focus_visible()
  assert events.first.evaluate('el=>el===document.activeElement')
  assert search.input_value()=='  PACK northSTAR '
  assert page.locator('.event mark').all_text_contents()==['pack']
  search.fill('northstar');check()
  assert not page.locator('.event mark').count()
  expect(page.locator(request)).to_have_accessible_description('Your reply · Due 12:00')
  search.fill('Northstar shorten');check()
  assert events.count()==0
  # A corrected promise can still match words from the thread title.
  search.fill('two possible dates');check()
  tab_to('.event-link');page.keyboard.press('Enter');check()
  click('Inspect draft');click('Simulate earlier correction')
  page.go_back();check();page.go_back();check();focus_visible()
  assert events.count()==1 and events.first.evaluate('e=>e===document.activeElement')
  assert events.first.get_attribute('aria-describedby').split()[1:]==['email-change','current-quote']
  assert 'two possible dates' in page.inner_text('#email-change')
  assert 'one possible date' in page.inner_text('#current-quote')
  assert not page.locator('#email-change mark').count()
  assert page.locator('#current-quote mark').all_text_contents()==['possible']
  assert page.evaluate('document.querySelector("#current-quote").getBoundingClientRect().bottom <= innerHeight')
  assert page.evaluate("!JSON.stringify(history.state).includes('possible')")
  page.keyboard.press('Enter');check()
  assert 'one possible date' in page.inner_text('article.email-target')
  page.go_back();check()
  assert not page.locator('.email-change').count()
  page.reload();check()
  assert not search.input_value() and not page.locator('.email-change').count()
  # A failed read on Back must not become an empty search or lose the citation.
  search.fill('  Maya dates  ')
  page.locator('input[value=sent]').check();check()
  selected_email=page.locator('.event-link[href="#thread/maya/email/pilot-promise"]')
  selected_email.press('Enter');check()
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   window.heldThread=stories[0]
   stories[0]=null
  }""")
  page.go_back();check()
  assert '5 of 6' in page.inner_text('#activity-detail')
  assert not search.count() and not events.count()
  retry=page.get_by_role('button',name='Retry Activity',exact=True)
  retry.press('Enter');check()
  assert page.locator('.activity-return').evaluate('e=>e===document.activeElement')
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories[0]=window.heldThread
   delete window.heldThread
  }""")
  page.keyboard.press('Tab');check();focus_visible()
  page.keyboard.press('Enter');check();focus_visible()
  assert selected_email.evaluate('e=>e===document.activeElement')
  assert search.input_value()=='  Maya dates  ' and page.locator('input[value=sent]').is_checked()
  search.fill('Maya dates');check()
  for fault,detail in [('One thread missing','5 of 6'),('All reads failed','0 of 6'),('Empty list','came back empty')]:
   page.locator('.demo-checks summary').press('Enter');check()
   page.get_by_role('button',name=fault,exact=True).press('Enter');check()
   assert detail in page.inner_text('#activity-detail')
   assert not page.locator('#email-count,.event').count()
   page.keyboard.press('Tab');check();focus_visible()
   assert retry.evaluate('e=>e===document.activeElement')
   page.keyboard.press('Enter');check();focus_visible()
   assert search.evaluate('e=>e===document.activeElement')
   assert search.input_value()=='Maya dates' and page.locator('input[value=sent]').is_checked()
   assert events.count()==1
  page.reload();check()
  # Search words alone can match both directions, even in one thread.
  search.fill('To Maya Chen');check()
  assert events.count()==2
  tab_to('.mail-direction input:checked')
  page.keyboard.press('ArrowRight');check();focus_visible()
  assert events.count()==1 and 'From Maya Chen' in events.first.inner_text()
  page.keyboard.press('ArrowRight');check();focus_visible()
  assert events.count()==1 and 'To Maya Chen' in events.first.inner_text()
  assert page.inner_text('#email-count')=='1 of 3 sent emails'
  # Jump to the filtered citation without opening it or losing the query.
  search.press('Enter');check();focus_visible()
  assert page.evaluate('document.activeElement.hash')=='#thread/maya/email/pilot-promise'
  assert page.url.endswith('#activity')
  page.keyboard.press('Escape');check();focus_visible()
  assert search.evaluate('e=>e===document.activeElement')
  assert search.input_value()=='To Maya Chen' and page.get_by_role('radio',name='Sent').is_checked()
  tab_to('.mail-direction input:checked')
  page.keyboard.press('Tab');page.keyboard.press('Enter');check()
  assert 'two possible dates' in page.inner_text('article.email-target')
  page.go_back();check();focus_visible()
  assert events.first.evaluate('e=>e===document.activeElement')
  assert search.input_value()=='To Maya Chen' and page.get_by_role('radio',name='Sent').is_checked()
  search.press('Escape');check()
  assert events.count()==3 and all('To ' in t for t in events.all_inner_texts())
  search.fill('signed agreement');check()
  assert events.count()==0 and 'No matching sent emails' in page.inner_text('#email-count')
  assert 'suggested filter change' in page.inner_text('#email-hint')
  page.keyboard.down('Enter');check();focus_visible()
  page.keyboard.down('Enter');page.keyboard.up('Enter');check()
  expect(page.locator('.show-matches')).to_be_focused()
  assert page.get_by_role('radio',name='Sent').is_checked()
  page.keyboard.press('Escape');check();focus_visible()
  expect(search).to_be_focused()
  assert search.input_value()=='signed agreement'
  search.press('Enter');check();focus_visible()
  expect(page.locator('.show-matches')).to_be_focused()
  assert page.inner_text('.show-matches')=='Show 1 received email'
  page.keyboard.press('Enter');check();focus_visible()
  assert page.evaluate("document.activeElement.matches('.mail-direction input:checked') && document.activeElement.value==='received'")
  assert search.input_value()=='signed agreement'
  page.keyboard.press('Tab');page.keyboard.press('Enter');check()
  assert 'signed agreement' in page.inner_text('article.email-target')
  page.go_back();check();focus_visible()
  assert events.first.evaluate('e=>e===document.activeElement')
  assert page.get_by_role('radio',name='Received').is_checked()
  search.fill('missing phrase');check()
  assert not events.count() and not page.locator('.show-matches').count()
  assert 'Try fewer words' in page.inner_text('#email-count')
  search.press('Enter');check()
  expect(search).to_be_focused()
  assert page.locator('#email-hint').is_hidden()
  search.fill('signed agreement');check()
  tab_to('.mail-direction input:checked')
  page.keyboard.press('ArrowRight');check()
  assert events.count()==0
  page.keyboard.press('ArrowRight');check()
  assert events.count()==1 and 'From Asha' in events.first.inner_text()
  search.fill('  PACK  Maya board  ');check()
  assert events.count()==1 and '1 of 9 emails' in page.inner_text('#email-count')
  assert page.evaluate('location.hash')=='#activity'
  tab_to(request);page.keyboard.press('Enter');check()
  assert 'board pack' in page.inner_text('article.email-target')
  page.go_back();check();focus_visible()
  assert page.locator(request).evaluate('e=>e===document.activeElement && e.nextElementSibling.getBoundingClientRect().bottom<=innerHeight')
  assert search.input_value()=='  PACK  Maya board  ' and events.count()==1
  # A new Activity visit must not overwrite a previous search or its citation.
  page.keyboard.press('Enter');check()
  page.locator('nav a[href="#activity"]').press('Enter');check()
  assert search.input_value()=='' and events.count()==9
  search.fill('Leo shorten');check()
  scope='.event-link[href="#thread/leo/email/scope-request"]'
  tab_to(scope);page.keyboard.press('Enter');check()
  assert 'shorten the scope' in page.inner_text('article.email-target')
  def check_visit(query,selector):
   assert search.input_value()==query and events.count()==1
   assert page.locator(selector).evaluate('e=>e===document.activeElement')
   assert 'no longer' not in page.inner_text('#email-count')
   assert page.evaluate('q=>location.hash==="#activity" && !JSON.stringify(history.state).includes(q)',query)
   focus_visible()
  page.go_back();check()
  check_visit('Leo shorten',scope)
  page.go_back();check();page.go_back();check()
  check_visit('  PACK  Maya board  ',request)
  page.go_forward();check();page.go_forward();check()
  check_visit('Leo shorten',scope)
  search.press('Escape');check()
  assert events.count()==9
  page.go_back();check();page.go_back();check()
  check_visit('  PACK  Maya board  ',request)
  search.fill('workshop pilot');check()
  assert not events.count() and 'No matching emails' in page.inner_text('#email-count')
  page.keyboard.press('Escape');check()
  assert search.evaluate('e=>e===document.activeElement') and events.count()==9
  search.fill('16:20');check()
  assert events.count()==1 and 'To Maya Chen' in events.first.inner_text()
  page.keyboard.press('Tab');page.keyboard.press('Space');check()
  assert not search.input_value() and events.count()==9
  tab_to(request)
  page.keyboard.press('Enter');check()
  email=page.locator('article.email-target')
  assert email.evaluate('e => e===document.activeElement')
  assert 'board pack' in email.inner_text() and '08:42' in email.inner_text()
  assert 'Mark as read' in page.inner_text('main') and 'Mark complete' in page.inner_text('main')
  focus_visible()
  # Add a new message, then go back twice. The old list index points elsewhere.
  click('Inspect draft')
  click('Simulate new email')
  click('← Back')
  assert page.evaluate('document.activeElement.textContent')=='Inspect draft'
  page.go_back();check()
  assert events.count()==10 and '09:10' in events.first.inner_text()
  assert not page.locator('.email-change').count()
  assert page.locator(request).evaluate('e=>e===document.activeElement && e.nextElementSibling.getBoundingClientRect().bottom<=innerHeight')
  focus_visible()
  promise=page.locator('a[href="#thread/maya/email/pilot-promise"]')
  assert 'To Maya Chen' in promise.inner_text()
  promise.press('Enter');check()
  assert 'tomorrow' in email.inner_text() and 'board pack' not in email.inner_text()
  assert '15 Dec' in email.inner_text()
  page.evaluate("location.hash='thread/maya-agenda/email/pilot-promise'");check()
  assert 'Selected email unavailable' in page.inner_text('main') and not email.count()
  assert page.evaluate('document.activeElement.matches("p.email-target")')
  page.evaluate("""async () => {
   const {stories} = await import('./newsroom-model.mjs')
   const pilot=stories.find(s=>s.id==='maya')
   pilot.messages.push(['08:42','Maya','Second request','second-request'])
   location.hash='activity'
  }""");check()
  assert events.count()==11 and len(set(events.all_inner_texts()))==11
  page.locator('a[href="#thread/maya/email/second-request"]').press('Enter');check()
  assert 'Second request' in email.inner_text() and 'board pack' not in email.inner_text()
  page.keyboard.press('Tab');check();focus_visible()
  assert email.locator('.private-note:focus').count()==1
  assert private.count()==1
  open_panel(private)
  assert page.inner_text('#context q')=='Second request'
  field.fill('Second only')
  close_panel(private)
  visit_email('pilot-request')
  open_panel(private)
  assert 'board pack' in page.inner_text('#context q') and field.input_value()==''
  close_panel(private)
  visit_email('second-request')
  open_panel(private)
  assert field.input_value()=='Second only'
  close_panel(private)
  # A corrected source can leave the search while another match remains.
  click('Activity')
  search.fill('08:42 Maya');check()
  assert events.count()==2
  page.locator(request).press('Enter');check()
  page.evaluate('''async ()=>{
   const {stories}=await import('./newsroom-model.mjs')
   stories.find(s=>s.id==='maya').messages[1][0]='08:43'
  }''')
  page.go_back();check();focus_visible()
  assert events.count()==1 and search.evaluate('e=>e===document.activeElement')
  assert 'no longer in these results' in page.inner_text('#email-count')
  recovered=page.locator('.outside-search a')
  assert '08:43' in recovered.inner_text()
  assert recovered.evaluate('el=>el.getBoundingClientRect().bottom<=innerHeight')
  assert recovered.get_attribute('href')=='#thread/maya/email/pilot-request'
  tab_to('.outside-search a');focus_visible()
  page.keyboard.press('Enter');check()
  assert 'board pack' in email.inner_text() and '08:43' in email.inner_text()
  page.go_back();check();focus_visible()
  assert recovered.evaluate('el=>el===document.activeElement')
  assert search.input_value()=='08:42 Maya' and events.count()==1
  search.press('Escape');check()
  assert not recovered.count()
  assert events.count()==11 and 'no longer' not in page.inner_text('#email-count')
  page.evaluate('''async ()=>{
   const {stories}=await import('./newsroom-model.mjs')
   stories.find(s=>s.id==='maya').messages[1][0]='08:42'
  }''')
  # Contact citations must distinguish two messages from the same minute.
  page.evaluate("location.hash='contact/maya'");check()
  citations=page.locator('.contact-email a')
  assert citations.count()==5
  assert citations.first.inner_text().endswith('09:10')
  workshop=page.locator('.contact-email').nth(1)
  assert 'Share the workshop agenda' in workshop.inner_text() and 'Due 16:00' in workshop.inner_text()
  assert citations.nth(1).inner_text().endswith('08:50')
  assert citations.nth(2).inner_text().endswith('08:42 · 1 of 2')
  assert citations.nth(3).inner_text().endswith('08:42 · 2 of 2')
  assert citations.last.inner_text().endswith('15 Dec, 16:20')
  follow_source('maya-agenda/email/agenda-request','workshop agenda')
  assert page.locator('main .note a').first.get_attribute('href')=='#thread/maya'
  follow_source('maya/email/pilot-request','board pack')
  follow_source('maya/email/second-request','Second request')
  # The latest source can share a minute with another message in this task.
  click('Briefing')
  follow_source('maya/email/second-request','Second request')
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories[0].messages.at(-1)[3]='pilot-request'
   location.hash='contact/maya'
  }""");check()
  assert 'Email link unavailable' in page.inner_text('main')
  assert page.locator('.contact-email .line small').count()==2
  assert page.locator('.contact-email .email-note').count()==3
  assert not page.locator('.contact-email:has(.line small) button').count()
  assert page.locator('main .email-link').all_text_contents()==['Email from Maya · 16 Dec, 09:10', 'Email from Maya · 16 Dec, 08:50', 'Email to Maya Chen · 15 Dec, 16:20']
  follow_source('maya/email/pilot-promise','two possible dates')
  assert page.locator('main .note a').first.get_attribute('href')=='#thread/maya'
  # Completion must not send keyboard users back to the selected email.
  page.reload();check()
  visit_email('pilot-promise')
  done=page.get_by_role('button',name='Mark complete',exact=True)
  undo=page.get_by_role('button',name='Reopen',exact=True)
  done.press('Enter');check()
  assert undo.evaluate('el=>el===document.activeElement')
  focus_visible()
  assert 'No email sent' in page.inner_text('.commitment-result')
  assert 'tomorrow' in email.inner_text()
  assert page.inner_text('.thread-context b')=='Completed'
  assert 'Mark as read' in page.inner_text('main')
  page.keyboard.press('Space');check()
  assert done.evaluate('el=>el===document.activeElement')
  focus_visible()
  assert not page.locator('.next-reply').count()
  assert 'Due 12:00' in page.inner_text('aside')
  assert page.inner_text('.thread-context b')=='Your reply · Due 12:00'
  # Back to the cited email should restore the changing next-reply link.
  done.press('Space');check()
  onward=page.locator('.next-reply')
  page.keyboard.press('Tab');check();focus_visible()
  assert onward.evaluate('a=>a===document.activeElement && a.hash==="#thread/leo"')
  for target in ['#thread/maya-agenda','#thread/nina','#briefing']:
   page.keyboard.press('Enter');check()
   done.press('Space');check()
   page.go_back();check();focus_visible()
   assert page.url.endswith('#thread/maya/email/pilot-promise')
   assert onward.evaluate('a=>a===document.activeElement') and onward.get_attribute('href')==target
  page.keyboard.press('Shift+Tab');check();focus_visible()
  assert undo.evaluate('el=>el===document.activeElement')
  page.keyboard.press('Enter');check()
  assert not onward.count()
  # Clear the queue, review a separate update, then reopen a commitment.
  click('Briefing')
  page.reload();check()
  for n in range(4):
   page.locator('main .primary').press('Enter');check()
   done.press('Enter');check()
   assert undo.evaluate('el=>el===document.activeElement')
   focus_visible()
   page.keyboard.press('Tab');check();focus_visible()
   assert page.evaluate('document.activeElement.hash')==['#thread/leo','#thread/maya-agenda','#thread/nina','#briefing'][n]
   page.go_back();check()
   assert page.locator('.completed .rowlink').count()==n+1
   if n<3:
    assert page.locator('.completed .rowlink').first.evaluate('el=>el===document.activeElement')
    focus_visible()
  assert 'All replies complete for today.' in page.inner_text('main')
  assert not page.locator('main [href="#people/mine"]').count()
  assert page.locator('.completed .rowlink').count()==4
  assert page.locator('[role=status]').inner_text()==''
  assert 'Waiting on others' in page.inner_text('aside') and 'Sam Reed' in page.inner_text('aside')
  assert page.locator('.lead').count()==1 and 'Asha' in page.locator('.lead').inner_text()
  assert 'No explicit request' in page.inner_text('main')
  assert page.evaluate('document.activeElement.tagName')=='MAIN'
  tab_to('a[href="#thread/asha/email/signed"]')
  focus_visible()
  page.keyboard.press('Enter');check()
  assert email.evaluate('e => e===document.activeElement')
  assert 'signed agreement' in email.inner_text() and 'Mark complete' not in page.inner_text('main')
  page.go_back();check()
  assert page.evaluate('document.activeElement.hash')=='#thread/asha/email/signed'
  focus_visible()
  page.keyboard.press('Enter');check()
  page.get_by_role('button',name='Mark as read',exact=True).press('Enter');check()
  page.go_back();check()
  assert page.evaluate('document.activeElement.tagName')=='MAIN'
  assert 'Nothing new in Check first' in page.inner_text('main')
  assert page.locator('.completed .rowlink').count()==4
  tab_to('a[href="#people/all"]')
  page.keyboard.press('Enter');check()
  assert page.locator('.rowlink').count()==5
  page.go_back();check()
  assert page.evaluate('document.activeElement.hash')=='#people/all'
  focus_visible()
  tab_to('.completed a[href="#thread/maya-agenda"]')
  page.keyboard.press('Enter');check()
  undo.press('Enter');check()
  assert done.evaluate('el=>el===document.activeElement')
  focus_visible()
  page.go_back();check()
  assert page.evaluate('document.activeElement.tagName')=='MAIN'
  assert '1 reply due today' in page.inner_text('main')
  assert 'workshop agenda' in page.locator('.lead').inner_text()
  assert '1 person with replies due' in page.inner_text('main')
  for scenario,detail in [('One thread missing','5 of 6 threads loaded'),
                          ('All reads failed','0 of 6 threads loaded'),
                          ('Threads changed during refresh','Threads changed while the briefing loaded'),
                          ('Empty list','No threads found')]:
   page.locator('.demo-checks summary').press('Enter');check()
   page.get_by_role('button',name=scenario,exact=True).press('Enter');check()
   assert page.evaluate('document.activeElement.tagName')=='H1'
   focus_visible()
   result=page.inner_text('main')
   assert detail in result and '09:10 London' in result
   if scenario=='Threads changed during refresh':
    assert page.locator('main h1').get_attribute('aria-describedby')=='coverage'
    assert detail in page.inner_text('#coverage')
    assert not any(word in result for word in ['threads loaded','reply due','No threads found','undefined'])
    assert not page.locator('main a, main .reply').count()
   assert 'All replies complete' not in result and not page.locator('.lead').count()
   page.keyboard.press('Tab');check();focus_visible()
   assert page.evaluate('document.activeElement.textContent')==('Restore demo threads' if scenario=='Empty list' else 'Retry briefing')
   page.keyboard.press('Enter');check();focus_visible()
   assert page.evaluate('document.activeElement.tagName')=='H1'
   assert '1 reply due today' in page.inner_text('main')
   assert 'workshop agenda' in page.locator('.lead').inner_text()
  # A person leaving the queue must not silently select someone else.
  page.reload();check()
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   window.originalThread=stories[0]
   stories[0]=null
   location.hash='people/mine/leo'
  }""");check()
  assert '5 of 6' in page.inner_text('#people-detail')
  retry=page.get_by_role('button',name='Retry People',exact=True)
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories[0]=stories[1]
  }""")
  retry.press('Enter');check()
  assert '4 of 6' in page.inner_text('#people-detail')
  assert not page.locator('.rowlink').count()
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories[0]=window.originalThread
   delete window.originalThread
  }""")
  retry.press('Enter');check()
  assert page.evaluate('document.activeElement.hash')=='#people/mine/leo'
  # Missing data must not turn into a zero count or a different person.
  for scenario,detail in [('One thread missing','5 of 6'),('All reads failed','0 of 6'),('Empty list','list came back empty')]:
   page.locator('.demo-checks summary').press('Enter');check()
   page.get_by_role('button',name=scenario,exact=True).press('Enter');check()
   notice=page.locator('.person-return')
   assert notice.evaluate('e=>e===document.activeElement')
   assert detail in notice.inner_text()
   assert notice.get_attribute('aria-describedby')=='people-detail'
   assert not page.locator('.rowlink,.people-grid,main .tab').count()
   assert 'No outstanding replies' not in page.inner_text('main')
   page.keyboard.press('Tab');check();focus_visible()
   assert page.evaluate('document.activeElement.textContent')=='Retry People'
   page.keyboard.press('Enter');check();focus_visible()
   assert page.evaluate('document.activeElement.hash')=='#people/mine/leo'
   assert 'Due 14:00' in page.inner_text('.replies')
  for label in ['All people · 5','I owe a reply · 3']:
   page.get_by_role('link',name=label,exact=True).press('Enter');check()
   assert page.locator('.rowlink[aria-current]').get_attribute('href').endswith('/leo')
   assert 'Leo Ortiz' in page.inner_text('.people-grid h2')
  page.locator('.reply').press('Enter');check()
  done.press('Enter');check()
  page.go_back();check()
  assert page.locator('.person-return').evaluate('el=>el===document.activeElement')
  focus_visible()
  assert 'No replies due to Leo Ortiz' in page.inner_text('.person-return')
  assert page.locator('.rowlink').count()==2 and not page.locator('.rowlink[aria-current]').count()
  assert not page.locator('.people-grid .note').count()
  page.keyboard.press('Tab');check();focus_visible()
  assert page.evaluate('document.activeElement.hash')=='#people/all/leo'
  page.keyboard.press('Enter');check()
  assert 'Leo Ortiz' in page.inner_text('.people-grid h2')
  assert page.locator('.rowlink[aria-current] b.tag').inner_text().casefold()=='completed'
  page.evaluate("location.hash='people/all/unknown'");check()
  assert 'Person unavailable' in page.inner_text('.person-return')
  assert not page.locator('.rowlink[aria-current]').count()
  # A check-first update has its own source and read state, separate from replies.
  page.evaluate("location.hash='briefing'");check()
  page.reload();check()
  update=page.locator('article:has([href="#thread/asha"])')
  assert 'No explicit request' in update.inner_text()
  assert 'signed agreement' in update.locator('blockquote').inner_text()
  assert update.locator('.update-state').inner_text()=='Unread'
  def check_quotation():
   source=page.locator('figure .email-link:focus')
   quote=source.locator('xpath=ancestor::figure').locator('blockquote')
   expect(source).to_have_accessible_description(quote.inner_text())
   box=quote.bounding_box()
   assert box['y']>=0 and box['y']+box['height']<=height
   focus_visible()
  # Start with the citation at the top edge, then move back from Mark as read.
  update.locator('button').focus()
  update.locator('.email-link').evaluate("a=>a.scrollIntoView({block:'start'})")
  page.keyboard.press('Shift+Tab');check()
  check_quotation()
  follow_source('asha/email/signed','signed agreement')
  check_quotation()
  page.keyboard.press('Tab');check();focus_visible()
  assert update.locator('button').evaluate('el=>el===document.activeElement')
  page.keyboard.press('Space');check();focus_visible()
  assert update.locator('.update-state').inner_text()=='Read'
  assert '4 replies due' in page.inner_text('main')
  page.keyboard.press('Shift+Tab');check()
  page.keyboard.press('Enter');check()
  assert page.get_by_role('button',name='Mark as unread',exact=True).count()==1
  assert not done.count()
  page.go_back();check();focus_visible()
  assert update.locator('.update-state').inner_text()=='Read'
  page.keyboard.press('Tab')
  page.keyboard.press('Enter');check()
  assert update.locator('.update-state').inner_text()=='Unread'
  # A promise from someone else stays separate from both updates and my queue.
  waiting=page.locator('.waiting')
  assert 'Sam Reed · River' in waiting.inner_text()
  assert 'Sam is reviewing the price.' in waiting.inner_text()
  assert '12 Dec, 11:30' in waiting.locator('figcaption').inner_text()
  follow_source('sam/email/price-review','review the price')
  check_quotation()
  page.keyboard.press('Tab');check();focus_visible()
  assert waiting.locator('button').evaluate('el=>el===document.activeElement')
  page.keyboard.press('Space');check();focus_visible()
  assert waiting.locator('.update-state').inner_text()=='Read'
  assert update.locator('.update-state').inner_text()=='Unread'
  assert '4 replies due today' in page.inner_text('main')
  for _ in range(4):
   page.locator('main .primary').press('Enter');check()
   done.press('Enter');check()
   page.go_back();check()
  assert 'All replies complete' in page.inner_text('main')
  assert waiting.locator('.update-state').inner_text()=='Read'
  follow_source('sam/email/price-review','review the price')
  check_quotation()
  waiting.locator('h3 a').press('Enter');check()
  assert not done.count() and not page.locator('.email-target').count()
  page.go_back();check();focus_visible()
  assert waiting.locator('h3 a').evaluate('el=>el===document.activeElement')
  # The lead citation can also move into a collapsed completed row.
  page.reload();check()
  page.locator('main a[href="#thread/maya/email/pilot-request"]').press('Enter');check()
  done.press('Space');check()
  page.go_back();check();focus_visible()
  assert page.locator('.completed .rowlink:focus').get_attribute('href')=='#thread/maya'
  assert not page.locator('.completed details[open]').count()
  # Inspect two deadlines, follow the second citation and complete it.
  page.reload();check()
  later=page.locator('.later-replies li')
  assert later.count()==3 and not page.locator('.deadline-evidence[open]').count()
  for i in [0,1]:
   later.nth(i).locator('.rowlink').focus()
   page.keyboard.press('Tab');check();focus_visible()
   assert later.nth(i).locator('summary').evaluate('el=>el===document.activeElement')
   page.keyboard.press('Space');check()
   assert later.nth(i).locator('blockquote').is_visible()
  assert 'Leo needs the shorter scope' in later.first.inner_text()
  assert 'Maya needs the outline' in later.nth(1).inner_text()
  page.keyboard.press('Tab');check();focus_visible()
  assert page.evaluate('document.activeElement.hash')=='#thread/maya-agenda/email/agenda-request'
  follow_source('maya-agenda/email/agenda-request','workshop agenda')
  check_quotation()
  assert page.locator('.deadline-evidence[open]').count()==2
  assert '4 replies due today' in page.inner_text('main') and 'Unread' in later.nth(1).inner_text()
  page.keyboard.press('Enter');check()
  done.press('Enter');check()
  page.go_back();check();focus_visible()
  assert page.locator('.completed a[href="#thread/maya-agenda"]').evaluate('el=>el===document.activeElement')
  assert later.count()==2 and '3 replies due today' in page.inner_text('main')
  assert later.first.locator('blockquote').is_visible()
  assert 'pilot dates' in page.locator('.lead').inner_text()
  # Closing a reply should not reuse its open deadline or present a sent receipt.
  history=page.locator('.completed')
  assert 'sends no email' in history.inner_text()
  assert not history.locator('details[open]').count()
  page.keyboard.press('Tab');check();focus_visible()
  assert history.locator('summary:focus').inner_text()=='Latest email · 16 Dec, 08:50'
  page.keyboard.press('Space');check()
  assert 'workshop agenda' in history.locator('blockquote').inner_text()
  assert 'Maya needs the outline' not in history.inner_text()
  page.keyboard.press('Tab');check();focus_visible()
  assert history.locator('.email-link:focus').count()==1
  follow_source('maya-agenda/email/agenda-request','workshop agenda')
  check_quotation()
  assert 'Unread' in history.inner_text() and later.count()==2
  # Threads follows deadline order and restores focus by task after a move.
  page.reload();check()
  page.locator('nav a[href="#threads"]').press('Enter');check()
  pending=page.locator('.thread-queue > ol .rowlink')
  jump=page.locator('.queue-jump')
  assert not jump.count()
  assert pending.evaluate_all('rows=>rows.map(a=>a.hash)')==[
   '#thread/maya','#thread/leo','#thread/maya-agenda','#thread/nina']
  assert '3 people' in page.locator('.thread-queue > p').inner_text()
  assert page.locator('aside .rowlink').count()==2
  assert page.locator('main .rowlink').count()==6
  tab_to('a[href="#thread/maya-agenda"]')
  page.keyboard.press('Enter');check()
  page.get_by_role('button',name='Mark as read',exact=True).press('Space');check()
  page.go_back();check();focus_visible()
  assert 'Read' in pending.nth(2).inner_text() and pending.count()==4
  assert 'Unread' in pending.first.inner_text()
  page.keyboard.press('Enter');check()
  done.press('Space');check()
  page.go_back();check();focus_visible()
  assert pending.count()==3
  assert page.locator('.completed .rowlink').evaluate('a=>a===document.activeElement && a.hash==="#thread/maya-agenda"')
  page.keyboard.press('Enter');check()
  undo.press('Enter');check()
  page.go_back();check();focus_visible()
  assert pending.nth(2).evaluate('a=>a===document.activeElement && a.hash==="#thread/maya-agenda"')
  assert not page.locator('.completed').count()
  sam=page.locator('aside a[href="#thread/sam"]')
  assert 'Latest email · 12 Dec, 11:30 · Unread' in sam.inner_text()
  sam.press('Enter');check()
  assert not done.count()
  page.get_by_role('button',name='Mark as read',exact=True).press('Space');check()
  page.go_back();check();focus_visible()
  assert sam.evaluate('a=>a===document.activeElement')
  assert 'Latest email · 12 Dec, 11:30 · Read' in sam.inner_text()
  assert '16 Dec, 08:56 · Unread' in page.locator('aside a[href="#thread/asha"]').inner_text()
  assert pending.count()==4
  # Inspect the source without implying that a reply is due.
  for task,question,reason,email_id,words in [
    ('sam','Why you’re waiting','reviewing the price','price-review','review the price'),
    ('asha','Why check first','No explicit request','signed','signed agreement')]:
   item=page.locator('aside article:has(a[href="#thread/'+task+'"])')
   item.locator('.rowlink').focus()
   page.keyboard.press('Tab');check();focus_visible()
   assert item.locator('summary:focus').inner_text()==question
   # Opening a question at the foot of the viewport must expose the reason
   # before Tab can scroll to the email and hide a regression.
   item.locator('summary').evaluate("s=>s.scrollIntoView({block:'end'})")
   page.keyboard.press('Space');check()
   assert item.locator('summary:focus').count()==1
   assert item.locator('details').evaluate("""d=>{
     const {top,bottom,height}=d.getBoundingClientRect()
     return top>=4 && (height+16<=innerHeight ? bottom<=innerHeight-4 : top<=9)
   }""")
   assert reason in item.locator('details p').inner_text()
   assert words in item.locator('blockquote').inner_text()
   page.keyboard.press('Tab');check();focus_visible()
   assert item.locator('a.email-link:focus').count()==1
   follow_source(task+'/email/'+email_id,words)
   assert pending.count()==4
  assert page.locator('aside details[open]').count()==2
  assert '· Read' in sam.inner_text() and '· Unread' in page.locator('aside a[href="#thread/asha"]').inner_text()
  # Check both sides of a promise without changing read or completion state.
  deadlines=page.locator('.thread-queue details')
  assert deadlines.count()==4 and not page.locator('.thread-queue details[open]').count()
  for i,words in [(0,'board pack'),(1,'by 14:00')]:
   pending.nth(i).focus()
   page.keyboard.press('Tab');check();focus_visible()
   assert deadlines.nth(i).locator('summary').evaluate('e=>e===document.activeElement')
   page.keyboard.press('Space');check()
   assert words in deadlines.nth(i).locator('blockquote').inner_text()
  page.keyboard.press('Tab');check();focus_visible()
  assert page.evaluate('document.activeElement.hash')=='#thread/leo/email/scope-promise'
  follow_source('leo/email/scope-promise','by 14:00')
  assert page.locator('.thread-queue details[open]').count()==2
  assert pending.count()==4 and 'Unread' in pending.nth(1).inner_text()
  page.keyboard.press('Enter');check()
  done.press('Space');check()
  page.go_back();check();focus_visible()
  assert page.locator('.completed a[href="#thread/leo"]').evaluate('a=>a===document.activeElement')
  assert pending.count()==3 and deadlines.first.locator('blockquote').is_visible()
  page.keyboard.press('Tab');check();focus_visible()
  assert page.locator('.completed summary:focus').inner_text()=='Latest email · 16 Dec, 08:14'
  page.keyboard.press('Enter');check()
  page.keyboard.press('Tab');check();focus_visible()
  assert 'Email to Leo' in page.locator('.completed .email-link:focus').inner_text()
  follow_source('leo/email/scope-promise','by 14:00')
  page.keyboard.press('Enter');check()
  undo.press('Space');check()
  page.go_back();check();focus_visible()
  assert pending.nth(1).evaluate('a=>a===document.activeElement')
  assert not deadlines.nth(1).evaluate('d=>d.open')
  assert pending.count()==4 and 'Unread' in pending.nth(1).inner_text()
  # Draft order follows the commitments, even with two replies to one person.
  page.reload();check()
  for task in ['nina','maya-agenda','maya','sam']:
   page.locator('main a[href="#thread/'+task+'"]').press('Enter');check()
   page.get_by_text('Inspect draft',exact=True).press('Enter');check()
   reply.fill('Private wording for '+task)
   page.locator('nav [href="#threads"]').press('Enter');check()
  def draft_ids(title):
   return page.locator('.edited-drafts').filter(has=page.get_by_role('heading',name=title,exact=True)).locator('a').evaluate_all(
    'links=>links.map(a=>a.hash.slice(7))')
  assert draft_ids('Resume a draft')==['maya','maya-agenda','nina']
  assert draft_ids('Other drafts')==['sam']
  expect(jump).to_have_accessible_name('Next reply by 12:00 Maya Chen · Offer two pilot dates View in queue')
  tab_to('.queue-jump')
  page.keyboard.press('Enter');check();focus_visible()
  assert pending.first.evaluate('a=>a===document.activeElement && a.hash==="#thread/maya"')
  assert page.url.endswith('#threads')
  page.keyboard.press('Tab');check()
  assert deadlines.first.locator('summary').evaluate('e=>e===document.activeElement')
  assert 'Private wording' not in page.inner_text('main')
  assert not page.locator('.queue-draft-status').count()
  page.locator('main a[href="#draft/maya"]').press('Enter');check()
  page.get_by_text('Simulate new email',exact=True).press('Enter');check()
  page.locator('nav [href="#threads"]').press('Enter');check()
  # Completing Maya's workshop offers her pilot reply, including its own draft warning.
  page.locator('main a[href="#thread/maya-agenda"]').press('Enter');check()
  done.press('Space');check()
  assert undo.evaluate('el=>el===document.activeElement')
  page.keyboard.press('Tab');check();focus_visible()
  handoff=page.locator('.next-reply')
  assert handoff.evaluate('a=>a===document.activeElement && a.hash==="#thread/maya"')
  expect(handoff).to_have_accessible_name(re.compile('Offer two pilot dates.*Draft · Email changed'))
  assert 'Private wording' not in page.inner_text('.commitment-result')
  page.keyboard.press('Shift+Tab');check()
  assert undo.evaluate('el=>el===document.activeElement')
  page.keyboard.press('Enter');check()
  assert not handoff.count()
  page.go_back();check()
  expect(jump).to_have_accessible_name(re.compile('Draft · Email changed'))
  jump.press('Enter');check();focus_visible()
  assert pending.first.evaluate('a=>a===document.activeElement')
  expect(pending.first).to_have_accessible_name(re.compile('Draft · Email changed'))
  assert pending.locator('.queue-draft-status').count()==1
  assert 'Private wording' not in page.inner_text('main')
  page.keyboard.press('Tab');check()
  assert deadlines.first.locator('summary').evaluate('e=>e===document.activeElement')
  page.locator('main a[href="#thread/maya"]').press('Enter');check()
  done.press('Space');check()
  page.go_back();check();focus_visible()
  assert draft_ids('Resume a draft')==['maya-agenda','nina']
  assert not page.locator('.queue-draft-status').count()
  assert 'Next reply by 14:00' in jump.inner_text() and 'Leo Ortiz' in jump.inner_text()
  jump.press('Space');check();focus_visible()
  assert pending.first.evaluate('a=>a===document.activeElement && a.hash==="#thread/leo"')
  assert draft_ids('Other drafts')==['maya','sam'] and pending.count()==3
  page.locator('main a[href="#draft/maya"]').press('Enter');check()
  assert reply.input_value()=='Private wording for maya'
  page.go_back();check();focus_visible()
  assert page.evaluate('document.activeElement.hash')=='#draft/maya'
  # An opened suggestion is not an edit. Returning to a draft keeps the exact task.
  page.reload();check()
  thread=page.locator('main a[href="#thread/maya"]')
  resume=page.locator('main a[href="#draft/maya"]')
  thread.press('Enter');check()
  page.get_by_text('Inspect draft',exact=True).press('Enter');check()
  origin=page.locator('#reply-origin')
  suggestion=reply.input_value()
  assert origin.inner_text()=='Suggested reply · Check before use.'
  assert 'reply-origin' in reply.get_attribute('aria-describedby').split()
  page.locator('nav [href="#threads"]').press('Enter');check()
  assert not page.locator('.edited-drafts').count()
  thread.press('Enter');check()
  page.get_by_text('Inspect draft',exact=True).press('Enter');check()
  words='Tuesday  at noon?\nSecond option — Friday.'
  reply.fill(words)
  page.go_back();check();focus_visible()
  thread_draft=page.locator('aside a.primary')
  assert thread_draft.inner_text()=='Resume draft' and thread_draft.evaluate('a=>a===document.activeElement')
  assert 'Second option' not in page.inner_text('main')
  page.keyboard.press('Enter');check()
  assert reply.input_value()==words
  page.get_by_text('Simulate new email',exact=True).press('Enter');check()
  page.go_back();check();focus_visible()
  assert thread_draft.inner_text()=='Review draft' and thread_draft.evaluate('a=>a===document.activeElement')
  expect(thread_draft).to_have_accessible_description('Email changed since you drafted')
  assert page.locator('#thread-draft-warning').evaluate('e=>e.getBoundingClientRect().top>=0')
  assert 'Second option' not in page.inner_text('main')
  page.keyboard.press('Enter');check()
  assert reply.input_value()==words
  page.locator('nav [href="#threads"]').press('Enter');check()
  assert 'Email changed' in resume.inner_text() and 'Due 12:00' in resume.inner_text()
  assert 'Second option' not in page.inner_text('main') and pending.count()==4
  assert not jump.count()
  page.keyboard.press('Tab');check();focus_visible()
  assert resume.evaluate('a=>a===document.activeElement')
  page.keyboard.press('Enter');check()
  assert reply.input_value()==words and 'Thursday is no longer possible' in page.inner_text('.reply-source')
  # People keeps the warning on the affected commitment, next to its evidence.
  def check_people_draft(label):
   page.locator('nav [href="#people"]').press('Enter');check()
   pilot=page.locator('.reply[href="#thread/maya"]')
   expect(pilot).to_have_accessible_name(re.compile('Draft · '+label))
   assert page.locator('.replies .queue-draft-status').count()==1
   assert 'Second option' not in page.inner_text('main')
   pilot.focus()
   page.keyboard.press('Tab');check();focus_visible()
   assert page.evaluate('document.activeElement.hash').startswith('#thread/maya/email/')
   assert 'Thursday is no longer possible' in replies.first.locator('blockquote').inner_text()
   page.go_back();check()
   assert reply.input_value()==words
  check_people_draft('Email changed')
  assert origin.inner_text()=='Your edits · The thread changed. Check the wording.'
  page.get_by_text('I reviewed the thread',exact=True).press('Enter');check()
  check_people_draft('Check wording')
  page.go_back();check();focus_visible()
  assert resume.evaluate('a=>a===document.activeElement') and 'Email changed' not in resume.inner_text()
  assert 'Check wording' in resume.inner_text() and 'Due 12:00' in resume.inner_text()
  expect(thread).to_have_accessible_name(re.compile('Draft · Check wording'))
  assert 'Second option' not in page.inner_text('main')
  page.keyboard.press('Enter');check()
  assert reply.input_value()==words
  assert 'Check the wording' in origin.inner_text()
  reply.fill('Would Friday work?')
  assert origin.inner_text()=='Your edits'
  reply.fill(suggestion)
  assert origin.inner_text()=='Suggested reply · The thread changed. Check the wording.'
  page.go_back();check();focus_visible()
  assert not resume.count() and thread.evaluate('a=>a===document.activeElement')
  assert not thread.locator('.queue-draft-status').count()
  # Same sender, minute and email ID in two threads must still identify the right one.
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories.find(s=>s.id==='maya').messages.push(['08:50','Maya','Pilot clarification','agenda-request'])
   location.hash='contact/maya-agenda'
  }""");check()
  for name,route,words in [('Offer two pilot dates','maya','Pilot clarification'),
                           ('Share the workshop agenda','maya-agenda','workshop agenda')]:
   label='Email from Maya · 16 Dec, 08:50 · '+name
   citation=page.get_by_role('link',name=label,exact=True)
   assert citation.get_attribute('href')=='#thread/'+route+'/email/agenda-request'
   follow_source(route+'/email/agenda-request',words)
  assert page.locator('main .note a').first.get_attribute('href')=='#thread/maya-agenda'
  # Same sender, minute and email ID on two different tasks. Keep notes separate.
  pilot_note=page.get_by_role('button',name='Private note on this email · Email from Maya · 16 Dec, 08:50 · Offer two pilot dates',exact=True)
  workshop_note=page.get_by_role('button',name='Private note on this email · Email from Maya · 16 Dec, 08:50 · Share the workshop agenda',exact=True)
  pilot_note.focus()
  # The visible name changes after a draft or save, so keep a stable locator.
  control=page.locator('.contact-email:has(a[href="#thread/maya/email/agenda-request"]) .email-note')
  open_panel(control)
  assert page.inner_text('#context q')=='Pilot clarification'
  field.fill('Check pilot timing')
  close_panel(control)
  assert control.inner_text()=='Resume private note'
  open_panel(workshop_note)
  assert not field.input_value() and 'workshop agenda' in page.inner_text('#context q')
  close_panel(workshop_note)
  only.press('Space');check()
  assert not control.count() and workshop_note.is_visible()
  only.press('Space');check()
  open_panel(control)
  assert field.input_value()=='Check pilot timing'
  close_panel(control,True)
  assert control.locator('small').inner_text()=='1 note saved in this tab · Latest is Note 1'
  assert 'Check pilot timing' not in page.inner_text('main')
  assert not workshop_note.locator('small').count()
  open_panel(control)
  assert earlier.all_text_contents()==['Check pilot timing']
  close_panel(control)
  # A saved email on a different thread can share both its timestamp and ID.
  noted=page.get_by_role('checkbox',name='With saved notes',exact=True)
  only.focus()
  page.keyboard.press('Tab');check();focus_visible()
  assert noted.evaluate('e=>e===document.activeElement')
  page.keyboard.press('Space');check()
  assert page.inner_text('#contact-count')=='1 of 5 emails'
  assert control.is_visible() and not workshop_note.count()
  follow_source('maya/email/agenda-request','Pilot clarification')
  assert noted.is_checked() and control.is_visible()
  sent.press('Space');check()
  assert page.inner_text('#contact-count')=='No sent emails with saved notes.'
  page.get_by_role('button',name='Show 1 received email with saved notes').press('Enter');check()
  assert noted.is_checked() and not sent.is_checked()
  assert page.evaluate('document.activeElement.hash')=='#thread/maya/email/agenda-request'
  only.press('Space');check()
  assert not page.locator('.contact-email').count()
  assert page.inner_text('#contact-count')=='No emails with saved notes in this thread.'
  tab_to('.show-matches');focus_visible()
  expect(page.locator('.show-matches')).to_have_accessible_name('Show 1 email with saved notes across threads')
  page.keyboard.press('Enter');check();focus_visible()
  assert not only.is_checked() and noted.is_checked()
  assert page.inner_text('#contact-count')=='1 of 5 emails'
  assert page.evaluate('document.activeElement.hash')=='#thread/maya/email/agenda-request'
  page.keyboard.press('Enter');check()
  assert 'Pilot clarification' in page.inner_text('article.email-target')
  page.go_back();check();focus_visible()
  assert not only.is_checked() and noted.is_checked()
  assert page.evaluate('document.activeElement.hash')=='#thread/maya/email/agenda-request'
  assert control.is_visible() and 'Check pilot timing' not in page.inner_text('main')
  noted.press('Space');check()
  assert workshop_note.is_visible() and page.locator('.contact-email').count()==5
  # Notes started from a whole thread follow the email ID across entry points.
  page.reload();check()
  page.evaluate("location.hash='thread/maya'");check()
  notes=page.locator('article .email-note')
  assert notes.count()==2
  private.focus()
  page.keyboard.press('Tab');check();focus_visible()
  assert notes.first.evaluate('e=>e===document.activeElement')
  open_panel(notes.first)
  assert 'tomorrow' in page.inner_text('#context q')
  field.fill('Promise from thread')
  close_panel(notes.first)
  assert notes.first.inner_text()=='Resume private note'
  assert 'Resume private note' in notes.first.get_attribute('aria-label')
  assert 'Promise from thread' not in page.inner_text('main')
  assert notes.last.inner_text()=='Private note on this email'
  page.keyboard.press('Tab');check();focus_visible()
  assert notes.last.evaluate('e=>e===document.activeElement')
  open_panel(notes.last)
  assert not field.input_value() and 'board pack' in page.inner_text('#context q')
  close_panel(notes.last)
  open_panel(private)
  assert not field.input_value() and page.inner_text('#prompt')=='Note about this task'
  close_panel(private)
  visit_email('pilot-promise')
  assert not notes.count()
  open_panel(private)
  assert field.input_value()=='Promise from thread'
  close_panel(private,True)
  page.evaluate("location.hash='thread/maya'");check()
  assert notes.first.locator('small').inner_text()=='1 note saved in this tab · Latest is Note 1'
  assert 'Resume' not in notes.first.inner_text()
  assert '1 note saved in this tab · Latest is Note 1' in notes.first.get_attribute('aria-label')
  open_panel(notes.first)
  field.fill('Another thought')
  close_panel(notes.first)
  assert 'Resume private note' in notes.first.inner_text()
  assert notes.first.locator('small').inner_text()=='1 note saved in this tab · Latest is Note 1'
  open_panel(notes.first)
  field.fill('')
  close_panel(notes.first)
  assert 'Resume' not in notes.first.inner_text()
  assert notes.last.inner_text()=='Private note on this email'
  visit_email('pilot-promise')
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories[0].messages.push(['08:42','Maya','A second request','second'],
     ['08:42','Maya','Missing ID'],['08:42','Maya','Duplicate ID','pilot-promise'])
   location.hash='thread/maya'
  }""");check()
  assert page.inner_text('main').count('Private note unavailable')==3
  assert notes.count()==2
  assert notes.first.get_attribute('aria-label')!=notes.last.get_attribute('aria-label')
  open_panel(notes.last)
  assert page.inner_text('#context q')=='A second request'
  assert earlier.all_text_contents()==['Promise from thread']
  close_panel(notes.last)
  # Threads distinguishes task and email drafts without exposing the note text.
  page.reload();check()
  open_panel(private)
  field.fill('Private task wording')
  close_panel(private)
  open_panel(notes.last)
  field.fill('Private request wording')
  close_panel(notes.last)
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories[0].messages.push(['08:42','Maya','Another request','second'])
   location.hash='threads'
  }""");check()
  shortcuts=page.locator('.unfinished-notes button')
  assert shortcuts.count()==2 and 'Task note' in shortcuts.first.inner_text()
  assert 'pilot-request' in shortcuts.last.inner_text() and 'Thread changed' in shortcuts.last.inner_text()
  assert all('Cited email unchanged' in text for text in shortcuts.all_inner_texts())
  assert 'wording' not in page.inner_text('main')
  tab_to('.unfinished-notes button')
  page.keyboard.press('Tab');check();focus_visible()
  assert shortcuts.last.evaluate('e=>e===document.activeElement')
  open_panel(shortcuts.last)
  assert field.input_value()=='Private request wording' and 'board pack' in page.inner_text('#context q')
  assert page.inner_text('#proceed')=='Review note'
  close_panel(shortcuts.last)
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories[0].messages[1][2]='Corrected private request'
   location.hash='activity'
  }""");check()
  click('Threads')
  assert all('Email changed' in text for text in shortcuts.all_inner_texts())
  assert 'Corrected private request' not in page.inner_text('.unfinished-notes')
  open_panel(shortcuts.last)
  assert field.input_value()=='Private request wording'
  page.locator('#proceed').press('Enter');check()
  def check_target(target):
   label=target+' · Maya Chen · Offer two pilot dates'
   assert page.inner_text('#context strong')==label
   for control in ['#panel','[value=confirm]']:
    assert 'context' in page.locator(control).get_attribute('aria-describedby').split()
  check_target('Email note · pilot-request')
  assert 'Corrected private request' in page.inner_text('#context')
  assert 'board pack' in page.inner_text('#context')
  close_panel(shortcuts.last)
  open_panel(shortcuts.first)
  assert field.input_value()=='Private task wording'
  page.locator('#proceed').press('Enter');check()
  check_target('Task note')
  assert 'board pack' in page.inner_text('#context')
  page.locator('#edit-feedback').press('Enter');check()
  assert field.input_value()=='Private task wording'
  field.fill('')
  page.keyboard.press('Escape');check();focus_visible()
  assert shortcuts.count()==1 and page.evaluate('document.activeElement.hash')=='#thread/maya'
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories[0].messages.push(['08:42','Maya','Duplicate','pilot-request'])
   location.hash='activity'
  }""");check()
  click('Threads')
  # An ambiguous ID must not strand the draft or attach it to a different email.
  assert shortcuts.count()==1 and 'Cannot identify' in shortcuts.inner_text()
  assert 'Private request wording' not in page.inner_text('main')
  tab_to('.unfinished-notes button')
  page.keyboard.press('Enter');check();focus_visible()
  recovery=page.get_by_role('dialog',name='Private note · Read only')
  recovered=recovery.locator('textarea')
  assert recovered.evaluate('e=>e.readOnly') and recovered.input_value()=='Private request wording'
  assert recovery.locator('button').all_text_contents()==['Close','Select note text']
  tab_to('.unmatched-note button:last-of-type')
  page.keyboard.press('Space');check();focus_visible()
  assert recovered.evaluate('e=>e===document.activeElement && e.selectionStart===0 && e.selectionEnd===e.value.length')
  tab_to('.unmatched-note summary')
  page.keyboard.press('Enter');check()
  assert 'board pack' in recovery.locator('q').inner_text()
  assert 'Duplicate' not in recovery.inner_text() and 'Corrected private request' not in recovery.inner_text()
  page.keyboard.press('Escape');check();focus_visible()
  assert not page.locator('.unmatched-note').count() and shortcuts.evaluate('e=>e===document.activeElement')
  page.reload();check()
  assert not page.locator('.unfinished-notes').count()
  # Task and email notes may share the same source, sender and minute.
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories[0].messages.push(['08:42','Maya','Second request','second'])
   location.hash='thread/maya'
  }""");check()
  for trigger,text in [(private,'General'),(notes.nth(1),'First'),(notes.last,'Second')]:
   open_panel(trigger)
   field.fill(text)
   close_panel(trigger,True)
  expect(private).to_have_accessible_name('Private task note 1 note saved in this tab · Latest is Note 1')
  assert notes.last.locator('small').inner_text()=='1 note saved in this tab · Latest is Note 3'
  toggle=page.locator('.note-filter')
  shown=page.locator('#earlier article:visible p')
  for trigger,expected in [(notes.last,['Second']),(notes.first,[]),(private,['General'])]:
   open_panel(trigger)
   assert shown.all_text_contents()==['Second','First','General']
   if trigger is not private:
    expected_id='second' if expected else 'pilot-promise'
    assert page.inner_text('#context .note-source').startswith('Email note · '+expected_id+' · ')
   labels=page.locator('.note-entry strong').all_text_contents()
   for i,target in enumerate(['Email note · second · Maya','Email note · pilot-request · Maya','Task note']):
    assert labels[i]==target+' · 16 Dec, 08:42'
    expect(page.locator('.note-entry').nth(i)).to_have_accessible_name(labels[i]+' · Note '+str(3-i)+' · Saved in this tab')
   assert toggle.get_attribute('aria-pressed')=='false'
   field.fill('Keep my draft')
   assert saved.is_visible()==bool(expected)
   if expected:
    tab_to('#check-feedback')
    page.keyboard.press('Enter');check()
    assert shown.all_text_contents()==expected
    assert toggle.get_attribute('aria-pressed')=='true'
    entry=page.locator('.note-entry:focus')
    expect(entry).to_have_accessible_description(expected[0])
    page.keyboard.press('Tab');check();focus_visible()
    assert page.locator('summary:focus').count()==1
    page.keyboard.press('Tab');check();focus_visible()
    assert page.evaluate('document.activeElement.textContent')=='Return to editor'
    page.keyboard.press('Enter');check();focus_visible()
    assert field.evaluate('e=>e===document.activeElement') and field.input_value()=='Keep my draft'
    tab_to('.note-filter')
    page.keyboard.press('Space');check()
   tab_to('.note-filter')
   page.keyboard.press('Space');check();focus_visible()
   assert toggle.evaluate('el=>el===document.activeElement')
   assert toggle.get_attribute('aria-pressed')=='true'
   assert shown.all_text_contents()==expected
   assert page.inner_text('.note-count')==str(len(expected))+' of 3 notes'
   page.keyboard.press('Enter');check()
   assert shown.count()==3 and field.input_value()=='Keep my draft'
   close_panel(trigger)
  open_panel(feedback)
  assert not toggle.count() and not earlier.count()
  close_panel(feedback)
  # A saved shortcut updates the exact thread without disclosing the note.
  click('Threads')
  receipt=page.locator('.rowlink[href="#thread/maya"] .saved-notes')
  assert page.locator('.saved-notes').count()==1
  assert receipt.inner_text()=='Saved in this tab · 1 task note, 2 email notes'
  open_panel(shortcuts.first)
  assert field.input_value()=='Keep my draft'
  page.keyboard.press('Tab')
  page.keyboard.press('Enter');check();focus_visible()
  assert page.evaluate('document.activeElement.hash')=='#thread/maya'
  assert receipt.inner_text()=='Saved in this tab · 1 task note, 3 email notes'
  assert page.locator('[role=status].spoken-only').text_content()=='Note 4 saved in this tab until reload.'
  assert 'Keep my draft' not in page.inner_text('main')
  assert not page.locator('.note-warning').count()
  page.evaluate("""async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories[0].messages[1][2]='Revised request'
   stories[0].messages.pop()
   location.hash='activity'
  }""");check()
  # Removed, same-minute and task notes must not inflate this email's count.
  assert page.locator('.event-notes .due').count()==1
  assert '1 private note saved' in draft_email.locator('.event-notes').inner_text()
  assert 'Email changed' in draft_email.locator('.event-notes .due').inner_text()
  click('Threads')
  assert sorted(receipt.locator('.note-warning').all_text_contents())==['Changed email · 1 note','Unidentified email · 3 notes']
  assert 'Revised request' not in receipt.inner_text()
  page.reload();check()
  assert not page.locator('.saved-notes').count()
  # Names can coincide across companies. Search only the record's own company.
  page.reload();check()
  page.evaluate('''async () => {
   const { stories } = await import('./newsroom-model.mjs')
   stories.find(t=>t.id==='leo').name='Maya Chen'
   location.hash='activity'
  }''')
  page.get_by_role('searchbox',name='Find an email').fill('Maya Fieldwork');check()
  matches=page.locator('.event-link')
  assert matches.count()==2
  assert all('Fieldwork' in t and 'Northstar' not in t for t in matches.all_inner_texts())
  # Only the changed promise needs review, even after another email arrives.
  page.reload()
  page.evaluate("location.hash='thread/maya'");check()
  for i,words in enumerate(['Promise note','Request note']):
   page.locator('.email-note').nth(i).press('Enter')
   page.locator('dialog textarea').fill(words)
   page.locator('#proceed').press('Enter');check()
  click('Inspect draft')
  click('Simulate correction and new email')
  page.evaluate("location.hash='thread/maya'");check()
  page.locator('.private-note').press('Enter')
  page.locator('dialog textarea').fill('Keep writing')
  affected=page.get_by_role('button',name='Check sources (1)',exact=True)
  affected.press('Space');check()
  assert affected.get_attribute('aria-pressed')=='true'
  assert page.locator('#earlier article:visible p').all_text_contents()==['Promise note']
  page.keyboard.press('Tab')
  page.keyboard.press('Tab')
  page.keyboard.press('Enter');check()
  assert 'one possible date' in page.inner_text('#earlier .current-email q')
  assert page.locator('#earlier article:visible mark').all_text_contents()==['two possible dates','one possible date']
  assert page.inner_text('#earlier article:visible .changed-fields')=='Changed · wording'
  affected.press('Enter');check()
  assert page.locator('#earlier article:visible').count()==2
  assert page.locator('dialog textarea').input_value()=='Keep writing'
  # Two replies for one contact must return to the right draft, even after removal.
  page.reload();check()
  words='First line\nSecond option'
  for task in ['maya','maya-agenda']:
   page.evaluate("task=>location.hash='draft/'+task",task);check()
   reply.fill(words+task)
  page.evaluate("location.hash='contact/maya-agenda'");check()
  assert page.locator('.contact-draft').count()==2
  assert 'Second option' not in page.inner_text('main')
  for task in ['maya','maya-agenda']:
   shortcut=page.locator('.contact-draft[href="#draft/'+task+'"]')
   assert shortcut.inner_text()=='Resume draft'
   tab_to('.contact-draft[href="#draft/'+task+'"]');focus_visible()
   page.keyboard.press('Enter');check()
   assert reply.input_value()==words+task
   if task=='maya':
    page.get_by_text('Simulate new email',exact=True).press('Enter');check()
    page.go_back();check();focus_visible()
    assert shortcut.evaluate('e=>e===document.activeElement')
    assert 'Email changed since you drafted' in shortcut.inner_text()
    page.keyboard.press('Enter');check()
    page.get_by_text('I reviewed the thread',exact=True).press('Enter');check()
    page.go_back();check();focus_visible()
    assert 'Check wording' in shortcut.inner_text()
    page.keyboard.press('Enter');check()
   reply.fill('')
   page.go_back();check();focus_visible()
   assert not shortcut.count() and page.evaluate('document.activeElement.hash')=='#thread/'+task
  # Return from a long People preview without losing the selected person.
  page.reload();check()
  page.evaluate("location.hash='people/all/leo'");check()
  current=page.get_by_role('group',name='Filter people').locator('[aria-current=true]')
  selected_person=page.locator('.rowlink[aria-current]')
  back_to_filters=page.get_by_role('button',name='Back to filters')
  for label in ['All people · 5','I owe a reply · 3']:
   assert current.inner_text()==label
   expect(selected_person).to_have_accessible_description(label)
   expect(back_to_filters).to_have_accessible_description(label)
   selected_person.focus()
   tab_to('.filter-return');focus_visible()
   prior=page.evaluate('[location.hash,history.length,document.querySelector(".rowlink[aria-current]").href]')
   page.keyboard.press('Enter');check();focus_visible()
   assert current.evaluate('e=>e===document.activeElement')
   assert prior==page.evaluate('[location.hash,history.length,document.querySelector(".rowlink[aria-current]").href]')
   assert 'Leo Ortiz' in page.inner_text('.people-grid h2')
   if label.startswith('All'):
    for _ in range(3): page.keyboard.press('Shift+Tab')
    page.keyboard.press('Enter');check()
  page.go_back();check()
  assert current.inner_text()=='All people · 5' and 'Leo Ortiz' in page.inner_text('.people-grid h2')
  # Same sender, time and message ID in two commitments on one People preview.
  page.evaluate('''async () => {
   const {stories}=await import('./newsroom-model.mjs')
   stories.find(s=>s.id==='maya').messages.push(['08:50','Maya','Pilot clarification','agenda-request'])
   location.hash='people/mine/maya'
  }''');check()
  for task,title,words in [('maya','Offer two pilot dates','Pilot clarification'),
                           ('maya-agenda','Share the workshop agenda','Can you share the workshop agenda by four?')]:
   source=page.get_by_role('link',name='Email from Maya · 16 Dec, 08:50 · '+title,exact=True)
   expect(source).to_have_accessible_description('“'+words+'”')
   source.focus()
   page.keyboard.press('Enter');check()
   assert page.url.endswith('#thread/'+task+'/email/agenda-request')
   assert words in page.inner_text('article.email-target')
   page.go_back();check();focus_visible()
   assert source.evaluate('a=>a===document.activeElement')
   assert source.evaluate('a=>{const r=a.closest("figure").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}')
  page.evaluate("location.hash='people/all/leo'");check()
  # The audience must travel with the final action even on a long review.
  page.reload();check()
  page.evaluate("location.hash='thread/maya'");check()
  long_text='Review the layout. '*110+'Last line.'
  for is_private in [True,False]:
   launcher=page.locator('main button.private-note') if is_private else page.locator('#feedback')
   open_panel(launcher)
   field.fill(long_text)
   if is_private: correct_promise('One corrected date')
   page.locator('#proceed').press('Enter');check()
   page.keyboard.press('Tab')
   page.keyboard.press('Tab');check();focus_visible()
   confirm=page.locator('[value=confirm]')
   assert confirm.evaluate('e=>e===document.activeElement')
   scope='Private note · This tab only' if is_private else 'Public feedback · Nothing published'
   assert confirm.locator('.review-scope').inner_text()==scope
   assert page.locator('#destination').evaluate('e=>e.getBoundingClientRect().bottom<0')
   expect(confirm).to_have_accessible_name('Save with original email' if is_private else 'Confirm in demo')
   for w,h in [(480,844),(320,844),(390,844),(height,width),(height,width-36),(width,height)]:
    page.set_viewport_size({'width':w,'height':h})
    check()
    assert confirm.evaluate('''e=>{
     const box=e.getBoundingClientRect()
     return e===document.activeElement && box.top>=6 && box.bottom<=innerHeight-6
    }''')
    assert confirm.locator('.review-scope').inner_text()==scope
    assert page.text_content('#review-text')==long_text
   # A reader who scrolled back to the wording should stay there.
   dialog=page.locator('dialog')
   dialog.evaluate('d=>d.scrollTop=0')
   page.set_viewport_size({'width':360 if width==320 else 320,'height':height})
   check()
   assert dialog.evaluate('d=>d.scrollTop')==0
   page.set_viewport_size({'width':width,'height':height})
   page.keyboard.press('Shift+Tab')
   page.keyboard.press('Tab');check();focus_visible()
   assert confirm.evaluate('e=>e===document.activeElement')
   page.keyboard.press('Enter');check()
   open_panel(launcher)
   assert earlier.all_text_contents()==[long_text]
   close_panel(launcher)
  # Repeated saves against the same email keep their task-wide numbers.
  page.reload();check()
  task_button=page.locator('main button.private-note')
  email_button=page.locator('main button.email-note').last
  receipts=page.locator('.note-entry:visible .note-receipt')
  def note_receipts(*numbers):
   assert receipts.all_text_contents()==['Note '+str(i)+' · Saved in this tab' for i in numbers]
  for number,(launcher,text) in enumerate([(email_button,'First reminder'),(task_button,'General'),(email_button,'Revised reminder')],1):
   open_panel(launcher)
   field.fill(text)
   close_panel(launcher,True)
   assert page.locator('[role=status]').text_content()==f'Note {number} saved in this tab until reload.'
   assert launcher.locator('small').inner_text().endswith(f'Latest is Note {number}')
   open_panel(launcher)
   note_receipts(*range(number,0,-1))
   assert earlier.first.text_content()==text
   close_panel(launcher)
  assert task_button.locator('small').inner_text()=='1 note saved in this tab · Latest is Note 2'
  assert email_button.locator('small').inner_text()=='2 notes saved in this tab · Latest is Note 3'
  open_panel(email_button)
  assert page.inner_text('.note-order')=='Newest first'
  field.fill('Keep editing')
  page.locator('#check-feedback').press('Enter');check()
  note_receipts(3,1)
  assert page.locator('.note-entry:focus p').text_content()=='Revised reminder'
  assert receipts.first.evaluate('e=>e.getBoundingClientRect().top>=0 && e.getBoundingClientRect().bottom<=innerHeight')
  page.locator('.note-filter').press('Space');check()
  note_receipts(3,2,1)
  assert field.input_value()=='Keep editing'
  close_panel(email_button)
  open_panel(feedback)
  assert not page.locator('.note-order,.note-receipt').count()
  close_panel(feedback)
  # Identical feedback is a deliberate choice. A changed category is distinct.
  page.reload();check()
  for count in (0,1,2):
   open_panel(feedback)
   assert earlier.count()==count
   field.fill('Use larger headings')
   review_feedback()
   if not count:
    assert page.inner_text('#panel')=='Review feedback'
    confirm_feedback()
    continue
   assert page.locator('#panel:focus').inner_text()=='Already saved here'
   copies='one copy' if count==1 else '2 copies'
   expect(confirm).to_have_accessible_description(re.compile('already saved '+copies))
   expect(confirm).to_have_accessible_name('Save another copy')
   assert earlier.count()==count
   if count==1:
    close_panel(feedback)
    open_panel(feedback)
    assert field.input_value()=='Use larger headings' and earlier.count()==1
    review_feedback()
    keep=page.locator('[value=keep]')
    page.keyboard.press('Tab');check();focus_visible()
    shortcut=page.locator('#view-match')
    expect(shortcut).to_have_accessible_name('View Feedback 1')
    assert shortcut.evaluate('e=>e===document.activeElement')
    page.keyboard.press('Tab');check();focus_visible()
    assert keep.evaluate('e=>e===document.activeElement')
    page.keyboard.press('Enter');check()
    assert feedback.evaluate('e=>e===document.activeElement')
    expect(feedback).to_have_accessible_name('Product feedback 1 saved')
    open_panel(feedback)
    assert field.input_value()=='' and earlier.all_text_contents()==['Use larger headings']
    field.fill('Use larger headings')
    review_feedback()
    page.keyboard.press('Tab')
    page.keyboard.press('Tab')
    confirm_feedback()
   else:
    assert keep.is_visible()
    page.locator('#edit-feedback').press('Enter');check()
    assert field.input_value()=='Use larger headings'
    page.locator('#category select').select_option('Facts')
    field.focus()
    review_feedback()
    assert not page.locator('#context .note-warning').count()
    assert keep.is_hidden() and shortcut.is_hidden()
    expect(confirm).to_have_accessible_name('Confirm in demo')
    close_panel(feedback)
  # A later save in another category must not renumber the earlier matches.
  open_panel(feedback)
  assert field.input_value()=='Use larger headings'
  assert page.locator('#category select').input_value()=='Facts'
  review_feedback()
  confirm_feedback()
  assert page.locator('[role=status]').text_content()=='Feedback 3 saved on this page in this tab. Nothing published.'
  open_panel(feedback)
  assert page.inner_text('.feedback-order')=='Newest first'
  entries=page.locator('.feedback-entry')
  assert entries.locator('small').all_text_contents()==[
   f'Feedback {n} · Saved in this tab · Nothing published' for n in (3,2,1)]
  # Filter saved entries without editing the draft or renumbering receipts.
  field.fill('Use larger headings')
  page.locator('#check-feedback').press('Enter');check();focus_visible()
  history_filter=page.get_by_role('combobox',name='Filter saved feedback')
  assert history_filter.evaluate('e=>e===document.activeElement')
  history_filter.press('ArrowDown');check()
  assert page.inner_text('.feedback-count')=='2 of 3 saved entries'
  assert entries.first.is_hidden() and entries.nth(1).is_visible()
  page.keyboard.press('Tab');check();focus_visible()
  find_words=page.get_by_role('searchbox',name='Find saved words')
  assert find_words.evaluate('e=>e===document.activeElement')
  find_words.fill('missing')
  page.keyboard.press('Enter');check()
  assert 'No matches on this page' in page.inner_text('.feedback-count')
  page.keyboard.press('Escape');check()
  assert find_words.input_value()=='' and history_filter.input_value()=='Priority'
  find_words.fill('HEADINGS  larger')
  page.keyboard.press('Enter');check();focus_visible()
  assert entries.nth(1).evaluate('e=>e===document.activeElement')
  history_filter.select_option('Facts')
  assert page.inner_text('.feedback-count')=='1 of 3 saved entries'
  assert page.locator('#category select').input_value()=='Priority'
  field.focus()
  review_feedback()
  expect(confirm).to_have_accessible_description(re.compile('Latest match on this page · Feedback 2'))
  # Go directly to the matching save, skipping the newer Facts entry.
  page.keyboard.press('Tab');check();focus_visible()
  expect(shortcut).to_have_accessible_name('View Feedback 2')
  assert shortcut.evaluate('e=>e===document.activeElement')
  page.keyboard.press('Enter');check();focus_visible()
  assert entries.count()==3 and shortcut.is_hidden()
  assert find_words.input_value()=='' and history_filter.input_value()=='' and page.inner_text('.feedback-count')=='3 of 3 saved entries'
  assert field.input_value()=='Use larger headings'
  assert page.locator('#category select').input_value()=='Priority'
  assert entries.nth(1).evaluate('e=>e===document.activeElement')
  expect(entries.nth(1)).to_have_accessible_name('Priority · Feedback 2 · Saved in this tab · Nothing published')
  # Return from the exact match without tabbing through older entries.
  back_to_review=page.get_by_role('button',name='Return to review',exact=True)
  page.keyboard.press('Tab');check();focus_visible()
  assert back_to_review.evaluate('e=>e===document.activeElement')
  page.keyboard.press('Enter');check();focus_visible()
  assert page.locator('#panel:focus').inner_text()=='Already saved here'
  assert page.inner_text('#review-category')=='Priority'
  assert page.text_content('#review-text')=='Use larger headings'
  assert entries.count()==3 and not back_to_review.count()
  expect(shortcut).to_have_accessible_name('View Feedback 2')
  close_panel(feedback)
  expect(feedback).to_have_accessible_name('Product feedback Draft · 3 saved')
  open_panel(feedback)
  assert field.input_value()=='Use larger headings'
  review_feedback()
  shortcut.press('Space');check()
  assert entries.nth(1).evaluate('e=>e===document.activeElement')
  page.locator('#category select').select_option('Facts')
  assert not back_to_review.count()
  field.focus()
  review_feedback()
  expect(shortcut).to_have_accessible_name('View Feedback 3')
  shortcut.press('Enter');check()
  assert entries.first.evaluate('e=>e===document.activeElement')
  field.fill('New wording')
  assert not back_to_review.count()
  review_feedback()
  assert shortcut.is_hidden() and keep.is_hidden()
  close_panel(feedback)
  # A search outside the selected category can be opened without editing the draft.
  open_panel(feedback)
  field.fill('Check dates')
  page.locator('#category select').select_option('Facts')
  field.focus()
  review_feedback()
  confirm_feedback()
  open_panel(feedback)
  field.fill('Keep this draft')
  page.locator('#check-feedback').press('Enter');check()
  history_filter.press('ArrowDown')
  page.keyboard.press('Tab')
  find_words.fill('dates');check()
  assert page.inner_text('.feedback-count')=='No matches in Priority.'
  broaden=page.get_by_role('button',name='Show 1 match across all categories')
  page.keyboard.press('Tab')
  page.keyboard.press('Tab');check();focus_visible()
  assert broaden.evaluate('e=>e===document.activeElement')
  page.keyboard.press('Enter');check();focus_visible()
  assert entries.first.evaluate('e=>e===document.activeElement')
  assert find_words.input_value()=='dates' and history_filter.input_value()==''
  assert page.inner_text('.feedback-count')=='1 of 4 saved entries'
  assert field.input_value()=='Keep this draft' and page.locator('#category select').input_value()=='Priority'
  close_panel(feedback)
  print(width,'pass')
  page.close()
