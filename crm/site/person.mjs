// In the source tree, person-view.mjs imports ./person.mjs: this re-exports the model. The site build (crm/scripts/build-site.mjs)
// copies the real crm/model/person.mjs over it. By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026. Apache-2.0.
export * from '../model/person.mjs';
