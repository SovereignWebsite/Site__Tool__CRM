// Browser check of F5 (crm/site/person-view.mjs): one person's page, everything captured. Serves crm/_build/site on 8774 and
// adds made-up day folders to the demo bundle as it loads. At 390, 900 and 1440: #/person/<id> shows the name, "What we
// captured" first, notes open and other files folded, text escaped with hidden characters marked; the event person page links
// to it; Contacts names link to it; an unknown id says Not found; nothing on these pages writes; axe finds nothing in #main.
//   node crm/scripts/build-site.mjs && NODE_PATH=<folder with @axe-core/playwright@4.10.1>/node_modules:<playwright's node_modules> node crm/tests/browser-person.cjs
// Made-up people only. By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026. Apache-2.0.
const { chromium } = require('playwright');
const { go, settle, textIs, waitFor } = require('./lib/go.cjs'); // eval-free waits (CSP); go() waits past index.html's placeholder h1
let AxeBuilder; try { ({ AxeBuilder } = require('@axe-core/playwright')); } catch { console.log('NOT RUN: @axe-core/playwright@4.10.1 is not on NODE_PATH'); process.exit(2); }
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');

const BUILD = 'crm/_build/site', PORT = 8774, ORIGIN = `http://localhost:${PORT}`;
if (!fs.existsSync(path.join(BUILD, 'person-view.mjs'))) { console.log(`NOT RUN: no built site with person-view.mjs at ${BUILD} (run node crm/scripts/build-site.mjs first)`); process.exit(2); }
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: BUILD, stdio: 'ignore' });

const j = (o) => JSON.stringify(o);
const rec = (slug, day, extra = {}) => j({ schema: 'bh.person/1', id: `person:${slug}`, day, name: 'Ana Example', role: 'Made-up role', org: 'Example Org', met: 'At the made-up stand', questions: ['First?', 'Second?'], source: { file: 'x' }, ...extra });
const DAYS = {
  'days/2026-12-09/people/ana-a/record.json': rec('ana-a', '2026-12-09'),
  'days/2026-12-09/people/ana-a/notes.md': 'Day one notes, made up.\n<script>window.PWNED=1</script>\n',
  'days/2026-12-10/people/ana-a/record.json': rec('ana-a', '2026-12-10', { met: 'Again, at the made-up talk' }),
  'days/2026-12-10/people/ana-a/notes.md': 'Day two notes, made up ‮ here.\n',
  'days/2026-12-10/people/ana-a/draft.md': 'Subject: Hello\n\nHello Ana\n',
  'days/2026-12-10/people/ana-a/analysis-company.md': 'A made-up analysis.\n',
  'days/2026-12-10/people/ana-a/carousel/slide-1.md': 'Slide words\n',
  // E2: a made-up open email for company o01 and a logged action naming p01, so What changed has something to link.
  'drafts/d-made-up1.json': j({ v: 1, id: 'd-made-up1', crm: { org: 'o01', person: 'p01' }, to: ['tomas.quinn@analytics.example.com'], subject: 'Made-up', text: 'Made-up.', created_at: '2026-11-22T09:00:00Z', created_by: 'Made-up Owner' }),
  'crm/actions/a-made-up1.json': j({ schema: 'crm.action/1', id: 'a-made-up1', org: 'o01', person: 'p01', kind: 'call', direction: 'out', at: '2026-11-22T10:00:00Z', by: 'Made-up Owner', summary: 'Made-up call', logged_at: '2026-11-22T10:00:00Z' }),
};

let bad = 0;
const check = (tag, what, ok, more = '') => { console.log(tag, what, ok ? 'ok' : `FAIL ${more}`); if (!ok) bad++; };
const axeIds = async (page) => (await new AxeBuilder({ page }).include('#main').analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);

(async () => {
  await new Promise((r) => setTimeout(r, 600));
  const browser = await chromium.launch();
  try {
    for (const width of [390, 900, 1440]) {
      const tag = `[${width}]`, ctx = await browser.newContext({ viewport: { width, height: 800 } }), p = await ctx.newPage(), writes = [], errors = [];
      p.on('request', (r) => { if (r.method() !== 'GET') writes.push(`${r.method()} ${r.url()}`); });
      p.on('pageerror', (e) => errors.push(e.message));
      await p.route('**/demo/twin.json', async (route) => {
        const res = await route.fetch(), b = await res.json();
        b.files = { ...b.files, ...DAYS, 'people/p01.json': JSON.stringify({ ...JSON.parse(b.files['people/p01.json']), email_basis: { text: 'Made-up: asked us to write', by: 'Made-up Owner', at: '2026-11-20T10:00:00Z' } }) };
        await route.fulfill({ response: res, body: JSON.stringify(b), headers: { ...Object.fromEntries(Object.entries(res.headers()).filter(([k]) => !/^(content-length|content-encoding|transfer-encoding)$/i.test(k))), 'content-type': 'application/json' } });
      });
      await go(p, `${ORIGIN}/#/person/ana-a`); await textIs(p, '#main h1', /^Ana Example$/); await settle(p, '.captured-day h3');
      check(tag, 'the page names them', (await p.locator('#main h1').textContent()) === 'Ana Example');
      const h2s = await p.locator('#main h2').allTextContents();
      check(tag, 'What we captured comes first', h2s[0] === 'What we captured', JSON.stringify(h2s));
      const days = await p.locator('.captured-day h3').allTextContents();
      check(tag, 'days newest first', days.length === 2 && /10 Dec/.test(days[0]) && /9 Dec/.test(days[1]), JSON.stringify(days));
      check(tag, 'each day shows its debrief and links to it', await p.locator('.captured-day .debrief-text').count() === 2 && await p.locator('.captured-day a[href^="#/debrief/"]').count() === 2);
      check(tag, 'other files by name only', /Other files: analysis-company\.md, carousel\/slide-1\.md, draft\.md/.test(await p.locator('.captured-day').first().textContent()) && !/A made-up analysis/.test(await p.locator('#main').textContent()));
      const main = await p.locator('#main').innerHTML();
      check(tag, 'notes are text, never markup', main.includes('&lt;script&gt;') && await p.evaluate(() => window.PWNED) === undefined);
      check(tag, 'a hidden character is said, as on the debrief page', /1 character that does not show/.test(await p.locator('#main').textContent()));
      check(tag, 'record fields kept, folded', /Again, at the made-up talk/.test(await p.locator('.captured-day').first().textContent()));
      check(tag, 'no page scrolls sideways', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      check(tag, 'in the demo, pictures say where they show', /Pictures show when you open the vault itself/.test(await p.locator('#person-pictures .pictures-status').textContent()));
      // P2 with a made-up in-memory vault: a real 1x1 png, a file named .png that is not one, and a badge photo that is missing.
      const got = await p.evaluate(async () => {
        const PP = await import('./person-photos.mjs');
        const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 218, 99, 252, 207, 192, 80, 15, 0, 4, 133, 1, 128, 132, 169, 140, 33, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]) /* the same 1x1 png, as bytes */;
        const files = { 'days/2026-12-10/people/ana-a/shot.png': png, 'days/2026-12-10/people/ana-a/carousel/fake.png': new TextEncoder().encode('<html><body>not a picture</body></html>') };
        const vault = { needsLoading: () => false, getFile: async (f, n) => files[(f.slice(1) + '/' + n)],
          listFolder: (folder) => { const pre = folder.slice(1) + '/', m = new Map(); for (const k of Object.keys(files)) if (k.startsWith(pre)) { const [h, ...t] = k.slice(pre.length).split('/'); m.set(h, t.length ? { name: h, type: 'folder' } : { name: h, type: 'file', size: files[k].length }); } return m.size ? [...m.values()] : null; } };
        const box = document.querySelector('#person-pictures'); box.querySelector('.pictures').replaceChildren();
        const urls = await PP.fillPictures(document.querySelector('#main'), vault, { days: [{ day: '2026-12-10', path: 'days/2026-12-10/people/ana-a/', photo: 'days/2026-12-10/photos/09-badge-ana-a.jpg' }] });
        const img = box.querySelector('img'); img.scrollIntoView(); await new Promise((ok) => (img.complete && img.naturalWidth ? ok() : (img.addEventListener('load', ok, { once: true }), img.addEventListener('error', ok, { once: true }), setTimeout(ok, 5000)))); // lazy: Chromium 131 loads it only near the view, as Safari does
        return { urls, srcs: [...box.querySelectorAll('img')].map((i) => i.src), alt: img.alt, w: img.naturalWidth, status: box.querySelector('.pictures-status').textContent, caps: [...box.querySelectorAll('figcaption')].map((c) => c.textContent), notes: [...box.querySelectorAll('figure p')].map((x) => x.textContent) };
      });
      check(tag, 'one picture shown from a blob: URL and decoded', got.srcs.length === 1 && got.srcs[0].startsWith('blob:') && got.w === 1 && got.alt === 'Picture from 2026-12-10', JSON.stringify(got));
      check(tag, 'the missing badge photo and the false picture are said plainly', JSON.stringify(got.notes) === JSON.stringify(['It is not in the vault.', 'It is not a picture we show (png, jpeg, webp or gif).']), JSON.stringify(got.notes));
      check(tag, 'the count is said', got.status.startsWith('1 of 3 pictures shown'), got.status);
      const a = await axeIds(p); check(tag, 'axe: nothing in #main', !a.length, a.join(', '));
      await go(p, `${ORIGIN}/#/event/days-2026-12-09/ana-a`);
      await p.click('text=Everything we captured about them'); await waitFor(p, () => location.hash === '#/person/ana-a'); await textIs(p, '#main h1', /^Ana Example$/);
      check(tag, 'the event person page links to it', (await p.locator('#main h1').textContent()) === 'Ana Example');
      await go(p, `${ORIGIN}/#/contacts`); await settle(p, '#main table');
      const first = p.locator('#main table tbody tr td:first-child a').first(), href = await first.getAttribute('href'), name = await first.textContent();
      await first.click(); const opened = await waitFor(p, (n) => document.querySelector('#main h1')?.textContent === n && /^#\/person\//.test(location.hash), name, { timeout: 5000 }).then(() => true, () => false);
      check(tag, 'a Contacts name opens their page', /^#\/person\//.test(href) && opened, href);
      await go(p, `${ORIGIN}/#/contacts`); await settle(p, '#main table');
      const co = await p.locator('#main table tbody tr td:nth-child(2) a').first().getAttribute('href');
      await go(p, `${ORIGIN}/${co}`);
      check(tag, 'a company page links its people to their pages (P3)', await p.locator('#main a[href^="#/person/"]').count() > 0, co);
      // E2: What changed links its words; a thread page shows who and when, never the text.
      await go(p, `${ORIGIN}/#/today`);
      const recentLinks = await p.locator('ol.recent li a[href^="#/person/"], ol.recent li a[href^="#/outbox#"]').count();
      check(tag, 'E2: What changed lines link to the person or the open email', recentLinks > 0, String(recentLinks));
      await go(p, `${ORIGIN}/#/thread/t-001`);
      const th = await p.locator('#main').textContent();
      check(tag, 'E2: a thread page names it, links the person, shows no mail text', (await p.locator('#main h1').textContent()) === 'Slides for Monday' && await p.locator('#main a[href="#/person/p01"]').count() === 1 && !/Best wishes/.test(th), th.slice(0, 160));
      const ax2 = await axeIds(p); check(tag, 'E2: axe on the thread page', !ax2.length, ax2.join(', '));
      // E1: write to them from their page, up to the confirm step (the demo writes nothing).
      await go(p, `${ORIGIN}/#/person/p02`);
      check(tag, 'E1: no basis, no form, and it says where to record one', await p.locator('#write-email').count() === 0 && /No basis for email is recorded for them yet/.test(await p.locator('#main').textContent()));
      await go(p, `${ORIGIN}/#/person/p01`);
      // E: beside the form, a Gmail draft in Sovereign Mail (its own site, new tab, no opener or referrer), To after '#' only.
      const wm = await p.$eval('#write-in-mail', (x) => ({ href: x.getAttribute('href'), target: x.target, rel: x.rel })).catch(() => null);
      check(tag, 'E: Write to them offers a Gmail draft in Sovereign Mail with To after #', !!wm && /^https:\/\/gmail\.google\.tool\.sovereignweb\.site\/app\/draft\/#to=[^?#]+(@|%40)[^?#]+$/.test(wm.href) && wm.target === '_blank' && wm.rel === 'noopener noreferrer', JSON.stringify(wm));
      await p.click('text=Write to them'); await p.fill('#e-subject', 'Made-up subject'); await p.fill('#e-text', 'Made-up text.');
      await p.click('#write-email button[type=submit]'); await p.waitForSelector('#pending', { timeout: 5000 }).catch(() => {});
      const pend = (await p.locator('#pending').textContent().catch(() => '')) || '';
      check(tag, 'E1: Write to them reaches the confirm step with one new Outbox draft', /(Write this email to the Outbox|Reached before: write this email anyway)\?/.test(pend) && /This file will be written/.test(pend), pend.slice(0, 200));
      const ax = await axeIds(p); check(tag, 'E1: axe on the open form and confirm step', !ax.length, ax.join(', '));
      // S3: the day's list links each person to their page.
      await go(p, `${ORIGIN}/#/debriefs/2026-12-10`);
      await p.click('a[href="#/person/ana-a"]'); await waitFor(p, () => location.hash === '#/person/ana-a' && document.querySelector('#main h1')?.textContent === 'Ana Example', null, { timeout: 5000 }).catch(() => {});
      check(tag, 'S3: the day\'s list opens a person\'s page', (await p.evaluate(() => location.hash)) === '#/person/ana-a');
      await go(p, `${ORIGIN}/#/person/nobody-here`);
      check(tag, 'an unknown id says Not found', (await p.locator('#main h1').textContent()) === 'Not found');
      check(tag, 'nothing writes', !writes.length, writes.join(', '));
      check(tag, 'no page errors', !errors.length, errors.join(' | '));
      await ctx.close();
    }
  } finally { await browser.close(); server.kill(); }
  console.log(bad ? `${bad} FAILED` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
