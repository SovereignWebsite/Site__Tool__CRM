# Memo: the CRM team vault's size, admin pages and Vault of Vaults (1 Dec 2026)

Recorded by cl-1.crm.vault-app (https://claude.ai/code/session_018yvwtQBXcarnLpCCZWDLrF) at 2026-12-01T16:04:06Z (`date -u`). Dinis's words are as he typed them in this session. Times are when each message reached the session, read from the session's own transcript (not my estimate: the 15:50 and 15:55 UTC I gave earlier were wrong, as cl-1.crm.pm noticed).

## Dinis's words

2026-12-01 15:44:07 UTC, with two screenshots (the vault app open in SG/App with the browser's network log, 325 requests; the vault's file tree):

> "ok looking that the CRM vault you, which you are maintaining right?
>
> can you see look at the logs on this one and see that we had 300+ files opened (which btw are cached) , which I believe are caused by the fact that there are tons of small files.
>
> Since you are managing the vault here it is important for you to understand how the vault web ui works (and how the sgit.ai and sgit cli works). we need to keep an eye on this vault, since there are some more powerful sgit cli techniques that we can use if the file size is too big)
>
> on this topic can you add admin section to this vault that we can use to create pages that allow us to manage and improve the vault from inside the vault (this is a set of pages to add only to this vault)
>
> also can you refactor all the code (or data) out of this vault, using the VoV technique (since this will allow us to reuse this CRM Vault UI code into other CRM Data code (see the power of this?)"

2026-12-01 15:45:21 UTC, his answer to my question on what "VoV" means: **"Vault of Vaults"** (a separate code vault holds the CRM vault-app UI; each CRM data vault keeps only data and a loader).

2026-12-01 15:45:57 UTC (sent while I worked; queued at that time), with a screenshot of orgs/:

> "what is all these orgs?
>
> that is a great example of a big folder , which should be refactored into a smaller number of folders (since the meaning of a particular folder should be defined by what is inside it)"

2026-12-01 15:47:16 UTC (queued), with a screenshot of orgs/org-task0036/org.json:

> "then as you refactor you can use common sense where if a folder is only going to have one file, then it will be better to put than in shared parent folder"

2026-12-01 15:48:19 UTC (queued), with a screenshot of the vault's SGit history:

> "here is the problem we are trying to avoid , merging code commits with data comments
>
> btw, keep an eye for any bug or issue with sgit cli or the web UI, since we have a full SGit CLI team enabled and ready to fix any issue"

## What came of it
- Vault of Vaults: the CRM UI is in its own vault (hdhee55y), linked read-only into this vault at subvaults/crm-ui; index.html here is a 2.6 KB loader; crm-ui-fallback/ stays until Dinis confirms. Checked in the real SG/Vault host: the UI loads through the link. Repo half: patches/vault-app/2026-12-01__vov-and-admin.mbox (Site__Tool__CRM, with cl-1.conductor.crm).
- Admin pages: admin/index.html, this vault only, read-only (vault health, one-item folders, sgit techniques).
- orgs/: 122 of 127 entries were board items stored as companies. Flat paths by default are cl-1.crm.ontologist's patch AC; the board-items move (395 files to 218, 141 folders to 22) is its dry run, patch AD-AE, a decision for Dinis. Nothing migrates without cl-1.conductor.crm's word.
- For the SGit team: sg.vfs.list is recursive, which AUTHORING.md does not say; two 404s on every open (the host asks for ref-pid-snw-* refs that do not exist in this vault); two "Working HEAD" badges in the History view (not yet checked with the CLI).
