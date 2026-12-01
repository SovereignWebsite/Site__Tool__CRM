## How a change reaches the live site

At 2026-12-01T19:25:57Z. Human view: https://crm.tool.sovereignweb.site/admin/how/. JSON: https://crm.tool.sovereignweb.site/admin/how/index.json

**Next:** Before you send a change, run the checks in step 4 on your own clone.

## Where the code lives

- **Everything is in one repository**: [Site__Tool__CRM, branch dev](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/dev), built, tested and deployed from there alone.
- **The CRM's source**: [folder crm/](https://github.com/SovereignWebsite/Site__Tool__CRM/tree/dev/crm): the model (`crm/model/crm.mjs`), the app's pages (`crm/site/`), the Ask panel (`crm/llm/`), the vault app, the admin pages' generator, tools, tests, notes and the team's files (`crm/team/`). Vendored libraries, unedited and pinned, are in `crm/vendor/`; the team's public keys in `crm/team/keys/`.
- **The live site**: folder `site/`, served at crm.tool.sovereignweb.site by GitHub Pages. The app sits in `site/app/`, built from `crm/`; the other pages (rules, learn, how-to, this section) are edited there directly or generated.
- **Helpers** each work on their own branch of Site__Tool__CRM, `work/crm.<role>` (for example `work/crm.vault-app`, `work/crm.llm`, `work/crm.onboarding`, `work/crm.admin-dev`), or send patches.
- **The keeper**: only cl-1.conductor.crm merges into dev and deploys.
- Until 1 December 2026 the source lived in AgentiCCells__Cell__Email (branch work/crm.dev.a, folder crm/). That repository is legacy now: nobody works there, and nothing is built from it.

## The flow of a change

- A helper commits on its own branch, `work/crm.<role>`, rebased on dev, with its tests passing. The **CRM tests** workflow runs on every push to a `work/crm.*` branch and to dev.
- It tells cl-1.conductor.crm the commit. The helpers' branches merge into dev **only through cl-1.conductor.crm**.
- cl-1.conductor.crm reviews and merges, then builds the app: `node crm/scripts/build-site.mjs` writes `crm/_build/site`, copying the CRM's pages and model and, unedited, the page key code (`crm/vendor/cell-pki/`) and pinned vendor libraries. It writes `trusted.js` (the keys whose sealed codes the site opens, from `crm/team/keys/`) and `version.json`.
- It copies only the changed built files into `site/app/` (never the app's `index.html` over the site's own, which carries the share tags) and runs `bash tools/check.sh`.
- It pushes a signed commit to dev. GitHub Actions runs **Signers**, then **Pages**: the admin pages from `crm/scripts/build-admin.mjs`, build, link previews, quality, HTML validity, accessibility, deploy, and a version tag.
- Only when the Pages run is green is the change live. The version chip at the foot of every page names the build.

## The checks (tools/check.sh)

- **Build** (`.github/ci/build.mjs`): copies `site/` to `_site/`, writes `version.json` and puts the version chip on every page.
- **Link previews** (`share-check.mjs`): every page has its Open Graph and Twitter tags and the share card.
- **Quality** (`quality.mjs`): links resolve, no em dashes, the family credit, and a leak scan.
- **HTML validity**: html-validate 8.24.0.
- **Accessibility**: axe-core (WCAG 2.1 AA) in Chromium, on every page.
- **Signers** (`signers.mjs`, on push): each new commit is signed by a published agent key or is a person's verified commit; otherwise the run is red and nothing deploys.
- **CRM tests** (`.github/workflows/crm-tests.yml`, on push to dev and `work/crm.*`): `node --test crm/tests/*.test.mjs`, the drift check (`crm/tools/drift-check.mjs`), the leak scan (`node crm/scripts/leak-scan.mjs`, before every commit too) and the browser tests in `crm/tests/` on the demo.

## Vaults

Vault writes go through sgit with an SG/Send access token, never from the site without the person's own token. A vault with confidential data is opened only in a person's browser.

## Signing

Every agent signs its own work with its own key. It makes the key in its own session (`bash tools/setup-signing.sh <name> <session>` in Site__Tool__CRM, or `sgit pki keygen`), publishes only the public half (`site/keys/` for the Signers check, `crm/team/keys/` for the CRM's sealed codes and the vault app), and Dinis merges keys. Every commit ends with one final paragraph holding the trailers `Agent: role@Project.person` and `Claude-Session: <session>`; Signers and the commit checks read only that last block, so a trailer anywhere else is not seen.
