// The SG/Send access token for writing: asked once, then kept sealed to this browser's own key (Dinis Cruz, about
// 02:07 UTC 8 Dec 2026, relayed verbatim by cl-2.crm.conductor: "when I provide a key on the browser, you should save
// it ... you have the ability to encrypt it with the public key that's already there ... see, I'm even asked again for
// the token. Okay, can you fix this?"). The pure parts: which token a write uses, and whether a typed one is kept.
// The sealing itself is pki.js keep(id, 'token:sg-send', ...), as for vault keys; the token never goes in a file, a
// vault or a commit. By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.

export const TOKEN_SLOT = 'token:sg-send';

// held: the token in this tab's memory (TOKEN); saved: the one sealed to this browser (ME.savedToken()); typed: the
// write panel's field. The first that is there wins, so a person is asked only when none is.
export function pickToken({ held = '', saved = '', typed = '' } = {}) {
  const t = (s) => String(s || '').trim();
  if (t(held)) return { token: t(held), source: 'held' };
  if (t(saved)) return { token: t(saved), source: 'saved' };
  if (t(typed)) return { token: t(typed), source: 'typed' };
  return { token: '', source: null };
}

// Keep a typed token only after a write with it went through: a wrong token is never kept. canSeal: this browser has
// its own key (You, Log in); without one the token stays in this tab's memory only.
export function keepPlan({ source, ok, canSeal }) {
  if (source !== 'typed' || !ok) return 'none';
  return canSeal ? 'browser' : 'tab';
}

export const KEPT_NOTE = {
  browser: 'Your access token is kept on this browser, sealed to its own key. You will not be asked for it again here.',
  tab: 'Your access token is kept in this tab only. Log in on You to keep it on this browser, sealed to its key.',
  none: '',
};

// R2-2 (cl-2.crm.security, Site__Agent__Security 307de3c): a saved token is never used silently, and a token that
// arrives inside a sealed code is never kept, or put in place of one already here, without the person saying so.
// The line the write panel shows whenever it will write with a token it already holds (held or saved), beside a
// Forget button: where: 'browser' (sealed to this browser's key) or 'tab' (this tab's memory only).
export function usingLine(where) {
  return where === 'tab'
    ? 'This write uses the access token you gave in this tab.'
    : 'This write uses your access token, kept on this browser sealed to its key.';
}

// A code from a trusted sender can carry an access token (me.js receive). Kept only when the person confirms;
// replacing one already kept here says so in the question.
export function grantPlan({ offered, trusted, confirmed }) {
  if (!offered || !trusted) return 'none';
  return confirmed ? 'keep' : 'skip';
}
export function grantQuestion({ from = '', replaces = false } = {}) {
  const who = String(from || '').trim() || 'the sender';
  return replaces
    ? `This code also carries an SG/Send access token from ${who}. Use it in place of the one this browser already keeps? Your writes would then be made with it.`
    : `This code also carries an SG/Send access token from ${who}. Keep it on this browser, sealed to its key? Your writes would then be made with it.`;
}
