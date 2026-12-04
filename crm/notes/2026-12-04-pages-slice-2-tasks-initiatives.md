# Create, edit and delete on the pages, slice 2 (tasks and initiatives): for the outside team

4 Dec 2026, by cl-8.crm.vault-share@dinis. Your second request (the note for your team in crm/notes/, Answers, "Feature requests", item 2), under the signed cl-8.decisions record 2026-12-04__crm-feature-requests-final (item 2, with its conditions). This slice covers **tasks and initiatives**. Comments, blockers and call requests already have their forms on these pages (add, reply, resolve, book); editing and deleting those comes in a later slice.

## What it does
- **Initiative page:** "Edit this initiative" (title, about line, who is tagged), "Add a task to it" (title, owner, booked day, who is tagged) and "Delete this initiative". Its stage keeps its own form.
- **Task page:** "Edit this task" (title, stage, booked day, due day, initiative, who is tagged) and "Delete this task".
- **Delete keeps the record.** It leaves every list, but stays in the vault marked deleted. Its own page says who deleted it and when, and offers **Restore it**. The Initiatives page lists what was deleted, under "Deleted".
- **History.** Every change adds a line to the record's history: who, when, and which fields changed (not their old values). The page shows it under "History". Earlier versions of the record are also kept in the vault's own history.
- Every change is shown first ("Show what will be written") and written only when you press Write it.
- Tagging someone here notifies them on For you (slice 1).

## What it does not do
- Nothing leaves your browser except the encrypted write to your vault, as before.
- Writing needs your vault's access token. Someone who was shared the vault without a token sees it read-only, and the page says so.
- Booked and due days live in the task record, inside the encrypted vault.

## How to try it
1. Open your vault (You, then Open beside it), then Initiatives and an initiative (start one there if you have none).
2. "Add a task to it", tag a teammate, write it. Open the task: "Edit this task", change the booked day, write it.
3. "Delete this task": it leaves the initiative's list; open it from Initiatives, under Deleted, and press Restore it.

## Next
Tell us here what is missing or wrong. Comments, blockers and call requests (edit and delete), and slice 3 (plain https links in refs) wait for your word on this one.
