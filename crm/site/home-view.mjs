// S2 (F2, Dinis 15 Dec 2026: "the top icon should go to the home page ... the page that contains the whole view for [the
// vault]"): #/home, the whole vault at a glance: how many people, companies, days, events and emails, each a link to its list;
// the days captured, each a link; the latest changes (the app passes What changed's lines, E2's links); the search, large.
// Read only. Today stays the landing page unless Dinis says otherwise. By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026.
// Apache-2.0.
import { outbox } from './crm.mjs';
import { gatherings } from './events.mjs';
import { allDebriefs, debriefDays } from './debriefs.mjs';
import { dayName } from './debriefs-view.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const enc = encodeURIComponent;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// The numbers on the page, from the vault only.
export function homeCounts(v) {
  const people = new Set((v.people || []).map((p) => p.id));
  for (const d of allDebriefs(v)) if (d.kind === 'person') people.add(d.slug);
  const mails = outbox(v), by = (s) => mails.filter((r) => r.state === s).length;
  return {
    people: people.size, companies: (v.orgs || []).length, days: debriefDays(v).length, events: gatherings(v).length,
    debriefs: allDebriefs(v).filter((d) => d.kind === 'person' && typeof d.text === 'string').length,
    emails: { draft: by('draft'), approved: by('approved'), sent: by('sent') },
  };
}

export function homePage(v, { name = '', recent = '' } = {}) {
  const c = homeCounts(v), days = debriefDays(v).slice().sort();
  const tile = (n, label, href) => `<a class="home-tile" href="${href}"><b>${n}</b> <span>${esc(label)}</span></a>`;
  return `<h1>${esc(name || 'Your vault')}</h1>
  <form class="board-search home-search" id="page-search" role="search"><label for="sq">Find a person, company, day or lead</label> <input id="sq" name="q" type="search"> <button type="submit">Search</button></form>
  <section aria-labelledby="home-h"><h2 id="home-h">In this vault</h2><div class="home-tiles">
    ${tile(c.people, c.people === 1 ? 'person' : 'people', '#/contacts')}
    ${tile(c.companies, c.companies === 1 ? 'company' : 'companies', '#/board')}
    ${tile(c.days, c.days === 1 ? 'day captured' : 'days captured', '#/debriefs')}
    ${tile(c.debriefs, c.debriefs === 1 ? 'debrief' : 'debriefs', '#/debriefs')}
    ${tile(c.events, c.events === 1 ? 'event' : 'events', '#/events')}
    ${tile(c.emails.draft + c.emails.approved, 'emails not sent yet', '#/outbox')}
  </div><p class="small muted">${plural(c.emails.draft, 'email waits', 'emails wait')} for your sign-off, ${plural(c.emails.approved, 'is', 'are')} signed off and not sent, ${c.emails.sent} sent.</p></section>
  ${days.length ? `<section aria-labelledby="home-days"><h2 id="home-days">The days</h2><ul class="home-days">${days.map((d) => `<li><a href="#/debriefs/${enc(d)}">${esc(dayName(v, d))}</a></li>`).join('')}</ul></section>` : ''}
  ${recent ? `<section aria-labelledby="home-recent"><h2 id="home-recent">Latest changes</h2>${recent}<p class="small"><a href="#/today">More on Today</a></p></section>` : ''}
  <p class="small muted">Read only: nothing on this page changes the vault.</p>`;
}
