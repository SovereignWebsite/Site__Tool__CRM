// The owner flag for Admin pages (patch Z; Dinis Cruz, 8 Dec 2026 23:51 UTC, yes to Ask and Feedback on Admin pages for
// the owner only; cl-2.crm.ux gen 4, 9 Dec 2026 00:06 UTC). The app sets localStorage crm.owner-here to the open
// vault's id while its owner has it open, and clears it on lock, on leaving the vault, in the demo and for a visitor or
// member. Admin pages are static and read only this flag to decide whether to show Ask and Feedback.
//
// IT HIDES, IT NEVER PROTECTS. Anyone can set this flag in their own browser. It only keeps two buttons off the pages
// of people who are not the owner; nothing behind them is secret (Ask reads the page's own public text; Feedback is
// signed with this browser's key and sealed, as in the app). Never gate data, a write or a key on it.

export const KEY = 'crm.owner-here';
const ID = /^[A-Za-z0-9._-]{1,80}$/;

// After every route in the app: set while the owner has a real vault open, removed otherwise.
export function sync(store, { mode = 'demo', profile = '', vaultId = null } = {}) {
  const id = mode === 'vault' && profile === 'owner' && ID.test(String(vaultId || '')) ? String(vaultId) : null;
  try { if (id) { if (store?.getItem(KEY) !== id) store?.setItem(KEY, id); } else store?.removeItem(KEY); } catch { /* private window: no flag, no buttons */ }
  return id;
}
// On an Admin page: the vault id when the flag is there and well formed, else null.
export function here(store) {
  try { const v = store?.getItem(KEY); return v && ID.test(v) ? v : null; } catch { return null; }
}
