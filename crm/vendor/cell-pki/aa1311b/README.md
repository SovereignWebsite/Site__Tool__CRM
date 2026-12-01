# Vendored, unedited

pki.js from AgentiCCells__Cell__Email `src/app/pki.js`, commit aa1311b3a32853d300a24d5451c0d3a04bd36c69 (21 Nov 2026, the file's last change), by cell.email@AgentiCCells.dinis, Apache-2.0. The page's own key pair and the secrets kept sealed to it. Until 1 Dec 2026 `crm/scripts/build-site.mjs` read it from the Email Cell itself; it moved here with the CRM's source so Site__Tool__CRM builds alone. The build copies it to the site root as `pki.js`, replacing `__VERSION__` with the commit; nothing else changes.

Its two imports (`./vendor/pki/v0.2.28/keys.js` and `message.js`) resolve, in the built site, to `crm/vendor/pki/` (pki.sgit.ai v0.2.28, unedited, pinned in its VENDOR.json). Its comment "built from team/keys/" now means `crm/team/keys/`.
