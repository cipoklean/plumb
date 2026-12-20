// server.mjs — Plumbline's public HTTP surface.
// Canonical query parameters match the Telegraph intent schemas (mapping: "code"),
// while retaining natural-language and legacy parameter aliases for direct callers.

import http from "node:http";
import { validatorPerformance } from "./beacon.mjs";
import { gasPrice } from "./gas.mjs";
import { tokenSupply, tokenHolders, AGGREGATE_SCOPE_RE } from "./token.mjs";
import { walletBalance, extractWalletParamsFromQuery } from "./wallet.mjs";
import { tvlLookup } from "./tvl.mjs";
import { RpcError, requestContext } from "./rpc.mjs";
import { randomUUID } from "node:crypto";
import { oneScope, assertNoMalformedAddresses } from "./scope.mjs";
import { journalWrite } from "./journal.mjs";
import { TOKENS } from "./token.mjs";
import { normalizeGasChain } from "./gas.mjs";

const PORT = Number(process.env.PORT || 8710);
const HOST = process.env.HOST || "0.0.0.0";
const STARTED_AT = new Date().toISOString();

const stats = {
  requests: 0,
  ok: 0,
  declined: 0,
  errors: 0,
  by_path: {},
  recent_errors: [],
};

const CHAIN_NL_RE = /\b(ethereum\s+sepolia|base\s+sepolia|base-sepolia|sepolia|ethereum\s+mainnet|ethereum|eth|mainnet|base\s+mainnet|base|polygon\s+pos|polygon\s+mainnet|polygon|matic|arbitrum\s+one|arbitrum|arb|op\s+mainnet|optimism\s+mainnet|optimism|op|bnb\s+smart\s+chain|binance\s+smart\s+chain|bnb\s+chain|bsc|bnb|avalanche\s+c-chain|avalanche|avax|linea\s+mainnet|linea|scroll\s+mainnet|scroll|gnosis\s+chain|gnosis|xdai|zksync\s+era|zksync|celo|mantle|sonic)\b/i;

function chainCanon(raw) {
  try {
    return normalizeGasChain(raw);
  } catch {
    return String(raw).toLowerCase().trim();
  }
}

// H-03: EVERY chain mention in the query is collected and canonicalized —
// conflicting mentions are a client error, never first-wins. Bare ARB/OP not
// scoped by "on"/"in" is the ASSET (a token symbol), not a chain mention.
function extractChainFromQuery(rawq) {
  const text = String(rawq || "");
  const mentions = [];
  for (const m of text.matchAll(new RegExp(CHAIN_NL_RE.source, "gi"))) {
    if (/^(arb|op)$/i.test(m[1])) {
      const before = text.slice(Math.max(0, m.index - 4), m.index).toLowerCase();
      if (!/(?:on|in)\s*$/.test(before)) continue; // asset usage, not a scope
    }
    mentions.push(chainCanon(m[1]));
  }
  return oneScope(mentions, (c) => c);
}

// H-03: cross-alias agreement. Every alias of one semantic field must agree
// (after normalization) or the request is a 400 — never first-wins.
function single(values, norm = (x) => String(x).trim().toLowerCase()) {
  const present = values.filter((v) => v != null && String(v).trim() !== "");
  if (new Set(present.map(norm)).size > 1) {
    throw Object.assign(new Error("conflicting request aliases"), { http: 400 });
  }
  return present[0] ?? null;
}

// Raw natural-language query text: the query/question/prompt aliases must
// agree verbatim before anything is extracted from them.
function rawQueryOf(q) {
  return single([q.get("query"), q.get("question"), q.get("prompt")], (x) => String(x).trim()) ?? "";
}

function extractTokenFromQuery(rawq) {
  let text = String(rawq || "");
  // Strip chain-scope phrases first: "on ARB"/"in OP" name networks, never assets.
  text = text.replace(/\b(?:on|in)\s+(?:arb|op)\b/gi, " ");
  // Gather EVERY candidate — two distinct token mentions are a conflict,
  // never a silent first-wins pick.
  const candidates = [];
  for (const m of text.matchAll(/0x[0-9a-fA-F]{40}/g)) candidates.push(m[0]);
  for (const m of text.matchAll(/\b(USDT|USDC|DAI|WETH|WBTC|LINK|UNI|SHIB|PEPE|AAVE|STETH|WSTETH|LDO|MKR|CRV|ENS|COMP|USDE|PYUSD|CBBTC|AERO|BRETT|ARB|OP|CAKE|WBNB|WAVAX)\b/gi)) {
    candidates.push(m[1]);
  }
  for (const m of text.matchAll(
    /\b(tether(?:\s+usd)?|usd\s+coin|wrapped\s+ether|wrapped\s+bitcoin|chainlink|uniswap|shiba\s+inu|lido\s+staked\s+eth(?:er)?|aerodrome|pancakeswap)\b/gi
  )) {
    candidates.push(m[1]);
  }
  return single(candidates);
}

const routes = {
  "/v1/validator-performance": async (q) => {
    const rawq = rawQueryOf(q);
    let validatorIndex = single([q.get("validator_index"), q.get("index"), q.get("validator")]);
    if (!validatorIndex && rawq) {
      const pk = rawq.match(/0x[0-9a-fA-F]{96}/);
      const ix =
        rawq.match(/\b(?:validator(?:\s+index)?\s*#?\s*|index\s*#?\s*)(\d{1,10})\b/i) ||
        rawq.match(/\b(\d{1,8})\b/);
      if (pk) validatorIndex = pk[0];
      else if (ix) validatorIndex = ix[1];
    }
    if (!validatorIndex) {
      throw Object.assign(
        new Error("missing required parameter: validator_index (non-negative integer or 0x pubkey)"),
        { http: 400 }
      );
    }
    const chain = single([q.get("chain"), q.get("network")], chainCanon) ?? "ethereum";
    return validatorPerformance(validatorIndex, { chain });
  },

  "/v1/gas-price": async (q) => {
    const rawq = rawQueryOf(q);
    if (rawq) assertNoMalformedAddresses(rawq);
    const extracted = rawq ? extractChainFromQuery(rawq) : null;
    const chain = single([q.get("chain"), q.get("network"), extracted], chainCanon);
    if (!chain) {
      throw Object.assign(
        new Error("missing required parameter: chain (ethereum, base, polygon, arbitrum, optimism, bsc, avalanche)"),
        { http: 400 }
      );
    }
    return gasPrice(chain);
  },

  "/v1/token-supply": async (q) => {
    const rawq = rawQueryOf(q);
    // Reject cross-chain aggregate asks on the RAW query before extraction,
    // and reject malformed address-like tokens before anything is extracted —
    // even when structured fields are also present.
    if (rawq) assertNoMalformedAddresses(rawq);
    const exToken = rawq ? extractTokenFromQuery(rawq) : null;
    const exChain = rawq ? extractChainFromQuery(rawq) : null;
    const token = single([q.get("token"), q.get("symbol"), q.get("address"), q.get("contract"), exToken]);
    const chain = single([q.get("chain"), q.get("network"), exChain], chainCanon);
    if (!token) {
      throw Object.assign(
        new Error("missing required parameter: token (0x contract address, symbol, or 'SYMBOL on chain')"),
        { http: 400 }
      );
    }
    if (rawq && AGGREGATE_SCOPE_RE.test(rawq)) return tokenSupply(rawq, chain);
    return tokenSupply(token, chain);
  },

  "/v1/token-holders": async (q) => {
    const rawq = rawQueryOf(q);
    if (rawq) assertNoMalformedAddresses(rawq);
    const exToken = rawq ? extractTokenFromQuery(rawq) : null;
    const exChain = rawq ? extractChainFromQuery(rawq) : null;
    const token = single([q.get("token"), q.get("symbol"), q.get("address"), q.get("contract"), exToken]);
    const chain = single([q.get("chain"), q.get("network"), exChain], chainCanon);
    if (!token) {
      throw Object.assign(
        new Error("missing required parameter: token (0x contract address or token symbol/name)"),
        { http: 400 }
      );
    }
    if (rawq && AGGREGATE_SCOPE_RE.test(rawq)) return tokenHolders(rawq, chain);
    return tokenHolders(token, chain);
  },

  "/v1/wallet-balance": async (q) => {
    const rawq = rawQueryOf(q);
    // The raw query is ALWAYS parsed when present — structured fields and
    // extracted values must agree, never first-wins.
    if (rawq) assertNoMalformedAddresses(rawq);
    const p = rawq ? extractWalletParamsFromQuery(rawq) : { address: null, chain: null, token: null };
    const address = single([q.get("address"), q.get("wallet"), p.address]);
    let chain = single([q.get("chain"), q.get("network"), p.chain], chainCanon);
    let token = single([q.get("token"), q.get("asset"), p.token]);
    if (!address) {
      throw Object.assign(
        new Error("missing required parameter: address (0x EVM address or .eth ENS name)"),
        { http: 400 }
      );
    }
    // 0.3.5: the node sometimes puts the token symbol in the chain param
    // (e.g. chain=USDC). A chain value that is no chain but IS a known token
    // symbol — with token empty or the same symbol — is treated as the token
    // on ethereum, disclosed via chain_inferred.
    let chainOpts = {};
    if (chain) {
      const upper = String(chain).trim().toUpperCase();
      const isTokenSymbol = Object.values(TOKENS).some((tbl) => tbl[upper]);
      let knownChain = true;
      try {
        normalizeGasChain(chain);
      } catch {
        knownChain = false;
      }
      const solanaWord = ["solana", "sol"].includes(String(chain).trim().toLowerCase());
      if (!knownChain && !solanaWord && isTokenSymbol && (!token || String(token).trim().toUpperCase() === upper)) {
        token = upper;
        chain = "ethereum";
        chainOpts = {
          chainInferred: true,
          chainBasis: `chain parameter carried token symbol '${upper}'; treated as the token on ethereum`,
        };
      }
    }
    if (!chain) {
      chain = "ethereum";
      chainOpts = { chainInferred: true, chainBasis: "no chain named; defaulted to ethereum" };
    }
    return walletBalance(address, chain, token, chainOpts);
  },

  "/v1/tvl": async (q) => {
    const rawq = rawQueryOf(q);
    let protocol = single([q.get("protocol"), q.get("pool"), q.get("token"), q.get("asset"), q.get("name")]);
    let chain = single([q.get("chain"), q.get("network")], chainCanon);
    if (!protocol && rawq) protocol = rawq;
    // A lone ?chain=Ethereum style call is a subject, not a filter.
    if (!protocol && chain) {
      protocol = chain;
      chain = null;
    }
    if (!protocol) {
      throw Object.assign(
        new Error("missing required parameter: protocol (protocol name, chain name, or 0x token address)"),
        { http: 400 }
      );
    }
    return tvlLookup(protocol, chain);
  },

  "/health": async () => ({
    ok: true,
    service: "plumbline",
    version: "0.3.10",
    started_at: STARTED_AT,
    as_of: new Date().toISOString(),
    stats,
  }),
};

// Public /health must never leak caller query strings or free-text errors:
// stats record only safe enumerated codes.
function errorCodeFor(e) {
  const http = e?.http;
  if (http === 400) return "E_BAD_INPUT";
  if (http === 404) return "E_NOT_FOUND";
  if (http === 502 || http === 503 || e instanceof RpcError) return "E_UPSTREAM";
  return "E_INTERNAL";
}

function recordStat(pathname, ok, queryStr, ms, errorCode, declined = false) {
  if (pathname === "/health") return;
  stats.requests++;
  if (ok && !declined) stats.ok++;
  else if (declined) stats.declined++;
  else stats.errors++;
  const bucket = (stats.by_path[pathname] ||= { ok: 0, declined: 0, error: 0 });
  if (ok && !declined) bucket.ok++;
  else if (declined) bucket.declined++;
  else bucket.error++;
  // M-02: no raw query strings, params or error text in logs — only the
  // random request id, route, version, result class, latency and presence
  // flags.
  console.log(
    JSON.stringify({
      id: randomUUID(),
      ts: new Date().toISOString(),
      path: pathname,
      version: "0.3.10",
      result: declined ? "declined" : ok ? "ok" : "error",
      ms,
      has_params: Boolean(queryStr),
      ...(errorCode ? { error_code: errorCode } : {}),
    })
  );
  if (!ok) {
    stats.recent_errors.push({ ts: new Date().toISOString(), path: pathname, ms, error_code: errorCode });
    if (stats.recent_errors.length > 20) stats.recent_errors.shift();
  }
}

const REQUEST_DEADLINE_MS = 25_000;

// H-03: repeated query keys with conflicting values are a client error,
// never a silent first-wins pick. Returns a 400-throwing wrapper around
// the URLSearchParams.
function strictParams(searchParams) {
  for (const key of new Set(searchParams.keys())) {
    const all = searchParams.getAll(key);
    if (new Set(all.map((v) => v.trim())).size > 1) {
      throw Object.assign(new Error(`conflicting duplicate '${key}' parameters in query`), { http: 400 });
    }
  }
  return searchParams;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const handler = routes[url.pathname];
  const started = Date.now();
  if (!handler) {
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: `unknown path ${url.pathname}`, paths: Object.keys(routes) }));
    return;
  }
  if (req.method !== "GET" && req.method !== "POST") {
    res.writeHead(405, { "content-type": "application/json", allow: "GET, POST" });
    res.end(JSON.stringify({ error: `method ${req.method} not supported on ${url.pathname}`, allow: ["GET", "POST"] }));
    return;
  }
  try {
    const deadlineAt = started + REQUEST_DEADLINE_MS;
    // One per-request deadline shared by every RPC/REST read inside the
    // handler (AsyncLocalStorage) — failovers and body reads included.
    const out = await requestContext(deadlineAt, () => handler(strictParams(url.searchParams)));
    const isDecline = out?.status === "not_served";
    // A TVL lookup without a verified number is unavailable data, never a
    // successful empty answer — unless it is an explicit honest decline.
    if (url.pathname === "/v1/tvl" && out.tvl_usd == null && !isDecline) {
      throw Object.assign(new Error(out.verdict || "tvl unavailable"), { http: 502, status: "unavailable" });
    }
    const ms = Date.now() - started;
    out.signal_status = "ok";
    out.served_by = "plumbline";
    out.latency_ms = ms;
    recordStat(url.pathname, true, url.search, ms, null, isDecline);
    if (url.pathname.startsWith("/v1/")) journalWrite({
      ts: new Date().toISOString(),
      id: randomUUID(),
      path: url.pathname,
      params: Object.fromEntries(url.searchParams.entries()),
      result: isDecline ? "declined" : "ok",
      ms,
      chain: out.chain ?? null,
      token: out.token_symbol ?? out.token ?? null,
      protocol: out.protocol_or_chain ?? null,
      status: out.status ?? null,
      verdict: out.verdict ?? null,
      value: out.total_supply ?? out.balance ?? out.gas_price_gwei ?? out.tvl_usd ?? out.holders_count ?? out.effective_balance ?? null,
    }).catch(() => {});
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(out));
  } catch (e) {
    const ms = Date.now() - started;
    recordStat(url.pathname, false, url.search, ms, errorCodeFor(e));
    if (url.pathname.startsWith("/v1/")) journalWrite({
      ts: new Date().toISOString(),
      id: randomUUID(),
      path: url.pathname,
      params: Object.fromEntries(url.searchParams.entries()),
      result: "error",
      error: e.message,
      ms,
    }).catch(() => {});
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ signal_status: "error", error: e.message, path: url.pathname, ...(e.status ? { status: e.status } : {}) }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`plumbline v0.3.10 listening on http://${HOST}:${PORT} — paths: ${Object.keys(routes).join(", ")}`);
});

for (const sig of ["SIGTERM", "SIGINT"]) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}
