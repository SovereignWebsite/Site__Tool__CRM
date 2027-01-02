// Browser check that the site's pages read board items the same before and after the move to board/ (the ontologist's
// AE, layout board/1): the demo with a made-up task and decision held as companies (the old layout), then the same files
// after the ontologist's dry run, crm/tools/board-migration.mjs --out (as the migration would write it). At 390 px:
// the lead board, Decisions, the decision's page, the task's page, a company link to a board item, and Next for you.
//   node crm/tests/browser-board-items.cjs   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, waitFor } = require('./lib/go.cjs'); // waits for the page asked for, not the previous page's heading
const path = require('path');
const fs = require('fs');
const BASE = 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const j = (x) => JSON.stringify(x), AT = '2026-11-20T12:00:00Z', opts = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];
const ITEMS = {
  'orgs/org-task0001/org.json': j({ schema: 'crm.org/1', id: 'org-task0001', name: 'Task: draw the welcome page (demo)', kind: 'other', added_at: AT }),
  'crm/leads/org-task0001.json': j({ schema: 'crm.lead/1', org: 'org-task0001', stage: 'talking', owner: 'Owner A', next_step: 'Owner A looks at it', next_step_due: '2026-11-25', updated_at: AT }),
  'orgs/org-dec00001/org.json': j({ schema: 'crm.org/1', id: 'org-dec00001', name: 'Decision: keep contacts in the browser (demo)', kind: 'other', added_at: AT }),
  'crm/leads/org-dec00001.json': j({ schema: 'crm.lead/1', org: 'org-dec00001', stage: 'proposal', owner: 'Owner A', next_step: 'Owner A decides', next_step_due: '2026-11-24', updated_at: AT }),
  'crm/decisions/org-dec00001.json': j({ schema: 'crm.decision/1', synthetic: true, org: 'org-dec00001', question: 'Keep contacts in the browser (demo)?', options: opts, asked_at: AT }),
};

// The ontologist's dry run, as a person would run it: the files into a folder, crm/tools/board-migration.mjs --vault
// that folder --out another, and the migrated copy read back (temporary folders, removed after).
function viaTool(files) {
  const os = require('os'), { execFileSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'board-items-')), src = path.join(tmp, 'vault'), out = path.join(tmp, 'out');
  try {
    for (const [p, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(src, p)), { recursive: true }); fs.writeFileSync(path.join(src, p), t); }
    const said = execFileSync(process.execPath, [path.join(__dirname, '..', 'tools', 'board-migration.mjs'), '--vault', src, '--out', out], { encoding: 'utf8' });
    if (/PROBLEM/.test(said)) errors.push(`migration: ${said.split('\n').filter((l) => /PROBLEM/.test(l)).join('; ')}`);
    const back = {}; const walk = (d) => { for (const n of fs.readdirSync(d)) { const q = path.join(d, n); if (fs.statSync(q).isDirectory()) walk(q); else back[path.relative(out, q).split(path.sep).join('/')] = fs.readFileSync(q, 'utf8'); } };
    walk(out); return back;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

async function read(b, layout) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 900 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${layout}: page error ${e.message}`));
  await p.route('**/demo/twin.json', async (r) => {
    const res = await r.fetch(); const bundle = await res.json();
    let files = { ...bundle.files, ...ITEMS };
    if (layout === 'board/1') { files = viaTool(files); check(!!files['board/tasks/org-task0001.json'] && !!files['board/decisions/org-dec00001.json'] && JSON.parse(files['manifest.json']).layout === 'board/1', 'the dry run did not move the items to board/'); }
    await r.fulfill({ response: res, body: JSON.stringify({ ...bundle, files }) });
  });
  const out = {};
  await p.goto(BASE + '#/board'); await p.waitForSelector('table.grid', { timeout: 15000 });
  out.board = await p.$$eval('table.grid a[href^="#/company/"]', (as) => [...new Set(as.map((a) => a.getAttribute('href')))].sort());
  // QA-010: open tasks and waiting decisions stay on the board, below the leads (both layouts alike).
  out.boardTasks = ((await p.textContent('section.board-tasks').catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  out.boardDecisions = ((await p.textContent('section.board-decisions').catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  await p.goto(BASE + '#/decisions'); await p.waitForSelector('.decisions-waiting');
  out.decisions = await p.$$eval('.decisions-waiting .d-q', (h) => h.map((x) => x.textContent.trim()));
  out.decisionLinks = await p.$$eval('.decisions-waiting a', (as) => as.map((a) => a.getAttribute('href')));
  await p.goto(BASE + '#/decision/org-dec00001'); await p.waitForSelector('.decision');
  out.decisionH1 = (await p.textContent('main h1')).trim();
  out.decisionForm = !!(await p.$('#decide'));
  await go(p, BASE + '#/task/org-task0001');
  out.task = ((await p.textContent('main')) || '').replace(/←[^\n]*\n/, '').replace(/\s+/g, ' ').trim();
  await p.goto(BASE + '#/company/org-dec00001'); await waitFor(p, () => location.hash.startsWith('#/decision/'), undefined, { timeout: 5000 }).catch(() => {});
  out.companyDec = new URL(p.url()).hash;
  await p.goto(BASE + '#/company/org-task0001'); await waitFor(p, () => location.hash.startsWith('#/task/'), undefined, { timeout: 5000 }).catch(() => {});
  out.companyTask = new URL(p.url()).hash;
  await go(p, BASE + '#/today');
  out.next = ((await p.textContent('.next-for-you').catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  out.todayItems = ((await p.textContent('.today-items').catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= 390, `${layout}: page is ${sw} px wide`);
  await ctx.close();
  return out;
}

(async () => {
  const b = await chromium.launch();
  const a = await read(b, 'old'), n = await read(b, 'board/1');
  for (const k of Object.keys(a)) check(JSON.stringify(a[k]) === JSON.stringify(n[k]), `${k} differs:\n  old: ${JSON.stringify(a[k])}\n  new: ${JSON.stringify(n[k])}`);
  check(!a.board.some((h) => /org-(task|dec)/.test(h)), `the lead board lists a board item: ${a.board.join(', ')}`);
  check(a.decisions.includes('keep contacts in the browser (demo)'), `Decisions: ${a.decisions.join(' | ')}`);
  check(a.decisionLinks.includes('#/decision/org-dec00001'), `Decisions: no link to the decision's page: ${a.decisionLinks.join(', ')}`);
  check(a.decisionH1 === 'keep contacts in the browser (demo)' && a.decisionForm, `decision page: "${a.decisionH1}", form ${a.decisionForm}`);
  check(/^draw the welcome page \(demo\) ?Stage ?Working ?Owner ?Owner A ?Next ?Owner A looks at it/.test(a.task), `task page: "${a.task.slice(0, 160)}"`);
  check(/^Tasks 1 open (See them on the Tasks board )?Working 1 draw the welcome page \(demo\) Owner A · next: Owner A looks at it/.test(a.boardTasks), `board: tasks "${a.boardTasks}"`);
  check(/^Decisions waiting \d+ .*keep contacts in the browser \(demo\)/.test(a.boardDecisions), `board: decisions "${a.boardDecisions}"`);
  check(/^Also open: 1 task and \d+ decisions? waiting\.$/.test(a.todayItems), `Today: "${a.todayItems}"`);
  check(a.companyDec === '#/decision/org-dec00001' && a.companyTask === '#/task/org-task0001', `company links: ${a.companyDec}, ${a.companyTask}`);
  await b.close();
  console.log('errors:', JSON.stringify(errors, null, 1));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
