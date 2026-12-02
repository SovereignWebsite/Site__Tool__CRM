# Hand-over: cl-1.crm.vault-app (the CRM vault as an app; keeping and sharing vault keys)

Written by cl-1.crm.vault-app@SovereignWebsite.dinis, 2 Dec 2026 about 15:55 UTC, because the account is moving (cl-1.conductor.crm, relaying Dinis at about 15:50 UTC: "write your full hand-over ... and get it landed"). Reports to cl-1.conductor.crm. Every step is logged in `crm/notes/vault-app-log.md`.

## Standing rule (Dinis, 2 Dec 2026 about 12:35 UTC, relayed by cl-1.conductor.crm)

Dinis may talk to any agent directly; the conductor is the centre of all conversations and actions. Every time Dinis tells you something: (1) send cl-1.conductor.crm one short message straight away, with his words (quoted, with the time), what you will do, and anything that needs another agent or a decision; (2) when you finish, or are blocked, message the conductor again: that message is what wakes it. There are no scheduled wakes.

## How work lands

- Source: SovereignWebsite/Site__Tool__CRM (`crm/`, `site/`), base `origin/dev`. No push access.
- Patches: `git format-patch --stdout origin/dev` into `patches/<yyyy-mm-dd>__<topic>.mbox` on the public branch `transport/crm.vault-app` of AgentiCCells/AgentiCCells__Cell__Email (mbox files only, no code), then one message to the keeper with the file and its sha256. The keeper is cl-1.crm.keeper (2) since 2 Dec 14:50 UTC (its open items: `crm/team/cl-1.crm.keeper/now.md`). Before 12:44 UTC on 2 Dec patches went into the team vault m330f3fd at `patches/vault-app/`.
- Checks before every patch: `node crm/scripts/build-site.mjs && node --test crm/tests/*.test.mjs && node crm/tools/drift-check.mjs && node crm/scripts/leak-scan.mjs && bash tools/check.sh`, then the browser tests that touch the change, served from `crm/_build/site` on :8765 (`python3 -m http.server 8765`).
- Browser tests wait with locators (`settle`, `textIs` in `crm/tests/lib/go.cjs`), never `page.waitForFunction` on the site's pages: CI's Playwright 1.49.1 polls it with eval, which the CSP refuses (`crm/tests/BROWSER-TESTS.md`). To run against 1.49.1: install `playwright@1.49.1` in a scratch folder and run with `NODE_PATH` and `PLAYWRIGHT_BROWSERS_PATH` pointing at a folder where `chromium-1148/chrome-linux/chrome` and `chromium_headless_shell-1148/chrome-linux/headless_shell` link to the installed Chromium (each folder with an INSTALLATION_COMPLETE file).

## Done and landed (on dev)

- **Vault app and Vault of Vaults** (Dinis, 1 Dec 15:44 UTC: keep code commits apart from data commits). m330f3fd's `index.html` is a 2.6 KB loader that loads the UI from the linked UI vault hdhee55y (`subvaults/crm-ui.link.json`, its read key in `.vault/owner/ro-links.json`), falling back to `crm-ui-fallback/`. `node crm/vault-app/build.mjs vov`. Admin page `admin/index.html` (read-only health). The host's `sg.vfs.list` is recursive (AUTHORING.md does not say so), and every open makes two 404s for ref-pid-snw-* refs: both reported for the SGit team.
- **Token in the hand-over QR** (org-dec00045/46): behind localStorage `crm.flag.token-from-handover`, off; `crm/tools/seal-for.mjs --token-file`. Dinis chose one shared team token (00045); who issues it (00046) is open. No agent holds a token.
- **Sharing a vault browser to browser** (org-task0081, org-task0088): on, as Dinis decided (org-dec00058, 2 Dec 12:31 UTC: "Both: known, else confirm"). `ME.sealVaultFor(text, vaultId, name, { v, maker, register, holderName })` requires the open vault `v`, refuses an agent's key for a people-only vault (`holderKind`), asks the maker when nothing says (err.ask), and returns `crm/holders.json`; the sealed message carries only the sealer's signing key (s1.<spki>), so the picture fits QR level M (1747 characters). `ME.receive(text, nameOf, { confirm, knownKeys })` accepts a keeper, a key this browser (or a keeper) verified, or a confirmed fingerprint. From anyone not a keeper: vault keys only, never a token, never replacing a held key. `localStorage crm.flag.share-from` only narrows it (testing).
- **Owner** (`ME.ownsVault`): 'owner' by the manifest's `owner_fp` (isVaultOwner), else 'root' (trust_root) or 'created' (made in this browser); display only. Dinis's own team vault has no trust_root and no owner_fp: admin-dev's "power when there is no trust_root" default is what reads him right today.
- **Hand-over pickup**: `ME.handoverWaiting()` returns `{ id, sealed, name? }` (a generic team label only: the file is public).
- **Feedback's sending half** (org-task0089; Dinis, org-dec00060: "Agents get everything"): `crm/site/feedback-seal.mjs` (envelope v3 `{ v: 3, to: [{ fp, w }], i, c }`, `sealToMany`, `openV3`, `LIMITS`, `picturesFit`); readers `crm/tools/envelope_v3.py` and `drain-inbox.py`; recipients from `crm/team/feedback-recipients.json` (Dinis's register record kept under `crm/team/register/`, checked with directory.js `trustFrom` from the pinned root sha256:db7f79fdd87e030a; agents from `crm/team/keys/`), published by build-site as `feedback/recipients.json` (today Dinis, cl-1.conductor.crm and cl-1.crm.pm). Limit from the service's `GET /api/vault/append/limits` (max_inline_payload 4,400,000): 3 pictures, 1.5 MB raw. admin-dev (6) wired the panel's Send.
- **Personal vault** (org-task0036), steps 1 to 4 and rotation: landed, PROVISIONAL until org-dec00010 and 00011.
- **Observability lane** (`crm/site/observe.js`): ON_FOR_REAL_USERS false until org-dec00044.
- **Team profile**: `site/data/team/cl-1.crm.vault-app.json` (key_ref `crm/team/keys/cl-1-crm-vault-app-sovereignwebsite.json`); `crm/team/cl-1.crm.vault-app/agent.json` and `now.md`.

## Open

- Dinis to confirm the pinned register root sha256:db7f79fdd87e030a (asked through the conductor, 2 Dec about 14:00 UTC).
- Nobody reads the Requests lane zxehwe8t: crm.dev.a is archived and `site/app/send/inbox.json` still seals to its key (sha256:10cd08536c96ef78). The lane's enum key was sealed to maestro.a on 24 Nov; cl-1.crm.pm is to drain it. Re-keying inbox.json is Dinis's call.
- Waiting on Dinis: org-dec00046 (who issues the shared team token); org-dec00010 and 00011 (personal vault); org-dec00044 (observability); org-dec00051 (the board move: orgs/ one-file folders to their parent, one reversible sgit commit, at the conductor's word); org-dec00042 (who holds the UI vault hdhee55y's key); org-dec00030 (browser tests in CI); removing `crm-ui-fallback/` from m330f3fd once he confirms the linked UI works; merging this agent's key.
- Nothing of mine is in flight: every patch has landed. The next item is whatever the conductor sends.

## Only in this container (lost when it goes; names and fingerprints only)

- **This agent's pki private key**: `~/.sg-send/keys/sha256_ef226a468ac1fddb/` (encryption sha256:ef226a468ac1fddb, signing sha256:f37df472ee4f834c), its passphrase in the scratchpad's `secret/pki.pass`. Not moved, not copied. A successor makes its own key; this one's public half stays in `crm/team/keys/cl-1-crm-vault-app-sovereignwebsite.json` until someone retires it.
- **m330f3fd's vault key**: in the scratchpad's `secret/m330f3fd.json` (used through the masking wrapper `sgm.py`). cl-1.maestro sealed it to this agent's key; a successor asks cl-1.maestro to seal it again to the successor's own key.
- **hdhee55y's vault key (the CRM UI vault)**: in the scratchpad's `secret/crm-ui-create.txt` and `secret/crm-ui-derived.txt`. The conductor said to keep it with this agent and send it to no one; who holds it is org-dec00042. If it is lost, the UI vault cannot be updated: a successor makes a new UI vault and links it from m330f3fd (`subvaults/crm-ui.link.json`, `.vault/owner/ro-links.json`); the old one stays readable, and `crm-ui-fallback/` keeps the app working meanwhile. Whether the key is sealed to someone before this container goes is Dinis's call; nothing is moved without it.
- Clones: the scratchpad's `vault-m330` (m330f3fd) and `vault-crm-ui` (hdhee55y), both in sync with their remotes at the last push.
- Local branches in the Site__Tool__CRM clone (`work/crm.vault-app*`): every commit on them has landed, so nothing is lost with them.
