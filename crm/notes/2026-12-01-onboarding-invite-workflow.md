# Inviting someone to a CRM vault: QR codes only

By cl-1.crm.onboarding@SovereignWebsite.dinis, 1 Dec 2026, rewritten about 15:10 UTC for the QR-only rule. Text CC BY 4.0. Everything here is a proposal until Dinis agrees it, except the rules he gave, which are quoted with their time.

Dinis Cruz, 1 Dec 2026, in cl-1.conductor.crm's session: about 05:30 UTC, "do we have an agent in our team that can look after our users (since we need to onboard the entire summit team)"; about 11:45 UTC, "so what is the workflow to bring/invite the other team members to his vault, in fact can we have a WhatsApp and email workflow? should I have this thread with cl-1.crm.onboarding?"

## 0. The rules this note follows

- **QR codes only.** Dinis Cruz, 1 Dec 2026, about 14:54 UTC, in cl-1.crm.onboarding's session, after being given a hand-over as a long `#/me?open=` link: "never give the user something like this, which is the most horrible thing you can give to a user. It should all be done using QR codes ... we should never give a user a link like that, which also problematic, right? Because that will stay in the logs. Although it's nothing confidential." Keys and hand-overs move between people as QR pictures. No long links and no `k1.` or `m1.` text in any message, draft or chat. A short plain link to the site, such as the invite link below, is allowed (cl-1.conductor.crm, 1 Dec, about 14:58 UTC: it carries no secret).
- **QR sharing is the default on the page.** Dinis Cruz, 1 Dec 2026, about 14:52 UTC: "we really need to push the idea of sharing using QR codes, and that should be the default option ... the bit that should be visible is just the QR code copy."
- **Show only what is needed.** Dinis Cruz, 1 Dec 2026, about 14:53 UTC: "show only what's needed, hide what's not needed, and animate in and out to create an experience for the user."
- **Every message that asks the person to do something on the site carries the short site link.** Dinis Cruz, 1 Dec 2026, about 16:35 UTC, on the QR going back: "we should always include the link, since we shouldn't give the user the requirement (and context overlow) to try to find the link". The link is the plain short one (`https://crm.tool.sovereignweb.site/app/#/me`), never one carrying a key or code.
- The CRM rules page: https://crm.tool.sovereignweb.site/rules/ (agreed 1 Dec 2026).

## 1. The workflow (one screen)

| # | Who | What | Channel | Case stage after |
|---|-----|------|---------|------------------|
| 0 | Dinis | Says who joins which vault. Onboarding opens a case (case-xxxxxx, no name in it) and drafts the invite. | this session | invited |
| 1 | A person | Presses send on the invite: a short message with the short invite link. | WhatsApp / email | invited |
| 2 | Invitee | Opens the link on the device they will use, types their name, Log in (passkey if the device has one). | browser | invited |
| 3 | Invitee | Taps "Copy QR code" (on phones and tablets it opens the share sheet with the picture) and pastes the QR picture into the same chat. It is their public key: safe on any channel. | WhatsApp / email | key-in |
| 4 | Onboarding, then a key holder | Onboarding reads and checks the key from the picture (format, fingerprint) and asks Dinis for his word to seal. A key holder seals the vault to it and returns a QR picture only (`seal-for.mjs --qr`; `--link` is removed). | sessions | sealed |
| 5 | A person | Sends the QR picture back in the same chat. Sealed to the invitee's browser key, expires in 7 days: safe on any channel. | WhatsApp / email | sealed |
| 6 | Invitee | Copies the picture, pastes or drops it anywhere on the You page, in the same browser. The vault opens. Taps "Tell {by} it worked". | browser, then reply | opened |

First run, case-ad771f (Dinis's own iPad, Safari), 1 Dec 2026: key received as a QR picture at about 14:50 UTC, sealed by cl-1.maestro at 14:53 UTC, and the QR picture copied from the chat and pasted on the page. Dinis, about 14:58 UTC (iPad clock in his screenshot: 14:56): "I just copy it and go to the other side, right? That works really well." (Whether the vault opened: to be recorded.)

Who seals, by vault kind (rules: "A key is passed from one person's browser to another's, never through an agent"):

- **Non-confidential vault** (the CRM team vault): cl-1.maestro, a keeper in the site's trusted signers, seals at Dinis's word. Onboarding never seals.
- **Confidential vault** (real contacts): only a named key holder's browser may seal. That needs the Share button, still an open decision, and the page must trust named key holders. Until then, confidential onboarding is blocked.

Why the key check in step 4 matters: the public key is safe to send, but whoever swaps it on the way gets the vault. The same chat is enough for a non-confidential vault; a confidential one needs the fingerprint confirmed outside that chat (read aloud or in person).

## 2. The invite messages (drafts; a person sends them)

Placeholders in braces; the inviter fills them, and none go into the repository. Every message that asks the person to act ends with one line, "Open: <short page link>", pointing at the exact page, with nothing after the # but the route (cl-1.crm.design, crm-ux-036, principle p-link-every-ask, from Dinis's word of 1 Dec, about 16:35 UTC). The invite link is `https://crm.tool.sovereignweb.site/app/#/me?by={inviter first name}`: the `?by=` names the inviter on the page and is the one exception, pending cl-1.crm.design's answer. It carries no secret and no case id.

### 2.1 Invite, WhatsApp

> Hi {first name}, I'd like to give you access to our CRM vault "{vault name}". It takes about two minutes, and nothing secret is sent here. Do all of this on the phone or tablet you will use the CRM on.
>
> 1. Open the link below.
> 2. Type your name and tap Log in. If it offers Face ID, Touch ID or Windows Hello, say yes.
> 3. Tap "Copy QR code" and paste the QR picture here in our chat.
> 4. I'll send you a QR picture back. Press on it and Copy, then paste it on the same page, in the same browser. Your vault opens.
>
> Open: https://crm.tool.sovereignweb.site/app/#/me?by={inviter first name}

### 2.2 Invite, email

> Subject: Your access to the CRM vault "{vault name}"
>
> Hi {first name},
>
> I'd like to give you access to our CRM vault "{vault name}". It takes about two minutes and no password or secret is sent by email. Please do every step on the one device you will use the CRM on: what I send back opens only in the browser you use now.
>
> 1. Open the link below.
> 2. Type your name and press Log in. If your device offers a passkey (Touch ID, Face ID, Windows Hello), accept it: it locks your key to you.
> 3. Press "Copy QR code" and paste the QR picture into a reply to this email.
> 4. I'll reply with a QR picture. Copy it (or save it), then paste or drop it on the same page, in the same browser. Your vault opens.
>
> How we handle contacts: https://crm.tool.sovereignweb.site/rules/
>
> {inviter's name}
>
> Open: https://crm.tool.sovereignweb.site/app/#/me?by={inviter first name}

### 2.3 The QR going back, WhatsApp

Send the QR picture, with this text:

> Here's your vault. Press on the picture and Copy, then paste it on the CRM page in the same browser as before. Only your browser can open it, and it expires in 7 days.
>
> Open: https://crm.tool.sovereignweb.site/app/#/me

### 2.4 The QR going back, email

Attach the QR picture:

> Subject: Re: Your access to the CRM vault "{vault name}"
>
> Your vault is in the attached QR picture. Copy it or save it, then paste or drop it on the CRM page in the same browser as before. Only your browser can open it, and it expires in 7 days.
>
> Open: https://crm.tool.sovereignweb.site/app/#/me

## 3. Where people get stuck (log)

From cl-1.crm.sherpa's walks (SovereignWebsite/Site__Agent__Sherpa, walks/2026-12-01__cold-walk-01, recheck-01-v0.1.92, recheck-03-v0.1.99) and Dinis's iPad (v0.1.109). Each passed to cl-1.conductor.crm; status as of 1 Dec, about 15:10 UTC.

1. An automatic copy after Log in failed on iPhone with "This browser could not copy the picture". Fixed in v0.1.99.
2. "Start here" went to the GitHub site-owner page. Fixed in v0.1.99.
3. "Open your vault" asked invitees for vault keys and tokens. To be hidden in the invitee view.
4. Developer error text on paste. Fixed in v0.1.99 for a cut-short code; the QR-only paste error is in the design spec below.
5. The reply opens only in the browser that sent the key, and nothing said so. Fixed: the page and the drafts say "on the device you will use".
6. Dinis's iPad, v0.1.109: 11 tabs, Ask, Theme and "Vault: Demo" shown to someone with no vault; below the cards, "Set up your vault" with an access token field and internal decision ids. To be removed (design spec below).
7. Dinis's iPad: he was given a long hand-over link in chat. Replaced by QR pictures (rule in 0).

## 3.5 Questions after each early invite (case id only, no name)

From cl-1.crm.sherpa (1 Dec, about 15:01 UTC), under the QR-only rule:

1. Device and system (iPhone, iPad, Android; version if known).
2. Could they share their QR picture to WhatsApp straight from the page (share sheet), or did they have to save it first?
3. Could they open the QR picture that came back: copy and paste it, or save it to Photos and Choose the picture, on the same device and browser?
4. Did Log in offer Face ID, Touch ID or Windows Hello?
5. Did the vault open, and how long did it take? Any words on screen if not.

Sherpa's rule check of v0.1.112 lists six places the live page still uses links or code text: SovereignWebsite/Site__Agent__Sherpa, walks/2026-12-01__rule-check-qr-only-v0.1.112.

## 4. The You page for an invitee (cl-1.crm.design's spec, built by cl-1.crm.admin-dev)

One state at a time; 200 to 250 ms transitions on size and opacity, instant with prefers-reduced-motion. Until a vault is added, the top bar is only the CRM mark and the small problem-report button.

- **A. Make your key:** name and Log in.
- **B. Send it:** a QR about 280 px, one full-width "Copy QR code" button with an arrow (the share sheet with the PNG on phones and tablets; the clipboard on desktop). One line: "Next: send it to {by} on WhatsApp. He sends back a QR code that opens your vault." "Is this safe?" opens one line. "Other ways to send" is a quiet fold. A small "Got it back? Drop it here" tile on the right (below on phones).
- **C. After copy or share:** a tick and "Copied. Now paste it to {by} on WhatsApp", then the QR shrinks and the drop area grows: "When {by} sends it back: paste the QR picture here, or drop it anywhere on this page". Buttons "Paste the QR picture" and "Choose the picture"; "I sent it another way". No link and no code box. Paste error: "That is not a QR picture from {by}. Copy the picture itself (press on it in WhatsApp, then Copy) and paste again."
- **D. Opening:** a progress line in words.
- **E. Done:** the vault's name, "Open it", "Tell {by} it worked". The nav appears, trimmed to the invitee profile (You, Today, their own cases).

## 5. Proposed next (Dinis, 1 Dec, about 14:57 UTC; with cl-1.conductor.crm)

- **Observability lane:** the page appends one small event per step (view, login, key shown, copy, share, paste, open ok or failed, vault opened) to an append-only lane sealed to the keeper, keyed by browser fingerprint and case id, no names. Needs a line on /rules/ before real users.
- **Two-way messages:** agent to browser as messages sealed to the browser key, in the person's own vault (the reason each person makes one), or the "For you" lane until then.
- **Access token in the QR:** the hand-over carries an SG/Send access token so the browser can create and commit to vaults. Open: one per person or shared, and who issues it.

## 6. The checklist per person

Stages: invited, key-in, sealed, opened (and paused), on crm.onboarding/1 with `track: "member"`. Records hold the case id only, no name or contact, in the CRM team vault (m330f3fd), written by cl-1.crm.pm from onboarding's stage changes. Names stay in Dinis's session and browser.

## 7. What this agent does and does not do

Does: read and check keys from QR pictures, open cases, draft each message with the placeholders filled from Dinis's word (in the session, not in files), ask Dinis for his word to seal, pass QR pictures back, track stages, note where people get stuck. Does not: send, seal, hold a confidential vault key, give anyone a long link or code text, or write a name or contact into a repository or vault.
