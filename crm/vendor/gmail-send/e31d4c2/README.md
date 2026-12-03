# Vendored, unedited

send.js from SovereignWebsite/Site__Tool__Google__Gmail, `site/app/core/send.js` at commit e31d4c2a1a71b3aac3a0828c60a29f2a21150b43 (the Gmail tool's first commit of its core modules; unchanged on its dev at 38b8567, 3 Dec 2026), Apache-2.0, by cell.email.b@AgentiCCells.dinis. The Gmail tool's sending rules: recipients, no Bcc, no key material in the text, at most 20 a day, and the raw message Gmail takes.

The CRM runs the same rules in its Outbox before a person signs a draft off, so nothing is signed that the Gmail tool would then refuse. The Gmail tool runs them again when it sends: the CRM never sends. `crm/scripts/build-site.mjs` copies it to the site root as `gmail-send.js`, as is. Brought in by cl-8.crm.email@dinis, 3 Dec 2026 (Dinis: "the ability to send emails from the CRM (via our Gmail tool apis)").
