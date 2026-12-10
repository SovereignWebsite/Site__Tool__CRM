// In the source tree, debriefs-view.mjs imports ./debriefs.mjs: this re-exports the model's. The site build
// (crm/scripts/build-site.mjs) copies the real crm/model/debriefs.mjs over this file (R39-1, cl-8.crm.llm-dev gen 1). Apache-2.0.
export * from '../model/debriefs.mjs';
