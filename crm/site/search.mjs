// In the source tree, search-view.mjs imports ./search.mjs: this re-exports the model. The site build copies the real
// crm/model/search.mjs over it. By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026. Apache-2.0.
export * from '../model/search.mjs';
