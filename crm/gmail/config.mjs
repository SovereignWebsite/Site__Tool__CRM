// Where the Gmail page lives, and the OAuth client it uses: the one module to change once Dinis answers.
// Two homes, both built from the same files (crm/scripts/build-gmail.mjs):
//   'own-origin': https://gmail.crm.tool.sovereignweb.site/ (security's F-G1: its own key pair, IndexedDB and storage;
//                 the CRM passes it only a draft id; the page reads the vault itself, with the key the person gives it).
//   'crm-origin': https://crm.tool.sovereignweb.site/app/gmail/ (only with Dinis's written acceptance that every CRM
//                 page can use his Gmail token; compose only, in memory, F-G6).
// client_id stays empty until Dinis makes the OAuth client for that origin in RiskMandate's Google Cloud project; while it
// is empty the page says "not set up yet" and never goes to Google. A client id is public; there is no client secret.
// By cl-2.crm.gmail@dinis gen 2, 9 Dec 2026. Apache-2.0.

export const HOMES = {
  'own-origin': { origin: 'https://gmail.crm.tool.sovereignweb.site', path: '/', crm: 'https://crm.tool.sovereignweb.site/app/' },
  'crm-origin': { origin: 'https://crm.tool.sovereignweb.site', path: '/app/gmail/', crm: '/app/' },
};

export const HOME = 'own-origin';
export const CLIENT_ID = '';
export const HOSTED_DOMAIN = 'riskmandate.ai';

export function configFor(home = HOME, clientId = CLIENT_ID) {
  const h = HOMES[home];
  if (!h) throw new Error(`no such home for the Gmail page: ${home}`);
  return { home, origin: h.origin, redirect_uri: h.origin + h.path, crm: h.crm, client_id: clientId, hosted_domain: HOSTED_DOMAIN };
}
export const CONFIG = configFor();
