// server.mjs — Plumb's public HTTP surface.
// The Telegraph node reads our miner YAML and builds calls to these endpoints.
// Design rule: params are few, typed, and forgiving, because an LLM request
// builder fills them. Correctness lives in beacon.mjs / gas.mjs, not here.

import http from "node:http";
import { validatorPerformance } from "./beacon.mjs";
import { gasPrice } from "./gas.mjs";
import { tokenSupply, tokenHolders } from "./token.mjs";

const PORT = Number(process.env.PORT || 8710);
const HOST = process.env.HOST || "0.0.0.0";

const routes = {
  "/v1/validator-performance": async (q) => {
    const index = q.get("index") ?? q.get("validator_index") ?? q.get("validator");
    if (index == null) throw Object.assign(new Error("missing required parameter: index (the beacon-chain validator index, a non-negative integer)"), { http: 400 });
    return validatorPerformance(index, { network: q.get("network") || "ethereum" });
  },
  "/v1/token-supply": async (q) => {
    let token = q.get("token") ?? q.get("symbol") ?? q.get("contract") ?? q.get("address");
    const network = q.get("network") ?? q.get("chain") ?? "ethereum";
    const rawq = q.get("query") ?? q.get("question") ?? "";
    if (token == null && rawq) {
      const m = rawq.match(/0x[0-9a-fA-F]{40}/);
      if (m) token = m[0];
      else { const s2 = rawq.match(/\b(USDT|USDC|DAI|WETH|WBTC|LINK|UNI|SHIB|PEPE)\b/i); if (s2) token = s2[1]; }
    }
    if (token == null) throw Object.assign(new Error("missing required parameter: token (a symbol like USDT, or the 0x contract address)"), { http: 400 });
    return tokenSupply(token, network);
  },
  "/v1/token-holders": async (q) => {
    let token = q.get("token") ?? q.get("symbol") ?? q.get("contract") ?? q.get("address");
    const network = q.get("network") ?? q.get("chain") ?? "ethereum";
    const rawq = q.get("query") ?? q.get("question") ?? "";
    if (token == null && rawq) {
      const m = rawq.match(/0x[0-9a-fA-F]{40}/);
      if (m) token = m[0];
      else { const s2 = rawq.match(/\b(USDT|USDC|DAI|WETH|WBTC|LINK|UNI|SHIB|PEPE)\b/i); if (s2) token = s2[1]; }
    }
    if (token == null) throw Object.assign(new Error("missing required parameter: token (a symbol like USDT, or the 0x contract address)"), { http: 400 });
    return tokenHolders(token, network);
  },
  "/v1/gas-price": async (q) => {
    const network = q.get("network") ?? q.get("chain");
    if (network == null) throw Object.assign(new Error("missing required parameter: network (e.g. ethereum, base, polygon, arbitrum, optimism)"), { http: 400 });
    return gasPrice(network);
  },
  "/health": async () => ({ ok: true, service: "plumb", as_of: new Date().toISOString() }),
};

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
    out.status = "ok";
    out.served_by = "plumb";
    out.latency_ms = Date.now() - started;
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(out));
  } catch (e) {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ status: "error", error: e.message, path: url.pathname }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`plumb listening on http://${HOST}:${PORT} — paths: ${Object.keys(routes).join(", ")}`);
});
