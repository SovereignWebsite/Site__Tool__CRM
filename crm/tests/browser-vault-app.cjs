// Browser check for the CRM vault app (crm/vault-app): opened standalone (made-up demo) and inside a mocked vault
// (window.sg with sg.vfs.list and readText) holding a folder-per-person layout. Fails if a key code reaches the page,
// if a person folder's files are read as people, on a page error, or on horizontal scroll at 390 px.
// Use: node crm/vault-app/build.mjs && node crm/tests/browser-vault-app.cjs [built index.html] [screenshot dir]
// By cl-1.crm.vault-app@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
const { chromium } = require('playwright');
const { waitFor } = require('./lib/go.cjs');
const fs = require('fs');
const path = require('path');

const file = process.argv[2] || path.join(__dirname, '..', '_build', 'vault-app', 'index.html');
const shots = process.argv[3] || null;
const html = fs.readFileSync(file, 'utf8');
// The follow-ups the model finds in the demo, at the demo's own time (the app must show the same).
let DEMO_FOLLOWUPS = null;

function mockVault(mail) {
  const k1 = (a, b) => 'k1.' + a.repeat(120) + '.' + b.repeat(64) + '.';
  const files = {
    'manifest.json': JSON.stringify({ schema: 'crm.vault/1', synthetic: false, name: 'CRM team (mock)', owner: 'Team', created_at: '2026-12-01T01:00:00Z', twin: null, confidential: false, about: 'The team and its agents (mock)', sections: [{ id: 'people', title: 'The team' }, { id: 'today' }, { id: 'calendar' }, { id: 'inbox' }, { id: 'board' }, { id: 'follow-ups', title: 'Waiting' }, { id: 'nope' }] }),
    'crm/stages.json': JSON.stringify({ schema: 'crm.stages/1', stages: [{ id: 'new', name: 'New' }, { id: 'won', name: 'Won' }] }),
    'orgs/o1/org.json': JSON.stringify({ schema: 'crm.org/1', id: 'o1', name: 'Example Org', domain: 'example.org', kind: 'partner' }),
    'orgs/o1/notes/2026-12-01-call.md': '# Call with Example Org\n\nThey want a **pilot**.\n',
    'orgs/o1/inbox/2026-12-01T11-00-00Z-c.json': JSON.stringify({ id: 'not-a-company', subject: 'Company inbox item' }),
    'crm/leads/o1.json': JSON.stringify({ schema: 'crm.lead/1', org: 'o1', stage: 'new', owner: 'A' }),
    'crm/decisions/o1.json': JSON.stringify({ schema: 'crm.decision/1', org: 'o1', question: 'Start the pilot?', options: [{ id: 'go', label: 'Go' }, { id: 'wait', label: 'Wait <b>x</b>', then: 'ask again in January' }], recommendation: 'go', why: 'Made up.', blocks: ['p1'], asked_by: 'A', asked_at: '2026-12-01T08:00:00Z', due: '2026-12-05', answer: { option: 'wait', by: 'Dinis', at: '2026-12-01T09:00:00Z' } }),
    'people/p1/person.json': JSON.stringify({ schema: 'crm.person/1', id: 'p1', name: 'Pat Example', emails: ['pat@example.org'], org: 'o1' }),
    'people/p1/inbox/2026-12-01-x.json': JSON.stringify({ schema: 'crm.inbox/1', note: 'not a person' }),
    'people/p1/notes/2026-12-01-hello.md': '# Coffee notes\n\nMet at the **meetup**; wants `slides`.\n\n- one\n- two\n\n<img src=x onerror="window.__xss=1">\n\nTheir code ' + k1('Q', 'R') + ' should be hidden.\n',
    'people/p2.json': JSON.stringify({ schema: 'crm.person/1', id: 'p2', name: 'Sam Legacy', emails: ['sam@example.org'], org: 'o1' }),
    'crm/keys/p1.json': JSON.stringify({ schema: 'crm.key/1', person: 'p1', code: k1('Z', 'Y'), fp: 'sha256:1111111111111111', enc_fp: 'sha256:2222222222222222', how: 'qr', verifier: k1('X', 'W'), verifier_fp: 'sha256:3333333333333333' }),
    'people/p1/files/photo.png': 'PNG',
    'people/p1/files/deck.pdf': '%PDF-1.4 made up',
    'people/p1/files/huge.bin': 'big',
    'people/p1/inbox/2026-12-01T09-00-00Z-a.json': JSON.stringify({ at: '2026-12-01T09:00:00Z', from: 'cl-1.maestro', subject: 'Key for you', body: 'here: ' + k1('M', 'N') }),
    'people/p1/inbox/2026-12-01T10-00-00Z-b.eml': 'From: Pat <pat@example.org>\r\nTo: team@example.org\r\nSubject: Hello from Pat\r\nDate: Mon, 01 Dec 2026 10:00:00 +0000\r\n\r\n<b>bold?</b> <script>window.__xss=2</script> plain text\r\n',
    'index.html': '<html></html>', 'app.json': '{}', 'README.md': '# readme',
    ...mail,
  };
  const sizes = { 'people/p1/files/huge.bin': 6 * 1024 * 1024 };
  // A 1x1 PNG.
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 218, 99, 252, 207, 192, 80, 15, 0, 4, 133, 1, 128, 132, 169, 140, 33, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
  window.__previews = [];
  const list = async (prefix) => {
    prefix = String(prefix || '').replace(/^\/+/, '');
    const kids = new Map();
    for (const p of Object.keys(files)) {
      if (!p.startsWith(prefix)) continue;
      const rest = p.slice(prefix.length), i = rest.indexOf('/');
      if (i < 0) kids.set(rest, { path: '/' + p, name: rest, size: sizes[p] ?? files[p].length, type: 'file' });
      else kids.set(rest.slice(0, i), { path: '/' + prefix + rest.slice(0, i), name: rest.slice(0, i), type: 'folder' });
    }
    return [...kids.values()];
  };
  window.sg = { vfs: { list, readText: async (p) => { p = p.replace(/^\/+/, ''); if (!(p in files)) throw new Error('ENOENT'); return files[p]; } }, app: { writable: false }, ui: { preview: async (p) => { window.__previews.push(p); return { ok: true }; } } };
  window.sg.vfs.read = async (p) => { p = p.replace(/^\/+/, ''); if (sizes[p]) throw new Error('should not read a file over the cap'); if (p.endsWith('.png')) return png.buffer.slice(0); return new TextEncoder().encode(files[p]).buffer; };
}

// Agent mail fixture (EmailFS-lite): a fresh P-256 key stands in for a team key, added to the built page's KEYS.
const { webcrypto } = require('crypto');
let MAIL = null, HTML = html;
async function mailFixture() {
  const kp = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const spki = Buffer.from(await webcrypto.subtle.exportKey('spki', kp.publicKey));
  const fp = 'sha256:' + require('crypto').createHash('sha256').update(spki).digest('hex').slice(0, 16);
  const eml = (from, to, n, slug, date, subject, extra = []) => [`From: ${from} <${from}@vault.sgraph.ai>`, `To: ${to} <${to}@vault.sgraph.ai>`, `Date: ${date}`, `Subject: ${subject}`, `Message-ID: <${n}-${slug}.${from}@vault.sgraph.ai>`, ...extra, 'X-EmailFS-Kind: task', 'Content-Type: text/plain; charset=utf-8', '', `**Made up**: ${subject}`, ''].join('\r\n');
  const sign = async (text) => JSON.stringify({ signature: Buffer.from(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, kp.privateKey, Buffer.from(text))).toString('base64'), fingerprint: fp });
  const q = eml('dinis.human', 'conductor.crm', '001', 'hot-list', 'Mon, 01 Dec 2026 09:00:00 +0000', 'Hot list for today?');
  const r = eml('conductor.crm', 'dinis.human', '001', 're-hot-list', 'Mon, 01 Dec 2026 09:30:00 +0000', 'Re: Hot list for today?', ['In-Reply-To: <001-hot-list.dinis.human@vault.sgraph.ai>']);
  const w = eml('vault-app.crm', 'conductor.crm', '001', 'inbox-ready', 'Mon, 01 Dec 2026 11:00:00 +0000', 'Inbox ready <script>window.__xss=3</script>');
  const files = {
    'mail/conductor.crm/done/001-hot-list.eml': q, 'mail/conductor.crm/done/001-hot-list.eml.sig': await sign(q),
    'mail/dinis.human/outbox/conductor.crm/001-hot-list.eml': q,
    'mail/dinis.human/inbox/001-re-hot-list.eml': r.replace('Made up', 'Tampered'), 'mail/dinis.human/inbox/001-re-hot-list.eml.sig': await sign(r),
    'mail/mailroom/conductor.crm/001-inbox-ready.eml': w, 'mail/mailroom/conductor.crm/001-inbox-ready.eml.sig': JSON.stringify({ signature: 'AAAA', fingerprint: 'sha256:00000000000000ff' }),
    'mail/conductor.crm/outbox/dinis.human/001-re-hot-list.eml': r,
  };
  HTML = html.replace('const KEYS = /*__KEYS__*/[', `const KEYS = /*__KEYS__*/[{"agent":"test.key (made up)","fp":"${fp}","spki":"${spki.toString('base64')}"},`);
  if (HTML === html) throw new Error('could not add the test key to the page');
  MAIL = files;
}

(async () => {
  await mailFixture();
  {
    const C = await import(path.join(__dirname, '..', 'model', 'crm.mjs'));
    const { demoFiles } = await import(path.join(__dirname, '..', 'vault-app', 'build.mjs'));
    const v = C.readVault(demoFiles().files);
    DEMO_FOLLOWUPS = C.followUps(v, Date.parse(v.manifest.generated_at)).length;
    console.log('demo follow-ups (model):', DEMO_FOLLOWUPS);
  }
  const b = await chromium.launch();
  const fails = [];
  for (const [mode, width] of [['demo', 1200], ['sg', 1200], ['sg', 390]]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    if (mode === 'sg') await p.addInitScript(mockVault, MAIL);
    await p.route('https://vault-app.test/', (r) => r.fulfill({ contentType: 'text/html', body: HTML }));
    await p.goto('https://vault-app.test/');
    await p.waitForFunction(() => !/Loading|Reading|Listing/.test(document.getElementById('sub').textContent), null, { timeout: 10000 });
    const text = () => p.evaluate(() => document.body.innerText);
    const prose = () => p.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('pre, script, style').forEach((e) => e.remove()); return c.textContent; });
    let words = '';
    const VIEW = { Decisions: 'decisions', 'Follow-ups': 'followups', Overview: 'overview', People: 'people', Companies: 'orgs', Leads: 'leads', Actions: 'actions', Keys: 'keys', Onboarding: 'onboarding', Drafts: 'drafts', Inbox: 'inbox', 'All files': 'files' };
    const nav = async (v) => { const b = await p.$(`nav button[data-view="${VIEW[v]}"]`); if (b) await b.click(); return !!b; };
    if (mode === 'demo') {
      await nav('Follow-ups');
      const n = await p.$$eval('main tbody tr', (r) => r.length);
      if (n !== DEMO_FOLLOWUPS) fails.push(`demo: Follow-ups shows ${n} rows, the model says ${DEMO_FOLLOWUPS}`);
      await nav('Overview');
    }
    if (mode === 'sg') {
      const menu = await p.$$eval('nav > *', (es) => es.map((e) => (e.tagName === 'SPAN' ? '|' : e.firstChild.textContent)));
      const want = ['The team', 'Today', 'Inbox', 'Lead board', 'Waiting', '|', 'Companies', 'Keys', 'All files'];
      if (JSON.stringify(menu) !== JSON.stringify(want)) fails.push(`sg@${width}: menu from the manifest is ${menu.join(', ')}, not ${want.join(', ')}`);
      if (await p.$eval('#about', (e) => e.hidden || e.textContent) !== 'The team and its agents (mock)') fails.push(`sg@${width}: manifest.about not shown`);
      await nav('Inbox');
      const boxes = await p.$$eval('main table .link', (ls) => ls.map((l) => l.textContent));
      if (JSON.stringify(boxes) !== JSON.stringify(['conductor.crm', 'dinis.human'])) fails.push(`sg@${width}: mailboxes are ${boxes.join(', ')}`);
      const threads = await p.$$eval('main details.thread > summary', (ss) => ss.map((x) => x.textContent));
      if (threads.length !== 2 || !/Hot list for today\? 2 messages/.test(threads.join('|'))) fails.push(`sg@${width}: conversations are ${threads.join(' | ')}`);
      await p.click('main table .link:has-text("conductor.crm")');
      const tab = await p.$eval('.tabs [aria-selected=true]', (b) => b.dataset.tab);
      if (tab !== 'waiting') fails.push(`sg@${width}: the mailbox did not open on Waiting (${tab})`);
      await waitFor(p, () => !/checking/.test(document.querySelector('main details.mail-item .badge:last-child')?.textContent || 'checking'), undefined, { timeout: 5000 }).catch(() => {});
      const waitBadge = await p.$eval('main details.mail-item summary', (s) => s.innerText);
      if (!/unknown key/.test(waitBadge)) fails.push(`sg@${width}: an unknown key is not badged (${waitBadge})`);
      if (!waitBadge.includes('<script>') || await p.evaluate(() => window.__xss)) fails.push(`sg@${width}: HTML in a subject became markup`);
      await p.click('.tabs [data-tab="done"]');
      await waitFor(p, () => /verified|does not match/.test(document.querySelector('main details.mail-item summary')?.innerText || ''), undefined, { timeout: 5000 }).catch(() => {});
      const doneText = await p.$eval('main details.mail-item summary', (s) => s.innerText);
      if (!/\bverified\b/.test(doneText)) fails.push(`sg@${width}: a good signature is not verified (${doneText})`);
      await p.click('main details.mail-item summary');
      await p.waitForSelector('main details.mail-item[open] .md strong', { timeout: 5000 }).catch(() => {});
      if ((await p.$eval('main details.mail-item', (d) => d.querySelector('.md strong')?.textContent)) !== 'Made up') fails.push(`sg@${width}: the message body is not rendered`);
      await p.click('.tabs [data-tab="sent"]');
      const sentText = await p.$eval('main details.mail-item summary', (s) => s.innerText);
      if (!/unsigned/.test(sentText)) fails.push(`sg@${width}: an unsigned message is not badged (${sentText})`);
      await nav('Inbox'); await p.click('main table .link:has-text("dinis.human")'); await p.click('.tabs [data-tab="inbox"]');
      await waitFor(p, () => /verified|does not match/.test(document.querySelector('main details.mail-item summary')?.innerText || ''), undefined, { timeout: 5000 }).catch(() => {});
      const bad = await p.$eval('main details.mail-item summary', (s) => s.innerText);
      if (!/does not match/.test(bad)) fails.push(`sg@${width}: a tampered message is not flagged (${bad})`);
      await nav('Inbox');
      const heads = await p.$$eval('main h4', (hs) => hs.map((x) => x.textContent));
      if (!heads.includes('Pat Example') || !heads.includes('Example Org')) fails.push(`sg@${width}: the Inbox view does not gather every inbox (${heads.join(', ')})`);
    }
    let all = await text(); words += await prose();
    for (const v of ['People', 'Companies', 'Leads', 'Decisions', 'Follow-ups', 'Actions', 'Keys', 'Onboarding', 'Drafts', 'Inbox', 'All files', 'Overview']) { await nav(v); all += await text(); words += await prose(); }
    await nav('People'); await p.click('main table .link'); all += await text(); words += await prose();
    await nav('Keys'); for (const d of await p.$$('main details')) await d.evaluate((e) => { e.open = true; }); all += await text(); words += await prose();
    await nav('All files');
    const n = (await p.$$('main table .link')).length;
    for (let i = 0; i < n; i++) { await p.locator('main table .link').nth(i).click(); all += await text(); words += await prose(); await nav('All files'); }
    if (/\bnull\b|\bundefined\b|\[object Object\]/.test(words)) fails.push(`${mode}@${width}: stray null, undefined or [object Object] on the page`);
    if (/k1\.[A-Za-z0-9_-]{40,}/.test(all)) fails.push(`${mode}@${width}: a key code reached the page`);
    // window.__crmView: what each view shows, redacted, for the Ask panel; never a key code or a secret field
    for (const v of ['Overview', 'People', 'Keys', 'Inbox', 'All files']) {
      if (!(await nav(v))) continue;
      const cv = await p.evaluate(() => JSON.stringify(window.__crmView || null));
      if (!cv || cv === 'null') { fails.push(`${mode}@${width}: no __crmView on ${v}`); continue; }
      if (/k1\.[A-Za-z0-9_-]{40,}/.test(cv) || /"(code|verifier|sig)":"(?!\[hidden\])/.test(cv)) fails.push(`${mode}@${width}: __crmView on ${v} carries a secret`);
      if (v === 'Keys' && mode === 'sg' && !cv.includes('sha256:1111111111111111')) fails.push(`${mode}@${width}: __crmView on Keys lacks the fingerprint`);
    }
    if (mode === 'sg') { await nav('People'); await p.click('main table .link:has-text("Pat Example")'); const cv = await p.evaluate(() => window.__crmView); if (cv.title !== 'Pat Example' || cv.confidential !== false || !cv.records.some((x) => x.kind === 'key' && x.data.fp === 'sha256:1111111111111111' && !('code' in x.data))) fails.push(`${mode}@${width}: __crmView on a person is wrong`); }
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    if (sw > width + 1) fails.push(`${mode}@${width}: horizontal scroll (${sw} px)`);
    if (mode === 'sg') {
      await nav('People');
      const ppl = await p.$$eval('main tbody tr', (r) => r.length);
      if (ppl !== 2) fails.push(`sg@${width}: expected 2 people, got ${ppl}`);
      await p.click('main table .link:has-text("Pat Example")');
      const t = await text();
      await nav('Companies'); await p.click('main table .link:has-text("Example Org")');
      const dec = await p.$eval('main .decision', (d) => ({ text: d.innerText, chosen: d.querySelector('.option.chosen strong')?.textContent, rec: d.querySelector('.option.rec strong')?.textContent, b: d.querySelectorAll('.option b').length }));
      if (dec.chosen !== 'Wait <b>x</b>' || dec.rec !== 'Go' || dec.b || !/answered/.test(dec.text) || !/Pat Example/.test(dec.text)) fails.push(`sg@${width}: the decision is not shown right (${JSON.stringify(dec).slice(0, 160)})`);
      await nav('Companies');
      const orgs = await p.$$eval('main tbody tr', (r) => r.length);
      if (orgs !== 1) fails.push(`sg@${width}: expected 1 company, got ${orgs}`);
      await p.click('main table .link:has-text("Example Org")');
      const ot = await text();
      if (!ot.includes('2026-12-01-call.md') || !ot.includes('Its folder')) fails.push(`sg@${width}: the company's folder is not shown`);
      await nav('People'); await p.click('main table .link:has-text("Pat Example")');
      if (!t.includes('2026-12-01-hello.md')) fails.push(`sg@${width}: the person's notes are not shown`);
      await p.click('main details.note-doc summary');
      await p.waitForSelector('main details.note-doc .md h4');
      const note = await p.$eval('main details.note-doc', (e) => ({ h: e.querySelector('.md h4')?.textContent, strong: e.querySelector('.md strong')?.textContent, li: e.querySelectorAll('.md li').length, img: e.querySelectorAll('img').length, text: e.innerText }));
      if (note.h !== 'Coffee notes' || note.strong !== 'meetup' || note.li !== 2) fails.push(`sg@${width}: the note's Markdown is not rendered (${JSON.stringify(note).slice(0, 120)})`);
      if (note.img || await p.evaluate(() => window.__xss)) fails.push(`sg@${width}: HTML in a note became markup`);
      if (/k1\.[A-Za-z0-9_-]{40,}/.test(note.text) || !note.text.includes('[hidden]')) fails.push(`sg@${width}: a key code in a note was not hidden`);
      // files: the image loads as a thumbnail, the PDF previews in the host, the 6 MB file is not read
      await p.waitForSelector('main .thumb img', { timeout: 5000 }).catch(() => fails.push(`sg@${width}: the image thumbnail did not load`));
      // wait for the image itself to load (on a slow CI runner it is still decoding when the element appears): resolves
      // with its natural width on load, 0 on error, after at most 10 s; a locator's evaluate, so no eval in the page
      const nat = await p.locator('main .thumb img').first().evaluate((i) => (i.complete && i.naturalWidth) ? i.naturalWidth : new Promise((ok) => {
        const done = () => ok(i.complete ? i.naturalWidth : 0);
        i.addEventListener('load', done, { once: true }); i.addEventListener('error', () => ok(0), { once: true }); setTimeout(done, 10000);
      }), null, { timeout: 15000 }).catch(() => 0);
      if (nat !== 1) fails.push(`sg@${width}: the thumbnail is not the image (${nat})`);
      await p.click('main tr:has-text("deck.pdf") button:has-text("Preview")');
      if (!(await p.evaluate(() => window.__previews)).some((x) => x.endsWith('deck.pdf'))) fails.push(`sg@${width}: the PDF did not go to sg.ui.preview`);
      if (!(await text()).includes('6.0 MB')) fails.push(`sg@${width}: the large file's size is not shown`);
      // inbox: newest first, summaries from the JSON and the .eml headers, HTML inert, key codes hidden
      await p.$eval('main details.inbox-item', (e) => e.scrollIntoView());
      await waitFor(p, () => [...document.querySelectorAll('main details.inbox-item summary')].every((s) => /Hello from Pat|Key for you|2026-12-01-x\.json/.test(s.textContent) && /\d{4}-\d\d-\d\d|x\.json/.test(s.textContent)), undefined, { timeout: 5000 }).catch(() => fails.push(`sg@${width}: inbox summaries not shown`));
      const order = await p.$$eval('main details.inbox-item summary', (ss) => ss.map((s) => s.textContent));
      if (order.some((t) => /\bnull\b|undefined/.test(t))) fails.push(`sg@${width}: null in an inbox summary`);
      if (!/^2026-12-01 Hello from Pat/.test(order[0] || '')) fails.push(`sg@${width}: inbox not newest first (${order.join(' / ').slice(0, 100)})`);
      for (const d of await p.$$('main details.inbox-item')) await d.evaluate((e) => { e.open = true; });
      const inbox = await p.$$eval('main details.inbox-item', (ds) => ds.map((d) => d.innerText).join('\n'));
      if (/k1\.[A-Za-z0-9_-]{40,}/.test(inbox)) fails.push(`sg@${width}: a key code in the inbox was not hidden`);
      if (!inbox.includes('<script>') || await p.evaluate(() => window.__xss) || await p.$('main details.inbox-item b')) fails.push(`sg@${width}: HTML in an .eml became markup`);
      if (!inbox.includes('pat@example.org')) fails.push(`sg@${width}: the .eml headers are not shown`);
      if (!t.includes('sha256:1111111111111111')) fails.push(`sg@${width}: the key fingerprint is not shown`);
    }
    await nav('Overview');
    if (shots) await p.screenshot({ path: path.join(shots, `vault-app-${mode}-${width}.png`) });
    if (errs.length) fails.push(`${mode}@${width}: ${errs.join(' | ')}`);
    console.log(`${mode}@${width}: ${await p.title()} | ${await p.$eval('#sub', (e) => e.textContent)}`);
    await p.close();
  }
  await b.close();
  console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'OK');
  process.exit(fails.length ? 1 : 0);
})();
