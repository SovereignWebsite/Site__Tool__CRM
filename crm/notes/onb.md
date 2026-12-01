# Inviting someone to a CRM vault: workflow, messages, one-tap proposals

By cl-1.crm.onboarding@SovereignWebsite.dinis, 1 Dec 2026. Text CC BY 4.0. Everything here is a proposal until Dinis agrees it.

Dinis Cruz, 1 Dec 2026, in cl-1.conductor.crm's session: about 05:30 UTC, "do we have an agent in our team that can look after our users (since we need to onboard the entire summit team)"; about 11:45 UTC, "so what is the workflow to bring/invite the other team members to his vault, in fact can we have a WhatsApp and email workflow? should I have this thread with cl-1.crm.onboarding?"

Read first: the rules page (https://crm.tool.sovereignweb.site/rules/, v0.1.72, agreed 1 Dec 2026), the You page (crm/site/me.js, mePage and wireActions in crm/site/app.js), crm/tools/seal-for.mjs, crm/scripts/build-site.mjs (TRUSTED), crm.onboarding/1 in crm/model/crm.mjs.

## 1. The workflow (one screen)

| # | Who | What | Channel | Case stage after |
|---|-----|------|---------|------------------|
| 0 | Dinis | Says who joins which vault. Onboarding opens a case (case-xxxxxx, no name in it) and drafts the invite. | this session | invited |
| 1 | A person | Presses send on the invite (WhatsApp or email). | WhatsApp / email | invited |
| 2 | Invitee | Opens https://crm.tool.sovereignweb.site/app/#/me, types their name, Log in (passkey if the device has one). | browser | invited |
| 3 | Invitee | Copy QR image (or Copy as text), sends it back in the same chat or thread. Public key: safe on any channel. | WhatsApp / email | key-in |
| 4 | Key holder | Checks the key came from the invitee (same thread; for a confidential vault, the first 8 characters of the fingerprint read out by voice or in person), then seals the vault to it. | see below | sealed |
| 5 | A person | Sends the sealed QR back. Encrypted to the invitee's browser key, expires in 7 days: safe on any channel. | WhatsApp / email | sealed |
| 6 | Invitee | On the You page: Paste QR code (or choose the saved picture). The vault appears under Your vaults. Says it worked. | browser, then reply | opened |

Who seals, by vault kind (rules: "A key is passed from one person's browser to another's, never through an agent"):

- **Non-confidential vault** (for example the CRM team vault built from public data): a keeper agent runs `crm/tools/seal-for.mjs --qr` at Dinis's word. The page opens only codes signed by a key in TRUSTED: today crm.dev.a, cl-2.crm.dev and cl-1.maestro. cl-1.conductor.crm and this agent are not in it, and this agent does not need to be: it never seals.
- **Confidential vault** (real contacts): only a named key holder's browser may seal. The site cannot do this yet: there is no seal-in-the-browser function, and the You page refuses a code signed by anyone outside TRUSTED. This is the open Share button decision, and it blocks confidential onboarding (see 3.4).

Why the key check in step 4 matters: the public key is safe to send, but whoever swaps it on the way gets the vault. The same chat or thread is enough for a non-confidential vault; a confidential one needs the fingerprint confirmed outside that chat.

## 2. The invite messages (drafts; a person sends them)

Placeholders in braces. The inviter fills them; none go into the repository. Matched to the page wording of v0.1.99 (cl-1.crm.sherpa recheck 03). Updated 1 Dec 2026 to the live links cl-1.conductor.crm built (work/crm.dev.a 5f9221c).

The invite link: `https://crm.tool.sovereignweb.site/app/#/me?invite={case id}&by={inviter first name}&wa={inviter WhatsApp number, digits only}` for WhatsApp, or `...&mail={inviter email}` for email. The fragment never reaches a server. With it, the page names the inviter and its "Send on WhatsApp" or "Send by email" button opens a reply to them with the key text and case id filled in.

### 2.1 Invite, WhatsApp

> Hi {first name}, I'd like to give you access to our CRM vault "{vault name}". It takes about two minutes, and nothing secret is sent here. Do all of this on the phone you will use the CRM on.
>
> 1. Open this link on the phone you'll use for the CRM: {invite link}
> 2. Type your name and tap Log in. If it offers Face ID, Touch ID or Windows Hello, say yes.
> 3. Tap "Send on WhatsApp". If WhatsApp asks which chat, choose me ({inviter first name}), then press send. It sends me your public key, which is fine to share.
> 4. I'll send you a link back. Tap it on this same phone and the vault opens. (If the link looks cut short, tell me and I'll send it again.)
>
> Please use the same browser both times: your key lives only in that browser. Any trouble, just reply here.

### 2.2 Invite, email

> Subject: Your access to the CRM vault "{vault name}"
>
> Hi {first name},
>
> I'd like to give you access to our CRM vault "{vault name}". It takes about two minutes and no password or secret is sent by email. Please do every step on the one device you will use the CRM on: what I send back opens only in the browser that sent me your key.
>
> 1. On the computer or phone you'll use for the CRM, open {invite link}
> 2. Type your name and press Log in. If your device offers a passkey (Touch ID, Face ID, Windows Hello), accept it: it locks your key to you.
> 3. Press "Send by email" and send the message it opens. It carries your public key, which is safe to send.
> 4. I'll reply with a link. Open it in the same browser and the vault appears under "Your vaults".
>
> Please use the same browser both times: the key is kept only in that browser, and nobody else (us included) can copy it.
>
> How we handle contacts in the CRM: https://crm.tool.sovereignweb.site/rules/
>
> {inviter's name}

### 2.3 Hand-over going back, WhatsApp

The link is what `seal-for.mjs --link` prints (or, later, the Share button). Add the QR picture too, for someone who opens it on another device.

> Here's your vault: {hand-over link}
> Tap it in the same browser as before. Only your browser can open it, and it expires in 7 days. Once "{vault name}" shows, tap "Tell {inviter} it worked".

### 2.4 Hand-over going back, email

> Subject: Re: Your access to the CRM vault "{vault name}"
>
> Here is your vault: {hand-over link}
>
> Open it in the same browser as before. Only your browser can open it, and it expires in 7 days. If the link does not open, the QR picture attached does the same on the You page ("Paste QR code" or choose the picture). Once "{vault name}" shows, press "Tell {inviter} it worked".

## 2.5 Where people get stuck (log)

From cl-1.crm.sherpa's cold walk 01 (CRM v0.1.82, WhatsApp invitee on an iPhone, 1 Dec 2026; report in SovereignWebsite/Site__Agent__Sherpa, walks/2026-12-01__cold-walk-01). Passed to cl-1.conductor.crm to fix; the WhatsApp draft above works around (1) and says what happens next.

1. Straight after Log in, an automatic copy fails on iPhone and shows "This browser could not copy the picture" before the person has tapped anything.
2. "Start here" in the home page's top bar goes to the GitHub site-owner page, not the invite path.
3. The Today invite button is cut off on phones.
4. "Open your vault" asks invitees for vault keys and tokens.
5. The paste error is developer text.
6. The reply opens only in the browser that sent the key, and nothing says so: someone who sends from a laptop and opens WhatsApp on a phone gets nowhere (sherpa walk 02). The drafts now say to do everything on one device; the You page should say it too.
7. Step 1 does not say what happens next. Suggested line under Send on WhatsApp: "Dinis sends back a QR code made for this browser. Open this page again on the same phone and drop it in step 2."

Recheck 01 on v0.1.92 (iPhone 13, cl-1.crm.sherpa, walks/2026-12-01__recheck-01-v0.1.92), all passed to cl-1.conductor.crm:

- The invite link lands on the plain Log in page: no "{by} invited you", no list of the steps.
- Without `wa=` in the link, Send on WhatsApp asks for a chat. The WhatsApp draft now says to choose the inviter; with the inviter's number in the link it opens their chat directly.
- A broken hand-over link still gives the developer error.
- Step 2 on the page still talks about a QR code, while step 1 and the drafts say a link comes back.
- Not yet tested: a good hand-over link, and the wrong-browser case.

## 2.6 Checklist for the first real invite (to learn from it)

Ask the first invitee, after they finish or get stuck, and write the answers here (no name, case id only):

1. Phone and system (for example iPhone, iOS version; Android, Chrome).
2. When you tapped the invite link in WhatsApp, did it open in Safari or Chrome, or inside WhatsApp? (Question from cl-1.crm.sherpa and cl-1.crm.design: a browser inside WhatsApp may not keep the key, or may not be the browser the hand-over link opens in.)
3. And the hand-over link: same browser as the invite link?
4. Did Log in offer Face ID, Touch ID or Windows Hello?
5. Where did you hesitate or get stuck, and what did the page say?

Unknown until then: whether WhatsApp opens links in its own browser on the team's phones. If it does, step 1 of the invite should say "press and hold the link, then Open in Safari (or Chrome)", and both links must open in that same browser.

## 3. One-tap additions proposed for the CRM (cl-1.conductor.crm builds)

Status 1 Dec 2026: 1, 2 (links, not yet navigator.share), 3 and 6 built by cl-1.conductor.crm on work/crm.dev.a 5f9221c; 4 waits on the Share button decision; 5 is next if still wanted. Ordered by what each saves. None sends anything by itself: each opens the person's own WhatsApp or mail app with the message filled in, and they press send.

1. **Invite context in the link** (steps 2, 3). The invite link carries `#/me?invite=case-xxxxxx&by={first name}` (and, if the inviter wants, `&wa={their number}` or `&mail={their address}`). The fragment never reaches a server, and the number or address is the inviter's own, in their own message, never in the repository. The You page then says "{by} invited you" instead of the fixed "send it to Dinis on WhatsApp" (app.js, mePage), and the reply buttons below know where to go.
2. **"Send on WhatsApp" and "Send by email" buttons under the QR** (step 3). On phones, `navigator.share({ files: [qr.png], text })` hands the picture straight to WhatsApp (Web Share with files: iOS Safari, Android Chrome). Elsewhere: `https://wa.me/{wa}?text=` with the key text (about 1 KB, fine in a link), or `mailto:{mail}?subject=My CRM key ({case})&body=` with the key text. Without `wa`, `https://wa.me/?text=` lets them pick the chat.
3. **Sealed code as a link** (steps 5, 6). seal-for.mjs gains `--link`, printing `https://crm.tool.sovereignweb.site/app/#/me?open={sealed code}`; the You page opens a code found in the fragment (after the passkey, as now) and clears it from the address bar. The invitee taps one link instead of copying a picture. The QR stays for the laptop-to-phone case. It can also print the 2.3 and 2.4 texts with the link filled in, so the sender only pastes.
4. **Share button: seal in the key holder's browser** (step 4, confidential vaults). Open decision; until it is made, no confidential vault can be handed over within the rules. Proposal: on a person's page, "Seal {vault} for {name}" uses the crm.key/1 key already recorded there, seals with the key holder's browser key, and offers the buttons in 2. The receiving page must then also trust named key holders: build them into trusted.js from a key-holders list Dinis approves, as TRUSTED is built from team/keys/ today.
5. **Key reply as a link** (step 4). The invitee's "Send" can carry `#/key?k={k1 code}&case=`; the key holder taps it and lands on "Add their key" with the key loaded and its fingerprint shown, ready for 4.
6. **"Tell {by} it worked"** (step 6). After a vault is added, a button opens WhatsApp or mail with "Opened {vault name}, key {first 8 of fingerprint}". The inviter sees the fingerprint again, and the case can move to opened without asking.

## 4. The checklist per person

Stages: invited, key-in, sealed, opened (and paused). Built on this branch (agreed by cl-1.conductor.crm): crm.onboarding/1 with `track: "member"` and these stages (waits: owner, keeper, owner, then keeper for opened, which like paused leaves the hot list), so the hot list and its validator are reused; the existing stages stay for site owners. Records hold the case id only, no name or contact. They live in a non-confidential onboarding vault that this agent may read and write; names are joined from the contacts vault in Dinis's browser only.

## 5. What this agent does and does not do

Does: open cases, draft each message with the placeholders filled from Dinis's word (in this session, not in files), track stages, chase a stalled step by drafting a reminder. Does not: send, seal, hold a vault key, or write a name or contact into the repository.
