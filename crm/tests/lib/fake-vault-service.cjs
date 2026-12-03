// A stand-in for the vault service (dev.send.sgraph.ai), for browser tests that must open, read and write a real vault
// through the vendored vault library (crm/vendor/sg-vault/v0.2.3) without the network. It answers only the calls that
// library makes: GET /api/vault/read/<vault>/<file>, PUT /api/vault/write/<vault>/<file>, DELETE /api/vault/delete/...,
// POST /api/vault/batch/<vault> (read, write, write-if-match, delete), and says no to the presigned read link (the
// library then reads directly). Everything is kept in memory, shared by every browser context given to attach(), so one
// browser can make a vault and another open it.
// The rules it keeps, as the library documents them (sg-send.js: "Read-only batches need no write key. Write batches need
// writeKey + access token"): reads need nothing; every write needs an access token (x-sgraph-access-token, any value the
// test lists in `tokens`) and the vault's write key (x-sgraph-vault-write-key; the first write to a vault sets it). A
// write that breaks a rule is refused with 401 or 403, as a whole request. Not checked against the live service.
// By cl-8.crm.vault-share@dinis, 3 Dec 2026. Apache-2.0.
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS' };

function fakeVaultService({ tokens = [] } = {}) {
  const files = new Map(); // vault id -> Map(file id -> Buffer)
  const writeKeys = new Map(); // vault id -> write key
  const log = []; // { method, vault, ok, why, token }
  const vaultOf = (vid) => { if (!files.has(vid)) files.set(vid, new Map()); return files.get(vid); };
  // A write is allowed only with a listed token and the vault's write key. Returns null or [status, reason].
  const refuse = (vid, headers) => {
    const token = headers['x-sgraph-access-token'] || '';
    if (!token) return [401, 'an access token is needed to write'];
    if (!tokens.includes(token)) return [401, 'that access token is not known'];
    const wk = headers['x-sgraph-vault-write-key'] || '';
    if (!wk) return [403, 'the vault write key is needed to write'];
    if (writeKeys.has(vid) && writeKeys.get(vid) !== wk) return [403, 'wrong write key for this vault'];
    writeKeys.set(vid, wk);
    return null;
  };
  const reply = (route, status, body, type = 'application/json') => route.fulfill({ status, headers: { ...CORS, 'content-type': type }, body: typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body) });

  async function handle(route) {
    const req = route.request(), method = req.method(), url = new URL(req.url()), headers = req.headers();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' });
    let m;
    if ((m = /^\/api\/vault\/presigned\//.exec(url.pathname))) return reply(route, 400, { detail: 'no presigned reads here' });
    if (method === 'GET' && (m = /^\/api\/vault\/read\/([a-z0-9]+)\/(.+)$/.exec(url.pathname))) {
      const b = vaultOf(m[1]).get(decodeURIComponent(m[2]));
      return b ? reply(route, 200, b, 'application/octet-stream') : reply(route, 404, { detail: 'not found' });
    }
    if (method === 'PUT' && (m = /^\/api\/vault\/write\/([a-z0-9]+)\/(.+)$/.exec(url.pathname))) {
      const no = refuse(m[1], headers); log.push({ method: 'write', vault: m[1], ok: !no, why: no?.[1] || '', token: headers['x-sgraph-access-token'] || '' });
      if (no) return reply(route, no[0], { detail: no[1] });
      vaultOf(m[1]).set(decodeURIComponent(m[2]), req.postDataBuffer() || Buffer.alloc(0));
      return reply(route, 200, { status: 'ok' });
    }
    if (method === 'DELETE' && (m = /^\/api\/vault\/delete\/([a-z0-9]+)\/(.+)$/.exec(url.pathname))) {
      const no = refuse(m[1], headers); log.push({ method: 'delete', vault: m[1], ok: !no, why: no?.[1] || '', token: headers['x-sgraph-access-token'] || '' });
      if (no) return reply(route, no[0], { detail: no[1] });
      vaultOf(m[1]).delete(decodeURIComponent(m[2]));
      return reply(route, 200, { status: 'ok' });
    }
    if (method === 'POST' && (m = /^\/api\/vault\/batch\/([a-z0-9]+)$/.exec(url.pathname))) {
      const vid = m[1], ops = (JSON.parse(req.postData() || '{}').operations) || [], store = vaultOf(vid);
      if (ops.some((o) => o.op !== 'read')) {
        const no = refuse(vid, headers); log.push({ method: 'batch', vault: vid, ok: !no, why: no?.[1] || '', token: headers['x-sgraph-access-token'] || '' });
        if (no) return reply(route, no[0], { detail: no[1] });
      }
      const results = ops.map((o) => {
        const cur = store.get(o.file_id);
        if (o.op === 'read') return cur ? { status: 'ok', file_id: o.file_id, data: cur.toString('base64') } : { status: 'not_found', file_id: o.file_id };
        if (o.op === 'write') { store.set(o.file_id, Buffer.from(o.data, 'base64')); return { status: 'ok', file_id: o.file_id }; }
        if (o.op === 'write-if-match') {
          const now = cur ? cur.toString('base64') : null;
          if ((o.match ?? null) !== now) return { status: 'conflict', file_id: o.file_id, current: now };
          store.set(o.file_id, Buffer.from(o.data, 'base64')); return { status: 'ok', file_id: o.file_id };
        }
        if (o.op === 'delete') { store.delete(o.file_id); return { status: 'ok', file_id: o.file_id }; }
        return { status: 'error', file_id: o.file_id, detail: 'unknown op' };
      });
      return reply(route, 200, { results });
    }
    return reply(route, 404, { detail: `not answered here: ${method} ${url.pathname}` });
  }
  return {
    attach: (ctx) => ctx.route(/^https:\/\/dev\.send\.sgraph\.ai\//, handle),
    vaults: () => [...files.keys()],
    fileCount: (vid) => vaultOf(vid).size,
    log,
  };
}
module.exports = { fakeVaultService };
