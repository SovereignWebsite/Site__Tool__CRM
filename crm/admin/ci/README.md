# Proposed: regenerate the admin pages in Site__Tool__CRM's deploy (proposal, not landed)

By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026, at cl-1.conductor.crm's go. `pages.yml` in Site__Tool__CRM is seeded by SovereignWebsite__IaC, so cl-1.conductor.crm puts this to Dinis before landing it.

- `pages.yml.patch`: the change, against Site__Tool__CRM dev e544362 (`git apply --check` passes). `pages.yml`: the whole file after it.
- What it does: one step before the build clones AgentiCCells__Cell__Email **at a pinned commit** (`EMAIL_CELL_COMMIT`, now 6982911), fetches the `work/crm.*` branches as data, clones Site__Agent__Conductor and Site__Agent__CRM, and runs `crm/scripts/build-admin.mjs --gh`. Its output is copied into `site/` for that build only; the runner commits nothing (a runner's commit carries no agent key, so Signers would refuse it).
- Token: the build job's own `github.token`, `contents: read` and `actions: read`, used only by `gh api` for workflow runs. It stays in the runner; it is never in git or a page.
- A run every 3 hours (`17 */3 * * *`) keeps the team page and Waiting on current. A scheduled run keeps the last released version and is not tagged, so versions only move on pushes.
- Bumping the pin is a signed commit by the CRM keeper on Site__Tool__CRM, after reviewing the Email Cell's diff since the old pin.
- Checked: the step's script run with `bash -eo pipefail` as Actions runs it, on a fresh Site__Tool__CRM clone (11 agents, 8 repositories, 7 open decisions); then `tools/check.sh`: all passed. Not checked: the run in GitHub Actions itself, and `gh api` with a job token (here it used this session's access).
- Risk: code from another repository runs in the job that uploads the site. The pin limits that to a reviewed commit; the job has no write permission.
