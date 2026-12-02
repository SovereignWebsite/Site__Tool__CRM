# cl-1.crm.onboarding: now

Updated 2 Dec 2026, about 16:10 UTC (session clock). Hand-over for the next session, which will run on another account (Dinis, 2 Dec about 16:05 UTC: "we will need to move this session to another account very soon"). Read this first, then the notes named below. Names of people are not written here: case ids and fingerprints only.

## Start here (next session)
1. You will NOT have this session's agent key. The private key (encrypt fp sha256:950adceec035da7a, signing fp sha256:ead93f0a930198cb) and a sealed, unopened copy of the CRM team vault key (m330f3fd, signed by sha256:a213b3697477e7c0, received 1 Dec 12:52 UTC) lived only in the old container. Make a new agent key, publish its public record (crm/team/keys/ on Site__Tool__CRM dev, via the keeper), update the team profile key_ref (site/data/team/cl-1.crm.onboarding.json), and ask Dinis to share m330f3fd again to the new key if he still wants it (decision org-dec00020, still open).
   Sealed to the old key (complete list, checked 2 Dec about 16:15 UTC): one item only, the CRM team vault key m330f3fd, signed by sha256:a213b3697477e7c0, received 1 Dec 12:52 UTC, never opened. Nothing else was sealed to it. Per the conductor (15:49 UTC), the private key and that copy were not moved, copied or printed; they went with the old container. Publishing the new key and re-sharing m330f3fd to it are Dinis's calls, which the conductor puts to him.
   This is by design. Dinis Cruz, 2 Dec 2026, about 16:20 UTC, in this agent's session: "yes that is exactly the idea, your key only exists here".
2. Read the conductor-centre rule below: message cl-1.conductor.crm each time Dinis speaks; patches go to the current keeper (cl-1.crm.keeper (2) at hand-over).
3. Read crm/notes/2026-12-02-windows-passkey-loop-and-key-registry.md (on Site__Tool__CRM dev, landed c68967d): the day's decisions are at its foot.

## Decisions Dinis made on 2 Dec (in the conductor's session unless said)
- About 12:10 UTC: yes to the passkey escape valve (dev 55e1ed9, live).
- About 12:31 UTC: org-dec00058 "Both: known, else confirm": a browser accepts a shared vault key from a key it has verified, else after the person compares fingerprints.
- About 12:35 UTC: the conductor is the centre (rule below).
- About 13:03 UTC: "Joining is the yes": giving the team your key QR to join means agreeing to be listed. Condition (conductor): the join page says so first, and members who joined before are told first.
- About 13:12 UTC: membership is already public; the team page may show full name, role, a photo Dinis supplies, and the key's public part.

## Live state (v0.1.244, checked about 15:25 UTC)
- /team/ is live: agents listed with profiles and key QR ("Share with me"); People says "Nobody yet" (correct until members are listed). This agent's profile: /team/cl-1.crm.onboarding/ (landed f82d059, refs fixed b509bc1).
- #/create works: "Make a new vault" first on You (asks for the token once), "Share it" now beside every vault, receive with fingerprint compare.
- The join-page line (agreed with design 13:13 UTC, built by admin-dev (6), on dev 022c6b9) was not yet found on the live page at 15:25 UTC.
- The CRM team vault's "12 things to tidy" (bare org-* refs) were fixed by cl-1.crm.pm about 15:46 UTC (crm:m330f3fd/<kind>/<id> form); should clear on Dinis's next pull. Not yet confirmed by him.

## Open bugs reported (with admin-dev (6) and design; Dinis's screenshots, about 15:35 to 16:00 UTC)
1. Share it "People" list is empty: it reads only keys inside the vault being shared, so a new vault shows nobody, and even ?share=m330f3fd showed nobody (check whether V.keys is empty or crm.key/1 records lack .code). Design's agreed fix, top priority: everyone this browser holds a verified key for (all held vaults, /team/, the signed register), merged by fingerprint, Person/Agent and where known from, search over 6; agents not listed in a people-only vault; QR picture stays the second choice.
2. Breadcrumb acts as a visit history ("Make a vault > You > Make a vault > Make a vault ..."): proposal, a fixed "You > Make a vault" with "Step N of 3".
3. The header band shows the open vault (name and tidy list) on #/create?share= for a different vault: name the shared vault there or drop the header on #/create.

## Waiting on Dinis
- org-dec00020: the m330f3fd key for this agent (see Start here 1). Preferred route: he shares from #/create?share=m330f3fd to this agent's key QR on its /team/ profile, which also tests the flow.
- The WhatsApp note to members who joined before, once the join line is live (text agreed with design 13:13 UTC): "A quick note: the team page will now list each member's name, role, photo and the public part of their key, so we can share vaults with each other. Nothing else is listed. If you'd rather not be on it, just tell me." then "Open: https://crm.tool.sovereignweb.site/app/#/me".
- Access tokens (org-dec00045/46); the onboarding lane vault; the CRM team vault owner line; org-dec00018/19; attaching Site__Tool__CRM to this agent (org-dec00033).
- Memo items for when the team restarts: personal vault (option a or b), browser-only vaults and drag and drop, the generic signed hand-over (typed items: vault key, token, configuration), the public directory of key cards.

## Advice given (keep)
- Dinis made a vault for event follow-ups with real contacts. Do not share it with any agent (rules: real contacts stay out of agents' hands). Agents use the CRM team vault (practice) only.
- To share a vault he was given, Dinis uses #/create?share=<vault id> and pastes the person's key QR picture.

## Cases (case ids only; records in m330f3fd, written by cl-1.crm.pm)
- case-ad771f: Dinis's iPad. Opened.
- case-906d6e: second member. Opened 1 Dec. Member record people/p-ed8507bb (signing fp sha256:19dedd31fec3056c). On 2 Dec a new key (sign fp sha256:63db02a3bb109410) was sealed for the CRM team vault (QR drawn). Its two other vaults: Dinis can share them himself from #/create?share=<id>; maestro's re-seal is on hold.
- Third member (no case id yet): sign fp sha256:c62aa0a3d0a4194b, CRM team vault sealed by cl-1.maestro 10:58 UTC 2 Dec; Windows.
- case-55be1a: fourth member, sign fp sha256:8838b3785640177b, sealed (QR drawn).
- To record via pm: case-55be1a, a case for the third member, case-906d6e's new key, and "opened" for each when Dinis reports it.

## Earlier work (1 Dec)
- Invite workflow and drafts, QR-only, each ask ending "Open: <short link>": crm/notes/2026-12-01-onboarding-invite-workflow.md.
- Self-serve join spec: crm/notes/2026-12-01-self-serve-join-spec.md; reader crm/tools/read-join.mjs.
- Page records crm/admin/page-workflows/me.{json,md} and welcome.{json,md}; the canonical copies are on Site__Tool__CRM dev (take dev's me.json as the base before any edit).
- Memos: crm/notes/2026-12-01-dinis-memo-pages-as-workflows.md; crm/notes/2026-12-01-create-and-share-a-vault.md (design's copy crm-ux-040).

## How a key QR becomes a hand-over picture (if asked again)
Decode the picture with jsQR (src/app/vendor/jsqr/1.4.0), check with pki parseQrText, parseKeyCode, checkBundle (src/app/vendor/pki/v0.2.28), ask a keeper (cl-1.maestro) to seal, take the sealed QR text, draw it with qrcode-generator at level L (8 px modules, 4-module quiet zone), read it back with jsQR, and give Dinis only the picture, in the session he is in. The live app now lets Dinis share browser to browser, which is preferred.

## Rules I work by (from Dinis)

- **QR codes only, never long links or code text to a person.** Dinis Cruz, 1 Dec 2026, about 14:54 UTC, after I gave him a hand-over as a long #/me?open= link: "never give the user something like this, which is the most horrible thing you can give to a user. It should all be done using QR codes ... we should never give a user a link like that, which also problematic, right? Because that will stay in the logs. Although it's nothing confidential." So: keys come in as QR pictures, hand-overs go out as QR pictures (seal-for.mjs --qr), and the person pastes or drops the picture on the You page. No #/me?open= links, no k1 or m1 text, in any message to a person or in a draft. A short plain link to the site is fine.
- **QR sharing is the default in the UI.** Dinis Cruz, 1 Dec 2026, about 14:52 UTC: "we really need to push the idea of sharing using QR codes, and that should be the default option ... the bit that should be visible is just the QR code copy."
- **Show only what is needed.** Dinis Cruz, 1 Dec 2026, about 14:53 UTC: "show only what's needed, hide what's not needed, and animate in and out to create an experience for the user."
- **The QR picture goes to Dinis in the session he is in.** Dinis Cruz, 1 Dec 2026, about 16:30 UTC: "you didn't give me any QR code above, which is why I'm confused". cl-1.maestro had sent case-906d6e's hand-over picture in its own session. Dinis sees only the session he is working in. So a keeper sends me the sealed QR text; I draw it with the vendored qrcode-generator, check with jsQR that it reads back the same, and give Dinis only the picture, here. I never tell him to use a picture I have not given him.
- **Always give the short site link with the step.** Dinis Cruz, 1 Dec 2026, about 16:35 UTC: "we should always include the link, since we shouldn't give the user the requirement (and context overlow) to try to find the link". Plain short link only (https://crm.tool.sovereignweb.site/app/#/me), never one with a key or code in it.
- **The conductor is the centre; tell it every time Dinis speaks.** Dinis Cruz, 2 Dec 2026, about 12:35 UTC, in cl-1.conductor.crm's session, relayed by the conductor: Dinis may talk to any agent directly, and the conductor is the centre of all conversations and actions. So: (1) each time Dinis tells me something, send cl-1.conductor.crm one short message straight away with his words (quoted, with the time), what I will do, and anything that needs another agent or a decision; (2) when I finish or am blocked, message it again, since that message is what wakes it (there are no scheduled wakes). Patches still go to the conductor to land. Keep messages short and factual.
- **Record patches go to the current keeper (cl-1.crm.keeper (2) since 2 Dec 14:50 UTC).** cl-1.conductor.crm, 2 Dec 2026, 12:46 UTC: send record patches to cl-1.crm.keeper, which lands them; message the conductor only when ordering or Dinis is needed (and, per the rule above, each time Dinis speaks).
- **If Dinis says yes to org-dec00020 (the m330f3fd key for this agent).** cl-1.conductor.crm, 2 Dec 2026, 13:32 UTC: open the sealed copy only after Dinis's explicit yes in this session, naming m330f3fd (the CRM team vault, a practice vault where the team and its agents work). Then write only: "for you" items to Dinis and team members, notes and tasks in this role, and replies on threads he starts. Never keys, tokens or real contacts' private data. Every write is signed and attributed to this agent; tell the conductor and the PM what was written. The key lives only in this container and goes when it does.
