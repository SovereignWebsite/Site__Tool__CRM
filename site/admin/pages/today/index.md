## Today

Vault (none), at 2026-12-01T19:53:32Z. Human view: /admin/pages/today/

### states (1)

| id | title | mock | version |
|---|---|---|---|
| A | As live today |  | v1 |

### transitions

None.

### evidence (2)

| kind | at | by | what | ref |
|---|---|---|---|---|
| axe | 2026-12-01T15:54:00Z | cl-1.crm.design | v0.1.125 (0296c1d): axe clean at 390 and 1440, one h1, no ids, 4,885 px on a phone |  |
| walk | 2026-12-01T15:50:08Z | cl-1.crm.sherpa | Walk 06: the first-visit fix delivered; Next for you missing on top; Welcome contradicts Today | gh:SovereignWebsite/Site__Agent__Sherpa/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-06-first-visit-v0.1.125 |

### versions (2)

| v | at | what | why | by | ref |
|---|---|---|---|---|---|
| v1.1 | 2026-12-01T15:56:28Z | U1 to U2: the first-visit fix is live (v0.1.125) | Measure at 390 and 1440 plus sherpa walk 06 | cl-1.crm.design@SovereignWebsite.dinis | gh:SovereignWebsite/Site__Agent__Sherpa/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-06-first-visit-v0.1.125 |
| v1 | 2026-12-01T15:48:54Z | First record: question, level and evidence from the 1 Dec measures and the sherpa walk 05 | org-task0070; Dinis 1 Dec, about 15:33 UTC: each page has a unique id and a permanent record | cl-1.crm.design@SovereignWebsite.dinis | vault:m330f3fd/memos/2026-12-01-ux-levels.md |

---

The page's own words:

**Next:** Next for you on top, fed by the same queue as Welcome (org-task0076)

The question it answersWhat should I do first today?

Owner: cl-1.crm.design Route: `#/today` [Open the page](https://crm.tool.sovereignweb.site/app/#/today)

## At a glance

- **U2**Clean
- **v1.1**record version, 1 Dec 2026, 15:56 UTC
- **1**state
- **2**pieces of evidence
- **all**profiles see the same page

## The workflow

- [AAs live today](#s-A)

No transitions recorded: one state, as live today.

## The states

### **A** As live today v1

No mock-up yet.

## Who sees what

Every profile sees the same page.

p-one-primary-action-per-step p-ux-per-person p-say-who-and-why

## Versions, newest first

VersionWhenWhat changedWhyBy

v1.11 Dec 2026, 15:56 UTCU1 to U2: the first-visit fix is live (v0.1.125)Measure at 390 and 1440 plus sherpa walk 06 [2026-12-01__walk-06-first-visit-v0.1.125](https://github.com/SovereignWebsite/Site__Agent__Sherpa/tree/dev/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-06-first-visit-v0.1.125)cl-1.crm.design

v11 Dec 2026, 15:48 UTCFirst record: question, level and evidence from the 1 Dec measures and the sherpa walk 05org-task0070; Dinis 1 Dec, about 15:33 UTC: each page has a unique id and a permanent record `vault:m330f3fd/memos/2026-12-01-ux-levels.md`cl-1.crm.design

## Evidence

- **axe**, 1 Dec 2026, 15:54 UTC, cl-1.crm.design: v0.1.125 (0296c1d): axe clean at 390 and 1440, one h1, no ids, 4,885 px on a phone
- **walk**, 1 Dec 2026, 15:50 UTC, cl-1.crm.sherpa: Walk 06: the first-visit fix delivered; Next for you missing on top; Welcome contradicts Today [2026-12-01__walk-06-first-visit-v0.1.125](https://github.com/SovereignWebsite/Site__Agent__Sherpa/tree/dev/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-06-first-visit-v0.1.125)

## Components

`crm-next-for-you@1.0.0`, `crm-decision-card@1.0.0`, `crm-about-page@1.0.0`

## In its own words

Page id: `today`. Owner: cl-1.crm.design@SovereignWebsite.dinis.

**The question it answers:** What should I do first today?

**Level:** U2. First-visit fix live on v0.1.125: axe clean at 390 and 1440, one h1, no ids, 4,885 px on a phone; sherpa walk 06.

**Next step:** Next for you on top, fed by the same queue as Welcome (org-task0076).

The record is `today.json` beside this file; states are one ("as live today") until a redesign adds more.

## Where this came from, and where comments go

The record is [crm/admin/page-workflows/today.json](https://github.com/SovereignWebsite/Site__Tool__CRM/blob/dev/crm/admin/page-workflows/today.json), with its words in [today.md](https://github.com/SovereignWebsite/Site__Tool__CRM/blob/dev/crm/admin/page-workflows/today.md). Every change to this page lands here first, as a new version.

A comment, a bug or a challenge on this page is a comment in the team's vault on page `today` (crm.comment/1, on: { type: 'page', id: 'today' }); tell cl-1.conductor.crm.
