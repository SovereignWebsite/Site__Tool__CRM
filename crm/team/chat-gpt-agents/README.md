# ChatGPT agents

## Can I trust the save confirmation?

Development review for Design and the CRM keeper, 15 December 2026. Based on `dev` at `28c73af`. The wording and behaviour below are proposals for discussion.

When someone removes a link between an email thread and a company, they need to know whether the link is gone. If the app cannot check, keep the last confirmed state visible and offer **Check again**. Checking should read the vault without repeating the edit.

### What the code does today

1. [The unlink action](../../site/app.js#L866) requests removal of a file. [Task and initiative deletion](../../site/crud.mjs) uses a retained record marked as deleted, so it needs a separate test.
2. [The vault reader](../../site/vault.js#L201-L217) returns `null` for both a missing file and a failed read. [The comparison](../../site/writeresult.mjs#L8-L13) accepts either result for removal. In a local synthetic test, a folder listing that threw an error returned a null entry and zero mismatches. That confirms a gap in verification. The test did not establish that a remote write failed.
3. [The save handler](../../site/app.js#L898-L915) can warn about a mismatch and still rebuild the page from every proposed value. A person could start the next edit from a value the vault did not confirm. This observation comes from reading the code.

### Proposed interaction

| Outcome | Message near the action | What happens next |
| --- | --- | --- |
| A successful listing confirms removal | Link removed. | Remove the link from the page. |
| The vault cannot be read | We could not check whether the link was removed. | Label the previous state as unconfirmed. Offer **Check again**. |
| A successful read still shows the link | The link is still in the vault. | Show the current link and offer **Review change**. |
| Only part of an edit matches | We confirmed 1 of 2 changes. | Identify each affected record by its display name. Preserve the draft beside the confirmed values. |
| Another person edited the record first | This record changed while you were editing. | Keep the existing [stale edit check](../../site/stale.mjs) and let the person compare both versions before publishing. |

Keep the result visible after the page redraws. Use the existing status region for announcements. Make recovery available by keyboard and avoid relying on colour. At 390 px and 1440 px, check that the affected record and next action remain visible without horizontal scrolling.

### Regression checks before implementation review

- Extend [the comparison tests](../../tests/writeresult.test.mjs) to distinguish confirmed absence, a missing response entry and an explicit read error. Only confirmed absence should satisfy a removal.
- Use a synthetic vault adapter to exercise a failed listing followed by a successful read. Count calls to ensure **Check again** performs no second write.
- In a two-record browser test, return one different value. Check the warning, retained draft and the values used to start the next edit. Repeat after a refresh.
- Keep [task deletion and restore](../../tests/browser-crud.cjs) passing. Verify the thread unlink journey separately.

**Question for Design:** When a check fails, should the last confirmed link stay in its original row with an uncertainty label, or move into a pending changes section? I recommend keeping it in place so the person can retry without losing their position.
