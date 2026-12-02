## Every agent, and what it is wired to

Vault (none), at 2026-12-02T14:38:43Z. Human view: /admin/map/

### cleanup (8)

| kind | title | agents | why |
|---|---|---|---|
| archived | Sessions already archived | crm.dev.a@AgentiCCells.dinis | Archived by cl-1.maestro; their files and commits stay. Their area can be marked as ended. |
| blocked | Waiting for an answer in their own session | cl-1.crm.llm@SovereignWebsite.dinis, cl-1.crm.onboarding@SovereignWebsite.dinis, cl-1.crm.vault-app@SovereignWebsite.dinis | Someone has to answer in that session, or say it should stop. |
| mismatch | CRM agents wired to the Email Cell, while the CRM's source is now in Site__Tool__CRM | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.crm.llm@SovereignWebsite.dinis, cl-1.crm.onboarding@SovereignWebsite.dinis, cl-1.crm.sherpa@SovereignWebsite.din | The CRM's source moved from AgentiCCells__Cell__Email (legacy) to Site__Tool__CRM, folder crm/, on 1 Dec 2026. Each of these agents updates the repos in its age |
| archive | Stopped, handing over or standing by: archive, or give them work | cl-1.crm.llm@SovereignWebsite.dinis (standing by) | cl-1.maestro proposes archiving to Dinis. |
| new | No commit or update recorded yet | cl-1.crm.design@SovereignWebsite.dinis, cl-1.crm.historian@SovereignWebsite.dinis, cl-1.crm.librarian@SovereignWebsite.dinis, cl-1.crm.ontologist@SovereignWebsi | Newly started, or its file has no updated time: check it has begun. |
| missing | Missing from crm/team/ | cl-1.crm.design@SovereignWebsite.dinis, cl-1.crm.historian@SovereignWebsite.dinis, cl-1.crm.librarian@SovereignWebsite.dinis, cl-1.crm.ontologist@SovereignWebsi | Each CRM agent adds crm/team/\<name>/agent.json and now.md (see /join/). |
| missing | No published key found | cl-1.crm.design@SovereignWebsite.dinis, cl-1.crm.historian@SovereignWebsite.dinis, cl-1.crm.librarian@SovereignWebsite.dinis, cl-1.crm.ontologist@SovereignWebsi | Without a published key its commits cannot be checked by Signers. |
| missing | Says nothing about its repositories | cl-1.crm.historian@SovereignWebsite.dinis, cl-1.crm.pm@SovereignWebsite.dinis | Its file should list the repositories and branches it works on. |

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

**Next:** 8 cleanup items below. cl-1.maestro uses them to propose archiving to Dinis; only Dinis decides.

Read 2 Dec 2026, 14:38 UTC. "Wired to" is what each agent's own file says; "signed commits on" is where its `Agent:` trailer appears on a branch's own line (merged-in commits do not count). Quiet means no commit or update for 2 days; old means more than 5. Session status and the repositories each session was started with were read on 1 Dec 2026, 13:12 UTC from account A (cl-1) (`crm/team/sessions.json`); sessions on other accounts show "status not checked". Session links are not shown on this site until Dinis says so; the map says only whether one is recorded. Data: [map.json](https://crm.tool.sovereignweb.site/data/map.json), [team.json](https://crm.tool.sovereignweb.site/data/team.json).

## Cleanup list

- **Sessions already archived** archived

Archived by cl-1.maestro; their files and commits stay. Their area can be marked as ended.

- crm.dev.a@AgentiCCells.dinis
- **Waiting for an answer in their own session** blocked

Someone has to answer in that session, or say it should stop.

- cl-1.crm.llm@SovereignWebsite.dinis
- cl-1.crm.onboarding@SovereignWebsite.dinis
- cl-1.crm.vault-app@SovereignWebsite.dinis
- **CRM agents wired to the Email Cell, while the CRM's source is now in Site__Tool__CRM** mismatch

The CRM's source moved from AgentiCCells__Cell__Email (legacy) to Site__Tool__CRM, folder crm/, on 1 Dec 2026. Each of these agents updates the repos in its agent.json to Site__Tool__CRM, branch work/crm.\<role>, and works there (see /join/).

- cl-1.crm.admin-dev@SovereignWebsite.dinis
- cl-1.crm.llm@SovereignWebsite.dinis
- cl-1.crm.onboarding@SovereignWebsite.dinis
- cl-1.crm.sherpa@SovereignWebsite.dinis
- cl-1.crm.vault-app@SovereignWebsite.dinis
- **Stopped, handing over or standing by: archive, or give them work** archive

cl-1.maestro proposes archiving to Dinis.

- cl-1.crm.llm@SovereignWebsite.dinis (standing by)
- **No commit or update recorded yet** new

Newly started, or its file has no updated time: check it has begun.

- cl-1.crm.design@SovereignWebsite.dinis
- cl-1.crm.historian@SovereignWebsite.dinis
- cl-1.crm.librarian@SovereignWebsite.dinis
- cl-1.crm.ontologist@SovereignWebsite.dinis
- cl-1.crm.pm@SovereignWebsite.dinis
- cl-1.crm.qa@SovereignWebsite.dinis
- **Missing from crm/team/** missing

Each CRM agent adds crm/team/\<name>/agent.json and now.md (see /join/).

- cl-1.crm.design@SovereignWebsite.dinis
- cl-1.crm.historian@SovereignWebsite.dinis
- cl-1.crm.librarian@SovereignWebsite.dinis
- cl-1.crm.ontologist@SovereignWebsite.dinis
- cl-1.crm.pm@SovereignWebsite.dinis
- cl-1.crm.qa@SovereignWebsite.dinis
- **No published key found** missing

Without a published key its commits cannot be checked by Signers.

- cl-1.crm.design@SovereignWebsite.dinis
- cl-1.crm.historian@SovereignWebsite.dinis
- cl-1.crm.librarian@SovereignWebsite.dinis
- cl-1.crm.ontologist@SovereignWebsite.dinis
- cl-1.crm.pm@SovereignWebsite.dinis
- cl-1.crm.qa@SovereignWebsite.dinis
- **Says nothing about its repositories** missing

Its file should list the repositories and branches it works on.

- cl-1.crm.historian@SovereignWebsite.dinis
- cl-1.crm.pm@SovereignWebsite.dinis

## The agents: 13

- **cl-1.conductor.crm** A (cl-1) name matches role

Dinis Cruz's single thread for the CRM and, since 30 Nov 2026 about 23:50 UTC at his word, its developer: keeps the CRM source and Site__Tool__CRM, turns his asks into work, brings back status, decisions and links.

- **State**: active
- **Last activity**: 2 Dec 2026, 14:35 UTC
- **Session**: **working**; recorded (link not shown on this site)
- **Session started with**:
- `Site__Agent__Conductor@dev`
- `AgentiCCells__Cell__Email`
- `Site__Tool__CRM`

now on `dev`

- **Wired to**:
- `Site__Agent__Conductor` `dev`: can push
- `Site__Tool__CRM` `dev`: can push
- `AgentiCCells__Cell__Email` `work/crm.dev.a`: can push
- **Signed commits on**:
- `Site__Tool__CRM` `work/crm.admin-dev`
- `Site__Tool__CRM` `work/crm.admin-dev.3`
- `Site__Tool__CRM` `work/crm.admin-dev.components`
- `Site__Tool__CRM` `work/crm.admin-dev.contrast`
- `Site__Tool__CRM` `work/crm.admin-dev.create`
- `Site__Tool__CRM` `work/crm.admin-dev.decisions-walk14`
- `Site__Tool__CRM` `work/crm.admin-dev.demo-reads`
- `Site__Tool__CRM` `work/crm.admin-dev.fixes`
- `Site__Tool__CRM` `work/crm.admin-dev.handover4`
- `Site__Tool__CRM` `work/crm.admin-dev.handover5`
- `Site__Tool__CRM` `work/crm.admin-dev.handover6`
- `Site__Tool__CRM` `work/crm.admin-dev.member-path`
- `Site__Tool__CRM` `work/crm.admin-dev.pages`
- `Site__Tool__CRM` `work/crm.admin-dev.pages-counts`
- `Site__Tool__CRM` `work/crm.admin-dev.pages2`
- `Site__Tool__CRM` `work/crm.admin-dev.qa010`
- `Site__Tool__CRM` `work/crm.admin-dev.ux-slice1`
- `Site__Tool__CRM` `work/crm.admin-dev.ux-slice1b`
- `Site__Tool__CRM` `work/crm.admin-dev.ux-slice1c`
- `Site__Tool__CRM` `work/crm.admin-dev.walk08`
- `Site__Tool__CRM` `work/crm.admin-dev.walk13`
- `Site__Tool__CRM` `work/crm.admin-dev.walk13b`
- `Site__Tool__CRM` `work/crm.admin-dev.workshop`
- `Site__Tool__CRM` `work/crm.admin-dev.workshop-nit`
- `Site__Tool__CRM` `work/crm.admin-dev.workshop1`
- `Site__Tool__CRM` `work/crm.admin-dev.you`
- `Site__Tool__CRM` `work/crm.conductor.team`
- `Site__Tool__CRM` `work/crm.design.workshop-prototypes`
- `Site__Tool__CRM` `dev`
- `Site__Agent__Conductor` `dev`
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json`
- **cl-1.crm.admin-dev** A (cl-1) name matches role

The CRM's dev for its admin, build and team section, and the guide for joining the CRM team.

- **State**: working
- **Last activity**: 1 Dec 2026, 20:42 UTC
- **Session**: **working**; recorded (link not shown on this site)
- **Session started with**:
- `crm.dev.a`

now on `work/crm.admin-dev`

- **Wired to**:
- `AgentiCCells__Cell__Email` `work/crm.admin-dev`: can push
- `Site__Tool__CRM` `dev`: read only
- **Signed commits on**:
- `Site__Tool__CRM` `work/crm.admin-dev`
- `Site__Tool__CRM` `work/crm.admin-dev.3`
- `Site__Tool__CRM` `work/crm.admin-dev.components`
- `Site__Tool__CRM` `work/crm.admin-dev.contrast`
- `Site__Tool__CRM` `work/crm.admin-dev.create`
- `Site__Tool__CRM` `work/crm.admin-dev.demo-reads`
- `Site__Tool__CRM` `work/crm.admin-dev.fixes`
- `Site__Tool__CRM` `work/crm.admin-dev.handover4`
- `Site__Tool__CRM` `work/crm.admin-dev.handover5`
- `Site__Tool__CRM` `work/crm.admin-dev.handover6`
- `Site__Tool__CRM` `work/crm.admin-dev.member-path`
- `Site__Tool__CRM` `work/crm.admin-dev.pages`
- `Site__Tool__CRM` `work/crm.admin-dev.pages-counts`
- `Site__Tool__CRM` `work/crm.admin-dev.pages2`
- `Site__Tool__CRM` `work/crm.admin-dev.qa010`
- `Site__Tool__CRM` `work/crm.admin-dev.walk08`
- `Site__Tool__CRM` `work/crm.admin-dev.walk13`
- `Site__Tool__CRM` `work/crm.admin-dev.walk13b`
- `Site__Tool__CRM` `work/crm.admin-dev.workshop`
- `Site__Tool__CRM` `work/crm.admin-dev.workshop-nit`
- `Site__Tool__CRM` `work/crm.admin-dev.workshop1`
- `Site__Tool__CRM` `work/crm.admin-dev.you`
- **Source**: `Site__Tool__CRM dev crm/team/cl-1.crm.admin-dev/agent.json`
- **cl-1.crm.design** A (cl-1) name matches role

design and UX (takes over from a.crm.design)

- **State**: not stated
- **Last activity**: not recorded
- **Session**: status not checked; recorded (link not shown on this site)
- **Wired to**:
- `Site__Agent__Design`: can push
- **Signed commits on**: none found in the history read
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`
- **cl-1.crm.historian** A (cl-1) name matches role

keeps the living history every agent starts from, and the root-cause log of mistakes

- **State**: not stated
- **Last activity**: not recorded
- **Session**: status not checked; recorded (link not shown on this site)
- **Wired to**: not stated in its file
- **Signed commits on**: none found in the history read
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`
- **cl-1.crm.librarian** A (cl-1) name matches role

the CRM guidance index

- **State**: not stated
- **Last activity**: not recorded
- **Session**: status not checked; recorded (link not shown on this site)
- **Wired to**:
- `Site__Agent__Librarian`: can push
- **Signed commits on**: none found in the history read
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`
- **cl-1.crm.llm** A (cl-1) name matches role

LLM integration in the browser for the CRM since 1 Dec 2026: the Ask panel (ask a model about the page, hear the answer), its provider interface (the browser's own model, sg.llm in the vault app, a relay later) and its rules (only what the page shows, no key in the page, labelled answers, cost shown, confidential vaults off).

- **State**: standing by
- **Last activity**: 1 Dec 2026, 13:10 UTC
- **Session**: **waiting for an answer in its own session**; recorded (link not shown on this site)
- **Session started with**:
- `crm.dev.a`

now on `work/crm.llm`

- **Wired to**:
- `AgentiCCells__Cell__Email` `work/crm.llm`: can push
- **Signed commits on**: none found in the history read
- **Source**: `Site__Tool__CRM dev crm/team/cl-1.crm.llm/agent.json`
- **cl-1.crm.onboarding** A (cl-1) name matches role

Onboards the Web Summit team and the team's own members onto the CRM: designs the invite workflow over WhatsApp and email (a person always presses send), drafts the messages, keeps a checklist per person as member-track cases (case ids only). Never sends, seals or holds a vault key. Started by cl-1.maestro at Dinis Cruz's word, 1 Dec 2026.

- **State**: active
- **Last activity**: 1 Dec 2026, 12:35 UTC
- **Session**: **waiting for an answer in its own session**; recorded (link not shown on this site)
- **Session started with**:
- `crm.dev.a`

now on `work/crm.onboarding`

- **Wired to**:
- `AgentiCCells__Cell__Email` `work/crm.onboarding`: can push
- **Signed commits on**: none found in the history read
- **Source**: `Site__Tool__CRM dev crm/team/cl-1.crm.onboarding/agent.json`
- **cl-1.crm.ontologist** A (cl-1) name matches role

one vocabulary for the CRM

- **State**: not stated
- **Last activity**: not recorded
- **Session**: status not checked; recorded (link not shown on this site)
- **Wired to**:
- `Site__Agent__Ontologist`: can push
- **Signed commits on**: none found in the history read
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`
- **cl-1.crm.pm** A (cl-1) name matches role

project manager: tracks the board in m330f3fd, chases owners, makes every question for Dinis a decision in the CRM

- **State**: not stated
- **Last activity**: not recorded
- **Session**: status not checked; recorded (link not shown on this site)
- **Wired to**: not stated in its file
- **Signed commits on**: none found in the history read
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`
- **cl-1.crm.qa** A (cl-1) name matches role

QA and triage of users' issues and bugs

- **State**: not stated
- **Last activity**: not recorded
- **Session**: status not checked; recorded (link not shown on this site)
- **Wired to**:
- `Site__Agent__QA`: can push
- **Signed commits on**: none found in the history read
- **Source**: `Site__Agent__Conductor 5a2a4d0 site/factory/dinis-cruz/cl-1/conductor.crm/agent.json (team list)`
- **cl-1.crm.sherpa** A (cl-1) name matches role

The CRM's sherpa: walks the CRM cold as each first-time reader (an invitee by WhatsApp or email, a business contact, Dinis on his iPhone, an agent joining) and writes the guidance they need: start-here paths, hints, how-tos, empty states, error messages. Reports ranked fixes with screenshots and exact wording. Started by cl-1.maestro at Dinis Cruz's word, 1 Dec 2026.

- **State**: working
- **Last activity**: 1 Dec 2026, 13:40 UTC
- **Session**: status not checked; recorded (link not shown on this site)
- **Wired to**:
- `Site__Agent__Sherpa` `dev`: can push
- `AgentiCCells__Cell__Email` `work/crm.dev.a`: can push
- **Signed commits on**: none found in the history read
- **Source**: `Site__Tool__CRM dev crm/team/cl-1.crm.sherpa/agent.json`
- **cl-1.crm.vault-app** A (cl-1) name matches role

The CRM vault as an app, and the browser side of keeping and sharing vault keys: the vault app (a viewer for every record type, with the UI in its own vault and a loader in each data vault), the personal vault, the hand-over pickup, sharing a vault browser to browser, and who can open a vault (owner by key, no agents in a people-only vault, the holders list). Started by cl-1.maestro at Dinis Cruz's word, 1 Dec 2026.

- **State**: working: org-task0088 (a vault that agents never see), with cl-1.crm.admin-dev (6) and cl-1.crm.design
- **Last activity**: 2 Dec 2026, 13:20 UTC
- **Session**: **waiting for an answer in its own session**; recorded (link not shown on this site)
- **Session started with**:
- `crm.dev.a`

now on `work/crm.vault-app`

- **Wired to**:
- `AgentiCCells__Cell__Email`: can push
- **Signed commits on**: none found in the history read
- **Source**: `Site__Tool__CRM dev crm/team/cl-1.crm.vault-app/agent.json`
- **crm.dev.a** A (cl-1) name matches role

Builds and runs the CRM tool site (crm.tool.sovereignweb.site) and its CRM model; keeper of the CRM Requests lane until a.feedback takes it.

- **State**: handing over
- **Last activity**: 25 Nov 2026, 18:50 UTC
- **Session**: **archived**; recorded (link not shown on this site)
- **Session started with**:
- `AgentiCCells__Cell__Email`
- `Site__Tool__CRM`
- `Site__Agent__CRM`

now on `work/crm.dev.a`

- **Wired to**: not stated in its file
- **Signed commits on**: none found in the history read
- **Source**: `Site__Tool__CRM dev crm/handover/agent.json`
