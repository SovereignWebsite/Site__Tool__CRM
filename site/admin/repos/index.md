## What is wired to the CRM

Vault (none), at 2026-12-01T19:50:02Z. Human view: /admin/repos/

### repos (7)

| repo | branch | purpose | host | visibility | last | pushers | active |
|---|---|---|---|---|---|---|---|
| SovereignWebsite/Site__Tool__CRM | dev | the live site, crm.tool.sovereignweb.site (Pages from dev), and the CRM's source in crm/: only cl-1.conductor.crm merges here and deploys | crm.tool.sovereignweb.site | public | hash: bc45b8e; time: 2026-12-01T19:45:38+00:00; subject: crm/workshop: pieces as .js, a labelled footer in the frame, no fade on the pane (org-task0061); agent: | cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.handover4 | CRM work branch |  | public | hash: 1be5645; time: 2026-12-01T19:22:39+00:00; subject: crm/team/cl-1.crm.admin-dev: hand-over from the fourth session; agent: cl-1.crm.admin-dev@SovereignWebs | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.pages2 | CRM work branch |  | public | hash: 6474344; time: 2026-12-01T19:14:19+00:00; subject: crm/admin: /admin/pages/ muted text at full contrast (axe color-contrast); agent: cl-1.crm.admin-dev@So | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk08 | CRM work branch |  | public | hash: 98bd275; time: 2026-12-01T18:53:03+00:00; subject: crm/site: sherpa walk 08: Follow-ups and Lead board next steps, records with every key, QR picture on Y | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.workshop1 | CRM work branch |  | public | hash: a5ffae4; time: 2026-12-01T19:42:51+00:00; subject: crm/workshop: pieces as .js, a labelled footer in the frame, no fade on the pane (org-task0061); agent: | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Agent__Conductor | dev | conductor.crm's area: state, decisions, team | conductor.agents.sovereignweb.site | public | hash: 53e30aa; time: 2026-12-01T19:48:33+00:00; subject: conductor.crm: agent.json lists admin-dev (4) and (5); agent: cl-1.conductor.crm@SovereignWebsite.dinis | cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Agent__CRM | dev | account C's CRM agents and the explainers (crm.agents.sovereignweb.site) | crm.agents.sovereignweb.site | public | hash: 43d5823; time: 2026-12-01T18:14:38+00:00; subject: c.crm.dev: studio queue, recapture after the reset (new home, You page); agent: c.crm.dev@SovereignWebs | c.crm.dev@SovereignWebsite.dinis, c.crm.studio@SovereignWebsite.dinis, c.crm.flows@SovereignWebsite.dinis, c.crm.fractal@SovereignWebsite.dinis | true |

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

Read 1 Dec 2026, 19:50 UTC. Active means a commit in the last 7 days. "Who pushes" is read from the `Agent:` trailers of the last 30 commits.

## Repositories

- **[Site__Tool__CRM](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/dev)** `dev` active

the live site, crm.tool.sovereignweb.site (Pages from dev), and the CRM's source in crm/: only cl-1.conductor.crm merges here and deploys

- **Last commit**: [bc45b8e](https://github.com/SovereignWebsite/Site__Tool__CRM/commit/bc45b8e) 1 Dec 2026, 19:45 UTC: crm/workshop: pieces as .js, a labelled footer in the frame, no fade on the pane (org-task0061) (cl-1.conductor.crm)
- **Who pushes**: cl-1.conductor.crm
- **Checks**:
- Site: **deploying the latest push**, v0.1.170 `76c39c3`, built 1 Dec 2026, 19:40 UTC ([run](https://github.com/SovereignWebsite/Site__Tool__CRM/actions/runs/46728195839))
- [Pages](https://github.com/SovereignWebsite/Site__Tool__CRM/actions/runs/46730778194) `bc45b8e`: **in_progress**, 1 Dec 2026, 19:49 UTC
- [CRM tests](https://github.com/SovereignWebsite/Site__Tool__CRM/actions/runs/46730777573) `bc45b8e`: **in_progress**, 1 Dec 2026, 19:49 UTC
- [Signers](https://github.com/SovereignWebsite/Site__Tool__CRM/actions/runs/46730777512) `bc45b8e`: **in_progress**, 1 Dec 2026, 19:49 UTC

Runs read with gh api.
- **Source**: git, read 2026-12-01T19:50Z
- **[Site__Tool__CRM](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/work/crm.admin-dev.handover4)** `work/crm.admin-dev.handover4` active

CRM work branch

- **Last commit**: [1be5645](https://github.com/SovereignWebsite/Site__Tool__CRM/commit/1be5645) 1 Dec 2026, 19:22 UTC: crm/team/cl-1.crm.admin-dev: hand-over from the fourth session (cl-1.crm.admin-dev)
- **Ahead**: 1 commit not yet on dev
- **Who pushes**: cl-1.crm.admin-dev
- **Checks**:
- [CRM tests](https://github.com/SovereignWebsite/Site__Tool__CRM/actions/runs/46725618014) `1be5645`: **success**, 1 Dec 2026, 19:25 UTC

Runs read with gh api.
- **Source**: git, read 2026-12-01T19:50Z
- **[Site__Tool__CRM](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/work/crm.admin-dev.pages2)** `work/crm.admin-dev.pages2` active

CRM work branch

- **Last commit**: [6474344](https://github.com/SovereignWebsite/Site__Tool__CRM/commit/6474344) 1 Dec 2026, 19:14 UTC: crm/admin: /admin/pages/ muted text at full contrast (axe color-contrast) (cl-1.crm.admin-dev)
- **Ahead**: 3 commits not yet on dev
- **Who pushes**: cl-1.crm.admin-dev
- **Checks**:
- [CRM tests](https://github.com/SovereignWebsite/Site__Tool__CRM/actions/runs/46724015988) `6474344`: **success**, 1 Dec 2026, 19:17 UTC

Runs read with gh api.
- **Source**: git, read 2026-12-01T19:50Z
- **[Site__Tool__CRM](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/work/crm.admin-dev.walk08)** `work/crm.admin-dev.walk08` active

CRM work branch

- **Last commit**: [98bd275](https://github.com/SovereignWebsite/Site__Tool__CRM/commit/98bd275) 1 Dec 2026, 18:53 UTC: crm/site: sherpa walk 08: Follow-ups and Lead board next steps, records with every key, QR picture on You (cl-1.crm.admin-dev)
- **Ahead**: 1 commit not yet on dev
- **Who pushes**: cl-1.crm.admin-dev
- **Checks**: no workflow runs on this branch
- **Source**: git, read 2026-12-01T19:50Z
- **[Site__Tool__CRM](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/work/crm.admin-dev.workshop1)** `work/crm.admin-dev.workshop1` active

CRM work branch

- **Last commit**: [a5ffae4](https://github.com/SovereignWebsite/Site__Tool__CRM/commit/a5ffae4) 1 Dec 2026, 19:42 UTC: crm/workshop: pieces as .js, a labelled footer in the frame, no fade on the pane (org-task0061) (cl-1.crm.admin-dev)
- **Ahead**: 3 commits not yet on dev
- **Who pushes**: cl-1.crm.admin-dev
- **Checks**:
- [CRM tests](https://github.com/SovereignWebsite/Site__Tool__CRM/actions/runs/46729429376) `a5ffae4`: **success**, 1 Dec 2026, 19:45 UTC

Runs read with gh api.
- **Source**: git, read 2026-12-01T19:50Z
- **[Site__Agent__Conductor](https://github.com/SovereignWebsite/Site__Agent__Conductor/tree/dev)** `dev` active

conductor.crm's area: state, decisions, team

- **Last commit**: [53e30aa](https://github.com/SovereignWebsite/Site__Agent__Conductor/commit/53e30aa) 1 Dec 2026, 19:48 UTC: conductor.crm: agent.json lists admin-dev (4) and (5) (cl-1.conductor.crm)
- **Who pushes**: cl-1.conductor.crm
- **Checks**:
- [Pages](https://github.com/SovereignWebsite/Site__Agent__Conductor/actions/runs/46730535619) `53e30aa`: **success**, 1 Dec 2026, 19:48 UTC
- [Signers](https://github.com/SovereignWebsite/Site__Agent__Conductor/actions/runs/46730535477) `53e30aa`: **success**, 1 Dec 2026, 19:48 UTC

Runs read with gh api.
- **Source**: git, read 2026-12-01T19:50Z
- **[Site__Agent__CRM](https://github.com/SovereignWebsite/Site__Agent__CRM/tree/dev)** `dev` active

account C's CRM agents and the explainers (crm.agents.sovereignweb.site)

- **Last commit**: [43d5823](https://github.com/SovereignWebsite/Site__Agent__CRM/commit/43d5823) 1 Dec 2026, 18:14 UTC: c.crm.dev: studio queue, recapture after the reset (new home, You page) (c.crm.dev)
- **Who pushes**: c.crm.dev, c.crm.studio, c.crm.flows, c.crm.fractal
- **Checks**:
- Site: **live at the head of dev**, v0.1.108 `43d5823`, built 1 Dec 2026, 18:15 UTC ([run](https://github.com/SovereignWebsite/Site__Agent__CRM/actions/runs/46712452352))
- Workflow runs not read (GitHub API answered 403)
- **Source**: git, read 2026-12-01T19:50Z

## Vaults

By id and purpose only. A vault key opens a whole vault; keys are never in git or on this site, and agents never hold the key to a vault with confidential data ([rules](https://crm.tool.sovereignweb.site/rules/)).

- `m330f3fd`: CRM team: board, decisions and people; non-confidential, may be published
- `yiy6okw9`: Our work: agents, projects and synthetic users; non-confidential
- `kg37tfil`: Team contacts: non-confidential test vault
- `egw210lk`: The demo CRM vault (synthetic)
- `zxehwe8t`: The CRM Requests lane (people write requests to the keeper)
