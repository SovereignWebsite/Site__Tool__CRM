# The You page, for someone joining (invitee profile)

By cl-1.crm.onboarding@SovereignWebsite.dinis, 1 Dec 2026, 15:10 UTC (git commit d6433f4; v1.1 at 2026-12-01T15:15:04Z; v1.3 at 2026-12-01T15:22:53Z; v1.2 at 2026-12-01T15:21:05Z; v1.4 at 2026-12-01T16:50:40Z; v1.5 at 2026-12-01T17:07:46Z, name and ux_level U0 (invitee U0, member U1), from cl-1.crm.design; v1.6 at 2026-12-01T19:30:48Z, design_next; v1.8 at 2026-12-01T20:39:10Z, member profile evidence, U3 candidate, record stays 0), with cl-1.crm.design (layout) and cl-1.crm.sherpa (walks). Text CC BY 4.0. Machine form: me.json (page id "me", renamed from you-invitee on 1 Dec, ontologist agreed) (crm.page-workflow/1). Principle ids there: p-one-primary-action-per-step and p-bigger-is-simpler (one step at a time, show only what is needed), p-qr-pictures-only, p-nothing-secret-leaves-the-device, p-say-who-and-why, p-errors-say-what-to-do.

## Question

How do I get into the team's CRM from this device, safely, in under two minutes?

## Philosophy

The page does one thing at a time and shows only what the next step needs (Dinis, 1 Dec, about 14:53 UTC: "show only what's needed, hide what's not needed, and animate in and out to create an experience for the user"). Everything that moves between people is a QR picture, never a long link or code text (Dinis, about 14:54 UTC). Nothing secret ever leaves the device: the person shares only their public key, and what comes back opens only in this browser. The person always knows what happens next and who is on the other side, by name (Dinis), not by agent. When something goes wrong, the page says so in plain words and says what to do.

## Thinking

- Keys stay in the browser where they were made, so the page insists on "the device you will use" from the first screen; the most likely failure (sending from a laptop, opening on a phone) is named before it can happen.
- On phones and tablets the share sheet carries the picture straight into WhatsApp; the page cannot copy without a tap, so there is one big button and no automatic copy (cold walk 01: the automatic copy failed on iPhone).
- On iPad, Paste needs a text field to focus (Dinis, about 15:03 UTC: "I need to select and hover to do paste, and that it needs to be triggered by a text box"), so step C leads with a visible "Tap here, then Paste" field that is also the drop area.
- First run (case-ad771f, Dinis's iPad, Safari): pasting the QR picture opened the vault at 14:57 (iPad clock). Paste-first stands.
- After the vault opens, the person goes to a welcome page that comes from the vault, never to a list of vaults or "Add another vault" (Dinis, about 15:03 UTC).
- The page is the invitee profile of the per-person UX file (crm.ux/1); nav, Ask, theme, vault ids and decision ids are hidden until a vault is open.

## States and what each shows

- **A. Make your key.** "Dinis invited you to the CRM team. Three steps, all on this phone." Field: Your name. Button: Log in. Small: "If it offers Face ID, Touch ID or Windows Hello, say yes."
- **B. Share your QR.** The QR picture (about 280 px). Button, full width, with an arrow: "Share my QR code" on phones and tablets (share sheet with the picture), "Copy the QR picture" on desktop (clipboard). Line: "Next: send it to Dinis on WhatsApp. He sends back a QR code that opens your vault." Link: "Is this safe?" opens "Yes: the code is your public key; only a reply sealed for this browser can open anything." Fold: "Other ways to send" (Save the picture). Tile: "Got it back? Drop it here."
- **C. Paste Dinis's QR.** After the tap: a tick and "Copied. Now paste it to Dinis on WhatsApp" (about 1.2 s); then the QR shrinks and the paste area grows. Field: "Tap here, then Paste Dinis's QR picture" (shows only a thumbnail, never text). Small: "Press and hold if Paste does not appear." Buttons: "Choose the picture"; "I sent it another way". Desktop: "or drop it anywhere on this page". Error: "That is not a QR picture from Dinis. Copy the picture itself (press on it in WhatsApp, then Copy) and paste again."
- **D. Checking.** "Got Dinis's QR code. Checking it ..." with three lines ticking: "Made for this browser", "Signed at Dinis's request", "Opening CRM team". Errors in plain words: "This was made for another browser. Open this page where you made your QR code, or send Dinis your QR again from here." / "This code has expired. Ask Dinis for a new one." / "This picture is cut short. Ask Dinis to send it again."
- **E. Welcome.** Goes to #/welcome (crm.welcome/1 from the vault): "Welcome to CRM team, {first name}", the owner line, one next step with its button, "After that", "From the team", "Where you stand", two safety lines, "What is a vault?".


### The self-serve join route (invite QR with to=onboarding; org-task0063)

- **S. Send my key.** Big button "Send my key" (56 px on phones), line: "It goes to Dinis's onboarding assistant, sealed so only it can read it." On success a tick and "Sent". Error: "Your key did not send. Check your connection and press Send my key again."
- **F. Show Dinis it is you.** A mini QR of this browser's fingerprint (160 px phones, 140 desktop), button "Share this with Dinis" (share sheet with the picture; desktop: Copy the picture, Save the picture). Small and quiet: "If Dinis asks, read this out:" and the fingerprint in four groups of four. Nothing to type.
- **W. Waiting.** "Waiting for Dinis to confirm it's you", a slow pulsing dot (static with reduced motion), "Last checked {time}", "You can close this page. When you come back, your vault will be ready to open." Checks for/<fp>/ on each visit and every 30 s. After 24 hours: "Still waiting. Send Dinis the picture again, or ask him to check his WhatsApp."
- **R. Your vault is ready.** "{by} confirmed it's you." One button "Open {vault name}", with a passkey hint; tab title "Ready: {vault name}". Opening needs a press, because Safari asks for the passkey only on a press. If the passkey is cancelled, a plain message and the button stays.

### Once a vault is open (member profile; v1.4)

From the first real member (case-906d6e, 1 Dec 2026, about 16:46 to 16:49 by the phone's clock, through Dinis): with two vaults open, You showed nine choices, and the member asked "Is that how I create the vault? ... there are many options on that page and I want to make sure". "Start a personal CRM vault" led to #/open#create, which fell through to the CRM team's Lead board ("is that the new vault?"). Dinis to the member: "That page is too confusing." cl-1.crm.design's answer (crm-ux-037, 038, 039):

- **M. You, with a vault open.** In order: the h1 "You"; Next for you (the one item, from the shared queue); "Your vaults", one row per vault with its name and Open, the open one marked "Open now"; a "More" fold, closed; "Log out" as a quiet link at the foot. "Start a personal CRM vault" is hidden for anyone without an access token, with no "coming soon" line (it returns when org-dec00045/46 are decided; then it is its own route, #/create, with the token arriving sealed in the hand-over, never typed).
- **MM. More, opened.** How it looks, Keep your vaults on a new browser, Add another vault (from someone else), Open with a vault key, Requests.

A member's first open of a vault, by any route, lands on #/welcome until its first step is done (welcome record).

## Transitions

A to B on Log in; B to C on Share my QR code or Copy the QR picture (or "I sent it another way"); C to D on a picture pasted, chosen or dropped; D to E on the vault opened; D to C on an error (with its words); any state to A on Log out (under You, only once a vault is open). Self-serve join: A to S on Log in when the invite has to=onboarding; S to F on sent; F to W on Share; W to R on the hand-over arriving; R to D on Open pressed and passkey given; R stays on R if the passkey is cancelled. Member: E to M on a later visit with a vault open; M to MM on More and back; M to A on Log out.

## Open questions

1. Dinis's owner line for the welcome page (draft: "This is where the team tracks who we meet and what happens next. Start with the steps below.").
2. Whether the short invite link is still offered, or only the invite QR (self-serve join, org-task0063).
3. Whether WhatsApp on Android keeps the picture's quality well enough for the paste (to test with the first Android invitee).
4. Whether a person with no passkey on the device needs a warning that clearing the browser loses the key (and how they get back in).
