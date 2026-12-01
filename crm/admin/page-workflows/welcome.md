# The welcome page (#/welcome)

By cl-1.crm.onboarding@SovereignWebsite.dinis, 1 Dec 2026, v1 at 2026-12-01T16:25:43Z, v1.1 at 2026-12-01T16:26:57Z, v1.2 at 2026-12-01T17:07:46Z (name, ux_level U2 from cl-1.crm.design; evidence: cl-1.crm.design axe run 2026-12-01T17:24:36Z on v0.1.147, 0 violations at 390 and 1440, and sherpa walk 06), v1.3 at 2026-12-01T19:30:48Z (design_next), v1.4 at 2026-12-01T20:39:10Z (ux_level 3, axe 20:35:31Z on v0.1.180, sherpa recheck 05), v1.5 at 2026-12-01T22:56:28Z (member profile, walks 14, 15, 17), v1.6 at 2026-12-01T23:10:21Z (walk 18, clean; member profile U3), from the live page (CRM v0.1.134, app.js welcomePage and firstvisit.mjs) and Dinis's memo. Text CC BY 4.0. Machine form: welcome.json (crm.page-workflow/1). Principle ids there: p-one-primary-action-per-step, p-bigger-is-simpler, p-say-who-and-why, p-nothing-secret-leaves-the-device.

## Question

I have just opened this vault for the first time: what is it, what do I do first, and where do I stand?

## Philosophy

Dinis Cruz, 1 Dec 2026, about 15:03 UTC, after his first vault opened on his iPad: "I just added one, so I should be going to a page that explains me. In fact, this should go to a welcome page. That probably should come from the Vault itself. That it should contain information about what's going on, what's the status, almost like a kind of onboarding experience ... what's the next steps to do, right? What's the next tasks?" And: "it's very unlikely that I just added a vault, I want to add another vault."

So the welcome comes once, on the first open of a vault in a browser, and speaks for the vault: its name, the line its owner wrote, who runs it, and the person's own next step taken from the vault's tasks. Nothing on it is made up by the page. Ids and keys stay under "Show the record". Adding another vault is not offered; the person's other vaults are one quiet line away, under You.

## How a person arrives

- From the You page (me state E, or Open on a saved vault): the first open of a vault in this browser lands on #/welcome; later opens land on the person's home (Today, or the board for the owner). The browser remembers the first open per vault (`crm.opened.<vault id>`), so nobody is sent to the welcome twice.
- In the demo, #/welcome opened directly shows the demo's welcome.

## States and what each shows

- **W1. Welcome, with your next step.** "Welcome to {vault name}, {first name}". The owner line (the vault manifest's `about`, up to 200 characters) with "{owner}, who runs this vault". "Your next step": the first of the person's open tasks in the vault (title, then its next step in small print), and "After that" with the rest. "Where you stand": how many companies and people they can see, and "Only browsers this vault was sealed to can read it; this site never sees what is inside." Last line: "Your other vaults are under You."
- **W2. Welcome, nothing needs you.** As W1, with "Nothing needs you right now. Go to Today" (or the board) in place of the step.
- **W3. Welcome to the demo.** "Welcome to the demo"; the line "Every company and person here is made up. Look around: nothing is written anywhere."
- **W4. Show the record (open).** The vault id, role and schema, in small mono text. Nothing secret.

## The member's welcome (v1.5)

The demo's member view now shows a welcome graduated in part from the workshop piece "Welcome and Next for you" (Site__Tool__CRM dev fd42a26, with everything below the next step folded in 9e33635; agreed by cl-1.crm.design and cl-1.conductor.crm, 1 Dec, 22:37 to 22:47 UTC): the greeting, Your next step, After that, and where the rest is. "Who's here" and team messages stay in the workshop until crm.welcome/1 holds real data, so a real member sees no message until then. The owner's and visitor's welcomes are unchanged.

Evidence: sherpa walks 14 (20:44:19Z, v0.1.182) and 15 (21:29:33Z, v0.1.192, clean) walked the workshop pieces, not the live welcome; walk 17 (22:29:18Z, v0.1.201) walked a member's first visit and found the "Read the welcome" loop, fixed by admin-dev but not yet live, so it is not a clean walk of the member path. The level is unchanged until a clean walk of the live member welcome.

## Transitions

The pages around the welcome are states here too, so every transition names a state on this page: IN (the first open of a vault, from the You page), DEMO (the demo), HOME (Today, or the board for the owner) and YOU (You, with the person's other vaults).

IN to W1 on a first open with an open task for this person; IN to W2 with none; DEMO to W3 on #/welcome; W1, W2 or W3 to W4 on Show the record; W2 to HOME on its link; W1 or W2 to YOU on "Your other vaults are under You".

## Open questions

1. W1 names the next step but gives it no button: the action (Go, or a press, or Mark done) is only in the "Next for you" pane on Today. Proposal: draw the same one-action button under the step on the welcome, so the first thing a new person sees can be done from where they stand (Dinis: "what is the next task for this person ... and that should follow that person throughout the site").
2. The owner line for the CRM team vault is not written yet: the manifest's `about` is Dinis's to give (draft: "This is where the team tracks who we meet and what happens next. Start with the steps below.").
3. A new member has no tasks in the vault until someone writes them, so the first welcome is W2. Proposal: when a member case reaches sealed, cl-1.crm.pm writes one first task for that person (for example "Read how we handle contacts", done when /rules/ is visited), so the welcome always has a first step. Needs the person's id in the vault, which the case does not hold (case ids only): to settle with cl-1.crm.pm.
4. A message to the person (Dinis's memo: "it might be messages to the individual") has no place yet; it waits on the two-way messages proposal.
