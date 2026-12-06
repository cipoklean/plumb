// rpc.mjs — minimal JSON-RPC/REST client with failover, quorum reads, and evidence hashing.
// Zero dependencies. Every read is a direct chain or named-indexer read with a SHA-256 digest.

import { createHash } from "node:crypto";

export const USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) plumbline-miner/0.2";

export class RpcError extends Error {}

export function evidenceHash(payload) {
  return createHash("sha256").update(typeof payload === "string" ? payload : JSON.stringify(payload)).digest("hex");
}

export async function rpcCall(endpoints, method, params = [], { timeoutMs = 8000 } = {}) {
  let lastErr;
  for (const url of endpoints) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "user-agent": USER_AGENT },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: ctrl.signal,
      });
      clearTimeout(t);
      if (!res.ok) throw new RpcError(`HTTP ${res.status} from ${url}`);
      const body = await res.json();
      if (body.error) throw new RpcError(`RPC error ${body.error.code}: ${body.error.message}`);
      if (body.result === undefined) throw new RpcError(`empty RPC result from ${url}`);
      return { result: body.result, endpoint: url };
    } catch (e) {
      lastErr = e;
    }
  }
  throw new RpcError(`all endpoints failed for ${method}: ${lastErr?.message}`);
}

export async function rpcQuorum(endpoints, method, params = [], { timeoutMs = 6000, maxPeers = 2 } = {}) {
  const peers = endpoints.slice(0, maxPeers);
  const settled = await Promise.allSettled(peers.map((url) => rpcCall([url], method, params, { timeoutMs })));
  const hits = settled.filter((s) => s.status === "fulfilled").map((s) => s.value);
  if (hits.length > 0) return hits;
  if (endpoints.length > maxPeers) {
    return [await rpcCall(endpoints.slice(maxPeers), method, params, { timeoutMs })];
  }
  const reasons = settled.map((s) => s.reason?.message || "unknown").join("; ");
  throw new RpcError(`all quorum endpoints failed for ${method}: ${reasons}`);
}

export async function restJson(endpoints, path, { timeoutMs = 8000, headers = {} } = {}) {
  let lastErr;
  for (const base of endpoints) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(base + path, {
        redirect: "follow",
        signal: ctrl.signal,
        headers: { accept: "application/json", "user-agent": USER_AGENT, ...headers },
      });
      clearTimeout(t);
      if (!res.ok) throw new RpcError(`HTTP ${res.status} from ${base}${path}`);
      return { json: await res.json(), endpoint: base, url: base + path };
    } catch (e) {
      lastErr = e;
    }
  }
  throw new RpcError(`all endpoints failed for ${path}: ${lastErr?.message}`);
}
