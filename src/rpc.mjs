// rpc.mjs — minimal JSON-RPC client with endpoint failover.
// Zero dependencies. Every read is a direct chain read: no indexers guessing for us.

export class RpcError extends Error {}

export async function rpcCall(endpoints, method, params = [], { timeoutMs = 8000 } = {}) {
  let lastErr;
  for (const url of endpoints) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: ctrl.signal,
      });
      clearTimeout(t);
      if (!res.ok) throw new RpcError(`HTTP ${res.status} from ${url}`);
      const body = await res.json();
      if (body.error) throw new RpcError(`RPC error ${body.error.code}: ${body.error.message}`);
      return { result: body.result, endpoint: url };
    } catch (e) {
      lastErr = e;
    }
  }
  throw new RpcError(`all endpoints failed for ${method}: ${lastErr?.message}`);
}

export async function restJson(endpoints, path, { timeoutMs = 8000 } = {}) {
  let lastErr;
  for (const base of endpoints) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(base + path, { signal: ctrl.signal, headers: { accept: "application/json" } });
      clearTimeout(t);
      if (!res.ok) throw new RpcError(`HTTP ${res.status} from ${base}${path}`);
      return { json: await res.json(), endpoint: base };
    } catch (e) {
      lastErr = e;
    }
  }
  throw new RpcError(`all endpoints failed for ${path}: ${lastErr?.message}`);
}
