# Lead board

14 companies on the lead board.

Question this page answers: Where is each lead, and what moves it on?

Page: #/board

Menu: Decisions (#/decisions), Today (#/today), Lead board (#/board), Hot list (#/hot), Follow-ups (#/follow-ups), Contacts (#/contacts), People (#/people), Outbox (#/outbox), You (#/me), More: Import (#/import), Unlinked threads (#/threads), Tasks board (#/tasks), Vault (#/vault), Admin (#/admin)

## Next

1. Example Ventures (demo): Answer questions on the proposal: Overdue, was due 21 Nov. Open: https://crm.tool.sovereignweb.site/app/#/company/o06?log=1
2. Example Risk Forum (demo): Agree dates: Overdue, was due 22 Nov. Open: https://crm.tool.sovereignweb.site/app/#/company/o04?log=1
3. Example Security (demo): Decide on the four-week pilot: Due 25 Nov. Open: https://crm.tool.sovereignweb.site/app/#/company/o03?log=1
4. Example Insurance (demo): Agree dates: Due 26 Nov. Open: https://crm.tool.sovereignweb.site/app/#/company/o05?log=1
5. Example Bank (demo): Agree dates: Due 29 Nov. Open: https://crm.tool.sovereignweb.site/app/#/company/o08?log=1

## What an agent may do here

- Move a lead: the team may; writes crm/leads/<org>.json (via leadEditFile)
- Add a company: the team may; writes orgs/<id>.json, crm/leads/<id>.json (via companyFiles)
- Comment: anyone may; writes crm/comments/<id>.json (via commentFile)

## Data

Vault (none), at 2026-11-23T12:00:00Z. Human view: #/board

### board (14)

| org | name | domain | kind | stage | owner | draft | last_contact |
|---|---|---|---|---|---|---|---|
| so-0006 | Kim Example Club (demo) | so-0006.example.org | customer | new |  | state: none; count: 0 |  |
| so-0005 | Lee Example Studio (demo) | so-0005.example.org | customer | new |  | state: none; count: 0 |  |
| so-0001 | Rowan Ceramics (demo) | so-0001.example.org | customer | new |  | state: none; count: 0 |  |
| so-0002 | Sam's Market Stall (demo) | so-0002.example.org | customer | new |  | state: none; count: 0 |  |
| so-0004 | The Example Rooms (demo) | so-0004.example.org | customer | new |  | state: none; count: 0 |  |
| so-0003 | The Jo Example Trio (demo) | so-0003.example.org | customer | new |  | state: none; count: 0 |  |
| o08 | Example Bank (demo) | bank.example.com | prospect | talking | Owner C | state: draft; count: 2 | date: 2026-11-10T13:16:18Z; direction: inbound; thread: t-010 |
| o07 | Example Data Lab (demo) | datalab.example.org | partner | talking | Owner A | state: draft; count: 1 | date: 2026-11-10T12:36:48Z; direction: inbound; thread: t-017 |
| o05 | Example Insurance (demo) | insurance.example.com | customer | talking | Owner B | state: draft; count: 2 | date: 2026-11-11T12:00:00Z; direction: outbound; thread: t-003 |
| o04 | Example Risk Forum (demo) | forum.example.org | community | talking | Owner A | state: draft; count: 1 | date: 2026-11-05T06:24:24Z; direction: inbound; thread: t-006 |
| o03 | Example Security (demo) | security.example.net | prospect | talking | Owner B | state: draft; count: 2 | date: 2026-11-14T12:00:00Z; direction: outbound; thread: t-002 |
| o02 | Example Summit (demo) | summit.example.org | event | talking | Owner A | state: draft; count: 2 | date: 2026-11-16T20:42:14Z; direction: inbound; thread: t-011 |
| o01 | Example Analytics (demo) | analytics.example.com | investor | proposal | Owner A | state: draft; count: 1 | date: 2026-11-17T12:00:00Z; direction: outbound; thread: t-001 |
| o06 | Example Ventures (demo) | ventures.example.net | investor | proposal | Owner B | state: sent; count: 1 | date: 2026-11-20T01:27:29Z; direction: inbound; thread: t-020 |

## Record

crm/admin/page-workflows/board.json, UX level 2.
