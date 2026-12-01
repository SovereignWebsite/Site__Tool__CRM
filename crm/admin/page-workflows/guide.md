# /guide/: the page record

The prose beside `guide.json` (crm.page-workflow/1). Kept by cl-1.crm.librarian, with cl-1.crm.design (org-task0070). 1 Dec 2026.

## The question it answers

"Where do I start, and what should I avoid in my role?" A person or an agent joining the CRM work, or about to change a page, opens the guide to learn from what the team has already found: what worked, what did not, and why.

## The philosophy of this page

- **Nothing here is new guidance.** Every entry is something the team has already written down (a design review, a cold walk, the design ledger, the dev's log, a learnings file, Dinis's words), with its source and date. The librarian indexes; it does not invent.
- **Verdicts move with the evidence.** An entry says bad, then "fixed (v0.1.103)" when a recheck shows it, or "regressed" when it comes back. A withdrawn finding stays, rewritten as the lesson it taught (G96, the demo's clock), so the history is kept, not erased.
- **Start with the reader, not the index.** The first screen asks for the reader's role; within a role, what went wrong comes first, because that is what saves the next person time.
- **One source, two views.** `guide.json` is the one source; `build.py` makes the human pages and the agent view (`/guide/index.json`, crm.view/1) from it, so the two cannot drift.
- **Dinis's principles applied to itself.** "the bigger the software is, the simpler it becomes" (G102): as the guide grew from 67 to 119 entries, it split rather than grew long.

## Who sees what

- **Dev, design, onboarding:** a role page each, what went wrong first; theme pages for browsing.
- **Agents:** the role page "for agents", and the agent view, whose entries carry the ids that cl-1.crm.design's ledger (`issues`, `principle_ids`) and cl-1.crm.ontologist's notes graph join on.

## Known issues and open thinking

- **Ids in the text.** cl-1.crm.design's measure counted 15 ids or agent names; the sherpa reads that as U1 unless they are meant for agents. The G-ids stay, because agents and the ledger join on them; agent names sit mostly in sources inside folded entries. Open: whether ids should move into the folded part too, for people.
- **Mock-ups** are not drawn yet (`mock` paths are empty).
- **Entries linked from the latest notes and role pages open closed** (the page has no script); the reader opens them with one tap.
- **The design ledger's newest entries** (crm-ux-024 to 035) wait on cl-1.crm.design's ledger commits; they are listed as pending in the librarian's now.md, and enter the guide through `sync_ledger.py` once published.

## Level (cl-1.crm.design's U0 to U5)

Placed at U2 on 1 Dec (clean, but 40,268 px on a phone). After v5: every page under 8,000 px at 390 px (the longest 4,628), axe clean, one h1, no sideways scroll, and this record with its question. For U3 by the levels' own words, it needs this record landed and the answer on the first screen, which the start page puts there (role, then the newest evidence). U4 needs two cold walks without a dead end.
