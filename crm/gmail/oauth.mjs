// G0 Connect: Google's sign-in for a page with no server, as pure functions (no page access), so tests run them.
// Ported from the Email Cell PoC's src/app/oauth.js (AgentiCCells__Cell__Email 92bb7de): the person goes to Google's own
// consent screen and comes back with an access token in the URL fragment, which a browser never sends to a server. No
// Google script is loaded. Changes from the PoC, from cl-2.crm.security's review (Site__Agent__Security 307de3c, 8cbaaab):
// the client id and redirect come from config.mjs; the only scope is gmail.compose (G1), asked on its own press; any
// other scope granted means the token is not used; state is random per attempt and used once; the token is checked at
// Google's tokeninfo (aud, account domain, exact scope) before any use; no refresh token (response_type=token) and the
// token is never kept at rest. By cl-2.crm.gmail@dinis gen 2, 9 Dec 2026. Apache-2.0.

export const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
export const TOKENINFO = 'https://oauth2.googleapis.com/tokeninfo';
export const REVOKE = 'https://oauth2.googleapis.com/revoke';
export const COMPOSE_SCOPE = 'https://www.googleapis.com/auth/gmail.compose';
// I1 (Dinis 16 Dec 2026, "the ability to access the inbox"; cl-2.crm.dev): read only, its own token on its own press.
export const READ_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
// The scopes this page may ever ask for, by POC, each as a separate token: G1's compose and I1's inbox read.
export const SCOPES = { compose: COMPOSE_SCOPE, inbox: READ_SCOPE };
export const STATE_KEY = 'crm.gmail.state';
export const WANT_KEY = 'crm.gmail.want';

export const newState = (randomBytes) => Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('');

export function authUrl(cfg, state, want = 'compose') {
  if (!cfg?.client_id) throw new Error('the Gmail page is not set up yet: it has no OAuth client id');
  const scope = SCOPES[want];
  if (!scope) throw new Error(`this page does not ask for ${want}`);
  if (!/^[0-9a-f]{32,}$/.test(state || '')) throw new Error('state must be at least 16 random bytes, in hex');
  const q = new URLSearchParams({ client_id: cfg.client_id, redirect_uri: cfg.redirect_uri, response_type: 'token', scope, state, hd: cfg.hosted_domain, include_granted_scopes: 'false', prompt: 'select_account' });
  return `${AUTH_ENDPOINT}?${q}`;
}

// The state of one sign-in attempt, kept in sessionStorage (store: { getItem, setItem, removeItem }) and used once:
// reading it removes it, so a replayed or second answer finds none.
export function keepState(store, state) { store.setItem(STATE_KEY, state); }
export function takeState(store) { const s = store.getItem(STATE_KEY); store.removeItem(STATE_KEY); return s || ''; }
// Which scope the attempt asked for (compose or inbox), kept beside the state and used once the same way; anything else
// reads as compose, so an unknown value never widens what the answer is checked against.
export function keepWant(store, want) { store.setItem(WANT_KEY, want); }
export function takeWant(store) { const w = store.getItem(WANT_KEY); store.removeItem(WANT_KEY); return w === 'inbox' ? 'inbox' : 'compose'; }

// Google's answer from the fragment: { none } | { error } | { token, expiresIn, scope }. want: the scope asked for.
export function parseFragment(hash, expectedState, want = 'compose') {
  const f = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  if (!f.toString()) return { none: true };
  if (f.get('error')) return { error: `Google said: ${f.get('error')}` };
  if (!expectedState || f.get('state') !== expectedState) return { error: "the answer did not match this page's sign-in request (state), so it was ignored" };
  const token = f.get('access_token');
  if (!token || f.get('token_type')?.toLowerCase() !== 'bearer') return { error: 'no access token in the answer' };
  const granted = (f.get('scope') || '').split(' ').filter(Boolean);
  const asked = SCOPES[want];
  if (granted.length !== 1 || granted[0] !== asked) return { error: `Google granted ${granted.join(' ') || 'nothing'}, not exactly ${asked}; the token was not used` };
  return { token, expiresIn: Number(f.get('expires_in') || 0), scope: granted[0] };
}

// Every reason not to use a token, from Google's tokeninfo answer; empty means it is the one this page asked for.
// tokeninfo names the account only with an openid or email scope, which this page does not ask for, so the account's
// domain is also checked from Gmail's own profile answer (accountProblems, below) before any draft is made.
export function tokenInfoProblems(info, cfg, want = 'compose') {
  const out = [];
  if (!info || typeof info !== 'object') return ['no answer from tokeninfo'];
  if (info.error || info.error_description) out.push(`tokeninfo said: ${info.error_description || info.error}`);
  if (info.aud !== cfg.client_id && info.azp !== cfg.client_id) out.push('the token was not made for this page (aud)');
  const granted = String(info.scope || '').split(' ').filter(Boolean);
  if (granted.length !== 1 || granted[0] !== SCOPES[want]) out.push(`the token carries ${granted.join(' ') || 'no scope'}, not exactly ${SCOPES[want]}`);
  if (info.hd !== undefined && info.hd !== cfg.hosted_domain) out.push(`the account is not a ${cfg.hosted_domain} account`);
  if (info.email && !String(info.email).toLowerCase().endsWith('@' + cfg.hosted_domain)) out.push(`the account is not a ${cfg.hosted_domain} account`);
  if (!(Number(info.expires_in) > 0)) out.push('the token has expired');
  if (info.refresh_token || info.access_type === 'offline') out.push('offline access was granted; this page never asks for it');
  return out;
}

// The Gmail account behind the token (users.getProfile's emailAddress) must be one of the hosted domain's.
export function accountProblems(profile, cfg) {
  const e = String(profile?.emailAddress || '').toLowerCase();
  if (!e) return ['Gmail did not say which account this is'];
  return e.endsWith('@' + cfg.hosted_domain) ? [] : [`${e} is not a ${cfg.hosted_domain} account; disconnect and choose that account`];
}
