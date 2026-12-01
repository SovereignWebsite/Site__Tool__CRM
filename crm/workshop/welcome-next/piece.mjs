// Workshop piece: Welcome and Next for you (org-task0061). cl-1.crm.design's prototype welcome-next.html (1 Dec 2026), with
// cl-1.crm.onboarding's content (crm.welcome/1): the arrival from the pasted QR picture, the welcome with one next step,
// After that and Done, and Next for you as a pane beside the page on wide screens (it folds) or a bar and sheet on phones.
// Made-up data only (data.mjs); steps tick in this page only, nothing is written. Every value is escaped.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.
import { WELCOME, PERSON, MESSAGES, AFTER } from './data.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function render(main) {
  let done = new Set(), arrived = true, paneOpen = true, sheetOpen = false;
  const queue = () => [...WELCOME.steps.filter((s) => !done.has(s.id) && !s.needs), ...AFTER.filter((t) => !done.has(t.id)), ...WELCOME.steps.filter((s) => !done.has(s.id) && s.needs)];
  main.replaceChildren();
  const root = document.createElement('div');
  root.className = 'ws-wn ws-tokens';
  root.innerHTML = `<p class="ws-band">Synthetic demo: "Sam" and every message here are made up. Nothing is written anywhere; steps tick in this page only.</p>
<header class="wn-bar"><span class="mark"><i aria-hidden="true"></i>CRM</span>
  <div class="demo-ctl" role="group" aria-label="Demo controls"><button type="button" data-replay>Replay from the paste</button><button type="button" data-reset>Reset the steps</button></div>
</header>
<div class="shell" data-shell>
  <div class="wn-main" data-main></div>
  <aside class="next" data-next aria-label="Next for you"></aside>
</div>
<div class="sheetbar" data-sheetbar></div>`;
  main.append(root);
  const $ = (s) => root.querySelector(s);
  const M = $('[data-main]'), pane = $('[data-next]'), bar = $('[data-sheetbar]'), shell = $('[data-shell]');

  function pasteScreen() {
    M.innerHTML = `<section class="arrive fade"><h1 class="big">When Dinis sends your QR picture back</h1>
    <p class="quiet">Press on Dinis's QR picture and Copy, then:</p>
    <button type="button" class="pastebox" data-paste><span class="ph">Tap here, then Paste Dinis's QR picture</span><span class="thumb" hidden aria-hidden="true"></span></button>
    <p class="quiet">Or save it to Photos and <button class="btn" type="button" data-paste>Choose the picture</button></p>
    <p class="note">Demo: tap the box to simulate a paste.</p></section>`;
  }
  function arrival() {
    M.innerHTML = `<section class="arrive fade" aria-live="polite"><h1 class="big"><span class="tick" aria-hidden="true">✓</span>Got Dinis's QR code. Checking it ...</h1>
    <ul class="checks"><li data-c="1"><i aria-hidden="true"></i>Made for this browser</li><li data-c="2"><i aria-hidden="true"></i>Sent at Dinis's request, signature checked</li><li data-c="3"><i aria-hidden="true"></i>Opening CRM team</li></ul></section>`;
    const step = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650;
    [1, 2, 3].forEach((n) => setTimeout(() => { const el = M.querySelector(`[data-c="${n}"]`); if (el) { el.classList.add('ok'); el.querySelector('i').textContent = '✓'; } }, step * n));
    setTimeout(() => { arrived = true; draw(); }, step * 4 + 200);
  }
  function welcome() {
    const q0 = queue(), first = q0[0] && q0[0].action && !q0[0].needs ? q0[0] : null;
    const rest = q0.filter((s) => s !== first), fin = [...WELCOME.steps, ...AFTER].filter((s) => done.has(s.id));
    return `<header><h1>Welcome to CRM team, ${esc(PERSON.first)}</h1><p class="owner">${esc(WELCOME.owner_line)}<small>Dinis Cruz, who runs this vault</small></p></header>
  <section aria-labelledby="h-steps"><h2 id="h-steps">Your next step</h2>${first ? `<div class="step current"><span class="n" aria-hidden="true"></span><span class="t">${esc(first.title)}</span><p class="w">${esc(first.why)}</p><div class="acts"><button class="btn primary" type="button" data-do="${esc(first.id)}">${esc(first.action.label)} <span aria-hidden="true">→</span></button></div></div>` : '<p class="quiet">Nothing needs you right now.</p>'}
    ${rest.length ? `<div class="later"><span>After that</span>${rest.map((s) => `<span>${esc(s.title)}${s.needs ? ' <em>(coming soon: Dinis will give you access)</em>' : ''}</span>`).join('')}</div>` : ''}${fin.length ? `<div class="later"><span>Done</span>${fin.map((s) => `<span class="dn">✓ ${esc(s.title)}</span>`).join('')}</div>` : ''}</section>
  ${MESSAGES.length ? `<section aria-labelledby="h-msg"><h2 id="h-msg">From the team</h2><div class="msgs">${MESSAGES.slice(0, 3).map((m) => `<div class="msg"><div class="who">${esc(m.from)} · ${esc(m.at)}</div><p>${esc(m.text)}</p></div>`).join('')}</div></section>` : ''}
  <section aria-labelledby="h-stand"><h2 id="h-stand">Where you stand</h2><ul class="stand"><li>You can see the team's companies, people and next steps.</li><li>Added at Dinis's request on ${esc(PERSON.added)}.</li><li>Signature checked.</li></ul>
  <details class="quiet"><summary>Show the record</summary><p class="note">Sealed to this browser's key; signed by ${esc(PERSON.signer_id)} (signature checked); messages from ${esc(MESSAGES.map((m) => m.from_id).join(', '))}; welcome file welcome/member.json (crm.welcome/1). Made up.</p></details></section>
  <section aria-labelledby="h-safe"><h2 id="h-safe">Safe by design</h2><p class="quiet">Only this browser can open this vault: it was sealed to a key that never leaves it.<br>Your own contacts never go in the team vault; they live in a vault only you hold.</p></section>
  <p class="quiet">Your other vaults are under You.</p>
  <details class="quiet"><summary>What is a vault?</summary><p>An encrypted folder that the team shares. Only browsers someone has sealed it to can read it; the site that shows it never sees what is inside.</p></details>
  <p class="note">Prototype by cl-1.crm.design with cl-1.crm.onboarding (content, crm.welcome/1) for cl-1.crm.sherpa to walk. Messages to one person come sealed to their browser key from their own vault or the "For you" lane, never from the shared team vault.</p>`;
  }
  function next() {
    const q = queue(), cur = q[0] && !q[0].needs ? q[0] : null, after = q.slice(1, 3);
    if (!cur) return null;
    return { cur, html: `<div class="cur fade"><span class="t">${esc(cur.title)}</span><p>${esc(cur.why)}</p>${cur.action && !cur.needs ? `<button class="btn primary" type="button" data-do="${esc(cur.id)}">${esc(cur.action.label)} <span aria-hidden="true">→</span></button>` : ''}</div>
    ${after.length ? `<div class="after"><span>After that</span>${after.map((a) => `<span>${esc(a.title)}${a.needs ? ' (coming soon)' : ''}</span>`).join('')}</div>` : ''}` };
  }
  function draw() {
    if (!arrived) return;
    M.innerHTML = welcome();
    const n = next();
    if (!n) { pane.hidden = true; bar.hidden = true; return; }
    pane.hidden = false; bar.hidden = false;
    shell.classList.toggle('closed', !paneOpen);
    pane.innerHTML = `<div class="hd"><b>Next for you</b><button class="tog" type="button" data-tog aria-expanded="${paneOpen}" aria-label="${paneOpen ? 'Collapse' : 'Expand'} Next for you">${paneOpen ? '›' : '‹'}</button></div><div class="body">${n.html}</div>`;
    bar.innerHTML = `<button type="button" data-sheet aria-expanded="${sheetOpen}"><b>Next: ${esc(n.cur.title)}</b><span>${sheetOpen ? 'Close' : 'Open'}</span></button>${sheetOpen ? `<div class="sheet">${n.html}</div>` : ''}`;
  }
  root.addEventListener('click', (e) => {
    const d = e.target.closest('[data-do]');
    if (d) { done.add(d.dataset.do); draw(); return; }
    if (e.target.closest('[data-tog]')) { paneOpen = !paneOpen; draw(); pane.querySelector('[data-tog]')?.focus(); return; }
    if (e.target.closest('[data-sheet]')) { sheetOpen = !sheetOpen; draw(); bar.querySelector('[data-sheet]')?.focus(); return; }
    if (e.target.closest('[data-replay]')) { arrived = false; pane.hidden = true; bar.hidden = true; pasteScreen(); return; }
    if (e.target.closest('[data-reset]')) { done = new Set(); draw(); return; }
    if (e.target.closest('[data-paste]')) { const t = M.querySelector('.pastebox .thumb'), ph = M.querySelector('.pastebox .ph'); if (t) { t.hidden = false; ph.hidden = true; } setTimeout(arrival, 500); }
  });
  draw();
}
