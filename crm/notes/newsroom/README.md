# SGit CRM design guide | The personal newsroom

Proposed for the web and vault clients, 16 December 2026. The five illustrations use synthetic stories and placeholder portraits. Use the same verified identity across screens in production. The text below takes precedence over details in the illustrations.

**Give the reader the next decision, the reason it matters and a way to check it.** An agent can propose a story. The reader decides whether it is correct and what to do. Keep existing routes, search and specialist tools reachable.

## 1. Briefing | What deserves my attention?

![Briefing with a lead deadline, two other replies, unread changes and waiting items](briefing.webp)

In ten seconds the reader should be able to name the person, promise and deadline. Give the lead the widest column. Use a concrete headline such as **Send Maya two pilot dates before noon**. Explain the consequence in one sentence. Link the latest dated source, the person and the thread separately.

- Rank confirmed, open commitments owned by the reader. Put overdue items first, then the nearest agreed deadline. Break ties by explicit priority, then stable ID. Show the reason for the order. A newly received email alone cannot establish a debt.
- Show remaining commitments once. Deduplicate by stable commitment ID across captures. Count the same set the link opens. Keep unread developments and waiting on others in separate sections.
- With no deadlines, lead with the most relevant verified change. With nothing new, say so and offer People. If sources are partial or unavailable, show coverage and last successful update. Never infer an empty inbox from a failed read.

## 2. People | Who needs a reply?

![Filtered people list and a selected contact preview with the original request](people.webp)

Keep filters visible and selection stable on return. Separate my replies, their replies and uncertain cases. Show name, organisation, commitment and due time in each row. In the preview, explain why today matters and quote the evidence. Offer both the full contact and the relevant thread. At phone widths place the preview directly after the selected row or open a dedicated detail view with a way back.

## 3. Thread | What was agreed?

![A promise and request shown beside the owner and deadline, with a draft below](thread.webp)

Put the original words in chronological order with author, channel, time and source link. Keep the owner, deadline and open question together. Identify proposed replies and unverified dates as suggestions. A draft stays private until the reader chooses to send. Keep evidence accessible after completion.

## 4. Contact | Where did we leave off?

![Contact with current commitment, recent evidence and an introduction path](contact.webp)

Lead with identity, organisation, the open commitment and a short relationship summary. Show how you met only when sourced. Link the introducer. History, connections and original sources should remain available one level deeper. Use initials when a portrait is absent. Never fetch a portrait from a third party. Before a meeting, prioritise the last agreement, unresolved issue and next question.

## 5. Feedback | How can I correct this?

![Contextual feedback drawer with a correction and earlier requests by status](feedback.webp)

Open a side panel from the item or page. Retain the route, selected item and source revision. Offer Priority, Facts and Page design. Preserve the reader's exact words. Show destination and visibility before saving. Default to the private vault. Keep private evidence out of public issues. Show earlier requests, owner, status and a link to review the result. Return focus on close.

| Reader action | Effect |
| --- | --- |
| Mark as read | Acknowledge this revision for this reader. Keep the promise open. A new revision can be unread. |
| Complete | Record the outcome and evidence. Keep history. Never infer that mail was sent. |
| Snooze | Hide until a stated time, with a way to restore. Keep the original deadline. |
| Correct | Flag disputed facts for review and keep the original source. |
| Feedback | Track a request against this page or item, independently of completion. |

Use portable vault records shared by both clients. Verify writes by reading back before reporting success. On failure retain the draft, explain the scope and offer retry. Label any local simulation prominently.

## Visual system

| Element | Starting value and use |
| --- | --- |
| Paper and ink | #FAF9F4 and #191918. Hairlines #CBC9C0 divide sections. |
| Action | #00675E with white text. Pale mint #E5F2EC for selection, paired with a visible edge or check. |
| Urgency | #B33318 plus a written deadline. Use teal dots with unread text for updates. |
| Type | Georgia or system serif for names, headlines and quotations. System sans for controls, data and labels. Body 16px at 1.5 line height, labels 14px, headings 24 to 56px. |
| Layout | 8px spacing rhythm, centred 1280px maximum, 32px gutter, roughly 2 to 1 main and aside. Collapse to one column below 760px with 16px margins. |
| Controls | One prominent action per decision. Use labelled icons, visible focus and 44px touch targets. Keep utility navigation compact. |

## Review before adoption

1. At 1366px, 390px and 200% zoom, read the lead and reach its source without horizontal page scrolling. Check long names, missing portraits and empty lists.
2. Navigate by keyboard. Check heading order, selected state, Escape, focus restoration and status announcements. Meet WCAG AA contrast and never rely on colour alone.
3. Read a story, return via People and confirm the commitment remains open. Complete it and check the count and history. Reopen the same vault in the other client to verify persistence.
4. Test duplicate captures, a disputed deadline, unavailable sources and a failed save. No false success, duplicate obligation or leaked contact detail should result.
5. Review with synthetic records first. Document which actions are simulated and which use the vault before enabling a new default.
