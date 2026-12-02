## How the CRM is built, and who builds it

Vault (none), at 2026-12-02T14:38:43Z. Human view: /admin/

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

### repos (70)

| repo | branch | purpose | host | visibility | last | pushers | active |
|---|---|---|---|---|---|---|---|
| SovereignWebsite/Site__Tool__CRM | dev | the live site, crm.tool.sovereignweb.site (Pages from dev), and the CRM's source in crm/: only cl-1.conductor.crm merges here and deploys | crm.tool.sovereignweb.site | public | hash: d34a0ca; time: 2026-12-02T14:37:43+00:00; subject: site/app: rebuild (version stamp only); agent: cl-1.crm.keeper@SovereignWebsite.dinis | cl-1.crm.keeper@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev | helper: this admin section and the join guide |  | public | hash: 7b5b818; time: 2026-12-01T16:45:57+00:00; subject: crm/site: You shows only the steps to an invitee with no vault yet; agent: cl-1.crm.admin-dev@Sovereign | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.3 | CRM work branch |  | public | hash: 7478233; time: 2026-12-01T17:22:24+00:00; subject: crm/site: Your devices on You: add your iPhone's key from its picture (org-task0066); agent: cl-1.crm.a | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.add-person | CRM work branch |  | public | hash: 8153202; time: 2026-12-02T13:36:29+00:00; subject: crm/site: Add a person in one step, the company picked or made with them; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.components | CRM work branch |  | public | hash: c46a1ab; time: 2026-12-01T16:33:52+00:00; subject: crm/site: crm-decision-card 1.0.1 (design: crm.decision/1's answer and task ids, the page's stripIds);  | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.contacts-line | CRM work branch |  | public | hash: 8bd69d5; time: 2026-12-01T21:48:14+00:00; subject: crm/site: Contacts says in one line what it is, beside People; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.contrast | CRM work branch |  | public | hash: 6453a61; time: 2026-12-01T20:14:59+00:00; subject: crm: the Board theme's accent to #a8401c, and the workshop's two contrast fixes (org-task0084); agent:  | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.create | CRM work branch |  | public | hash: 2e4598f; time: 2026-12-01T18:33:31+00:00; subject: crm/team: cl-1.crm.admin-dev now, the fourth session; agent: cl-1.crm.admin-dev@SovereignWebsite.dinis | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.decisions-walk14 | CRM work branch |  | public | hash: 8af6840; time: 2026-12-01T21:08:29+00:00; subject: crm/workshop/decisions: walk 14, Review and answer goes to the first waiting decision; the team credit  | cl-1.crm.admin-dev, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.demo-member-app | CRM work branch |  | public | hash: fe0c2d8; time: 2026-12-01T21:42:15+00:00; subject: crm/site: org-task0085, the demo seen as a member across the whole app; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.demo-member-line | CRM work branch |  | public | hash: 62cab4b; time: 2026-12-01T21:30:42+00:00; subject: crm/site: org-task0044, the demo member's You says "Built-in for members"; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.demo-reads | CRM work branch |  | public | hash: ac638f5; time: 2026-12-01T19:00:36+00:00; subject: crm/team: cl-1.crm.admin-dev now: the queue at 19:00 UTC; the third session's id spelt right (RC-0010); | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.done-note | CRM work branch |  | public | hash: 5b3d2c1; time: 2026-12-01T23:19:55+00:00; subject: crm/site: walk 18, the demo member's follow-up says "Done. In the demo nothing is saved."; agent: cl-1. | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.feedback | CRM work branch |  | public | hash: 0d3fca3; time: 2026-12-02T14:01:55+00:00; subject: crm/site: Feedback with pasted screenshots (org-task0089), sending not yet wired; agent: cl-1.crm.admin | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.feedback-wire | CRM work branch |  | public | hash: 34b8b50; time: 2026-12-02T14:20:43+00:00; subject: crm/site: Feedback sends, sealed to Dinis and the agents; 3 pictures, 1.5 MB in all; agent: cl-1.crm.ad | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.feedback2 | CRM work branch |  | public | hash: acbfee3; time: 2026-12-02T14:04:18+00:00; subject: crm/site: Feedback with pasted screenshots (org-task0089), sending not yet wired; agent: cl-1.crm.admin | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.first-contact | CRM work branch |  | public | hash: e5577db; time: 2026-12-02T13:09:06+00:00; subject: crm/site: org-task0088 (b), Add your first contact at the top of Today in a vault with no companies; ag | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.fixes | CRM work branch |  | public | hash: daacc5e; time: 2026-12-01T18:33:44+00:00; subject: crm/site: an unknown route is "That page is not here"; each move starts at the top; the h1 first on Tod | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.handover4 | CRM work branch |  | public | hash: 1be5645; time: 2026-12-01T19:22:39+00:00; subject: crm/team/cl-1.crm.admin-dev: hand-over from the fourth session; agent: cl-1.crm.admin-dev@SovereignWebs | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.handover5 | CRM work branch |  | public | hash: 35481a1; time: 2026-12-01T20:07:14+00:00; subject: crm/team/cl-1.crm.admin-dev: now, design's session as a link (the leak scan reads a bare id as a high-e | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.handover6 | CRM work branch |  | public | hash: f5d9579; time: 2026-12-01T20:42:13+00:00; subject: crm/team/cl-1.crm.admin-dev: hand-over, design's answer on 0044's built-in profiles and names (20:42 UT | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.join-copy | CRM work branch |  | public | hash: 32dceba; time: 2026-12-02T13:47:57+00:00; subject: crm/site: what joining lists, said on the join page and beside Send my key; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.make-vault | CRM work branch |  | public | hash: 62adc70; time: 2026-12-02T13:03:19+00:00; subject: crm/site: org-task0088 (a), Make a new vault first on You; a new vault is for people only; agent: cl-1. | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.member-menu | CRM work branch |  | public | hash: 693a20f; time: 2026-12-01T22:11:37+00:00; subject: crm/site: walk 16, a member's menu: no Hot list; People only under More as "The team", with a team to s | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.member-menu2 | CRM work branch |  | public | hash: 2882fb1; time: 2026-12-01T22:12:47+00:00; subject: crm/site: walk 16, a member's menu: no Hot list; People only under More as "The team", with a team to s | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.member-path | CRM work branch |  | public | hash: 0dfba44; time: 2026-12-01T19:59:39+00:00; subject: crm/site: Today shows at most 5 companies, then All companies on the Board (org-task0080); agent: cl-1. | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.menu-keep | CRM work branch |  | public | hash: d175f65; time: 2026-12-02T12:43:36+00:00; subject: crm/site: org-task0087, nothing a role may use leaves the menu; More as a real dropdown; agent: cl-1.cr | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.now6 | CRM work branch |  | public | hash: cbbd45e; time: 2026-12-01T21:32:17+00:00; subject: crm/team/cl-1.crm.admin-dev: now, the sixth session's notes (21:33 UTC); agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.now6b | CRM work branch |  | public | hash: c3ff2c9; time: 2026-12-01T22:23:11+00:00; subject: crm/team/cl-1.crm.admin-dev: now, the sixth session's notes after walk 16; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.now6c | CRM work branch |  | public | hash: b30b676; time: 2026-12-01T23:04:08+00:00; subject: crm/team/cl-1.crm.admin-dev: now, after walk 17 (23:04 UTC); agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.now6d | CRM work branch |  | public | hash: 23ae5e6; time: 2026-12-01T23:24:34+00:00; subject: crm/team/cl-1.crm.admin-dev: now, paused at Dinis's word (via cl-1.maestro); agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.now7 | CRM work branch |  | public | hash: 71e4f45; time: 2026-12-02T13:19:02+00:00; subject: crm/team/cl-1.crm.admin-dev: now, the keeper by name only (the leak scan flags its session id); agent:  | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.now7b | CRM work branch |  | public | hash: 72c7f34; time: 2026-12-02T13:20:22+00:00; subject: crm/team/cl-1.crm.admin-dev: now, 2 Dec, the standing rules and org-task0087/0088; agent: cl-1.crm.admi | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.owner-role | CRM work branch |  | public | hash: d1946eb; time: 2026-12-02T12:52:35+00:00; subject: crm/site: org-task0087 (0), a vault's maker reads as owner; a real vault with no recorded owner reads a | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.pages | CRM work branch |  | public | hash: 18fa64c; time: 2026-12-01T17:27:50+00:00; subject: crm/admin: the page records as pages, /admin/pages/ and /admin/pages/\<page>/ (org-task0057, 0067), park | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.pages-counts | CRM work branch |  | public | hash: 234a663; time: 2026-12-01T20:16:38+00:00; subject: crm/admin: /admin/pages/ bar, one token per level with a dark value, each at least 3:1; agent: cl-1.crm | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.pages2 | CRM work branch |  | public | hash: 6474344; time: 2026-12-01T19:14:19+00:00; subject: crm/admin: /admin/pages/ muted text at full contrast (axe color-contrast); agent: cl-1.crm.admin-dev@So | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.person-link | CRM work branch |  | public | hash: 3d0e42a; time: 2026-12-02T13:50:42+00:00; subject: crm/site: Add a person with no email; an optional profile link; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.person-link2 | CRM work branch |  | public | hash: 756c463; time: 2026-12-02T13:52:16+00:00; subject: crm/site: Add a person with no email; an optional profile link; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.person-link3 | CRM work branch |  | public | hash: 37ec8f8; time: 2026-12-02T14:01:40+00:00; subject: crm/site: Add a person with no email; an optional profile link; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.qa010 | CRM work branch |  | public | hash: ca12f0d; time: 2026-12-01T19:32:33+00:00; subject: crm/team/cl-1.crm.admin-dev: the hand-over notes design's walk-12 items for You; agent: cl-1.crm.admin- | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.share-every | CRM work branch |  | public | hash: c9620f3; time: 2026-12-02T13:30:54+00:00; subject: crm/site: a quiet Share it on every vault on You; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.share-maker | CRM work branch |  | public | hash: ed4785f; time: 2026-12-02T13:26:35+00:00; subject: crm/site: org-task0088, #/create shares a vault only with it open: no agent key in a people-only vault, | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.share-panel | CRM work branch |  | public | hash: d01ae8b; time: 2026-12-02T13:40:10+00:00; subject: crm/site: Check who shared this, a panel in the page instead of the browser's confirm; agent: cl-1.crm. | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.share-receive | CRM work branch |  | public | hash: f85e797; time: 2026-12-02T13:14:37+00:00; subject: crm/site: org-task0088 (c), a vault shared browser to browser opens on You; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.team | CRM work branch |  | public | hash: 1da51b5; time: 2026-12-02T14:32:30+00:00; subject: crm/admin: /team/, a public profile for each person and agent (org-task0090, slice 1); agent: cl-1.crm. | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.team-public | CRM work branch |  | public | hash: bb8b3be; time: 2026-12-02T14:36:33+00:00; subject: crm/admin: /team/ in the public shell; admin-dev's own profile; agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.today-members | CRM work branch |  | public | hash: d0cc9e4; time: 2026-12-01T21:21:05+00:00; subject: crm/site: org-task0085, Today for members: first in the menu when the vault has no today section; agent | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.today-members2 | CRM work branch |  | public | hash: 0bb4c21; time: 2026-12-01T21:26:57+00:00; subject: crm/site: org-task0085, Today for members: first in the menu when the vault has no today section; agent | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.token-line | CRM work branch |  | public | hash: ea29337; time: 2026-12-02T13:44:07+00:00; subject: crm/site: the access token's one line on #/create, and Change token under You's More; agent: cl-1.crm.a | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.ux-notoday | CRM work branch |  | public | hash: 7721d1b; time: 2026-12-01T21:17:46+00:00; subject: crm/site: org-task0044 slice 1, with no ux file the menu stays navFor's, even with no today section; ag | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.ux-slice1 | CRM work branch |  | public | hash: 46dec30; time: 2026-12-01T20:50:53+00:00; subject: crm/site: org-task0044 slice 1 prep, the menu rule as pure functions and the More fold's markup; agent: | cl-1.crm.admin-dev, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.ux-slice1b | CRM work branch |  | public | hash: 2205c5c; time: 2026-12-01T21:04:51+00:00; subject: crm/site: org-task0044 slice 1, the app reads a person's CRM UX (read only); agent: cl-1.crm.admin-dev | cl-1.crm.admin-dev, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.ux-slice1c | CRM work branch |  | public | hash: 6fb58db; time: 2026-12-01T21:10:38+00:00; subject: crm/site: org-task0044 slice 1, with no ux file the menu stays navFor's, even with no today section; ag | cl-1.crm.admin-dev, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk08 | CRM work branch |  | public | hash: 98bd275; time: 2026-12-01T18:53:03+00:00; subject: crm/site: sherpa walk 08: Follow-ups and Lead board next steps, records with every key, QR picture on Y | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk13 | CRM work branch |  | public | hash: 85c3bcd; time: 2026-12-01T20:28:20+00:00; subject: crm/workshop: sherpa walk 13 on /workshop/, and two #/create demo guards (org-task0061, org-task0080);  | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk13b | CRM work branch |  | public | hash: b9ab891; time: 2026-12-01T20:36:33+00:00; subject: crm/workshop: The Board's Needs you line without brackets twice in a row (org-task0061); agent: cl-1.cr | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk16 | CRM work branch |  | public | hash: 8745ec2; time: 2026-12-01T22:02:07+00:00; subject: crm/site: walk 16, the demo member's Today: one queue, no visitor box, no zero badge, its name in the h | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk17 | CRM work branch |  | public | hash: a65f784; time: 2026-12-01T22:35:55+00:00; subject: crm/site: walk 17, the demo member's Read the welcome finishes once the welcome is opened; agent: cl-1. | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk17b | CRM work branch |  | public | hash: 1fc68a6; time: 2026-12-01T22:49:58+00:00; subject: crm/site: the member's welcome, graduated in part: everything below the next step folded; agent: cl-1.c | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.walk18 | CRM work branch |  | public | hash: 2eed457; time: 2026-12-01T23:17:36+00:00; subject: crm/site: walk 18, the demo member's follow-up says "Done. In the demo nothing is saved."; agent: cl-1. | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.welcome-fold | CRM work branch |  | public | hash: aeda637; time: 2026-12-01T22:52:06+00:00; subject: crm/site: the member's welcome, graduated in part: everything below the next step folded; agent: cl-1.c | cl-1.crm.admin-dev | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.workshop | CRM work branch |  | public | hash: b1dee3f; time: 2026-12-01T19:31:02+00:00; subject: crm/admin: the workshop, /workshop/ and /workshop/\<id>/ with a live frame (org-task0061); agent: cl-1.c | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.workshop-nit | CRM work branch |  | public | hash: bed2987; time: 2026-12-01T19:55:09+00:00; subject: crm/admin: the workshop frame's footer link reads "Back to \<name> in the workshop" (org-task0061); agen | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.workshop1 | CRM work branch |  | public | hash: 50da900; time: 2026-12-01T19:50:40+00:00; subject: crm/workshop: The Board's question, as cl-1.crm.design words it (org-task0061); agent: cl-1.crm.admin-d | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.admin-dev.you | CRM work branch |  | public | hash: 92aff10; time: 2026-12-01T18:16:23+00:00; subject: crm/site: the demo member's You reads nothing of the real browser; agent: cl-1.crm.admin-dev@SovereignW | cl-1.crm.admin-dev@SovereignWebsite.dinis, cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.conductor.team | CRM work branch |  | public | hash: d89ee1c; time: 2026-12-02T14:35:29+00:00; subject: site/data/team: the conductor's own profile (org-task0090), as design's sample; agent: cl-1.conductor.c | cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Tool__CRM | work/crm.design.workshop-prototypes | CRM work branch |  | public | hash: 272a814; time: 2026-12-01T19:30:04+00:00; subject: crm/team/cl-1.crm.design/workshop: design's /workshop/ prototypes, reference only (org-task0061); agent | cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Agent__Conductor | dev | conductor.crm's area: state, decisions, team | conductor.agents.sovereignweb.site | public | hash: 5a2a4d0; time: 2026-12-02T12:41:44+00:00; subject: conductor.crm: modes.md, the conductor does as little as possible; heartbeat every 4 hours (Dinis, 2 De | cl-1.conductor.crm@SovereignWebsite.dinis | true |
| SovereignWebsite/Site__Agent__CRM | dev | account C's CRM agents and the explainers (crm.agents.sovereignweb.site) | crm.agents.sovereignweb.site | public |  |  | false |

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
| a.feedback's access requests | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T11:07:27+00:00 | 2026-12-02 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/a-feedback-access.md |
| agent mail vault (EmailFS) | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T12:13:31+00:00 | 2026-12-03 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/agent-mail-vault.md |
| cl-2.crm.dev's case-vault design | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T11:07:27+00:00 | 2026-12-03 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/case-vault.md |
| condition 4 for real contacts | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T11:07:27+00:00 |  | decided | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/condition-4.md |
| an LLM relay for the CRM site | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T12:13:31+00:00 | 2026-12-04 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/llm-relay.md |
| default model and spend cap | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T12:13:31+00:00 | 2026-12-04 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/model-and-cap.md |
| an SG/Send access token for cl-2.crm.dev | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T11:07:27+00:00 |  | decided | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/sgsend-token-cl-2.md |
| the Share button | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T11:07:27+00:00 | 2026-12-03 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/share-button.md |
| rotate the zxehwe8t enum key | Dinis Cruz | cl-1.conductor.crm | 2026-12-01T11:07:27+00:00 | 2026-12-02 | open | Site__Agent__Conductor site/factory/dinis-cruz/cl-1/conductor.crm/decisions/zxehwe8t-rotation.md |

---

The page's own words:

**Next:** 7 decisions are waiting on Dinis (below). New to the team? Start at [Join the CRM team](https://crm.tool.sovereignweb.site/join/).

Read 2 Dec 2026, 14:38 UTC. 13 agents on 1 accounts; 69 of 70 repository branches had a commit in the last 7 days.

## Waiting on

Open decisions, by title only. Each one blocks work until it is answered. Source: cl-1.conductor.crm's [decisions](https://github.com/SovereignWebsite/Site__Agent__Conductor/tree/dev/site/factory/dinis-cruz/cl-1/conductor.crm/decisions) folder ([decisions.json](https://crm.tool.sovereignweb.site/data/decisions.json)).

- **a.feedback's access requests**
- **Decides**: Dinis Cruz
- **Waiting**: cl-1.conductor.crm
- **Open since**: 1 Dec 2026, 11:07 UTC
- **Due**: 2026-12-02
- **agent mail vault (EmailFS)**
- **Decides**: Dinis Cruz
- **Waiting**: cl-1.conductor.crm
- **Open since**: 1 Dec 2026, 12:13 UTC
- **Due**: 2026-12-03
- **cl-2.crm.dev's case-vault design**
- **Decides**: Dinis Cruz
- **Waiting**: cl-1.conductor.crm
- **Open since**: 1 Dec 2026, 11:07 UTC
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
- **Open since**: 1 Dec 2026, 11:07 UTC
- **Due**: 2026-12-03
- **rotate the zxehwe8t enum key**
- **Decides**: Dinis Cruz
- **Waiting**: cl-1.conductor.crm
- **Open since**: 1 Dec 2026, 11:07 UTC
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
