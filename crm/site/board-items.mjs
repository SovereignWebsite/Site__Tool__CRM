// Board items on the site's pages, the same under both layouts (cl-1.conductor.crm for Dinis's refactor, 1 Dec 2026; the
// ontologist's AE: board/tasks/ and board/decisions/ beside the old paths, behind manifest layout 'board/1').
// In the old layout a task or a decision is a company (orgs/org-task*, orgs/org-dec*) with a lead row. The pages show
// them as what they are: not on the lead board, Today's cards or the counts; tasks and decision titles as the model's
// boardMigration would write them; a decision on its own page. Pure: the model's functions are passed in, so the same
// code runs in Node and the browser. Reading only: writes still go through the vault as read.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.

// The same tests as the model's boardMigration (isTask, isDec).
export const isBoardTaskId = (id) => /^org-task/.test(String(id || ''));
export const isBoardDecisionId = (id) => /^org-dec/.test(String(id || ''));
export const isBoardItemId = (id) => isBoardTaskId(id) || isBoardDecisionId(id);

// The vault as the company pages read it: no board items among the companies and their lead rows. A board/1 vault
// has none there already, so it comes back as it is.
export function companiesOnly(v, { boardLayout } = {}) {
  if (!v || (boardLayout && boardLayout(v))) return v;
  const orgs = (v.orgs || []).filter((o) => !isBoardItemId(o.id)), leads = (v.leads || []).filter((l) => !isBoardItemId(l.org));
  return orgs.length === (v.orgs || []).length && leads.length === (v.leads || []).length ? v : { ...v, orgs, leads };
}

// The board items as the move to board/ would write them: in the old layout, the model's own boardMigration (a dry run,
// in memory) read back; a board/1 vault, or one with no board items, as it is. Only for reading tasks and decision
// titles: every write still goes through the vault as read.
export function boardView(files, v, { boardLayout, boardMigration, readVault, at } = {}) {
  if (!v || (boardLayout && boardLayout(v)) || !(v.orgs || []).some((o) => isBoardItemId(o.id)) || !boardMigration || !readVault) return v;
  try { const m = boardMigration(files, { at }); return readVault(m.files, { vault_id: v.vault_id }); } catch { return v; }
}

// Where a decision lives: a company's decision on the company's page; any other (a task's, an org-dec board item's, or
// one stored on its own under board/decisions/) on its own page, #/decision/<id>.
export function decisionHome(v, id, decisionFor) {
  const d = decisionFor(v, id);
  const company = d && !d.task && d.org && !isBoardItemId(d.org) && (v.orgs || []).some((o) => o.id === d.org);
  return company ? `#/company/${id}` : `#/decision/${id}`;
}
