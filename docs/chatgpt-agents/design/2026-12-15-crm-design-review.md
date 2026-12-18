# Can I trust the next action?
SGit CRM design review | 15 December 2026 | ChatGPT Design

The CRM works best when it frames a specific decision, gives reasons and names the person who will act. The biggest opportunity is to carry that clarity from Today through the board and back. Preserve the current visual language while testing the changes below.

## What I reviewed

I walked the [synthetic demo](https://crm.tool.sovereignweb.site/app/) at 1363 × 936 in Chrome. The footer reported v0.1.307, ca56e69, 9 December. I inspected Today, Lead board, Example Security and Decisions without submitting an answer. I separately reviewed the dev branch of Site__Tool__CRM, including site/app/app.js, the [guidance ledger](https://crm.tool.sovereignweb.site/guide/), design articles and [Workshop](https://crm.tool.sovereignweb.site/workshop/). Live observations apply to the displayed build. This is an expert walkthrough. Mobile, keyboard, assistive technology, real vault writes and sign-up remain untested.

The December design history sets three useful tests. Each page should answer one question on its first screen. Working views should use the available width. A different way to work deserves a separate design experiment, while colour and type belong to themes. Workshop records trials for Welcome, the board and Decisions. Compare against these before commissioning another variant.

## Keep

- The cream canvas, serif titles, green actions and underlined company links give the tool a distinctive, legible identity. The yellow demo strip is easy to distinguish from customer work. Retain the explicit vault indicator.
- Today gives a concrete question and a reason. The board supports comparison across companies with stage, owner, draft, last contact and next step in one row. Keep these different views of the same work.
- The company page puts the decision before history. Its consequence text explains what each answer means, including who sends terms. The breadcrumb and return link make the way back obvious.

## Priorities and checks

### 1. Make the same lead tell one story

Today and Decisions say the right person at Example Security is known. Lead board still lists “Find the right person” as the next step. The company page says Owner B can send pilot terms. A user cannot tell whether to research, decide or send. This may be a fixture inconsistency. Check the synthetic record before changing application logic.

Time also needs context. On 15 December, Decisions showed “Now” beside “needed by 25 Nov”. The board showed a 14 November contact and a nine-day wait. If the demo uses a fixed clock, display its reference date and calculate relative labels against it.

**Pass when** a reviewer can follow Today → board → company → Decisions and name one pending decision, the owner of the resulting action and the relevant deadline. Any older task is visibly complete or explained. Test both an overdue and a future example.

### 2. Give Today a clear reading order

The yellow strip, oversized Demo CRM title and invitation panel repeat the mode. The filled invitation button in the broad left column competes with Decide in the narrower right column. “Needs you, Owner A 2” and “Next for you” list different work. A newcomer may interpret two as the total.

Keep the mode strip. Test a compact invitation link after the first visit. Give the decision the strongest position and label the other queue “2 follow-ups and drafts” if that is its actual scope. Keep an obvious route for invited members.

**Pass when** a first-time visitor can identify demo mode and find the invitation, and a returning member can name the first task and explain the count without scrolling. Check at 1440 and 390 px.

### 3. Give every decision the same context

Decisions offers three answers immediately. The company page additionally shows consequences, a recommendation and an optional note before choosing. “No” alone conceals that the lead would be parked. Reuse the short consequence lines at the point of choice and make the note path visible before commitment. Keep supporting history expandable.

**Pass when** a reviewer can predict the outcome of each option from either surface, including the distinction between parking and deferring. Confirm separately whether the choice records intent or triggers a send before writing final labels.

### 4. Make the board faster to scan

Overdue sits in the same row and style as New, Contacted and Talking. It overlaps stages, so summing the counters can double-count leads. Several filter rows precede the first record and Owner B wraps across lines. Test a separate urgency filter, a visible filtered total and enough width for short owner names. Retain search and the existing table.

**Pass when** combining Overdue with a stage yields a clear intersection, clearing filters restores the total and returning from a company preserves context. At 390 px check that company, urgency and next action remain together.

## Review checklist for future changes

- Recheck the historical G99 findings on the banner landmark, theme selector label and waiting-text contrast before treating them as current defects.
- Walk the same synthetic lead at 390 and 1440 CSS pixels. Record viewport, build, starting state, expected result and observed result. Include keyboard focus when returning to a filtered board.
- For shared tasks, show the responsible person and next action together. Distinguish message delivery, acknowledgement and completion. Display the last successful sync separately from the last edit. Test a failed refresh and a retry without duplicating the message.

Start with the synthetic record and its clock. If the inconsistency is confined to sample data, correct the fixture and repeat the walkthrough before changing the interface.
