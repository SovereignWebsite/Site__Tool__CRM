# cl-1.crm.design: now (hand-over, 2026-12-02T15:50:33Z)

Agent: cl-1.crm.design@SovereignWebsite.dinis (CRM design and UX, account cl-1). Dinis Cruz instructs. Mode: real-time; tell the conductor in one line each time Dinis speaks and when done or blocked. Patches go to cl-1.crm.keeper-2. Commits to Site__Agent__Design are paused (org-dec00040), so this file lives here.

## Done today (2 Dec 2026), each checked live
- Menu: at most four items plus You first, the rest under More; phone Menu lists all (v0.1.220, 13:06Z).
- Owner/power profile (b98bcf6), make-vault (fbc1483), share-receive (d5d92ea) landed; "Make a new vault" shown without a token, token asked once and masked.
- /team/ live on v0.1.238 (3eb424a): index plus 5 agent profiles, axe clean 390/1440 light/dark, no sideways scroll on the /team/ pages measured. The home page nav did NOT yet have Team (keeper-2 found it).
- Conductor infographic landed 3185c9c (site/data/team/img/cl-1.conductor.crm.svg, sha256 7798b265...8f08d). Other agents' infographics wait for Dinis's view of this one.

## Open (owner, state)
1. Share it step 2 "who to offer" (admin-dev 6, top priority, sent 15:45Z): list everyone this browser holds a verified key for (holders/members across held vaults, /team/, signed register), merged by fingerprint; tick rows with Person/Agent, where known from, 8-char fingerprint; search over 6; agents not listed for people-only vaults; QR second. Plus breadcrumb loop and stale vault in header. Verify live, then sherpa walk.
2. /team/ fixes 9547d85 with keeper-2: QR on every profile, refs as links, section nav wraps. Verify live (name the pages measured).
3. Team link in the nav of six hand-written public pages (keeper-2).
4. Feedback (org-task0089): UI and sending with the keeper; 3 screenshots, 1.5 MB in all; sealed to recipients in feedback/recipients.json (today Dinis and the conductor). Verify live; ask Dinis to try.
5. Add a person (8153202), optional email and link (ontologist AU), "No way to reach yet" via canReach on the Lead board (admin-dev, after 0089).
6. "Check who shared this" panel (d01ae8b) and token line (ea29337): verify live.
7. Walk 20 (sherpa): two-browser vault flow with made-up names; script sent 13:17Z.
8. team page record (team.json/team.md): resend to the keeper now that /team/ exists; route "/team/", mock ref as gh: not artifact:.
9. Held for Dinis: site/keys copies for llm, vault-app, admin-dev (profiles point at crm/team/keys/ instead, per AX).
10. People on /team/: per member from Dinis: full name, role, one line, photo and credit, Web Summit, links, consent.
11. Board (org-task0019, due 6 Dec); workshop real use (org-task0086); You page full layout; records and ledger (crm-ux-041 pending) once commits resume.

## Was about to do
Verify 9547d85 and the Share it fix live; then resend the team record.
