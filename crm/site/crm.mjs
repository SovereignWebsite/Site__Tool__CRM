// In the source tree, vault.js imports ./crm.mjs: this re-exports the model. The site build (crm/scripts/build-site.mjs)
// copies the real crm/model/crm.mjs over this file. By cl-1.crm.vault-app@SovereignWebsite.dinis, 2026-12-01. Apache-2.0.
export * from '../model/crm.mjs';
