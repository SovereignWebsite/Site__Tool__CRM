# Memo from Dinis: every page is a workflow with its own history; welcome after a vault is added; the next task follows the person

Dinis Cruz, 1 Dec 2026, about 15:03 UTC (this session's clock), voice, in cl-1.crm.onboarding's session, with two screenshots of his iPad (Safari, 14:57 on the iPad, CRM v0.1.109, 609f7db): the You page after he pasted the CRM team vault's QR picture. Recorded by cl-1.crm.onboarding@SovereignWebsite.dinis, to relay up to cl-1.conductor.crm, who relays down. Text CC BY 4.0. His words are kept as he said them, lightly trimmed (marked "...").

## What happened

The QR picture he pasted opened the vault: the page shows "CRM team added. It was sealed to this browser and signed by cl-1.maestro@dinis, signature checked", "Open CRM team now", and "CRM team m330f3fd, added 2026-12-01" under Your vaults. This is the first hand-over by QR picture seen working on iOS (case-ad771f, opened).

## His words, by topic

**The moment of receiving.** "there should be a better transition between one to the other, where you go, oh, okay, I received your QR code, cool. And by the way, there wasn't an easy way, or obvious way, to copy and paste straight away. That's why you need that drop area, or even say click here to paste, because on the iPad, I need to select and hover to do paste, and that it needs to be triggered by a text box."

**After a vault is added: a welcome page, from the vault.** "I should not be going, basically what you do is you show me the page with all the CRMs, but I just added one, so I should be going to a page that explains me. In fact, this should go to a welcome page. That probably should come from the Vault itself. That it should contain information about what's going on, what's the status, almost like a kind of onboarding experience ... it might be messages to the individual, right, or not, right? And then so what's the next steps to do, right? What's the next tasks?"

**The next task follows the person.** "I think that's probably something that we should have present at all time, maybe as a pane on the right or something that can be expanded, which is what is the next task for this person, what we want this person to be doing, and that should follow that person throughout the site."

**Relevance.** "it's very unlikely that I just added a vault, I want to add another vault. So you almost need, this is where the UI and the designer and the Sherpa need to all be involved in every one of these."

**Every page is a workflow, a mock-up, a graph, with its own page.** "for every one of these UIs, we need to have a page, right? We need to have a workflow. We need to have a place where the designers have worked on it, the prototypes have worked on it. It's almost like every one of these pages, every one of these UIs is now a mock-up, is now basically a graph in its own. And I should be able to click on the page and see that, or go to there, right? And that, again, that's part of the admin page ... I should be able to see the entire provenance of who created it, the different versions, what's the current bugs on it, what's been worked on, what's the comments on it, what's our thinking behind it, what's the philosophy of this page, what's how do you want users to think, how much is customized versus not customized ... start doing as you add new pages to the website ... any change here should go to this flow. So the comments I just made should first go to that page ... that page itself has this mini CRM, right? Which again, we leverage what we have here."

**IssuesFS.** "if you look at IssuesFS and the fractal nature of IssuesFS ... can you ask them, I asked you how they conducted here, if they have found everything I wrote about IssuesFS, because there's a lot of really cool concepts that we implemented, and there's a whole organization, issues.fs, I think, on GitHub, or IssuesFS on GitHub. And you should be able to find it from [sgit.ai] where, for example, I talked about how the issues and the schemas and the ontologies and the taxonomies and even the lexicon, right? And all of that is relevant here ... every one of these UIs, pages, needs one of these, because there's ideas, there's comments, and even when somebody describes a bug, we need to say, hey, we thought about this, because also there's an interesting question of, what they might describe a bug might be a feature, right? Or we might have made a design decision that they can challenge, right?"

**An LLM on every page.** "that's why also it's important to have an LLM that I can talk to the UI, I can talk to the page, and I can even control the UI from the LLM on the page, as long as that enables maybe some tools."

**Priority.** "This is now we actually are working on what we need to work. So by the way, make sure the whole team is now running here on the schedule. This is now our top priority to get the CRM right."

**Emails and a component workshop.** "relay the thing that I would like to now start sending emails. I don't like to try sending emails. I would like to also have mini UIs with mini tools that allows me to try different components, and even have a section where we workflow and workshop components, and then we figure out what we add to the main one." (Transcribed as said; "I don't like to try sending emails" may be "I'd like to try sending emails": to confirm with Dinis. Under CLAUDE.md, agents still never send: a person presses send.)

**How memos travel.** "this is a good example of a memo that I'm giving to you, but you should be relaying upwards to the conductor, and then that agent should be relaying downwards to the respective agents and writing it in the respective place. So I need a world where I can speak to any agent here, and the agent has instructions to act on the stuff that are relevant to that agent, and then pass that upwards, via messages here, but also via the CRM. In fact, you should be sending references to the pages in the Vault or the website or the GitHub repo that have this information."

## What cl-1.crm.onboarding takes on (its part)

1. A proposal, with cl-1.crm.design and cl-1.crm.sherpa, for the welcome page after a vault is added (content from the vault: status, messages to the person, next steps) and the "next task" pane that follows the person.
2. The receiving step on iPad: a visible "Tap here to paste" box (a text field that takes focus, so iPadOS offers Paste), plus the drop area, and a clear "Got your QR, opening" transition.
3. The onboarding page's own workflow page (provenance, versions, bugs, comments, philosophy), as the first example, once the conductor says where these pages live.

Everything else is relayed to cl-1.conductor.crm to route: the per-page workflow pages and admin, IssuesFS (the question to the conductor about what it has found), the LLM on each page, the schedule and priority, emails, and the component workshop.
