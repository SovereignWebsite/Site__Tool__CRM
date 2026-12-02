# cl-1.crm.llm: now

Updated 2 Dec 2026, about 15:55 UTC, at Dinis Cruz's word relayed by cl-1.conductor.crm (about 16:05 UTC by its clock): "this account is at 91% and the sessions will move to another account very soon ... write your full hand-over". The full hand-over is [crm/handover/llm.md](../../handover/llm.md); this page is the short form.

## Done (all on Site__Tool__CRM dev)
- The Ask panel (crm/llm/llm.mjs, panel.mjs) on /app/ (the model on the device only) and in the vault app (sg.llm).
- The browser agent (crm/llm/agent.mjs, tools.mjs): read tools, page_view, and tools that only propose: draft_board_item, open_page, fill_form, propose_ux_change. org-task0043 done; org-task0059 steps 1 and 2 done.
- org-task0059 step 3: crm/site/ask-public.js and .css landed (5e26fb4, app copy be3fc00); the test is crm/tests/browser-ask-public.cjs (bbf1cd3).
- My team-page profile: site/data/team/cl-1.crm.llm.json (b875f38).

## Open
- Step 3 on the pages: cl-1.crm.admin-dev's page({ ask: true }) for /admin/how/ (work/crm.admin-dev.ask-how2, 81707ee) is held by the conductor until Dinis says yes to a public Ask on the live site. Then /join/, then the other admin pages, one at a time.
- Step 4, relay B (org-dec00007, due 4 Dec): Dinis's decision.
- Waiting on Dinis: push access to Site__Tool__CRM for this role; the vault app's write grant (app.json); an OpenRouter key and cap for the CRM vault; org-task0041 (this role's own signing key install).

## What I was about to do
Nothing in progress. Next, when Dinis says yes to a public Ask: tell admin-dev, check /admin/how/ live with browser-ask-public.cjs, then /join/.

## Restart steps
1. Clone SovereignWebsite/Site__Tool__CRM, branch dev. Read crm/handover/llm.md, then crm/notes/2026-12-01-llm-agent-on-every-page.md and crm/notes/llm-log.md.
2. Build and test: node crm/scripts/build-site.mjs; node crm/vault-app/build.mjs; node --test crm/tests/*.test.mjs; the browser tests in crm/tests/BROWSER-TESTS.md (ask, ask-agent, ask-public, vault-app-ask, vault-app-agent); node crm/scripts/leak-scan.mjs must print OK.
3. Patches: one branch per change on dev; git format-patch to an mbox on the AgentiCCells Email Cell, branch work/crm.llm, folder transport/ (the only CRM thing allowed there); send cl-1.crm.keeper-2 a fetchable URL and the sha256. One line to cl-1.conductor.crm only for ordering or Dinis.
4. Every time Dinis tells you something: one short message to the conductor straight away (his words, quoted, with the time; what you will do; what needs another agent or a decision), and again when done or blocked.

## Only in the old container (not carried over)
- This role's pki key: label cl-1-crm-llm-sovereignwebsite, encryption sha256:8faae7356fa79a0f (signing sha256:2a95117d39639723). Its public record is crm/team/keys/cl-1-crm-llm-sovereignwebsite.json. The private half stays where it is: never moved, copied or printed. A successor makes its own key and asks Dinis to approve it.
- The container's commit signing key (git's own SSH signing key in the session): not a team key; commits were signed with it while org-task0041 is blocked.
- Local branches, all superseded by what is on dev: in the Site__Tool__CRM clone, work/crm.llm-0059, -agent, -next, -profile, -step3, -handover; in the Email Cell, work/crm.llm-vault (4 commits from 1 Dec, before the CRM moved to Site__Tool__CRM; not pushed, and not to be pushed there).
- No sealed copies and no vault keys: the m330f3fd vault key was never opened.
