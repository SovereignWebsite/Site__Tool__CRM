# CRM vault field review | Find one action and finish it

16 December 2026 · Product debrief and acceptance criteria · v1

**A useful action was already on screen. The reader could see exactly what needed doing, but could not open it.** The person link led to a long research record. The source link opened a whole day's JSON. Neither destination put the original action in front of the reader. That is the first journey to fix.

This review follows a walkthrough of the embedded CRM and 20 screen captures. The examples below are generalised. No contact details, conversation text, private identifiers or captures belong in the public review. The design decisions and tests below describe the requested behaviour. They do not certify a release.

## What a short visit should accomplish

The owner has a few minutes between other commitments. On arrival, show what changed since the last review, what needs a decision, what has stalled, and the next worthwhile action. From there the owner should be able to read enough to act, correct a detail, delegate several tasks, and leave. On return, show which tasks an agent picked up, what came back, and which decisions remain. The owner should never have to reconstruct that story from a day's transcript.

Keep the useful parts of the current experience. The opening counts give a sense of scale. Extracted follow-ups often spot a precise missing detail. Relationship and priority context help explain why a follow-up matters. The cross-day timeline, board columns, draft previews, source links and existing person folders each solve part of the problem. Make them work together.

## Walkthrough and decisions

| Captures in review order | What broke the flow | What the reader needs |
| --- | --- | --- |
| 01–02 · Today | The totals are useful, but the long table has no natural stopping point. Repeated status text and broken file paths consume the space needed to scan the work. | A short, ranked briefing, with visible counts, reasons and a route into each full queue. |
| 03–04 · A follow-up | A missing detail blocks a draft. The most specific link opens the entire daily action collection. | Open one task, inspect the relevant draft and record the missing information there. Keep the source as a secondary link. |
| 05–06 · Person and conversation | The task disappears below repeated metadata, highlighted matches, nested quotes and technical references. | Put the task and inbox first. Give the conversation a readable summary and let the reader expand the evidence. |
| 07–08 · Timeline and brief | The timeline is a good index. Following a note replaces it with a long file view, losing the route back. | Keep the selected entry, adjacent entries, record header and Back control available while reading. |
| 09–11 · Draft and transcripts | Message body, commentary and copied transcript run together. A single observation appears three times. | A draft reader with subject, state, body, unresolved questions and linked evidence. Show a repeated observation once and retain each source. |
| 12–13 · Another person | A person's page expands into a programme covering other speakers and sessions. It is hard to tell whether there is a draft or a next step. | Only include the relevant person, passages and sessions. Make missing work obvious and give a useful next action. |
| 14–16 · Organisation | The record shows a contact, then entire lists of unrelated people and companies. Raw metadata competes with the relationship. | Show organisation status, priority, next step, inbox, associated people and relevant evidence. Offer the complete catalogue separately. |
| 17–18 · Board to record | In progress is useful, but the card opens a person rather than the promised deliverable. | Expand one column to a focused queue. Open the exact task by title or ID. Keep the person and organisation as separate links. |
| 19–20 · Folders and app | A record already has its own folder. Code, design material and a derived data index sit under the same UI tree. | Expose the record's folder in context and version the reusable application independently of the private data. |

## 1. Today should help the owner choose

Start with a small selection of work. A suggested first screen has up to five items, ordered by explicit priority, urgency and who can move them. Explain why each is here. A request for a decision, an overdue commitment, a blocked draft and an agent result are different jobs. Give each a clear verb. Show a direct link to the relevant item and a separate link to its subject. Let the owner see the rest, change the order or resume a saved view.

Keep counts honest. Separate open, in progress, waiting for me, waiting for others, parked, done and unknown. Missing evidence of completion does not establish an open commitment. A routed request does not prove anyone started it. Show the recorded wording on demand and flag ambiguous dates. Keep the current time and last successful refresh visible. A failed read must not produce a reassuring zero.

## 2. Give work an address

Each task, person, organisation, draft, note and comment needs a stable machine identifier and a short human reference. A task such as **T-0042** can be discussed, searched and reopened after its title changes. Assign IDs once, persist them, and disambiguate duplicates during import. A display name, row position, title hash or current file order is unsuitable as the permanent identity. Preserve existing slugs as aliases. Keep identifiers local to the intended vault unless explicitly exchanged.

Open a task from Today, a board card, search, a person, an organisation or an agent update. Each route resolves to the same record. Show its outcome, status, priority, owner, due date and confidence, blockers, related people and organisations, comments, draft, supporting material, change history and next step. Let the reader clarify, add a note, create a related task, assign, defer, request review or resolve it. A source action can remain in its original collection. Link to that exact entry and expose raw JSON only on request.

For a promised presentation, give the task its own folder for the brief, working versions, supporting files and review decisions. A task shared between records should have one authoritative state. Other folders link to it. A directory such as `crm/tasks/<uid>/` is one option. Validate it against existing readers before changing any stored path.

## 3. Give each relationship its own inbox

**Person.** The opening screen should answer who this is, how the relationship started, what changed, why it matters, what is owed in either direction and what to do next. Keep the useful record summary on the right on wide screens. Show it once. Surface open actions, draft reviews, messages, unanswered questions, new evidence and agent replies together, with filters for each. A missing draft, minimal brief or unconfirmed fact should look different from completed work. Offer to create the missing task or request research. Respect any recorded limits on further research.

**Organisation.** Show stage, priority, owner, next step, due date, recent change and work awaiting review. Separate work addressed directly to the organisation from work inherited through a verified contact link. Allow narrowing to one person and opening their inbox, then returning to the original organisation filter. A contact moving organisations must not silently reassign historical work.

**Scope.** Join by recorded identifiers and explicit relationships first. A name hit in a shared document is a lead for review. Extract only the relevant row, paragraph or marked passage, keeping the source, section and date available. Do not include a full agenda, roster, catalogue or multi-person conversation merely because one line matches. Keep uncertain associations separate and correctable. Switching records must clear the previous selection and ignore late responses for the old record.

## 4. Make evidence readable and actionable

Lead with a short account of the interaction, what was agreed, what remains uncertain and the next action. Distinguish direct words, a relayed account, a research inference and an owner's correction. Use short paragraphs, meaningful headings, dates and speaker labels. Limit reading width, make tables usable at phone widths, reduce highlighting and move filenames and reference codes into an evidence disclosure. Preserve the exact original in one step.

Group identical passages within the same subject and context. Show one observation with a source count and links to every occurrence. Keep disagreements and distinct interactions separate. Never delete the originals as a side effect of cleaning up the view. Put drafts in their own reading pane. Separate current and superseded versions, subject and body, placeholders, review comments and delivery evidence. Approval does not establish delivery. The app must never send a message or record a send on the strength of a draft.

Allow a comment, correction, question or follow-up from a record, task, draft, timeline entry, conversation or selected passage. Anchor it to the target ID and source revision. Record author, time and status. Keep corrections alongside the source. A read-only session must label local proposals plainly. A write should show what changed, verify by reading back and retain an unconfirmed draft for rechecking without a duplicate submission.

## 5. Keep the reader's place

Provide visible Back, keyboard Back, browser history where the host supports it, a meaningful breadcrumb and an obvious route home. Escape closes a dialog first. Editing keys must keep their normal meaning. Restore the previous query, filters, sort, column, expanded item, scroll position and keyboard focus. A direct link with no in-app history needs a safe parent destination.

Make the timeline navigable across days. Use human titles, chronological ordering and a selected marker. Keep the timeline beside the item on a wide display and one tap away on a phone. A note or draft can open in the record without replacing the timeline. Provide previous and next, plus an explicit route to the original file.

Offer a relevant view and filters on each page. Reuse person, organisation, priority, status, owner, day, due date, source, type and unread filters where meaningful. Show applied filters, result counts, clear controls and useful empty states. Let the reader focus on a board column without horizontal scrolling, then switch to a list. Search should open the same task and preserve the query on return.

The folder viewer should start inside the selected record. Organise notes, emails, drafts, materials, photos, sources, tasks and comments by type. Preserve nested folders, file previews and breadcrumbs. Link shared documents without duplicating them. Private attachments stay closed until requested. Keep the complete vault browser available separately.

## 6. Close the loop with agents

1. The owner reads a short brief, adds context and creates several scoped tasks in one sitting.
2. Each assignment records the intended outcome, target, constraints, evidence, owner and review point. Show queued, acknowledged and in progress separately.
3. The agent returns a result or blocker against the same task ID with evidence and a proposed next step. Retrying a handover must not create a second task.
4. The next brief groups changes since the last review, separates decisions from information, and links back to each exact task. Preserve unread state until the owner actually reviews it.
5. The owner accepts, corrects, reassigns or reopens the work. Closing the task is distinct from sending anything externally.

## 7. Separate the application from the records

The runtime entry contains storage, indexing, routing, styling and many views in one HTML file. Extract reusable code, design guidance, generic assets and tests into a versioned child vault. Use native browser modules and small components with matching HTML, CSS and JavaScript. Give storage, data interpretation, navigation and rendering separate responsibilities. Obtain labels and event structure from records or configuration. Exercise a second dataset without editing the code.

The parent retains contacts, organisations, messages, photographs, research, source files, private captures, credentials and the derived index. The index contains records even though it sits inside the UI directory. The parent owns its manifest and a small loader. Link the child read-only and pin reviewed code before it runs against private data. A link is a reuse mechanism, not a privacy barrier against an authorised parent reader. Keep the previous entry available until a fresh open, a data comparison and a rollback have been tested. Never publish the working vault or its screenshots as a code example.

## Order of work and acceptance checks

| Priority | Demonstration | Pass condition |
| --- | --- | --- |
| First | Open a task that blocks a draft, inspect its source and go back twice. | One task, one draft, the same original queue position and no hunt through a daily file. |
| First | Focus In progress, open a deliverable, visit the person and organisation. | The same task ID, status and owner appear in each relevant view. Unrelated work is absent. |
| First | Follow a timeline item with keyboard and touch. | The selected entry stays available. Back restores focus without leaving the app. |
| Next | Read a shared note with three copies of a statement and one conflicting claim. | One grouped statement, three traceable sources, a visible disagreement and no unrelated roster. |
| Next | Leave a comment and assign work. Simulate a failed verification and a repeated reply. | The draft survives, uncertainty is visible, no duplicate is created and the briefing shows the reply once. |
| Next | Review at 390 and 1366 pixels with long labels, missing data and slow reads. | The main action remains reachable, the page does not overflow and a late response cannot replace a newer selection. |
| Release | Open the same child from two synthetic parents. Interrupt the link, then restore the previous version. | No cross-record or cross-vault state, useful recovery, verified original files and no private content in the child or public review. |

## References

[Vault guidance](https://sgit.ai/docs/guidance/index.html) · [Sub-vaults](https://sgit.ai/docs/vault/sub-vaults.html) · [App loading](https://sgit.ai/docs/vault/vault-apps.html) · [Runtime bridge](https://sgit.ai/docs/vault/sg-bridge.html) · [JavaScript conventions](https://coding.sgit.ai/javascript/index.html) · [Non-functional requirements](https://nfrs.sgit.ai/)
