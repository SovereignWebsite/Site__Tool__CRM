// Browser check of the agent view of the app's pages (org-task0046, with cl-1.crm.ontologist's pageView), in demo mode,
// at 1440 and 390 px: #/<page>?view=agent shows crm.view/1 as JSON, ?view=md as Markdown, with the page's filters;
// Waiting, Flows and Tasks (no human page yet) open as Markdown; each human page links its agent view; no sideways scroll.
//   node crm/tests/browser-agent-view.cjs   (built site at http://localhost:8765)
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go } = require('./lib/go.cjs'); // waits for the page asked for, not the previous page's heading
const BASE = 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };

(async () => {
  const b = await chromium.launch();
  for (const width of [1440, 390]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${width}: page error ${e.message}`));
    const wide = async (where) => { const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${width} ${where}: page is ${sw} px wide`); };
    const pre = async () => (await p.textContent('pre.agent-view').catch(() => '')) || '';

    for (const page of ['today', 'board', 'hot', 'follow-ups', 'contacts', 'people', 'outbox', 'threads']) {
      await go(p, BASE + `#/${page}`);
      check(!!(await p.$(`.agent-view-links a[href="#/${page}?view=agent"]`)), `${width} ${page}: no link to its agent view`);
      await p.goto(BASE + `#/${page}?view=agent`); await p.waitForSelector('pre.agent-view');
      let v = null; try { v = JSON.parse(await pre()); } catch (e) { errors.push(`${width} ${page}: not JSON (${e.message})`); }
      check(v && v.schema === 'crm.view/1' && v.page === page && v.data !== undefined && Array.isArray(v.flows), `${width} ${page}: not a crm.view/1`);
      await wide(`${page} JSON`);
    }
    await p.goto(BASE + '#/board?owner=Owner%20A&view=agent'); await p.waitForSelector('pre.agent-view');
    const v = JSON.parse(await pre());
    check(v.filters.owner === 'Owner A' && Array.isArray(v.data) && v.data.every((r) => r.owner === 'Owner A'), `${width} board: the owner filter is not applied`);
    await p.goto(BASE + '#/board?view=md'); await p.waitForSelector('pre.agent-view');
    check(/^# /.test(await pre()) && /\| /.test(await pre()), `${width} board: Markdown has no heading or table`);
    // tasks: F16 made #/tasks the Tasks board for people; its Markdown stays at ?view=md.
    for (const page of ['waiting', 'flows', 'tasks?view=md']) {
      await p.goto(BASE + `#/${page}`); await p.waitForSelector('pre.agent-view');
      check(/^# /.test(await pre()), `${width} ${page}: does not open as Markdown`);
    }
    await wide('Markdown');
    // org-task0079: the answer first; Welcome and You have views; the demo's static files answer a plain GET.
    await p.goto(BASE + '#/today?view=md'); await p.waitForSelector('pre.agent-view');
    check(/^# Today\n\n1 decision waits for you/.test(await pre()), `${width} today: Markdown does not lead with the answer`);
    for (const page of ['welcome', 'me']) {
      await p.goto(BASE + `#/${page}?view=agent`); await p.waitForSelector('pre.agent-view');
      let w = null; try { w = JSON.parse(await pre()); } catch {}
      check(w && w.page === page && typeof w.answer === 'string' && w.answer && Array.isArray(w.next), `${width} ${page}: no agent view with an answer`);
    }
    for (const page of ['today', 'decisions', 'people', 'welcome', 'me']) {
      const r = await p.request.get(BASE + `agent/${page}.json`);
      const j = r.ok() ? await r.json().catch(() => null) : null;
      check(j && j.page === page && j.answer && j.record !== undefined, `${width} agent/${page}.json: not served or no answer`);
      const m = await p.request.get(BASE + `agent/${page}.md`);
      check(m.ok() && /^# /.test(await m.text()), `${width} agent/${page}.md: not served as Markdown`);
    }
    await ctx.close();
  }
  await b.close();
  console.log('errors:', JSON.stringify(errors));
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
