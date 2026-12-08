// "The CRM of the CRM" (R9): every request Dinis Cruz has made of the CRM tool, to follow up (asked about 02:11 UTC
// 8 Dec 2026, relayed by cl-2.crm.conductor). The data side: the requests table a conductor keeps as markdown
// (Site__Agent__Conductor site/factory/dinis-cruz/cl-2/crm/requests.md, columns # | Asked | Request | With | State) read
// into crm.admin.requests/1 for /data/requests.json, which Admin and Ask read. Requests only: no people data, no vault
// content, no session links or addresses (scrub). By cl-2.crm.llm-dev@dinis, 8 Dec 2026. Apache-2.0.

export const REQUESTS_FILE = 'site/factory/dinis-cruz/cl-2/crm/requests.md';
export const MAX_REQUESTS = 200;
const MAX_TEXT = 400;

const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const clip = (s) => (s.length > MAX_TEXT ? s.slice(0, MAX_TEXT - 1) + '…' : s);

// A state in words to one of open, in progress, done; the words themselves are kept as they are.
export function stateOf(words) {
  const w = String(words || '').toLowerCase();
  if (/^\W*(done|landed|live|closed|merged)\b/.test(w)) return 'done'; // only when the state starts so: "a live check is due" is not done
  if (/\b(patch|plan|mock-?up|building|built|sent|outbox|routed|in progress)\b/.test(w)) return 'in progress';
  return 'open';
}

// md: the markdown; scrub: the build's own scrub (session links and addresses out); source: where it was read.
export function parseRequests(md, { scrub = (s) => s, source = '', account = 'cl-2' } = {}) {
  const rows = [];
  let head = null;
  for (const line of String(md || '').split('\n')) {
    if (!line.trim().startsWith('|')) { head = null; continue; }
    const c = cells(line);
    if (!head) { head = c.map((h) => h.toLowerCase()); continue; }
    if (c.every((x) => /^:?-{3,}:?$/.test(x))) continue;
    const get = (name) => { const i = head.findIndex((h) => h.startsWith(name)); return i < 0 ? '' : clip(scrub(c[i] || '')); };
    const id = get('#');
    if (!/^R\d+[a-z]?$/i.test(id)) continue;
    const state_words = get('state');
    rows.push({ id, account, asked: get('asked'), request: get('request'), with: get('with'), state: stateOf(state_words), state_words });
    if (rows.length >= MAX_REQUESTS) break;
  }
  return { schema: 'crm.admin.requests/1', source, about: 'Every request Dinis Cruz has made of the CRM tool, with who holds it and its state. Requests only: no people data or vault content.', requests: rows };
}
