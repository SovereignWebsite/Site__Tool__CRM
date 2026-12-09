// In the source tree, events-view.mjs imports ./events.mjs: this re-exports the model's. The site build
// (crm/scripts/build-site.mjs) copies the real crm/model/events.mjs over this file (R38, cl-2.crm.llm-dev gen 6). Apache-2.0.
export * from '../model/events.mjs';
