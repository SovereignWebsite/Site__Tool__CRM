// Browser check of PR #3 items 3 and 4 (the ChatGPT team's design review, Site__Tool__CRM PR #3, 952a053), demo mode:
//   board: Overdue is not in the stage row but on its own Urgency line with Due soon; "Showing N of M" is always there;
//   Overdue with a stage is the intersection; Clear all restores the total; back from a company the filter holds;
//   owner names do not wrap; no sideways scroll; axe.
//   Decisions: every option on a card says what it leads to (its "then", tied by aria-describedby), "No" says the lead
//   is parked, and a link leads to the note before choosing; axe.
//   node crm/tests/browser-board-scan.cjs   (built site at http://localhost:8765)
// By cl-2.crm.dev@dinis gen 3, 16 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle } = require('./lib/go.cjs');
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const BASE = process.env.CRM_BASE || 'http://localhost:8765/';
const errors = [];
const check = (ok, what) => { if (!ok) errors.push(what); };
const axe = async (p, at) => { const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa']).analyze(); for (const v of r.violations) errors.push(`${at}: axe ${v.id} (${v.nodes.length})`); };
const total = async (p) => { const m = /Showing (\d+) of (\d+)/.exec(await p.textContent('#board-total').catch(() => '')); return m ? [+m[1], +m[2]] : null; };

(async () => {
  const b = await chromium.launch();
  for (const width of [1440, 390]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } }), p = await ctx.newPage(), at = String(width);
    p.on('pageerror', (e) => errors.push(`${at}: page error ${e.message}`));
    await go(p, BASE + '#/board'); await settle(p, 'main h1');
    check(!/Overdue/.test(await p.textContent('.stages')), `${at}: Overdue is still in the stage row`);
    const urg = (await p.textContent('.urgency')).replace(/\s+/g, ' ');
    const od = +(/Overdue (\d+)/.exec(urg) || [])[1], ds = /Due soon \d+/.test(urg);
    check(od > 0 && ds, `${at}: the Urgency line reads "${urg}"`);
    const all = await total(p); check(all && all[0] === all[1] && all[1] > 0, `${at}: no total with no filter (${all})`);
    check(await p.$eval('table.grid td.owner', (td) => getComputedStyle(td).whiteSpace === 'nowrap').catch(() => false), `${at}: owner names can wrap`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= width, `${at}: page is ${sw} px wide`);
    await axe(p, `${at} board`);
    // Overdue alone, then with a stage: the intersection.
    await p.click('.urgency a.warn'); await settle(p, 'main h1');
    const o = await total(p); check(o && o[0] === od && o[1] === all[1], `${at}: Overdue shows ${o} (expected ${od} of ${all[1]})`);
    const stage = await p.$eval('table.grid tbody tr td:nth-child(2) a', (a) => new URL(a.href).hash.match(/stage=([a-z-]+)/)?.[1] || '');
    await go(p, BASE + `#/board?due=overdue&stage=${stage}`); await settle(p, 'main h1');
    const both = await total(p), stages = await p.$$eval('table.grid tbody tr td:nth-child(2)', (xs) => xs.map((x) => x.textContent.trim()));
    const dues = await p.$$eval('table.grid tbody tr td:nth-child(6)', (xs) => xs.map((x) => /overdue,/.test(x.textContent)));
    check(both && both[0] >= 1 && both[0] <= o[0] && dues.every(Boolean) && new Set(stages).size === 1, `${at}: Overdue with ${stage} is not the intersection (${both}, ${stages.join('/')})`);
    // Back from a company, the filter holds.
    await p.click('table.grid tbody tr td:first-child a'); await settle(p, 'main h1');
    await p.goBack(); await settle(p, 'main h1');
    const back = await total(p); check(back && back[0] === both[0] && /due=overdue/.test(p.url()), `${at}: back from a company the board shows ${back} at ${p.url()}`);
    await p.click('#board-total a[href="#/board"]'); await settle(p, 'main h1');
    const cleared = await total(p); check(cleared && cleared[0] === all[1], `${at}: Clear all shows ${cleared}`);
    // Decisions: each option says what follows.
    await go(p, BASE + '#/decisions'); await settle(p, 'main h1');
    const opts = await p.$$eval('.d-opts-then li', (xs) => xs.map((li) => { const bt = li.querySelector('button'), d = bt?.getAttribute('aria-describedby'); return { label: bt?.textContent.trim(), then: d ? document.getElementById(d)?.textContent.trim() : '' }; }));
    check(opts.length >= 3 && opts.every((x) => /^Then .+\.$/.test(x.then)), `${at}: options without their consequence: ${JSON.stringify(opts.filter((x) => !x.then)).slice(0, 200)}`);
    check(opts.some((x) => x.label === 'No' && /park the lead/.test(x.then)), `${at}: "No" does not say the lead is parked`);
    check(await p.$$eval('.d-card-wrap a', (as) => as.some((a) => /^Add a note first$/.test(a.textContent.trim()))), `${at}: no way to the note before choosing`);
    await axe(p, `${at} decisions`);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? `FAIL: ${errors.join(' | ')}` : 'PASS: browser-board-scan (Urgency apart from the stages, Showing N of M always, Overdue with a stage the intersection, Clear all restores, back keeps the filter, owners on one line; Decisions options say what follows, No parks, note first; axe; 390 and 1440)');
  process.exit(errors.length ? 1 : 0);
})();
