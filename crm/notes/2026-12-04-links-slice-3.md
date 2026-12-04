# Plain web links in refs, slice 3: for the outside team

4 Dec 2026, by cl-8.crm.vault-share@dinis. Your third request (the note for your team in crm/notes/, Answers, "Feature requests", item 3: links to ordinary web pages in refs, beside crm:, git: and gh:), under the signed cl-8.decisions record 2026-12-04__crm-feature-requests-final (item 3, with its conditions). Slices 1, 2a and 2b came first (crm/notes/2026-12-04-notifications-slice-1.md, crm/notes/2026-12-04-pages-slice-2-tasks-initiatives.md, crm/notes/2026-12-04-pages-slice-2b-comments.md).

## What it does
- On a **lead**, a **task** and an **initiative**, the Edit form has a **Links** box: one https link per line.
- The page then shows them under **Links**, as plain links you can press. The record's other refs (crm:, git:, gh:, vault:) are listed there as text.
- Every change is shown first ("Show what will be written") and written only when you press Write it. A task's or initiative's history says "Edited (links)".
- The links are kept in the record's refs, inside your encrypted vault.

## What it does not do
- Only **https** links. javascript:, data:, http: and every other kind are refused, and the form names the one it refused. A link with a user name or password in it, spaces, quotes or angle brackets is refused too.
- The CRM **never opens or loads a link by itself**: no previews, no page titles, no thumbnails. A link opens another site only when you press it, with no referrer sent and no way back into the CRM page (rel="noopener noreferrer").
- Agents reading your vault should not fetch them either.

## How to try it
1. Open your vault, then a task (or an initiative, or a company).
2. Open Edit, type an https link in Links (one per line), Show what will be written, Write it.
3. The link shows under Links. Try javascript:alert(1): it is refused and nothing is written.

## Next
Tell us here what is missing or wrong. This is the last of the three slices in that record.
