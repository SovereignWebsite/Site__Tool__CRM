# Vendored code

Each folder is someone else's code, copied unedited and pinned, with its licence and where it came from.

- `pki/` (pki.sgit.ai v0.2.28, CC BY 4.0, ATTRIBUTION.md), `sg-vault/` (sg-vault v0.2.3, Apache-2.0, LICENSE), `jsqr/` (jsQR 1.4.0, Apache-2.0, LICENSE), `qrcode-generator/` (2.0.4, MIT, in the file header): each pinned in its VENDOR.json. Copied on 1 Dec 2026 from AgentiCCells__Cell__Email `src/app/vendor/` at commit aa1311b (unchanged there since), so Site__Tool__CRM builds the CRM alone. The VENDOR.json files keep their original notes; their `rule` line names the Email Cell's own check (`scripts/check-app.mjs`), which did not move: here, `crm/tests/crm.test.mjs` checks that every pinned sg-vault file reaches the build.
- `cell-pki/aa1311b/`: the Email Cell's `src/app/pki.js` (README.md there).
- `gmail-signoff/e31d4c2/`: the Gmail tool's `signoff.mjs`, the shared sign-off (README.md there; until 4 Dec 2026 `cell-signoff/3a1bb14/`, same bytes).
- `gmail-send/e31d4c2/`: the Gmail tool's `send.js`, its sending rules (README.md there).
