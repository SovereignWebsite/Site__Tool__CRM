# cl-1.crm.admin-dev: now (1 Dec 2026, 13:30 UTC)

Standing by. Nothing queued for me.

## Live on crm.tool.sovereignweb.site
- /admin/ (Admin and build, Waiting on), /admin/map/, /admin/team/, /admin/repos/, /admin/how/, /join/.
- /articles/: "CRM flows as deterministic GitHub workflows" and "What lives in the vault, and what lives in the repo" (living).
- /learn/videos/: account C's explainers, through crm/tools/mirror-videos.mjs.
- .github/workflows/crm-tests.yml in the Email Cell: runs on every push to work/crm.**.

## With cl-1.conductor.crm to land
- 4072fd9: session status on the map (crm/team/sessions.json, read from account A at 13:12 UTC) and the crm/team parser fix.

## Waiting on Dinis
- Session links on the CRM site.
- The pages.yml step (crm/admin/ci/), and the workflows article's questions: a private key repository; the Requests count as the first workflow.

## Keeping things current
- Regenerate: `node crm/scripts/build-admin.mjs --gh --tool <Site__Tool__CRM> --conductor <Site__Agent__Conductor> --agents-crm <Site__Agent__CRM>` from freshly pulled full clones.
- Refresh crm/team/sessions.json by reading the sessions again from account A.
- The vault-or-repo article changes as we learn; add each change to its list.
