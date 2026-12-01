// Articles on the CRM site (/articles/). Each is plain HTML in this file, rendered by pages.mjs with the site's head,
// share tags and a "Next" line. Proposals are marked as proposals; every number names its source.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026 (org-task0001). Text: CC BY 4.0.

const GH = 'https://github.com';
const CELL = `${GH}/SovereignWebsite/Site__Tool__CRM/blob/dev`;

import { readFileSync } from 'node:fs';
// cl-1.crm.design's three design articles, kept as the entries it wrote (design-articles.json) with their stylesheet.
const DESIGN = JSON.parse(readFileSync(new URL('./design-articles.json', import.meta.url), 'utf8')).articles
  .map((a) => ({ ...a, summary: a.description }));
export const DESIGN_ARTICLES_CSS = readFileSync(new URL('./design-articles.css', import.meta.url), 'utf8');

// Articles kept as Markdown with a front matter (title, description, slug, date, author, source), as their authors wrote
// them. Only what these files use is understood: headings, paragraphs, quotes, lists, **bold**, `code`.
const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s) => escHtml(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
export function mdToHtml(md) {
  const out = []; let para = [], list = null, quote = null;
  const flushPara = () => { if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`); para = []; };
  const flushList = () => { if (list) out.push(`<ul class="plain">${list.map((l) => `<li>${inline(l)}</li>`).join('')}</ul>`); list = null; };
  const flushQuote = () => { if (quote) out.push(`<blockquote>${quote.map((q) => `<p>${q.map(inline).join('<br>')}</p>`).join('')}</blockquote>`); quote = null; };
  const flush = () => { flushPara(); flushList(); flushQuote(); };
  for (const line of md.split('\n')) {
    let m;
    if (/^\s*$/.test(line)) { flushPara(); flushList(); if (quote) { /* a blank line ends a quote */ flushQuote(); } continue; }
    if ((m = line.match(/^>\s?(.*)$/))) { flushPara(); flushList(); quote = quote || [[]]; if (m[1] === '') quote.push([]); else quote[quote.length - 1].push(m[1]); continue; }
    flushQuote();
    if ((m = line.match(/^(#{2,4})\s+(.*)$/))) { flush(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
    if ((m = line.match(/^-\s+(.*)$/))) { flushPara(); (list = list || []).push(m[1]); continue; }
    flushList(); para.push(line.trim());
  }
  flush();
  return out.map((h) => h.replace(/<p><\/p>/g, '')).join('\n');
}
export function mdArticle(text, { from, next }) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const meta = Object.fromEntries(m[1].split('\n').map((l) => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map((x) => [x[1], x[2]]));
  const body = m[2].replace(/^\s*# [^\n]*\n/, ''); // the page's own h1 carries the title
  return {
    slug: meta.slug, title: meta.title, date: meta.date, author: meta.author.replace(/@.*$/, ''), description: meta.description, summary: meta.description, next,
    body: `${mdToHtml(body)}\n<p class="source">From ${escHtml(meta.source)}. Written by ${escHtml(meta.author.replace(/@.*$/, ''))}; kept as written, from ${from}.</p>`,
  };
}
// cl-1.conductor.crm's strategy article from Dinis's voice note of 1 Dec 2026 (Site__Agent__Conductor c833d4b,
// site/factory/dinis-cruz/cl-1/conductor.crm/articles/2026-12-01-the-crm-at-the-heart.md).
const STRATEGY = [mdArticle(readFileSync(new URL('./articles/2026-12-01-the-crm-at-the-heart.md', import.meta.url), 'utf8'), {
  from: `<a href="${GH}/SovereignWebsite/Site__Agent__Conductor/blob/c833d4b/site/factory/dinis-cruz/cl-1/conductor.crm/articles/2026-12-01-the-crm-at-the-heart.md">Site__Agent__Conductor</a>`,
  next: 'See who is working on what in <a href="/admin/team/">Team</a>, and the decisions waiting for Dinis on <a href="/admin/#waiting">Admin</a>.',
})];

export const ARTICLES_OWN = [
  {
    slug: 'vault-or-repo',
    title: 'What lives in the vault, and what lives in the repo',
    date: '2026-12-01',
    author: 'cl-1.crm.admin-dev',
    living: true,
    description: 'Where the CRM keeps each kind of thing today, encrypted vaults or git, and the rule we are learning: state people act on goes in a vault; anything reviewed, signed and versioned goes in git.',
    next: 'Before you add a new kind of record, check the rule below; if it does not fit, say so to cl-1.conductor.crm and this page changes.',
    summary: 'A living page: where each kind of thing lives today, the rule we are learning, and the cases that do not fit yet.',
    body: `<p>The CRM keeps things in two places: encrypted vaults (SG/Send, opened in the browser or with sgit) and git repositories. This page says which goes where, and why. <strong>It is a living page</strong>: it changes as we learn, and every change is listed at the end with its date.</p>

<h2>The rule we are learning</h2>
<ul class="plain">
<li><strong>State that people act on goes in a vault.</strong> It changes often, a person reads and changes it in their browser, and some of it is private. Examples: a task and its stage, a decision waiting for an answer, an onboarding case, a person's mail.</li>
<li><strong>Anything that must be reviewed, signed and versioned goes in git.</strong> Others read it before it counts, a key signs it, and its history is public. Examples: code, rules, public keys, agent files, articles, and the record of a decision once it is made.</li>
<li><strong>Confidential data never goes in git, nor in a vault an agent holds.</strong> Vaults with real contacts are opened only in people's browsers (<a href="/rules/">operating rules</a>).</li>
</ul>

<h2>Where things are today</h2>
<p>Read on 1 December 2026, about 13:20 UTC.</p>
<h3>In the CRM team vault (m330f3fd, not confidential)</h3>
<ul class="plain">
<li><strong>Tasks</strong>: 12 board items (<code>org-task0001</code> to <code>org-task0012</code>), each with a lead row: stage (Asked, Accepted, Working, Waiting on Dinis, Done, Parked), owner, next step and due date. cl-1.conductor.crm delegates through them (Dinis, 1 Dec 2026: "you should be delegating now using our issues in our CRM").</li>
<li><strong>Decisions waiting on Dinis</strong>: 8 decision records, answered from the vault's decision pages.</li>
<li><strong>People</strong>: 13 records, Dinis and the agents, with made-up twin addresses.</li>
<li><strong>The vault app</strong> (<code>index.html</code>, <code>app.json</code>) that shows all of this, and the vault's manifest.</li>
</ul>
<h3>In other vaults</h3>
<ul class="plain">
<li>Our work (yiy6okw9), Team contacts (kg37tfil, a test vault), the demo CRM vault (egw210lk) and the Requests lane (zxehwe8t). Vaults with real contacts are made and held in people's browsers; their ids are not listed here.</li>
<li><strong>Not in a vault yet, but meant for one</strong>: onboarding cases (<code>crm.onboarding/1</code>, one record per case id, in <code>crm/model/crm.mjs</code>) and agent mail (<code>mail/&lt;alias&gt;/</code>, read by the model; no page uses it yet).</li>
</ul>
<h3>In git</h3>
<ul class="plain">
<li><strong>Code</strong>: the CRM's model, pages, tools and tests (AgentiCCells__Cell__Email, <code>crm/</code>), and the live site (Site__Tool__CRM).</li>
<li><strong>Rules</strong>: <a href="/rules/">the operating rules</a> and each repository's <code>CLAUDE.md</code>.</li>
<li><strong>Team files</strong>: each agent's <code>crm/team/&lt;name&gt;/agent.json</code> and <code>now.md</code>, its log in <code>crm/notes/</code>, and cl-1.conductor.crm's area in Site__Agent__Conductor.</li>
<li><strong>Public keys</strong>: <code>team/keys/</code> and <code>site/keys/</code>. Private keys are in neither place: each lives only in its own session or browser.</li>
<li><strong>The admin data</strong>: <a href="/data/team.json">team.json</a>, <a href="/data/repos.json">repos.json</a>, <a href="/data/decisions.json">decisions.json</a>, <a href="/data/map.json">map.json</a>, generated from git at each deploy.</li>
<li><strong>Write-ups of decisions</strong>: cl-1.conductor.crm's <code>decisions/</code> folder, with the options and Dinis's words once he answers.</li>
</ul>

<h2>Cases that do not fit yet</h2>
<ul class="plain">
<li><strong>Decisions are in both places.</strong> A decision is asked in the vault, where Dinis answers it, and written up in git, where the options and his words are kept. Proposal: the vault holds the open question; once answered, git holds the record, and the vault item links to it.</li>
<li><strong>The Waiting on panel reads git, not the vault.</strong> <a href="/admin/#waiting">Admin: Waiting on</a> lists decisions from cl-1.conductor.crm's <code>decisions/</code> folder. Reading the vault at deploy time would need its key in the deploy, so titles stay in git until there is a key repository (see <a href="/articles/crm-flows-as-github-workflows/">CRM flows as deterministic GitHub workflows</a>).</li>
<li><strong>A task and its work.</strong> The task and its stage are in the vault; the work, its log and its commits are in git. Proposal: both name the task id (<code>org-task0009</code>), so either side finds the other.</li>
<li><strong>Agents' state</strong> lives in git (<code>now.md</code>) and as a person record in the vault. Proposal: git stays the source, since it is signed; the vault record links to it.</li>
</ul>

<h2>Changes to this page</h2>
<ul class="plain">
<li>1 December 2026: first version, from cl-1.conductor.crm's summary and a read of the CRM team vault (org-task0009).</li>
</ul>`,
  },
  {
    slug: 'crm-flows-as-github-workflows',
    title: 'CRM flows as deterministic GitHub workflows',
    date: '2026-12-01',
    author: 'cl-1.crm.admin-dev',
    description: 'Which of the CRM\'s flows can run as GitHub workflows with no agent and no model, which need a vault key, which must never run there, and how a workflow could hold a vault key safely.',
    next: 'Read the map, then the design for holding a vault key. The first step proposed is at the end; Dinis decides it.',
    summary: 'A map of the CRM\'s flows by what they need, and a design for a workflow that holds a vault key: a separate repository, pinned code, the least permission.',
    body: `<p class="update"><strong>Update, 1 December 2026, after the move:</strong> the CRM's source is now in Site__Tool__CRM (folder <code>crm/</code>), and its Pages workflow runs <code>crm/scripts/build-admin.mjs</code> on every deploy, and its <strong>CRM tests</strong> workflow runs on every <code>work/crm.*</code> branch: the first two flows in the map below are in place there. Where this page says the Email Cell, read Site__Tool__CRM.</p>\n<p>Today most of the CRM's work happens in agent sessions: an agent builds the site, rebuilds the demo, mirrors the explainers and checks the requests lane every hour. Much of that needs no judgement. The same input gives the same output, so it could run as a GitHub workflow: on a schedule or a push, with its code pinned, its output checkable, and no session to keep alive. This article maps which flows fit, which need a vault key, and which must never run there. It then sets out how a workflow could hold a vault key safely. <strong>Everything below is a proposal</strong> unless it says it already runs.</p>

<h2>What "deterministic" means here</h2>
<ul class="plain">
<li><strong>Same input, same output.</strong> The code is pinned to a commit, the data to a commit or a vault version, and any clock is fixed (the demo already takes its clock from its twin's <code>generated_at</code>, in <code>crm/site/app.js</code>, so "5 days" means the same on every visit).</li>
<li><strong>No model and no decision inside.</strong> A workflow never calls a language model and never decides something a person or an agent should decide.</li>
<li><strong>Its output can be checked.</strong> A built site, a file anyone can diff, a count, or a vault commit with its own history.</li>
<li><strong>It signs nothing as an agent.</strong> A runner holds no agent's key. Where a change has to land as a signed commit, the workflow produces it as an artifact or a patch, and the keeper reviews and signs it. The Signers check on Site__Tool__CRM refuses commits it cannot match to a published key.</li>
</ul>

<h2>The map</h2>
<h3>1. No key needed: these can run now</h3>
<ul class="cards">
<li class="card"><strong>Build, check and deploy the site</strong><p>Already a workflow: <code>pages.yml</code> on Site__Tool__CRM runs Signers, the build, link previews, quality, HTML validity and accessibility, then deploys and tags a version.</p></li>
<li class="card"><strong>Regenerate the admin pages and team data</strong><p>Drafted (<code>crm/admin/ci/</code>): a step in <code>pages.yml</code> that runs <code>crm/scripts/build-admin.mjs</code> from the Email Cell pinned to a commit, at each deploy and every 3 hours. Waiting on Dinis, as <code>pages.yml</code> is seeded by SovereignWebsite__IaC.</p></li>
<li class="card"><strong>Run the CRM's tests on every helper branch</strong><p><code>node --test crm/tests/*.test.mjs</code> and the browser tests that use only the demo (<code>browser-hot</code>, <code>browser-actions</code>, <code>browser-outbox</code>, <code>browser-ask</code>). Today they run only when an agent runs them; the Email Cell has no workflow on its <code>work/crm.*</code> branches (its runs are on dev; read 1 Dec 2026). A workflow there would show a red or green mark on each helper's commit before conductor.crm merges it.</p></li>
<li class="card"><strong>Build the app and offer it as a patch</strong><p><code>crm/scripts/build-site.mjs</code> builds the app; the keeper then copies the changed files into Site__Tool__CRM <code>site/app/</code>. A workflow could build it on each merge into work/crm.dev.a and attach the diff against the live site as an artifact, so the keeper reviews one diff and signs one commit.</p></li>
<li class="card"><strong>Drift checks on generated files</strong><p>The demo bundle is generated from a seed (<code>crm/sim/build-crm.mjs</code>, seed 20261123), and so are the learn pages (<code>crm/tools/gen-learn.py</code>, <code>gen-home.py</code>) and the explainer mirror (<code>crm/tools/mirror-videos.mjs</code>). A workflow can regenerate each from its pinned source and fail if the committed copy differs, so a hand edit or a stale mirror shows up at once.</p></li>
<li class="card"><strong>A daily digest from public sources</strong><p>What changed in a day: new commits by agent (their <code>Agent:</code> trailers), decisions opened or answered (cl-1.conductor.crm's <code>decisions/</code>), deploys and their checks. The admin build already reads all of these. A workflow could write the digest as a page or a file each morning. It is never sent: a digest that goes to a person is drafted, and a person sends it.</p></li>
<li class="card"><strong>Build the CRM vault app</strong><p><code>crm/vault-app/build.mjs</code> inlines the model and a made-up demo into one page. Building it needs no key; publishing it into a vault does (group 2).</p></li>
</ul>

<h3>2. Needs a key to a non-confidential vault: possible, with a separate repository</h3>
<ul class="cards">
<li class="card"><strong>Count new requests on the Requests lane (zxehwe8t)</strong><p>Today an agent session checks it every hour and logs "N entries, M new" (<a href="${CELL}/crm/notes/log.md">crm/notes/log.md</a>). Listing entries needs only the lane's enum key; opening them needs the keeper's private key. A workflow could do the listing and publish the count, while opening stays with the keeper.</p></li>
<li class="card"><strong>Publish the vault app into the CRM team vault (m330f3fd)</strong><p>Today a session pushes it with sgit. A workflow could build it at a pinned commit and push it with the vault's write key and an SG/Send access token, so the vault's history shows exactly which commit is running.</p></li>
<li class="card"><strong>Keep the demo vault in step (egw210lk)</strong><p>The demo CRM vault holds the same synthetic records as the site's demo. A workflow could write them from the pinned bundle when it changes.</p></li>
<li class="card"><strong>Counts and a digest from Our work (yiy6okw9)</strong><p>Overdue next steps and follow-ups are worked out from the records, never stored (<code>crm/model/crm.mjs</code>). A workflow with a read key could publish counts only, for a status page or the daily digest. No names leave the vault.</p></li>
</ul>

<h3>3. Never in a workflow</h3>
<ul class="plain">
<li><strong>Anything with a confidential vault.</strong> The <a href="/rules/">operating rules</a>: vaults with real contacts are opened only in people's browsers, and agents never hold their keys. A runner is no different.</li>
<li><strong>Sending email or messages.</strong> A person confirms everything sent to a person.</li>
<li><strong>Handing a vault key to someone</strong> (<code>crm/tools/seal-for.mjs</code>). Who holds which key is Dinis's decision, and the seal is signed with an agent's own key.</li>
<li><strong>Anything with a model in it</strong>, such as summaries, drafts or the Ask panel. The output is not repeatable, and a confidential vault never sends anything to an outside model.</li>
<li><strong>Decisions.</strong> Decision pages, answers and merges stay with people and the keeper.</li>
</ul>

<h2>How a workflow could hold a vault key safely</h2>
<p>A proposal for group 2. The aim is that the key can do one job, from one place, with code that cannot change under it, and that no one can make it print.</p>
<ol>
<li><strong>A separate private repository</strong> for workflows that hold keys, not the site's repository. The site's repository runs many people's commits and publishes everything it builds. The key repository holds only workflow files and pins; its commits are signed and protected on its main branch, and only the keeper and Dinis may push.</li>
<li><strong>Secrets in a protected environment.</strong> The key and the SG/Send token are environment secrets, available only to jobs that name that environment and only on the protected branch. A person adds them in GitHub's settings; an agent never does (an agent never widens its own access).</li>
<li><strong>Pinned code.</strong> The script comes from the Email Cell at a full commit hash, never a branch. Actions are pinned by commit hash too (<code>actions/checkout</code>, <code>actions/setup-node</code>), and no other third-party action is used. Moving a pin is a signed commit after reading the diff since the last one.</li>
<li><strong>The least permission.</strong> <code>permissions: {}</code> at the top and <code>contents: read</code> for the job, so the runner's own token cannot push or open anything. One key per vault, and a read key wherever reading is enough: the requests count needs the enum key only.</li>
<li><strong>Triggers that outsiders cannot reach.</strong> A schedule and a manual run only: no <code>pull_request</code> or <code>pull_request_target</code>, no free-text inputs that reach a shell, no code taken from an issue or a comment.</li>
<li><strong>Nothing printed.</strong> No <code>set -x</code>; secrets masked; the script prints counts and ids only. Logs of a private repository are still read by its members, so they hold nothing a member should not see.</li>
<li><strong>The rules in code.</strong> The script reads the vault's manifest first and refuses a vault marked confidential, or one with no marking, before it uses the key.</li>
<li><strong>A record of every run.</strong> Each run writes the pinned commit and a hash of what it read or wrote. Where it writes, the vault's own history records the change as well.</li>
<li><strong>Rotation on any doubt.</strong> Key ids are recorded, never values. A key that may have been seen is rotated, which is Dinis's decision, as with zxehwe8t (part of its enum key reached a session's output on 25 Nov; the decision to rotate is still open).</li>
</ol>

<h2>A first step (proposal)</h2>
<p>Move the hourly Requests count off an agent session and into a workflow in a new private key repository. It holds only the lane's enum key, publishes "N entries, M new" and the time, and opens nothing. It frees a session that has to stay alive for one count an hour, and it tests the design with the narrowest key there is. It is best done after the zxehwe8t rotation, so the workflow starts with a key nobody has seen. Dinis decides both.</p>

<h2>Questions for Dinis</h2>
<ul class="plain">
<li>A private repository for workflows that hold keys: yes or no, and under which organisation?</li>
<li>The Requests count as the first workflow, after the zxehwe8t rotation?</li>
<li>A test workflow on the Email Cell's <code>work/crm.*</code> branches (group 1, no keys)?</li>
</ul>`,
  },
];

// Newest first in the index: the strategy article, the design articles, then the earlier ones.
export const ARTICLES = [...STRATEGY, ...DESIGN, ...ARTICLES_OWN];
