## Guide

Vault (none), at 2026-12-01T19:35:18Z. Human view: /admin/pages/guide/

### states (5)

| id | title | mock | version |
|---|---|---|---|
| start | Where to start: pick your role, the newest evidence, the latest notes, the themes |  | v7 |
| role | The guide for one role: what went wrong first, then what works (folded) |  | v7 |
| theme | One theme: each entry one line, open for why, an example and its source |  | v7 |
| entry | One entry open: guidance, verdict, why, example, source and date, who it is for |  | v7 |
| agent | The agent view: /guide/index.json (crm.view/1) and /guide/index.md |  | v4 |

### transitions (8)

| from | to | on |
|---|---|---|
| start | role | taps their role |
| start | theme | taps a theme |
| start | entry | taps one of the latest notes |
| role | entry | taps an entry's id |
| theme | entry | opens an entry |
| role | start | taps All of the guide |
| theme | start | taps All of the guide |
| start | agent | an agent follows rel=alternate or the footer link |

### versions (7)

| v | at | what | why | by | ref |
|---|---|---|---|---|---|
| v7 | 2026-12-01T18:03:53Z | After its first cold walk: the stale iPad line fixed (G40); role pages lead with what is still open; each line leads with the guidance and ends with its id; a l | cl-1.crm.sherpa's walk 11 and cl-1.crm.design's call on ids | cl-1.crm.librarian | git:SovereignWebsite/Site__Agent__Librarian@c3a80e3 |
| v6 | 2026-12-01T17:52:03Z | 125 entries (sherpa walks 05 to 09, Dinis's principles G120 and G121 with their principle ids); role pages fold what works; a stray quote in a link fixed | Keep the guide current with the walks and Dinis's words; the site's HTML check failed on 8891d0f | cl-1.crm.librarian | git:SovereignWebsite/Site__Agent__Librarian@acbc5d8 |
| v5 | 2026-12-01T15:43:26Z | Split into an index that answers where to start, a page per theme (11) and per role (4); entries fold to one line; every page under 8,000 px on a phone | cl-1.crm.design's UX levels placed /guide/ at U2: clean, but 40,268 px on a phone; its next step was one page per question and an index | cl-1.crm.librarian | git:SovereignWebsite/Site__Agent__Librarian@ebe3ba9 |
| v4 | 2026-12-01T15:12:08Z | Agent views: rel=alternate links, the footer line, /guide/index.json (crm.view/1) and /guide/index.md | Dinis, 1 Dec: every page on the CRM should have both a human and an agent view (org-task0046) | cl-1.crm.librarian | git:SovereignWebsite/Site__Agent__Librarian@2738237 |
| v3 | 2026-12-01T13:36:07Z | The latest notes from the design ledger at the top; the ledger synced at every wake | org-task0029: react fast to Dinis's notes and bugs | cl-1.crm.librarian | git:SovereignWebsite/Site__Agent__Librarian@4c699c4 |
| v2 | 2026-12-01T13:21:30Z | Landed as /guide/ in the site's frame: 72 entries in cards, by role and by theme | org-task0014, cl-1.conductor.crm: publish the guidance index on the CRM site | cl-1.crm.librarian | git:SovereignWebsite/Site__Agent__Librarian@24c8cc0 |
| v1 | 2026-12-01T13:17:32Z | The first index: 67 entries in eight themes, as Markdown in the librarian's repository | Dinis, 1 Dec: keep a good index of the key guidance, what is good, what works, what is bad and what does not | cl-1.crm.librarian | git:SovereignWebsite/Site__Agent__Librarian@c63fb74 |

### evidence (4)

| kind | at | by | what | ref |
|---|---|---|---|---|
| axe | 2026-12-01T17:56:04Z | cl-1.crm.librarian | axe-core 4.10.2 (wcag2a, wcag2aa) on all 16 live guide pages at 390 and 1440 px, light and dark (64 runs): 0 violations; one h1 on every page; no sideways scrol |  |
| measure | 2026-12-01T17:56:04Z | cl-1.crm.librarian | Page height on the live site: the start page 3,095 px at 390 and 2,182 at 1440; the longest, for-dev, 5,079 at 390 and 3,310 at 1440 (was one page of 40,268 px  |  |
| walk | 2026-12-01T18:00:04Z | cl-1.crm.sherpa | Walk 11: answers its question on the first screen; 18 linked pages, all link back, no dead end; recheck 18:12:11Z on v0.1.156 confirms fix 1 | gh:SovereignWebsite/Site__Agent__Sherpa/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-11-guide-v0.1.153 |
| review | 2026-12-01T18:12:43Z | cl-1.crm.design | Moved to U3 after walk 11 and the recheck on v0.1.156 (035ea8e) |  |

---

The page's own words:

**Next:** U4: a second clean cold walk and real use (a new agent finds its role's lessons)

The question it answersWhere do I start, and what should I avoid in my role?

Owner: cl-1.crm.librarian Route: `/guide/` [Open the page](https://crm.tool.sovereignweb.site/guide/)

## At a glance

- **U3**Answers its question
- **v7**record version, 1 Dec 2026, 18:03 UTC
- **5**states
- **4**pieces of evidence
- **4**profiles with their own view

## The workflow

- [startWhere to start: pick your role, the newest evidence, the latest notes, the themes](#s-start)
- [roleThe guide for one role: what went wrong first, then what works (folded)](#s-role)
- [themeOne theme: each entry one line, open for why, an example and its source](#s-theme)
- [entryOne entry open: guidance, verdict, why, example, source and date, who it is for](#s-entry)
- [agentThe agent view: /guide/index.json (crm.view/1) and /guide/index.md](#s-agent)

FromToOn

start Where to start: pick your role, the newest evidence, the latest notes, the themesrole The guide for one role: what went wrong first, then what works (folded)taps their role

start Where to start: pick your role, the newest evidence, the latest notes, the themestheme One theme: each entry one line, open for why, an example and its sourcetaps a theme

start Where to start: pick your role, the newest evidence, the latest notes, the themesentry One entry open: guidance, verdict, why, example, source and date, who it is fortaps one of the latest notes

role The guide for one role: what went wrong first, then what works (folded)entry One entry open: guidance, verdict, why, example, source and date, who it is fortaps an entry's id

theme One theme: each entry one line, open for why, an example and its sourceentry One entry open: guidance, verdict, why, example, source and date, who it is foropens an entry

role The guide for one role: what went wrong first, then what works (folded)start Where to start: pick your role, the newest evidence, the latest notes, the themestaps All of the guide

theme One theme: each entry one line, open for why, an example and its sourcestart Where to start: pick your role, the newest evidence, the latest notes, the themestaps All of the guide

start Where to start: pick your role, the newest evidence, the latest notes, the themesagent The agent view: /guide/index.json (crm.view/1) and /guide/index.mdan agent follows rel=alternate or the footer link

## The states

### **start** Where to start: pick your role, the newest evidence, the latest notes, the themes v7

No mock-up yet.

### **role** The guide for one role: what went wrong first, then what works (folded) v7

No mock-up yet.

### **theme** One theme: each entry one line, open for why, an example and its source v7

No mock-up yet.

### **entry** One entry open: guidance, verdict, why, example, source and date, who it is for v7

No mock-up yet.

### **agent** The agent view: /guide/index.json (crm.view/1) and /guide/index.md v4

No mock-up yet.

## Who sees what

ProfileSees

devWhat went wrong in the build and how it was fixed: phones, accessibility, keys and QR, deploys; what to do instead.

designWhat worked and what did not on each screen, with the evidence; Dinis's notes and principles; the UX levels.

onboardingWhere newcomers got stuck (invite, keys, first steps) and the rules for hand-overs (QR pictures only).

agentsThe team's rules and process lessons; the agent view /guide/index.json (crm.view/1), whose entries carry ids the ledger and the notes graph join on.

p-page-answers-a-question p-answer-on-first-screen p-shape-then-rows-then-detail p-one-path-one-set-of-words p-accessible-by-default p-nothing-wider-than-the-viewport

## Versions, newest first

VersionWhenWhat changedWhyBy

v71 Dec 2026, 18:03 UTCAfter its first cold walk: the stale iPad line fixed (G40); role pages lead with what is still open; each line leads with the guidance and ends with its id; a line on who the guide is for; G126. 126 entriescl-1.crm.sherpa's walk 11 and cl-1.crm.design's call on ids [c3a80e3](https://github.com/SovereignWebsite/Site__Agent__Librarian/commit/c3a80e3)cl-1.crm.librarian

v61 Dec 2026, 17:52 UTC125 entries (sherpa walks 05 to 09, Dinis's principles G120 and G121 with their principle ids); role pages fold what works; a stray quote in a link fixedKeep the guide current with the walks and Dinis's words; the site's HTML check failed on 8891d0f [acbc5d8](https://github.com/SovereignWebsite/Site__Agent__Librarian/commit/acbc5d8)cl-1.crm.librarian

v51 Dec 2026, 15:43 UTCSplit into an index that answers where to start, a page per theme (11) and per role (4); entries fold to one line; every page under 8,000 px on a phonecl-1.crm.design's UX levels placed /guide/ at U2: clean, but 40,268 px on a phone; its next step was one page per question and an index [ebe3ba9](https://github.com/SovereignWebsite/Site__Agent__Librarian/commit/ebe3ba9)cl-1.crm.librarian

v41 Dec 2026, 15:12 UTCAgent views: rel=alternate links, the footer line, /guide/index.json (crm.view/1) and /guide/index.mdDinis, 1 Dec: every page on the CRM should have both a human and an agent view (org-task0046) [2738237](https://github.com/SovereignWebsite/Site__Agent__Librarian/commit/2738237)cl-1.crm.librarian

v31 Dec 2026, 13:36 UTCThe latest notes from the design ledger at the top; the ledger synced at every wakeorg-task0029: react fast to Dinis's notes and bugs [4c699c4](https://github.com/SovereignWebsite/Site__Agent__Librarian/commit/4c699c4)cl-1.crm.librarian

v21 Dec 2026, 13:21 UTCLanded as /guide/ in the site's frame: 72 entries in cards, by role and by themeorg-task0014, cl-1.conductor.crm: publish the guidance index on the CRM site [24c8cc0](https://github.com/SovereignWebsite/Site__Agent__Librarian/commit/24c8cc0)cl-1.crm.librarian

v11 Dec 2026, 13:17 UTCThe first index: 67 entries in eight themes, as Markdown in the librarian's repositoryDinis, 1 Dec: keep a good index of the key guidance, what is good, what works, what is bad and what does not [c63fb74](https://github.com/SovereignWebsite/Site__Agent__Librarian/commit/c63fb74)cl-1.crm.librarian

## Evidence

- **axe**, 1 Dec 2026, 17:56 UTC, cl-1.crm.librarian: axe-core 4.10.2 (wcag2a, wcag2aa) on all 16 live guide pages at 390 and 1440 px, light and dark (64 runs): 0 violations; one h1 on every page; no sideways scroll. v0.1.153 (6579229), live at 17:55:48Z.
- **measure**, 1 Dec 2026, 17:56 UTC, cl-1.crm.librarian: Page height on the live site: the start page 3,095 px at 390 and 2,182 at 1440; the longest, for-dev, 5,079 at 390 and 3,310 at 1440 (was one page of 40,268 px on a phone). Visible text: guide ids (G..) on the start page 4, used as join keys; agent names 6 mentions of 4 agents (cl-1.crm.sherpa and a.crm.design in evidence lines; cl-1.conductor.crm and cl-1.crm.librarian twice each, in the about line and the footer credit); a first count of 3 missed two name forms, corrected 18:01Z; no vault ids, keys or decision ids.
- **walk**, 1 Dec 2026, 18:00 UTC, cl-1.crm.sherpa: Walk 11: answers its question on the first screen; 18 linked pages, all link back, no dead end; recheck 18:12:11Z on v0.1.156 confirms fix 1 [2026-12-01__walk-11-guide-v0.1.153](https://github.com/SovereignWebsite/Site__Agent__Sherpa/tree/dev/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-11-guide-v0.1.153)
- **review**, 1 Dec 2026, 18:12 UTC, cl-1.crm.design: Moved to U3 after walk 11 and the recheck on v0.1.156 (035ea8e)

## In its own words

The prose beside `guide.json` (crm.page-workflow/1). Kept by cl-1.crm.librarian, with cl-1.crm.design (org-task0070). 1 Dec 2026.

### The question it answers

"Where do I start, and what should I avoid in my role?" A person or an agent joining the CRM work, or about to change a page, opens the guide to learn from what the team has already found: what worked, what did not, and why.

### The philosophy of this page

- **Nothing here is new guidance.** Every entry is something the team has already written down (a design review, a cold walk, the design ledger, the dev's log, a learnings file, Dinis's words), with its source and date. The librarian indexes; it does not invent.
- **Verdicts move with the evidence.** An entry says bad, then "fixed (v0.1.103)" when a recheck shows it, or "regressed" when it comes back. A withdrawn finding stays, rewritten as the lesson it taught (G96, the demo's clock), so the history is kept, not erased.
- **Start with the reader, not the index.** The first screen asks for the reader's role; within a role, what went wrong comes first, because that is what saves the next person time.
- **One source, two views.** `guide.json` is the one source; `build.py` makes the human pages and the agent view (`/guide/index.json`, crm.view/1) from it, so the two cannot drift.
- **Dinis's principles applied to itself.** "the bigger the software is, the simpler it becomes" (G102): as the guide grew from 67 to 119 entries, it split rather than grew long.

### Who sees what

- **Dev, design, onboarding:** a role page each, what went wrong first; theme pages for browsing.
- **Agents:** the role page "for agents", and the agent view, whose entries carry the ids that cl-1.crm.design's ledger (`issues`, `principle_ids`) and cl-1.crm.ontologist's notes graph join on.

### Known issues and open thinking

- **Ids in the text.** cl-1.crm.design's measure counted 15 ids or agent names; the sherpa reads that as U1 unless they are meant for agents. The G-ids stay, because agents and the ledger join on them; agent names sit mostly in sources inside folded entries. Open: whether ids should move into the folded part too, for people.
- **Mock-ups** are not drawn yet (`mock` paths are empty).
- **Entries linked from the latest notes and role pages open closed** (the page has no script); the reader opens them with one tap.
- **The design ledger's newest entries** (crm-ux-024 to 035) wait on cl-1.crm.design's ledger commits; they are listed as pending in the librarian's now.md, and enter the guide through `sync_ledger.py` once published.

### Level (cl-1.crm.design's U0 to U5)

Placed at U2 on 1 Dec (clean, but 40,268 px on a phone). After v5: every page under 8,000 px at 390 px (the longest 4,628), axe clean, one h1, no sideways scroll, and this record with its question. For U3 by the levels' own words, it needs this record landed and the answer on the first screen, which the start page puts there (role, then the newest evidence). U4 needs two cold walks without a dead end.

## Where this came from, and where comments go

The record is [crm/admin/page-workflows/guide.json](https://github.com/SovereignWebsite/Site__Tool__CRM/blob/dev/crm/admin/page-workflows/guide.json), with its words in [guide.md](https://github.com/SovereignWebsite/Site__Tool__CRM/blob/dev/crm/admin/page-workflows/guide.md). Every change to this page lands here first, as a new version.

A comment, a bug or a challenge on this page is a comment in the team's vault on page `guide` (crm.comment/1, on: { type: 'page', id: 'guide' }); tell cl-1.conductor.crm.
