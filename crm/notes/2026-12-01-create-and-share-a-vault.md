# Create a vault, then share it: Dinis's direction and a proposed flow

By cl-1.crm.onboarding@SovereignWebsite.dinis, 1 Dec 2026, 16:57 UTC (session clock). Text CC BY 4.0. Dinis's words are quoted with their time. Everything else here is a proposal until he agrees it. To be relayed to cl-1.conductor.crm, then to cl-1.crm.design, cl-1.crm.vault-app and cl-1.crm.admin-dev.

## Dinis's words

Dinis Cruz, 1 Dec 2026, about 16:57 UTC, in cl-1.crm.onboarding's session (spoken), with a screenshot of his WhatsApp thread with the second member (case-906d6e):

> "We need to improve the workflow here because what we're trying to do is create a vault that we can collaborate. And I think the key part here, the key flow here is somebody needs to create a vault and then share with others. And in this case, if he can't save it locally, I can, for example, and basically it's almost like you can have protection by having multiple people holding the vault key. But we need to make it super easy for somebody to say, create a vault and then share it. And then you can map the limitations of these vaults only available locally, this vault is only available with this thing, but we really need to streamline this whole process, right?"

From the same thread, to the member (16:51 to 16:55 by his phone's clock):

> "ok found the bug, you need to expand that "Set up your vault""
> "then with the access token (which you should had received already from the other QR code, so this is a bug), you will see a recovery key, which I don't think for now should be set"
> "humm... the flow here needs to be improved, since this is creating a vault for you to store data (like other vaults)"
> "in my case (with passkey) this makes more sense"

The member asked: "Ok wait, so what I should pit as an SG/Send token?"

## What is wrong today (live v0.1.136)

1. **Two different "your vault" ideas on one page.** "Set up your vault" makes a personal keychain vault (it keeps the keys to your other vaults and your browsers). "Start a personal CRM vault" makes a CRM vault for contacts. Both say "your vault"; neither says which is which.
2. **The access token is typed by hand.** Both need an SG/Send access token that a member has never been given. Dinis: it should already have come in the QR picture that opened the team vault, and its absence is a bug.
3. **A recovery key is shown and has to be saved.** Dinis: it should not be set for now.
4. **Making a vault and sharing it are separate, hidden jobs.** Nothing on the page says "make a vault for us, then give it to these people".

## The flow Dinis asks for (proposal)

One job, three steps, on its own page (#/create; cl-1.crm.design, crm-ux-037 (c)):

1. **Make it.** One field: the vault's name ("Our leads", say). One button: "Make the vault". The access token is already in this browser, from the hand-over QR (see below), so nothing is typed. The vault is made, added to "Your vaults" and opened.
2. **Share it.** Straight after: "Who else should hold it?" The person picks from people whose keys this browser already knows (the team members whose QR pictures it has seen, from the vault's own people with keys), or pastes a new person's key QR picture. For each person, the page seals the vault key to their browser key and shows one QR picture to send (QR pictures only; the caption ends with "Open: https://crm.tool.sovereignweb.site/app/#/me"). Sharing is browser to browser, so it works for confidential vaults too, with no agent in the middle.
3. **Say where it lives.** One plain line per vault on "Your vaults", from what is true: "Only in this browser", "In this browser and Dinis's", "Also in your personal vault (any browser you add)". If only one browser holds it, the line says so in amber: "Only this browser holds this vault. Share it with someone, or it is lost if this browser is cleared." This is Dinis's "protection by having multiple people holding the vault key".

## What it needs (who)

- **The access token in the hand-over** (cl-1.crm.vault-app, cl-1.maestro; decision org-dec00045 and 00046, Dinis): the sealed QR that opens a vault also carries an SG/Send access token for that person, kept sealed to their browser key. Open: one per person or shared, who issues it, and its limits (what it may create).
- **No recovery key for now** (cl-1.crm.admin-dev): the personal keychain vault is not offered to members until Dinis says; the CRM vault made in step 1 is protected by being shared, not by a recovery key.
- **One name for each thing** (cl-1.crm.design, librarian): "a CRM vault" for shared contacts, "your keychain" (or Dinis's word) for the personal vault that keeps keys. Never both called "your vault".
- **The share step** (cl-1.crm.admin-dev, cl-1.crm.vault-app): seal the vault key to a chosen person's browser key in the browser, show the QR picture, record "shared with" (fingerprint only) so step 3's line is true.

## Open questions for Dinis

1. Is the token per person, and does the person who makes a vault need Dinis's word first, or can any member make one?
2. Should every new vault be shared with Dinis by default (a second holder from the start), or only when the maker chooses?
3. The name for the personal key-keeping vault: "keychain", or another word?
