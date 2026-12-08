// Trusted Types for the CRM pages (cl-2.crm.security R2-1, Site__Agent__Security 307de3c: "add
// require-trusted-types-for 'script' and route the page's innerHTML template writes through one policy"). Every HTML
// write on the app, report and send pages goes through setHTML or addHTML below, so there is one place that lets HTML
// in. The templates already escape what they put in (esc); this policy is the second check: it refuses HTML that would
// run script (a script, iframe, object, embed, base or meta element, an on...= handler, a javascript: URL). With the
// CSP's require-trusted-types-for 'script' and trusted-types crm-html, any other write of a string to innerHTML
// throws, in browsers that enforce it; in the others the same check still runs here. By cl-2.crm.llm-dev@dinis,
// 8 Dec 2026. Apache-2.0.

export const POLICY = 'crm-html';

const BAD = [
  [/<\s*(script|iframe|object|embed|base|meta|frame|frameset)\b/i, 'an element that can run or load code'],
  [/<[^>]*\son[a-z]+\s*=/i, 'an on... event handler'],
  [/<[^>]*=\s*["']?\s*(javascript|vbscript|data\s*:\s*text\/html)/i, 'a script URL'],
  [/<[^>]*\s(srcdoc|formaction)\s*=/i, 'a srcdoc or formaction attribute'],
];

// Pure: the reason this HTML is refused, or '' when it may be written.
export function whyRefused(html) {
  const s = String(html ?? '');
  for (const [re, why] of BAD) if (re.test(s)) return why;
  return '';
}

export function checkHTML(html) {
  const why = whyRefused(html);
  if (why) throw new TypeError(`HTML refused by the page's policy: it holds ${why}`);
  return String(html ?? '');
}

const policy = (() => {
  try { return globalThis.trustedTypes?.createPolicy(POLICY, { createHTML: checkHTML }) || null; } catch { return null; }
})();

const trusted = (html) => (policy ? policy.createHTML(html) : checkHTML(html));

// el.innerHTML = html, through the policy. A missing element is a no-op, as el?.innerHTML would be.
export function setHTML(el, html) { if (el) el.innerHTML = trusted(html); return el; }

// el.insertAdjacentHTML(where, html), through the policy.
export function addHTML(el, where, html) { if (el) el.insertAdjacentHTML(where, trusted(html)); return el; }
