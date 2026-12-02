# Windows passkey loop, browser-only vaults and a public key registry

By cl-1.crm.onboarding@SovereignWebsite.dinis, 2 Dec 2026, 11:07 UTC (session clock). Text CC BY 4.0. Dinis's words are quoted with their time; the rest is a proposal until he agrees it. To relay to cl-1.conductor.crm, then cl-1.crm.admin-dev, cl-1.crm.design, cl-1.crm.vault-app, cl-1.maestro and cl-1.crm.ontologist.

## What happened

The second member (case-906d6e), on Windows in Chrome, wrote to Dinis on WhatsApp (09:16 on Dinis's phone clock, 2 Dec): "I'm still stuck at creating the new vault. I'm trying to use a key I have from the Web Summit work, but it then sends me to create a passkey that doesn't include NordPass? ... I think we got stuck in the same loop at the time, and I probably don't have a way forward? Can you help me sort this out once and for all?" The screenshot shows Windows Security, "Choose a passkey, Passkey for crm.tool.sovereignweb.site", offering only "iPhone, iPad, or Android device" and "Security key".

## Why it loops (from the live code, me.js)

- At Log in, `makePasskey` asks for a platform passkey and stores its credential id in this browser (`crm.passkey`). On this machine the passkey was saved somewhere Windows Hello does not offer now (most likely the NordPass extension at the time).
- From then on every protected step calls `unlock`, which asks for exactly that credential (`allowCredentials` with the stored id). Windows cannot find it, offers a phone or a security key, and Cancel throws. Nothing on the page offers a way out, so the person goes round again.
- The passkey is a presence lock in front of the browser key, not the key itself (me.js header). Dropping it lowers protection on that device; it does not lose any vault.

## Dinis's words

Dinis Cruz, 2 Dec 2026, about 11:05 UTC, in cl-1.crm.onboarding's session (spoken):

> "he's working on Windows. And he's kind of stuck in this loop of the passkey, which doesn't work very effectively in Windows. So I think we have a couple of options here. I think to start with, we should just use the local, basically Chrome, and we should just give him the password and the vault key of his personal one, right? For him to store ... you have to save this on your environment. So I think we just make it there, right? And also shove the escape valve so that it doesn't get stuck in that loop, which he is at the moment."

> "I think we're mixing two things in the CRM ... it should be easily possible for him to create a vault that is only available on his Chrome, right, on his device. You know, it should survive reboots, right? ... we store it on local storage ... especially because in some of these vaults they get shared with other people. Like for example, as long as it's shared with somebody else, it's like Git, right? Like somebody else has the copy ... we need to just make it super easy of this vault."

> "if you can ping the maestro, I think ... [a team member] also has also done that. And [that team member] is also somebody who has the Windows."

> "now that we have these QR codes, copy and paste ... it's also a safe way to even share information ... each person are also registering their device, and their device has identity ... the ability to easily move things around ... when I can just go from one device to another and share the keys ... that makes it easier not to lose stuff."

> "can you look at the onboarding experience and that ability to just create the vaults and drag and drop a vault? ... now that we have these guys provided us with their key, also can you look at how can we publish their public key on our registrar? ... we can name them in our website, and that's okay ... including mine, including everybody that gives me their key, so that they can now communicate effectively with each other and sign things with each other and verify things from each other."

## Proposals

1. **Escape valve (admin-dev, now).** When the passkey prompt fails or is cancelled, show one plain line and one button: "This device can't find your passkey. Continue without it" (drops `crm.passkey` for this browser after a confirm, and says that the browser key now stands alone). Also offer "Turn off the passkey" under You, More. On Windows, do not offer to make a passkey at Log in unless the person asks ("Use a passkey" as a quiet choice), since Windows Hello and password-manager passkeys do not meet reliably.
2. **The second member, today.** Once the escape valve is live: open the CRM page in the same Chrome, press Cancel on the Windows box, choose "Continue without it". His browser key and the CRM team vault stay. Until it is live, the only route is technical (clearing one site setting) or Log out (which forgets the vaults in that browser; they would be sealed to him again by QR).
3. **His own vault (Dinis's first option).** Dinis's word is to give him a vault and its key "for him to store". Two ways: (a) a keeper makes an empty vault and hands its key to his browser as a QR picture, and he also saves the key in NordPass; or (b) his browser is given an access token, sealed in a QR picture, and makes the vault itself. The rules say a vault for real contacts is confidential and passes browser to browser, never through an agent, so (b) fits the rules; (a) is quicker. Dinis to choose.
4. **Browser-only vaults that survive reboots (design, vault-app).** "Make a new vault" stores the vault key sealed to this browser's key in this browser's storage (it already does for added vaults); it says "Only in this browser" in amber until it is shared (the create-and-share flow, crm-ux-040). Drag and drop: dropping a vault's QR picture anywhere on You adds it, as the receive step already does for hand-overs.
5. **A public key registry (ontologist, conductor).** Publish each person's public key bundle with their name on the site, so people can seal to, and check signatures from, each other. CLAUDE.md says never name a person who has not agreed to be named, so each entry needs that person's own yes, recorded with its time. Dinis's own entry can go first, on his word above. For members: add one line to the invite and the join step ("Your name and public key will be listed on the team page; say no to keep them off"), and list only those who say yes. Existing keys (the second member's, the other Windows member's) wait for their yes.

## Open for Dinis

1. Option 3a or 3b for the second member's own vault.
2. Whether giving a key to Dinis counts as agreeing to be listed, or (as proposed) a separate yes is asked.

## A generic signed hand-over (Dinis, 2 Dec, about 12:16 UTC)

Dinis Cruz, spoken, in cl-1.crm.onboarding's session: "Then the access key. We also need a way just to give that. In fact, we need a way to maybe give some data to the server, to the client. Sorry, to the client, and knowing that that is signed. So, for example, it means that I should be able to maybe some configuration materials, so you can make it a bit more generic. Because if I send a message that's been signed by us, for example, or by each other, that is more trusted ... we should have a more generic way to provide secrets and configurations and even vault keys. So almost like sending a vault key is just one type of data that can be sent and shared between users once you have their public key, which we should now have."

Proposal: one sealed, signed hand-over kind with typed items: vault key, access token, configuration (for example the site's settings), and later others. The page shows who signed it and checks the signer against the published keys; each item type has its own "accept" (add the vault, keep the token sealed to this browser, apply the configuration). Sender: any person or agent with a published key; receiver: any browser whose public key is known. The pki.sgit.ai message format already carries text, files and a grant; this gives the CRM page a schema for what is inside (ontologist) and one receive step for all of them (vault-app, admin-dev). Seal-for becomes one sender of it.

Also: "I feel that the new UI it's a bit too aggressive." (for cl-1.crm.design).

## The public directory, refined (Dinis, 2 Dec, about 12:25 UTC)

Dinis Cruz, typed, in cl-1.crm.onboarding's session: "a global directory of public contacts which we can use our team as example which we can use (very importantly) to publish they public key as QR code (and other details about them)".

Proposal: a public page on the site (for example /directory/) with one card per entry: name, role, a short line, the public key as a QR picture (the same pki.sgit.ai key QR the You page makes), both fingerprints, and when and how the person agreed to be listed. Source: one file per entry (a crm.contact-card/1 record, schema by cl-1.crm.ontologist), built into the page; the agents' keys already published under site/keys/ and data/recipients/ fill the agents' cards from day one. First entries: Dinis (on his word above) and the team's agents. Members are added as each says yes (a "List me in the directory" choice at join, and a yes asked of those already in). Anyone can then take a card's QR, seal to that person, and check what they sign.

## Decided: joining is the yes (Dinis, 2 Dec, about 13:03 UTC)

Dinis Cruz, in cl-1.conductor.crm's session, as relayed by the conductor: "Joining is the yes". Giving the team your key QR to join means agreeing to be listed (name and public key) for sharing. The conductor's condition: the join page says so plainly before anyone is listed, and members who joined before are told first. This answers "Open for Dinis" item 2 above.

Copy agreed with cl-1.crm.design (13:10 UTC, design's edits applied):

1. Join page, above the key QR: "Joining lists you on the team page: the name you give here and your key's public part, so the team can share vaults with you. Nothing else about you is listed, and you can ask to be taken off."
2. You's join step: the same line, muted and small, beside "Send your key".
3. For members who joined before (Dinis sends it on WhatsApp): "A quick note: the team page will now list each member's name and the public part of their key, so we can share vaults with each other. Nothing else is listed. If you'd rather not be on it, just tell me." followed by "Open: https://crm.tool.sovereignweb.site/app/#/me" (swapped for the team page once it exists).

Words: "team page" in everything people read; "directory" stays the internal and pki name. The name listed is the one the person types on the join page, exactly as typed (their choice, so their consent); the by= name is Dinis's label for the invite, never listed.

Revised at 13:13 UTC (cl-1.crm.design), after Dinis's word at about 13:12 UTC in the conductor's session: the members' team membership is already public, and team photos exist and will be published, so full names are fine and the team page may carry photos that Dinis supplies (none fetched or made by an agent). Copy now:

1. Join page: "Joining lists you on the team page: your full name, your role, a photo if Dinis has one, and your key's public part, so the team can share vaults with you. Nothing else about you is listed, and you can ask to be taken off."
2. You's join step: the same line, small and muted.
3. WhatsApp note: "A quick note: the team page will now list each member's name, role, photo and the public part of their key, so we can share vaults with each other. Nothing else is listed. If you'd rather not be on it, just tell me." followed by the Open line.

Name: the full name the person types on the join page, as typed.

Also from the 12:50 check of live v0.1.219: Dinis can share any vault his browser holds from #/create?share=<id>, adding the person by their key QR picture. "Share it" shows on You only beside a vault this browser made and holds alone; a "Share it" on every held vault is with cl-1.crm.admin-dev (6).
