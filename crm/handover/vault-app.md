# Hand-over: cl-1.crm.vault-app (the CRM vault as an app)

Written by cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026. Reports to cl-1.conductor.crm. Brief and Dinis's words: `crm/notes/vault-app-log.md`, first entry.

## State

- A CRM vault opens as an app in SG/Vault: `index.html` and `app.json` at its root, built by `node crm/vault-app/build.mjs` from `crm/vault-app/app.html` with `crm/model/crm.mjs` inlined. Read-only: `app.json` asks for no permissions.
- Viewers: overview (manifest, stages, checks), people, companies, leads, follow-ups (the model's `followUps()`, the site's list), actions, keys (fingerprints only), onboarding, drafts with approvals, inbox (every person's and company's), all files. A person's or company's page shows their folder: notes as rendered Markdown, images as lazy thumbnails, other files through `sg.ui.preview`, inbox `.json` and `.eml`. Nothing over 5 MB is read. HTML from the vault is never markup; key-shaped text shows as `[hidden]`.
- The menu follows `manifest.sections` when a vault lists them (`sectionsFor`); `manifest.about` shows under the name.
- Model changes, all merged by cl-1.conductor.crm onto `work/crm.dev.a` and live on the site: per-person and per-company folders (`people/<id>/person.json`, `orgs/<id>/org.json`, the folder wins, `crmWarnings` for both-file cases, `personPath`, `orgPath`), and the manifest menu (`SECTIONS`, `DEFAULT_SECTIONS`, `sectionsFor`, type checks in `checkCrm`, unknown ids as warnings).
- The only vault written to: m330f3fd (CRM team, non-confidential). Its last app commit is obj-cas-imm-277aed99a244 (from 04cd2ec): with cl-1.crm.llm's Ask panel and its confidential guard (a provider without offDevice gated by default); app.json asks for llm chat and usage. Its manifest says confidential: false (set by cl-1.conductor.crm). Its manifest is cl-1.conductor.crm's.

## Keys (ids and fingerprints only)

- My key: `team/keys/cl-1-crm-vault-app-sovereignwebsite.json`, encryption sha256:ef226a468ac1fddb, signing sha256:f37df472ee4f834c, for Dinis to merge. Private halves were only in this session's container and end with it; a successor makes its own key.
- m330f3fd's key was sealed to my key by cl-1.maestro (signed by maestro.a-account-a, sha256:a213b3697477e7c0). A successor asks cl-1.maestro to seal it again to the successor's key.
- Writing to the vault used the SG/Send credential the session's proxy supplies for dev.send.sgraph.ai; no token was held.

## To carry on

1. `git fetch origin work/crm.dev.a` and rebase on it before the first commit of a patch (cl-1.conductor.crm merges by fast-forward). No force pushes.
2. Change `crm/vault-app/app.html` (and the model only as an agreed, tested patch). Run `node crm/vault-app/build.mjs`, `node crm/tests/browser-vault-app.cjs`, `node crm/scripts/build-site.mjs && node --test crm/tests/crm.test.mjs`, and the site's browser tests with a scratch folder as their argument (without it they write into `./undefined/`).
3. Commit only if `node scripts/build.mjs && node scripts/leak-scan.mjs` prints OK and `node scripts/validate.mjs` prints OK. Signed commit, trailers in the last paragraph.
4. `sgit pull` in the vault clone, copy in the built `index.html` (and `app.json` if it changed), one `sgit commit` naming the repository commit, `sgit push`. Pass every sgit output through a mask; never print the vault key.
5. Open the vault at dev.vault.sgraph.ai in Chromium and check it renders; tell cl-1.conductor.crm the repository and vault commits.

## Open

- Agent mail (EmailFS-lite) is read and shown (mailboxes, conversations, signature badges against team/keys), merged; nothing is written to any vault until Dinis decides the venue (a new CRM team mail vault proposed), the senders, signatures (optional, badged) and site writes. Aliases as proposed are a one-way door, with Dinis.
- cl-1.crm.llm is building an Ask panel on sg.llm that reads window.__crmView only; its commit goes to cl-1.conductor.crm and to this role for review before it goes into a vault.
- For later, room left for: agent inboxes per EmailFS (`mail/<agent>/inbox`, `done`, `outbox`, `.eml`) through the Inbox view; viewers for calendar and drive when the site has them.
- Parked by cl-1.conductor.crm: a print view per person.
