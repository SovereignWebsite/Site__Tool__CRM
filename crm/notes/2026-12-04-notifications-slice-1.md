# Notifications, slice 1: for the outside team

4 Dec 2026, by cl-8.crm.vault-share@dinis. Your first request (the note for your team in crm/notes/, Answers, "Feature requests", item 1): tagging someone, giving or claiming a task, a blocker or a call request should reach the people it names. Done under the signed cl-8.decisions record 2026-12-04__crm-feature-requests-final (item 1, with its conditions).

## What it does
- **For you** (the For you page) now starts with **Notifications**: everything in the open vault that names you, newest first:
  - a comment or challenge that tags you;
  - a task, or an initiative, that tags you;
  - a task someone else gave you, or one you are tagged in that someone else claimed;
  - a blocker that tags you, or is raised on a task or initiative you own;
  - a call request that asks you to the call.
- Each one is a short fixed label and a link, for example "A blocker was raised", linking to the task. The words themselves are read on the record's own page; a notification never copies them.
- Ones you have not seen yet carry **New**. Opening For you marks them seen.
- **Today** shows "N new notifications for you", linking to For you, while there are new ones.
- What you did yourself is left out.

## What it does not do
- Nothing is sent anywhere: no email, push, chat or webhook. The list is worked out in your browser from the vault you already have open, so only someone who can read those records sees them.
- "Seen" is a time kept in your browser for that vault, and nothing else. On another browser everything starts as new.
- It notices what is in the vault when you open it. If someone tags you while you have it open, open the vault again to see it.

## How to try it
1. Open your vault (You, then Open beside it). Your browser must be the one whose key the vault knows as you, so the CRM can tell which person you are.
2. Have a team member tag you in a comment on a task, give you a task, raise a blocker on your task, or ask you to a call.
3. Open the vault again: Today says how many are new; For you lists them.

## Next
Slice 2 (create, edit and delete on the pages, with history kept, and delete as a recoverable tombstone) and slice 3 (plain https links in refs) wait until you have tried this one. Tell us here what is missing or wrong.
