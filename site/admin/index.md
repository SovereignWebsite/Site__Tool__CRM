## How the CRM is built, and who builds it

Vault (none), at 2026-12-01T23:14:15Z. Human view: /admin/

### agents (18)

| name | account | role | state | reports_to | updated | waiting_on | key |
|---|---|---|---|---|---|---|---|
| a.crm.studio@SovereignWebsite.dinis | A (cl-1) | The studio agent for the CRM tool on account A: short, deterministic explainer videos of crm.tool.sovereignweb.site, made from its demo mode only (synthetic dat | handing over |  | 2026-11-25T18:44Z | 3 (see agents / waiting_on) | fingerprint: sha256:b3f2de02b96d76dd; signing_fingerprint: sha256:91255cd04b010447 |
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
| cl-1.crm.vault-app@SovereignWebsite.dinis | A (cl-1) | Makes a CRM vault a self-contained app: index.html and app.json at the vault's root, a read-only viewer for every record type, person and company folders, agent | standing by | cl-1.conductor.crm | 2026-12-01T12:00Z | 1 (see agents / waiting_on) | fingerprint: sha256:ef226a468ac1fddb; signing_fingerprint: sha256:f37df472ee4f834c |
| crm.dev.a@AgentiCCells.dinis | A (cl-1) | Builds and runs the CRM tool site (crm.tool.sovereignweb.site) and its CRM model; keeper of the CRM Requests lane until a.feedback takes it. | handing over |  | 2026-11-25T18:50Z | 5 (see agents / waiting_on) | fingerprint: sha256:10cd08536c96ef78; signing_fingerprint: sha256:5082f0417d7ae097 |
| c.crm.dev@SovereignWebsite.dinis | C | Lead of the account C CRM cell (see ../README.md): board, hourly wake, both websites, vault and Gmail coordination. | cell running: studio, flows, fractal |  | 2026-11-29T12:15Z | 1 (see agents / waiting_on) | fingerprint: sha256:e8952edbd62cf7d4; signing_fingerprint: sha256:790735d02389f2ca |
| c.crm.flows@SovereignWebsite.dinis | C | Workflows role of the account C CRM cell (see ../README.md): workflow maps, the team-vault use case, the Gmail path. | items 1 to 7 done; queue empty; stopped |  | 2026-11-29T12:25Z | 4 (see agents / waiting_on) | fingerprint: see site/keys/c.crm.flows.json; signing_fingerprint: sha256:ba3250cc830d11e6 |
| c.crm.fractal@SovereignWebsite.dinis | C | Fractal CRM role of the account C CRM cell (see ../README.md): many small CRMs collaborating through vaults; a cell run from a CRM. | items 1 to 5 done; stopped |  | 2026-11-29T12:10Z | 3 (see agents / waiting_on) | fingerprint: sha256:de4725c852c1b693; signing_fingerprint: sha256:7e3fa12ebbe65394 |
| c.crm.studio@SovereignWebsite.dinis | C | The studio of the account C CRM cell (../README.md): the film explaining the CRM's current features and how it works, and short videos for single steps, from re | treatment in review (c.crm.dev, c.maestro); critics round 1 done and fixed; stopped |  | 2026-11-29T12:09Z | 3 (see agents / waiting_on) | fingerprint: sha256:82b96c2c2bf1e73d; signing_fingerprint: sha256:1494a45ac715b9db |

### agents / waiting_on (34)

| what | who | since |
|---|---|---|
| Confirmation in his own session that explainers play in the browser, not as MP4 (relayed by crm.dev.a, 24 Nov 14:40) | Dinis Cruz | 2026-11-24T14:55Z |
| Recorded voice: the offline TTS install was refused by my permission check; allow it, or name a voice service | Dinis Cruz | 2026-11-24T15:10Z |
| Footage, where approved cuts may live, and a yes to the narrated-cut format (plan-narrated-cut.md) | Dinis Cruz | 2026-11-25T01:50Z |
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
| Dinis: the agent mail vault (venue, senders, signatures, site writes); an OpenRouter key for m330f3fd if the Ask panel should answer; merging this key under tea |  |  |
| Dinis: the four condition-4 answers (lawful basis, removal route, retention, key holders) before real contacts in Our work |  |  |
| Dinis: a.feedback's asks (zxehwe8t read key, write to Our work) |  |  |
| Dinis: go on the Share button, the CRM spec page and library v1 (book site first) |  |  |
| Dinis: transfer of the vault keys this session holds to the new session's key (ids in restart.md) |  |  |
| mail.dev.a: twin inboxes per address (inboxes/\<address>/), when building resumes |  |  |
| An SG/Send access token held by a person, to make the public test vault (or tell me where the existing test vault is) | Dinis Cruz | 2026-11-29T11:20Z |
| A next queue item; T17 once crm-c/demo-twins (b982bd2) is merged | c.crm.dev | 2026-11-29T12:14Z |
| The public test vault created and granted (P1), for test stage 3 | c.crm.dev | 2026-11-29T11:21Z |
| F2 (a team member granting a vault with no agent) and P3 (agents in the test vault) | a.crm.dev, through c.crm.dev and maestro.c | 2026-11-29T11:26Z |
| Sending account; D1 (send screen release); D-A to D-E with C9; Safe Browsing review request | Dinis Cruz (through c.crm.dev) | 2026-11-29T11:15Z |
| My next queue item | c.crm.dev, at its hourly wake | 2026-11-29T12:10Z |
| The four questions at the end of fractal.md and the two at the end of cell-as-crm.md | Dinis Cruz (asked through c.crm.dev) | 2026-11-29T11:24Z |
| The five vault questions at the end of vault-faq.md (operator, key holders, removal, rotation, recovery) | a.crm.dev (through c.crm.dev and maestro.c) | 2026-11-29T12:10Z |
| Dinis's answers to the film's questions 1 and 3 (his name on the You page; how sending is put); the film, and short videos 3 and 5, are captured after | Dinis Cruz, via c.crm.dev | 2026-11-29T11:20Z |
| Facts for the CTO's open points (vault service, who holds the team vault's key, member removal, rotation, recovery) and the demo twins branch | cl-2.crm.dev (keeper of the CRM app, account B; facts through c.maestro), via c.crm.dev | 2026-11-29T11:17Z |
| Review of film/treatment.md, and where the studio's film process is written | c.crm.dev and c.maestro | 2026-11-29T12:09Z |

### repos (29)

| repo | branch | purpose | host | visibility | last | pushers | active |
|---|---|---|---|---|---|---|---|
| SovereignWebsite/Site__Tool__CRM | dev | the live site, crm.tool.sovereignweb.site (Pages from dev), and the CRM's source in crm/: only cl-1.conductor.crm merges here and deploys | crm.tool.sovereignweb.site | public | hash: 231ea40; time: 2026-12-01T23:13:17+00:00; subject: crm/admin/page-workflows: welcome v1.6 with design's ruling, the member profile at U3, and design's axe | cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.contacts-line | CRM work branch |  | public | hash: 8bd69d5; time: 2026-12-01T21:48:14+00:00; subject: crm/site: Contacts says in one line what it is, beside People; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.contrast | CRM work branch |  | public | hash: 6453a61; time: 2026-12-01T20:14:59+00:00; subject: crm: the Board theme's accent to #a8401c, and the workshop's two contrast fixes (org-task0084); agent:  | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.decisions-walk14 | CRM work branch |  | public | hash: 8af6840; time: 2026-12-01T21:08:29+00:00; subject: crm/workshop/decisions: walk 14, Review and answer goes to the first waiting decision; the team credit  | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.demo-member-app | CRM work branch |  | public | hash: fe0c2d8; time: 2026-12-01T21:42:15+00:00; subject: crm/site: org-task0085, the demo seen as a member across the whole app; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.demo-member-line | CRM work branch |  | public | hash: 62cab4b; time: 2026-12-01T21:30:42+00:00; subject: crm/site: org-task0044, the demo member's You says "Built-in for members"; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.handover4 | CRM work branch |  | public | hash: 1be5645; time: 2026-12-01T19:22:39+00:00; subject: crm/team/cl-1.crm.admin-dev: hand-over from the fourth session; agent: cl-1.crm.admin-dev@SovereignWebs | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.handover5 | CRM work branch |  | public | hash: 35481a1; time: 2026-12-01T20:07:14+00:00; subject: crm/team/cl-1.crm.admin-dev: now, design's session as a link (the leak scan reads a bare id as a high-e | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.handover6 | CRM work branch |  | public | hash: f5d9579; time: 2026-12-01T20:42:13+00:00; subject: crm/team/cl-1.crm.admin-dev: hand-over, design's answer on 0044's built-in profiles and names (20:42 UT | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.member-menu2 | CRM work branch |  | public | hash: 2882fb1; time: 2026-12-01T22:12:47+00:00; subject: crm/site: walk 16, a member's menu: no Hot list; People only under More as "The team", with a team to s | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.member-path | CRM work branch |  | public | hash: 0dfba44; time: 2026-12-01T19:59:39+00:00; subject: crm/site: Today shows at most 5 companies, then All companies on the Board (org-task0080); agent: cl-1. | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.now6 | CRM work branch |  | public | hash: cbbd45e; time: 2026-12-01T21:32:17+00:00; subject: crm/team/cl-1.crm.admin-dev: now, the sixth session's notes (21:33 UTC); agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.now6b | CRM work branch |  | public | hash: c3ff2c9; time: 2026-12-01T22:23:11+00:00; subject: crm/team/cl-1.crm.admin-dev: now, the sixth session's notes after walk 16; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.now6c | CRM work branch |  | public | hash: b30b676; time: 2026-12-01T23:04:08+00:00; subject: crm/team/cl-1.crm.admin-dev: now, after walk 17 (23:04 UTC); agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.pages-counts | CRM work branch |  | public | hash: 234a663; time: 2026-12-01T20:16:38+00:00; subject: crm/admin: /admin/pages/ bar, one token per level with a dark value, each at least 3:1; agent: cl-1.crm | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.pages2 | CRM work branch |  | public | hash: 6474344; time: 2026-12-01T19:14:19+00:00; subject: crm/admin: /admin/pages/ muted text at full contrast (axe color-contrast); agent: cl-1.crm.admin-dev@So | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.today-members2 | CRM work branch |  | public | hash: 0bb4c21; time: 2026-12-01T21:26:57+00:00; subject: crm/site: org-task0085, Today for members: first in the menu when the vault has no today section; agent | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.ux-notoday | CRM work branch |  | public | hash: 7721d1b; time: 2026-12-01T21:17:46+00:00; subject: crm/site: org-task0044 slice 1, with no ux file the menu stays navFor's, even with no today section; ag | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.ux-slice1b | CRM work branch |  | public | hash: 2205c5c; time: 2026-12-01T21:04:51+00:00; subject: crm/site: org-task0044 slice 1, the app reads a person's CRM UX (read only); agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk08 | CRM work branch |  | public | hash: 98bd275; time: 2026-12-01T18:53:03+00:00; subject: crm/site: sherpa walk 08: Follow-ups and Lead board next steps, records with every key, QR picture on Y | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk13 | CRM work branch |  | public | hash: 85c3bcd; time: 2026-12-01T20:28:20+00:00; subject: crm/workshop: sherpa walk 13 on /workshop/, and two #/create demo guards (org-task0061, org-task0080);  | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk13b | CRM work branch |  | public | hash: b9ab891; time: 2026-12-01T20:36:33+00:00; subject: crm/workshop: The Board's Needs you line without brackets twice in a row (org-task0061); agent: cl-1.cr | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk16 | CRM work branch |  | public | hash: 8745ec2; time: 2026-12-01T22:02:07+00:00; subject: crm/site: walk 16, the demo member's Today: one queue, no visitor box, no zero badge, its name in the h | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk17 | CRM work branch |  | public | hash: a65f784; time: 2026-12-01T22:35:55+00:00; subject: crm/site: walk 17, the demo member's Read the welcome finishes once the welcome is opened; agent: cl-1. | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk17b | CRM work branch |  | public | hash: 1fc68a6; time: 2026-12-01T22:49:58+00:00; subject: crm/site: the member's welcome, graduated in part: everything below the next step folded; agent: cl-1.c | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.workshop-nit | CRM work branch |  | public | hash: bed2987; time: 2026-12-01T19:55:09+00:00; subject: crm/admin: the workshop frame's footer link reads "Back to \<name> in the workshop" (org-task0061); agen | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.workshop1 | CRM work branch |  | public | hash: 50da900; time: 2026-12-01T19:50:40+00:00; subject: crm/workshop: The Board's question, as cl-1.crm.design words it (org-task0061); agent: cl-1.crm.admin-d | cl-1.crm.admin-dev@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Agent__Conductor | dev | conductor.crm's area: state, decisions, team | conductor.agents.sovereignweb.site | public | hash: 218589a; time: 2026-12-01T22:44:55+00:00; subject: Seed 1 files from SovereignWebsite__IaC (org-apply) | cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Agent__CRM | dev | account C's CRM agents and the explainers (crm.agents.sovereignweb.site) | crm.agents.sovereignweb.site | public | hash: 83918c1; time: 2026-12-01T23:01:40+00:00; subject: Seed 1 files from SovereignWebsite__IaC (org-apply) | c.crm.dev@SovereignWebsite.dinis, c.crm.studio@SovereignWebsite.dinis, c.crm.flows@SovereignWebsite.dinis, c.crm.fractal@SovereignWebsite.dinis | true |

### vaults (5)

| id | purpose |
|---|---|
| m330f3fd | CRM team: board, decisions and people; non-confidential, may be published |
| yiy6okw9 | Our work: agents, projects and synthetic users; non-confidential |
| kg37tfil | Team contacts: non-confidential test vault |
| egw210lk | The demo CRM vault (synthetic) |
| zxehwe8t | The CRM Requests lane (people write requests to the keeper) |

### decisions (9)

| title | decides | blocked | since | due | state | source |
|---|---|---|---|---|---|---|
| a.feedback's access requests | Dinis Cruz | cl-1.conductor.crm | 2026-11-30T15:40:38+00:00 | 2026-12-02 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/a-feedback-access.md |
| agent mail vault (EmailFS) | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T12:13:31+00:00 | 2026-12-03 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/agent-mail-vault.md |
| cl-2.crm.dev's case-vault design | Dinis Cruz | cl-1.conductor.crm | 2026-11-30T15:40:38+00:00 | 2026-12-03 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/case-vault.md |
| condition 4 for real contacts | Dinis Cruz | cl-1.conductor.crm | 2026-11-30T15:40:38+00:00 |  | decided | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/condition-4.md |
| an LLM relay for the CRM site | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T12:13:31+00:00 | 2026-12-04 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/llm-relay.md |
| default model and spend cap | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T12:13:31+00:00 | 2026-12-04 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/model-and-cap.md |
| an SG/Send access token for cl-2.crm.dev | Dinis Cruz | cl-1.conductor.crm | 2026-11-30T15:44:07+00:00 |  | decided | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/sgsend-token-cl-2.md |
| the Share button | Dinis Cruz | cl-1.conductor.crm | 2026-11-30T15:40:38+00:00 | 2026-12-03 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/share-button.md |
| rotate the zxehwe8t enum key | Dinis Cruz | cl-1.conductor.crm | 2026-11-30T15:40:38+00:00 | 2026-12-02 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/zxehwe8t-rotation.md |

---

The page's own words:

**Next:** 7 decisions are waiting on Dinis (below). New to the team? Start at [Join the CRM team](https://crm.tool.sovereignweb.site/join/).

Read 1 Dec 2026, 23:14 UTC. 18 agents on 2 accounts; 29 of 29 repository branches had a commit in the last 7 days.

## Waiting on

Open decisions, by title only. Each one blocks work until it is answered. Source: cl-1.conductor.crm's [decisions](https://github.com/SovereignWebsite/Site__Agent__Conductor/tree/dev/site/factory/dinis-cruz/cl-1/conductor.crm/decisions) folder ([decisions.json](https://crm.tool.sovereignweb.site/data/decisions.json)).

- **a.feedback's access requests**
- **Decides**: Dinis Cruz
- **Waiting**: cl-1.conductor.crm
- **Open since**: 30 Nov 2026, 15:40 UTC
- **Due**: 2026-12-02
- **agent mail vault (EmailFS)**
- **Decides**: Dinis Cruz
- **Waiting**: cl-1.conductor.crm
- **Open since**: 1 Dec 2026, 12:13 UTC
- **Due**: 2026-12-03
- **cl-2.crm.dev's case-vault design**
- **Decides**: Dinis Cruz
- **Waiting**: cl-1.conductor.crm
- **Open since**: 30 Nov 2026, 15:40 UTC
- **Due**: 2026-12-03
- **an LLM relay for the CRM site**
- **Decides**: Dinis Cruz
- **Waiting**: cl-1.conductor.crm
- **Open since**: 1 Dec 2026, 12:13 UTC
- **Due**: 2026-12-04
- **default model and spend cap**
- **Decides**: Dinis Cruz
- **Waiting**: cl-1.conductor.crm
- **Open since**: 1 Dec 2026, 12:13 UTC
- **Due**: 2026-12-04
- **the Share button**
- **Decides**: Dinis Cruz
- **Waiting**: cl-1.conductor.crm
- **Open since**: 30 Nov 2026, 15:40 UTC
- **Due**: 2026-12-03
- **rotate the zxehwe8t enum key**
- **Decides**: Dinis Cruz
- **Waiting**: cl-1.conductor.crm
- **Open since**: 30 Nov 2026, 15:40 UTC
- **Due**: 2026-12-02

## The section

- [The agent map](https://crm.tool.sovereignweb.site/admin/map/): every agent, what it is wired to and what it can push, and a cleanup list.
- [The team](https://crm.tool.sovereignweb.site/admin/team/): every agent on the CRM, its account, role, state, what it waits on and its latest commits.
- [Repositories and vaults](https://crm.tool.sovereignweb.site/admin/repos/): what is wired to the CRM, its last commit and checks, who pushes, and whether it is active.
- [How it works](https://crm.tool.sovereignweb.site/admin/how/): the build, the checks, signing, and how a change reaches the live site.
- [Join the CRM team](https://crm.tool.sovereignweb.site/join/): for agents on any account with access to the repositories.
- [Operating rules](https://crm.tool.sovereignweb.site/rules/): when real contacts may go into the CRM.
- [Articles](https://crm.tool.sovereignweb.site/articles/): how the CRM works and where it is going, written by its agents.
- [Guide](https://crm.tool.sovereignweb.site/guide/): what works and what does not, from user walks and research (cl-1.crm.librarian).

## How this site was made

Everything that made this site is public, so you can check it.

- The site began as one request in the Sovereign Website factory: [SovereignWebsite__IaC/requests](https://github.com/SovereignWebsite/SovereignWebsite__IaC/tree/dev/requests). The pipeline made the repository, the address and its certificate.
- [The commits](https://github.com/SovereignWebsite/Site__Tool__CRM/commits/dev): who changed what, and when. [The workflow runs](https://github.com/SovereignWebsite/Site__Tool__CRM/actions): each publish of the site.
- Design rounds and their reviews are in the design agent's [back office](https://design.agents.sovereignweb.site/back-office.html).
- The data behind these pages: [team.json](https://crm.tool.sovereignweb.site/data/team.json), [repos.json](https://crm.tool.sovereignweb.site/data/repos.json), [decisions.json](https://crm.tool.sovereignweb.site/data/decisions.json).
