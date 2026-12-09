// The only calls the Gmail page makes to Google, with fetch passed in, so tests run them against a stand-in. Endpoints:
// oauth2.googleapis.com (tokeninfo, revoke) and gmail.googleapis.com (users.getProfile, users.drafts create, get, delete).
// There is no sending here: neither Gmail's message send nor its draft send (tests/gmail.test.mjs reads this file to keep it so). The token is passed in
// for each call and never kept by this module. By cl-2.crm.gmail@dinis gen 2, 9 Dec 2026. Apache-2.0.
import { TOKENINFO, REVOKE } from './oauth.mjs';

export const GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me';

async function call(fetchFn, url, token, init = {}) {
  const r = await fetchFn(url, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` }, referrerPolicy: 'no-referrer', cache: 'no-store', credentials: 'omit' });
  if (r.status === 204) return {};
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Gmail said ${r.status}: ${body?.error?.message || 'no reason given'}`);
  return body;
}

export async function tokenInfo(fetchFn, token) {
  // By POST body, so the token is in no URL (security's note, 2831b67).
  const r = await fetchFn(TOKENINFO, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ access_token: token }).toString(), referrerPolicy: 'no-referrer', cache: 'no-store', credentials: 'omit' });
  return r.json().catch(() => ({ error: 'unreadable answer' }));
}

// Disconnect: revoke at Google. The page forgets the token whatever the answer.
export async function revoke(fetchFn, token) {
  const r = await fetchFn(REVOKE, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }).toString(), referrerPolicy: 'no-referrer', cache: 'no-store', credentials: 'omit' });
  return { ok: r.ok, status: r.status };
}

export const profile = (fetchFn, token) => call(fetchFn, `${GMAIL}/profile`, token);

// drafts.create with { message: { raw, threadId? } }: returns { id, message: { id, threadId } }.
export function createDraft(fetchFn, token, { raw, threadId = '' }) {
  if (!raw) throw new Error('no message to place');
  const message = threadId ? { raw, threadId } : { raw };
  return call(fetchFn, `${GMAIL}/drafts`, token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message }) });
}
const draftId = (id) => { if (!/^[A-Za-z0-9_-]{1,200}$/.test(id || '')) throw new Error('not a Gmail draft id'); return id; };
export const getDraft = (fetchFn, token, id) => call(fetchFn, `${GMAIL}/drafts/${draftId(id)}?format=metadata`, token);
export const deleteDraft = (fetchFn, token, id) => call(fetchFn, `${GMAIL}/drafts/${draftId(id)}`, token, { method: 'DELETE' });

// Open in Gmail: the draft's own compose window (by its message id), in the signed-in account.
export const openInGmail = (messageId) => `https://mail.google.com/mail/u/0/#drafts?compose=${encodeURIComponent(messageId)}`;
