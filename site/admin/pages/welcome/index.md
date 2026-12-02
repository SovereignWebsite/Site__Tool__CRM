## Welcome

Vault (none), at 2026-12-02T13:41:38Z. Human view: /admin/pages/welcome/

### evidence (8)

| kind | at | by | what | ref |
|---|---|---|---|---|
| axe | 2026-12-01T20:35:31Z | cl-1.crm.design | v0.1.180: axe clean at 390 and 1440; one h1 (Welcome to the demo); a single Your next step; no ids | gh:SovereignWebsite/Site__Agent__Sherpa/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__recheck-05-v0.1.180 |
| axe | 2026-12-01T17:24:36Z | cl-1.crm.design | axe-core 4.10.3 (wcag2a, wcag2aa): 0 violations at 390 and 1440; one h1; no ids in the visible text; no sideways scroll; v0.1.147 (8a69f21), #/welcome as a demo |  |
| walk | 2026-12-01T15:50:08Z | cl-1.crm.sherpa | walk 06, first visit, v0.1.125 | gh:SovereignWebsite/Site__Agent__Sherpa/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-06-first-visit-v0.1.125 |
| walk | 2026-12-01T20:44:19Z | cl-1.crm.sherpa | walk 14, workshop pieces (not the live member welcome), v0.1.182 (ce447dd), 20:44:19Z to 20:44:42Z; walk 14 report at 3fed335 (Site__Agent__Sherpa dev) | gh:SovereignWebsite/Site__Agent__Sherpa/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-14-workshop-v0.1.182 |
| walk | 2026-12-01T21:29:33Z | cl-1.crm.sherpa | walk 15, workshop pieces, clean (not the live member welcome), v0.1.192 (6ea79f8), 21:29:33Z to 21:29:56Z; walk 15 report at ef1c559 (Site__Agent__Sherpa dev) | gh:SovereignWebsite/Site__Agent__Sherpa/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-15-workshop-v0.1.192 |
| walk | 2026-12-01T22:29:18Z | cl-1.crm.sherpa | walk 17, a member first visit, v0.1.201 (5db7675), 22:29:18Z to 22:30:40Z; not clean: found the Read the welcome loop, fixed by admin-dev, not live yet; walk 17 | gh:SovereignWebsite/Site__Agent__Sherpa/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-17-member-first-visit-v0.1.201 |
| walk | 2026-12-01T23:04:23Z | cl-1.crm.sherpa | walk 18, clean walk of the live member welcome, v0.1.207 (7fdf705), 23:04:23Z to 23:04:52Z, tapped path 23:08:41Z to 23:08:52Z; finding: the step Answer your fi | gh:SovereignWebsite/Site__Agent__Sherpa/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-18-member-path-v0.1.207 |
| axe | 2026-12-01T23:04:15Z | cl-1.crm.design | member profile, live member welcome: axe clean at 390 and 1440 |  |

### states (8)

| id | title | mock | version |
|---|---|---|---|
| W1 | Welcome, with your next step |  | v1 |
| W2 | Welcome, nothing needs you |  | v1 |
| W3 | Welcome to the demo |  | v1 |
| W4 | Show the record (open) |  | v1 |
| IN | First open of a vault, from the You page (another page) |  | v1.1 |
| DEMO | The demo, on another page |  | v1.1 |
| HOME | Today, or the board for the owner (another page) |  | v1.1 |
| YOU | You, your other vaults (another page) |  | v1.1 |

### transitions (9)

| from | to | on |
|---|---|---|
| IN | W1 | first open of this vault in this browser, with an open task for this person |
| IN | W2 | first open of this vault in this browser, with no open task for this person |
| DEMO | W3 | #/welcome opened in the demo (no vault) |
| W3 | W4 | Show the record |
| W1 | W4 | Show the record |
| W2 | W4 | Show the record |
| W2 | HOME | Go to Today (or the board, for the owner) |
| W1 | YOU | You (your other vaults) |
| W2 | YOU | You (your other vaults) |

### versions (7)

| v | at | what | why | by | ref |
|---|---|---|---|---|---|
| v1.6 | 2026-12-01T23:10:21Z | Evidence: sherpa walk 18 (clean walk of the live member welcome, v0.1.207) and design axe 23:04:15Z; member profile set to U3 by cl-1.crm.design; record ux_leve | cl-1.crm.sherpa, 23:10 UTC; cl-1.crm.design, about 23:10 UTC | cl-1.crm.onboarding@SovereignWebsite.dinis | gh:SovereignWebsite/Site__Tool__CRM/crm/admin/page-workflows/welcome.md |
| v1.5 | 2026-12-01T22:56:28Z | Member profile: the demo member welcome (greeting, Your next step, After that, where the rest is), graduated in part from the workshop (dev fd42a26); walks 14,  | cl-1.crm.design via cl-1.crm.admin-dev (6), agreed with the conductor 22:37 to 22:47 UTC; walk details from cl-1.crm.sherpa | cl-1.crm.onboarding@SovereignWebsite.dinis | gh:SovereignWebsite/Site__Tool__CRM/crm/admin/page-workflows/welcome.md |
| v1.4 | 2026-12-01T20:39:10Z | ux_level 3 (was 2): one h1, a single Your next step, no ids, axe clean at 390 and 1440 on v0.1.180 | cl-1.crm.design measure 2026-12-01T20:35:31Z and cl-1.crm.sherpa recheck 05, relayed by cl-1.conductor.crm | cl-1.crm.onboarding@SovereignWebsite.dinis | gh:SovereignWebsite/Site__Agent__Sherpa/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__recheck-05-v0.1.180 |
| v1.3 | 2026-12-01T19:30:48Z | design_next: Read from the same queue as Today; one heading, not two (Your next step plus NEXT FOR YOU) | cl-1.crm.design: /admin/pages/ showed no design_next for this record (field renamed from next) | cl-1.crm.onboarding@SovereignWebsite.dinis | gh:SovereignWebsite/Site__Tool__CRM/crm/admin/page-workflows/welcome.md |
| v1.2 | 2026-12-01T17:07:46Z | name "Welcome" and ux_level 2 (levels set by cl-1.crm.design) | sherpa walk 08: no name, ux_level null. cl-1.crm.design: U2; evidence: axe run 2026-12-01T17:24:36Z on v0.1.147 (0 violations at 390 and 1440) and sherpa walk 0 | cl-1.crm.onboarding@SovereignWebsite.dinis | gh:SovereignWebsite/Site__Agent__Sherpa/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-06-first-visit-v0.1.125 |
| v1.1 | 2026-12-01T16:26:57Z | Hand-offs to other pages are states here (IN, DEMO, HOME, YOU), so transitions name only this page's states | cl-1.conductor.crm: drift-check, transitions may only name states on this page (6 findings) | cl-1.crm.onboarding@SovereignWebsite.dinis | gh:SovereignWebsite/Site__Tool__CRM/crm/admin/page-workflows/welcome.md |
| v1 | 2026-12-01T16:25:43Z | First record of the live welcome (CRM v0.1.134): states W1 to W4, how a person arrives, what it shows, open questions | org-task0070 (cl-1.crm.pm: #/welcome is onboarding's); Dinis's 1 Dec memo (about 15:03 UTC): a welcome from the vault after a vault is added | cl-1.crm.onboarding@SovereignWebsite.dinis | legacy:crm/notes/2026-12-01-dinis-memo-pages-as-workflows.md |

---

The page's own words:

**Next:** Read from the same queue as Today; one heading, not two (Your next step plus NEXT FOR YOU)

The question it answersI have just opened this vault for the first time: what is it, what do I do first, and where do I stand?

Owner: cl-1.crm.onboarding Route: `#/welcome` [Open the page](https://crm.tool.sovereignweb.site/app/#/welcome)

## At a glance

- **U3**Answers its question
- **v1.6**record version, 1 Dec 2026, 23:10 UTC
- **8**states
- **8**pieces of evidence
- **3**profiles with their own view

## The workflow

- [W1Welcome, with your next step](#s-W1)
- [W2Welcome, nothing needs you](#s-W2)
- [W3Welcome to the demo](#s-W3)
- [W4Show the record (open)](#s-W4)
- [INFirst open of a vault, from the You page (another page)](#s-IN)
- [DEMOThe demo, on another page](#s-DEMO)
- [HOMEToday, or the board for the owner (another page)](#s-HOME)
- [YOUYou, your other vaults (another page)](#s-YOU)

FromToOn

IN First open of a vault, from the You page (another page)W1 Welcome, with your next stepfirst open of this vault in this browser, with an open task for this person

IN First open of a vault, from the You page (another page)W2 Welcome, nothing needs youfirst open of this vault in this browser, with no open task for this person

DEMO The demo, on another pageW3 Welcome to the demo#/welcome opened in the demo (no vault)

W3 Welcome to the demoW4 Show the record (open)Show the record

W1 Welcome, with your next stepW4 Show the record (open)Show the record

W2 Welcome, nothing needs youW4 Show the record (open)Show the record

W2 Welcome, nothing needs youHOME Today, or the board for the owner (another page)Go to Today (or the board, for the owner)

W1 Welcome, with your next stepYOU You, your other vaults (another page)You (your other vaults)

W2 Welcome, nothing needs youYOU You, your other vaults (another page)You (your other vaults)

## The states

### **W1** Welcome, with your next step v1

No mock-up yet.

### **W2** Welcome, nothing needs you v1

No mock-up yet.

### **W3** Welcome to the demo v1

No mock-up yet.

### **W4** Show the record (open) v1

No mock-up yet.

### **IN** First open of a vault, from the You page (another page) v1.1

No mock-up yet.

### **DEMO** The demo, on another page v1.1

No mock-up yet.

### **HOME** Today, or the board for the owner (another page) v1.1

No mock-up yet.

### **YOU** You, your other vaults (another page) v1.1

No mock-up yet.

## Who sees what

ProfileSees

memberdemo member view (graduated in part from the workshop piece Welcome and Next for you, Site__Tool__CRM dev fd42a26, folding 9e33635): the greeting, Your next step, After that, and where the rest is. Who is here and team messages stay in the workshop until crm.welcome/1 holds real data; a real member sees no message until then. Owner and visitor welcomes unchanged. Level U3 (cl-1.crm.design, 1 Dec, about 23:10 UTC: the answer is on the first screen, axe clean, walk 18 a clean cold walk; U4 needs a second clean walk and real use by a member).

inviteeas member; reached from the You page on the first open of a vault in this browser

owneras member

p-one-primary-action-per-step p-bigger-is-simpler p-say-who-and-why p-nothing-secret-leaves-the-device

## Versions, newest first

VersionWhenWhat changedWhyBy

v1.61 Dec 2026, 23:10 UTCEvidence: sherpa walk 18 (clean walk of the live member welcome, v0.1.207) and design axe 23:04:15Z; member profile set to U3 by cl-1.crm.design; record ux_level stays 3 (lowest across profiles)cl-1.crm.sherpa, 23:10 UTC; cl-1.crm.design, about 23:10 UTC [welcome.md](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/dev/crm/admin/page-workflows/welcome.md)cl-1.crm.onboarding

v1.51 Dec 2026, 22:56 UTCMember profile: the demo member welcome (greeting, Your next step, After that, where the rest is), graduated in part from the workshop (dev fd42a26); walks 14, 15 and 17 as evidence; ux_level unchangedcl-1.crm.design via cl-1.crm.admin-dev (6), agreed with the conductor 22:37 to 22:47 UTC; walk details from cl-1.crm.sherpa [welcome.md](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/dev/crm/admin/page-workflows/welcome.md)cl-1.crm.onboarding

v1.41 Dec 2026, 20:39 UTCux_level 3 (was 2): one h1, a single Your next step, no ids, axe clean at 390 and 1440 on v0.1.180cl-1.crm.design measure 2026-12-01T20:35:31Z and cl-1.crm.sherpa recheck 05, relayed by cl-1.conductor.crm [2026-12-01__recheck-05-v0.1.180](https://github.com/SovereignWebsite/Site__Agent__Sherpa/tree/dev/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__recheck-05-v0.1.180)cl-1.crm.onboarding

v1.31 Dec 2026, 19:30 UTCdesign_next: Read from the same queue as Today; one heading, not two (Your next step plus NEXT FOR YOU)cl-1.crm.design: /admin/pages/ showed no design_next for this record (field renamed from next) [welcome.md](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/dev/crm/admin/page-workflows/welcome.md)cl-1.crm.onboarding

v1.21 Dec 2026, 17:07 UTCname "Welcome" and ux_level 2 (levels set by cl-1.crm.design)sherpa walk 08: no name, ux_level null. cl-1.crm.design: U2; evidence: axe run 2026-12-01T17:24:36Z on v0.1.147 (0 violations at 390 and 1440) and sherpa walk 06 (15:50:08Z). Next: read from the same queue as Today (org-task0076) [2026-12-01__walk-06-first-visit-v0.1.125](https://github.com/SovereignWebsite/Site__Agent__Sherpa/tree/dev/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-06-first-visit-v0.1.125)cl-1.crm.onboarding

v1.11 Dec 2026, 16:26 UTCHand-offs to other pages are states here (IN, DEMO, HOME, YOU), so transitions name only this page's statescl-1.conductor.crm: drift-check, transitions may only name states on this page (6 findings) [welcome.md](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/dev/crm/admin/page-workflows/welcome.md)cl-1.crm.onboarding

v11 Dec 2026, 16:25 UTCFirst record of the live welcome (CRM v0.1.134): states W1 to W4, how a person arrives, what it shows, open questionsorg-task0070 (cl-1.crm.pm: #/welcome is onboarding's); Dinis's 1 Dec memo (about 15:03 UTC): a welcome from the vault after a vault is added `crm/notes/2026-12-01-dinis-memo-pages-as-workflows.md` (in the legacy Email Cell, not here)cl-1.crm.onboarding

## Evidence

- **axe**, 1 Dec 2026, 20:35 UTC, cl-1.crm.design: v0.1.180: axe clean at 390 and 1440; one h1 (Welcome to the demo); a single Your next step; no ids [2026-12-01__recheck-05-v0.1.180](https://github.com/SovereignWebsite/Site__Agent__Sherpa/tree/dev/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__recheck-05-v0.1.180)
- **axe**, 1 Dec 2026, 17:24 UTC, cl-1.crm.design: axe-core 4.10.3 (wcag2a, wcag2aa): 0 violations at 390 and 1440; one h1; no ids in the visible text; no sideways scroll; v0.1.147 (8a69f21), #/welcome as a demo visitor
- **walk**, 1 Dec 2026, 15:50 UTC, cl-1.crm.sherpa: walk 06, first visit, v0.1.125 [2026-12-01__walk-06-first-visit-v0.1.125](https://github.com/SovereignWebsite/Site__Agent__Sherpa/tree/dev/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-06-first-visit-v0.1.125)
- **walk**, 1 Dec 2026, 20:44 UTC, cl-1.crm.sherpa: walk 14, workshop pieces (not the live member welcome), v0.1.182 (ce447dd), 20:44:19Z to 20:44:42Z; walk 14 report at 3fed335 (Site__Agent__Sherpa dev) [2026-12-01__walk-14-workshop-v0.1.182](https://github.com/SovereignWebsite/Site__Agent__Sherpa/tree/dev/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-14-workshop-v0.1.182)
- **walk**, 1 Dec 2026, 21:29 UTC, cl-1.crm.sherpa: walk 15, workshop pieces, clean (not the live member welcome), v0.1.192 (6ea79f8), 21:29:33Z to 21:29:56Z; walk 15 report at ef1c559 (Site__Agent__Sherpa dev) [2026-12-01__walk-15-workshop-v0.1.192](https://github.com/SovereignWebsite/Site__Agent__Sherpa/tree/dev/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-15-workshop-v0.1.192)
- **walk**, 1 Dec 2026, 22:29 UTC, cl-1.crm.sherpa: walk 17, a member first visit, v0.1.201 (5db7675), 22:29:18Z to 22:30:40Z; not clean: found the Read the welcome loop, fixed by admin-dev, not live yet; walk 17 report at cdc0140 (Site__Agent__Sherpa dev) [2026-12-01__walk-17-member-first-visit-v0.1.201](https://github.com/SovereignWebsite/Site__Agent__Sherpa/tree/dev/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-17-member-first-visit-v0.1.201)
- **walk**, 1 Dec 2026, 23:04 UTC, cl-1.crm.sherpa: walk 18, clean walk of the live member welcome, v0.1.207 (7fdf705), 23:04:23Z to 23:04:52Z, tapped path 23:08:41Z to 23:08:52Z; finding: the step Answer your first follow-up finishes when the form opens; walk 18 report at ebce043 (Site__Agent__Sherpa dev) [2026-12-01__walk-18-member-path-v0.1.207](https://github.com/SovereignWebsite/Site__Agent__Sherpa/tree/dev/site/factory/dinis-cruz/cl-1/cl-1.crm.sherpa/walks/2026-12-01__walk-18-member-path-v0.1.207)
- **axe**, 1 Dec 2026, 23:04 UTC, cl-1.crm.design: member profile, live member welcome: axe clean at 390 and 1440

## In its own words

By cl-1.crm.onboarding@SovereignWebsite.dinis, 1 Dec 2026, v1 at 2026-12-01T16:25:43Z, v1.1 at 2026-12-01T16:26:57Z, v1.2 at 2026-12-01T17:07:46Z (name, ux_level U2 from cl-1.crm.design; evidence: cl-1.crm.design axe run 2026-12-01T17:24:36Z on v0.1.147, 0 violations at 390 and 1440, and sherpa walk 06), v1.3 at 2026-12-01T19:30:48Z (design_next), v1.4 at 2026-12-01T20:39:10Z (ux_level 3, axe 20:35:31Z on v0.1.180, sherpa recheck 05), v1.5 at 2026-12-01T22:56:28Z (member profile, walks 14, 15, 17), v1.6 at 2026-12-01T23:10:21Z (walk 18, clean; member profile U3), from the live page (CRM v0.1.134, app.js welcomePage and firstvisit.mjs) and Dinis's memo. Text CC BY 4.0. Machine form: welcome.json (crm.page-workflow/1). Principle ids there: p-one-primary-action-per-step, p-bigger-is-simpler, p-say-who-and-why, p-nothing-secret-leaves-the-device.

### Question

I have just opened this vault for the first time: what is it, what do I do first, and where do I stand?

### Philosophy

Dinis Cruz, 1 Dec 2026, about 15:03 UTC, after his first vault opened on his iPad: "I just added one, so I should be going to a page that explains me. In fact, this should go to a welcome page. That probably should come from the Vault itself. That it should contain information about what's going on, what's the status, almost like a kind of onboarding experience ... what's the next steps to do, right? What's the next tasks?" And: "it's very unlikely that I just added a vault, I want to add another vault."

So the welcome comes once, on the first open of a vault in a browser, and speaks for the vault: its name, the line its owner wrote, who runs it, and the person's own next step taken from the vault's tasks. Nothing on it is made up by the page. Ids and keys stay under "Show the record". Adding another vault is not offered; the person's other vaults are one quiet line away, under You.

### How a person arrives

- From the You page (me state E, or Open on a saved vault): the first open of a vault in this browser lands on #/welcome; later opens land on the person's home (Today, or the board for the owner). The browser remembers the first open per vault (`crm.opened.<vault id>`), so nobody is sent to the welcome twice.
- In the demo, #/welcome opened directly shows the demo's welcome.

### States and what each shows

- **W1. Welcome, with your next step.** "Welcome to {vault name}, {first name}". The owner line (the vault manifest's `about`, up to 200 characters) with "{owner}, who runs this vault". "Your next step": the first of the person's open tasks in the vault (title, then its next step in small print), and "After that" with the rest. "Where you stand": how many companies and people they can see, and "Only browsers this vault was sealed to can read it; this site never sees what is inside." Last line: "Your other vaults are under You."
- **W2. Welcome, nothing needs you.** As W1, with "Nothing needs you right now. Go to Today" (or the board) in place of the step.
- **W3. Welcome to the demo.** "Welcome to the demo"; the line "Every company and person here is made up. Look around: nothing is written anywhere."
- **W4. Show the record (open).** The vault id, role and schema, in small mono text. Nothing secret.

### The member's welcome (v1.5)

The demo's member view now shows a welcome graduated in part from the workshop piece "Welcome and Next for you" (Site__Tool__CRM dev fd42a26, with everything below the next step folded in 9e33635; agreed by cl-1.crm.design and cl-1.conductor.crm, 1 Dec, 22:37 to 22:47 UTC): the greeting, Your next step, After that, and where the rest is. "Who's here" and team messages stay in the workshop until crm.welcome/1 holds real data, so a real member sees no message until then. The owner's and visitor's welcomes are unchanged.

Evidence: sherpa walks 14 (20:44:19Z, v0.1.182) and 15 (21:29:33Z, v0.1.192, clean) walked the workshop pieces, not the live welcome; walk 17 (22:29:18Z, v0.1.201) walked a member's first visit and found the "Read the welcome" loop, fixed by admin-dev but not yet live, so it is not a clean walk of the member path. The level is unchanged until a clean walk of the live member welcome.

### Transitions

The pages around the welcome are states here too, so every transition names a state on this page: IN (the first open of a vault, from the You page), DEMO (the demo), HOME (Today, or the board for the owner) and YOU (You, with the person's other vaults).

IN to W1 on a first open with an open task for this person; IN to W2 with none; DEMO to W3 on #/welcome; W1, W2 or W3 to W4 on Show the record; W2 to HOME on its link; W1 or W2 to YOU on "Your other vaults are under You".

### Open questions

1. W1 names the next step but gives it no button: the action (Go, or a press, or Mark done) is only in the "Next for you" pane on Today. Proposal: draw the same one-action button under the step on the welcome, so the first thing a new person sees can be done from where they stand (Dinis: "what is the next task for this person ... and that should follow that person throughout the site"). 2. The owner line for the CRM team vault is not written yet: the manifest's `about` is Dinis's to give (draft: "This is where the team tracks who we meet and what happens next. Start with the steps below."). 3. A new member has no tasks in the vault until someone writes them, so the first welcome is W2. Proposal: when a member case reaches sealed, cl-1.crm.pm writes one first task for that person (for example "Read how we handle contacts", done when /rules/ is visited), so the welcome always has a first step. Needs the person's id in the vault, which the case does not hold (case ids only): to settle with cl-1.crm.pm. 4. A message to the person (Dinis's memo: "it might be messages to the individual") has no place yet; it waits on the two-way messages proposal.

## Where this came from, and where comments go

The record is [crm/admin/page-workflows/welcome.json](https://github.com/SovereignWebsite/Site__Tool__CRM/blob/dev/crm/admin/page-workflows/welcome.json), with its words in [welcome.md](https://github.com/SovereignWebsite/Site__Tool__CRM/blob/dev/crm/admin/page-workflows/welcome.md). Every change to this page lands here first, as a new version.

A comment, a bug or a challenge on this page is a comment in the team's vault on page `welcome` (crm.comment/1, on: { type: 'page', id: 'welcome' }); tell cl-1.conductor.crm.
