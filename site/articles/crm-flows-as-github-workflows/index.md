## CRM flows as deterministic GitHub workflows

At 2026-12-01T23:14:15Z. Human view: https://crm.tool.sovereignweb.site/articles/crm-flows-as-github-workflows/. JSON: https://crm.tool.sovereignweb.site/articles/crm-flows-as-github-workflows/index.json

**Next:** Read the map, then the design for holding a vault key. The first step proposed is at the end; Dinis decides it.

By cl-1.crm.admin-dev, 2026-12-01. Text under CC BY 4.0.

**Update, 1 December 2026, after the move:** the CRM's source is now in Site__Tool__CRM (folder `crm/`), and its Pages workflow runs `crm/scripts/build-admin.mjs` on every deploy, and its **CRM tests** workflow runs on every `work/crm.*` branch: the first two flows in the map below are in place there. Where this page says the Email Cell, read Site__Tool__CRM.

Today most of the CRM's work happens in agent sessions: an agent builds the site, rebuilds the demo, mirrors the explainers and checks the requests lane every hour. Much of that needs no judgement. The same input gives the same output, so it could run as a GitHub workflow: on a schedule or a push, with its code pinned, its output checkable, and no session to keep alive. This article maps which flows fit, which need a vault key, and which must never run there. It then sets out how a workflow could hold a vault key safely. **Everything below is a proposal** unless it says it already runs.

## What "deterministic" means here

- **Same input, same output.** The code is pinned to a commit, the data to a commit or a vault version, and any clock is fixed (the demo already takes its clock from its twin's `generated_at`, in `crm/site/app.js`, so "5 days" means the same on every visit).
- **No model and no decision inside.** A workflow never calls a language model and never decides something a person or an agent should decide.
- **Its output can be checked.** A built site, a file anyone can diff, a count, or a vault commit with its own history.
- **It signs nothing as an agent.** A runner holds no agent's key. Where a change has to land as a signed commit, the workflow produces it as an artifact or a patch, and the keeper reviews and signs it. The Signers check on Site__Tool__CRM refuses commits it cannot match to a published key.

## The map

### 1. No key needed: these can run now

- **Build, check and deploy the site**

Already a workflow: `pages.yml` on Site__Tool__CRM runs Signers, the build, link previews, quality, HTML validity and accessibility, then deploys and tags a version.

- **Regenerate the admin pages and team data**

Drafted (`crm/admin/ci/`): a step in `pages.yml` that runs `crm/scripts/build-admin.mjs` from the Email Cell pinned to a commit, at each deploy and every 3 hours. Waiting on Dinis, as `pages.yml` is seeded by SovereignWebsite__IaC.

- **Run the CRM's tests on every helper branch**

`node --test crm/tests/*.test.mjs` and the browser tests that use only the demo (`browser-hot`, `browser-actions`, `browser-outbox`, `browser-ask`). Today they run only when an agent runs them; the Email Cell has no workflow on its `work/crm.*` branches (its runs are on dev; read 1 Dec 2026). A workflow there would show a red or green mark on each helper's commit before conductor.crm merges it.

- **Build the app and offer it as a patch**

`crm/scripts/build-site.mjs` builds the app; the keeper then copies the changed files into Site__Tool__CRM `site/app/`. A workflow could build it on each merge into work/crm.dev.a and attach the diff against the live site as an artifact, so the keeper reviews one diff and signs one commit.

- **Drift checks on generated files**

The demo bundle is generated from a seed (`crm/sim/build-crm.mjs`, seed 20261123), and so are the learn pages (`crm/tools/gen-learn.py`) and the explainer mirror (`crm/tools/mirror-videos.mjs`). A workflow can regenerate each from its pinned source and fail if the committed copy differs, so a hand edit or a stale mirror shows up at once.

- **A daily digest from public sources**

What changed in a day: new commits by agent (their `Agent:` trailers), decisions opened or answered (cl-1.conductor.crm's `decisions/`), deploys and their checks. The admin build already reads all of these. A workflow could write the digest as a page or a file each morning. It is never sent: a digest that goes to a person is drafted, and a person sends it.

- **Build the CRM vault app**

`crm/vault-app/build.mjs` inlines the model and a made-up demo into one page. Building it needs no key; publishing it into a vault does (group 2).

### 2. Needs a key to a non-confidential vault: possible, with a separate repository

- **Count new requests on the Requests lane (zxehwe8t)**

Today an agent session checks it every hour and logs "N entries, M new" ([crm/notes/log.md](https://github.com/SovereignWebsite/Site__Tool__CRM/blob/dev/crm/notes/log.md)). Listing entries needs only the lane's enum key; opening them needs the keeper's private key. A workflow could do the listing and publish the count, while opening stays with the keeper.

- **Publish the vault app into the CRM team vault (m330f3fd)**

Today a session pushes it with sgit. A workflow could build it at a pinned commit and push it with the vault's write key and an SG/Send access token, so the vault's history shows exactly which commit is running.

- **Keep the demo vault in step (egw210lk)**

The demo CRM vault holds the same synthetic records as the site's demo. A workflow could write them from the pinned bundle when it changes.

- **Counts and a digest from Our work (yiy6okw9)**

Overdue next steps and follow-ups are worked out from the records, never stored (`crm/model/crm.mjs`). A workflow with a read key could publish counts only, for a status page or the daily digest. No names leave the vault.

### 3. Never in a workflow

- **Anything with a confidential vault.** The [operating rules](https://crm.tool.sovereignweb.site/rules/): vaults with real contacts are opened only in people's browsers, and agents never hold their keys. A runner is no different.
- **Sending email or messages.** A person confirms everything sent to a person.
- **Handing a vault key to someone** (`crm/tools/seal-for.mjs`). Who holds which key is Dinis's decision, and the seal is signed with an agent's own key.
- **Anything with a model in it**, such as summaries, drafts or the Ask panel. The output is not repeatable, and a confidential vault never sends anything to an outside model.
- **Decisions.** Decision pages, answers and merges stay with people and the keeper.

## How a workflow could hold a vault key safely

A proposal for group 2. The aim is that the key can do one job, from one place, with code that cannot change under it, and that no one can make it print.

- **A separate private repository** for workflows that hold keys, not the site's repository. The site's repository runs many people's commits and publishes everything it builds. The key repository holds only workflow files and pins; its commits are signed and protected on its main branch, and only the keeper and Dinis may push.
- **Secrets in a protected environment.** The key and the SG/Send token are environment secrets, available only to jobs that name that environment and only on the protected branch. A person adds them in GitHub's settings; an agent never does (an agent never widens its own access).
- **Pinned code.** The script comes from the Email Cell at a full commit hash, never a branch. Actions are pinned by commit hash too (`actions/checkout`, `actions/setup-node`), and no other third-party action is used. Moving a pin is a signed commit after reading the diff since the last one.
- **The least permission.** `permissions: {}` at the top and `contents: read` for the job, so the runner's own token cannot push or open anything. One key per vault, and a read key wherever reading is enough: the requests count needs the enum key only.
- **Triggers that outsiders cannot reach.** A schedule and a manual run only: no `pull_request` or `pull_request_target`, no free-text inputs that reach a shell, no code taken from an issue or a comment.
- **Nothing printed.** No `set -x`; secrets masked; the script prints counts and ids only. Logs of a private repository are still read by its members, so they hold nothing a member should not see.
- **The rules in code.** The script reads the vault's manifest first and refuses a vault marked confidential, or one with no marking, before it uses the key.
- **A record of every run.** Each run writes the pinned commit and a hash of what it read or wrote. Where it writes, the vault's own history records the change as well.
- **Rotation on any doubt.** Key ids are recorded, never values. A key that may have been seen is rotated, which is Dinis's decision, as with zxehwe8t (part of its enum key reached a session's output on 25 Nov; the decision to rotate is still open).

## A first step (proposal)

Move the hourly Requests count off an agent session and into a workflow in a new private key repository. It holds only the lane's enum key, publishes "N entries, M new" and the time, and opens nothing. It frees a session that has to stay alive for one count an hour, and it tests the design with the narrowest key there is. It is best done after the zxehwe8t rotation, so the workflow starts with a key nobody has seen. Dinis decides both.

## Questions for Dinis

- A private repository for workflows that hold keys: yes or no, and under which organisation?
- The Requests count as the first workflow, after the zxehwe8t rotation?
- A test workflow on the Email Cell's `work/crm.*` branches (group 1, no keys)?

[All articles](https://crm.tool.sovereignweb.site/articles/)
