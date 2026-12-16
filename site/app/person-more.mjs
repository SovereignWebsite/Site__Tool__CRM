// F8 on a person's page (Dinis, 15 Dec 2026, as summarised: "on a person: add details, add research, connect the dots, see who
// they are; agents that keep improving each record"; plan agreed by the conductor, 01:08 UTC 16 Dec):
//   - Connected: people at the same company and people met at the same events, each linking to their page (read only);
//   - Ask for research: a task "Research <name>" for the research agent, stage Asked, through the confirm step;
//   - details and research themselves are dated notes on the person (crm.comment/1 on { type: 'person' }), which people
//     and agents add the same way, so a record keeps improving without anything overwriting it.
// Pure: app.js passes the vault's lists in. By cl-2.crm.llm-dev@dinis gen 12, 16 Dec 2026. Apache-2.0.

export const RESEARCH_OWNER = 'cl-2.crm.workflow@dinis'; // the conductor, 01:08 UTC 16 Dec: research tasks go to crm.workflow
export const CONNECTED_MAX = 30;

// who: { id, org, events: [{ id, name }] }; people: v.people; atEvent(eventId) -> [slug]; nameOf(slug) -> name or ''.
export function connections(who, { people = [], atEvent = () => [], nameOf = () => '' } = {}) {
  const out = new Map();
  const add = (slug, why) => { if (!slug || slug === who.id) return; const x = out.get(slug) || { id: slug, name: nameOf(slug) || slug, why: [] }; if (!x.why.includes(why)) x.why.push(why); out.set(slug, x); };
  if (who.org) for (const p of people) if (p && p.org === who.org) add(p.id, 'same company');
  for (const e of who.events || []) for (const slug of atEvent(e.id)) add(slug, `met at ${e.name}`);
  const list = [...out.values()].sort((a, b) => b.why.length - a.why.length || a.name.localeCompare(b.name));
  return { list: list.slice(0, CONNECTED_MAX), more: Math.max(0, list.length - CONNECTED_MAX) };
}

export function connectedHtml(c, { esc }) {
  return `<section aria-labelledby="conn-h"><h2 id="conn-h">Connected</h2>
  ${c.list.length ? `<ul class="list">${c.list.map((x) => `<li><a href="#/person/${encodeURIComponent(x.id)}">${esc(x.name)}</a> <span class="small muted">${esc(x.why.join('; '))}</span></li>`).join('')}</ul>${c.more ? `<p class="small muted">and ${c.more} more</p>` : ''}` : '<p class="muted">No one else at their company or met at the same events, in this vault.</p>'}</section>`;
}

// The research ask: open research tasks already about this person (by title) are named instead of a second button.
export function researchHtml(name, openResearch, { esc, canEdit }) {
  if (openResearch.length) return `<p>Research asked: ${openResearch.map((t) => `<a href="#/task/${encodeURIComponent(t.id)}">${esc(t.title)}</a> <span class="small muted">(${esc(t.stage)})</span>`).join(', ')}.</p>`;
  if (!canEdit) return '';
  return `<p><button type="button" id="person-ask-research" class="quiet">Ask for research on ${esc(name)}</button> <span class="small muted">a task for ${esc(RESEARCH_OWNER)}; what it finds comes back as notes here</span></p>`;
}
export const researchTitle = (name) => `Research ${String(name).trim()}`.slice(0, 120);
