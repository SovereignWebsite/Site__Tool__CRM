// Browser check of the Requests page with no network: log in on You, send a request, catch the append, and save the
// sealed request for the keeper key to open (sgit pki decrypt) and check (the signature against the bundle in it).
//   node crm/tests/browser-send.cjs [out-folder] [crm/team/keys/<keeper public key>.json]   (built site at :8765)
// Runs in CI with no arguments (org-task0065, cl-1.crm.qa): the out-folder defaults to a new temporary folder and the key
// to crm/team/keys/crm-dev-a-agenticcells.json (public only). Exit 1 unless the request was sent, sealed, with no errors.
// By crm.dev.a@AgentiCCells.dinis, 2026-11-24. Apache-2.0.
const { chromium } = require('playwright');
const { waitFor } = require('./lib/go.cjs'); /* CSP-safe wait: Playwright 1.49's waitForFunction evals in the page */ const fs = require('fs'); const os = require('os'); const path = require('path');
const S = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'crm-send-'));
fs.mkdirSync(S, { recursive: true }); // CI passes a shots folder that does not exist yet (only $RUNNER_TEMP/shots is made)
const pub = JSON.parse(fs.readFileSync(process.argv[3] || 'crm/team/keys/crm-dev-a-agenticcells.json', 'utf8'));
(async () => {
  const inbox = { agent: 'crm.dev.a@AgentiCCells.dinis (TEST)', endpoint: 'https://dev.send.sgraph.ai', vault_id: 'testtest', append_token: 'test-append-token', recipient: { fingerprint: pub.fingerprint, encrypt: pub.encrypt } };
  const b = await chromium.launch(); const ctx = await b.newContext(); const errs = []; let posted = null;
  await ctx.route('**/send/inbox.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(inbox) }));
  await ctx.route('https://dev.send.sgraph.ai/**', async (r) => { posted = r.request().postDataJSON(); await r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  const p = await ctx.newPage(); p.on('pageerror', (x) => errs.push(x.message));
  p.on('response', (r) => { if (r.status() >= 400 && /\/send\/answers\//.test(r.url())) errs.push(`${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')} (QA-009: a browser with no answers must not fetch its file)`); }); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text()));
  await p.goto('http://localhost:8765/send/'); await p.waitForSelector('#who'); await p.waitForTimeout(300); console.log('before login:', (await p.textContent('#who')).trim());
  await p.goto('http://localhost:8765/#/me'); await p.waitForSelector('#login'); await p.fill('#li-name', 'Test Person'); await p.click('#login button[type=submit]'); await p.waitForSelector('#mykey', { timeout: 60000 });
  await p.goto('http://localhost:8765/send/'); await p.waitForSelector('#form:not([hidden])'); console.log('after login:', await p.textContent('#who'));
  await p.selectOption('#kind', 'feature'); await p.fill('#text', 'Test request: a vault switcher in the top bar.'); await p.click('#send');
  await waitFor(p, () => /Sent|Not sent/.test(document.querySelector('#status').textContent)); const status = await p.textContent('#status'); console.log('status:', status);
  if (!/^Sent/.test(status.trim())) errs.push('status is not Sent');
  if (posted) { fs.writeFileSync(path.join(S, 'req.enc'), Buffer.from(posted.payload, 'base64').toString()); console.log('token sent:', posted.append_token, '| sealed request saved in', S); }
  // The keeper's answer reaches this browser (QA-009, org-task0077): crm/tools/answer-request.mjs seals it to this browser and
  // lists it in answers/index.json; the Requests page then fetches its file and opens the answer. Served from a temp folder.
  const bundle = await p.evaluate(async () => { const b = (await (await import('/pki.js')).existingIdentity()).bundle; return { encrypt: b.encrypt, sign: b.sign, label: b.label, fingerprint: b.fingerprint, signing_fingerprint: b.signing_fingerprint }; });
  const { addAnswer } = await import(require('url').pathToFileURL(path.join(__dirname, '..', 'tools', 'answer-request.mjs')).href);
  const adir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-answers-'));
  await addAnswer({ dir: adir, bundle, text: 'Thank you: the vault switcher is on the board.', re: 'a vault switcher' });
  await ctx.route(/\/send\/answers\/[^/]+\.json$/, (r) => { const f = path.join(adir, r.request().url().split('/').pop()); return fs.existsSync(f) ? r.fulfill({ contentType: 'application/json', body: fs.readFileSync(f, 'utf8') }) : r.fulfill({ status: 404, body: '' }); });
  await p.goto('http://localhost:8765/send/'); await p.waitForSelector('#form:not([hidden])');
  await waitFor(p, () => /vault switcher is on the board/.test(document.querySelector('#replies')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const replies = (await p.textContent('#replies')) || '';
  if (!/Thank you: the vault switcher is on the board\./.test(replies) || !/about: a vault switcher/.test(replies)) errs.push('the answer did not reach this browser: "' + replies.replace(/\s+/g, ' ').slice(0, 160) + '"');
  else console.log('answer opened here:', replies.replace(/\s+/g, ' ').trim().slice(0, 100));
  console.log('errors:', errs); await b.close();
  const sealed = posted && typeof posted.payload === 'string' && !/vault switcher/.test(Buffer.from(posted.payload, 'base64').toString());
  const fail = [];
  if (!posted) fail.push('nothing was appended'); else if (posted.append_token !== 'test-append-token') fail.push('the append token was not the inbox one');
  if (!sealed) fail.push('the request was not sealed (its text is readable)');
  if (errs.length) fail.push('page errors: ' + errs.join(' | '));
  if (fail.length) { console.log('FAILED', fail.join('; ')); process.exit(1); }
  console.log('browser-send: ok');
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
