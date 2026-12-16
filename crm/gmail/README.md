# Add to Gmail (G0 Connect, G1 Add to Gmail)

An experiment, off by default (`experiment.json`, for the shared Experiments list). A person puts a signed-off Outbox draft into their own Gmail drafts, from their browser; they send from Gmail themselves. Nothing here sends.

- `config.mjs`: where the page lives and its OAuth client. Two homes: its own origin, `gmail.crm.tool.sovereignweb.site` (security's F-G1, the default), or `/app/gmail/` on the CRM's origin (only with Dinis's written acceptance). `CLIENT_ID` is empty until Dinis makes the client; the page then says "not set up yet" and never goes to Google.
- `oauth.mjs`: G0. Redirect sign-in (no Google script), gmail.compose only, single-use state, exact-scope check, tokeninfo and account checks. The token is kept in memory only; Disconnect revokes it at Google.
- `api.mjs`: the only calls to Google (tokeninfo, revoke, profile, drafts create, get, delete). No send.
- `add.mjs`: G1. Re-checks the sign-off against the approvers pinned in `config.mjs` (APPROVERS, signing fingerprints; empty until the keeper adds them with Dinis's yes, and until then no draft passes); the vault's key record only supplies the key, the person's basis and the Gmail tool's rules; writes `drafts/<id>.placed.json`, shown first, never the draft.
- `inbox.mjs`: I1, the inbox read only (Dinis, 16 Dec 2026). Its own sign-in on its own press, exactly gmail.readonly, the same G0 checks, the token in memory only; threads list and get only; mail shown as plain text only (HTML stripped, never rendered, no remote pictures), hidden characters flagged, 64 KB a message, attachments by name only; "Find them in the CRM" passes the sender's address after '#'.
- `index.html`, `gmail.js`, `gmail.css`: the page. CSP `default-src 'none'`, no inline script, Referrer-Policy no-referrer, hidden when framed.

Build: `node crm/scripts/build-gmail.mjs [out] [own-origin|crm-origin]` (default `crm/_build/gmail`). Tests: `node --test crm/tests/gmail.test.mjs crm/tests/gmail-inbox.test.mjs` and `node crm/tests/browser-gmail-inbox.cjs` (made-up mail, a stand-in for Google). On its own origin the host should also send `frame-ancestors 'none'` as a header where it can.

By cl-2.crm.gmail@dinis. Apache-2.0.
