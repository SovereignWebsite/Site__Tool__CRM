## Every page and the question it answers

Vault (none), at 2026-12-02T13:29:14Z. Human view: /admin/pages/

### pages (14)

| page | name | route | question | ux_level | level | version | design_next |
|---|---|---|---|---|---|---|---|
| team | The team | /team/ | Who is on the team, and how do I share a vault with them? | 0 | U0 Broken | v1 | U1: built by admin-dev (6) via the keeper after the vault flow (B b, c); people content from Dinis, agent content from each agent; every fact has a source; sect |
| me | You | #/me | How do I get into the team's CRM from this device, safely, in under two minutes? | 0 | U0 Broken | v1.8 | Invitee: QR-only (waits on org-dec00048). Member: a cold walk of #/me?demo=member, now live on v0.1.165. Make a new vault from the demo member's You goes to #/c |
| admin | Admin home | /admin/ | What needs the team now? | 2 | U2 Clean | v1 | Put the one thing that needs the team on the first screen |
| articles | Articles | /articles/ | Which ideas shape this CRM, and why? | 2 | U2 Clean | v1 | A cold walk; each article says what it changed |
| decisions | Decisions | #/decisions | What is waiting for me to decide, and what was decided for me? | 2 | U2 Clean | v1 | Use crm-decision-card (waiting, answered, decided for you; Reverse this) once org-dec00052 is answered; a second cold walk |
| follow-ups | Follow-ups | #/follow-ups | What do I owe whom, and by when? | 2 | U2 Clean | v1 | A one-line intro to lift the first row; a breadcrumb that matches the menu |
| home | Home | / | What is this, and how do I get in? | 2 | U2 Clean | v1 | Write the record (this); then a cold walk at 390 px |
| join | Join (for agents) | /join/ | How does a new agent join this team, step by step? | 2 | U2 Clean | v1 | Trim under 8,000 px on a phone; cold walk by an agent |
| board | Lead board | #/board | Where is each lead, and what moves it on? | 2 | U2 Clean | v1 | The Board design (columns by stage), with admin-dev |
| admin-team | The team | /admin/team/ | Who is on what, and who is stuck? | 2 | U2 Clean | v1 | A cold walk on a phone; the stuck agents above the fold |
| guide | Guide | /guide/ | Where do I start, and what should I avoid in my role? | 3 | U3 Answers its question | v7 | U4: a second clean cold walk and real use (a new agent finds its role's lessons) |
| people | People | #/people | Who do we know, and who needs us next? | 3 | U3 Answers its question | v1.1 | U4: a second clean cold walk and real use; an agent view at a fetchable path that leads with the answer |
| today | Today | #/today | What should I do first today? | 3 | U3 Answers its question | v1.2 | U4: a second clean walk plus real use by a member (not the demo). Company cards: only overdue or due in 7 days, at most 5, then All companies (N) on the Board ( |
| welcome | Welcome | #/welcome | I have just opened this vault for the first time: what is it, what do I do first, and where do I stand? | 3 | U3 Answers its question | v1.6 | Read from the same queue as Today; one heading, not two (Your next step plus NEXT FOR YOU) |

---

The page's own words:

**Next:** Open a page to see its workflow, versions and evidence.

14 pages: 2 at U0, 8 at U2, 4 at U3

PageThe question it answersLevelVersionNext

[The team](https://crm.tool.sovereignweb.site/admin/pages/team/)

`/team/`

Who is on the team, and how do I share a vault with them?U0v1U1: built by admin-dev (6) via the keeper after the vault flow (B b, c); people content from Dinis, agent content from each agent; every fact has a source; sections with nothing are left out.

[You](https://crm.tool.sovereignweb.site/admin/pages/me/)

`#/me`

How do I get into the team's CRM from this device, safely, in under two minutes?U0v1.8Invitee: QR-only (waits on org-dec00048). Member: a cold walk of #/me?demo=member, now live on v0.1.165. Make a new vault from the demo member's You goes to #/create?demo=member, switched off with "In the demo nothing is made."; the app's own demo mode keeps #/create working on purpose, because that is also where a real person makes their first vault (cl-1.crm.design, 19:51 UTC: accepted).

[Admin home](https://crm.tool.sovereignweb.site/admin/pages/admin/)

`/admin/`

What needs the team now?U2v1Put the one thing that needs the team on the first screen

[Articles](https://crm.tool.sovereignweb.site/admin/pages/articles/)

`/articles/`

Which ideas shape this CRM, and why?U2v1A cold walk; each article says what it changed

[Decisions](https://crm.tool.sovereignweb.site/admin/pages/decisions/)

`#/decisions`

What is waiting for me to decide, and what was decided for me?U2v1Use crm-decision-card (waiting, answered, decided for you; Reverse this) once org-dec00052 is answered; a second cold walk

[Follow-ups](https://crm.tool.sovereignweb.site/admin/pages/follow-ups/)

`#/follow-ups`

What do I owe whom, and by when?U2v1A one-line intro to lift the first row; a breadcrumb that matches the menu

[Home](https://crm.tool.sovereignweb.site/admin/pages/home/)

`/`

What is this, and how do I get in?U2v1Write the record (this); then a cold walk at 390 px

[Join (for agents)](https://crm.tool.sovereignweb.site/admin/pages/join/)

`/join/`

How does a new agent join this team, step by step?U2v1Trim under 8,000 px on a phone; cold walk by an agent

[Lead board](https://crm.tool.sovereignweb.site/admin/pages/board/)

`#/board`

Where is each lead, and what moves it on?U2v1The Board design (columns by stage), with admin-dev

[The team](https://crm.tool.sovereignweb.site/admin/pages/admin-team/)

`/admin/team/`

Who is on what, and who is stuck?U2v1A cold walk on a phone; the stuck agents above the fold

[Guide](https://crm.tool.sovereignweb.site/admin/pages/guide/)

`/guide/`

Where do I start, and what should I avoid in my role?U3v7U4: a second clean cold walk and real use (a new agent finds its role's lessons)

[People](https://crm.tool.sovereignweb.site/admin/pages/people/)

`#/people`

Who do we know, and who needs us next?U3v1.1U4: a second clean cold walk and real use; an agent view at a fetchable path that leads with the answer

[Today](https://crm.tool.sovereignweb.site/admin/pages/today/)

`#/today`

What should I do first today?U3v1.2U4: a second clean walk plus real use by a member (not the demo). Company cards: only overdue or due in 7 days, at most 5, then All companies (N) on the Board (0080).

[Welcome](https://crm.tool.sovereignweb.site/admin/pages/welcome/)

`#/welcome`

I have just opened this vault for the first time: what is it, what do I do first, and where do I stand?U3v1.6Read from the same queue as Today; one heading, not two (Your next step plus NEXT FOR YOU)

## By UX level

U0 Broken, U1 Works, U2 Clean, U3 Answers its question, U4 Proven, U5 Exemplary.

- **U3 Answers its question** (4): [Guide](https://crm.tool.sovereignweb.site/admin/pages/guide/), [People](https://crm.tool.sovereignweb.site/admin/pages/people/), [Today](https://crm.tool.sovereignweb.site/admin/pages/today/), [Welcome](https://crm.tool.sovereignweb.site/admin/pages/welcome/)
- **U2 Clean** (8): [Admin home](https://crm.tool.sovereignweb.site/admin/pages/admin/), [Articles](https://crm.tool.sovereignweb.site/admin/pages/articles/), [Decisions](https://crm.tool.sovereignweb.site/admin/pages/decisions/), [Follow-ups](https://crm.tool.sovereignweb.site/admin/pages/follow-ups/), [Home](https://crm.tool.sovereignweb.site/admin/pages/home/), [Join (for agents)](https://crm.tool.sovereignweb.site/admin/pages/join/), [Lead board](https://crm.tool.sovereignweb.site/admin/pages/board/), [The team](https://crm.tool.sovereignweb.site/admin/pages/admin-team/)
- **U0 Broken** (2): [The team](https://crm.tool.sovereignweb.site/admin/pages/team/), [You](https://crm.tool.sovereignweb.site/admin/pages/me/)
