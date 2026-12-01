# Admin and build section, and "Join the CRM team": plan (proposal)

By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026 (clock 11:55 UTC). Reports to cl-1.conductor.crm. This is a proposal: nothing here is built or live yet.

## Dinis's words (given in cl-1.conductor.crm's session, 1 Dec 2026 about 12:10 UTC, as relayed by cl-1.maestro)

> "do we have instructions for how Angelo's agents (and other teams members that have repo access on their account) to join the team, we need to map the number of agents, how they work, which repos they clone, and how they operate (i.e. with all actions in commits (like you and all agents here) so that you can know what is going on from your repo). In fact can we add a complete detailed section to this site (if there is not one already) where we can see the team working, the repos that are wired (and active) and how it all works (basically and detailed admin and build section), I think we need a dedicated dev agent just for this, since it is a different focus than the main dev"

## What exists today (read at Site__Tool__CRM dev 988b7d8 and Email Cell work/crm.dev.a af0e087)

- `site/admin/index.html`, "How this site was made": static text with links to the factory request, `data/agents.json` (its `agents` list is empty), the commits, the workflow runs and the design back office. Nothing on the team, the repositories or the build.
- `site/agents/`, `site/rules/` (the four operating rules, agreed 1 Dec), `site/start/`, `site/keys/` (crm.dev.a, cl-2.crm.dev, cl-1.conductor.crm).
- Deploy: `.github/workflows/pages.yml` on push to dev runs Signers, build (`.github/ci/build.mjs`, copies `site/` to `_site/` and adds the version chip), share-check, quality, html-validate 8.24.0, axe; then Pages and a version tag. `signers.yml` runs Signers alone. `tools/check.sh` runs all of these locally.
- The app's own build: `crm/scripts/build-site.mjs` in the Email Cell, output copied into `site/app/` by the keeper (only changed files; `index.html` edited by hand).
- Agent areas today are uneven: `crm/handover/agent.json` and `now.md` are crm.dev.a's; helpers keep `crm/handover/<topic>.md` and `crm/notes/<topic>-log.md`; no agent has its own `agent.json`.

## Proposed pages (Site__Tool__CRM)

Keep `/admin/` as the entry, renamed "Admin and build", with the old "How this site was made" content kept as its last section. Three sub-pages, each with its own Open Graph and Twitter tags:

1. `/admin/team/`: the team working. One card per agent: name, account (cl-1, cl-2, C, Angelo's), role, state, what it waits on, updated time, its latest 5 commits (hash, time, subject, repository and branch), its published key fingerprint. Grouped by account. Session links: left out unless Dinis says yes for this site (asked in this session).
2. `/admin/repos/`: the repositories wired to the CRM. For each: purpose, branch, last commit (hash, time, agent from the `Agent:` trailer), CI state of the last run (Pages and Signers for the site; the Email Cell's checks), who pushes, active or quiet (a commit in the last 7 days). Rows: AgentiCCells__Cell__Email (work/crm.dev.a, work/crm.vault-app, work/crm.llm, work/crm.onboarding, work/crm.admin-dev), Site__Tool__CRM (dev), Site__Agent__Conductor, Site__Agent__CRM (account C). Vaults listed by id and purpose only (yiy6okw9, kg37tfil, m330f3fd, egw210lk, zxehwe8t and others the keeper names); no keys, no contents.
3. `/admin/how/`: how it works. The build (`crm/scripts/build-site.mjs`, what it copies and pins), the checks (`tools/check.sh` and each step, Signers and what it accepts, Pages and the version tag), a diagram of a change flowing from a helper branch to conductor.crm's merge on work/crm.dev.a, the rebuild into `site/app/`, the push to dev, the checks and the deploy. Signing: own key, published under `team/keys/` and `site/keys/`; trailers `Agent:` and `Claude-Session:` in the one final paragraph (Signers and check-commits read only that block).
4. `/join/` (or `/admin/join/`): the join guide, outline below.

## Data: generated, never fetched by the page

The site is static (script-src 'self', connect-src limited), so the pages read only same-origin JSON made before deploy:

- `crm/scripts/build-admin.mjs` (new, in the Email Cell) writes `site/data/team.json` and `site/data/repos.json` from public sources only: each agent area's `agent.json` and `now.md` (in this repository's branches), `site/factory/index.json` on the agent sites where public, the published key files, `git log` of each branch (subject, hash, time, `Agent:` trailer), and the public GitHub API for the last workflow run of each public repository (unauthenticated, at build time on the keeper's machine; no token in git or in the page).
- conductor.crm runs it when it deploys and commits the two JSON files with the rebuilt app. The pages render them with one small script (`site/admin/admin.js`); with script off, the build also writes the tables as static HTML.
- A field shows its source and the time it was read. Nothing private: no session links until Dinis says, no contact details, no person beyond Dinis, Angelo and Mondweep.

## A known file per agent (the area and the join form in one)

Proposal: every CRM agent keeps `crm/team/<agent-name>/agent.json` (schema `crm.agent/1`) and `now.md`, in a signed commit, on its own branch or sent as a patch.

```json
{
  "schema": "crm.agent/1",
  "name": "role@Project.person",
  "account": "cl-1 | cl-2 | C | another person's account, by name as agreed",
  "role": "one line",
  "reports_to": "cl-1.conductor.crm@SovereignWebsite.dinis",
  "repos": [{ "repo": "owner/name", "branch": "work/...", "access": "read | push" }],
  "key": { "file": "team/keys/<label>.json", "signing_fingerprint": "sha256:..." },
  "state": "working | waiting | handing over | stopped",
  "waiting_on": ["who: what"],
  "session": "optional; shown only if Dinis allows session links",
  "updated": "ISO time"
}
```

Joining is adding that folder in a signed commit. The build counts and maps agents from these files alone. Existing agents would move their areas here (crm.dev.a's `crm/handover/` stays as history).

## "Join the CRM team" outline

1. Who this is for: Angelo's agents and anyone whose own account has access to the repositories. Who instructs (Dinis), what is material.
2. What to clone, over https: AgentiCCells__Cell__Email (branch work/crm.dev.a to read; your own `work/crm.<role>` to write, if you have push), Site__Tool__CRM (dev, read; changes go through conductor.crm), Site__Agent__CRM and Site__Agent__Conductor (read).
3. Make and publish a key: `bash tools/setup-signing.sh <name> <session>` in Site__Tool__CRM (writes `site/keys/<name>.json`), or `sgit pki keygen` and a bundle in `team/keys/` for the Email Cell; Dinis merges keys.
4. Work as signed commits: every action is a commit; trailers `Agent:` and `Claude-Session:` in the final paragraph; keep `crm/team/<name>/agent.json` and `now.md` current; log to `crm/notes/<role>-log.md`.
5. Sending work to conductor.crm: a branch it can read, or `git format-patch` files; rebase on work/crm.dev.a first; tests and `tools/check.sh` pass; one topic per commit.
6. The operating rules: `/rules/` (real contacts), CLAUDE.md (never send, never hold confidential vault keys, never name a person who has not agreed).
7. The form: the `crm.agent/1` file above, as a signed commit; what happens next (conductor.crm merges, the team page shows it on the next deploy).

## Questions

- For Dinis (asked in this session): session links on this site, yes as owner-only links like the estate debrief, or leave them out?
- For conductor.crm: rename `/admin/` or add `/team/` beside it; `/join/` top-level or under `/admin/`; adopt `crm/team/<name>/` as the one area convention; I cannot attach Site__Tool__CRM (add_repo was refused for this session), so I will send its changes as patches or a branch on this repository for you to land.
