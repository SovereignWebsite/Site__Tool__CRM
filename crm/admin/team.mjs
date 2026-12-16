// /admin/team/ as one screen that answers "who is working on what, and what waits on Dinis" (cl-1.crm.design's design,
// Site__Agent__Design 5454a92: site/designs/crm-tool/admin-team/, ported from its build-team-mock.py onto this build's data).
// An answer sentence, five tiles, one row per agent that opens to its detail, and Dinis's asks oldest first.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.

// Phase from the agent's own words: handing over; stopped (or quiet, archived, not stated); waiting (or standing by); working.
export function phase(a) {
  const s = `${a.state || ''} ${a.active ? 'active' : 'quiet'} ${a.session_status || ''}`.toLowerCase();
  if (/handing over|handed over/.test(s)) return ['handover', 'Handing over'];
  if (/stopped|archived/.test(s)) return ['stopped', 'Stopped'];
  // No commit or update read for it at all: say so, rather than call a new agent stopped.
  // f19 Slice B (PR #6): a quiet repository or an unstated state is not proof an agent stopped; say what is known.
  if (!a.last_activity && /^not stated/.test(a.state || 'not stated')) return ['unchecked', 'Nothing recorded'];
  if (/^not stated/.test(a.state || 'not stated')) return ['unchecked', 'State not stated'];
  if (!a.active) return ['unchecked', 'Quiet: no recent commit, session not checked'];
  if (/waiting|standing by/.test(s)) return ['waiting', 'Waiting'];
  return ['working', 'Working'];
}

// Who a wait is on: its own field, or the words before the first colon.
export function waitWho(w) { return (w.who || (String(w.what).match(/^([^:]{1,60}):/) || [])[1] || 'other').trim(); }
export const onDinis = (w) => /^dinis/i.test(waitWho(w));
export function waitWhat(w) { return w.who ? w.what : String(w.what).replace(/^[^:]{1,60}:\s*/, ''); }

export function ago(iso, now) {
  const t = Date.parse(iso || ''); if (!t) return 'not recorded';
  const m = Math.max(0, Math.floor((now - t) / 60000));
  return m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} days ago`;
}

const ORDER = { working: 0, waiting: 1, handover: 2, unchecked: 3, stopped: 4 };
// The model the page is drawn from: phases, sort (working, waiting, handing over, stopped; newest first), counts, asks.
export function teamModel(agents, now) {
  const rows = agents.map((a) => {
    const by = {}; for (const w of a.waiting_on || []) { const k = onDinis(w) ? 'Dinis' : 'agents'; by[k] = (by[k] || 0) + 1; }
    return { a, ph: phase(a), by, t: Date.parse(a.last_activity || a.updated || '') || 0 };
  }).sort((x, y) => (ORDER[x.ph[0]] - ORDER[y.ph[0]]) || (y.t - x.t));
  const count = (k) => rows.filter((r) => r.ph[0] === k).length;
  const asks = rows.flatMap((r) => (r.a.waiting_on || []).filter(onDinis).map((w) => ({ w, from: r.a.name, since: Date.parse(w.since || '') || 0 })))
    .sort((x, y) => (x.since || Infinity) - (y.since || Infinity));
  return {
    rows, asks,
    working: count('working'), waiting: count('waiting'), off: count('handover') + count('stopped'), unchecked: count('unchecked'),
    fresh: rows.filter((r) => r.t && now - r.t < 6 * 3600e3).length,
  };
}

export const TEAM_CSS = `/* /admin/team/ (cl-1.crm.design's design, Site__Agent__Design 5454a92, team.css), on this site's colours. */
:root { --vault: var(--accent); --vault-soft: rgba(47,107,79,.12); --brass: #7a5a12; --brass-soft: rgba(138,100,23,.14);
  --signal: #9b2c1f; --signal-soft: rgba(163,52,31,.10); --slate: #5d5c57; --slate-soft: rgba(93,92,87,.12); --sky: #1d5a85; --sky-soft: rgba(31,95,139,.12);
  --raise: var(--bg); --sunk: rgba(127,127,127,.08); --r: 8px; --tap: 44px; --focus: var(--accent); --mono: ui-monospace, SFMono-Regular, Menlo, monospace; }
@media (prefers-color-scheme: dark) { :root { --vault-soft: rgba(127,195,160,.14); --brass: #e0bb66; --brass-soft: rgba(224,187,102,.14);
  --signal: #f39a85; --signal-soft: rgba(243,154,133,.14); --slate: #b0aea6; --slate-soft: rgba(176,174,166,.14); --sky: #95c9ee; --sky-soft: rgba(149,201,238,.14); } }
:root { --working: var(--vault); --working-soft: var(--vault-soft); --waiting: var(--brass); --waiting-soft: var(--brass-soft);
  --off: var(--slate); --off-soft: var(--slate-soft); --dinis: var(--signal); --dinis-soft: var(--signal-soft); }
main.wide { max-width: 1680px; }
.team-head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 8px 32px; margin-bottom: 16px; }
.answer { margin: 0; font-size: 1.05rem; max-width: 60ch; color: var(--fg); }
.tiles { list-style: none; margin: 0 0 20px; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.tiles li { border-radius: var(--r); padding: 12px 14px; border-left: 6px solid; background: var(--raise); box-shadow: 0 0 0 1px var(--line) inset; }
.tiles b { display: block; font-size: 30px; line-height: 1; }
.tiles span { font-size: 13px; color: var(--muted); }
.t-working { border-color: var(--working) !important; } .t-waiting { border-color: var(--waiting) !important; }
.t-off { border-color: var(--off) !important; } .t-dinis { border-color: var(--dinis) !important; background: var(--dinis-soft) !important; }
.t-fresh { border-color: var(--sky) !important; }
.cols { display: grid; gap: 24px; }
@media (min-width: 1200px) { .cols { grid-template-columns: minmax(0, 2.2fr) minmax(320px, 1fr); align-items: start; } .asks { position: sticky; top: 12px; max-height: calc(100vh - 24px); overflow: auto; } }
.thead, .row > summary { display: grid; grid-template-columns: minmax(150px, 1.1fr) minmax(0, 2.4fr) 130px minmax(120px, .9fr) 108px; gap: 12px; align-items: center; }
.thead { padding: 0 12px 6px; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); border-bottom: 2px solid var(--fg); }
.row { border-bottom: 1px solid var(--line); border-left: 4px solid transparent; }
.row > summary { list-style: none; cursor: pointer; padding: 9px 12px 9px 8px; min-height: var(--tap); }
.row > summary::-webkit-details-marker { display: none; }
.row > summary:hover, .row[open] > summary { background: var(--sunk); }
.row > summary:focus-visible { outline: 3px solid var(--focus); outline-offset: -3px; }
.who b { display: block; font-family: var(--mono); font-size: 13.5px; font-weight: 600; overflow-wrap: anywhere; }
.who small, .last { color: var(--muted); font-size: 12.5px; }
.doing { font-size: 14px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.state { display: inline-flex; gap: 6px; align-items: center; font-size: 13px; font-weight: 600; }
.state i { width: 11px; height: 11px; flex: none; }
.ph-working { border-left-color: var(--working); } .ph-working .state i { background: var(--working); border-radius: 50%; }
.ph-waiting { border-left-color: var(--waiting); } .ph-waiting .state i { border: 3px solid var(--waiting); border-radius: 50%; }
.ph-handover { border-left-color: var(--off); } .ph-handover .state i { background: var(--off); clip-path: polygon(0 0, 100% 50%, 0 100%); }
.ph-stopped { border-left-color: var(--off); } .ph-stopped .state i { background: var(--off); }
.ph-unchecked { border-left-color: var(--off); border-left-style: dashed; } .ph-unchecked .state i { border: 2px dashed var(--off); border-radius: 2px; }
.ph-stopped .who b, .ph-handover .who b, .ph-unchecked .who b { color: var(--muted); }
.waits { display: flex; flex-wrap: wrap; gap: 4px; }
.w { font-size: 12px; padding: 1px 7px; border-radius: 99px; white-space: nowrap; }
.w-d { background: var(--dinis-soft); color: var(--dinis); font-weight: 600; } .w-a { background: var(--sky-soft); color: var(--sky); } .w-n { color: var(--muted); }
.more { padding: 4px 16px 16px 12px; font-size: 14px; }
.more p { margin: 0 0 8px; max-width: 80ch; }
.more dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; margin: 0; }
.more dt { color: var(--muted); } .more dd { margin: 0; min-width: 0; overflow-wrap: anywhere; } .more ul { margin: 0; padding-left: 18px; }
.note { font-size: 13px; color: var(--muted); max-width: 80ch; }
.asks { background: var(--raise); box-shadow: 0 0 0 1px var(--line) inset; border-top: 6px solid var(--dinis); border-radius: var(--r); padding: 14px 16px; }
.asks ol { list-style: none; margin: 0; padding: 0; }
.asks li { display: grid; grid-template-columns: 64px 1fr; gap: 2px 10px; padding: 8px 0; border-top: 1px solid var(--line); font-size: 13.5px; }
.asks .age { grid-row: span 2; font-weight: 700; color: var(--dinis); font-size: 13px; }
.asks .ask { overflow-wrap: anywhere; } .asks .from { font-family: var(--mono); font-size: 12px; color: var(--muted); overflow-wrap: anywhere; }
@media (max-width: 860px) {
  .thead { display: none; }
  .row > summary { grid-template-columns: 1fr auto; gap: 2px 10px; padding: 10px 10px 10px 8px; }
  .who { grid-column: 1; } .state { grid-column: 2; grid-row: 1; justify-self: end; }
  .doing { grid-column: 1 / -1; -webkit-line-clamp: 2; color: var(--muted); }
  .waits { grid-column: 1; } .last { grid-column: 2; justify-self: end; }
  .more dl { grid-template-columns: 1fr; } .more dt { margin-top: 6px; }
  .tiles { grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .tiles li { padding: 8px 10px; border-left-width: 4px; } .tiles b { font-size: 22px; } .tiles span { font-size: 12px; line-height: 1.25; display: block; }
}
`;
