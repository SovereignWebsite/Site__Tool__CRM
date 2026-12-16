// P2b (crm.security Q1, Site__Agent__Security 47423cf): the one vault the "About this page" feedback box writes to, Dinis's
// feedback vault "CRM: building the CRM" (made by cl-2.crm.workflow on his yes, 15 Dec 2026; public by his choice, 16 Dec).
// A constant in the CRM's own code, reviewed like any code; never taken from vault data or from crm/pages/. Alone in this
// module so a browser test can stand in for it with page.route() (crm.security 5f1ab67); a unit test checks that the built
// site ships this id. By cl-2.crm.dev@dinis gen 3, 16 Dec 2026. Apache-2.0.
export const FEEDBACK_VAULT_ID = 'o5nxkkwh';
