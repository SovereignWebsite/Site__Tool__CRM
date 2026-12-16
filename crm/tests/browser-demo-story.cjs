// Browser check of PR #3 item 1 (the ChatGPT team's design review, Site__Tool__CRM PR #3, 952a053): one lead tells one
// story across Today, the Lead board, the company page and Decisions, and the demo says which day its clock reads.
// Demo mode (made-up data): Example Security's lead (o03) and its decision name the same next step, owner (Owner B) and
// deadline (25 Nov), against the demo clock (23 Nov 2026), and nothing still says "Find the right person"; an overdue lead
// is still shown as overdue. 390 and 1440 px, axe on the board.
//   node crm/tests/browser-demo-story.cjs   (built site at http://localhost:8765)
// By cl-2.crm.dev@dinis gen 3, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const text = async (p) => (await p.textContent('main')).replace(/\s+/g, ' ');

(async () => {
  const b = await chromium.launch();
  for (const width of [1440, 390]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } }), p = await ctx.newPage(), at = String(width);
    p.on('pageerror', (e) => errors.push(`${at}: page error ${e.message}`));
    await go(p, BASE + '#/today'); await settle(p, 'main h1');
    check(/Demo clock: 23 Nov 2026; dates here count from it\./.test(await p.textContent('#banner')), `${at}: the banner does not give the demo clock: ${await p.textContent('#banner')}`);
    // The board: the lead's next step, owner and deadline match its decision; nothing asks to find the person.
    await go(p, BASE + '#/board?q=Example%20Security'); await settle(p, 'main h1');
    let t = await text(p);
    check(/Decide on the four-week pilot/.test(t) && /Owner B/.test(t) && /2026-11-25/.test(t), `${at}: the board row does not say the decision, Owner B and 25 Nov: ${t.slice(0, 400)}`);
    check(!/Find the right person/.test(t), `${at}: the board still says Find the right person`);
    const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa']).analyze(); for (const v of r.violations) errors.push(`${at} board: axe ${v.id} (${v.nodes.length})`);
    // An overdue lead is still overdue against the same clock.
    await go(p, BASE + '#/board?due=overdue'); await settle(p, 'main h1');
    check(/overdue, 2026-11-/.test(await text(p)), `${at}: no overdue lead on the board`);
    // The company page: the question, Owner B's consequence and the deadline.
    await go(p, BASE + '#/company/o03'); await settle(p, 'main h1');
    t = await text(p);
    check(/four-week pilot/.test(t) && /Owner B sends the pilot terms/.test(t) && /25 Nov/.test(t), `${at}: the company page lacks the decision, its owner or deadline: ${t.slice(0, 400)}`);
    check(!/Find the right person/.test(t), `${at}: the company page still says Find the right person`);
    // Decisions: the same question, needed by 25 Nov, not overdue.
    await go(p, BASE + '#/decisions'); await settle(p, 'main h1');
    const card = await p.$$eval('.d-card-wrap', (xs) => xs.map((x) => x.textContent.replace(/\s+/g, ' ')).find((x) => /four-week pilot/.test(x)) || '');
    check(/needed by 25 Nov/.test(card) && !/overdue/.test(card), `${at}: the Decisions card reads: ${card.slice(0, 300)}`);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-demo-story (the demo clock in the banner; Example Security: the same decision, Owner B and 25 Nov on the board, company page and Decisions; an overdue lead still overdue; axe; 390 and 1440)');
  process.exit(errors.length ? 1 : 0);
})();
