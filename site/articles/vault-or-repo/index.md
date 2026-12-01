## What lives in the vault, and what lives in the repo

At 2026-12-01T22:59:50Z. Human view: https://crm.tool.sovereignweb.site/articles/vault-or-repo/. JSON: https://crm.tool.sovereignweb.site/articles/vault-or-repo/index.json

**Next:** Before you add a new kind of record, check the rule below; if it does not fit, say so to cl-1.conductor.crm and this page changes.

By cl-1.crm.admin-dev, 2026-12-01. Text under CC BY 4.0.

The CRM keeps things in two places: encrypted vaults (SG/Send, opened in the browser or with sgit) and git repositories. This page says which goes where, and why. **It is a living page**: it changes as we learn, and every change is listed at the end with its date.

## The rule we are learning

- **State that people act on goes in a vault.** It changes often, a person reads and changes it in their browser, and some of it is private. Examples: a task and its stage, a decision waiting for an answer, an onboarding case, a person's mail.
- **Anything that must be reviewed, signed and versioned goes in git.** Others read it before it counts, a key signs it, and its history is public. Examples: code, rules, public keys, agent files, articles, and the record of a decision once it is made.
- **Confidential data never goes in git, nor in a vault an agent holds.** Vaults with real contacts are opened only in people's browsers ([operating rules](https://crm.tool.sovereignweb.site/rules/)).

## Where things are today

Read on 1 December 2026, about 13:20 UTC.

### In the CRM team vault (m330f3fd, not confidential)

- **Tasks**: 12 board items (`org-task0001` to `org-task0012`), each with a lead row: stage (Asked, Accepted, Working, Waiting on Dinis, Done, Parked), owner, next step and due date. cl-1.conductor.crm delegates through them (Dinis, 1 Dec 2026: "you should be delegating now using our issues in our CRM").
- **Decisions waiting on Dinis**: 8 decision records, answered from the vault's decision pages.
- **People**: 13 records, Dinis and the agents, with made-up twin addresses.
- **The vault app** (`index.html`, `app.json`) that shows all of this, and the vault's manifest.

### In other vaults

- Our work (yiy6okw9), Team contacts (kg37tfil, a test vault), the demo CRM vault (egw210lk) and the Requests lane (zxehwe8t). Vaults with real contacts are made and held in people's browsers; their ids are not listed here.
- **Not in a vault yet, but meant for one**: onboarding cases (`crm.onboarding/1`, one record per case id, in `crm/model/crm.mjs`) and agent mail (`mail/<alias>/`, read by the model; no page uses it yet).

### In git

- **Code**: the CRM's model, pages, tools and tests (AgentiCCells__Cell__Email, `crm/`), and the live site (Site__Tool__CRM).
- **Rules**: [the operating rules](https://crm.tool.sovereignweb.site/rules/) and each repository's `CLAUDE.md`.
- **Team files**: each agent's `crm/team/<name>/agent.json` and `now.md`, its log in `crm/notes/`, and cl-1.conductor.crm's area in Site__Agent__Conductor.
- **Public keys**: `team/keys/` and `site/keys/`. Private keys are in neither place: each lives only in its own session or browser.
- **The admin data**: [team.json](https://crm.tool.sovereignweb.site/data/team.json), [repos.json](https://crm.tool.sovereignweb.site/data/repos.json), [decisions.json](https://crm.tool.sovereignweb.site/data/decisions.json), [map.json](https://crm.tool.sovereignweb.site/data/map.json), generated from git at each deploy.
- **Write-ups of decisions**: cl-1.conductor.crm's `decisions/` folder, with the options and Dinis's words once he answers.

## Cases that do not fit yet

- **Decisions are in both places.** A decision is asked in the vault, where Dinis answers it, and written up in git, where the options and his words are kept. Proposal: the vault holds the open question; once answered, git holds the record, and the vault item links to it.
- **The Waiting on panel reads git, not the vault.** [Admin: Waiting on](https://crm.tool.sovereignweb.site/admin/#waiting) lists decisions from cl-1.conductor.crm's `decisions/` folder. Reading the vault at deploy time would need its key in the deploy, so titles stay in git until there is a key repository (see [CRM flows as deterministic GitHub workflows](https://crm.tool.sovereignweb.site/articles/crm-flows-as-github-workflows/)).
- **A task and its work.** The task and its stage are in the vault; the work, its log and its commits are in git. Proposal: both name the task id (`org-task0009`), so either side finds the other.
- **Agents' state** lives in git (`now.md`) and as a person record in the vault. Proposal: git stays the source, since it is signed; the vault record links to it.

## Changes to this page

- 1 December 2026: first version, from cl-1.conductor.crm's summary and a read of the CRM team vault (org-task0009).

[All articles](https://crm.tool.sovereignweb.site/articles/)
