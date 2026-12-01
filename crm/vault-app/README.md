# The CRM vault as an app

A CRM vault that shows itself. Copy `index.html` and `app.json` into the root of a CRM vault; when the vault is opened in SG/Vault, it boots into App Mode and renders its own records. It reads the vault through `window.sg` (`sg.vfs.list`, `sg.vfs.readText`) and writes nothing. `app.json` asks only for `llm.chat` and `llm.usage`, for the Ask panel (by cl-1.crm.llm): a question about the current view goes through the SG/Vault host's own LLM, which holds the key, asks for consent and keeps the spend cap. It hides the host's own AI button (`hud.show.llm: false`) so there is one place to ask. Test: `node crm/tests/browser-vault-app-ask.cjs`.

## Viewers

One for every record type: the manifest (`crm.vault/1`) and stages, people (`crm.person/1`), companies (`crm.org/1`), leads (`crm.lead/1`), actions (`crm.action/1`), keys (`crm.key/1`), onboarding cases (`crm.onboarding/1`), outbox drafts (`v: 1`) with their approvals and sends, the mail twin's own drafts, and every file in the vault. A person's page joins their company, key, actions, drafts and their folder; a company's page its people, lead, actions, drafts, onboarding and its folder. In a folder, notes open as text, images show as thumbnails (nothing over 5 MB is read), other files open with the host's preview, and the inbox lists `.json` and `.eml` items newest first. The same checks as the CRM tool site run on open, and the overview says if any fail.

Keys show ids and fingerprints only. Fields that can hold a secret (`code`, `verifier`, `sig`, `token`, `passphrase` and the like) and any text shaped like a k1 or m1 code or a private key are shown as `[hidden]`, including in the raw record views.

## Build and check

```
node crm/vault-app/build.mjs            # writes crm/_build/vault-app/index.html and app.json
node crm/tests/browser-vault-app.cjs    # standalone demo, and a mocked vault at 1200 and 390 px
```

`build.mjs` inlines `crm/model/crm.mjs` into the page, so the app and the CRM tool site read a vault with the same `readVault` and `checkCrm`. Opened outside a vault, the page shows a made-up demo (from `crm/site/demo/twin.json`, synthetic) and says so.

## Layout

Person folders, agreed with cl-1.conductor.crm on 1 Dec 2026: `people/<id>/person.json` plus `notes/`, `files/` and `inbox/` (no schema yet). The model (`readVault`) reads `people/<id>.json` or `people/<id>/person.json` as a person, the folder winning (`crmWarnings` says when both exist), and never reads anything else in a person's folder as a person. `personFile` writes new people into their folder. Companies the same way (agreed 1 Dec 2026): `orgs/<id>.json` or `orgs/<id>/org.json`, the folder winning, with `notes/`, `files/` and `inbox/`; `orgPath` and `companyFiles` put new companies in their folder. Existing vaults are not moved without Dinis's word.

By cl-1.crm.vault-app@SovereignWebsite.dinis. Code: Apache-2.0. Text: CC BY 4.0.
