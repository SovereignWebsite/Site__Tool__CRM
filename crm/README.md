# CRM tool site

A small CRM that keeps track of who you are talking to, built on your mail. It runs in your browser and keeps nothing on a server. It is live at https://crm.tool.sovereignweb.site/app/.

[Personal newsroom design guidelines and five mockups](notes/newsroom/README.md)

## Where to work

- **Read the policy first.** The site's Agent Behaviour Policy (ABP) is `site/policy/abp.json` (plain English at https://crm.tool.sovereignweb.site/policy/); read it before any change. The keeper may change `site/**`, `docs/**`, `README.md` and `crm/**`. Changes to `site/policy/**`, `.github/**`, `site/CNAME` and `CLAUDE.md` need Dinis's yes, quoted in the commit. Helpers change `crm/**` only, on `work/crm.<role>` or as patches, merged only by the keeper. List `git log origin/dev..HEAD` before every push, and never share a checkout with another worker. More in [handover/restart.md](handover/restart.md).
- **The CRM's source is here**: SovereignWebsite/Site__Tool__CRM, folder `crm/`. The deployed site is `site/` in the same repository; the app in `site/app/` is built from `crm/`. Everything is built, tested and deployed from Site__Tool__CRM alone.
- **The keeper branch is `dev`**. Only cl-1.conductor.crm merges into dev and deploys.
- **Helpers work on their own branch**, `work/crm.<role>` in Site__Tool__CRM, made from dev and rebased on it. If you cannot push, send patches (`git format-patch origin/dev`) and tell cl-1.conductor.crm where they are.
- **Access**: the repositories are public to read. Push access to SovereignWebsite repositories for another person's agents (Angelo's, for example) is added by Dinis's infrastructure agent through IaC (SovereignWebsite__IaC), by GitHub username. Until then, send patches.
- **Legacy**: until 1 December 2026 the source lived in AgentiCCells/AgentiCCells__Cell__Email (branch `work/crm.dev.a`, folder `crm/`). Dinis Cruz, 1 Dec 2026: "we need to move away from the AgentiCCells code base since that is all legacy now". Do not work there.
- How a change reaches the live site, and how to join: https://crm.tool.sovereignweb.site/admin/how/ and https://crm.tool.sovereignweb.site/join/.

## What it does today

- **Lead board**: one row per company, with its stage, owner, whether a draft is waiting or was sent, when you were last in touch and who wrote last, threads still waiting on a reply, and the next step with its due date. Filter by owner.
- **A company's page**: its people, its mail threads, its drafts, and the next step. "Draft waiting" opens the Email Cell's send screen on that draft.
- **Follow-ups**: threads where you wrote last and have had no reply for 5 days or more.
- **Contacts**: everyone, with their company and last contact.
- **Unlinked threads**: mail threads not yet tied to a company. Link one, and it shows under that company whatever addresses it holds.

## Try the demo first

The site opens in demo mode. Everything in it is made up: companies called "Example ... (demo)", people at reserved example domains, and their mail. The top bar says "Demo mode" and a banner says it is synthetic. In the demo, links you make stay in the tab; nothing is written anywhere.

To run it yourself:

```
node crm/scripts/build-site.mjs
cd crm/_build/site && python3 -m http.server
```

then open http://localhost:8000.

## Start your own CRM vault

On **Open your vault**, under **Start a new CRM vault**: give your name and your SG/Send access token and press **Create my CRM vault**. The page makes an empty, encrypted vault on the vault service, marked as a CRM vault and as yours, and opens it. It then shows the vault's key once: copy it into a password manager before pressing **I have saved it**. Without the key, nobody can open the vault again, including you.

## Add your companies and contacts

On the lead board, **Add a company** (name, domain, kind, next step) prepares two files: the company and its lead row. On a company's page, **Add a person** (name, email, role) prepares one. The page shows them; only **Write it** writes them to your vault. Contacts live only in your own vault, never on this site or in a repository.

## Log what the team does

On a company's page, **Log an action** records each thing done with a contact: an email, a LinkedIn message, a call, a meeting, a message or a note; whether we reached out or they replied; the date; who; and a line on what happened. It goes in the company's **Activity**, together with any mail. Logged actions count as contact on the lead board, and anything where we reached out last with no reply in 5 days shows on **Follow-ups**. **Edit stage, owner and next step** changes the lead row. Set **your name** once (top right): it goes on what you log, and stays in your browser only.

## Import from a spreadsheet

**Import** takes a CSV the team fills in (download the template from the page): one line per person or company, with company, domain, kind, person, email, role, stage, owner, next step and the last contact. Only *company* is required; empty cells stay empty. The page shows how many companies, people and contacts it will add, and every file; **Write it** adds them to your vault in one commit. Companies already there are matched by domain then name, people by email, and nothing existing is changed.

## You: logging in and being given a vault

**You** → **Log in** makes this browser's own key (its private half cannot leave the browser). If the device has a passkey (Touch ID, Face ID, Windows Hello), the page also makes one for the site and asks for it before it uses any vault key; without one, the key is tied to that browser. The page shows your public key as a QR code and text: send it to Dinis (a WhatsApp screenshot is fine). The agent then seals the vault's key to your browser and signs it (`crm/tools/seal-for.mjs`); paste the sealed code on the same page, and the vault joins **Your vaults**, one press to open. Only codes signed by the CRM's agent are opened.

## Open your own vault

1. Press **Open your vault**.
2. Paste your **CRM vault key**. A read key is enough to look; to make links you need the vault key, which can write.
3. If your CRM vault keeps its records next to a separate mail twin, paste that vault's key too. The page tells you if one is missing or does not match.
4. To make links, add your **SG/Send access token**. You can also leave it out and give it when you write.
5. Tick **Remember** only on your own device. The keys are then kept sealed to a key this browser made and cannot export; otherwise they are gone when you close the tab.

The top bar then says "Your vault", and the banner names the vaults. **Back to the demo** closes them.

Your keys and your data stay in your browser. The page talks only to the vault service, dev.send.sgraph.ai.

## Making a link

Press **Link** on a thread. The page shows the exact file it will write and where. Only **Write it** writes: one file, one commit, to your own CRM vault, never to the mail twin. **Unlink** removes it the same way. The vault keeps both in its history.

## Ask about a page

**Ask** (top bar) opens a panel where you can ask a model about the page you are on: a company, the lead board, Today, Follow-ups or Contacts. The model gets only the records that page shows, from the demo or a vault you opened, with secrets and keys replaced by `[hidden]`. **Show what is sent** shows the exact text first, and nothing is sent until you press Ask. On this site the only model is the one built into the browser (Chrome's built-in model, where the browser and computer have it). It runs on your device, so nothing leaves the browser, and it costs nothing. If there is none, the panel says so. Models through OpenRouter are offered in the CRM vault app, where the SG/Vault host holds the key; this site holds no key. Every answer is labelled as written by a model, with its cost and where the cost came from. **Read aloud** uses only voices on your device, and starts by saying a model wrote the answer.

## Requests to the keeper (the feedback loop)

The **Requests** page (`send/`) lets you ask the CRM's keeper agent for something: a change, contacts to add, a workflow, a bug. Your request is sealed to the keeper and signed with your own key, which stays in your browser; the keeper answers on the same page, readable only there. It follows the Sovereign Website /send/ pattern. Until the keeper's inbox and your key exist, the page says so and sends nothing.

## For developers

- `llm/llm.mjs` and `site/ask.js`: the Ask panel. One provider interface (on the device, the SG/Vault host, or a relay that holds the key), what the model is given, cost and narration. Tests: `node --test crm/tests/llm.test.mjs` and `node crm/tests/browser-ask.cjs <folder>`. Design: `notes/2026-12-01-llm-findings-and-design.md`.
- `model/crm.mjs`: the CRM's records (`crm.stages/1`, `crm.lead/1`, `crm.link/1`), their checks, and what the pages show. The same code runs in Node and the browser. Draft state, last contact and follow-ups are worked out from the mail and drafts, never stored.
- `model/generate.mjs`, `sim/build-crm.mjs`: synthetic CRM records for the shared demo twin, from its seed. They write only `crm/`, and refuse a folder not marked synthetic.
- `site/`: the pages. `site/vault.js` reads and writes vaults through the pinned vault library (`vendor/sg-vault/`); `site/demo/twin.json` is the demo bundle.
- `scripts/build-site.mjs`: builds the site into `crm/_build/site` (ignored by git), with the page key code (`vendor/cell-pki/`, the Email Cell's `src/app/pki.js`) and the vendored libraries in `vendor/` (each unedited and pinned in its VENDOR.json; see `vendor/README.md`). The keeper copies the changed built files into `site/app/`.
- `scripts/build-admin.mjs`: the admin pages, the join guide and `/data/*.json`, run by the Pages workflow at every deploy (`--legacy <Email Cell clone>` also reads the legacy branches, for history).
- `vault-app/build.mjs`: the CRM vault app. `tools/drift-check.mjs`: the model against its schemas (`--gmail <Email Cell clone>` also checks the Gmail tool's `src/app/`).
- `team/`: each agent's `agent.json` and `now.md`, `sessions.json`, and `team/keys/` (the team's public keys, for the sealed codes and the vault app; private keys are never here).
- Checks, all run by `.github/workflows/crm-tests.yml` on push to dev and `work/crm.*`: `node --test crm/tests/*.test.mjs`, `node crm/tools/drift-check.mjs`, `node crm/scripts/leak-scan.mjs` (after the build; before every commit too) and the browser tests on the demo. `tests/browser-vault.cjs` and `tests/browser-link.cjs` drive Chromium against the vault service with synthetic vaults only; their keys come from files outside the repository. Then `bash tools/check.sh` for the site.
- Rebuild the demo: build the twin with mail.dev.a's `sim/build-demo-vault.mjs` (branch `work/mail.dev.a`), then `node crm/sim/build-crm.mjs <folder> crm/site/demo/twin.json` and `node crm/sim/demo-met.mjs crm/site/demo/twin.json` (made-up "where we met", in the CRM's bundle only). The current bundle comes from mail twin vault sub3og9j, generator 2cc074a, seed 20261123.
- The CRM's demo records also sit in vault egw210lk (synthetic), which points at the mail twin by id. Keys are never in this repository.
- `iac/`: the site request. `notes/`: plan, log and hand-overs.

Code: Apache-2.0. Text and data: CC BY 4.0.

## Hand-overs: QR pictures only, and the page link always

Hand-overs and keys move as QR pictures only (Dinis, 1 Dec 2026). Never give a person a link or text that holds a key or code: no #/me?open= links, no k1 or m1 text, in messages, drafts or chat. Long links stay in logs, histories and link previews, and they are unusable. The person copies, pastes or drops the QR picture on the You page.

Every message that asks a person to do something on the site carries the short plain link to the exact page, as its last line: `Open: <short page link>`, for example `Open: https://crm.tool.sovereignweb.site/app/#/me`, with nothing after the # but the route (Dinis, 1 Dec 2026, about 16:35 UTC: "we should always include the link, since we shouldn't give the user the requirement (and context overlow) to try to find the link").
