# Personal newsroom | Web review

[Design proposal #7](https://github.com/SovereignWebsite/Site__Tool__CRM/pull/7)

The preview lives entirely under the review notes, outside both site directories. Run from the repository root with Node and Python 3.

```sh
cd crm/notes/newsroom-preview
node --test tests/newsroom.test.mjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
```

[Open the local briefing](http://127.0.0.1:8000/newsroom.html). Use made-up text only. Changes last until reload. For the automated walkthrough, run `python3 walkthrough.py` in the same directory with Playwright and Chromium installed. Optionally set CHROMIUM to the executable path.

## Return to the selected words after review

In Maya’s private pilot draft, select part of your reply. Use Shift+Tab and Enter to simulate new email. Review the new evidence, narrow the window, then choose **I reviewed the thread**. Focus should return with the same words selected. If you were reading the first line of a long draft, the field should stay there. If you were editing the last word, it should stay visible.

The position is kept during that review only. The draft remains private to this tab and the review does not send a reply.

## Find what you promised

Open Maya Chen’s contact from the workshop agenda. In **Recent activity**, select **Emails I sent** to find your promise to send two pilot dates. Open the dated email and use Back. The same filter and email should retain your place.

Select **Only this thread** as well. The agenda has no outgoing email. Use **Show 1 sent email across threads** to reach the original promise without changing the selected task. **With saved notes** also works alongside these filters. If only received emails have saved notes, the recovery button keeps that notes filter active.

## Follow an introduction in both directions

On Leo Ortiz’s profile, look under **Introductions by Leo Ortiz**. Read the original Web Summit note and follow **View Maya Chen**. Maya has two threads and one introduction. Use Back to return to the link on Leo’s profile. The note is separate from both email histories.

## Check an introduction

On either of Maya’s contact pages, open **Meeting note** under **How you met** with Space or Enter. Read the dated synthetic note, then Tab to **View Leo Ortiz**. Go Back to return to the link with the note still open. The note belongs to the contact and stays separate from the email count.

If the introducer’s profile is missing or ambiguous, the note remains readable and the link is unavailable. Without a complete note, the page makes no introduction claim.

## Keep your place while rereading

Open Maya’s private pilot draft at 390 px. Enter a long paragraph ending in **Example** and a space. Press Ctrl+End and Ctrl+Shift+Left, then scroll inside the draft to its first line. Keep the word selected and narrow to 320 px. The first line should stay visible.

Repeat, this time scrolling back to the selected word before narrowing. The draft should follow the ending again. Neither action changes the text or marks the email as read.

## Reread a long draft

Open Maya’s pilot draft at 390 px wide. Type a paragraph that wraps over several lines and finish with an emoji such as 👩🏽‍💻. Press Shift+Left and narrow the window to 320 px. The whole selected emoji should stay visible at the end of the draft.

Repeat with a final word such as **Example**. Press Ctrl+End, then Ctrl+Shift+Left to select the word in Chromium. Narrow the window again. You should still see the selected word without having to scroll to find it.

Try again with a space after **Example**. The selected word and space should remain visible. For the opposite case, type **Ref** followed by a space and paste 800 consecutive W characters. Select the reference backwards with Ctrl+Shift+Left, scroll to its first line, then narrow the window. The first line should stay in view even though the reference is one word.

Press Ctrl+End and scroll the field back to its first line. Increase the window height from 240 to 300 px without changing its width. The first line should stay in view. A longer selection made backwards from the end should also keep its beginning visible when the field narrows.

## Keep a draft in view

Open Maya’s pilot thread and choose **Inspect draft**. Tab into the private reply, type a short example and select its last letter with Shift+Left. Reduce the window height to 320 px, then restore it. The field and focus outline should stay in view with the same words and selection. Tab away to read the evidence.

The Chromium walkthrough also simulates a keyboard covering the page without resizing the layout. Physical keyboards, phone software keyboards and VoiceOver still need device checks.

## Check the quoted update

In **What changed**, Tab to **Mark as read** under Asha’s update. Scroll until the date is at the top edge, then press Shift+Tab. The date and the words it cites should be visible together when they fit. Open the email and go Back. The same link should regain focus, with the quotation as its accessible description.

Try Sam’s update in **Waiting on others** and an expanded **Why it’s due** in the briefing or Threads. Checking evidence leaves read status and the reply queue unchanged.

## Read a contact’s email in context

Open Maya’s contact and Tab from **Only this thread** to the first dated email in **Recent activity**. Even near the bottom of the screen, the thread title, status, email, quotation and note action should be visible together when they fit. The highlighted quotation describes the focused link. Longer messages start just below the link.

Open the workshop email, then go Back and rotate the phone. The same citation should keep focus. Select **Only this thread** on the pilot contact and check that each remaining date still describes its own quotation.

## Review one person’s completed replies

In People, choose **All people** and open Maya’s pilot thread. Mark it complete and go Back. The workshop reply stays due at 16:00. The pilot appears below it under **Completed replies**, with its own dated email. The **I owe a reply** filter still shows only outstanding work.

Complete the workshop reply and go Back again. Both threads remain available, most recently completed first. Tab from the workshop thread to its email, open it and choose **Reopen**. Go Back. Focus returns to that email under the active reply, while the pilot stays complete.

## Check a completed reply

In Threads, open Leo’s scope request and mark it complete. Go Back. Under **Completed replies**, Tab from Leo’s thread to **Latest email · 16 Dec, 08:14**. Press Space to read your promise and Tab to its dated source. Completion sends no email and leaves the read state alone.

Open the source and go Back to return to the same link. Open it again and choose **Reopen**, then go Back. Focus follows Leo to the active queue. The latest email is also available under **Completed replies** in Briefing.

## Read the evidence in place

In Threads, scroll until “Why it’s due” sits at the bottom of the screen. Tap it or focus it and press Space. The reason, quoted message and source link should come into view together. If the text is too tall, reading starts at the question. Keyboard focus stays on the question.

Tab to the source, open it and go Back. The question stays open and focus returns to the source. Try “Why you’re waiting” and “Why check first” too. Opening a question leaves read status and the reply count alone.

## Review path

1. Four replies are due from you to three people. Open the people count. Maya appears once. Her panel lists both deadlines, the reason for each and the latest email quote with its sender and time. Tab to the 16:00 workshop reply, press Enter and mark it read. Back should return to that link. The noon reply remains unread.
2. Return to Briefing and reload to reset the demo. Open the workshop agenda with Enter. Inspect the draft and mark it read. Go Back twice. The queue should retain its scroll position and keyboard focus. All four replies remain due.
3. Review the lead. Maya’s pilot dates should still be unread. Inspect the draft, type two dates and go Back. Return to the draft to check your edit.
4. Complete the pilot task. Leo becomes the lead and three replies remain. The workshop stays open.
5. Open People, select Maya and confirm her remaining reply is due at 16:00. All people should also show the workshop in her row. Return to Briefing and reopen the pilot from **Completed replies**.
6. Open the pilot thread, choose **Private task note**, type a sample and press Escape. Focus returns to **Resume private task note**. Check that the workshop thread has an empty note. Return to the pilot and save the draft in the demo. Open the pilot contact from the thread to verify the note and source time. An older email revision is flagged when you reopen a draft or review a saved note.
7. Open Product feedback. Check that the form contains no contact or task details. Choose Page design, describe a layout change and select **Review feedback**. Check the category and exact words. Press Escape. Reopen to verify the draft is still editable and no history was added.
8. Choose **Review feedback** again. Tab to **Edit feedback** to correct the text, then review the new version. **Confirm in demo** adds only the reviewed category and words to this page’s local history. Reopen to verify both. Reload to clear both histories.

The review is a manual privacy check. It does not detect or remove personal information. Use only synthetic examples.

The vault labels illustrate intended destinations. This preview keeps private notes by task and product feedback by page in separate in-memory lists. Nothing is sent or written to a vault.

### Find unfinished feedback

Close **Product feedback** with a draft. The button now says **Draft** on this page. Visit Activity and return. Open the draft, review it and choose **Confirm in demo**. The button now shows **1 saved**. Start another draft and press Escape to see **Draft · 1 saved**. Clear the draft and close to keep just the saved count.

The indicator never includes your words or counts private notes. It describes this tab only and clears on reload.

### Check the audience before confirming

Open **Product feedback** and enter enough synthetic text to fill several screens. Choose **Review feedback**. Tab past **Edit feedback**. Even with the destination above the screen, **Confirm in demo** shows **Public feedback · Nothing published**. Reopen the same page’s feedback to check the saved words.

For comparison, start a private task note on the pilot thread and close it with Escape. Use **Inspect draft** and **Simulate new email**, then return to the thread. Resume the note, choose **Review note** and check the original email. The final button shows **Private note · This tab only**. Reopen the private note panel to verify the wording and source. Neither action writes to a vault.

### Verify saved feedback

Confirm feedback in the demo and reopen **Product feedback** on the same page. Start another draft. With one save, **Check saved feedback** focuses that entry. With several, it opens the history controls. Check its category, exact wording and local save status. Tab through older entries and choose **Return to editor**. The unfinished draft and category should still be there. Escape returns to the feedback button.

Only confirmed entries on this page appear here. Private notes stay separate. Reloading clears the demo.

## After the last reply

Reload the briefing. Open **Review thread →**, mark the reply complete and return to Briefing. Repeat until all four are complete. Asha’s unread agreement now leads the page with the original quote, sender and time. It adds no reply obligation. Sam remains under **Waiting on others**.

Open **Review email →**. Back returns to the same link until you explicitly mark the message read. Mark it read and return. **Browse all people** opens five contacts. The completed list keeps each thread available independently. Reopen the workshop agenda and return to the briefing to see one reply due at 16:00.

## Find an email in Activity

Open **Activity** and enter **Maya board pack** in **Find an email**. The 08:42 pilot request matches. Open it and go back. The search and focus stay on that request. If the source changes and drops out of the results, focus returns to the search field with an explanation. Press Escape or **Clear search** to restore the timeline.

Each word must match the same email’s date, direction, contact, company, thread title, quoted text or active reply deadline. The search ignores case and word order. Private drafts and notes are excluded. Search text stays in memory until cleared or reloaded.

### Find an email by reply deadline

In **Activity**, search for **Maya due 12:00**. Both pilot emails show the highlighted noon deadline below the title. The time at the start of each row is still the email time. Change **12:00** to **16:00** to find only the workshop request.

Complete the pilot and search for **Maya due**. Only the workshop is still due. Search for **Maya** to see all three emails, including the completed thread. Completing a reply leaves the original email wording searchable.

### Recover an Activity search

Choose **Sent** and search for **Maya dates**. Below the result, open **Try an Activity refresh**. Choose **One thread missing**. Activity reports how many threads it could verify and withholds results. Tab to **Retry Activity** and press Enter. The same search and direction return with the original email.

Repeat with **All reads failed** and **Empty list**. Neither result should suggest changing your search. A complete history with no matches still offers search advice. The demo checks the current in-memory threads on retry. If a read fails on the way back from a citation, recovery also restores focus to that email when available.

### Check who replies next

Tab through **Activity**. Each email link includes the current task status in its accessible description. Look below the title for your deadline, the person you are waiting on or the reason to check before replying.

Search for **Northstar**, open the pilot request, choose **Mark complete** and go Back. Both pilot emails should say the task was completed in the demo without sending email. The workshop still needs your reply by 16:00. Reopen the pilot and go Back to restore its noon deadline.

### Find an email by company

Search **Activity** for **Northstar Labs**. Three messages cover two threads. Choose **Received** and add **pack** to narrow the list to Maya’s board pack request. Open the request and go Back to return to the same result with the company search intact.

The company below the contact name comes from the demo contact record. It helps identify the person and stays separate from the quoted email.

### Reopen a message that left the search

The keyboard walkthrough gives Maya two emails at 08:42, then corrects the selected request to 08:43 while it is open. Back keeps the 08:42 search and focuses the search field. The one remaining result is a different email.

Follow the separate 08:43 link to check the original request without clearing the search. Back returns to that link. Editing the search dismisses the shortcut. If the selected task or message is missing or ambiguous, Activity reports it as unavailable and offers no shortcut.

### Check a corrected promise

Search **Activity** for **two possible dates** and open the promise to Maya. Choose **Inspect draft**, then **Simulate earlier correction**. Go Back twice. The same citation still matches because the thread title contains “two” and “dates”. Compare the earlier promise with the current email, which now offers one date.

Open the citation again to read the current text. Back now compares against the version you just opened. A new message elsewhere in the thread leaves the original citation unchanged. The earlier quote stays in memory for this visit and is excluded from search, the URL and browser history state.

### Recover an email hidden by direction

In **Activity**, choose **Sent** and search for **signed agreement**. The only match is incoming. Choose **Show 1 received email** to keep the search and move focus to **Received**. Press Tab and Enter to read Asha’s email. Back restores the matching citation and the new direction.

Try **missing phrase**. Neither direction has a match, so the page suggests changing the words. It only offers to switch direction when that would reveal a match.

### Find a promise you sent

In **Activity**, search for **Maya Chen**. Tab past **Clear search** to **All**, then press Right twice to choose **Sent**. The 15 December promise is the only match. Open it and go back. Both the search and direction stay in place, with focus on the original citation.

**Clear search** and Escape in the search field clear only the words. **Sent** still shows the three outgoing emails. Choose **Received** to see six incoming emails or **All** for the full timeline. Direction comes from the sender of each email, independently of who owes the next reply.

### Return to separate searches

Search for **Maya board pack**, open the request and use the Activity navigation link to start a fresh search. All nine emails appear. Search for **Leo shorten** and open the result. Use browser Back once to return to Leo’s result, then twice more to return to Maya’s. Each visit keeps its own search and selected email. Forward restores Leo’s search. Clearing it leaves Maya’s earlier search intact. Reload clears both searches.

## Follow a message from Activity

Open Activity and tab to Maya’s 08:42 pilot request. Press Enter. Focus should land on the original email in the thread. Choose **Inspect draft**, then **Simulate new email**. Go back twice. The 09:10 message now leads the list, and focus should stay on 08:42. Try the 15 December promise in the same thread to check the other direction.

The preview uses a synthetic email ID within each task. A link opens the current text for that ID. Missing or duplicate IDs cannot select a different message. Opening evidence leaves read and completion decisions to the reader.

## Review a changed email

Reload the briefing. Choose **Review thread →** on Maya’s pilot task, then **Inspect draft**. Edit the reply. From the editor press Shift+Tab and Enter on **Simulate new email**. The 09:10 update rules out Thursday. Compare it with the 08:42 request and open **Full conversation** with Space. Your words should remain intact.

Choose **I reviewed the thread**. Focus returns to the editor so you can revise the dates. This acknowledges the displayed email revision only. It leaves read status, completion and the workshop draft alone. If another message changes before acknowledgement, review the new version first. All edits and the simulated email disappear on reload.

## Scope

One synthetic dataset, one thread per task and same-day London deadlines. Read marks apply to a thread revision. Completion applies to a task. When two tasks for one person share a title, the preview adds their IDs so the links remain distinct even with the same deadline. The comparison ignores equivalent Unicode spellings and extra spaces. The original titles, messages and links stay intact. People groups tasks by contact. Missing or ambiguous task links show an unavailable record. A live client would also need dataset identity, verified source records and permission checks. There is no live binding, sending, calendar, assignment or persistence.

The separate vault briefing currently has one task and a text count with a Browse people button. Its existing walkthrough passes at the same widths. It cannot yet demonstrate two tasks for one contact.

## Original layout references

These images show the earlier three-reply fixture.

![Desktop briefing](desktop.webp)

[Phone briefing](phone.webp)

### Check briefing coverage

Open **Try a briefing refresh** below the briefing. Choose **One thread missing** or **All reads failed**. The briefing shows the number of threads loaded and the last complete edition. It withholds the deadline and reply total until the source is complete. Press Tab and Enter to retry. **Empty list** shows a separate result and lets you restore the demo threads. Compare with completing every reply, which keeps the evidence and completed history available.

Choose **Threads changed during refresh** to simulate a read that starts at r2 and ends at r3. Even with all six threads present, the reply count and next deadline stay hidden. The time shown belongs to the last complete briefing. **Retry briefing** reads the list again at a stable r3 and keeps your completed replies and drafts.

These controls simulate a single briefing read in memory. Retry reads the original fixture with your current session changes. The other views still use the original fixture. No vault or network request is made.

### Resume a reply from its thread

In Maya’s pilot thread, open **Inspect draft**, edit the reply and go back. **Resume draft** opens your edits. Simulate a new email and go back again. **Review draft** explains that an email changed. Choose **I reviewed the thread** and go back. **Check wording** remains until you revise the older text. Maya’s workshop thread has its own draft. Opening a suggestion alone leaves **Inspect draft** in place.

### Review a draft from the briefing

Open **Offer two pilot dates**, choose **Inspect draft**, edit the wording and select **Simulate new email**. Return to **Briefing**. The due reply now offers **Review draft** without printing your draft on the briefing. Try **Threads changed during refresh**, then **Retry briefing**. The link returns when the full list is available.

Open the link to compare the email with the earlier reference. Go back without reviewing and the warning stays. Choose **I reviewed the thread** and go back. Focus returns to **Check wording** because your text predates the email change. Open it, revise the draft and go back again. The reminder clears and focus returns to that thread. The deadline, unread state and obligation remain unchanged. Simply viewing a suggestion does not create a draft warning.

### Check the evidence behind a deadline

On the briefing, open **Email from Maya · 16 Dec, 08:42**. The selected email should be the board pack request. Back returns to the citation. **Review thread** still opens the full discussion from the top. In People, follow the workshop citation at 08:50 to check the other commitment for the same person. Contact sources and waiting items also link to the quoted email.

The citation uses the task and email IDs. A missing or ambiguous email ID leaves the date and direction visible with an unavailable notice. The reader can still open the thread. Opening a citation does not mark it read or close a commitment.

### Verify the email before saving a task note

Open **Private task note** on the pilot thread. Start writing, then press Shift+Tab and Enter to expand **Original email**. Check Maya’s 08:42 request, its date and the reference below the quote. Tab returns to your words.

Press Escape, choose **Inspect draft** and simulate a new email. Reopen the unfinished task note. The original request stays attached. Its summary tells you whether the cited message changed. Expand it to compare any correction before choosing **Review note**. The note belongs to the task even when it quotes the same message as an email note.

### Check where a private note belongs

Open the pilot thread and save a **Private task note**. Its button shows one note saved in this tab. Follow the contact link to check the same count. Open the dated 08:42 request from Recent activity. **Private email note** starts empty even though the task note quotes that request.

Type a thought and press Escape. **Resume private email note** returns to that draft. Save and reopen it to verify the words and source. Each button counts only notes saved against its own task or email. A new draft leaves the previous count visible. Reload clears both drafts and counts.

### Check a saved note while writing

Save a private task note, then a note on the 08:42 email. Reopen the task note and start a new draft. Choose **Check saved task notes**. Focus moves to your latest task note, even if the email note is newer. Tab to **Original email** and expand it to verify the source. Choose **Return to editor** to continue your draft.

On a specific email, **Check notes on this email** opens only that email’s saved notes. The shortcut appears once you have saved a note there. Use the filter above the results to see the full task history again.

### Keep a private note with its email

Save a task note and a separate email note on the latest message. Reopen the message’s note panel and choose **Only this email**. The task note stays out of the result even though it quotes that same message. Toggle again for the full history. From the task panel use **Task notes only**. Changing the filter preserves unfinished text and expanded sources. Reopening starts with the full history.

### Check email changes without losing your place

On Maya’s pilot thread, choose **Inspect draft** and **Simulate correction and new email**. Edit the reply and select a few words. Press Shift+Tab and Enter on **Review email changes**. Read the comparison, then choose **Keep editing** to return to the same selection. The review stays open even if you rewrite the reply. Only **I reviewed the thread** records the review in this tab. Neither action sends a reply.

### Compare a correction while drafting

On Maya’s pilot thread, choose **Inspect draft**. Edit the reply, then choose **Simulate correction and new email**. The comparison underlines “one possible date” in the current promise and “two possible dates” in the earlier one. The intervening request and the new email have no underline. The comparison names changed fields only when the two emails share a unique reference. **I reviewed the thread** returns you to your draft with your edits intact.

### Spot the corrected wording

Save a note on Maya’s promise to send two dates. Choose **Inspect draft** and **Simulate earlier correction**. Reopen the note and expand **Original email**. The original and current quotes underline “two possible dates” and “one possible date” in context. The comparison names the fields that changed, including sender or time when applicable. The same comparison appears before saving an unfinished note after a correction. The underline spans the first through last changed words, so it can include unchanged words between edits.

### Review notes after an email correction

On Maya’s pilot thread, save a note on the promise to send two dates and another on the latest request. Choose **Inspect draft**, then **Simulate earlier correction**. In **Threads**, only one note is flagged. Reopen the thread, choose **Private task note**, then **Check sources (1)** in the history. Expand **Original email** to compare the two dates with the corrected single date. Toggle the filter off to see both notes. An email that cannot be identified gets a separate warning. An unrelated reply leaves the count unchanged.

### Find saved notes in Threads

Save a private task note on Maya’s pilot thread and a note on the latest email. Open **Threads**. The pilot row shows **Saved in this tab · 1 task note, 1 email note** below its read state. The agenda row for the same person stays separate. Open the pilot thread to inspect the notes. Saving from **Resume a private note** updates the row as focus returns. The list keeps the wording private, and reload clears the demo.

### Distinguish repeated notes on the same email

On the pilot thread, save a private email note on the board pack request. Save a separate task note, then save the same wording again on the original request. Open the email note panel and choose **Check notes on this email (2)**.

The latest save is **Note 3** and the first is **Note 1**. Expand the original email, then turn off **Only this email** to see **Note 2** between them. The draft and expanded source should stay in place. Each number indicates save order within this task in this tab. It is independent of the email time and resets with the demo on reload.

### Verify a saved email note

On Maya’s pilot thread, open **Private note on this email** on the request for two dates. Look for **Email note · pilot-request** above the quote. Save a short note in the demo and reopen it. Choose **Check notes on this email**. The focused heading repeats the same reference, even when two emails share a sender and minute. Expand **Original email** to check the quote. Task notes keep their own heading even when they cite this request. Reload clears the demo.

### Check where a private note will be saved

On Maya’s pilot thread, type the same note on the task and on the latest email. Press Escape after each draft. Choose **Inspect draft**, then **Simulate new email**. In **Threads**, resume each draft and choose **Review note**. Both quote the original request. The review identifies **Task note** or **Email note · pilot-request** alongside Maya’s name and the task title. Choose **Edit note** to change the wording or **Save with original email** to keep the note on the indicated task or email in this tab.

### Recover a note when an email cannot be identified

If the original email disappears or its reference matches multiple emails in a thread, **Threads** offers **View private note**. Open it to see the text you typed and expand **Original email** to check the captured quote. Choose **Select note text** and copy it before reloading the tab. The view is read only. Closing it keeps the draft separate from other messages and the task. The walkthrough simulates a repeated reference on Maya’s pilot request.

### Check the source of an unfinished note

On Maya’s pilot thread, start a note on the 15 December promise and another on the 16 December request. Press Escape after typing each one. Choose **Inspect draft**, then **Simulate earlier correction**. In **Threads**, the promise now shows **Email changed**. The request shows **Cited email unchanged** even though its thread changed. Open the promise note and choose **Review note** to compare the original two dates with the corrected single date. The list shows neither the quotes nor your private words.

Start a task note and a separate note on an email, pressing Escape after typing each one. Go to **Threads** and choose **Resume a private note**. The list identifies the task or email without quoting your notes. Escape keeps the shortcut. Saving or clearing the draft removes that shortcut and returns focus to its thread, even for a completed reply. Reload clears the demo.

In a full thread, **Resume private note** marks an unfinished note on that email. The count below the action includes notes saved directly on that email, including from a citation. A task note stays separate even when it quotes the same email. Open the action to verify the exact wording in the task history. Reload clears all notes and drafts.

Open **Offer two pilot dates** from Threads. Choose **Private note on this email** under the earlier promise. Check the quote, type a note and press Escape. Open the same action under the later request. The field should be empty. Return to the promise to resume the note. The **Private task note** button above the full conversation keeps a separate task draft. Each saved note retains its source in the task history until reload.

From Activity open the 15 December promise to Maya and choose **Private email note**. Check the quoted promise, type a synthetic note and press Escape. Open the 08:42 request in the same thread. Its note field starts empty. Return to the promise and save the retained draft in the demo.

Reopen either message and expand **Original email** under the saved note. The quote is the one captured with the note, even if the conversation later changes. Notes share a task history. Unfinished notes on individual emails stay separate from each other and from the general task draft. An unavailable citation cannot start a note against another email. All changes disappear on reload.

### Move through the reply queue

Open the pilot thread and activate **Mark complete**. Focus stays on **Reopen** so Space can undo the change. Tab reaches the earliest remaining reply, with the person, promise and deadline. After the last reply, Tab leads to the briefing. Completing a task from a cited email keeps the selected evidence and read state intact.

The completion message applies to this tab until reload. It does not indicate that a message was sent or that a vault was updated.

### Return to the current People filter

In **All people**, select Leo Ortiz. From **Open contact**, press Tab and then Enter on **Back to filters**. Focus moves to **All people · 5** with the other filters in view. Leo stays selected. On a phone, the same control is at the foot of his preview.

Choose **I owe a reply**. Leo’s preview now names that filter. Use **Back to filters** again, then use browser Back once. You should return to Leo in **All people**. Moving focus adds no history entry. The selected row and the return button both use the current filter and count as their accessible description.

### Check People after an incomplete read

Select Leo in **I owe a reply**. Open **Try a People refresh** below the list and choose **One thread missing**. People shows how many threads it could verify and hides the counts and preview. Tab to **Retry People** and press Enter. Leo should still be selected with the same filter and deadline.

Repeat with **All reads failed** and **Empty list**. The first reports zero of six verified. The second explains why an empty result cannot establish who needs a reply. Both simulations leave the original demo records intact. A complete list with all commitments closed can still show **No outstanding replies**.

### Return to a person after completing their last reply

In People, select Leo Ortiz. Switch to **All people** and back to **I owe a reply**. Leo stays selected. Open his reply, mark it complete and go back. Focus lands on a message explaining that no replies are due to Leo. The remaining queue is still available without another person's details opening.

Press Tab and Enter to find Leo in **All people** and review the completed thread. A link to an unknown person shows an unavailable message and a way to browse the list.

### Check which reply you are editing

Open Maya’s pilot draft, then her workshop agenda draft. On a phone, the editor repeats the person, organisation and task beside the private reply so you can check the thread after scrolling past the emails. On larger screens the heading and byline sit above the two columns.

Focus the reply field in either layout. Its accessible description starts with the task and recipient, followed by the next actor, deadline when available and review status. When two tasks for the same person share a title, their task IDs distinguish them. The description leaves out your draft text.

### Undo a reply edit after reviewing new mail

Write a private reply to Maya offering Thursday. Choose **Simulate new email** and **I reviewed the thread**. Type a different day, then use Undo to restore your original reply. **Check the wording** returns in the editor. **Briefing** and **Threads** still flag the draft without showing its text. Redo in the same editor clears the warning when it restores the revision.

The editor compares the opening text with the current reply, ignoring spaces and line breaks at the edges. It keeps no separate history across editor visits. The warning tracks when the wording was written. It cannot assess whether a new reply answers the email.

### Find replies that still need editing

On the pilot draft, change the proposed wording and choose **Simulate new email**. Open **Briefing**, choose **Review draft**, then **I reviewed the thread**. Return without editing. **Check wording** appears beside the deadline and under **Resume a draft** in Threads. Both links reopen the same private text.

A newer email takes priority over the wording reminder. An empty reply or untouched suggestion has no Briefing reminder. Editing the reply clears the wording reminder without marking the task complete or verifying the meaning of the text.

### Check the wording after a thread update

Open Maya’s pilot draft. The proposed Tuesday or Thursday reply is labelled **Suggested reply**. Choose **Simulate new email** and read Maya’s message ruling out Thursday. Choose **I reviewed the thread**. The editor still warns you to check the wording because the suggestion predates that message.

Edit your reply. The label changes to **Your edits**. Restoring the original suggestion brings back its warning. Your own draft also keeps its warning if you review a changed thread without revising your words. These labels track revisions. They cannot tell whether your reply is accurate.

### Verify a promise while drafting

Choose **Inspect draft** on Maya’s pilot thread and edit the reply. Expand **Earlier emails (1)** under the latest request. Check the 15 December promise against the 16 December deadline. Select **Return to draft** to collapse the history and keep writing where you left off. The draft stays private in this tab.

A single email needs no history control. When the thread changes, use **Full conversation** in the review instead. Checking the history leaves read and completion status alone.

### Check the commitment before drafting

Open **Offer two pilot dates**. The heading names the task. Just below it, check the contact, your noon deadline and why the board pack matters. The contact link opens Maya’s record. Back returns to that same link. Each email shows its December date so yesterday’s promise and today’s request can be compared directly.

Choose **Mark complete** and check the heading area again. It should say **Completed**. Reopen to restore the deadline. In **Pricing approval**, Sam is the next actor. The signed agreement asks you to check first. Neither is a confirmed reply from you.

### Resume a draft from a contact

In Threads, open **Offer two pilot dates**, choose **Inspect draft** and edit the suggestion. Repeat with **Share the workshop agenda** using different words. Return to the workshop thread and open **Maya Chen · Northstar Labs**.

The noon pilot and the selected workshop each offer **Resume draft**. Neither shows the private text. Open the pilot draft, choose **Simulate new email** and go back. Only the pilot now says **Review draft**. Review the thread and go back again. **Check wording** remains until you revise the reply. Clearing a draft or restoring the original suggestion removes its shortcut. Back then focuses the matching thread link. All changes last only until reload.

### Find the next reply from a contact

Open the workshop thread and follow **Maya Chen · Northstar Labs**. The noon pilot reply comes first. The 16:00 workshop keeps its own **Review thread** and **Private task note**. Open the pilot from **Your next reply**, mark it complete and go Back. Focus follows the pilot to **Other tasks**. Press Enter, reopen it and go Back again. Focus returns to the noon link. The workshop stays selected throughout.

### Check an earlier promise from a contact

Open Maya Chen’s pilot contact and find **Recent activity**. Her 08:50 workshop request appears above the 08:42 board pack request and the earlier promise. Each quotation names its thread and shows the current reply status. Follow the workshop citation, then go Back. Focus returns to the citation while **Review thread** and **Private task note** at the top still refer to the pilot. Choose **Email to Maya Chen · 15 Dec, 16:20** to check the original promise.

Messages from the same sender in the same minute show their position in that minute. Each link uses the email ID. Missing or repeated IDs leave the quote visible with **Email link unavailable**. Other verified links still work.

### Isolate one thread on a contact

On Maya’s pilot contact, find **Recent activity** and check **Only this thread**. Two of three emails remain. Open the promise from 15 December and go Back. The filter stays checked and the citation regains focus. Clear the checkbox to bring back the workshop request.

On Maya’s workshop contact the same filter shows one email. The earlier noon reply stays available above the history. Filtering changes neither the selected task nor its private note. A contact with one thread has no thread selector.

### Annotate an email from a contact

Open Maya’s pilot contact. Under **Recent activity**, choose **Private note on this email** below the workshop request. Check the quoted email and workshop title. Type a note and press Escape. Turn **Only this thread** on and off. Resume the workshop note and choose **Save in demo**. The count appears only under that email. Reopen it to check the saved words and original source under **Notes on this task**.

The same note is available in the workshop thread. The pilot task stays selected on the contact. If the email ID is missing or repeated within its thread, the quote stays visible and both the link and note action are unavailable. Notes stay in this tab until reload.

### Find emails with saved notes

After saving a note on the workshop request, check **With saved notes** in Maya’s Recent activity. One of three emails remains. Open the dated source and go Back. The filter stays checked and focus returns to the citation. On the pilot contact, add **Only this thread**. No emails match both filters. Clear the thread filter to recover the workshop email.

The option appears when there are multiple emails and at least one identifiable email has a saved note. Several notes on the same email count once. Unfinished drafts and task notes do not qualify. The list shows counts and keeps note text in the private panel.

### Compare an earlier correction

In a fresh pilot draft, type a reply and press Shift+Tab twice. Activate **Simulate earlier correction**. The latest board pack request stays the same. Compare **Current version** (one possible date) with **Previous version** (two). Open **Full conversation** for context. Choose **I reviewed the thread** to return to your draft with your words intact.

To see two changes together, reload the pilot draft, edit your reply and choose **Simulate correction and new email**. The current version shows the corrected promise of one date and Maya’s new message about Thursday. The previous version preserves the promise of two dates. Both show the intervening board pack request. You can return through **Briefing** and **Review draft** before acknowledging the changes.

The comparison shows the changed part of the conversation, including any messages between two edits. It uses snapshots in this tab and makes no vault writes.

### Check a private note after a correction

Open Maya’s pilot thread. Start a private note, press Escape, then choose **Inspect draft** and **Simulate earlier correction**. Go back to the thread and reopen the note. Choose **Review note**. The thread changed, but the note’s original email is unchanged.

If the cited email itself changes, compare **Original** and **Current** before choosing **Save with original email**. A further edit during review requires another check. Escape retains the draft in this tab. Reopen the saved note and expand **Original email** to verify its wording. Nothing is published or written to a vault.

To check a note you already saved, open the 15 Dec pilot promise from Maya’s contact and save a private note. Choose **Inspect draft**, then **Simulate earlier correction**. Go back and reopen **Private email note**. Under **Notes on this task**, expand **Email changed** to compare the original two dates with the current one. If only another email changed, the summary says this email is unchanged. Missing or duplicate IDs leave the original available without guessing a match.

### Recover a completed reply while others are still due

Complete the pilot reply and go Back. Leo now has the earliest deadline. The pilot thread keeps keyboard focus under **Completed replies** while Maya’s separate workshop reply stays due. Press Enter to check the original promise, choose **Reopen**, then go Back. The pilot returns to the lead and the completed section disappears.

Completed replies appear once, most recent first. When the last open reply closes or the first one reopens, focus returns to the new briefing so the reader can check the changed totals.

### Check an update without adding a reply

In a fresh briefing, find **What changed**. Read why Asha’s signed agreement has no reply deadline. The headline opens the whole thread. The dated email link takes you to the quoted message.

Go Back and press Tab to reach **Mark as read**. Press Space. The status changes in place and four replies remain due. Return to the thread to verify the read state or choose **Mark as unread** to undo it. A new email revision starts unread.

### Check who promised the next step

Under **Waiting on others**, Sam Reed’s email of 12 December explains who will review the price. Open the dated citation to check the exact words or use **Pricing approval** to see the thread. Mark the update as read. Four replies are still due and Asha’s update stays unread.

Complete your four replies and return to the briefing. Sam’s promise, citation and read state stay visible. Reading the message cannot complete a commitment for Sam.

### Check a later deadline

Under **Also due today**, expand **Why it’s due** for Leo at 14:00 and Maya at 16:00. The first quotes your promise to Leo. The second quotes Maya’s request for the workshop agenda. Follow the dated email and go Back. Both explanations stay open and focus returns to the citation. Reading the evidence leaves all four replies due.

Open the workshop email again and choose **Mark complete**. Go Back. Focus follows the workshop thread to **Completed replies**. Maya’s noon pilot deadline stays in the lead.

### Resume replies in deadline order

Edit Nina’s speaker reply first, then Maya’s workshop agenda and pilot replies. Open **Threads**. **Resume a draft** puts the noon pilot first, followed by the 16:00 agenda and the 17:00 speaker reply. The shortcuts use the same deadlines as the reply queue. They keep your wording private.

Mark the pilot commitment complete. Its draft moves to **Other drafts** below the queue, alongside any drafts for threads waiting on someone else or needing a check. Open it to verify the text. Returning keeps focus on that shortcut. Reopen the commitment to put the draft back in deadline order. Nothing is sent.

### Find the next reply in Threads

Open **Threads**. Four replies to three people appear in deadline order. Maya’s 16:00 workshop comes before Nina’s 17:00 speaker confirmation. **Waiting on them** and **Check first** show the latest email time and read state separately.

Tab from a due thread to **Why it’s due** and press Space. Compare Maya’s request with your 08:14 promise to Leo. Open Leo’s dated email and go Back. Both explanations stay open, focus returns to the citation and checking the evidence leaves the read state and deadline unchanged. If you complete the reply from its email, Back takes you to the same thread under **Completed replies**.

Open the workshop, mark it read and go Back. It stays due. Open it again, choose **Mark complete** and go Back. Focus follows the workshop into **Completed replies**. Reopen it and go Back to return to the same thread at 16:00. Maya’s noon pilot stays independent throughout.

### Resume an edited reply

Open Maya’s pilot thread, inspect the draft and return to **Threads**. The untouched suggestion has no shortcut. Edit the draft, choose **Simulate new email** and return to **Threads**. **Resume a draft** lists the person, task, deadline and email change without showing your words.

Open the shortcut, compare the emails and choose **I reviewed the thread**. Back returns to the shortcut. **Check wording** replaces **Email changed** until you revise the older text. Restoring the original suggestion removes the shortcut and Back focuses the pilot thread. Edits disappear on reload. Nothing is sent or saved to a vault.

### Keep a citation in view when rotating

Open People with Maya selected. Tab from her row to the pilot reply, then continue to the workshop email at 08:50. Rotate from 390 × 844 to 844 × 390 and back. The preview sits directly below Maya on the phone and beside the list in landscape. The same citation should stay focused and visible. Press Enter to check the workshop request, then go back to that citation.

### Match a save to its note

Open Maya’s pilot thread after reloading. Save “Review the date” on her request, save “Check the room” on the task, then save “Review the date” again on the same email. The email button shows two saves and identifies Note 3 as the latest. The task button still points to Note 2. Neither button reveals the wording.

Reopen the email and choose **Check notes on this email**. Compare Note 3 with Note 1 and expand the original email. Save another task note. Its button now identifies Note 4 and the email button still identifies Note 3. The numbers belong to this task in this tab. Reload clears them.

### Check a change during note review

The keyboard walkthrough opens Maya’s earlier pilot promise, starts a private note and changes the quoted wording while keeping the sender and time fixed. It corrects the email again while the review is open.

Choose **Save with original email** after that second change. Focus returns to **Note not saved**. The message explains why you need to check the evidence again. Compare the original with the latest wording and check your note. Each further correction requires a fresh review. Confirm once the thread is stable, then reopen the note and expand **Original email**. There should be one entry with the original quote. The demo resets on reload.

### Check for repeated feedback

Open **Product feedback**, enter “Use larger headings” and confirm it in the demo. Review the same category and wording on that page again. **Already saved here** reports how many copies match. **Edit feedback** returns to the draft. Escape keeps the draft without saving another entry. Choose **Save another copy** only if you want a second entry.

Changing the category, spacing or wording makes a distinct entry. Feedback on a different page and private notes are excluded. The check uses only this tab’s history and resets on reload. Nothing is published.

### Clear a matching draft without saving again

Review an exact repeat of saved feedback and press Escape. The feedback button shows a draft alongside the saved count. Reopen the draft, review it and Tab past **View Feedback 1**. **Clear matching draft** closes the panel and returns focus to Product feedback. The saved count stays the same. Reopen to verify that the editor is empty and the saved wording is intact.

This action appears only for the same category and exact text on this page. **Edit feedback** lets you revise the draft. **Save another copy** still adds a separate entry. Private notes are unaffected.

### Keep the review action visible when turning the screen

Start a long feedback draft in portrait. Choose **Review feedback** and Tab to **Confirm in demo**. Turn to landscape, shorten the viewport by 36 px, then turn back. The focused button, its outline and **Public feedback · Nothing published** should remain visible. Check the wording before confirming or press Escape to keep the draft.

The keyboard walkthrough also changes the email behind a long private note. The review keeps **Save with original email** and **Private note · This tab only** together through both turns. Turning alone saves nothing.

### Keep the decision in view when a pane narrows

Start at 390 × 844. In Product feedback, repeat “Review the layout. ” 110 times, add “Last line.” and review it. Tab to **Confirm in demo**. Narrow the pane to 320 px without turning it. The wording wraps onto more lines. The focused action and **Public feedback · Nothing published** should still fit. Widen it again and check that focus stays on the same action.

Scroll to the beginning of the review without moving focus, then narrow the pane again. The beginning should stay visible. Press Escape to keep the draft. Reopen and check the last line.

### Match a feedback confirmation to its saved entry

On Briefing, save “Use larger headings” as **Priority**. Check the confirmation for **Feedback 1**. Review it again and choose **Save another copy**. Save the same words once more as **Facts**. Open **Check saved feedback**. The entries run newest first, numbered 3, 2 and 1. Feedback 1 still identifies the first save.

Review those words again under **Priority**. The warning should report two copies and identify **Feedback 2** as the latest match. Feedback 3 belongs to a different category. Clearing the matching draft keeps all three entries.

Numbers belong to one page in this tab. On Activity the first save starts at 1 again. Reload clears the demo. Nothing is published.

### Open the matching feedback from review

After the three saves above, review “Use larger headings” as **Priority**. Press Tab once and activate **View Feedback 2**. Focus lands on the latest Priority match in the saved list, skipping the newer Facts entry. Compare the category, wording and number. The draft stays in the editor and the saved count stays at three.

Press Escape and reopen Product feedback to resume the same words and category. To clear the draft instead, review it and Tab past the match to **Clear matching draft**. The shortcut only appears for an exact category and wording match on this page.

### Return from a saved match to the draft review

Choose **View Feedback 2** in the three-entry example above. After reading the saved entry, press Tab once. **Return to review** takes you back to the duplicate warning with the same category and exact wording. Focus returns to **Already saved here**. The saved count stays at three. Tab to inspect the match again or continue to the other review actions.

Change the wording or category in the editor and the shortcut disappears. Choose **Review feedback** to check the revised draft. Opening saved history directly still offers **Return to editor**.

### Filter saved feedback by category

When a page has saves in multiple categories, choose **Check saved feedback**. Focus moves to **Filter saved feedback**. In the three-save example, choose Priority. The count reads “2 of 3 saved entries”. Tab past the empty search to reach Feedback 2, then Feedback 1. Choose **All categories** to include Feedback 3 again.

Leave the filter on Facts while reviewing the same Priority draft. **View Feedback 2** restores all categories and focuses the matching entry. Filtering never changes the draft or its category. Reopening the panel starts with all saves. A single category needs no filter.

### Find saved feedback by wording

Save “Use larger headings” and “Check contrast” as Priority, then “Check dates” as Facts. Start a draft and choose **Check saved feedback**. Select Priority and enter “CHECK” in **Find saved words**. Press Enter to focus Feedback 2. The draft stays in the editor.

Search for “dates” under Priority. Choose **Show 1 match across all categories** to open the matching Facts entry. **Clear search** or Escape in a populated search clears just the words. Escape again closes the panel and keeps the draft. Reopening starts with all entries.

Search matches every word fragment in any order, ignoring case. It checks saved wording on this page only. A single save still opens directly. **View Feedback** from a duplicate warning resets both filters to reveal the exact match.

### Open matches outside the selected category

With “dates” in the search and Priority selected, Tab past **Clear search**. The next button gives the number of matches in other categories. Press Enter to switch to All categories and focus the newest match. The search stays in place, and the category and wording of your draft stay unchanged.

When the current category already has a match, the list stays filtered. When no saved wording on this page matches, try fewer words. Neither case offers the shortcut.

### Reach the next deadline from Threads

In Threads, open Nina’s thread, choose **Inspect draft**, edit the reply and return to Threads. **Next reply by 12:00** names Maya Chen and the commitment to offer two pilot dates. The earliest deadline comes from the open queue, even when you edited a later reply.

Choose **View in queue** to focus Maya’s existing row. Tab to **Why it’s due** to check the source, or press Enter on the row to open the thread. The shortcut leaves read status and drafts alone. Complete Maya’s pilot reply and go back. Leo’s 14:00 reply comes next. The shortcut only appears when drafts or unfinished notes precede an open queue. If the only open reply draft is already the earliest, it keeps the first Tab instead.

### Check for changed email on the way to a reply

Edit Nina’s reply, then edit Maya’s pilot reply. Choose **Simulate new email** and return to Threads. Both **View in queue** and the pilot row show **Draft · Email changed**. The workshop reply to Maya stays unchanged. Tab from the pilot row to **Why it’s due** for the latest email.

Open the pilot draft, choose **I reviewed the thread** and return. The cue changes to **Draft · Check wording** because the draft still predates the update. Revise the wording and return again. Both cues clear. These labels never include your private draft.

### Check the next draft after completing a thread

Edit Maya’s pilot reply and choose **Simulate new email**. From Threads, open her separate workshop thread and choose **Mark complete**. Tab once from **Reopen**. The next reply link names the pilot commitment and warns **Draft · Email changed**. Enter opens the pilot thread for review. No draft text appears in the completion message.

After acknowledging the email, return to the completed workshop thread. The link now says **Draft · Check wording** until you revise the pilot reply. Reopening the workshop removes the link and leaves the pilot draft alone.

### Return to the next reply

Open Maya’s pilot thread, choose **Mark complete**, then Tab to Leo’s reply and press Enter. Complete Leo’s reply and go Back. Focus returns to the next reply link in Maya’s thread. It now offers the workshop agenda at 16:00. Check the new name and commitment before pressing Enter.

Repeat until all replies are complete. Back now focuses **View briefing** in the same place. Shift+Tab reaches **Reopen** for the pilot. The same sequence works when you start from a cited email.

### Check a draft against the email in People

Edit Maya’s pilot reply and choose **Simulate new email**. Open **People**. The noon pilot link now says **Draft · Email changed** above the latest quote. The workshop agenda stays separate. Tab from the pilot link to its dated email to check what changed.

Return to the pilot draft and choose **I reviewed the thread**. People now shows **Draft · Check wording** until you revise the reply. The preview never includes your private wording.

### Move between Activity search and its results

Search Activity for **Northstar Labs**. Press Enter in the search field to focus the first available email link. Press Enter again to open that email, or Escape on a result to return to the search field with your words and direction intact. Escape in the field still clears the words.

With **Sent** selected, search for **signed agreement**. Press Enter to focus **Show 1 received email**. Sent stays selected. Press Escape to edit the search, or press Enter again to switch to Received. The same shortcut works when private notes hide a match. If no email matches under any filter, Enter leaves focus in the field.

### Check the words in a matching email

In Activity, search for **Northstar board pack**. Press Enter. The link describes the reply deadline and the matching quote. The words **board pack** stand out in Maya’s email. Press Enter again to read the original, then go Back. The same words remain marked.

Press Escape and change the search to **Northstar**. The company matches three emails. Their quotes are unmarked and the links describe the next action alone. Only words containing a search term in the current email are marked. An earlier version stays separate after a correction.

### Find private notes from Activity

In Activity, search for **Maya board pack**. Open the email and choose **Private email note**. Type a synthetic reminder and press Escape. Go Back. The result says **Unfinished private note**. Open the email again, resume the note and save it in the demo. Back now shows one private note saved in this tab.

Clear the search. The earlier promise and the workshop email have separate note histories. Activity never displays or searches private wording. A task note does not count as an email note. If the email changes, check the original in the note panel. Reload clears the demo.

### Filter Activity by private notes

Start a private note on Maya’s board pack email. Press Escape and return to Activity. Clear the search and select **With private notes**. The list includes emails with unfinished or saved notes. Each email appears once, regardless of how many notes you saved. The count compares these results with all emails in the selected direction.

Search for **workshop**. If the workshop has no note, choose **Include emails without notes** to keep the search and direction while widening the results. Only the email and its identifying details are searchable. The filter stays with this Activity visit when you open an email and go Back.

### Open a private note beside the selected email

In Activity, search for **Maya board pack**. Press Enter to focus the result and Enter again to read the email. Tab from the selected quote to **Private email note**. Type a synthetic reminder and press Escape. Focus returns to **Resume private email note** under the same quote.

Open the note again and save it in the demo. Check the receipt under the quote. Tab moves to the reply draft. Go Back to return to the Activity result. An unavailable citation offers no note action. Opening the full thread still gives you a separate task note and an action for each identified email.

### Recover a match hidden by both Activity filters

Start a private note on the board pack email, press Escape and go Back to Activity. Search for **workshop** and select **Sent** and **With private notes**. The matching email was received and has no notes. Choose **Show 1 received email without notes**. The search stays in place, Received takes focus and the agenda appears.

If changing just one filter reveals a match, Activity keeps the other filter. Private note text stays out of search.

### Find saved notes across a person’s threads

On Maya’s pilot contact, save a private note on the workshop email under **Recent activity**. Select **With saved notes** and **Only this thread**. The pilot has no email with a saved note. Choose **Show 1 email with saved notes across threads** to focus the workshop citation. Open it and go Back. The citation regains focus and **With saved notes** stays selected.

The button counts emails, so saving two notes on one email still counts as one match. Unfinished notes and task notes stay out of the count. The pilot remains the selected thread.

### Check an email against the right reply in People

Open Maya in **I owe a reply**. Tab through the two deadlines and their email links. Each link’s accessible name includes the commitment, so even two emails from Maya at the same time are distinct. The link description quotes that email.

A blue rule marks the focused quote. When space permits, the quote and citation stay together on screen, including after opening the email and going Back. On shorter screens the link takes priority.

### Check the evidence before deciding to reply

In Threads, open **Why you’re waiting** under Sam’s pricing review. The reason and the dated email show who is reviewing the price. Open **Why check first** under Asha’s agreement to see whether she asked for a reply.

Use Tab and Space to expand each explanation. Tab to its source and press Enter to open the cited email. Go Back to return to that link with both explanations still open. Inspecting the evidence keeps the read markers and reply queue unchanged.
