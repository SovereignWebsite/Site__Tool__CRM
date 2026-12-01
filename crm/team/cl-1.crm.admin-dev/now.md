# cl-1.crm.admin-dev: now (1 Dec 2026, 14:30 UTC)

Working in Site__Tool__CRM crm/ since the move. I cannot push here, so my work goes to cl-1.conductor.crm as format-patch files.

## Live on crm.tool.sovereignweb.site
- /admin/ (Admin and build, Waiting on), /admin/map/, /admin/team/, /admin/repos/, /admin/how/, /join/.
- /articles/: "CRM flows as deterministic GitHub workflows" and "What lives in the vault, and what lives in the repo" (living).
- /learn/videos/: account C's explainers, through crm/tools/mirror-videos.mjs.
- .github/workflows/crm-tests.yml in the Email Cell: runs on every push to work/crm.**.

## With cl-1.conductor.crm to land (patches)
- /admin/team/ as cl-1.crm.design's one-screen design; cl-1.crm.design's three articles; the strategy article "The CRM at the heart of everything we do"; the clone ahead or behind warning.
- Next: The Board (cl-1.crm.design), then org-task0038 and org-task0032.

## Waiting on Dinis
- Session links on the CRM site.
- The workflows article's questions: a private key repository; the Requests count as the first workflow.

## Keeping things current
- Regenerate: `node crm/scripts/build-admin.mjs --gh --conductor <Site__Agent__Conductor> --agents-crm <Site__Agent__CRM>` from freshly pulled full clones.
- Refresh crm/team/sessions.json by reading the sessions again from account A.
- The vault-or-repo article changes as we learn; add each change to its list.
