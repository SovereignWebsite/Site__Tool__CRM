// The app's Content Security Policy, carried by every page build-admin writes (cl-2.crm.security gen 2, R37 / Z-1,
// 9 Dec 2026: Admin pages share the CRM's origin with the vault keys, and with patch Z they load code that signs with
// this browser's key). The same string as crm/site/index.html; crm/tests/admin-drawers.test.mjs checks they match.
export const APP_CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://dev.send.sgraph.ai; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types crm-html";
export const cspMeta = () => `<meta http-equiv="Content-Security-Policy" content="${APP_CSP}">`;
