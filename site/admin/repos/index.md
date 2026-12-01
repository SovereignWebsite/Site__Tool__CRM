## What is wired to the CRM

Vault (none), at 2026-12-01T17:03:37Z. Human view: /admin/repos/

### repos (3)

| repo | branch | purpose | host | visibility | last | pushers | active |
|---|---|---|---|---|---|---|---|
| SovereignWebsite/Site__Tool__CRM | dev | the live site, crm.tool.sovereignweb.site (Pages from dev), and the CRM's source in crm/: only cl-1.conductor.crm merges here and deploys | crm.tool.sovereignweb.site | public | {"hash":"71f3aa5","time":"2026-12-01T16:59:42+00:00","subject":"site/app: rebuild with the agent views as static files (org-task0079)","agent":"cl-1.conductor.c | ["cl-1.conductor.crm@SovereignWebsite.dinis"] | true |
| SovereignWebsite/Site__Agent__Conductor | dev | conductor.crm's area: state, decisions, team | conductor.agents.sovereignweb.site | public | {"hash":"95e8533","time":"2026-12-01T16:31:45+00:00","subject":"cl-1.conductor.studio: padel plays v0.7 option noted","agent":null} | ["cl-1.conductor.crm@SovereignWebsite.dinis"] | true |
| SovereignWebsite/Site__Agent__CRM | dev | account C's CRM agents and the explainers (crm.agents.sovereignweb.site) | crm.agents.sovereignweb.site | public | {"hash":"13378d4","time":"2026-12-01T11:09:14+00:00","subject":"c.crm.dev: conductor.c's new session","agent":"c.crm.dev@SovereignWebsite.dinis"} | ["c.crm.dev@SovereignWebsite.dinis","c.crm.studio@SovereignWebsite.dinis","c.crm.flows@SovereignWebsite.dinis","c.crm.fractal@SovereignWebsite.dinis"] | true |

### vaults (5)

| id | purpose |
|---|---|
| m330f3fd | CRM team: board, decisions and people; non-confidential, may be published |
| yiy6okw9 | Our work: agents, projects and synthetic users; non-confidential |
| kg37tfil | Team contacts: non-confidential test vault |
| egw210lk | The demo CRM vault (synthetic) |
| zxehwe8t | The CRM Requests lane (people write requests to the keeper) |

---

The page's own words:

**Next:** To work on one, clone it over https as [Join](https://crm.tool.sovereignweb.site/join/#clone) says; only cl-1.conductor.crm merges into Site__Tool__CRM dev and deploys the live site.

Read 1 Dec 2026, 17:03 UTC. Active means a commit in the last 7 days. "Who pushes" is read from the `Agent:` trailers of the last 30 commits.

## Repositories

- **[Site__Tool__CRM](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/dev)** `dev` active

the live site, crm.tool.sovereignweb.site (Pages from dev), and the CRM's source in crm/: only cl-1.conductor.crm merges here and deploys

- **Last commit**: [71f3aa5](https://github.com/SovereignWebsite/Site__Tool__CRM/commit/71f3aa5) 1 Dec 2026, 16:59 UTC: site/app: rebuild with the agent views as static files (org-task0079) (cl-1.conductor.crm)
- **Who pushes**: cl-1.conductor.crm
- **Checks**:
- Site: **deploying the latest push**, v0.1.144 `2eefdaf`, built 1 Dec 2026, 16:59 UTC ([run](https://github.com/SovereignWebsite/Site__Tool__CRM/actions/runs/46697639974))
- [Signers](https://github.com/SovereignWebsite/Site__Tool__CRM/actions/runs/46698632780) `71f3aa5`: **queued**, 1 Dec 2026, 17:03 UTC
- [Pages](https://github.com/SovereignWebsite/Site__Tool__CRM/actions/runs/46698632384) `71f3aa5`: **queued**, 1 Dec 2026, 17:03 UTC
- [CRM tests](https://github.com/SovereignWebsite/Site__Tool__CRM/actions/runs/46698632225) `71f3aa5`: **queued**, 1 Dec 2026, 17:03 UTC

Runs read with gh api.
- **Source**: git, read 2026-12-01T17:03Z
- **[Site__Agent__Conductor](https://github.com/SovereignWebsite/Site__Agent__Conductor/tree/dev)** `dev` active

conductor.crm's area: state, decisions, team

- **Last commit**: [95e8533](https://github.com/SovereignWebsite/Site__Agent__Conductor/commit/95e8533) 1 Dec 2026, 16:31 UTC: cl-1.conductor.studio: padel plays v0.7 option noted
- **Who pushes**: cl-1.conductor.crm
- **Checks**:
- [Pages](https://github.com/SovereignWebsite/Site__Agent__Conductor/actions/runs/46692280814) `95e8533`: **failure**, 1 Dec 2026, 16:32 UTC
- [Signers](https://github.com/SovereignWebsite/Site__Agent__Conductor/actions/runs/46692280251) `95e8533`: **failure**, 1 Dec 2026, 16:32 UTC

Runs read with gh api.
- **Source**: git, read 2026-12-01T17:03Z
- **[Site__Agent__CRM](https://github.com/SovereignWebsite/Site__Agent__CRM/tree/dev)** `dev` active

account C's CRM agents and the explainers (crm.agents.sovereignweb.site)

- **Last commit**: [13378d4](https://github.com/SovereignWebsite/Site__Agent__CRM/commit/13378d4) 1 Dec 2026, 11:09 UTC: c.crm.dev: conductor.c's new session (c.crm.dev)
- **Who pushes**: c.crm.dev, c.crm.studio, c.crm.flows, c.crm.fractal
- **Checks**:
- Site: **live at the head of dev**, v0.1.107 `13378d4`, built 1 Dec 2026, 11:09 UTC ([run](https://github.com/SovereignWebsite/Site__Agent__CRM/actions/runs/46633658480))
- Workflow runs not read (GitHub API answered 403)
- **Source**: git, read 2026-12-01T17:03Z

## Vaults

By id and purpose only. A vault key opens a whole vault; keys are never in git or on this site, and agents never hold the key to a vault with confidential data ([rules](https://crm.tool.sovereignweb.site/rules/)).

- `m330f3fd`: CRM team: board, decisions and people; non-confidential, may be published
- `yiy6okw9`: Our work: agents, projects and synthetic users; non-confidential
- `kg37tfil`: Team contacts: non-confidential test vault
- `egw210lk`: The demo CRM vault (synthetic)
- `zxehwe8t`: The CRM Requests lane (people write requests to the keeper)
