#!/usr/bin/env node
// benchmark.mjs — Plumbline vs. Market Comparative Correctness Scoreboard.
//
// Runs the exact failure-mode questions documented in telegraphprotocol/bounties
// (#252, #243, #253, #209) against independent live ground truth, compares Plumbline
// against either direct endpoints (--direct) or live paid Telegraph calls pinned to
// plumbline AND auto-routed / named competing miners (--telegraph), and writes a
// receipted markdown scoreboard to evidence/comparative-scoreboard.md.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { restJson, rpcCall, USER_AGENT } from "../src/rpc.mjs";
import { TOKENS } from "../src/token.mjs";

const DEFAULT_BASE = process.env.PLUMB_BASE_URL || "http://localhost:8710";
const DEFAULT_PURSE = process.env.PURSE_PATH || resolve(process.env.HOME || "/home/ubuntu", "telegraph-purse/dist/purse.js");

const SUITE = [
  {
    id: "val-206",
    label: "Validator #206 effective balance (consolidated 0x02, issue #252)",
    intent: "VALIDATOR_PERFORMANCE_VERIFY_GENERAL",
    endpoint: "/v1/validator-performance",
    params: { validator_index: 206 },
    field: "effective_balance",
    unit: "gwei",
    async groundTruth() {
      const { json } = await restJson(["https://ethereum-beacon-api.publicnode.com"], "/eth/v1/beacon/states/head/validators/206");
      return { value: Number(json.data.validator.effective_balance), source: "publicnode beacon API" };
    },
    check: (got, truth) => Number(got) === truth,
  },
  {
    id: "val-1731581",
    label: "Validator #1731581 effective balance (slashed zero-balance)",
    intent: "VALIDATOR_PERFORMANCE_VERIFY_GENERAL",
    endpoint: "/v1/validator-performance",
    params: { validator_index: 1731581 },
    field: "effective_balance",
    unit: "gwei",
    async groundTruth() {
      const { json } = await restJson(["https://ethereum-beacon-api.publicnode.com"], "/eth/v1/beacon/states/head/validators/1731581");
      return { value: Number(json.data.validator.effective_balance), source: "publicnode beacon API" };
    },
    check: (got, truth) => Number(got) === truth,
  },
  {
    id: "gas-eth",
    label: "Ethereum mainnet gas price (issue #243)",
    intent: "GAS_PRICE_GENERAL",
    endpoint: "/v1/gas-price",
    params: { chain: "ethereum" },
    field: "gas_price_gwei",
    unit: "gwei",
    async groundTruth() {
      const { result } = await rpcCall(["https://rpc.mevblocker.io"], "eth_gasPrice");
      return { value: Math.round((Number(BigInt(result)) / 1e9) * 1e6) / 1e6, source: "mevblocker eth_gasPrice" };
    },
    check: (got, truth) => Number(got) > 0 && Number(got) / Math.max(truth, 1e-9) > 0.5 && Number(got) / Math.max(truth, 1e-9) < 2.0,
  },
  {
    id: "supply-poly-usdt",
    label: "Polygon USDT total supply (chain isolation, issue #253)",
    intent: "TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL",
    endpoint: "/v1/token-supply",
    params: { token: "USDT on polygon" },
    field: "total_supply",
    unit: "tokens",
    async groundTruth() {
      const { result } = await rpcCall(["https://polygon.drpc.org"], "eth_call", [{ to: TOKENS.polygon.USDT, data: "0x18160ddd" }, "latest"]);
      return { value: Number(BigInt(result)) / 1e6, source: "polygon.drpc.org totalSupply()" };
    },
    check: (got, truth) => Math.abs(Number(got) - truth) / Math.max(truth, 1) < 0.001,
  },
  {
    id: "holders-eth-usdc",
    label: "Ethereum USDC holder count (issue #209)",
    intent: "TOKEN_HOLDER_COUNT_GENERAL",
    endpoint: "/v1/token-holders",
    params: { token: "USDC", chain: "ethereum" },
    field: "holders_count",
    unit: "addresses",
    async groundTruth() {
      const res = await fetch(`https://api.ethplorer.io/getTokenInfo/${TOKENS.ethereum.USDC}?apiKey=freekey`, {
        headers: { "user-agent": USER_AGENT },
      });
      const body = await res.json();
      return { value: Number(body.holdersCount), source: "Ethplorer API" };
    },
    check: (got, truth) => Number(got) / Math.max(truth, 1) > 0.85 && Number(got) / Math.max(truth, 1) < 1.15,
  },
  {
    id: "holders-base-usdc",
    label: "Base USDC holder count (L2 contract 0x8335...913)",
    intent: "TOKEN_HOLDER_COUNT_GENERAL",
    endpoint: "/v1/token-holders",
    params: { token: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", chain: "base" },
    field: "holders_count",
    unit: "addresses",
    async groundTruth() {
      const res = await fetch("https://api.geckoterminal.com/api/v2/networks/base/tokens/0x833589fcd6edb6e08f4c7c32d4f71b54bda02913/info", {
        headers: { "user-agent": USER_AGENT },
      });
      const body = await res.json();
      return { value: Number(body.data.attributes.holders.count), source: "GeckoTerminal Base index" };
    },
    check: (got, truth) => Number(got) / Math.max(truth, 1) > 0.75 && Number(got) / Math.max(truth, 1) < 1.35,
  },
];

function extractNumeric(obj, field) {
  if (!obj || typeof obj !== "object") return null;
  if (obj[field] != null && Number.isFinite(Number(obj[field]))) return Number(obj[field]);
  if (obj.processed && obj.processed[field] != null) return Number(obj.processed[field]);
  if (obj.answer && typeof obj.answer === "object" && obj.answer[field] != null) return Number(obj.answer[field]);
  return null;
}

const args = process.argv.slice(2);
const mode = args.includes("--telegraph") ? "telegraph" : "direct";
const includeMarket = args.includes("--vs-market");
const writeOut = args.includes("--write");
const activeOnly = args.includes("--active-only");
const minerIdx = args.indexOf("--miner");
const targetMiner = minerIdx !== -1 && args[minerIdx + 1] ? args[minerIdx + 1] : "plumbline-chain";
const baseUrl = DEFAULT_BASE;
const activeIntents = new Set(["VALIDATOR_PERFORMANCE_VERIFY_GENERAL", "GAS_PRICE_GENERAL", "TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL"]);
const runSuite = activeOnly ? SUITE.filter((s) => activeIntents.has(s.intent)) : SUITE;

let purse = null;
if (mode === "telegraph") {
  if (!existsSync(DEFAULT_PURSE)) throw new Error(`telegraph-purse missing at ${DEFAULT_PURSE}`);
  purse = await import(pathToFileURL(DEFAULT_PURSE).href);
}

const rows = [];
let totalSpent = 0;

for (const item of runSuite) {
  const truth = await item.groundTruth();
  let plumbVal = null;
  let plumbReceipt = "-";
  let plumbOk = false;
  let marketSummary = "-";

  if (mode === "direct") {
    const qs = new URLSearchParams(Object.entries(item.params).map(([k, v]) => [k, String(v)]));
    const res = await fetch(`${baseUrl}${item.endpoint}?${qs}`);
    const data = await res.json();
    plumbVal = extractNumeric(data, item.field);
    plumbOk = data.signal_status === "ok" && plumbVal != null && item.check(plumbVal, truth.value);
    plumbReceipt = data.evidence_sha256 ? `sha256:${data.evidence_sha256.slice(0, 12)}` : "-";
  } else {
    const res = await purse.ask({
      intent: item.intent,
      params: item.params,
      miner: targetMiner,
      why: `Plumbline Track 01 benchmark (${targetMiner}): ${item.id}`,
    });
    const rcpt = res?.receipt || {};
    const cost = Number(rcpt.cost_usd ?? res?.cost_usd ?? 0);
    totalSpent += cost;
    const rawObj = res?.result ?? res?.answer ?? res;
    const raw = typeof rawObj === "string" ? (() => { try { return JSON.parse(rawObj); } catch { return rawObj; } })() : rawObj;
    plumbVal = extractNumeric(raw, item.field) ?? extractNumeric(raw?.data, item.field) ?? extractNumeric(res, item.field);
    plumbOk = plumbVal != null && item.check(plumbVal, truth.value);
    plumbReceipt = `miner ${rcpt.miner_id || targetMiner} / $${cost} / ep${rcpt.epoch_id ?? "?"} / ${String(rcpt.receipt_hash || rcpt.signal_hash || "-").slice(0, 14)}`;

    if (includeMarket) {
      try {
        const mRes = await purse.ask({
          intent: item.intent,
          params: item.params,
          why: `Plumbline vs market comparison: ${item.id}`,
        });
        const mRcpt = mRes?.receipt || {};
        const mCost = Number(mRcpt.cost_usd ?? mRes?.cost_usd ?? 0);
        totalSpent += mCost;
        const mObj = mRes?.result ?? mRes?.answer ?? mRes;
        const mRaw = typeof mObj === "string" ? (() => { try { return JSON.parse(mObj); } catch { return mObj; } })() : mObj;
        const mVal = extractNumeric(mRaw, item.field) ?? extractNumeric(mRaw?.data, item.field) ?? extractNumeric(mRes, item.field);
        const mOk = mVal != null && item.check(mVal, truth.value);
        marketSummary = `miner ${mRcpt.miner_id || "?"} ($${mCost}, ${mRcpt.duration_ms ?? "?"}ms): ${mVal ?? "unparseable"} (${mOk ? "PASS" : "FAIL"})`;
      } catch (e) {
        marketSummary = `error: ${e.message.slice(0, 60)}`;
      }
    }
  }

  rows.push({ ...item, truth, plumbVal, plumbOk, plumbReceipt, marketSummary });
}

const passed = rows.filter((r) => r.plumbOk).length;
const md = [
  `# Plumbline Comparative Benchmark Scoreboard`,
  ``,
  `- **Run timestamp:** ${new Date().toISOString()}`,
  `- **Mode:** \`${mode}\`${includeMarket ? " (with live Telegraph market comparison)" : ""}`,
  `- **Plumbline score:** **${passed}/${rows.length}** verified against independent ground truth`,
  ...(mode === "telegraph" ? [`- **Total paid spend:** $${totalSpent.toFixed(4)} USDC`] : []),
  ``,
  `| Case | Ground truth | Plumbline | Verdict | Evidence / Receipt |${includeMarket ? " Auto-routed market |" : ""}`,
  `|---|---:|---:|---|---|${includeMarket ? "---|" : ""}`,
  ...rows.map(
    (r) =>
      `| ${r.label} | ${r.truth.value} ${r.unit} (${r.truth.source}) | ${r.plumbVal ?? "null"} ${r.unit} | ${r.plumbOk ? "PASS" : "FAIL"} | \`${r.plumbReceipt}\` |${includeMarket ? ` ${r.marketSummary} |` : ""}`
  ),
  ``,
].join("\n");

console.log(md);

if (writeOut) {
  mkdirSync(new URL("../evidence/", import.meta.url).pathname, { recursive: true });
  const outPath = new URL("../evidence/comparative-scoreboard.md", import.meta.url).pathname;
  writeFileSync(outPath, md);
  console.log(`written to ${outPath}`);
}
process.exit(passed === rows.length ? 0 : 1);
