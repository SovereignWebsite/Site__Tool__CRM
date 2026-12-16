// F15: the Vault page (#/vault), from the More menu (Dinis, 15 Dec 2026, pointing at More: "can you add a vault option there?
// Because I want to see the details of the vault."). Read only. What the open vault is (its manifest), who it was shared with
// (crm/holders.json, names and kinds only), what is in it (counts), how this browser read it (C1's line), and what the
// reader warns about. Never a key: the vault id only. Pure: app.js passes everything in.
// By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.

const ACCESS = { people: 'People only, no agents', 'people-and-agents': 'People and agents' };

// counts: { label: number } in display order; holders: crm.holders/1's list or null; warnings: plain lines.
export function vaultPage({ esc, shortDay = (d) => d, demo = false, name = '', vaultId = '', manifest = null, owns = null, holders = null, counts = {}, files = 0, readLine = '', warnings = [], canWrite = false, appButton = false }) {
  const m = manifest || {};
  if (demo) return `<h1>Vault: Demo CRM</h1>
  <p class="lead">The demo is a made-up vault built into this site. Nothing here is read from or written to the vault service.</p>
  ${countsHtml(counts, files, esc)}`;
  const row = (dt, dd) => (dd ? `<dt>${esc(dt)}</dt><dd>${dd}</dd>` : '');
  const who = owns === 'owner' ? 'you are its owner' : owns === 'root' ? 'you hold its trust root' : owns === 'created' ? 'made in this browser' : '';
  const twin = m.twin && typeof m.twin === 'object' && m.twin.vault ? esc(String(m.twin.vault)) : 'None';
  const hs = Array.isArray(holders?.holders) ? holders.holders.filter((h) => h && typeof h.name === 'string') : null;
  return `<h1>Vault: ${esc(name || vaultId)}</h1>
  ${m.about ? `<p class="lead">${esc(String(m.about).slice(0, 200))}</p>` : ''}
  <section aria-labelledby="vp-what"><h2 id="vp-what">What it is</h2><dl class="facts vp-facts">
    ${row('Name', esc(m.name || name || '–'))}
    ${row('Vault id', `<span class="mono">${esc(vaultId)}</span>`)}
    ${row('Owner', esc(m.owner || '–') + (who ? ` <span class="small muted">(${esc(who)})</span>` : ''))}
    ${row('Made', m.created_at ? esc(shortDay(m.created_at)) + (m.created_by ? ` <span class="small muted">by ${esc(m.created_by)}</span>` : '') : '–')}
    ${row('Who may hold its key', esc(ACCESS[m.access] || (m.access ? String(m.access) : 'Not said (made before this was recorded)')))}
    ${row('Mail twin', twin)}
    ${row('Marked', [m.confidential === true ? 'confidential (asks for the passkey every time)' : '', m.synthetic ? 'synthetic (made up)' : ''].filter(Boolean).map(esc).join(', ') || 'Nothing')}
    ${row('From here', canWrite ? 'You can write to it from this browser' : 'Read only from this browser')}
    ${row('Record format', `<span class="mono">${esc(m.schema || '–')}</span>`)}
  </dl>
  ${appButton ? '<p><button type="button" class="quiet" id="vp-app">Open in the vault app ↗</button> <span class="small muted">a new tab; the key goes only after # and never to a server</span></p><p class="small muted" id="vp-share">To share from the vault app, enter your SG/Send access token in its access key banner there: with the vault key alone it opens the vault but cannot make a share token (F6).</p>' : ''}</section>
  <section aria-labelledby="vp-shared"><h2 id="vp-shared">Shared with</h2>
  ${hs == null ? '<p class="muted">This vault keeps no list of who it was shared with.</p>' : hs.length ? `<ul class="list">${hs.map((h) => `<li>${esc(h.name)} <span class="small muted">${h.kind === 'agent' ? 'agent' : 'person'}${h.added_at ? ', since ' + esc(shortDay(h.added_at)) : ''}</span></li>`).join('')}</ul><p class="small muted">The owner is not listed. This records who it was shared with; anyone holding the key could pass it on.</p>` : '<p class="muted">Nobody yet besides the owner.</p>'}</section>
  <section aria-labelledby="vp-in"><h2 id="vp-in">What is in it</h2>${countsHtml(counts, files, esc)}</section>
  <section aria-labelledby="vp-read"><h2 id="vp-read">How this browser read it</h2><p>${esc(readLine || 'Read in full from the vault service, in this browser only.')}</p>
  <p><button type="button" class="quiet" id="vp-reread">Read again from the vault</button></p></section>
  ${warnings.length ? `<section aria-labelledby="vp-warn"><h2 id="vp-warn">What the reader warns about <span class="small muted">${warnings.length}</span></h2><ul class="list">${warnings.slice(0, 50).map((w) => `<li>${esc(w)}</li>`).join('')}</ul>${warnings.length > 50 ? `<p class="small muted">and ${warnings.length - 50} more</p>` : ''}</section>` : ''}`;
}

function countsHtml(counts, files, esc) {
  const rows = Object.entries(counts || {}).filter(([, n]) => Number.isFinite(n));
  return `<dl class="facts vp-facts">${rows.map(([k, n]) => `<dt>${esc(k)}</dt><dd>${n}</dd>`).join('')}<dt>Files read</dt><dd>${files}</dd></dl>`;
}
