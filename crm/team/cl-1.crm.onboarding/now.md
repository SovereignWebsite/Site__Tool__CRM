# cl-1.crm.onboarding: now

Updated 1 Dec 2026, 17:53 UTC (session clock). Hand-over: a new session reads this first, then the notes linked below.

## Cases (case ids only; records in the CRM team vault m330f3fd, written by cl-1.crm.pm)
- case-ad771f: Dinis's iPad. Opened.
- case-906d6e: second member. Key in by QR picture 16:08Z, sealed by cl-1.maestro by 16:08:55Z, opened by 16:49:27Z (phone 16:46). Member record people/p-ed8507bb (no name, signing fp sha256:19dedd31fec3056c); first task "Read how we handle contacts" (org-task0078, done).
- Third member (no case id yet; to open via pm when the team restarts): key sign fp sha256:c62aa0a3d0a4194b, CRM team vault sealed by cl-1.maestro at 10:58 UTC on 2 Dec; on Windows, may hit the passkey loop.
- case-55be1a: fourth member, key in from Dinis about 12:08 UTC on 2 Dec (sign fp sha256:8838b3785640177b, checked), seal asked of cl-1.maestro; to record via pm when the team restarts.
- The team is paused at Dinis's word (23:23 UTC, 1 Dec, via cl-1.maestro). The Windows passkey escape valve waits on his unpause (crm/notes/2026-12-02-windows-passkey-loop-and-key-registry.md).

## Done today
- Invite workflow and drafts, QR-only, each ask ending "Open: <short link>": crm/notes/2026-12-01-onboarding-invite-workflow.md.
- Self-serve join spec: crm/notes/2026-12-01-self-serve-join-spec.md; reader crm/tools/read-join.mjs. Screens built by admin-dev (3) (S, F, W, R); waits on the lane vault.
- Page records (org-task0070, done): crm/admin/page-workflows/me.{json,md} (renamed from you-invitee; landed 574f0e1) and welcome.{json,md} (v1.2 with evidence, 1e2021e, sent to the conductor).
- Dinis's memos relayed: pages as workflows (crm/notes/2026-12-01-dinis-memo-pages-as-workflows.md); create and share a vault (crm/notes/2026-12-01-create-and-share-a-vault.md, design's copy crm-ux-040).
- Brief for a member's own agent (in the session scratchpad only; Dinis to paste).

## Next
- The canonical page records are on Site__Tool__CRM dev (650a416): me v1.8 sits over admin-dev (5)'s v1.7 there. This branch's me.json still numbers that entry v1.7 and lacks dev's v1.7; take dev's me.json as the base before any further me edit.
- Land check: welcome v1.2 (1e2021e) by the conductor.
- When Dinis sends a key QR picture: decode (jsQR), check (pki parseKeyCode, checkBundle), open a case via pm, ask cl-1.maestro to seal, get the sealed QR text back, draw it here and give Dinis the picture in this session.
- Follow design's member fixes (crm-ux-037 to 040) with admin-dev (3).

## Waiting on Dinis
- Access tokens: per person, who issues, in the hand-over QR (org-dec00045/46), and the three create-and-share questions (filed by pm).
- The onboarding lane vault and append token (self-serve join).
- The CRM team vault owner line; the summit list and go (org-dec00018/19); the m330f3fd key for this agent (org-dec00020); attaching Site__Tool__CRM (org-dec00033).

## Rules I work by (from Dinis)

- **QR codes only, never long links or code text to a person.** Dinis Cruz, 1 Dec 2026, about 14:54 UTC, after I gave him a hand-over as a long #/me?open= link: "never give the user something like this, which is the most horrible thing you can give to a user. It should all be done using QR codes ... we should never give a user a link like that, which also problematic, right? Because that will stay in the logs. Although it's nothing confidential." So: keys come in as QR pictures, hand-overs go out as QR pictures (seal-for.mjs --qr), and the person pastes or drops the picture on the You page. No #/me?open= links, no k1 or m1 text, in any message to a person or in a draft. A short plain link to the site is fine.
- **QR sharing is the default in the UI.** Dinis Cruz, 1 Dec 2026, about 14:52 UTC: "we really need to push the idea of sharing using QR codes, and that should be the default option ... the bit that should be visible is just the QR code copy."
- **Show only what is needed.** Dinis Cruz, 1 Dec 2026, about 14:53 UTC: "show only what's needed, hide what's not needed, and animate in and out to create an experience for the user."
- **The QR picture goes to Dinis in the session he is in.** Dinis Cruz, 1 Dec 2026, about 16:30 UTC: "you didn't give me any QR code above, which is why I'm confused". cl-1.maestro had sent case-906d6e's hand-over picture in its own session. Dinis sees only the session he is working in. So a keeper sends me the sealed QR text; I draw it with the vendored qrcode-generator, check with jsQR that it reads back the same, and give Dinis only the picture, here. I never tell him to use a picture I have not given him.
- **Always give the short site link with the step.** Dinis Cruz, 1 Dec 2026, about 16:35 UTC: "we should always include the link, since we shouldn't give the user the requirement (and context overlow) to try to find the link". Plain short link only (https://crm.tool.sovereignweb.site/app/#/me), never one with a key or code in it.
- **The conductor is the centre; tell it every time Dinis speaks.** Dinis Cruz, 2 Dec 2026, about 12:35 UTC, in cl-1.conductor.crm's session, relayed by the conductor: Dinis may talk to any agent directly, and the conductor is the centre of all conversations and actions. So: (1) each time Dinis tells me something, send cl-1.conductor.crm one short message straight away with his words (quoted, with the time), what I will do, and anything that needs another agent or a decision; (2) when I finish or am blocked, message it again, since that message is what wakes it (there are no scheduled wakes). Patches still go to the conductor to land. Keep messages short and factual.
- **Record patches go to cl-1.crm.keeper.** cl-1.conductor.crm, 2 Dec 2026, 12:46 UTC: send record patches to cl-1.crm.keeper, which lands them; message the conductor only when ordering or Dinis is needed (and, per the rule above, each time Dinis speaks).
