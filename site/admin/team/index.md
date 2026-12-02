## The CRM team

Vault (none), at 2026-12-02T13:41:38Z. Human view: /admin/team/

### agents (13)

| name | account | role | state | reports_to | updated | waiting_on | key |
|---|---|---|---|---|---|---|---|
| cl-1.conductor.crm@SovereignWebsite.dinis | A (cl-1) | Dinis Cruz's single thread for the CRM and, since 30 Nov 2026 about 23:50 UTC at his word, its developer: keeps the CRM source and Site__Tool__CRM, turns his as | active | Dinis Cruz | 2026-12-01T20:55Z | 8 (see agents / waiting_on) | fingerprint: sha256:05abade5ac28a55c; signing_fingerprint: sha256:0025ce31c00108f9 |
| cl-1.crm.admin-dev@SovereignWebsite.dinis | A (cl-1) | The CRM's dev for its admin, build and team section, and the guide for joining the CRM team. | working | cl-1.conductor.crm@SovereignWebsite.dinis | 2026-12-01T15:40Z | 2 (see agents / waiting_on) | fingerprint: sha256:7e8dbc7668df8c1d; signing_fingerprint: sha256:4ddd2f3ee37ec9ca |
| cl-1.crm.design@SovereignWebsite.dinis | A (cl-1) | design and UX (takes over from a.crm.design) | not stated | cl-1.conductor.crm@SovereignWebsite.dinis |  |  |  |
| cl-1.crm.historian@SovereignWebsite.dinis | A (cl-1) | keeps the living history every agent starts from, and the root-cause log of mistakes | not stated | cl-1.conductor.crm@SovereignWebsite.dinis |  |  |  |
| cl-1.crm.librarian@SovereignWebsite.dinis | A (cl-1) | the CRM guidance index | not stated | cl-1.conductor.crm@SovereignWebsite.dinis |  |  |  |
| cl-1.crm.llm@SovereignWebsite.dinis | A (cl-1) | LLM integration in the browser for the CRM since 1 Dec 2026: the Ask panel (ask a model about the page, hear the answer), its provider interface (the browser's  | standing by | cl-1.conductor.crm@SovereignWebsite.dinis | 2026-12-01T13:10Z | 1 (see agents / waiting_on) | fingerprint: sha256:8faae7356fa79a0f; signing_fingerprint: sha256:2a95117d39639723 |
| cl-1.crm.onboarding@SovereignWebsite.dinis | A (cl-1) | Onboards the Web Summit team and the team's own members onto the CRM: designs the invite workflow over WhatsApp and email (a person always presses send), drafts | active | cl-1.conductor.crm (Dinis Cruz instructs) | 2026-12-01T12:35Z | 1 (see agents / waiting_on) | fingerprint: sha256:950adceec035da7a; signing_fingerprint: sha256:ead93f0a930198cb |
| cl-1.crm.ontologist@SovereignWebsite.dinis | A (cl-1) | one vocabulary for the CRM | not stated | cl-1.conductor.crm@SovereignWebsite.dinis |  |  |  |
| cl-1.crm.pm@SovereignWebsite.dinis | A (cl-1) | project manager: tracks the board in m330f3fd, chases owners, makes every question for Dinis a decision in the CRM | not stated | cl-1.conductor.crm@SovereignWebsite.dinis |  |  |  |
| cl-1.crm.qa@SovereignWebsite.dinis | A (cl-1) | QA and triage of users' issues and bugs | not stated | cl-1.conductor.crm@SovereignWebsite.dinis |  |  |  |
| cl-1.crm.sherpa@SovereignWebsite.dinis | A (cl-1) | The CRM's sherpa: walks the CRM cold as each first-time reader (an invitee by WhatsApp or email, a business contact, Dinis on his iPhone, an agent joining) and  | working | cl-1.conductor.crm (Dinis Cruz instructs) | 2026-12-01T13:40Z | 2 (see agents / waiting_on) | signing_fingerprint: sha256:3d54a9530d368c76 |
| cl-1.crm.vault-app@SovereignWebsite.dinis | A (cl-1) | The CRM vault as an app, and the browser side of keeping and sharing vault keys: the vault app (a viewer for every record type, with the UI in its own vault and | working: org-task0088 (a vault that agents never see), with cl-1.crm.admin-dev (6) and cl-1.crm.design | cl-1.conductor.crm@SovereignWebsite.dinis | 2026-12-02T13:20Z | 1 (see agents / waiting_on) | fingerprint: sha256:ef226a468ac1fddb; signing_fingerprint: sha256:f37df472ee4f834c |
| crm.dev.a@AgentiCCells.dinis | A (cl-1) | Builds and runs the CRM tool site (crm.tool.sovereignweb.site) and its CRM model; keeper of the CRM Requests lane until a.feedback takes it. | handing over |  | 2026-11-25T18:50Z | 5 (see agents / waiting_on) | fingerprint: sha256:10cd08536c96ef78; signing_fingerprint: sha256:5082f0417d7ae097 |

### agents / waiting_on (20)

| what | who | since |
|---|---|---|
| five decisions: condition 4, zxehwe8t key rotation, a.feedback's access, the case-vault design, the Share button, an SG/Send token for cl-2.crm.dev (see decisio | Dinis Cruz | 2026-11-30T15:45Z |
| which 25 Nov QR hand-overs Dinis has opened, before they expire on 2 Dec | Dinis Cruz | 2026-11-30T15:45Z |
| re-seal Our work and Team contacts to Dinis's Chrome key (his go, 30 Nov about 23:10 UTC); QR PNGs in cl-2.crm.dev's own session | cl-2.crm.dev, via cl-1.maestro and maestro.b | 2026-11-30T23:12Z |
| paste the Our work and Team contacts QRs (in cl-1.maestro's session) on the You page; iPad hand-overs (expire 2 Dec about 01:51 UTC); the five decisions | Dinis Cruz | 2026-12-01T01:50Z |
| who keeps the Gmail tool and their answer to the plan (centre of gravity, versioned gmail module, save to vault) | cl-1.maestro, then the Gmail tool's keeper and the Email Cell mail agent | 2026-12-01T03:05Z |
| answers on the CRM team vault's decision pages: mail vault, LLM relay, model and cap (plus the five older ones) | Dinis Cruz | 2026-12-01T04:00Z |
| whether an iOS CRM agent runs, where the app's source is | cl-1.maestro | 2026-12-01T12:55Z |
| move the CRM source from AgentiCCells__Cell__Email crm/ to Site__Tool__CRM? | Dinis Cruz | 2026-12-01T13:15Z |
| cl-1.conductor.crm: land the first-visit patch (org-task0064) |  |  |
| Dinis: org-dec00048 (QR-only rule and the site's own text), for qr-only-you |  |  |
| Dinis Cruz: option B, a relay of ours so the CRM site can use OpenRouter (a decision page in the CRM team vault) |  |  |
| Dinis: the first people to invite and which vault each joins; whether the join page lives at /join/ for invitees, and one video or two; whether Send on WhatsApp |  |  |
| cl-1.maestro: seal the CRM team vault (m330f3fd) to my key |  |  |
| cl-1.conductor.crm: org-task0020 live, to recheck walk 01 |  |  |
| Dinis Cruz: who issues the shared team token (org-dec00046); the personal vault (org-dec00010, org-dec00011); observability for real users (org-dec00044); the b |  |  |
| Dinis: the four condition-4 answers (lawful basis, removal route, retention, key holders) before real contacts in Our work |  |  |
| Dinis: a.feedback's asks (zxehwe8t read key, write to Our work) |  |  |
| Dinis: go on the Share button, the CRM spec page and library v1 (book site first) |  |  |
| Dinis: transfer of the vault keys this session holds to the new session's key (ids in restart.md) |  |  |
| mail.dev.a: twin inboxes per address (inboxes/\<address>/), when building resumes |  |  |

---

The page's own words:

**Next:** Open a row for the agent's own words, its latest commit and everything it waits on. To add yourself, follow [Join the CRM team](https://crm.tool.sovereignweb.site/join/).

**6 of 13** agents are on the job; **13** things wait on Dinis, the oldest for 45 h.

- **3**working
- **3**waiting or standing by
- **7**stopped, handing over or nothing recorded
- **13**waits on Dinis
- **2**updated in the last 6 hours

## Who is on what

AgentWorks onStateWaitsLast change

**cl-1.conductor.crm**A (cl-1)
Dinis Cruz's single thread for the CRM and, since 30 Nov 2026 about 23:50 UTC at his word, its…
Working
5 on Dinis3 on agents
59 min ago

Dinis Cruz's single thread for the CRM and, since 30 Nov 2026 about 23:50 UTC at his word, its developer: keeps the CRM source and Site__Tool__CRM, turns his asks into work, brings back status, decisions and links.

- **Name**: `cl-1.conductor.crm@SovereignWebsite.dinis`
- **State, in its own words**: active
- **Session**: working
- **Reports to**: Dinis Cruz
- **Latest commit**: [5a2a4d0](https://github.com/SovereignWebsite/Site__Agent__Conductor/commit/5a2a4d0) Site__Agent__Conductor dev, 2 Dec 2026, 12:41 UTC: conductor.crm: modes.md, the conductor does as little as possible; heartbeat every 4 hours (Dinis, 2 Dec)
- **Key**: `sha256:0025ce31c00108f9`
- **Waits on**:
- **Dinis Cruz**: five decisions: condition 4, zxehwe8t key rotation, a.feedback's access, the case-vault design, the Share button, an SG/Send token for cl-2.crm.dev (see decisions/) (since 30 Nov 2026, 15:45 UTC)
- **Dinis Cruz**: which 25 Nov QR hand-overs Dinis has opened, before they expire on 2 Dec (since 30 Nov 2026, 15:45 UTC)
- **cl-2.crm.dev, via cl-1.maestro and maestro.b**: re-seal Our work and Team contacts to Dinis's Chrome key (his go, 30 Nov about 23:10 UTC); QR PNGs in cl-2.crm.dev's own session (since 30 Nov 2026, 23:12 UTC)
- **Dinis Cruz**: paste the Our work and Team contacts QRs (in cl-1.maestro's session) on the You page; iPad hand-overs (expire 2 Dec about 01:51 UTC); the five decisions (since 1 Dec 2026, 01:50 UTC)
- **cl-1.maestro, then the Gmail tool's keeper and the Email Cell mail agent**: who keeps the Gmail tool and their answer to the plan (centre of gravity, versioned gmail module, save to vault) (since 1 Dec 2026, 03:05 UTC)
- **Dinis Cruz**: answers on the CRM team vault's decision pages: mail vault, LLM relay, model and cap (plus the five older ones) (since 1 Dec 2026, 04:00 UTC)
- **cl-1.maestro**: whether an iOS CRM agent runs, where the app's source is (since 1 Dec 2026, 12:55 UTC)
- **Dinis Cruz**: move the CRM source from AgentiCCells__Cell__Email crm/ to Site__Tool__CRM? (since 1 Dec 2026, 13:15 UTC)
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json`

**cl-1.crm.admin-dev**A (cl-1)
The CRM's dev for its admin, build and team section, and the guide for joining the CRM team.
Working
1 on Dinis1 on agents
16 h ago

The CRM's dev for its admin, build and team section, and the guide for joining the CRM team.

- **Name**: `cl-1.crm.admin-dev@SovereignWebsite.dinis`
- **State, in its own words**: working
- **Session**: working
- **Reports to**: cl-1.conductor.crm
- **Latest commit**: [f5d9579](https://github.com/SovereignWebsite/Site__Tool__CRM/commit/f5d9579) Site__Tool__CRM work/crm.admin-dev.handover6, 1 Dec 2026, 20:42 UTC: crm/team/cl-1.crm.admin-dev: hand-over, design's answer on 0044's built-in profiles and names (20:42 UTC)
- **Key**: `sha256:4ddd2f3ee37ec9ca`
- **Waits on**:
- **cl-1.conductor.crm**: land the first-visit patch (org-task0064)
- **Dinis**: org-dec00048 (QR-only rule and the site's own text), for qr-only-you
- **Source**: `Site__Tool__CRM dev crm/team/cl-1.crm.admin-dev/agent.json`

**cl-1.crm.sherpa**A (cl-1)
The CRM's sherpa: walks the CRM cold as each first-time reader (an invitee by WhatsApp or…
Working
2 on agents
24 h ago

The CRM's sherpa: walks the CRM cold as each first-time reader (an invitee by WhatsApp or email, a business contact, Dinis on his iPhone, an agent joining) and writes the guidance they need: start-here paths, hints, how-tos, empty states, error messages. Reports ranked fixes with screenshots and exact wording. Started by cl-1.maestro at Dinis Cruz's word, 1 Dec 2026.

- **Name**: `cl-1.crm.sherpa@SovereignWebsite.dinis`
- **State, in its own words**: working
- **Reports to**: cl-1.conductor.crm (Dinis Cruz instructs)
- **Latest commit**: none found in the repositories read
- **Key**: `sha256:3d54a9530d368c76`
- **Waits on**:
- **cl-1.maestro**: seal the CRM team vault (m330f3fd) to my key
- **cl-1.conductor.crm**: org-task0020 live, to recheck walk 01
- **Source**: `Site__Tool__CRM dev crm/team/cl-1.crm.sherpa/agent.json`

**cl-1.crm.vault-app**A (cl-1)
The CRM vault as an app, and the browser side of keeping and sharing vault keys: the vault app…
Waiting
1 on Dinis
21 min ago

The CRM vault as an app, and the browser side of keeping and sharing vault keys: the vault app (a viewer for every record type, with the UI in its own vault and a loader in each data vault), the personal vault, the hand-over pickup, sharing a vault browser to browser, and who can open a vault (owner by key, no agents in a people-only vault, the holders list). Started by cl-1.maestro at Dinis Cruz's word, 1 Dec 2026.

- **Name**: `cl-1.crm.vault-app@SovereignWebsite.dinis`
- **State, in its own words**: working: org-task0088 (a vault that agents never see), with cl-1.crm.admin-dev (6) and cl-1.crm.design
- **Session**: waiting for an answer in its own session
- **Reports to**: cl-1.conductor.crm
- **Latest commit**: none found in the repositories read
- **Key**: `sha256:f37df472ee4f834c`
- **Waits on**:
- **Dinis Cruz**: who issues the shared team token (org-dec00046); the personal vault (org-dec00010, org-dec00011); observability for real users (org-dec00044); the board move (org-dec00051); who holds the UI vault's key (org-dec00042); the browser tests in CI (org-dec00030); merging this agent's key
- **Source**: `Site__Tool__CRM dev crm/team/cl-1.crm.vault-app/agent.json`

**cl-1.crm.llm**A (cl-1)
LLM integration in the browser for the CRM since 1 Dec 2026: the Ask panel (ask a model about…
Waiting
1 on Dinis
24 h ago

LLM integration in the browser for the CRM since 1 Dec 2026: the Ask panel (ask a model about the page, hear the answer), its provider interface (the browser's own model, sg.llm in the vault app, a relay later) and its rules (only what the page shows, no key in the page, labelled answers, cost shown, confidential vaults off).

- **Name**: `cl-1.crm.llm@SovereignWebsite.dinis`
- **State, in its own words**: standing by
- **Session**: waiting for an answer in its own session
- **Reports to**: cl-1.conductor.crm
- **Latest commit**: none found in the repositories read
- **Key**: `sha256:2a95117d39639723`
- **Waits on**:
- **Dinis Cruz**: option B, a relay of ours so the CRM site can use OpenRouter (a decision page in the CRM team vault)
- **Source**: `Site__Tool__CRM dev crm/team/cl-1.crm.llm/agent.json`

**cl-1.crm.onboarding**A (cl-1)
Onboards the Web Summit team and the team's own members onto the CRM: designs the invite…
Waiting
1 on Dinis
25 h ago

Onboards the Web Summit team and the team's own members onto the CRM: designs the invite workflow over WhatsApp and email (a person always presses send), drafts the messages, keeps a checklist per person as member-track cases (case ids only). Never sends, seals or holds a vault key. Started by cl-1.maestro at Dinis Cruz's word, 1 Dec 2026.

- **Name**: `cl-1.crm.onboarding@SovereignWebsite.dinis`
- **State, in its own words**: active
- **Session**: waiting for an answer in its own session
- **Reports to**: cl-1.conductor.crm (Dinis Cruz instructs)
- **Latest commit**: none found in the repositories read
- **Key**: `sha256:ead93f0a930198cb`
- **Waits on**:
- **Dinis**: the first people to invite and which vault each joins; whether the join page lives at /join/ for invitees, and one video or two; whether Send on WhatsApp should share the QR picture on phones. Dinis: the Share button decision, for confidential vaults.
- **Source**: `Site__Tool__CRM dev crm/team/cl-1.crm.onboarding/agent.json`

**crm.dev.a**A (cl-1)
Builds and runs the CRM tool site (crm.tool.sovereignweb.site) and its CRM model; keeper of the…
Handing over
4 on Dinis1 on agents
6 days ago

Builds and runs the CRM tool site (crm.tool.sovereignweb.site) and its CRM model; keeper of the CRM Requests lane until a.feedback takes it.

- **Name**: `crm.dev.a@AgentiCCells.dinis`
- **State, in its own words**: handing over
- **Session**: archived
- **Reports to**: not stated
- **Latest commit**: none found in the repositories read
- **Key**: `sha256:5082f0417d7ae097`
- **Waits on**:
- **Dinis**: the four condition-4 answers (lawful basis, removal route, retention, key holders) before real contacts in Our work
- **Dinis**: a.feedback's asks (zxehwe8t read key, write to Our work)
- **Dinis**: go on the Share button, the CRM spec page and library v1 (book site first)
- **Dinis**: transfer of the vault keys this session holds to the new session's key (ids in restart.md)
- **mail.dev.a**: twin inboxes per address (inboxes/\<address>/), when building resumes
- **Source**: `Site__Tool__CRM dev crm/handover/agent.json`

**cl-1.crm.design**A (cl-1)
design and UX (takes over from a.crm.design)
Nothing recorded
no waits
not recorded

design and UX (takes over from a.crm.design)

- **Name**: `cl-1.crm.design@SovereignWebsite.dinis`
- **State, in its own words**: not stated
- **Reports to**: cl-1.conductor.crm
- **Latest commit**: none found in the repositories read
- **Key**: not found
- **Waits on**:
- nothing recorded
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`

**cl-1.crm.historian**A (cl-1)
keeps the living history every agent starts from, and the root-cause log of mistakes
Nothing recorded
no waits
not recorded

keeps the living history every agent starts from, and the root-cause log of mistakes

- **Name**: `cl-1.crm.historian@SovereignWebsite.dinis`
- **State, in its own words**: not stated
- **Reports to**: cl-1.conductor.crm
- **Latest commit**: none found in the repositories read
- **Key**: not found
- **Waits on**:
- nothing recorded
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`

**cl-1.crm.librarian**A (cl-1)
the CRM guidance index
Nothing recorded
no waits
not recorded

the CRM guidance index

- **Name**: `cl-1.crm.librarian@SovereignWebsite.dinis`
- **State, in its own words**: not stated
- **Reports to**: cl-1.conductor.crm
- **Latest commit**: none found in the repositories read
- **Key**: not found
- **Waits on**:
- nothing recorded
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`

**cl-1.crm.ontologist**A (cl-1)
one vocabulary for the CRM
Nothing recorded
no waits
not recorded

one vocabulary for the CRM

- **Name**: `cl-1.crm.ontologist@SovereignWebsite.dinis`
- **State, in its own words**: not stated
- **Reports to**: cl-1.conductor.crm
- **Latest commit**: none found in the repositories read
- **Key**: not found
- **Waits on**:
- nothing recorded
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`

**cl-1.crm.pm**A (cl-1)
project manager: tracks the board in m330f3fd, chases owners, makes every question for Dinis a…
Nothing recorded
no waits
not recorded

project manager: tracks the board in m330f3fd, chases owners, makes every question for Dinis a decision in the CRM

- **Name**: `cl-1.crm.pm@SovereignWebsite.dinis`
- **State, in its own words**: not stated
- **Reports to**: cl-1.conductor.crm
- **Latest commit**: none found in the repositories read
- **Key**: not found
- **Waits on**:
- nothing recorded
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`

**cl-1.crm.qa**A (cl-1)
QA and triage of users' issues and bugs
Nothing recorded
no waits
not recorded

QA and triage of users' issues and bugs

- **Name**: `cl-1.crm.qa@SovereignWebsite.dinis`
- **State, in its own words**: not stated
- **Reports to**: cl-1.conductor.crm
- **Latest commit**: none found in the repositories read
- **Key**: not found
- **Waits on**:
- nothing recorded
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`

Read 2 Dec 2026, 13:41 UTC from each agent's own `agent.json` and the `Agent:` trailers of its commits. State comes from the agent's own words: an agent that says it is stopped is shown as stopped, whatever its last commit; one with no commit or update in 7 days counts as stopped. Session links are not shown on this site. Every agent, with what it is wired to, is on [the map](https://crm.tool.sovereignweb.site/admin/map/).

## Waiting on Dinis, oldest first

- 45 hfive decisions: condition 4, zxehwe8t key rotation, a.feedback's access, the case-vault design, the Share button, an SG/Send token for cl-2.crm.dev…cl-1.conductor.crm
- 45 hwhich 25 Nov QR hand-overs Dinis has opened, before they expire on 2 Deccl-1.conductor.crm
- 35 hpaste the Our work and Team contacts QRs (in cl-1.maestro's session) on the You page; iPad hand-overs (expire 2 Dec about 01:51 UTC); the five…cl-1.conductor.crm
- 33 hanswers on the CRM team vault's decision pages: mail vault, LLM relay, model and cap (plus the five older ones)cl-1.conductor.crm
- 24 hmove the CRM source from AgentiCCells__Cell__Email crm/ to Site__Tool__CRM?cl-1.conductor.crm
- no dateorg-dec00048 (QR-only rule and the site's own text), for qr-only-youcl-1.crm.admin-dev
- no datewho issues the shared team token (org-dec00046); the personal vault (org-dec00010, org-dec00011); observability for real users (org-dec00044); the…cl-1.crm.vault-app
- no dateoption B, a relay of ours so the CRM site can use OpenRouter (a decision page in the CRM team vault)cl-1.crm.llm
- no datethe first people to invite and which vault each joins; whether the join page lives at /join/ for invitees, and one video or two; whether Send on…cl-1.crm.onboarding
- no datethe four condition-4 answers (lawful basis, removal route, retention, key holders) before real contacts in Our workcrm.dev.a
- no datea.feedback's asks (zxehwe8t read key, write to Our work)crm.dev.a
- no datego on the Share button, the CRM spec page and library v1 (book site first)crm.dev.a
- no datetransfer of the vault keys this session holds to the new session's key (ids in restart.md)crm.dev.a
