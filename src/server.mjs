// server.mjs — Plumbline's public HTTP surface.
// Canonical query parameters match the Telegraph intent schemas (mapping: "code"),
// while retaining natural-language and legacy parameter aliases for direct callers.

import http from "node:http";
import { validatorPerformance } from "./beacon.mjs";
import { gasPrice } from "./gas.mjs";
import { tokenSupply, tokenHolders, assertSingleChainScope } from "./token.mjs";
import { walletBalance, extractWalletParamsFromQuery } from "./wallet.mjs";
import { tvlLookup } from "./tvl.mjs";
import { RpcError } from "./rpc.mjs";

const PORT = Number(process.env.PORT || 8710);
const HOST = process.env.HOST || "0.0.0.0";
const STARTED_AT = new Date().toISOString();

const stats = {
  requests: 0,
  ok: 0,
  errors: 0,
  by_path: {},
  recent_errors: [],
};

const CHAIN_NL_RE = /\b(ethereum\s+sepolia|base\s+sepolia|base-sepolia|sepolia|ethereum\s+mainnet|ethereum|eth|mainnet|base\s+mainnet|base|polygon\s+pos|polygon\s+mainnet|polygon|matic|arbitrum\s+one|arbitrum|arb|op\s+mainnet|optimism\s+mainnet|optimism|op|bnb\s+smart\s+chain|binance\s+smart\s+chain|bnb\s+chain|bsc|bnb|avalanche\s+c-chain|avalanche|avax|linea\s+mainnet|linea|scroll\s+mainnet|scroll|gnosis\s+chain|gnosis|xdai|zksync\s+era|zksync|celo|mantle|sonic)\b/i;

function extractChainFromQuery(rawq) {
  const m = String(rawq || "").match(CHAIN_NL_RE);
  return m ? m[1] : null;
}

function extractTokenFromQuery(rawq) {
  const text = String(rawq || "");
  const addr = text.match(/0x[0-9a-fA-F]{40}/);
  if (addr) return addr[0];
  const sym = text.match(
    /\b(USDT|USDC|DAI|WETH|WBTC|LINK|UNI|SHIB|PEPE|AAVE|STETH|WSTETH|LDO|MKR|CRV|ENS|COMP|USDE|PYUSD|CBBTC|AERO|BRETT|ARB|OP|CAKE|WBNB|WAVAX)\b/i
  );
  if (sym) return sym[1];
  const named = text.match(
    /\b(tether(?:\s+usd)?|usd\s+coin|wrapped\s+ether|wrapped\s+bitcoin|chainlink|uniswap|shiba\s+inu|lido\s+staked\s+eth(?:er)?|aerodrome|pancakeswap)\b/i
  );
  return named ? named[1] : null;
}

const routes = {
  "/v1/validator-performance": async (q) => {
    let validatorIndex = q.get("validator_index") ?? q.get("index") ?? q.get("validator");
    const rawq = q.get("query") ?? q.get("question") ?? q.get("prompt") ?? "";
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
    const chain = q.get("chain") ?? q.get("network") ?? "ethereum";
    return validatorPerformance(validatorIndex, { chain });
  },

  "/v1/gas-price": async (q) => {
    const rawq = q.get("query") ?? q.get("question") ?? q.get("prompt") ?? "";
    const chain = q.get("chain") ?? q.get("network") ?? extractChainFromQuery(rawq);
    if (!chain) {
      throw Object.assign(
        new Error("missing required parameter: chain (ethereum, base, polygon, arbitrum, optimism, bsc, avalanche)"),
        { http: 400 }
      );
    }
    return gasPrice(chain);
  },

  "/v1/token-supply": async (q) => {
    const rawq = q.get("query") ?? q.get("question") ?? q.get("prompt") ?? "";
    // Reject cross-chain aggregate asks on the RAW query before
    // extractTokenFromQuery strips phrases like "across all chains" away —
    // ?query=USDC+across+all+chains must refuse exactly like ?token= does.
    if (rawq) assertSingleChainScope(rawq);
    let token = q.get("token") ?? q.get("address") ?? q.get("contract") ?? q.get("symbol");
    let chain = q.get("chain") ?? q.get("network") ?? null;
    if (!token && rawq) token = extractTokenFromQuery(rawq);
    if (!chain && rawq) chain = extractChainFromQuery(rawq);
    if (!token) {
      throw Object.assign(
        new Error("missing required parameter: token (0x contract address, symbol, or 'SYMBOL on chain')"),
        { http: 400 }
      );
    }
    return tokenSupply(token, chain);
  },

  "/v1/token-holders": async (q) => {
    const rawq = q.get("query") ?? q.get("question") ?? q.get("prompt") ?? "";
    let token = q.get("token") ?? q.get("address") ?? q.get("contract") ?? q.get("symbol");
    let chain = q.get("chain") ?? q.get("network") ?? null;
    if (!token && rawq) token = extractTokenFromQuery(rawq);
    if (!chain && rawq) chain = extractChainFromQuery(rawq);
    if (!token) {
      throw Object.assign(
        new Error("missing required parameter: token (0x contract address or token symbol/name)"),
        { http: 400 }
      );
    }
    return tokenHolders(token, chain);
  },

  "/v1/wallet-balance": async (q) => {
    const rawq = q.get("query") ?? q.get("question") ?? q.get("prompt") ?? "";
    let address = q.get("address") ?? q.get("wallet") ?? null;
    let chain = q.get("chain") ?? q.get("network") ?? null;
    let token = q.get("token") ?? q.get("asset") ?? null;
    if ((!address || !chain || !token) && rawq) {
      const p = extractWalletParamsFromQuery(rawq);
      address = address ?? p.address;
      chain = chain ?? p.chain;
      token = token ?? p.token;
    }
    if (!address) {
      throw Object.assign(
        new Error("missing required parameter: address (0x EVM address or .eth ENS name)"),
        { http: 400 }
      );
    }
    if (!chain) {
      throw Object.assign(new Error("missing required parameter: chain"), { http: 400 });
    }
    return walletBalance(address, chain, token);
  },

  "/v1/tvl": async (q) => {
    const rawq = q.get("query") ?? q.get("question") ?? q.get("prompt") ?? "";
    let protocol = q.get("protocol") ?? q.get("pool") ?? q.get("token") ?? q.get("asset") ?? q.get("name") ?? null;
    let chain = q.get("chain") ?? q.get("network") ?? null;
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
    version: "0.3.2",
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

function recordStat(pathname, ok, queryStr, ms, errorCode) {
  if (pathname === "/health") return;
  stats.requests++;
  if (ok) stats.ok++;
  else stats.errors++;
  const bucket = (stats.by_path[pathname] ||= { ok: 0, error: 0 });
  if (ok) bucket.ok++;
  else bucket.error++;
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      path: pathname,
      query: queryStr,
      status: ok ? "ok" : "error",
      ms,
      ...(errorCode ? { error_code: errorCode } : {}),
    })
  );
  if (!ok) {
    stats.recent_errors.push({ ts: new Date().toISOString(), path: pathname, ms, error_code: errorCode });
    if (stats.recent_errors.length > 20) stats.recent_errors.shift();
  }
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
  try {
    const out = await handler(url.searchParams);
    const ms = Date.now() - started;
    out.signal_status = "ok";
    out.served_by = "plumbline";
    out.latency_ms = ms;
    recordStat(url.pathname, true, url.search, ms, null);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(out));
  } catch (e) {
    const ms = Date.now() - started;
    recordStat(url.pathname, false, url.search, ms, errorCodeFor(e));
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ signal_status: "error", error: e.message, path: url.pathname }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`plumbline v0.3.2 listening on http://${HOST}:${PORT} — paths: ${Object.keys(routes).join(", ")}`);
});

for (const sig of ["SIGTERM", "SIGINT"]) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}
