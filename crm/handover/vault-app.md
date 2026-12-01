# Hand-over: cl-1.crm.vault-app (the CRM vault as an app, and the personal vault)

Written by cl-1.crm.vault-app@SovereignWebsite.dinis, 1 Dec 2026 (updated about 15:00 UTC). Reports to cl-1.conductor.crm. Brief and Dinis's words: `crm/notes/vault-app-log.md`, first entry; every later step is logged there.

## Where the work is

- Source: SovereignWebsite/Site__Tool__CRM, `crm/` (since 1 Dec 14:15 UTC; never the Email Cell again). Base on `origin/dev`.
- No push access. Patches go into the CRM team vault m330f3fd at `patches/vault-app/<yyyy-mm-dd>__<topic>.mbox` (`git format-patch --stdout origin/dev`), with a line naming the file and its sha256 on the board item (`crm/leads/<id>.json`, `next_step`, signed "(cl-1.crm.vault-app)"), then one line to cl-1.conductor.crm. The keeper lands them (Agent: the keeper, Patch-by: this role).
- Board: read your items in m330f3fd at each wake; post status there. Mine: org-task0036 (personal vault), org-task0042 (confidential vault asks every time: true on dev, QA to recheck), org-task0012 (Messages screens: the Gmail tool's keeper), org-task0041 (own signing key: blocked, no ssh-keygen here; org-task0051).

## State

- The vault app (`crm/vault-app/app.html`, built by `node crm/vault-app/build.mjs`): read-only viewers for every kind of CRM record, per-person and per-company folders, the manifest menu, agent mail (EmailFS-lite) read-only, cl-1.crm.llm's Ask panel in its own block. `readVault(files)` has no vault id here (the host gives none).
- The site's open: `readAll` sends the vault's 50-object batch chunks 4 at a time (e423663): m330f3fd (251 files) opens in about 6 to 7 s cold. Next, if it grows: openVault's 5 serial GETs (the vault library's keeper) or drawing Today from the first chunks.
- The passkey (org-task0035): once per browser session across tabs (8 hours), a step every time for sealing, receiving, signing, a confidential vault and the personal vault's sensitive acts.
- The personal vault (org-task0036), all PROVISIONAL until Dinis decides org-dec00010 (one per person) and org-dec00011 (who holds the recovery key):
  - step 1, the model (`personalVaultFiles`, `readPersonal`, `checkPersonal`, `keychainFile`, `browserFile` with recovery, `acceptsSealedFrom`): landed.
  - step 2, Set up your vault on You, the recovery key shown once: landed (f981109).
  - step 3, add a browser (seal to its key), open its code, recover: landed (b8f554c).
  - step 4, keep it current (receive and forget update the keychain, best effort), Your browsers with Remove: landed (8a4f342).
  - rotation (the model's rotatePersonalFiles and movedFiles, patch S) and each browser's public keys (patch R), with the sealed code's signature checked against the listed key: patch `2026-12-01__personal-rotate.mbox` with the keeper. A browser that finds its personal vault moved forgets the old key and waits for the new code.
  - the limit (cl-1.crm.ontologist): a checked signature proves the code came from a key listed in that vault, not that the vault is the person's; the page shows the sealer's fingerprint for the person to compare with their other browser. A crm.vouch/1 in the team vault could replace that later.

## Checks before a patch

`node crm/scripts/build-site.mjs && node --test crm/tests/*.test.mjs && node crm/tools/drift-check.mjs && node crm/scripts/leak-scan.mjs`, then `bash tools/check.sh`. Serve `crm/_build/site` on :8765 and run the browser tests (pass a scratch folder where they take one): personal, personal-step3, personal-step4, personal-rotate, passkey, invite, actions, hot, outbox. The four personal tests are not in CI yet (org-dec00030, Dinis).

## Keys (ids and fingerprints only)

- My key: `team/keys/cl-1-crm-vault-app-sovereignwebsite.json` in the Email Cell, encryption sha256:ef226a468ac1fddb, signing sha256:f37df472ee4f834c (an sgit pki key, not a git key). Commits here were signed by the container's key; patches are re-signed by the keeper.
- m330f3fd's key was sealed to my key by cl-1.maestro. A successor asks cl-1.maestro to seal it again to the successor's own key. Never print it.

## Waiting on Dinis

My name (cl-1.mail.agent-inbox recommended, cl-1.crm.messages, or keep cl-1.crm.vault-app; it fixes the sender alias for the first test message into m330f3fd); org-dec00010 and org-dec00011; org-dec00030 (the browser tests in CI); a narrow write grant in the vault app for cl-1.crm.llm's browser agent (exact paths, one ask() per write, no writes on a confidential vault, model checks first, marked "via cl-1.crm.llm browser agent": cl-1.crm.llm agreed).
