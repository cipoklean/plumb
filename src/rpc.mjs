// rpc.mjs — minimal JSON-RPC/REST client with failover, quorum reads, and evidence hashing.
// Zero dependencies. Every read is a direct chain or named-indexer read with a SHA-256 digest.
//
// H-02 deadline discipline: every abort timer stays active through the
// response-body JSON read and is cleared only in finally. Callers inside an
// HTTP request share one per-request deadline via AsyncLocalStorage — server.mjs
// enters requestContext() once per request and every RPC/REST failover wait,
// body read and retry is bounded by it.

import { createHash } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";

export const USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) plumbline-miner/0.3";

export class RpcError extends Error {}

export function evidenceHash(payload) {
  return createHash("sha256").update(typeof payload === "string" ? payload : JSON.stringify(payload)).digest("hex");
}

// ---------------------------------------------------------------------------
// Per-request shared deadline (AsyncLocalStorage). server.mjs wraps each
// request in requestContext(); any library code can read timeLeftMs() and
// bound its own waits/signals without threading the deadline through every
// signature.
// ---------------------------------------------------------------------------

const als = new AsyncLocalStorage();

// The context itself is deadline-raced: even a hung call that never checks
// the clock rejects instead of outliving the request.
export async function requestContext(deadlineAt, fn) {
  const ms = deadlineAt - Date.now();
  if (ms <= 0) throw new DeadlineError();
  let timer;
  try {
    return await Promise.race([
      als.run({ deadlineAt }, fn),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new DeadlineError()), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function sharedDeadlineAt() {
  return als.getStore()?.deadlineAt ?? null;
}

export function timeLeftMs() {
  const d = sharedDeadlineAt();
  return d == null ? null : d - Date.now();
}

export class DeadlineError extends Error {
  constructor(msg = "request deadline exceeded") {
    super(msg);
    this.http = 504;
    this.name = "DeadlineError";
  }
}

export function throwIfExpired() {
  const left = timeLeftMs();
  if (left != null && left <= 0) throw new DeadlineError();
}

// Bound one AbortSignal with both an explicit timeoutMs and the shared
// request deadline. The timer covers the FULL operation (including the body
// read) and is cleared by the caller in finally.
export function signalWithin(timeoutMs) {
  const left = timeLeftMs();
  const eff = left != null ? Math.min(timeoutMs, Math.max(1, left)) : timeoutMs;
  if (eff <= 0) throw new DeadlineError();
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), eff);
  return { signal: ctrl.signal, cancel: () => clearTimeout(t) };
}

/**
 * One-shot abort signal bounded by BOTH the caller's timeout and the shared
 * per-request deadline. AbortSignal.timeout needs no manual clearing and stays
 * live through the response body read — use for every direct (non-RPC) fetch.
 */
export function requestSignal(ms) {
  throwIfExpired();
  const left = timeLeftMs();
  return AbortSignal.timeout(Math.min(ms, left ?? ms));
}

export async function rpcCall(endpoints, method, params = [], { timeoutMs = 8000 } = {}) {
  let lastErr;
  for (const url of endpoints) {
    try {
      throwIfExpired();
      const { signal, cancel } = signalWithin(timeoutMs);
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json", "user-agent": USER_AGENT },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
          signal,
        });
        if (!res.ok) throw new RpcError(`HTTP ${res.status} from ${url}`);
        const body = await res.json();
        if (body.error) throw new RpcError(`RPC error ${body.error.code}: ${body.error.message}`);
        if (body.result === undefined) throw new RpcError(`empty RPC result from ${url}`);
        return { result: body.result, endpoint: url };
      } finally {
        cancel();
      }
    } catch (e) {
      lastErr = e;
      if (e instanceof DeadlineError) throw e; // budget expiry is final — no failover can help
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
  const attempts = [];
  for (const base of endpoints) {
    try {
      throwIfExpired();
      const { signal, cancel } = signalWithin(timeoutMs);
      try {
        const res = await fetch(base + path, {
          redirect: "follow",
          signal,
          headers: { accept: "application/json", "user-agent": USER_AGENT, ...headers },
        });
        attempts.push({ endpoint: base, status: res.status });
        if (!res.ok) throw new RpcError(`HTTP ${res.status} from ${base}${path}`);
        return { json: await res.json(), endpoint: base, url: base + path };
      } finally {
        cancel();
      }
    } catch (e) {
      lastErr = e;
      if (e instanceof DeadlineError) throw e;
    }
  }
  const err = new RpcError(`all endpoints failed for ${path}: ${lastErr?.message}`);
  err.attempts = attempts; // additive diagnostics: {endpoint, status} per reached endpoint
  throw err;
}
