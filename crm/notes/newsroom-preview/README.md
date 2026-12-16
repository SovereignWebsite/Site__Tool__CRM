# Personal newsroom | Web review

[Design proposal #7](https://github.com/SovereignWebsite/Site__Tool__CRM/pull/7)

Run from the root of this branch with Node and Python 3.

```sh
node --test crm/tests/newsroom.test.mjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory crm/site
```

[Open the local briefing](http://127.0.0.1:8000/newsroom.html). The web build copies the preview alongside the existing app. No change to the default route or live vault. Use made-up text only. All changes live in this document until reload.

## Review path

1. Mark Maya's lead as read. Three replies remain. Open the thread and check that Mark as unread is available.
2. Type a draft. Follow Maya to her contact, then People. Try Waiting on them and Check first. Return to Maya's thread and check the draft.
3. Mark complete. The briefing should now lead with Leo and show two replies. Reopen Maya via Threads. Check the original messages and reopen the commitment.
4. Enter feedback against the lead. Reopen the same drawer to see the exact words. Escape should return focus. The page-level drawer has its own history.
5. Reload to reset. Repeat at phone width.

## Scope

The model assumes one thread per person and same-day London deadlines. It uses synthetic email excerpts and initials. No mailbox, calendar, sign-off, sending, persistence, assignment or real feedback routing is connected. Activity displays source messages. Completion is a reversible demonstration. Before live integration, derive commitments from verified records with stable IDs, handle partial data and revisions, and use the existing vault permissions and write verification. Keep the preview separate until those checks pass.

![Desktop briefing](desktop.webp)

[Phone briefing](phone.webp)
