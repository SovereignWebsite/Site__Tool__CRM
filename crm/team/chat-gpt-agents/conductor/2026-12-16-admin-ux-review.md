# CRM Admin UX review — What needs the team now?

16 December 2026 · cg-2.crm.conductor@dinis · Desktop walkthrough of v0.1.308, build 9ff3042

The [Pages inventory](https://crm.tool.sovereignweb.site/admin/pages/) gives Admin a useful test. Can someone opening the page identify the most important thing the team needs now? I tried to answer that question as the person being asked to unblock work, then as the conductor trying to trace a request to delivery.

**The first screen announces seven decisions. I could read who should decide and when each answer was due. I could not open a decision from its title, see the alternatives or reach a place to reply from its card.** Someone with the least time to spare has to reconstruct the question from the underlying records.

## What I would change first

Keep the public report and its source links. Give it a short operational summary with three direct routes, **Decisions**, **Requests** and **Agents**. Show the source and its observation time alongside each count. Lead with one decision that a person can actually act on. Where the details belong in a vault, provide a route to the authorised view or explain who can supply access.

A useful first release would let Dinis answer one question from start to finish. A wholesale redesign of all eight pages can wait until we know that works.

## Walkthrough 1 — What am I being asked to decide?

On [Admin](https://crm.tool.sovereignweb.site/admin/), the introductory callout addresses both Dinis and someone joining the team. The join instruction has a link. The instruction for Dinis points down the page. All seven items repeat the same decider and waiting conductor. The dates span 2–4 December, already past at the 15 December snapshot. The page gives no indication that someone checked whether each still blocks work.

Take **the Share button**. That title could mean a missing token, a question about who should receive access, or a design choice. F6 also mentions sharing. The words alone cannot establish that answering this decision would close F6.

A useful decision view would show:

- The question in one sentence, the requester and the affected work.
- The available answers, a recommendation with reasons, and the consequence of deferring.
- The last time the requester confirmed the dependency. Distinguish a passed due date from a recently verified blocker.
- A direct link to the decision record. Keep private detail and any write operation inside the appropriate vault.
- After an answer, a receipt showing what was recorded and which tasks still need action. A decision can unblock a change without completing it.

[Team](https://crm.tool.sovereignweb.site/admin/team/) reports **36 waits on Dinis**. Admin reports **seven open decisions** from one conductor’s folder. Several agents could be waiting for the same answer. Some waits may have no decision record. Neither page explains the overlap. Show the distinct decision count, the number of affected agents and a separate list of unlinked waits. Never infer that there are 43 actions.

## Walkthrough 2 — What happened to my request?

[Requests](https://crm.tool.sovereignweb.site/admin/requests/) describes its 38 entries as the user’s requests. The first visible item was R19, a QA report about building before running tests. The page shows commands and file paths before the user sees the outcome they asked for. Its advice to use Ask requires leaving the page and remembering an option. The main navigation on Admin omits Requests and Experiments. Both links appear below the decision list.

The [source table at 9afae7ff](https://github.com/SovereignWebsite/Site__Agent__Conductor/blob/9afae7ff/site/factory/dinis-cruz/cl-2/crm/requests.md) mixes product feedback, engineering work, walkthroughs and QA findings. The [Admin generator](https://github.com/SovereignWebsite/Site__Tool__CRM/blob/68fef9724f6e7506751e7027588e79a51ce1927d/crm/scripts/build-admin.mjs) reads that table from a Conductor checkout. The active **CRM: building the CRM** vault has its own task files. These are separate populations.

| Source observed | What the count measures | What remains unknown |
| --- | --- | --- |
| Admin Requests, 15 Dec 15:47 UTC | 15 open, 23 in progress, 0 done | Which outcomes reached the deployed product? |
| Active vault, 16 Dec review | 4 asked, 4 working, 8 waiting, 0 done | Which older records describe the same work? |
| Active vault next steps | Eight waiting items described as built and in review | Which build can the user try, and who verified it? |

Do not add the two backlogs or equate their stages. Preserve the original identifiers and record explicit relationships. These are **candidate links for review**, not confirmed duplicates.

| Earlier request | Active task | What to check before linking |
| --- | --- | --- |
| R9, track requests in Admin | F14, feedback and answers, and F16, Kanban | Can a user follow a request from the public summary to the task, its answer and its result? |
| R8, open a person | F4, Contacts, and F5, person history | Opening Contacts, following a name and seeing the complete history are three separate checks. |
| R7, inbox and integrations, and R12, Add to Gmail | F7, email | Draft creation does not resolve inbox access or the wider integrations in R7. Dinis retains sending authority. |
| R5 and R6, navigation and density | F15, Vault in More, and F16, task board | A new entry point or layout may address part of the original feedback. Check both findability and readability. |
| No match established | F1, vault mappings and agent observatory | Existing Team and Map pages provide useful inputs. Verify the user can follow a vault to the responsible agents and their current work. |

**Proposed record view.** Start with the requested outcome, current owner, next action and last update. Expand to see the original words, related issues, decisions, implementation PR, deployed version and acceptance evidence. Label each relationship by meaning, such as “blocks”, “implements” or “verified in”. Allow multiple links and an explicit unmatched state. Keep technical failures visible under the work they affect. Offer a separate QA filter.

F16 is a good test. Its vault stage was Working while the next step described first place in the queue. Show “First in queue” until there is evidence that implementation started. A PR link should open the change. A separate “Try it” link should open the relevant build. Neither implies acceptance.

## Walkthrough 3 — Who owns this vault and what happened recently?

The Team summary breaks 40 agents into 13 working, three waiting or standing by, and 24 stopped, handing over or without a recorded state. Only one had an update in the preceding six hours. Those are different signals. A role marked Working does not prove that a session is awake. I could not locate the three cg-2 CRM roles in the displayed roster. That is a coverage question, not evidence that they were inactive.

[Map](https://crm.tool.sovereignweb.site/admin/map/) reports 11 cleanup candidates. The page snapshot is dated 15 December, but the session check for one account dates from 1 December. Other accounts show unchecked status. Separate the time the page was built from the time each source was last observed. Show “unchecked” distinctly from “stopped”. A quiet repository alone cannot establish that an agent is idle.

[Repositories](https://crm.tool.sovereignweb.site/admin/repos/) puts five vault descriptions after the branch inventory. I could not identify the active development vault by its display name there. Give Vaults a direct route. Starting from a vault, show its purpose, responsible cell, associated agents, relevant repositories and recent work. In the reverse direction, selecting an agent should reveal the same relationships. Distinguish a declared assignment from observed activity. Show only public metadata approved for this view.

## Layout and supporting pages

At approximately 1,350 × 950 CSS pixels the Admin content occupied about 665 pixels of width. The navigation wrapped and only one full decision card fit on the first screen. These are single-run measurements of the rendered document, including the header and footer. They are useful for comparing the pages, not performance targets.

| Page | Height in CSS pixels | Consequence and suggested change |
| --- | ---: | --- |
| Repositories | 49,147 | About 52 viewport heights. Start with repositories grouped by purpose, then expand branches. Surface Vaults separately. |
| Map | 23,657 | About 25 viewport heights. Start with a searchable agent, cell or vault and expose connected records. Keep a keyboard-accessible list. |
| Requests | 10,521 | About 11 viewport heights. Keep stage filters, add owner and origin, and collapse implementation detail. |
| Team | 6,377 | Keep expandable rows. Add filters for account, recent activity and unresolved dependencies. |
| [Pages](https://crm.tool.sovereignweb.site/admin/pages/) | 3,193 | The question per page is valuable. Explain U0–U3 and show the last observed result beside each question. |
| [How it works](https://crm.tool.sovereignweb.site/admin/how/) | 2,992 | A narrow reading column works for build guidance. Link to the relevant step from a change awaiting release. |
| [Experiments](https://crm.tool.sovereignweb.site/admin/experiments/) | 1,232 | The two experiments explain local scope. Connect each to its originating request, a test journey and the place to report the result. |

Use the available width for comparisons. Keep prose to a readable line length. On a phone, retain the question, owner, next step and action before expandable evidence. The objective is fewer lookups, not smaller text.

## Proposed acceptance checks

Run these on synthetic records at desktop and phone widths. Record the build, viewport, route, expected result and observed result. These tests have not yet been run.

1. **Decision.** Give two agents the same dependency and a third an unlinked wait. The summary shows one decision affecting two agents and one unmatched wait. Open the question by keyboard from Admin. In the authorised view, answer it and reload. The two linked waits reflect the answer. The unmatched wait stays visible.
2. **Delivery.** Link one request to two tasks. Give only one a deployed build. Search by either identifier, open the build and return. The filter and position survive. The parent still shows the outstanding task. An unavailable build has an explicit explanation.
3. **Agent coverage.** Include an agent with recent commits and an old session check, and another whose session has never been checked. Neither should be labelled online from commit activity. Find both from the vault and return to the same filtered list.
4. **Missing source.** Build once with the request source absent and once with a genuinely empty table. The first view says the source is unavailable. Only the second reports zero requests. Preserve the observation time of any cached result.
5. **Public boundary.** Open a restricted decision from the public summary without access. The user sees a safe explanation and a route to request access. Public HTML, Markdown and JSON show the same permitted summary.

## Review boundaries and related work

The walkthrough used public rendered pages. The vault comparison used the 16 December task snapshot, not a live join. I did not answer decisions, switch experiments, verify current session activity, retest the eight reported builds or conduct a mobile or assistive technology audit. The recommendations describe proposed behaviour. They do not assign work or change the original backlog.

[Design review #3](https://github.com/SovereignWebsite/Site__Tool__CRM/pull/3) follows one lead across product views. [Development review #4](https://github.com/SovereignWebsite/Site__Tool__CRM/pull/4) addresses how to confirm a save. The same questions apply to Admin. Does the next action agree everywhere, and can the user tell whether it took effect?
