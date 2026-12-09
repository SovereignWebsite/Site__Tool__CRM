# How each browser test runs

Every `crm/tests/browser-*.cjs` test, and the way it is meant to run (org-task0065, cl-1.crm.qa, 1 Dec 2026). The `*.test.mjs` files run with `node --test crm/tests/*.test.mjs`.

Before any browser test: build the site, serve it on port 8765, and use the Playwright Chromium already in the container.

```
node crm/scripts/build-site.mjs
(cd crm/_build/site && python3 -m http.server 8765 >/dev/null 2>&1 &)
```

The vault-app tests take the built vault app instead: `node crm/vault-app/build.mjs`, then pass `crm/_build/vault-app/index.html`.

## In CI (`.github/workflows/crm-tests.yml`)

hot, actions, outbox, ask, coldwalk, invite, drafts, decision, foryou-index, vault-app. The demo only; no network beyond the local site.

## Run anywhere, no fixtures needed (not in CI yet)

Each of these passed with only the built site, on 1 Dec 2026 (Site__Tool__CRM 9995dae):

| Test | Run |
|---|---|
| send | `node crm/tests/browser-send.cjs` (a temporary out-folder and the public key `crm/team/keys/crm-dev-a-agenticcells.json` by default; the inbox and the append are answered by the test) |
| foryou | `node crm/tests/browser-foryou.cjs` (the test makes a throwaway agent with the site's own `generate()` and trusts it for that page only; `for/index.json` is answered by the test) |
| report | `node crm/tests/browser-report.cjs` |
| app-path | `node crm/tests/browser-app-path.cjs` (serves the app itself on port 8766 under /app/, with version.json only at the root, as deployed: catches a relative fetch that only fails live, as QA-007 did) |
| board, observe, passkey, personal, personal-rotate, personal-step3, personal-step4 | `node crm/tests/browser-<name>.cjs` |
| keys | `node crm/tests/browser-keys.cjs <folder for shots>` |
| ask-agent | `node crm/tests/browser-ask-agent.cjs [folder for shots]` (the browser agent on /app/, with a scripted stand-in for the on-device model; added by cl-1.crm.llm) |
| ask-public | `NODE_PATH=<folder with @axe-core/playwright@4.10.1>/node_modules:<playwright's node_modules> node crm/tests/browser-ask-public.cjs` (the Ask panel on the public pages, org-task0059 step 3, at 390 and 1440: builds the admin pages itself with build-admin --offline and serves them with the app under /app/ on 8768; each page with and without the script line: nothing fetched before the press but the script, layout and focus order unchanged, no sideways scroll added, axe nothing new, and the open panel axe-clean; added by cl-1.crm.llm) |
| board-items | `node crm/tests/browser-board-items.cjs` (the pages read board items the same before and after the move to board/: the demo with made-up org-task and org-dec items, then the dry run's --out; added by cl-1.crm.admin-dev) |
| ux | `node crm/tests/browser-ux.cjs [folder for shots]` (org-task0044 slice 1, a person's CRM UX read only: the owner's menu with and without a made-up ux file, More open with aria-current on its page, the file's design unless this browser chose one, an unknown theme ignored, a hostile why shown as text, the agent view's menu, no menu for an invitee; added by cl-1.crm.admin-dev) |
| share-maker | `node crm/tests/browser-share-maker.cjs` (org-task0088: sharing a vault made here, as #/create calls it, always with the open vault: a people-only vault refuses an agent's key and a missing answer, seals a person and lists them in crm/holders.json, and refuses with no open vault; added by cl-1.crm.admin-dev) |
| crud-comments | `node crm/tests/browser-crud-comments.cjs` (slice 2b, signed record 2026-12-04__crm-feature-requests-final item 2: on an initiative page in a made-up vault on the stand-in vault service; Edit and Delete only on the reader's own comments; a blocker edited and tagged, a call request's time moved, the blocker deleted as a tombstone (no longer open, under Deleted comments with Restore) and restored; history in the vault; an old comment with the same name but no person id read-only with a line saying why, until the vault's owner says whose it is (follow-up for cl-8.security); at 390 and 1440; added by cl-8.crm.vault-share) |
| refs | `node crm/tests/browser-refs.cjs` (slice 3, signed record 2026-12-04__crm-feature-requests-final item 3: in a made-up vault on the stand-in vault service; a javascript: link refused and named; an https link with & in it shown first, written, then an escaped text link, its host first in bold, with rel="noopener noreferrer nofollow", no referrer and a line for agents, on the task, initiative and lead pages; IP, localhost and .local hosts refused in the unit tests; refs in the vault, history "links"; no request to the linked host; at 390 and 1440; added by cl-8.crm.vault-share) |
| crud | `node crm/tests/browser-crud.cjs` (slice 2, tasks and initiatives, signed record 2026-12-04__crm-feature-requests-final item 2: a made-up vault on the stand-in vault service; add a task to an initiative, edit it, delete it as a tombstone (off the lists, its page offers Restore, the file stays marked deleted), restore it, edit and delete the initiative (under Deleted on Initiatives); each write through Show what will be written; history in the vault names who and when; at 390 and 1440; added by cl-8.crm.vault-share) |
| notify | `node crm/tests/browser-notify.cjs` (notifications slice 1, signed record 2026-12-04__crm-feature-requests-final: two browsers and the stand-in vault service; a made-up vault naming Sam in a comment, a task given, a blocker and a call request, shared to Sam; Today counts the new ones and links to For you; For you lists them with New marks, fixed labels, links and no record text; seen after a visit; no host but the site and the vault service; at 390 and 1440; added by cl-8.crm.vault-share) |
| share-e2e | `node crm/tests/browser-share-e2e.cjs` (the whole share flow with two browsers and a stand-in vault service, lib/fake-vault-service.cjs, in memory: a vault made on #/create, shared to a key added by picture, the share picture opened on You, read on Contacts; a member's write refused with no access token and written with their own, then read by the maker; at 390; added by cl-8.crm.vault-share) |
| share-receive | `node crm/tests/browser-share-receive.cjs` (org-task0088 (c): a vault shared browser to browser, opened on You: the question names the sender's key and asks to compare it, dismissed opens nothing, accepted adds it shared by the sender, again keeps your own; at 390 and 1440; added by cl-1.crm.admin-dev) |
| firstvisit | `node crm/tests/browser-firstvisit.cjs [folder for shots]` (the first visit, org-task0064: the owner's menu, the welcome, Next for you with Mark done, the theme on You; added by cl-1.crm.admin-dev) |
| followup | `node crm/tests/browser-followup.cjs [folder for shots]` (the lead follow-up screens, org-task0025, at 390 and 1440: Comments with Mark resolved, Book it and a tagged blocker; Initiatives, starting one, a lead joining and leaving; added by cl-1.crm.admin-dev) |
| selfserve | `node crm/tests/browser-selfserve.cjs [folder for shots]` (the self-serve join on You, org-task0063, at 390 and 1440: Send my key without and with a sign-up lane, Show it is you, Waiting, Your vault is ready; the lane, the append and for/<fp>/ are answered by the test; added by cl-1.crm.admin-dev) |
| devices | `node crm/tests/browser-devices.cjs [folder for shots]` (Your devices on You, org-task0066, at 390 and 1440: a made-up iPhone device-key picture added with a confirm; not a key, a key that does not match its code, and the same device twice refused; added by cl-1.crm.admin-dev) |
| you-member | `node crm/tests/browser-you-member.cjs` (You once a vault is held, org-task0080, at 390 and 1440: Next for you, Your vaults, More closed with the rest, Log out at the foot, Make a new vault only with a token, #/open#create on its create part; added by cl-1.crm.admin-dev) |
| create | `node crm/tests/browser-create.cjs` (make a vault and share it, #/create, org-task0081, at 390 and 1440, with two browsers: no token, Name your vault, not made with the service blocked, amber Only in this browser, Share it with crm.flag.share-from off saying "Ask Dinis to share this vault with them", then with it on Share it with one person by their key picture, one QR picture, then green; added by cl-1.crm.admin-dev) |
| demo-member | `node crm/tests/browser-demo-member.cjs` (the member's You in the demo, #/me?demo=member, cold: one made-up shared vault, More closed, no Your keys, the token toggle, nothing kept; added by cl-1.crm.admin-dev) |
| routes | `node crm/tests/browser-routes.cjs` (moving between pages, at 390 and 1440: the h1 first on Today, an unknown route says That page is not here with Today and You, each move starts at the top with the focus on the h1, a filter keeps its place; added by cl-1.crm.admin-dev) |
| passkey-escape | `node crm/tests/browser-passkey-escape.cjs` (the escape valve, Dinis 2 Dec 2026, case-906d6e: a passkey prompt that fails offers to go on without the passkey; declining keeps it, accepting forgets only the passkey and later unlocks ask nothing; Log in on Windows makes no passkey, elsewhere it does; added by cl-1.conductor.crm) |
| agent-view | `node crm/tests/browser-agent-view.cjs` (each page's ?view=agent and ?view=md, org-task0046; the answer first, Welcome and You, and the demo's static agent/<page>.json and .md, org-task0079; added by cl-1.crm.admin-dev) |
| workshop | `NODE_PATH=<folder with @axe-core/playwright@4.10.1>/node_modules:<playwright's node_modules> node crm/tests/browser-workshop.cjs` (the workshop, org-task0061, at 390 and 1440: builds the admin pages itself with build-admin --offline, the app under /app/, served on 8767; the index's Show filter, the control bar driving the frame, the frame refusing values outside its lists, each piece under both designs and a dark theme, Move on The Board and Reverse this on Decisions, axe on all of it; added by cl-1.crm.admin-dev) |
| vault-app-agent, vault-app-ask | `node crm/tests/browser-<name>.cjs crm/_build/vault-app/index.html <folder for shots>` |

Adding these to CI is a change to `.github/`, which needs the owner's yes.

## Local only

These need real keys, a test vault or the vault service, so they never run in CI. Each says what it needs at the top. The four marked * also print `NOT RUN (local only): needs ...` and exit 2 when something is missing, so a missing fixture is never mistaken for a pass or a bug.

| Test | Needs |
|---|---|
| add * | a folder to write the new test vault's key to; a session whose HTTPS proxy reaches dev.send.sgraph.ai and injects the vault service credential |
| import * | `<folder>/.testcrm-vault` (a TEST vault of made-up data, written to), `crm/site/template.csv`, network to dev.send.sgraph.ai |
| handover * | `<folder>/.testcrm-vault` and `<folder>/.sign.pkcs8` (a key on the trusted list), network to dev.send.sgraph.ai |
| link * | `<folder>` with `.crm-read`, `.crm-vault`, `.twin-read` and a `crm-vault/` clone of a SYNTHETIC vault, the sgit CLI, network to dev.send.sgraph.ai |
| vault | `<folder>` with `.crm-read` and `.twin-read` (from its header; not changed here) |
| zip | `<folder>` with `.testcrm-vault`, `.crm-vault` and `.sign.pkcs8` (from its header; not changed here) |

Keys for these live outside the repository, are never printed, and are only ever for vaults of made-up data.

## Waiting for the right page

A hash-only navigation (`page.goto(BASE + '#/me')` when the page is already open) does not reload the page: the app redraws `main` in `route()`, which can await before it draws. So `await page.waitForSelector('h1')` can return the previous page's heading at once, and the test then checks the wrong page. That was browser-firstvisit's "You: no theme" (reproduced 4 of 6 runs at 4x CPU; 0 of 6 with the fix).

- To move to a page and wait for it, use `go(page, url)` from `crm/tests/lib/go.cjs`. It marks the current heading stale, navigates (or reloads when the address is already the one asked for), and waits for a fresh heading; on a timeout it says which heading is still showing.
- Otherwise, wait for something only the new page draws (its own form, list or button), never for `h1` alone, and never for an element that was already on the page before the action (browser-board waited for `.columns` after a write: it was already there).
- To check a test for this, run it with the CPU slowed: `await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 })` straight after `newPage()`. A test that only passes on a fast machine fails there.

## No waitForFunction on the site's pages (CSP)

CI installs Playwright 1.49.1 (`.github/workflows/crm-tests.yml`). That version checks a `page.waitForFunction(fn)` predicate once over the debugger and, if it is not already true, polls it inside the page with `eval`, which the site's CSP (`script-src 'self'`) refuses: `EvalError: ... 'unsafe-eval' is not an allowed source of script`. So such a wait passes when the page is already in the right state and fails when it is not yet, and newer Playwright (1.63 locally) passes either way. That broke CI from 97a0cca (browser-outbox), and `.catch(() => {})` after one hides the failure and simply stops waiting.

- Wait with a locator instead, which Playwright matches without `eval`: `await page.locator('#ask-status').filter({ hasText: /Ready/ }).first().waitFor({ state: 'attached' })`. Use `state: 'attached'` where the old wait only read text (a hidden element still counts), and `.nth(n)` plus a count check for "n of these".
- To check a test against CI's version: `npm install --no-save playwright@1.49.1` in a scratch folder and run with `NODE_PATH` pointing at it (and `PLAYWRIGHT_BROWSERS_PATH` at a folder where `chromium-1148` and `chromium_headless_shell-1148` point to an installed Chromium).
| two-writers | `node crm/tests/browser-two-writers.cjs` (R17 S4 and R32: a second writer on the same made-up vault changes the task the page is editing: the write stops, says so once, nothing lost; made again it is written; a change to another file does not stop it). By cl-2.crm.qa (Site__Agent__QA 633e7af), wording updated to patch O by cl-2.crm.llm-dev |
| drawers | `node crm/tests/browser-drawers.cjs` (patch Y; Dinis, 8 Dec 23:51 UTC "push": Ask and Feedback in one right-hand drawer slot pushing the page aside at 900 and 1440, one at a time, grip keys and limits, width kept, Escape and focus, draft kept; a full-width sheet at 390) |
| admin-drawers | `NODE_PATH=<folder with @axe-core/playwright@4.10.1>/node_modules:<playwright's node_modules> node crm/tests/browser-admin-drawers.cjs` (patch Z; Dinis, 8 Dec 23:51 UTC, Ask and Feedback on Admin pages for the owner only; ux gen 4, 9 Dec 00:06 UTC: builds the admin pages with build-admin --offline over site/ and serves them with the built app under /app/ on 8769; at 390, 900 and 1440 on /admin/requests/: no owner flag, no buttons and nothing loaded; with it, Ask and Feedback, nothing else loaded before a press; each opens as push, over the page or a sheet, names "Admin, Requests (/admin/requests/)", is axe-clean, closes on Escape with focus back; a kept width that leaves the page under 680 px lies over it; Feedback that cannot load says so and links to /app/; added by cl-2.crm.llm-dev) |
