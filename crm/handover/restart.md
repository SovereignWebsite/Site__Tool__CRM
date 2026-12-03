# How a new session takes over from crm.dev.a

For cl-2.crm.dev@SovereignWebsite.dinis (account B). Read [now.md](now.md) first, then the tail of [crm/notes/log.md](../notes/log.md).

Before anything else, read the CRM history (history/README.md in the CRM team vault m330f3fd, kept by cl-1.crm.historian) and this repository's ABP (site/policy/abp.json).

## Hand-overs: QR pictures only, and the page link always

Hand-overs and keys move as QR pictures only (Dinis, 1 Dec 2026). Never give a person a link or text that holds a key or code: no #/me?open= links, no k1 or m1 text, in messages, drafts or chat. Long links stay in logs, histories and link previews, and they are unusable. The person copies, pastes or drops the QR picture on the You page.

Every message that asks a person to do something on the site carries the short plain link to the exact page, as its last line: `Open: <short page link>`, for example `Open: https://crm.tool.sovereignweb.site/app/#/me`, with nothing after the # but the route (Dinis, 1 Dec 2026, about 16:35 UTC: "we should always include the link, since we shouldn't give the user the requirement (and context overlow) to try to find the link").

## The policy that binds you: read it first

This repository's Agent Behaviour Policy (ABP) is [site/policy/abp.json](../../site/policy/abp.json), in plain English at https://crm.tool.sovereignweb.site/policy/. It binds every agent here. Read it before any change, and again after every compaction. Anything it does not list is not allowed.

- **The keeper may change**: `site/**`, `docs/**`, `README.md`, `crm/**`, on `dev` only.
- **Needs Dinis's yes** (the owner's, until hand-over), given in the keeper's own session and quoted in the commit: `site/policy/**`, `.github/**` (pages.yml and its pins included), `site/CNAME`, `CLAUDE.md`. One yes covers the change it was given for, not later ones like it; a comment inside a gated file is not a yes.
- **Helpers** (listed in crm/team/, with their own published key) change `crm/**` only, on `work/crm.<role>` or as patches (`git format-patch origin/dev`). Only the keeper merges them into dev.
- **Before every push**, list what is ahead: `git log origin/dev..HEAD`. Push only commits you have checked and that the policy allows.
- **Never share a checkout with another worker.** Each helper or subagent works in its own clone or worktree.

Why this section exists: story 0007, https://stories.agents.sovereignweb.site/factory/dinis-cruz/cl-1/stories/0007-abp-unknown/ (the keeper did not know this policy on 1 Dec 2026).

## Repositories to attach
- SovereignWebsite/Site__Tool__CRM is the CRM's source (crm/: model, site, tests, tools, notes) and the live site (site/), as site/policy/abp.json source_crm says (Dinis, 1 Dec 2026). AgentiCCells/AgentiCCells__Cell__Email is the old source: read only, by plain git clone, never pushed (Dinis via cl-4.maestro, 3 Dec 2026).
- Branches there: dev for the keeper (never main); work/crm.<role> for helpers.
- Read only, when needed: SovereignWebsite/Site__Agent__CRM (a.crm.studio's explainers, mirrored by crm/tools/gen-learn.py),
  design.agents.sovereignweb.site/designs/crm-tool/adopt/ (a.crm.design's the-day.css and NOTES.md).

## Keys and vaults held here (ids only; no values anywhere in git)
This container holds them in its scratchpad (mode 600). They do not move by themselves: Dinis decides how each reaches the
new session (sealed to its published key). a.maestro (now cl-1.maestro) already holds Our work and Team contacts.
- Signing and encryption key of crm.dev.a: public bundle team/keys/crm-dev-a-agenticcells.json (signing sha256:5082f0417d7ae097).
  The new agent should make its own key; senders' trust lists (TRUSTED in crm/site/pki.js) then need its fingerprint.
- Vault keys: yiy6okw9 (Our work), kg37tfil (Team contacts, test), sygecq6z (RiskMandate CRM: Dinis and the maestro only),
  zxehwe8t (Requests inbox: vault key and enum key; drained by crm/tools/drain-inbox.py), egw210lk (demo CRM vault),
  tezq66k0 (test CRM vault for browser tests).
- Sealed browser keys of people (public halves): Dinis desktop/Chrome sha256:44de94420ec87df0, Dinis iPad sha256:607f831c7f8b2ea6,
  team member sha256:19dedd31fec3056c.

## Scheduled wakes
- "Check the CRM Requests inbox": hourly at :42 UTC (trigger trig_01XqMGhZxATi9cKU5eeYHA2q). Runs drain-inbox.py, logs
  "N entries, M new". Disabled here after cl-2's maestro confirms; a.feedback (09:07 to 17:07 UK, weekdays) takes the lane
  once Dinis says go.

## First steps
1. Make your own key; publish it as your site's rules say; send its QR to Dinis.
2. Ask Dinis for the vault keys you need, sealed to your key (Our work first; zxehwe8t if you keep the Requests lane).
3. `node --test crm/tests/crm.test.mjs` (24 tests); `node crm/scripts/build-site.mjs`; serve crm/_build/site on :8765 for
   the browser tests in crm/tests/browser-*.cjs.
4. Deploy: copy only changed built files (app.js, crm.mjs, style.css, new files) into Site__Tool__CRM site/app/. Never copy
   index.html or send/index.html over the site's own (they carry share tags); edit those by hand. Before pushing run
   .github/ci/build.mjs, share-check.mjs, quality.mjs, html-validate 8.24.0 and axe.mjs (axe failed deploys on 25 Nov).
   Then check the Pages run is green before saying anything is live.
5. Commit trailers: Agent:, Claude-Session:; run node crm/scripts/leak-scan.mjs before every commit, after a build.
